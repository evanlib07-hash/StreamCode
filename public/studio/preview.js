import {fullTalk} from './full-talk.js'
import {cast,symbol,stamp} from './stream-ui.js'
import {splitter} from './resize.js'
import {sampleChat,sampleEvents,sampleSnippets,chapters,length} from './stream-demo.js'
const $=s=>document.querySelector(s)
const visual=cast({header:$('#lc-bar'),stage:$('#lc-stage'),wrapper:document.body,preview:true})
const full=fullTalk({header:$('#lc-bar'),stage:$('#lc-stage'),replay:true})
const updateChat=sampleChat($('#lc-lines')),feed=sampleEvents()
let storage
try{storage=window.localStorage}catch{storage={getItem(){},setItem(){}}}
splitter($('main'),$('#splitter'),storage,'replaySplit')
const slider=$('#lc-controls input'),play=$('.lc-toggle'),speed=$('.lc-speed')
const elapsed=$('.lc-clock b'),rainButton=$('[data-a=rain]'),boostButton=$('[data-a=boost]')
const hide=$('.lc-clean-toggle'),leave=$('.lc-clean-leave')
const marks=chapters.map(([start,title,short],i)=>{
 const button=document.createElement('button')
 button.style.left=start/length*100+'%'
 button.dataset.chapter=i;button.dataset.short=short
 button.textContent=title;button.title=title+' · '+stamp(start)
 button.setAttribute('aria-label',title)
 button.onclick=()=>jump(start)
 $('.lc-chapters').append(button)
 return button
})
let now=576,paused=matchMedia('(prefers-reduced-motion:reduce)').matches,rate=1,previous=performance.now()
let rain=false,boost=false,drift=0,chapter=-1
function paint(){
 const events=feed.filter(e=>e.t<=now)
 const stats=visual.update(events,now,now<715?'running':'idle','preview',sampleSnippets(events))
 visual.race({time:now,playing:!paused&&!document.hidden,rate,rain,boost,drift})
 const index=chapters.findLastIndex(([start])=>start<=now)
 if(chapter!==index){
  chapter=index
  marks.forEach((button,i)=>{
   button.classList.toggle('reached',i<=chapter)
   button.setAttribute('aria-current',i===chapter?'step':'false')
  })
 }
 updateChat(stats,chapter)
 // The same replay clock drives each prompt, reply and in-game segment.
 const [start,,,prompt,reply]=chapters[chapter]
 const segment=now-start<4||now>=715?'talk':now-start<10?'plan':'build'
 full.update({stats,sample:{segment,prompt:now>=715?'What should we change next?':prompt,reply}})
 slider.parentElement.style.setProperty('--pos',now/length*100+'%')
 slider.value=now
 elapsed.textContent=stamp(now)
 slider.setAttribute('aria-valuetext',chapters[chapter][1]+' · '+stamp(now))
}
function updatePlay(){
 play.innerHTML=symbol(paused?'M6 4l14 8-14 8z':'M8 5v14m8-14v14')
 play.title=paused?'Play replay':'Pause replay';play.setAttribute('aria-label',play.title)
 document.body.classList.toggle('lc-paused',paused)
 speed.textContent=rate+'×'
 previous=performance.now()
 paint()
}
function jump(t){now=Math.min(length,Math.max(0,t));drift=0;previous=performance.now();paint()}
$('.ft-full').addEventListener('click',()=>jump(chapters[chapter][0]))
slider.oninput=()=>jump(+slider.value)
play.onclick=()=>{
 if(paused&&now===length){now=0;drift=0}
 paused=!paused;updatePlay()
}
speed.onclick=()=>{rate=rate===1?2:rate===2?5:rate===5?10:1;updatePlay()}
rainButton.onclick=()=>{rain=!rain;rainButton.setAttribute('aria-pressed',rain);paint()}
boostButton.onclick=()=>{boost=!boost;boostButton.setAttribute('aria-pressed',boost);paint()}
hide.innerHTML=symbol('M3 9V3h6M15 3h6v6M3 15v6h6m6 0h6v-6')
leave.innerHTML=symbol('M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6')
function clean(value){
 document.body.classList.toggle('lc-clean',value)
 ;(value?leave:hide).focus()
}
hide.onclick=()=>clean(true)
leave.onclick=()=>clean(false)
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return
 if(e.key==='Escape'&&document.body.classList.contains('lc-clean')){clean(false);return}
 if(e.target.closest('select,input,textarea'))return
 if(e.key.toLowerCase()==='f'&&!e.repeat&&document.body.dataset.scene==='sidecar')clean(!document.body.classList.contains('lc-clean'))
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play.click()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft')jump(now+(e.key==='ArrowRight'?15:-15))
})
document.addEventListener('visibilitychange',()=>{previous=performance.now();paint()})
updatePlay()
setInterval(()=>{
 const t=performance.now()
 if(!paused&&!document.hidden){
  const delta=Math.min(.35,(t-previous)/1000)*rate
  now+=delta
  if(boost)drift+=delta*.65
  if(now>=length){now=length;paused=true;updatePlay()}
  else paint()
 }
 previous=t
},100)
