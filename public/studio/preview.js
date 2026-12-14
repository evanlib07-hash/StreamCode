import {cast,symbol,stamp} from './stream-ui.js'
import {splitter} from './resize.js'
import {sampleChat,sampleEvents,sampleSnippets,length} from './stream-demo.js'
const $=s=>document.querySelector(s)
const visual=cast({header:$('#lc-bar'),stage:$('#lc-stage'),wrapper:document.body,preview:true})
const updateChat=sampleChat($('#lc-lines')),feed=sampleEvents()
let storage
try{storage=window.localStorage}catch{storage={getItem(){},setItem(){}}}
splitter($('main'),$('#splitter'),storage,'replaySplit')
const slider=$('#lc-controls input'),select=$('#lc-controls select'),play=$('.lc-toggle'),speed=$('.lc-speed')
let now=345,paused=matchMedia('(prefers-reduced-motion:reduce)').matches,rate=2,previous=performance.now()
function paint(){
 const events=feed.filter(e=>e.t<=now)
 const stats=visual.update(events,now,now<715?'running':'idle','preview',sampleSnippets(events))
 updateChat(stats,now)
 slider.style.setProperty('--pos',now/length*100+'%');slider.value=now
 $('#lc-controls time').textContent=stamp(now)+' / '+stamp(length)
 const phase=now<53?22:now<493?335:now<531?501:now<709?582:717
 if(select.value!==String(phase))select.value=phase
}
function updatePlay(){
 play.innerHTML=symbol(paused?'play':'pause')
 play.title=paused?'Play replay':'Pause replay';play.setAttribute('aria-label',play.title)
 document.body.classList.toggle('lc-paused',paused)
 previous=performance.now()
}
function jump(t){now=Math.min(length,Math.max(0,t));previous=performance.now();paint()}
slider.oninput=()=>jump(+slider.value)
select.onchange=()=>jump(+select.value)
play.onclick=()=>{paused=!paused;updatePlay()}
speed.onclick=()=>{rate=rate===1?2:rate===2?5:rate===5?10:1;speed.textContent=rate+'×'}
document.addEventListener('keydown',e=>{
 if(e.target.closest('select,input,button')||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='Space'){e.preventDefault();play.click()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')jump(now+(e.key==='ArrowRight'?15:-15))
})
updatePlay();paint()
setInterval(()=>{
 const t=performance.now()
 if(!paused&&!document.hidden){
  now+=Math.min(0.35,(t-previous)/1000)*rate
  if(now>length)now=0
  paint()
 }
 previous=t
},150)
