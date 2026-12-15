import {timeline} from './timeline.js'
import {gamePlayer,localURL,showPlayState} from './player.js'
import {divider,movable,popout} from './float.js'
import {crew} from './crew.js'
import {presence} from './presence.js'

const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
const control=(id,title,path)=>'<button type="button" class="sc-'+id+'" aria-label="'+title+'" title="'+title+'">'+icon(path)+'</button>'

export function sidecar(stage,choose,preview,redraw){
 const layout=document.createElement('section')
 layout.className='sc-layout'
 layout.setAttribute('aria-label','Main')
 layout.innerHTML=`<section class="sc-game" aria-label="Game preview">
   <div class="sc-media"></div>
   <div class="sc-wait" role="status"><i></i><span>Waiting for agents</span><small>The preview appears here when an agent starts building something visual.</small></div>
   <div class="sc-overlay">
    <div class="sc-heading">
     <div class="sc-badge" title="Drag to float · Double-click to dock" tabindex="0" aria-label="Move game preview"><i></i><b>Preview</b><span></span><em class="sc-mode" role="status" hidden></em></div>
     <button type="button" class="sc-watch-demo" hidden>Watch demo</button>
     <button type="button" class="sc-errors" aria-expanded="false" hidden></button>
     <ul class="sc-error-list" aria-label="Preview errors" tabindex="0" hidden></ul>
    </div>
    <div class="sc-actions">
     ${preview?'':'<button class="sc-source" type="button" title="Choose a game source">'+icon('M3 5h18v12H3zM8 21h8m-4-4v4')+'<span>Connect</span></button>'}
     ${control('mini','Float over workspace','M3 4h18v16H3zM11 11h8v7h-8z')}
     ${control('pop','Open floating window','M14 4h6v6M20 4 10 14M10 5H4v15h15v-6')}
     ${control('max','Expand preview','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')}
    </div>
   </div>
   <div class="sc-message" role="status" hidden></div>
   <button class="sc-corner" title="Resize floating preview" aria-label="Resize floating preview" hidden></button>
  </section>
  <div class="sc-divider" role="separator" tabindex="0" aria-orientation="horizontal" aria-label="Resize preview and agents" title="Drag to resize · Double-click to reset"></div>
  <div class="sc-foot"><div class="sc-crew"></div></div>`
 stage.append(layout)
 const $=name=>layout.querySelector('.sc-'+name)
 const rest=()=>({kind:preview?'demo':'waiting'})
 layout.dataset.source=rest().kind
 const game=$('game'),media=$('media'),badge=$('badge'),sub=badge.querySelector('span')
 const btn=name=>game.querySelector('.sc-'+name)
 const mini=btn('mini'),pop=btn('pop'),max=btn('max'),sourceButton=btn('source')
 const note=btn('message'),surface=gamePlayer(media,onLive)
 const agents=crew($('crew'),choose,preview)
 const builds=timeline(game,$('foot')),visitors=presence(layout)
 const mode=btn('mode'),watch=btn('watch-demo'),errors=btn('errors'),details=btn('error-list')
 let liveErrors=[],toolErrors=[],tester,reportedTester
 let spec=rest(),stream,scope,noticeTimer,agentPreview=null,agentSession=null,manualSource=false,reloadTimer,seen=0
 let clock={time:576,rate:1,playing:!matchMedia('(prefers-reduced-motion:reduce)').matches,stage:4},since=performance.now()
 const privateView=()=>document.body.classList.contains('stream-safe')
 const say=text=>{clearTimeout(noticeTimer);note.hidden=false;note.textContent=privateView()?'Preview updated':text;noticeTimer=setTimeout(()=>note.hidden=true,4500)}
 function expandErrors(open){
  details.hidden=!open
  errors.setAttribute('aria-expanded',String(open))
 }
 errors.onclick=()=>expandErrors(details.hidden)
 document.addEventListener('pointerdown',e=>{
  if(!details.hidden&&!details.contains(e.target)&&e.target!==errors)expandErrors(false)
 })
 game.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!details.hidden){expandErrors(false);errors.focus();e.stopPropagation()}
 })
 function renderErrors(){
  const rows=liveErrors.slice(0,50)
  // The same fault often occurs in both the live frame and the ship capture.
  if(spec.agent)for(const e of toolErrors.slice(0,50))if(!rows.some(r=>r?.message===e?.message))rows.push(e)
  details.replaceChildren()
  for(const e of rows){
   if(typeof e?.message!=='string'||!e.message)continue
   const li=document.createElement('li')
   li.textContent=privateView()?'Preview error · details hidden':e.message.slice(0,500)
   if(!privateView()&&typeof e.source==='string'&&e.source){
    const where=document.createElement('small')
    where.textContent=e.source.slice(0,200)+(Number.isInteger(e.line)&&e.line>0?' · line '+e.line:'')
    li.append(where)
   }
   details.append(li)
  }
  const n=details.childElementCount
  errors.hidden=!n
  errors.textContent=n+' error'+(n===1?'':'s')
  if(!n)expandErrors(false)
 }
 function updateMode(){
  const testing=spec.agent?tester:null
  if(reportedTester!==testing){reportedTester=testing;popup.setTester(testing)}
  showPlayState(game,mode,watch,surface,popup.ready?null:testing)
  // Taking over an agent preview collapses the overlay to a status line.
  game.classList.toggle('sc-manual',!!spec.agent&&game.dataset.play==='playable')
 }
 watch.onclick=()=>surface.watch()
 function onLive(data){
  if(data.larp==='load'||data.larp==='errors'){
   liveErrors=data.errors||[]
   renderErrors()
  }
  if(data.larp==='mode'||data.larp==='ready'||data.larp==='load')updateMode()
  if(spec.agent&&(data.larp==='rect'||data.larp==='ready'))visitors.message(data)
 }
 function updateBadge(){
  badge.querySelector('b').textContent=spec.agent?'Agent preview':spec.kind==='waiting'?'Preview':spec.kind==='demo'?(preview?'Preview':'Demo'):'Live'
  sub.textContent=spec.kind==='waiting'?'Waiting for agents':spec.kind==='demo'?(preview?'Build 0'+(1+[140,278,415,554].filter(n=>clock.time>=n).length):'Harbor City'):spec.kind==='capture'?'Window':privateView()?'Game':spec.folder||new URL(spec.url).host
  sub.title=sub.textContent
  btn('wait').querySelector('span').textContent=spec.kind==='starting'?'Starting preview…':'Waiting for agents'
  btn('wait').querySelector('small').hidden=spec.kind==='starting'
  updateMode()
  if(sourceButton)sourceButton.querySelector('span').textContent=spec.kind==='demo'||spec.kind==='waiting'?'Connect':'Source'
 }
 const move=floating=>{
  const parent=floating?document.body:layout
  if(parent.moveBefore)parent.moveBefore(game,floating?null:layout.firstChild)
  else parent.insertBefore(game,floating?null:layout.firstChild)
  stage.classList.toggle('sc-away',floating)
  requestAnimationFrame(redraw)
 }
 const float=movable(game,badge,btn('corner'),mini,move)
 divider(layout,$('divider'),preview?'sidecarDemoHeight':'sidecarHeight')
 function now(){
  const delta=clock.playing?(performance.now()-since)*clock.rate/1000:0
  return {...clock,time:clock.time+delta,drift:(clock.drift||0)+(clock.boost?.65*delta:0)}
 }
 function external(value){
  if(value)float(false)
  game.classList.toggle('sc-detached',value)
  if(spec.kind==='url'){
   if(value)visitors.reset()
   surface.show(value?{kind:'idle'}:spec)
   updateMode()
  }
  pop.setAttribute('aria-pressed',String(value))
  pop.title=value?'Dock preview':'Open floating window'
  pop.setAttribute('aria-label',pop.title)
  mini.hidden=max.hidden=value
  if(value){
   const dock=document.createElement('button')
   dock.className='sc-dock';dock.textContent='Preview is floating · Dock here'
   dock.onclick=()=>popup.stop();game.append(dock)
  }else btn('dock')?.remove()
 }
 const popup=popout({source:()=>spec,clock:now,video:surface.video,onOpen:()=>external(true),onClose:()=>external(false),onError:say})
 pop.hidden=location.protocol==='file:'||!window.BroadcastChannel
 pop.onclick=()=>popup.open()
 const fullScreen=()=>(document.fullscreenElement||document.webkitFullscreenElement)===game
 max.onclick=async()=>{
  try{
   if(fullScreen())await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
   else await (game.requestFullscreen||game.webkitRequestFullscreen).call(game)
  }catch{say('Full screen is unavailable in this window.')}
 }
 for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,()=>{
  const full=fullScreen()
  max.title=full?'Exit full screen':'Expand preview';max.setAttribute('aria-label',max.title)
  if(!popup.ready){mini.hidden=full;pop.hidden=full||location.protocol==='file:'||!window.BroadcastChannel}
 })
 function endCapture(){
  const old=stream;stream=null
  old?.getTracks().forEach(track=>track.stop())
 }
 function show(next,capture,keepFocus=false){
  clearTimeout(reloadTimer)
  if(!keepFocus){visitors.reset();builds.reset()}
  liveErrors=[];expandErrors(false)
  endCapture()
  spec=next;stream=capture
  layout.dataset.source=game.dataset.source=spec.kind
  if(spec.agent)layout.dataset.agentPreview='true';else delete layout.dataset.agentPreview
  if(stream){
   const live=stream
   stream.getVideoTracks()[0].onended=()=>{
    if(stream!==live)return
    manualSource=false;show(agentPreview||rest());redraw();say('Window sharing stopped.')
   }
  }
  surface.show(popup.ready&&spec.kind==='url'?{kind:'idle'}:spec,stream)
  surface.sync(now());updateBadge();popup.share();renderErrors()
 }
 if(!preview){
  const dialog=document.createElement('dialog')
  dialog.className='sc-sources';dialog.setAttribute('aria-label','Game source')
  dialog.innerHTML=`<form><header><strong>Game preview</strong><button type="button" data-act="close" aria-label="Close">×</button></header>
   <button type="button" data-act="agent" hidden>Use agent preview</button>
   <label>Local game URL<input type="text" placeholder="http://127.0.0.1:5173" aria-label="Local game URL" autocomplete="off" spellcheck="false"></label>
   <div><button class="sc-link" type="submit">Load preview</button><button type="button" data-act="refresh">Reload</button></div>
   <p>Use a running local server. Some games block embedded views or module loading.<span> If the preview is blank, share the game window.</span></p>
   <button type="button" data-act="window">Share a game window…</button>
   <p>Choose a game or simulator in the system picker. Only the picture appears here. No audio is captured.</p>
   <button type="button" data-act="demo">Show Harbor City demo</button>
   <p role="alert" hidden></p></form>`
  document.body.append(dialog)
  const action=n=>dialog.querySelector('[data-act='+n+']'),input=dialog.querySelector('input'),error=dialog.querySelector('[role=alert]')
  const showError=message=>{error.hidden=false;error.textContent=message}
  if(!navigator.mediaDevices?.getDisplayMedia){
   action('window').hidden=action('window').nextElementSibling.hidden=true
   dialog.querySelector('p span').hidden=true
  }
  sourceButton.onclick=()=>{
   error.hidden=true;input.value=spec.url||''
   action('refresh').hidden=spec.kind!=='url'
   action('demo').textContent=stream?'Stop sharing':'Show Harbor City demo'
   action('demo').hidden=spec.kind==='demo'
   action('agent').hidden=!agentPreview
   dialog.showModal();input.focus()
  }
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   try{const url=localURL(input.value);manualSource=true;show({kind:'url',url});dialog.close()}
   catch{showError('Use http://127.0.0.1 with your game’s port, such as 5173.')}
  }
  dialog.onclose=redraw
  action('close').onclick=()=>dialog.close()
  action('demo').onclick=()=>{manualSource=!stream;show(stream?(agentPreview||rest()):{kind:'demo'});dialog.close()}
  action('agent').onclick=()=>{if(agentPreview){manualSource=false;show(agentPreview);dialog.close()}}
  action('refresh').onclick=()=>{show(spec);dialog.close()}
  action('window').onclick=async()=>{
   if(!navigator.mediaDevices?.getDisplayMedia)return showError('Window sharing is unavailable in this browser.')
   const owner=scope
   action('window').disabled=true
   try{
    const capture=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
    if(!dialog.open||owner!==scope){capture.getTracks().forEach(t=>t.stop());return}
    manualSource=true;show({kind:'capture'},capture);dialog.close()
   }catch(e){showError(e.name==='NotAllowedError'?'Window sharing was cancelled or denied.':'Unable to share that window. Try another source.')}
   finally{action('window').disabled=false}
  }
 }
 function setAgentPreview(value,sessionId,events){
  const switched=sessionId!==agentSession||seen>events.length
  const fresh=switched?[]:events.slice(seen)
  seen=events.length
  if(switched){agentSession=sessionId;manualSource=false;toolErrors=[]}
  let url
  if(value?.url)try{url=localURL(value.url)}catch{}
  // Same folder and server on a follow-up means the current game can keep
  // running. A new server for that folder can show the existing page at once.
  const start=switched||url!==agentPreview?.url||fresh.some(e=>e.kind==='preview'&&!e.continuing)
  let changes=fresh
  if(start){
   // Reconstruct just the latest start, including a restart of the same URL.
   // Never load the previous project behind a loading screen.
   const index=events.findLastIndex(e=>e.kind==='preview')
   changes=events.slice(index+1)
   agentPreview=url?{kind:events[index]?.continuing?'url':'starting',url,folder:value.folder,agent:true}:null
   toolErrors=[]
  }
  const matches=e=>!e.url||e.url===url
  const opens=e=>e.kind==='ship'&&matches(e)||e.kind==='file'&&!!e.previewPath
  const reveal=agentPreview?.kind==='starting'&&changes.some(opens)
  if(reveal)agentPreview={...agentPreview,kind:'url'}
  const report=changes.findLast(e=>(e.kind==='errors'||e.kind==='ship')&&matches(e))
  if(report)toolErrors=Array.isArray(report.errors)?report.errors:[]
  if(!manualSource&&(start||reveal)){
   show(agentPreview||rest(),null,reveal&&!start)
   return
  }
  if(report&&spec.agent)renderErrors()
  if(spec.kind!=='url')return
  const reload=(fallback=false)=>popup.ready?popup.share(fallback):surface.show({...spec,demo:surface.demo})
  if(fresh.some(e=>e.kind==='reload')){
   clearTimeout(reloadTimer);reload()
  }else if(!surface.connected&&fresh.some(e=>e.kind==='file'&&(!spec.agent||e.previewPath))){
   clearTimeout(reloadTimer)
   // Give the injected client time to reconnect after an SSE navigation.
   reloadTimer=setTimeout(()=>{if(!surface.connected)reload(true)},800)
  }
 }
 window.addEventListener('pagehide',endCapture)
 window.addEventListener('larp:stream-safe',()=>{
  note.hidden=true;note.textContent=''
  updateBadge();renderErrors()
 })
 show(spec)
 return {
  update(stats,picked,events,snippets,previewData,previewSessionId){
   // Prefer the current tester until they finish. Pass only display fields
   // to the separate preview window, even when Stream safe is off.
   const active=stats.agents.filter(a=>a.testing&&a.status==='active')
   const current=active.find(a=>a.name===tester?.name&&a.color===tester?.color)||active[0]
   if(current?.name!==tester?.name||current?.color!==tester?.color){
    tester=current?{name:current.name,color:current.color}:null
    updateMode()
   }
   setAgentPreview(previewData,previewSessionId,events)
   // Rebuild cached version labels on privacy changes. Live cursors update in place.
   const logSession=privateView()?previewSessionId+'/safe':previewSessionId
   agents(stats,picked,events,snippets)
   const enabled=!!spec.agent&&!popup.ready,working=!preview&&stats.agents.some(a=>a.status==='active')
   builds.update(events,stats.agents,logSession,{enabled,snippets,starting:spec.kind==='starting',url:spec.url,working})
   visitors.update(events,stats.agents,snippets,previewSessionId,enabled)
  },
  race(next){clock=next;since=performance.now();surface.sync(clock);popup.sync();updateBadge()},
  leave(){
   float(false);popup.stop()
   visitors.reset();builds.reset()
   if(stream){manualSource=false;show(agentPreview||rest())}
  },
  project(id){
   if(scope&&scope!==id){
    popup.stop();float(false);manualSource=false;agentSession=agentPreview=null;show(rest())
   }
   scope=id
  }
 }
}
