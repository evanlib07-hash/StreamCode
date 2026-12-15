import {storage} from './preferences.js'

// Isolated sample sessions. No API access, filesystem access, or agent calls.
export function preview(){
 const initial='drift',projects=[['harbor','Harbor City'],['radar','Match Replay'],['press','Studio site']].map(([id,name])=>({id,name,path:'Sample project'}))
 const models=['GPT-6.3-Astra','GPT-6.2-Sol','GPT-6.1 Terra'].map((name,i)=>({name,id:name,default:!i,audio:!i,effort:'medium',efforts:['low','medium','high']}))
 const rows=[
 ['drift','harbor','Tune the drift camera',4,'Keep the chase camera behind the car when I drift. Let it ease back when I let go of the handbrake.','The camera now follows the car through a drift and settles behind it when you release the handbrake.\n\n- **While drifting**, the camera follows the direction of travel with a small delay.\n- **On release**, it returns to center over 0.4 seconds.\n- **In reverse**, the camera stays put so it won’t flip around.\n\nI ran the driving tests and checked both keyboard and controller input. All 18 tests passed.'],
 ['night','harbor','Improve night lighting',21,'Can you check the harbor lights at night?','The streetlights on Pier 3 were sharing a daytime brightness setting. I separated the night preset and updated the reflection pass.'],
 ['radio','harbor','Add a station selector',55,'Make the radio switch stations with the arrow keys.','Left and right now cycle between stations. The selected station persists when you get out of the car.'],
 ['physics','harbor','Review car physics',176,'Which values control drift recovery?','The grip curve controls how quickly traction comes back. The main values are in `Grip.luau`.\n\n| Setting | Current |\n| --- | --- |\n| Rear grip | 0.72 |\n| Return time | 0.4 s |\n| Steering assist | 0.2 |'],
 ['score','radar','Fix scoreboard timing',260,'Keep the scoreboard on screen until the next round starts.','I moved the hide action to the next round event and removed the delay.'],
 ['seek','radar','Keyboard shortcuts',780,'Add shortcuts for the replay controls.','Press **Space** to pause or resume. Use the arrow keys to move five seconds at a time.'],
 ['release','press','Write the release notes',1510,'Summarize this week’s changes.','This week we improved vehicle handling and camera tracking, added a station selector, and updated the lighting around the harbor.'],
 ['colors','press','Update color tokens',3090,'Show the new accent colors.','The new palette uses sapphire for links and mint for positive status.']
 ]
 const now=Date.now(),sessions=new Map()
 function build(message,reply,at,attachments=[]){
  return [{role:'user',text:message,attachments,startedAt:at-74000,finishedAt:at,eventStart:0,eventEnd:16},{role:'assistant',text:reply}]
 }
 function events(){
  let total=0,output=0
  const sums=new Map()
  const usage=(id,t,n)=>{total+=n;output+=90;const last=sums.get(id)||{input:0,output:0};const agent={input:last.input+n-90,output:last.output+90,cost:0};sums.set(id,agent);return {t,kind:'usage',id,input:n-90,output:90,cost:0,total:{input:total-output,output,cost:0},agent}}
  return [
   {t:0,id:'lead',kind:'spawn',name:'Codex',role:'Lead',parent:null},
   {t:1,id:'lead',kind:'tool',tool:'read',task:'Read ChaseCamera.luau'},usage('lead',3,4200),
   {t:8,id:'camera',kind:'spawn',name:'Nova',role:'Camera',parent:'lead'},
   {t:9,id:'test',kind:'spawn',name:'Echo',role:'Tests',parent:'lead'},
   {t:15,id:'camera',kind:'tool',tool:'edit',task:'Adjust follow angle'},
   {t:26,id:'camera',kind:'file',path:'ChaseCamera.luau',added:12,removed:2},
   usage('camera',29,5400),{t:31,kind:'context',id:'camera',fill:.22},
   {t:36,id:'camera',kind:'finish'},
   {t:42,id:'test',kind:'tool',tool:'test',task:'Run driving tests'},usage('test',49,3400),
   {t:57,id:'test',kind:'build',ok:true,label:'18 tests passed',check:'test'},
   {t:59,id:'test',kind:'finish'},usage('lead',64,6420),{t:74,id:'lead',kind:'finish'}
  ]
 }
 const diff=['diff --git a/client/ChaseCamera.luau b/client/ChaseCamera.luau','--- a/client/ChaseCamera.luau','+++ b/client/ChaseCamera.luau','@@ -42,2 +42,5 @@','-local target = heading','-camera.Yaw = target','+local target = if drifting then travelYaw else heading','+local rate = if drifting then 0.18 else 0.4','+if speed > 0 then','+    camera.Yaw = smoothYaw(camera.Yaw, target, rate, dt)','+end','diff --git a/tests/Camera.spec.luau b/tests/Camera.spec.luau','--- a/tests/Camera.spec.luau','+++ b/tests/Camera.spec.luau','@@ -19,0 +20,4 @@','+it("eases back after release", function()','+    driver:releaseHandbrake()','+    expect(camera:settled(0.4)).to.equal(true)','+end)'].join('\n')
 for(const [id,project,title,minutes,message,reply] of rows){
  const at=now-minutes*60000
  sessions.set(id,{id,project,title,status:'idle',updatedAt:at,createdAt:at-74000,mode:'edit',effort:'medium',model:models[0].id,messages:build(message,reply,at),events:id===initial?events():[],diff:id===initial?diff:''})
 }
 function followUp(session,rebuild){
  const {events,messages}=session,startedAt=Date.now()
  const t=(startedAt-session.createdAt)/1000
  const emit=(id,kind,fields)=>events.push({t,id,kind,...fields})
  const previous=events.filter(e=>e.kind==='spawn'&&e.parent==='lead')
  session.status='running';session.updatedAt=startedAt;session.diff=''
  const text=rebuild?'Rebuild this racer as a 3D game.':'Smooth out the drift camera and check the reverse view.'
  messages.push({role:'user',text,startedAt,eventStart:events.length},
   {role:'assistant',text:rebuild?'New crew for the 3D rebuild.':'Nova and Echo are back on it.'})
  emit('lead','spawn',{name:'Codex',role:'Lead',parent:null})
  if(rebuild)for(const worker of previous)emit(worker.id,'retire')
  const crew=rebuild?[
   {id:'track',name:'Atlas',role:'Track geometry',selector:'3d:track',note:'Banking the turns'},
   {id:'car',name:'Geo',role:'Car model',selector:'3d:car',note:'Shaping the rear spoiler'}
  ]:[
   {...previous[0],selector:'#camera',note:'Tuning the drift camera'},
   {...previous[1],selector:'#mirror',note:'Checking the reverse view'}
  ]
  for(const {id,name,role,selector,note} of crew){
   emit(id,'spawn',{name,role,parent:'lead',resumed:!rebuild})
   emit('lead','handoff',{to:id,task:rebuild?'Delegate task':'Back on it'})
   emit(id,'focus',{note,selector})
  }
 }
 let revision=1
 function mount({designs,switchTo,showDesign,getDesign,refresh}){
  const bar=document.querySelector('#lab')
  bar.hidden=false
  bar.innerHTML='<div><strong>Style lab</strong><small>Sample chat</small></div><div class="styles" role="group" aria-label="Compare styles"></div><select aria-label="Example"><option value="thread">Thread</option><option value="new">New chat</option><option value="code">Code</option><option value="working">Working</option><option value="review">Review</option></select><button class="primary">Use style ↗</button>'
  for(const [key,label,desc,color] of designs){
   const button=document.createElement('button')
   button.dataset.theme=key;button.title=desc;button.setAttribute('aria-pressed',String(key===getDesign()))
   const swatch=document.createElement('i');swatch.style.background=color
   button.append(swatch,label);button.onclick=()=>showDesign(key);bar.querySelector('.styles').append(button)
  }
  const original=structuredClone(sessions.get(initial))
  bar.querySelector('select').add(new Option('Follow-up','followup'))
  bar.querySelector('select').add(new Option('3D rebuild','rebuild'))
  bar.querySelector('select').onchange=e=>{
   const type=e.target.value
   const session=structuredClone(original)
   if(type==='followup'||type==='rebuild'){
    followUp(session,type==='rebuild')
    window.dispatchEvent(new Event('larp:open-main'))
   }
   if(type==='working'){
    session.status='running';session.events=session.events.slice(0,9);session.diff=''
    session.messages[0].finishedAt=null;session.messages[1].text='I’m adjusting the follow angle and checking how the camera behaves when the car changes direction.'
   }
   if(type==='code'){
    session.messages[1].text='The camera now eases back into position instead of snapping to the car’s heading.\n\n```lua\nlocal target = if drifting then travelYaw else heading\nlocal rate = if drifting then 0.18 else 0.4\nif speed > 0 then\n    camera.Yaw = smoothYaw(camera.Yaw, target, rate, dt)\nend\n```\n\nThe test suite covers braking during a slide and reversing at low speed.'
   }
   if(type==='review'){
    session.status='running';session.request={key:'sample',kind:'command',reason:'Run the driving tests after the camera update.',command:'npm run test:driving'}
    session.messages[1].text='The camera update is ready. I’ll run the driving tests next.'
   }
   sessions.set(initial,session);revision++;switchTo(type==='new'?'':initial,'harbor')
  }
  bar.querySelector('.primary').onclick=()=>{
   const base=location.protocol==='file:'?'http://127.0.0.1:4174':location.origin
   const thread=location.protocol==='file:'?'':storage.getItem('recentThread')
   window.open(base+'/?style='+getDesign()+(thread?'#'+encodeURIComponent(thread):''),'_blank','noopener')
  }
 }
 function action(method,body){
  let s=sessions.get(body.id)
  if(method==='state'){
   if(body.since===revision)return {version:revision}
   return structuredClone({version:revision,session:s||null,account:{state:'ready',plan:'sample'},projects,models,limits:{primary:{usedPercent:27,windowDurationMins:300},secondary:{usedPercent:38,windowDurationMins:10080}},chats:[...sessions.values()].sort((a,b)=>b.updatedAt-a.updatedAt)})
  }
  revision++
  if(method==='project'){
   const p={id:String(Date.now()),name:body.name||'Sample project',path:'Sample project'}
   projects.push(p);return p
  }
  if(method==='send'){
   if(!s){
    s={id:String(Date.now()),project:body.project,title:body.text.slice(0,55)||'Attachments',messages:[],events:[],model:body.model,mode:body.mode,status:'idle',createdAt:Date.now()};sessions.set(s.id,s)
   }
   s.updatedAt=Date.now();s.messages.push(...build(body.text,'This is a local style preview. Choose **Use style** to work with Codex in your own project.',s.updatedAt,body.attachments.map(({name,type,duration,data,audio})=>({name,type,duration,count:data.length,audio:!!audio}))))
   s.diff='';return {id:s.id}
  }
  if(s){
   if(method==='steer'&&body.swarmHard){
    const user=s.messages.findLast(m=>m.role==='user'&&!m.steered)
    if(s.status!=='running'||s.request||!user||user.startedAt!==body.startedAt||user.swarmHard)throw Error('Swarm hard is unavailable for this turn.')
    user.swarmHard=true
    return {id:s.id}
   }
   const list=body.draft?(s.unsent??=[]):(s.queue??=[])
   const index=list.findIndex(item=>item.key===body.key)
   const item=list[index]||{...body,key:String(revision),attachments:body.attachments?.map(({name,type})=>({name,type}))}
   if(method==='queue'){
    if(list.length>=5)throw Error('Up to five follow-ups can be queued.')
    list.push(item);return {id:s.id,key:item.key}
   }
   if(index>=0)list.splice(index,1)
   if(method==='move')list.splice(index+(body.up?-1:1),0,item)
   if(method==='steer')s.messages.push({role:'user',text:item.text,attachments:item.attachments,steered:true,startedAt:Date.now()})
   if(method==='answer'||method==='stop'){
    s.status='idle';s.request=null;s.unsent=[...(s.unsent||[]),...list];s.queue=[]
    s.messages.push({role:'notice',text:'Preview complete.'})
   }
  }
  return {id:s?.id}
 }
 return {initial,mount,action}
}
