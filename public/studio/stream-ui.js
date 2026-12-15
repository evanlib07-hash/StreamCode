import {streamStats} from '../../shared/stream-stats.js'
import {sidecar} from './sidecar.js'

const paths={
 style:'M3 4h18v6H3zM3 14h7v6H3zM14 14h7v6h-7z',
 focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 collapse:'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
 chat:'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5',
 send:'M5 12h14m-6-6 6 6-6 6'
}
export const symbol=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(paths[path]||path)+'"/></svg>'
export const stamp=seconds=>[...(seconds>=3600?[Math.floor(seconds/3600)]:[]),Math.floor(seconds/60)%60,Math.floor(seconds)%60].map(n=>String(n).padStart(2,'0')).join(':')
const safeGet=key=>{try{return localStorage.getItem(key)}catch{}}

// One preference per local browser profile. The offline replay can also run
// with storage disabled, in which case the choice lasts for this page.
function styleMenu(header,wrapper){
 const key='larp-visualization-v1',styles=['Terminal','Arcade','Broadcast']
 const parent=document.createElement('div')
 parent.className='lc-styles'
 parent.innerHTML=`<button type="button" class="lc-style" aria-label="Style" aria-haspopup="menu" aria-expanded="false">
  ${symbol('style')}<span>Style</span><b></b>${symbol('M6 9l6 6 6-6')}
 </button><div role="menu" aria-label="Agent style" hidden></div>`
 const trigger=parent.firstElementChild,menu=parent.lastElementChild
 const choices=styles.map(name=>{
  const button=document.createElement('button')
  button.type='button';button.tabIndex=-1;button.setAttribute('role','menuitemradio')
  button.textContent=name
  button.onclick=()=>{
   select(name);close(true)
   try{localStorage.setItem(key,name)}catch{}
  }
  menu.append(button)
  return button
 })
 function select(name){
  wrapper.dataset.visualization=name.toLowerCase()
  trigger.title='Style · '+name
  trigger.querySelector('b').textContent=name
  choices.forEach(button=>button.setAttribute('aria-checked',String(button.textContent===name)))
 }
 function close(refocus){
  menu.hidden=true;trigger.setAttribute('aria-expanded','false')
  if(refocus)trigger.focus({preventScroll:true})
 }
 function open(){
  menu.hidden=false;trigger.setAttribute('aria-expanded','true')
  menu.querySelector('[aria-checked=true]').focus({preventScroll:true})
 }
 trigger.onclick=()=>menu.hidden?open():close(true)
 parent.onkeydown=e=>{
  if(e.key==='Tab'){close(true);return}
  if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopPropagation();close(true);return}
  if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
  e.preventDefault();e.stopPropagation()
  if(menu.hidden)return open()
  const i=choices.indexOf(document.activeElement),n=choices.length
  choices[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowDown'?1:-1)+n)%n].focus()
 }
 document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!parent.contains(e.target))close(false)},true)
 parent.addEventListener('focusout',e=>{if(!menu.hidden&&!parent.contains(e.relatedTarget))close(false)})
 header.querySelector('.lc-right').prepend(parent)
 const saved=safeGet(key)
 select(styles.includes(saved)?saved:styles[0])
}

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
 styleMenu(header,wrapper)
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
  const recent=safeGet('recentThread')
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
