// A deterministic preview. It never opens a file, connects to Codex, or uses the operator feed.
const crew=[
 ['rev','Rev','Vehicles','#67c6ff','DriftController','Tune drift angle','Adjust steering','Test handbrake'],
 ['geo','Geo','Map','#bbf976','HarborDistrict','Place dock lights','Route traffic','Build night skyline'],
 ['nova','Nova','UI','#d59aff','Speedometer','Draw speed dial','Add boost meter','Update minimap'],
 ['echo','Echo','Audio','#ffbd5b','EngineMix','Mix engine loop','Sync tire squeal','Balance volume'],
 ['pip','Pip','NPCs','#ff82b6','Crowd','Route pedestrians','Check crossings','Fix sidewalk paths'],
 ['zap','Zap','Physics','#4bf0d2','Suspension','Check collisions','Tune wheel grip','Test curb bounce']
]
// Code in the replay is illustrative. Live excerpts come from the patch owner.
const edits={
 rev:[['-local grip = 0.92','+local grip = 0.68','+car:SetDrift(grip)'],['-slip = steer * 0.3','+slip = steer * speed','+rear:ApplySlip(slip)']],
 geo:[['-light.Range = 12','+light.Range = 28','+light.Brightness = 3'],['-fog.End = 180','+fog.End = 420','+sky:SetNight(true)']],
 nova:[['-dial.Text = speed','+dial.Text = mph .. " MPH"','+boost.Size = barWidth'],['-needle.Rotation = 0','+needle.Rotation = rpm * 2','+hud:Refresh()']],
 echo:[['-squeal.Volume = 0','+squeal.Volume = slip','+squeal:Play()'],['-engine.Pitch = 1','+engine.Pitch = rpm / 6000','+mixer:Sync(engine)']],
 pip:[['-npc:MoveTo(road)','+npc:MoveTo(sidewalk)','+npc:WaitForGreen()'],['-path:Cross(lane)','+path:Follow(curb)','+walkers:Resume()']],
 zap:[['-local spring = 78','+local spring = 94','+wheel.Damping = 0.6'],['-torque = throttle','+torque = rpm * gear','+axle:Drive(torque)']]
}
export function sampleSnippets(events){
 const result={}
 for(const e of events){
  if(e.kind==='file'&&edits[e.id])result[e.id]={name:e.path,lines:edits[e.id][Math.floor(e.t/23)%2]}
 }
 return result
}
export const length=740
// The same five cuts drive the timeline, the chat, and the game preview.
export const chapters=[
 [0,'Blockout','Road','Build a midnight street racer. I want a neon waterfront, drifting and a ton of traffic.','I’ll start with the road and a chase camera. Then we can take a lap and check the turns.'],
 [140,'Skyline','City','Give the city a skyline I can actually recognize.','Geo added a Ferris wheel and two towers. You’ll see them before the long straight.'],
 [278,'Traffic','Cars','Make it feel fast. I want to hear the tires when I hit a corner.','Rev is tuning the drift. Echo is matching the tire sound to the slip angle.'],
 [415,'Neon lights','Neon','Light up the waterfront. Make each side a different color.','Geo put pink lights on the left and blue on the right. Their reflections show the bends ahead.'],
 [554,'Race HUD','HUD','Add a speedometer and a mini map. Keep the middle clear.','Nova put the speed in the lower right and the route on the left. I’ll run a lap to check both.']
]
export function sampleEvents(){
 const feed=[]
 const emit=(t,id,kind,fields={})=>feed.push({t,id,kind,...fields})
 emit(0,'lead','spawn',{role:'Lead',name:'Codex',parent:null,color:'#e0e8f9'})
 emit(1,'lead','tool',{tool:'read',task:'Inspect Harbor City'})
 emit(9,'lead','usage',{input:6218,output:482})
 crew.forEach(([id,name,role,color,base,...tasks],i)=>{
  const start=20+i*6,end=605+[58,0,28,10,46,79][i]
  emit(start,id,'spawn',{parent:'lead',role,name,color})
  emit(start+.1,'lead','handoff',{to:id,task:'Delegate '+role})
  for(let j=0,t=start+1;t<end;j++,t+=9+(j*7+i*3)%8){
   if(i===5&&t>=492&&t<531)continue
   const file=base+['','Spec','Client','Config'][Math.floor(j/4)%4]+'.luau'
   const test=j%7===6,write=j%3!==0
   const task=test?'Run '+role.toLowerCase()+' tests':write?tasks[(i+j)%3]:'Read '+file
   emit(t,id,'tool',{tool:test?'test':write?'edit':'read',task})
   const scale=[1.26,1.05,.87,.63,.83,1.03][i]*(.65+.65*Math.sin(t/56+i*.2)**2)
   emit(t+1,id,'usage',{input:Math.round(scale*(610+(i*191+j*337)%2431)),output:Math.round(scale*(104+(i*503+j*193)%658))})
   if(write&&!test)emit(t+2,id,'file',{path:file,added:2+(i*9+j*17)%32,removed:(j*9+i)%12})
   emit(t+3,id,'context',{fill:.12+((j*5+i*7)%74)/100})
  }
  emit(end+4,id,'finish')
 })
 for(let t=50;t<700;t+=21) {
  emit(t,'lead','usage',{input:973+(t*43)%2454,output:204+t%212})
  emit(t,'lead','context',{fill:.1+t/1400})
 }
 emit(230,'lead','build',{ok:true,check:'test',label:'Map tests'})
 emit(358,'lead','tool',{tool:'test',task:'Check drift handling'})
 emit(493,'zap','build',{ok:false,label:'Grip test',check:'test'})
 emit(496,'zap','crash',{reason:'Grip test failed'})
 emit(531,'zap','spawn',{name:'Zap',role:'Physics',color:'#4bf0d2',parent:'lead'})
 emit(532,'zap','tool',{tool:'edit',task:'Repair wheel grip'})
 emit(578,'zap','build',{ok:true,label:'Grip test',check:'test'})
 emit(697,'lead','tool',{tool:'test',task:'Run full playtest'})
 emit(709,'lead','build',{ok:true,label:'Build',check:'build'})
 emit(715,'lead','finish')
 return feed.sort((a,b)=>a.t-b.t)
}
function stackChat(root){
 root.innerHTML=`<div class="lc-chatTitle"><svg viewBox="0 0 24 24"><path d="M3 4h18v13H9l-6 4zM8 9h8m-8 4h5"/></svg> Harbor City <span>Sample chat</span></div>
 <div class="lc-lines">
  <div class="lc-user">Build a midnight street racer in Roblox. Give me a neon waterfront, drifting and a ton of traffic.</div>
  <p data-at="9"><strong><i>›_</i> Codex</strong>I’ll split the city, cars and game systems across six agents.</p>
  <div class="lc-spawn" data-at="20"><div class="lc-dots"></div><b></b></div>
  <div class="lc-user" data-at="173">Make it feel fast. I want to hear the tires when I hit a corner.</div>
  <p data-at="178"><strong><i>›_</i> Codex</strong>Rev and Zap are tuning the drift. Echo is syncing the tire squeal to the slip angle.</p>
  <div class="lc-user" data-at="316">And keep the NPCs out of the road lol</div>
  <p data-at="325"><strong><i>›_</i> Codex</strong>Pip’s moving pedestrians onto the sidewalks. I’ll check the new routes in the playtest.</p>
  <p data-at="496"><strong><i>›_</i> Codex</strong>One wheel lost grip on a curb. I’m sending the failed test back to Zap.</p>
  <p data-at="578"><strong><i>›_</i> Codex</strong>The grip test passed. I’ll bring the six changes together.</p>
  <p data-at="709"><strong><i>›_</i> Codex</strong>Harbor City is ready. The waterfront route, tire audio and sidewalk checks all passed.</p>
 </div>
 <div class="lc-chatEnd"><i></i><span></span></div>`
 const scroller=root.querySelector('.lc-lines')
 let key
 return (stats,now)=>{
  const changed=Math.floor(now)
  if(key===changed)return
  const follow=key==null||Math.abs(changed-key)>5||scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<48
  key=changed
  for(const el of root.querySelectorAll('[data-at]'))el.hidden=now<Number(el.dataset.at)
  root.querySelector('.lc-spawn b').textContent=stats.spawned+' subagent'+(stats.spawned===1?'':'s')+' started'
  root.querySelector('.lc-dots').replaceChildren(...stats.agents.slice(1).map(a=>{const d=document.createElement('i');d.style.background=a.color;return d}))
  root.querySelector('.lc-chatEnd span').textContent=now>=715?'Build complete':stats.active?stats.active+' agents working':'Codex is working'
  if(follow)scroller.scrollTop=scroller.scrollHeight
 }
}

const shape=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
export function sampleChat(root){
 root.className='lc-chat'
 const prompt=shape('M4 5l7 7-7 7m8 0h8')
 root.innerHTML=`<div class="replay-stack"></div>
  <div class="replay-sidecar">
   <div class="replay-title">${shape('M21 16a2 2 0 0 1-2 2H9l-6 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z M7 8h10M7 12h6')}<b>Harbor City</b><span>Build chat</span></div>
   <div class="replay-messages"></div>
   <div class="replay-actions"><span>Try a change</span>
    <button data-a="rain" aria-pressed="false">${shape('M5 14a4 4 0 0 1 1-8 6.3 6.3 0 0 1 12 2 3.2 3.2 0 0 1 1 6 M9 13l-2 5m7-5-3 8m7-5-2 5')}Rain</button>
    <button data-a="boost" aria-pressed="false">${shape('M14 2l-11 12h8l-1 8 11-13h-8z')}Boost</button>
   </div>
  </div>`
 const updateStack=stackChat(root.querySelector('.replay-stack'))
 const messages=root.querySelector('.replay-messages')
 function fit(){
  if(!messages.clientHeight)return
  messages.classList.remove('tight','abridged')
  if(messages.scrollHeight>messages.clientHeight+2)messages.classList.add('tight')
  if(messages.scrollHeight>messages.clientHeight+2&&messages.childElementCount===3)messages.classList.add('abridged')
  messages.scrollTop=messages.scrollHeight
 }
 new ResizeObserver(fit).observe(messages)
 document.fonts.ready.then(fit)
 let previous
 return (stats,now,chapter)=>{
  if(document.body.dataset.scene==='stack'){updateStack(stats,now);return}
  const key=chapter+'-'+stats.spawned
  if(previous===key)return
  previous=key
  const dots=stats.agents.slice(1).map(a=>'<i style="background:'+a.color+'"></i>').join('')
  const joined=stats.spawned?'<div class="replay-joined"><div>'+dots+'</div>'+stats.spawned+' agent'+(stats.spawned===1?'':'s')+' started</div>':''
  const cuts=new Set([0,Math.max(0,chapter-1),chapter])
  messages.innerHTML=[...cuts].map(i=>{
   const [,,,question,answer]=chapters[i]
   return '<div class="replay-exchange"><div class="replay-user">'+question+'</div><div class="replay-reply"><b>'+prompt+'Codex</b>'+answer+'</div>'+(i===0?joined:'')+'</div>'
  }).join('')
  fit()
 }
}
