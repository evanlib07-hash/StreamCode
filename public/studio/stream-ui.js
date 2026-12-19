import {streamStats} from '../../shared/stream-stats.js'
import {storage} from './preferences.js'
import {sidecar} from './sidecar.js'

const paths={
 focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 collapse:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
 chat:'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5',
 send:'M5 12h14m-6-6 6 6-6 6'
}
export const symbol=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[path]||path)+'"/></svg>'
export const stamp=seconds=>[...(seconds>=3600?[Math.floor(seconds/3600)]:[]),Math.floor(seconds/60)%60,Math.floor(seconds)%60].map(n=>String(n).padStart(2,'0')).join(':')

export function cast({header,stage,wrapper,preview=false,exit}){
 let picked=null,stats,events=[],last,session,snippets={},agentPreview
 const offline=location.protocol==='file:'
 wrapper.dataset.scene='sidecar'
 header.classList.add('lc-header')
 header.innerHTML=`<div class="lc-logo"><i></i><b>Stream <span>Code</span></b><em>${preview?'Replay':'Main'}</em></div>
  <div class="lc-right">
   ${preview?'<button class="lc-use">'+(offline?'Full screen '+symbol('focus'):'Open app '+symbol('send'))+'</button>':
    '<button class="lc-close" title="Chat only">'+symbol('chat')+'Chat</button>'}
  </div>`
 const button=header.querySelector('button')
 wrapper.dataset.visualization='terminal'
 if(!preview)button.onclick=exit
 else if(offline){
  document.addEventListener('fullscreenchange',()=>{
   button.innerHTML=document.fullscreenElement?'Exit full screen '+symbol('collapse'):'Full screen '+symbol('focus')
  })
  button.onclick=async()=>{
   try{await (document.fullscreenElement?document.exitFullscreen():wrapper.requestFullscreen())}
   catch{button.textContent='Use F11'}
  }
  if(!document.fullscreenEnabled)button.hidden=true
 }else button.onclick=()=>{
  const recent=storage.getItem('recentThread')
  window.open('/?stream=1'+(recent?'#'+encodeURIComponent(recent):''),'_blank','noopener')
 }
 stage.classList.add('lc-stage')
 const game=sidecar(stage,choose,preview,draw)
 function choose(id){
  picked=id===picked?null:id;draw()
 }
 function draw(){
  if(!stats||!stage.clientWidth)return
  if(picked&&!stats.agents.some(a=>a.id===picked))picked=null
  game.update(stats,picked,events,snippets,agentPreview,session)
 }
 function update(source,now,status='running',sessionId='preview',code={},previewData){
  if(session!==sessionId){session=sessionId;picked=null;last=null}
  const key=[wrapper.classList.contains('stream-safe'),source.length,source.at(-1)?.t,Math.floor(now),status,JSON.stringify(code),JSON.stringify(previewData)].join('-')
  if(last===key)return stats
  last=key;events=source;snippets=code;agentPreview=previewData
  stats=streamStats(source,now,status==='running'||status==='stopping')
  draw();return stats
 }
 window.addEventListener('keydown',e=>{
  if(!picked||!stage.clientWidth||e.target.closest('input,select,textarea,[contenteditable],dialog')||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape')choose(null)
 })
 new ResizeObserver(draw).observe(stage)
 return {update,choose,redraw:draw,leave:game.leave,project:game.project,race:game.race}
}
