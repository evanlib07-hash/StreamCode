import {timeline} from './timeline.js'
import {gamePlayer,localURL} from './player.js'
import {divider,movable,popout} from './float.js'
import {crew} from './crew.js'

const icon=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
const control=(id,title,path)=>'<button type="button" class="sc-'+id+'" aria-label="'+title+'" title="'+title+'">'+icon(path)+'</button>'

export function sidecar(stage,choose,preview,redraw){
 const layout=document.createElement('section')
 layout.className='sc-layout'
 layout.setAttribute('aria-label','Sidecar')
 layout.innerHTML=`<section class="sc-game" aria-label="Game preview">
   <div class="sc-media"></div>
   <div class="sc-wait" aria-hidden="true"><i></i><span>Waiting for agents</span><small>The preview appears here when an agent starts building something visual.</small></div>
   <div class="sc-overlay">
    <div class="sc-badge" title="Drag to float · Double-click to dock" tabindex="0" aria-label="Move game preview"><i></i><b>Preview</b><span></span></div>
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
  <div class="sc-crew"></div>`
 stage.append(layout)
 const $=name=>layout.querySelector('.sc-'+name)
 const rest=()=>({kind:preview?'demo':'waiting'})
 layout.dataset.source=rest().kind
 const game=$('game'),media=$('media'),badge=$('badge'),sub=badge.querySelector('span')
 const btn=name=>game.querySelector('.sc-'+name)
 const mini=btn('mini'),pop=btn('pop'),max=btn('max'),sourceButton=btn('source')
 const note=btn('message'),surface=gamePlayer(media)
 const agents=crew($('crew'),choose)
 const builds=timeline(game)
 let spec=rest(),stream,scope,noticeTimer,agentPreview=null,agentSession=null,manualSource=false,reloadTimer,handledReload=null,clock={time:576,rate:1,playing:!matchMedia('(prefers-reduced-motion:reduce)').matches,stage:4},since=performance.now()
 const say=text=>{clearTimeout(noticeTimer);note.hidden=false;note.textContent=text;noticeTimer=setTimeout(()=>note.hidden=true,4500)}
 function updateBadge(){
  badge.querySelector('b').textContent=spec.agent?'Agent preview':spec.kind==='waiting'?'Preview':spec.kind==='demo'?(preview?'Preview':'Demo'):'Live'
  sub.textContent=spec.kind==='waiting'?'Waiting for agents':spec.kind==='demo'?(preview?'Build 0'+(1+[140,278,415,554].filter(n=>clock.time>=n).length):'Harbor City'):spec.kind==='capture'?'Window':new URL(spec.url).host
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
  if(spec.kind==='url')surface.show(value?{kind:'idle'}:spec)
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
 max.onclick=async()=>{
  try{
   if(document.fullscreenElement===game)await document.exitFullscreen()
   else await game.requestFullscreen()
  }catch{say('Full screen is unavailable in this window.')}
 }
 document.addEventListener('fullscreenchange',()=>{
  const full=document.fullscreenElement===game
  max.title=full?'Exit full screen':'Expand preview';max.setAttribute('aria-label',max.title)
  if(!popup.ready){mini.hidden=full;pop.hidden=full||location.protocol==='file:'||!window.BroadcastChannel}
 })
 function endCapture(){
  const old=stream;stream=null
  old?.getTracks().forEach(track=>track.stop())
 }
 function show(next,capture){
  endCapture()
  spec=next;stream=capture
  layout.dataset.source=game.dataset.source=spec.kind
  if(spec.kind==='url'&&spec.agent)layout.dataset.agentPreview='true';else delete layout.dataset.agentPreview
  if(stream){
   const live=stream
   stream.getVideoTracks()[0].onended=()=>{if(stream===live){show(agentPreview?{kind:'url',url:agentPreview.url,agent:true}:rest());say('Window sharing stopped.')}}
  }
  surface.show(popup.ready&&spec.kind==='url'?{kind:'idle'}:spec,stream)
  surface.sync(now());popup.share();updateBadge()
 }
 if(!preview){
  const dialog=document.createElement('dialog')
  dialog.className='sc-sources';dialog.setAttribute('aria-label','Game source')
  dialog.innerHTML=`<form><header><strong>Game preview</strong><button type="button" data-act="close" aria-label="Close">×</button></header>
   <button type="button" data-act="agent" hidden>Use agent preview</button>
   <label>Local game URL<input type="text" placeholder="http://localhost:5173" aria-label="Local game URL" autocomplete="off" spellcheck="false"></label>
   <div><button class="sc-link" type="submit">Load preview</button><button type="button" data-act="refresh">Reload</button></div>
   <p>Use a running local server. Some games block embedded views or module loading. If the preview is blank, share the game window.</p>
   <button type="button" data-act="window">Share a game window…</button>
   <p>Choose a game or simulator in the system picker. Only the picture appears here. No audio is captured.</p>
   <button type="button" data-act="demo">Show Harbor City demo</button>
   <p role="alert" hidden></p></form>`
  document.body.append(dialog)
  const action=n=>dialog.querySelector('[data-act='+n+']'),input=dialog.querySelector('input'),error=dialog.querySelector('[role=alert]')
  const showError=message=>{error.hidden=false;error.textContent=message}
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
   catch{showError('Use http://localhost or http://127.0.0.1 with your game’s port, such as 5173.')}
  }
  action('close').onclick=()=>dialog.close()
  action('demo').onclick=()=>{manualSource=!stream;show(stream?rest():{kind:'demo'});dialog.close()}
  action('agent').onclick=()=>{if(agentPreview){manualSource=false;show({kind:'url',url:agentPreview.url,agent:true});dialog.close()}}
  action('refresh').onclick=()=>{show(spec);dialog.close()}
  action('window').onclick=async()=>{
   if(!navigator.mediaDevices?.getDisplayMedia)return showError('Window sharing is unavailable in this browser.')
   const owner=scope
   action('window').disabled=true
   try{
    const capture=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
    if(!dialog.open||owner!==scope){capture.getTracks().forEach(t=>t.stop());return}
    show({kind:'capture'},capture);dialog.close()
   }catch(e){showError(e.name==='NotAllowedError'?'Window sharing was cancelled or denied.':'Unable to share that window. Try another source.')}
   finally{action('window').disabled=false}
  }
 }
 function setAgentPreview(value,sessionId){
  const switched=sessionId!==agentSession
  if(switched){agentSession=sessionId;manualSource=false;handledReload=null}
  const changed=agentPreview?.url!==value?.url
  agentPreview=value?.url?value:null
  if(manualSource||!(changed||switched))return
  if(agentPreview)show({kind:'url',url:agentPreview.url,agent:true})
  else if(spec.agent)show(rest())
 }
 window.addEventListener('pagehide',endCapture)
 show(spec)
 return {
  update(stats,picked,events,snippets,previewData,previewSessionId){
   setAgentPreview(previewData,previewSessionId)
   agents(stats,picked,events,snippets)
   builds.update(events,stats.agents||[],previewSessionId)
   // Reload for file changes that arrived since the last update, even when
   // later events landed in the same tick. History from before this view is skipped.
   if(handledReload===null)handledReload=events.length-1
   const fresh=events.slice(handledReload+1)
   handledReload=events.length-1
   if(spec.kind==='url'&&fresh.some(e=>e.kind==='reload'||e.kind==='file')){
    clearTimeout(reloadTimer)
    reloadTimer=setTimeout(()=>surface.show({kind:'url',url:spec.url}),800)
   }
  },
  race(next){clock=next;since=performance.now();surface.sync(clock);popup.sync();updateBadge()},
  dock(){float(false);popup.stop()},
  leave(){
   float(false);popup.stop()
   if(stream)show(rest())
  },
  project(id){
   if(scope&&scope!==id){
    popup.stop();float(false);manualSource=false;show(rest())
   }
   scope=id
  }
 }
}
