import {originalText} from './private-text.js'
import {storage} from './preferences.js'

// The stage owns presentation only. The original composer, approval controls
// and preview iframe stay mounted through every mode and segment change.
const modeKey='full-talk'
const put=(el,text)=>{if(originalText(el)!==text)el.textContent=text}
const stages=['talk','plan','build']
// Activity stays visible even in Stream safe. Use only fixed labels and the
// current turn's counters. Tool arguments and paths never reach this line.
const activities=new Map([
 ['preview','Preparing the preview'],['focus','Placing a preview target'],
 ['file','Updating files'],['ship','Recording a version'],['shot','Checking the preview'],
 ['reload','Refreshing the preview'],['handoff','Coordinating agents'],['build','Checking the build']
])
const toolLabels=new Map([
 ['read','Reviewing the project'],['edit','Editing files'],['test','Running tests'],['bash','Running a command'],
 ['Start preview','Starting the preview'],['Focus preview','Placing a preview target'],
 ['Record demo','Recording a demo'],['Check preview errors','Checking the preview'],
 ['Inspect preview','Inspecting the preview'],['Reload preview','Refreshing the preview']
])
function activity(session,user){
 if(!user?.startedAt)return ''
 let label='Planning',count=0
 for(let i=user.eventStart||0;i<(user.eventEnd??session.events.length);i++){
  const event=session.events[i]
  if(event.kind==='tool'){
   count++
   label=toolLabels.get(event.task)||toolLabels.get(event.tool)||'Using a tool'
  }else if(activities.has(event.kind))label=activities.get(event.kind)
 }
 const seconds=Math.max(0,Math.floor(((user.finishedAt||Date.now())-user.startedAt)/1000))
 const elapsed=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
 if(session.request)label='Waiting for review'
 else if(session.status==='stopping')label='Stopping'
 else if(user.finishedAt)label='Turn ended'
 return label+(count?' · '+count+' tool call'+(count===1?'':'s'):'')+' · '+elapsed
}
export function fullTalk({header,stage,voice,lab,showMain,privacy,talk,replay=false}){
 if(lab)return {enabled:false,restore(){},update(){}}
 const body=document.body
 const modes=document.createElement('nav')
 modes.className='ft-switch'
 modes.setAttribute('aria-label','Workspace mode')
 modes.innerHTML='<button type="button" class="ft-main" aria-pressed="true">Main</button><button type="button" class="ft-full" aria-pressed="false">Full talk</button>'
 header.querySelector('.lc-logo').after(modes)
 const [main,full]=modes.children
 // Keep the game's HUD clear. Small windows can temporarily use the full
 // header for the numbers without moving the running game underneath.
 const meter=document.createElement('div')
 meter.className='ft-meter'
 meter.innerHTML=`<button type="button" title="Build stats" aria-label="Build stats" aria-expanded="false" aria-controls="ft-totals"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V12M10 20V4M16 20V8M22 20V14"/></svg></button><div class="ft-stats" id="ft-totals"></div>`
 modes.after(meter)
 const [toggle,stats]=meter.children
 const compact=matchMedia('(max-width:1080px)')
 function expand(value){
  meter.classList.toggle('ft-expanded',value)
  toggle.setAttribute('aria-expanded',String(value))
  toggle.title=value?'Close build stats':'Build stats'
 }
 toggle.onclick=()=>expand(!meter.classList.contains('ft-expanded'))
 compact.onchange=()=>expand(false)
 toggle.onkeydown=e=>{if(e.key==='Escape')expand(false)}
 const panel=document.createElement('section')
 panel.className='ft-panel'
 panel.innerHTML=`<div class="ft-plan"><div><small><i></i> Codex</small>
  <p role="status"></p><div class="ft-team"></div><div class="ft-activity"></div></div></div>
  <div class="ft-ship" role="status" hidden></div>
  <button class="ft-return" type="button" hidden></button>
  ${replay?'<div class="ft-sample"><p></p></div>':''}`
 stage.append(panel)
 // Keep the task list outside the game pixels, including during manual play.
 const roster=document.createElement('div')
 roster.className='ft-team ft-roster'
 stage.querySelector('.sc-layout').append(roster)
 const q=s=>panel.querySelector(s)
 const team=q('.ft-team'),plan=q('.ft-plan p'),ship=q('.ft-ship'),back=q('.ft-return')
 const failure=document.createElement('div')
 failure.className='ft-error';failure.hidden=true;failure.setAttribute('role','alert')
 failure.innerHTML='<strong>Task stopped</strong><p></p><button type="button">Dismiss</button>'
 body.append(failure)
 let enabled=false,latest={},live='talk',override=null,turn,hasBuild=false,dismissed=false,lastShip,shipTimer
 failure.lastChild.onclick=()=>{failure.hidden=true;dismissed=true}
 function peek(value){
  override=value===live?null:value
  render()
 }
 function step(direction){
  // The final Talk follows Build. Peeking from it goes back through the
  // finished game and plan until the user returns to the live segment.
  const end=live==='talk'&&turn?(hasBuild?3:2):stages.indexOf(live)
  const next=(override?stages.indexOf(override):end)+direction
  if(next>=0)peek(next>=end?null:stages[next])
 }
 const ui=talk?.({header,stage,voice,privacy,showTalk:()=>peek('talk'),step,resume:()=>peek(null)})
 back.onclick=()=>peek(null)
 function render(){
  const {session,stats:usage,sample}=latest
  const safe=!!privacy?.enabled
  const segment=override||live
  if(!enabled||segment!=='build')expand(false)
  if(enabled)body.dataset.segment=segment
  else delete body.dataset.segment
  back.hidden=!override
  put(back,'Return to '+live)
  ui?.update({enabled,segment,session})
  failure.hidden=!enabled||safe||dismissed||session?.status!=='error'
  put(failure.querySelector('p'),failure.hidden?'':session.messages.findLast(m=>m.role==='notice')?.text||'Open the transcript for details.')
  const planning=enabled&&segment==='plan'
  const agents=usage?.agents.filter(a=>a.status==='active')||[]
  const messages=session?.messages||[]
  const start=messages.findLastIndex(m=>m.role==='user'&&!m.steered)
  put(q('.ft-activity'),planning?activity(session,messages[start]):'')
  const reply=planning&&!safe?(sample?.reply||messages.slice(start+1).findLast(m=>m.role==='assistant')?.text):''
  const line=reply?.trim()||'Planning the next change…'
  put(plan,planning?(line.length>450?'…'+line.slice(-450).replace(/^\S*\s/,''):line):'')
  for(const [node,show] of [[team,planning],[roster,enabled&&segment==='build']]){
   const people=show?agents:[]
   const key=JSON.stringify(people.map(a=>[a.id,a.name,a.color,a.task,a.testing]))
   if(node.dataset.key===key)continue
   node.dataset.key=key
   // Reuse the existing badges so an elapsed-time tick doesn't replay
   // the arrival animation on the whole crew.
   const previous=new Map([...node.children].map(el=>[el.dataset.agent,el]))
   for(const [i,a] of people.entries()){
    const badge=previous.get(a.id)||document.createElement('span')
    previous.delete(a.id)
    badge.dataset.agent=a.id
    badge.style.setProperty('--agent',a.color)
    put(badge,(a.testing?'▶ '+a.name+' · testing':a.name)+' · '+a.task)
    if(node.children[i]!==badge)node.insertBefore(badge,node.children[i]||null)
   }
   for(const el of previous.values())el.remove()
  }
  if(sample)put(q('.ft-sample p'),sample.prompt)
  if(usage){
   const count=usage.crewCount
   put(stats,count+' subagent'+(count===1?'':'s')+'   ·   '+usage.total.toLocaleString('en-US')+' tokens   ·   '+(usage.estimated?'≈':'')+'$'+usage.cost.toFixed(2))
  }
  const shipped=session?.events.findLast(e=>e.kind==='ship')
  const key=shipped&&session.id+'-'+shipped.t
  if(key!==lastShip){
   lastShip=key
   clearTimeout(shipTimer)
   ship.hidden=!shipped||!enabled||segment!=='build'||session.events.indexOf(shipped)<(messages[start]?.eventStart||0)
   if(!ship.hidden)shipTimer=setTimeout(()=>ship.hidden=true,4200)
  }
  put(ship,ship.hidden?'':safe?'New version shipped':'Shipped · '+(shipped.note||'New version'))
 }
 function set(value){
  if(enabled===value)return
  enabled=value;override=null
  main.setAttribute('aria-pressed',String(!enabled))
  full.setAttribute('aria-pressed',String(enabled))
  body.classList.toggle('full-talk',enabled)
  if(enabled){
   stage.querySelector('.sc-floating .sc-mini')?.click()
   stage.querySelector('.sc-dock:not([hidden])')?.click()
   showMain?.()
  }
  render()
  if(!replay)storage.setItem(modeKey,String(enabled))
 }
 main.onclick=()=>set(false)
 full.onclick=()=>set(true)
 window.addEventListener('larp:stream-safe',render)
 return {
  get enabled(){return enabled},
  exit(){set(false)},
  restore(){if(storage.getItem(modeKey)==='true')set(true)},
  update(state){
   latest=state
   const {session,sample}=state
   if(sample){live=sample.segment}
   else{
    const user=session?.messages.findLast(m=>m.role==='user'&&!m.steered)
    const key=user&&session.id+':'+user.startedAt
    if(key!==turn){turn=key;override=null;hasBuild=false;dismissed=false}
    const active=['running','stopping'].includes(session?.status)
    if(!hasBuild&&stage.querySelector('.sc-game:is([data-source="url"],[data-source="capture"])')){
     // A previous turn's game stays mounted. Wait for activity from this
     // turn before revealing it so the next plan can still be seen.
     hasBuild=session.events.slice(user?.eventStart||0).some(e=>['focus','file','ship','preview'].includes(e.kind))
    }
    if(!active&&live!=='talk')override=null
    live=active?(hasBuild?'build':'plan'):'talk'
    if(live===override)override=null
   }
   if(enabled)render()
  }
 }
}
