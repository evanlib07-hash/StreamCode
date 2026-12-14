import {timeline} from '../../shared/state.js'
import {projection, amount} from '../stream/model.js'
import {renderAgents} from '../stream/agents.js'

function element(tag,cls,text=''){
 const node=document.createElement(tag)
 node.className=cls
 node.textContent=text
 return node
}
const integer=n=>Math.round(n).toLocaleString()
const elapsed=t=>[Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':')
const windows=(mins,backup)=>!mins?backup:mins===10080?'Weekly':mins===1440?'Daily':mins%1440===0?mins/1440+' days':mins%60===0?mins/60+'h':mins+'m'

function allowance(root,limits){
 root.replaceChildren()
 for(const [name,value] of [['Primary',limits?.primary],['Secondary',limits?.secondary]]){
  if(!Number.isFinite(value?.usedPercent))continue
  const left=Math.max(0,Math.min(100,100-value.usedPercent))
  const row=element('div','sb-window')
  const meter=element('meter','')
  meter.max=100;meter.value=left
  const label=windows(value.windowDurationMins,name)
  meter.setAttribute('aria-label',label+' remaining')
  row.append(element('b','',label),element('span','',Math.round(left)+'% left'),meter)
  if(value.resetsAt){
   const date=new Date(value.resetsAt*1000)
   row.append(element('small','','Resets '+date.toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'})))
  }
  root.append(row)
 }
 if(!root.children.length)root.append(element('div','sb-muted','No limits reported'))
}

function sessionStats(root,model,events,contexts){
 const lead=model.agents.find(agent=>!agent.parent)
 root.replaceChildren()
 const totals=[['Tool calls',model.calls],['File edits',events.filter(e=>e.kind==='file').length]]
 if(lead&&contexts.has(lead.id))totals.push(['Lead context',Math.round(lead.fill*100)+'%'])
 for(const [label,value] of totals){
  const row=element('div','sb-window')
  row.append(element('b','',label),element('span','',value))
  root.append(row)
 }
}

function graph(root,usage){
 const total=usage.at(-1)?.total
 const high=total?total.input+total.output:0
 const y=e=>98-92*(e.total.input+e.total.output)/Math.max(1,high)
 // Group by usage report, preserving the exact last count for every thread.
 const path=['M0 98']
 const step=Math.max(1,Math.ceil(usage.length/150))
 for(let i=step;i<usage.length;i+=step)path.push('L'+(i/usage.length*500).toFixed(2)+' '+y(usage[i-1]).toFixed(2))
 path.push('L500 '+(high?y(usage.at(-1)).toFixed(2):98))
 root.firstElementChild.setAttribute('d',path.join(' ')+' V100 H0 Z')
 root.lastElementChild.setAttribute('d',path.join(' '))
 root.style.visibility=high?'visible':'hidden'
}

function renderChanges(root,diff){
 root.replaceChildren()
 const lines=diff.replace(/\r/g,'').split('\n')
 let added=0,removed=0,code=null,heading,plus,minus,inHunk=false
 function section(name){
  const details=element('details','sb-file')
  details.open=true
  const summary=element('summary','')
  heading=element('b','',name);plus=element('span','sb-add');minus=element('span','sb-del')
  summary.append(heading,plus,minus)
  code=element('pre','');details.append(summary,code);root.append(details)
  inHunk=false
 }
 for(let i=0;i<lines.length;i++){
  const line=lines[i]
  if(line.startsWith('diff --git ')){
   section(line.split(' b/').at(-1));continue
  }
  if(line.startsWith('--- ')&&lines[i+1]?.startsWith('+++ ')){
   const next=lines[++i].slice(4)
   const label=(next==='/dev/null'?line.slice(4):next).split('\t')[0].replace(/^[ab]\//,'')
   if(!code||inHunk)section(label)
   heading.textContent=label
   if(next==='/dev/null')heading.textContent+=' · deleted'
   continue
  }
  if(!code)section('Latest changes')
  let cls=''
  if(line.startsWith('@@')){cls='sb-hunk';inHunk=true}
  else if(line.startsWith('+')){cls='sb-added';added++;plus.textContent='+'+(Number(plus.textContent)+1)}
  else if(line.startsWith('-')){cls='sb-removed';removed++;minus.textContent=String(Number(minus.textContent)-1)}
  else if(!inHunk)cls='sb-meta'
  code.append(element('span',cls,line+'\n'))
 }
 if(diff.length>=350000)root.prepend(element('div','sb-meta','Showing the first 350,000 characters of the patch.'))
 return {added,removed}
}

function logText(e,names){
 switch(e.kind){
  case 'spawn':return 'Started'
  case 'tool':return e.task
  case 'file':return e.path+'  +'+e.added+' −'+e.removed
  case 'handoff':return '→ '+(names.get(e.to)?.name||e.to)+' · '+e.task
  case 'build':return (e.ok?'✓ ':'✗ ')+e.label
  case 'crash':return e.reason||'Stopped'
  case 'finish':return 'Completed'
 }
}

export function studioBoard(root){
 root.classList.add('sb-board')
 root.innerHTML=`
  <div class="sb-bar">
   <strong>STREAMER MODE</strong>
   <div class="sb-tabs" role="group" aria-label="Workspace view">
    <button type="button" data-page="activity">Activity</button>
    <button type="button" data-page="technical">Technical</button>
    <button type="button" data-page="changes">Changes<i></i></button>
   </div>
   <span class="sb-state"></span>
  </div>
  <div class="sb-view">
   <section class="sb-panel sb-main">
    <div class="sb-heading"><b>Agents</b><span></span><button type="button" hidden>All agents</button></div>
    <div class="sb-blank">
     <svg viewBox="0 0 104 68" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M16 34h68 M47 34v-17q0-9 9-9h28 M47 34v17q0 9 9 9h28" stroke="#42586b"/>
      <rect x="2" y="21" width="26" height="26" rx="6" fill="#122a26" stroke="#5af78e"/>
      <path d="m10 29 5 5-5 5 M16 39h5" stroke="#5af78e"/>
      <rect x="82" y="2" width="12" height="12" rx="3" stroke="#57c7ff" fill="#122335"/>
      <rect x="82" y="28" width="12" height="12" rx="3" stroke="#5af78e" fill="#122a26"/>
      <rect x="82" y="54" width="12" height="12" rx="3" stroke="#c298ff" fill="#261e34"/>
     </svg>
     <strong></strong><span></span>
    </div>
    <div class="sb-tiles"></div>
    <div class="sb-monitor">
     <div class="sb-table"></div>
     <div class="sb-legend"><b>Timeline</b><span>edit</span><span>read</span><span>test</span><span>tool</span><span>error</span></div>
     <div class="sb-history"></div>
    </div>
    <div class="sb-console"><div class="sb-agent"></div><div class="sb-log" tabindex="0" aria-label="Agent activity"></div></div>
   </section>
   <div class="sb-meters">
    <section class="sb-panel sb-total">
     <div class="sb-heading"><b>Thread tokens</b></div>
     <strong></strong><small></small>
     <svg viewBox="0 0 500 100" preserveAspectRatio="none" aria-label="Cumulative tokens by usage report" role="img">
      <path fill="currentColor" fill-opacity=".13"/><path fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>
     </svg>
    </section>
    <section class="sb-panel sb-limits">
     <div class="sb-heading"><b>Codex limits</b></div>
     <div class="sb-bars"></div>
    </section>
   </div>
   <section class="sb-panel sb-changes">
    <div class="sb-heading"><b>Latest turn</b><span></span><button type="button">Wrap lines</button></div>
    <div class="sb-diff" tabindex="0"></div>
   </section>
  </div>`
 const $=s=>root.querySelector(s)
 const tabs=root.querySelectorAll('.sb-tabs button')
 const display=location.pathname==='/display'
 $('.sb-tabs [data-page=changes]').hidden=display
 const view=$('.sb-view'),blank=$('.sb-blank'),tiles=$('.sb-tiles'),monitor=$('.sb-monitor'),log=$('.sb-log')
 const back=$('.sb-main .sb-heading button'),diff=$('.sb-diff'),wrap=$('.sb-changes button')
 let page='activity',selected=null,current,model,frame,key,lastDiff,lastLimits,logKey
 let events=[],history=[],contexts=new Set(),makeFrame,project

 function choose(id){
  selected=id;page='activity';paint()
 }
 back.onclick=()=>choose(null)
 for(const tab of tabs)tab.onclick=()=>{selected=null;page=tab.dataset.page;paint()}
 wrap.onclick=()=>wrap.setAttribute('aria-pressed',String(diff.classList.toggle('sb-wrap')))

 function updateLog(filter){
  const signature=[current?.id,events.length,filter?.id].join('/')
  if(logKey===signature)return
  const follow=logKey?.split('/').at(-1)!==(filter?.id||'')||log.scrollHeight-log.scrollTop-log.clientHeight<30
  logKey=signature
  const names=new Map(model.agents.map(a=>[a.id,a]))
  const fragment=document.createDocumentFragment()
  for(const e of history.filter(e=>!filter||e.id===filter.id).slice(-250)){
   const line=element('div','sb-entry')
   const agent=names.get(e.id)
   line.dataset.kind=e.kind
   line.append(element('time','',elapsed(e.t)))
   if(!filter&&agent){
    const role=element('b','',agent.label);role.style.color=agent.accent;line.append(role)
   }
   line.append(element('span','',logText(e,names)));fragment.append(line)
  }
  log.replaceChildren(fragment)
  if(follow)log.scrollTop=log.scrollHeight
 }

 function panels(target,kind){
  if(!target.clientWidth||!target.clientHeight)return
  // Include the lead alongside its workers, even while those workers are active.
  const visible=kind==='tiles'?{...model,agents:model.agents.map(a=>a.parent?a:{...a,role:a.name})}:model
  renderAgents(target,kind,frame,visible,choose)
  // The replay renderer also describes a price. A subscription has no per-call receipt.
  for(const el of target.querySelectorAll('[data-agent]')){
   const agent=model.agents.find(a=>a.id===el.dataset.agent)
   const ctx=contexts.has(agent.id)?' · '+Math.round(agent.fill*100)+'% context':''
   const label=agent.name+' · '+agent.role+' · '+integer(agent.tokens)+' tokens'+ctx
   el.title=label;el.setAttribute('aria-label','Focus on '+label)
   if(kind==='table'&&!ctx){
    el.querySelector('.sa-percent').textContent='—'
    el.querySelector('.sa-meter').textContent=''
   }
  }
 }

 function paint(){
  if(!model)return
  const agents=model.agents,running=current?.status==='running'
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.page===page))
  view.dataset.page=page
  const changes=page==='changes',tech=page==='technical'
  $('.sb-main').hidden=changes
  $('.sb-changes').hidden=!changes
  $('.sb-meters').hidden=changes||tech&&!!agents.length
  if(changes){
   updateChanges(current?.diff||'')
   return
  }
  const focus=agents.find(a=>a.id===selected)||(!tech&&agents.length===1?agents[0]:null)
  const useTiles=!focus&&!tech&&agents.length>1
  blank.hidden=agents.length>0
  tiles.hidden=!useTiles
  monitor.hidden=!tech||!agents.length
  $('.sb-console').hidden=useTiles&&display||!agents.length
  back.hidden=!selected
  $('.sb-main .sb-heading b').textContent=selected?'Agent activity':agents.length?'Agents · '+agents.length:'Agents'
  $('.sb-main .sb-heading span').textContent=model.calls?model.calls+' tool call'+(model.calls===1?'':'s'):''
  if(!agents.length){
   $('.sb-blank strong').textContent=running?'Starting Codex…':tech?'No tool calls yet':'Waiting for a prompt'
   $('.sb-blank span').textContent=tech?'This view tracks tools and context by agent.':'Agent activity will appear here.'
   return
  }
  if(useTiles){
   if(!display){
    const list=document.createDocumentFragment()
    for(const agent of agents){
     const row=element('button','member')
     row.type='button';row.dataset.agent=agent.id;row.onclick=()=>choose(agent.id)
     row.style.setProperty('--member-color',agent.accent)
     const title=element('b','',agent.name)
     const status=agent.status==='done'?'Done':agent.status==='crashed'?'Stopped':agent.task||'Working'
     const info=element('span','',agent.role+' · '+status)
     row.append(title,info,element('small','',amount(agent.tokens)+' tok'))
     list.append(row)
    }
    tiles.replaceChildren(list)
    $('.sb-agent').textContent='Tool log'
    $('.sb-agent').style.color=''
    updateLog(null)
    return
   }
   tiles.style.setProperty('--rows',Math.ceil(agents.length/(agents.length>6?4:3)))
   panels(tiles,'tiles')
   return
  }
  if(tech){
   monitor.style.setProperty('--agents',agents.length)
   panels($('.sb-table'),'table');panels($('.sb-history'),'timeline')
  }
  const header=$('.sb-agent')
  if(focus){
   header.style.color=focus.accent
   const info=element('span','',integer(focus.tokens)+' tok'+(contexts.has(focus.id)?' · '+Math.round(focus.fill*100)+'% context':''))
   header.replaceChildren(element('b','',focus.name+' · '+focus.role),info)
  }else{
   header.style.color='';header.textContent='Tool log'
  }
  updateLog(focus)
 }

 function updateChanges(patch){
  if(patch===lastDiff)return
  lastDiff=patch
  wrap.hidden=!patch
  const stats=$('.sb-changes .sb-heading span')
  if(patch){
   const {added,removed}=renderChanges(diff,patch)
   stats.replaceChildren(element('span','sb-add','+'+added),element('span','sb-del','−'+removed))
  }else{
   stats.textContent=''
   diff.replaceChildren(element('div','sb-muted','No file changes in this turn'))
  }
 }

 function render(session,limits){
  const showPlan=!display&&[limits?.primary,limits?.secondary].some(value=>Number.isFinite(value?.usedPercent))
  const limitsKey=showPlan?JSON.stringify(limits):null
  $('.sb-limits .sb-heading b').textContent=showPlan?'Codex limits':'Session'
  if(showPlan&&limitsKey!==lastLimits)allowance($('.sb-bars'),limits)
  lastLimits=limitsKey
  const data=session?.events||[],patch=session?.diff||''
  const switched=current?.id!==session?.id
  current=session
  if(switched){
   selected=null;logKey=null;lastDiff=null;diff.scrollTop=0
   for(const body of [tiles,log,diff,$('.sb-agent'),$('.sb-table'),$('.sb-history')])body.replaceChildren()
  }
  $('.sb-tabs i').hidden=!patch
  if(page==='changes')updateChanges(patch)
  const next=[session?.id,session?.status,data.length,data.at(-1)?.t,showPlan].join('/')
  if(key===next)return
  key=next
  // Preserve the indexed prefix across model output updates in long-running chats.
  if(!makeFrame||switched||events.length>data.length||(events.length&&events.at(-1).t!==data[events.length-1]?.t)){
   events=[]
   makeFrame=timeline(events,new Map(),1200,true)
   project=projection(events)
  }
  for(let i=events.length;i<data.length;i++)events.push(data[i])
  // The shared renderer interpolates token counts for 420ms. Show reported totals here.
  const time=(data.at(-1)?.t||0)+.5
  frame=makeFrame(time,1)
  model=project(frame,null)
  history=events.filter(e=>['spawn','finish','crash','tool','handoff','file','build'].includes(e.kind))
  contexts=new Set(events.filter(e=>e.kind==='context').map(e=>e.id))
  if(!showPlan)sessionStats($('.sb-bars'),model,events,contexts)
  const usage=events.filter(e=>e.kind==='usage')
  const state=$('.sb-state')
  state.dataset.status=session?.status||'idle'
  state.textContent=({running:'Working',stopping:'Stopping',error:'Stopped'})[session?.status]||'Idle'
  const total=frame.total
  $('.sb-total strong').textContent=integer(total.tokens)
  $('.sb-total small').textContent=amount(total.input)+' in · '+amount(total.output)+' out'
  graph($('.sb-total svg'),usage)
  paint()
 }
 const observer=new ResizeObserver(()=>paint())
 observer.observe(root)
 render(null,null)
 return {render,clear(){page='activity';selected=null;key=null;render(null,null)}}
}
