import {streamStats} from '../../shared/stream-stats.js'
import {stack} from './stack.js'
import {sidecar} from './sidecar.js'

const paths={
 split:'M3 4h18v16H3zM10 4v16m0-8h11m-5.5-8v16',
 grid:'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v5H3zM14 15h7v5h-7z',
 focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 collapse:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
 chat:'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5',
 close:'M5 5l14 14M5 19 19 5',next:'M9 5l7 7-7 7',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v6l3 1.5',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
 check:'m5 12 4 4L19 6',play:'M6 4l13 8-13 8z',pause:'M8 5v14m8-14v14',
 signal:'M3 18h.1M8 14v4m5-9v9m5-14v14',
 lab:'M5 4h14v10H5zm3 16 4-6 4 6',send:'M5 12h14m-6-6 6 6-6 6',
 code:'M4 5l7 7-7 7m9 0h7',reload:'M3 11a9 9 0 1 1 2 7M3 4v7h7'
}
export const symbol=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[path]||path)+'"/></svg>'
export const fmt=n=>Math.floor(n).toLocaleString('en-US')
export const stamp=seconds=>[...(seconds>=3600?[Math.floor(seconds/3600)]:[]),Math.floor(seconds/60)%60,Math.floor(seconds)%60].map(n=>String(n).padStart(2,'0')).join(':')
const safeGet=key=>{try{return localStorage.getItem(key)}catch{}}

export function cast({header,stage,wrapper,preview=false,display=false,exit}){
 const params=new URLSearchParams(location.search)
 let picked=null,stats,events=[],state,view,last,session,snippets={},agentPreview
 const $=selector=>stage.querySelector(selector)
 const top=selector=>header.querySelector(selector)
 const focus=()=>wrapper.classList.contains('lc-expanded')
 header.classList.add('lc-header')
 const offline=location.protocol==='file:'
 const pref='larp-layout-v3'
 let current=display?'stack':params.get('view')==='stack'?'stack':params.has('view')||preview?'sidecar':safeGet(pref)==='stack'?'stack':'sidecar'
 header.innerHTML=`<div class="lc-logo"><i></i><b>LARP<span>CODE</span></b><em>${preview?'Replay':'Workspace'}</em></div>
  <nav aria-label="Workspace layout">
   ${preview||display?'':'<button class="lc-close" title="Chat only">'+symbol('chat')+'Chat</button>'}
   <button class="lc-side" title="Game and agents">${symbol('M2 4h20v16H2zM2 15h20M9 15v5m6-5v5')}Sidecar</button>
   <button class="lc-split" title="Agent terminals">${symbol('split')}Stack</button>
   <button class="lc-focus" title="Agents only">${symbol('grid')}Agents only</button>
  </nav>
  <div class="lc-right">
   ${display?'':preview?'<button class="lc-use">'+(offline?'Full screen '+symbol('focus'):'Open app '+symbol('send'))+'</button>':'<a href="/styles" target="_blank" rel="noopener" class="lc-compare" title="Play a sample session">'+symbol('play')+'Replay</a><button class="lc-obs" title="Stream this chat in OBS">'+symbol('signal')+'OBS</button>'}
  </div>`
 if(display)header.hidden=true
 stage.classList.add('lc-stage')
 stage.innerHTML=`<div class="lc-metrics">
   <div class="lc-total"><div><span>Tokens used</span><strong></strong></div><svg viewBox="0 0 150 46" preserveAspectRatio="none" aria-label="Session token trend"><defs><linearGradient id="lc-fill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><path fill="url(#lc-fill)"/><path fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2"/></svg></div>
   <div class="lc-count"><span>Subagents</span><strong></strong><small></small></div>
   <div class="lc-tools"><span>Tool calls</span><strong></strong></div>
   <div class="lc-files"><span>Files changed</span><strong></strong><small></small></div>
  </div>
  <div class="lc-stagebar"><div class="lc-live"><i></i><b></b></div><span class="lc-sub"></span>
   <button class="lc-lead" data-unit="lead"><i></i><span>Lead</span></button>
   <span class="lc-run"></span><time></time></div>
  <div class="lc-field"></div>
  <div class="lc-detail" hidden></div>
  <div class="lc-feed"><span class="lc-fmark">${symbol('code')}</span><b></b><span class="lc-task"></span><small></small></div>`
 const field=$('.lc-field'),detail=$('.lc-detail'),left=$('.lc-sub')
 function resetView(){
  view=document.createElement('div');view.className='lc-art viz-stack'
  field.replaceChildren(view)
 }
 const game=display?null:sidecar(stage,choose,preview,draw)
 function selectScene(next,remember=true){
  current=next==='stack'||display?'stack':'sidecar'
  if(remember&&!preview&&!display)try{localStorage.setItem(pref,current)}catch{}
  picked=null;expand(false)
 }
 function expand(value){
  const show=current==='sidecar'&&!value
  if(!show)game?.leave()
  wrapper.dataset.scene=show?'sidecar':'stack'
  stage.classList.toggle('sc-active',show)
  wrapper.classList.toggle('lc-expanded',value)
  top('.lc-side').setAttribute('aria-pressed',String(show))
  top('.lc-focus').setAttribute('aria-pressed',String(value))
  top('.lc-split').setAttribute('aria-pressed',String(!value&&!show))
  requestAnimationFrame(draw)
 }
 function choose(id){
  picked=id===picked?null:id;draw()
 }
 stage.addEventListener('click',e=>{
  const el=e.target.closest('[data-unit]')
  if(el&&!display)choose(el.dataset.unit)
  if(e.target.closest('.lc-dismiss'))choose(null)
 })
 top('.lc-side').onclick=()=>{game?.dock();selectScene('sidecar')}
 top('.lc-split').onclick=()=>selectScene('stack')
 top('.lc-focus').onclick=()=>expand(true)
 if(exit&&!display)top('.lc-close').onclick=exit
 if(preview&&offline){
  const button=top('.lc-use')
  document.addEventListener('fullscreenchange',()=>{
   button.innerHTML=document.fullscreenElement?'Exit full screen '+symbol('collapse'):'Full screen '+symbol('focus')
  })
  button.onclick=async()=>{
   try{await (document.fullscreenElement?document.exitFullscreen():wrapper.requestFullscreen())}
   catch{button.textContent='Use F11'}
  }
  if(!document.fullscreenEnabled)button.hidden=true
 }else if(preview)top('.lc-use').onclick=()=>{
  const recent=safeGet('recentThread')
  window.open('/?stream=1&view='+current+(recent?'#'+encodeURIComponent(recent):''),'_blank','noopener')
 }
 function draw(){
  if(!stats||!view||!stage.clientWidth)return
  const agent=stats.agents.find(a=>a.id===picked)
  $('.lc-lead').setAttribute('aria-pressed',String(!!agent&&agent===stats.agents[0]))
  if(!agent)picked=null
  if(game&&stage.classList.contains('sc-active')){
   game.update(stats,picked,events,snippets,agentPreview,session)
   if(!stage.classList.contains('sc-away'))return
  }
  if(!stats.agents.length){
   if(!view.querySelector('.lc-wait')){
    view.innerHTML='<div class="lc-wait"><div aria-hidden="true"><i>[•_•]</i><i>[^_^]</i><i>[&gt;_&lt;]</i></div><b>Stack is ready</b><span>Send a prompt to see each agent work in its own terminal.</span><a href="/styles" target="_blank" rel="noopener">Watch a sample run ↗</a></div>'
    if(display)view.querySelector('a').remove()
   }
  }else{
   if(view.querySelector('.lc-wait'))view.replaceChildren()
   stack(view,stats,picked,events,snippets)
  }
  detail.hidden=!agent
  if(agent){
   if(!detail.firstChild){
    detail.innerHTML='<div class="lc-dname"><b></b><span></span></div><div>Tokens<b></b></div><div>Tools<b></b></div><div>Files<b></b></div><div>Context<b></b></div><div>Time<b></b></div><button aria-label="Clear focus" class="lc-dismiss">'+symbol('close')+'</button>'
   }
   detail.style.setProperty('--unit',agent.color)
   const values=[agent.name+' · '+agent.role,fmt(agent.total),fmt(agent.tools),fmt(agent.files),agent.fill==null?'—':Math.round(agent.fill*100)+'%',stamp(agent.elapsed)]
   detail.querySelectorAll('b').forEach((b,i)=>b.textContent=values[i])
   detail.querySelector('span').textContent=agent.status==='done'?'Finished':agent.status==='crashed'?'Stopped':agent.task||'Working'
   detail.title=fmt(agent.input)+' in · '+fmt(agent.output)+' out'
  }
  const item=events.findLast(e=>(!agent||e.id===agent.id)&&['spawn','tool','file','build','handoff','finish','crash'].includes(e.kind))
  const unit=stats.agents.find(a=>a.id===item?.id)
  const feed=$('.lc-feed')
  feed.style.setProperty('--unit',unit?.color||'var(--acid)')
  feed.querySelector('b').textContent=unit?.name||'Ready'
  const task=item?({spawn:'Joined the run',tool:item.task,file:item.path+'  +'+item.added+' −'+item.removed,build:item.label+(item.ok?' passed':' failed'),handoff:'Delegated to '+(stats.agents.find(a=>a.id===item.to)?.name||'worker'),finish:'Finished',crash:item.reason||'Stopped'})[item.kind]:'Waiting for activity'
  $('.lc-task').textContent=task
  feed.querySelector('small').textContent=fmt(stats.input)+' in  /  '+fmt(stats.output)+' out'
 }
 function update(source,now,status='running',sessionId='preview',code={},previewData){
  if(session!==sessionId){session=sessionId;picked=null;last=null;stats=null;resetView()}
  const key=[source.length,source.at(-1)?.t,Math.floor(now),status,JSON.stringify(code),JSON.stringify(previewData)].join('-')
  if(last===key)return stats
  last=key;events=source;state=status;snippets=code;agentPreview=previewData
  const live=state==='running'||state==='stopping'
  stats=streamStats(source,now,live)
  $('.lc-total strong').textContent=fmt(stats.total)
  $('.lc-count strong').textContent=stats.spawned
  $('.lc-count small').textContent=stats.active?stats.active+' active':stats.finished?stats.finished+' done':''
  $('.lc-tools strong').textContent=fmt(stats.tools)
  $('.lc-files strong').textContent=fmt(stats.files)
  $('.lc-files small').textContent=stats.added||stats.removed?'+'+fmt(stats.added)+'  −'+fmt(stats.removed):''
  $('.lc-total').title=fmt(stats.input)+' input · '+fmt(stats.output)+' output'
  const n=stats.history.length-1,h=stats.history,points=['M0 45']
  const stride=Math.max(1,Math.ceil(n/65))
  for(let i=stride;i<n;i+=stride)points.push('L'+(150*i/n).toFixed(1)+' '+(45-41*h[i]/(stats.total||1)).toFixed(2))
  points.push('L150 '+(stats.total?4:45))
  const paths=$('.lc-total svg').querySelectorAll('path')
  paths[0].setAttribute('d',points.join(' ')+' V46H0Z');paths[1].setAttribute('d',points.join(' '))
  const marker=$('.lc-live')
  marker.classList.toggle('running',live)
  marker.querySelector('b').textContent=preview?'Replay':live?'Running':state==='error'||stats.agents[0]?.status==='crashed'?'Stopped':stats.agents.length?'Complete':'Idle'
  left.textContent=stats.spawned?stats.active+' active · '+stats.finished+' done'+(stats.failed?' · '+stats.failed+' stopped':''):live?'Lead agent':''
  const lead=$('.lc-lead');lead.hidden=!stats.agents.length
  if(stats.agents.length){
   lead.dataset.unit=stats.agents[0].id
   lead.style.color=stats.agents[0].color
  }
  lead.querySelector('span').textContent=(stats.agents[0]?.name||'Codex')+' · Lead'
  const build=$('.lc-run')
  build.hidden=!stats.build
  if(stats.build){build.textContent=(stats.build.ok?'✓ ':'× ')+stats.build.label+(stats.build.ok?' passed':' failed');build.classList.toggle('bad',!stats.build.ok)}
  $('time').textContent=stamp(stats.elapsed)
  draw();return stats
 }
 expand(display&&params.get('focus')==='1')
 if(!display)window.addEventListener('keydown',e=>{
  if(!stage.clientWidth||e.target.closest('input,select,textarea,[contenteditable],dialog')||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape'){if(picked)choose(null);else if(focus())expand(false)}
 })
 const size=new ResizeObserver(draw);size.observe(field)
 return {update,expand,choose,redraw:draw,selectScene,leave:()=>game?.leave(),project:id=>game?.project(id),race:data=>game?.race(data),get view(){return current}}
}
