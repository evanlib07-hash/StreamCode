// One quiet trigger and popover for model + reasoning effort. The hidden native
// <select id="model"> and <select id="effort"> stay the source of truth: app.js
// fills and reads them, the picker mirrors them and writes back with 'change'.
import {icon,usageRows} from './ui.js'

const short={none:'None',minimal:'Min',low:'Low',medium:'Med',high:'High',xhigh:'XHigh'}
const effortLabel=value=>short[value]||(value?value[0].toUpperCase()+value.slice(1):'')
// A model may support any subset of these levels. Keep their hues consistent
// between models, but space the gradient stops like the actual clickable dots.
const colors={none:'#a4adbe',minimal:'#97adff',low:'#64baff',medium:'#48dfb1',high:'#ffbf52',xhigh:'#ff7752',max:'#ff5baf',ultra:'#f474ff'}
const effortColor=value=>colors[value]||'#a4adbe'
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
let serial=0

export function modelPicker({trigger,model,effort,agents,speed}){
 const uid='mp'+(++serial)
 const name=el('span','mp-name'),level=el('span','mp-level')
 trigger.querySelector('.mp-label')?.replaceChildren(name,level)
 trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false')

 const pop=el('div','model-pop');pop.id=uid;pop.hidden=true
 trigger.setAttribute('aria-controls',uid+'-list')
 const search=el('label','mp-search'),input=el('input')
 input.type='text';input.placeholder='Search models…';input.spellcheck=false;input.autocomplete='off'
 input.setAttribute('aria-label','Search models');input.setAttribute('aria-controls',uid+'-list')
 search.append(icon('search'),input)
 const body=el('div','mp-body'),rail=el('div','mp-rail')
 rail.setAttribute('role','group');rail.setAttribute('aria-label','Coding agent')
 const agentButtons=['Codex','Claude Code'].map((label,index)=>{
  const button=el('button','mp-provider'),value=index?'claude':'codex'
  button.type='button';button.dataset.agent=value
  button.title=label;button.setAttribute('aria-label',label);button.append(icon(value))
  button.onclick=()=>{
   input.value=''
   agents.select(value);agents.refreshUsage();sync();renderUsage()
   input.focus({preventScroll:true})
  }
  rail.append(button)
  return button
 })
 const list=el('div','mp-list');list.id=uid+'-list';list.setAttribute('role','listbox');list.setAttribute('aria-label','Models')
 const empty=el('p','mp-empty','No matching models')
 const status=el('p','mp-empty')
 status.setAttribute('role','status')
 const models=el('div','mp-models')
 models.append(status,list);body.append(rail,models)
 const foot=el('div','mp-foot'),current=el('span','mp-current')
 const slider=el('div','mp-slider'),track=el('div','mp-track'),fill=el('i','mp-fill'),knob=el('i','mp-knob')
 slider.tabIndex=0;slider.setAttribute('role','slider');slider.setAttribute('aria-label','Reasoning effort')
 track.append(knob);slider.append(fill,track)
 const fast=el('button','mp-fast')
 fast.type='button';fast.title='Fast mode may use more of your provider’s allowance'
 fast.append(icon('fast'),document.createTextNode('Fast'))
 fast.onclick=()=>{speed.toggle();renderSpeed()}
 foot.append(current,slider,fast)
 const usage=el('div','mp-usage')
 usage.setAttribute('role','group');usage.setAttribute('aria-label','Plan usage')
 pop.append(search,body,usage,foot)
 document.body.append(pop)

 let rows=[],active=-1
 const options=()=>claude()?agents.models():[...model.options].map(o=>({value:o.value,label:o.textContent}))
 const levels=()=>[...effort.options].map(o=>o.value)
 const claude=()=>agents?.current()==='claude'
 const selectedValue=()=>claude()?agents.model():model.value
 function label(){
  const m=model.selectedOptions[0]
  name.textContent=claude()?(options().find(o=>o.value===selectedValue())?.label||'Claude Code'):m?.textContent||'Codex'
  const e=levels().length?effort.value:''
  level.textContent=effortLabel(e);level.hidden=!e
  level.style.setProperty('--mp-color',effortColor(e))
  trigger.title=[name.textContent,e&&effortLabel(e),speed.enabled()&&'Fast'].filter(Boolean).join(' · ')
  trigger.setAttribute('aria-label','Model and reasoning, '+trigger.title)
  trigger.classList.toggle('mp-fast-on',speed.enabled())
 }
 const levelText=value=>value?effortLabel(value):'Auto'
 function renderSpeed(){
  fast.hidden=!speed.available()
  fast.setAttribute('aria-pressed',String(speed.enabled()))
  foot.hidden=fast.hidden&&slider.hidden
  label()
 }
 let usageView
 function renderUsage(){
  if(pop.hidden)return
  const limits=agents?.usage()||null,view=JSON.stringify(limits)
  if(view!==usageView){usageView=view;usage.replaceChildren(...usageRows(limits))}
  if(usage.hidden!==!usage.children.length){usage.hidden=!usage.children.length;place()}
 }
 function setActive(i,scroll){
  active=rows.length?Math.max(0,Math.min(rows.length-1,i)):-1
  rows.forEach((r,k)=>r.classList.toggle('active',k===active))
  if(active<0)input.removeAttribute('aria-activedescendant')
  else{input.setAttribute('aria-activedescendant',rows[active].id);if(scroll)rows[active].scrollIntoView({block:'nearest'})}
 }
 function renderList(){
  const q=input.value.trim().toLowerCase()
  rows=[]
  list.replaceChildren()
  for(const [i,o] of options().entries()){
   if(q&&!o.label.toLowerCase().includes(q)&&!o.value.toLowerCase().includes(q))continue
   const row=el('div','mp-row'),selected=o.value===selectedValue()
   row.id=uid+'-o'+i;row.setAttribute('role','option');row.setAttribute('aria-selected',String(selected))
   row.dataset.value=o.value
   row.append(el('span','',o.label))
   if(selected)row.append(icon('check'))
   row.onpointermove=()=>{if(rows[active]!==row)setActive(rows.indexOf(row))}
   row.onclick=()=>choose(o.value)
   list.append(row);rows.push(row)
  }
  if(!rows.length)list.append(empty)
  const at=rows.findIndex(r=>r.dataset.value===selectedValue())
  setActive(q?0:at,true)
 }
 function renderEffort(){
  const all=levels(),i=all.indexOf(effort.value)
  slider.hidden=current.hidden=!all.length
  if(!all.length)return
  const text=levelText(effort.value)
  if(current.textContent!==text)current.replaceChildren(el('span','',text))
  foot.style.setProperty('--mp-color',effortColor(effort.value))
  track.querySelectorAll('.mp-dot').forEach(d=>d.remove())
  const step=all.length>1?100/(all.length-1):0
  const ramp=all.map(effortColor)
  fill.style.backgroundImage=all.length>1?'linear-gradient(to right,'+ramp.join(',')+')':'none'
  fill.classList.toggle('peak',all.length>1&&i===all.length-1)
  all.forEach((value,k)=>{
   const dot=el('button','mp-dot');dot.type='button';dot.tabIndex=-1
   dot.style.left=(k*step)+'%';dot.setAttribute('aria-label',levelText(value))
   dot.style.setProperty('--mp-stop',ramp[k])
   dot.classList.toggle('on',k<=i)
   dot.onclick=e=>{e.stopPropagation();setEffort(k)}
   track.append(dot)
  })
  const pos=Math.max(0,i)*step
  slider.style.setProperty('--mp-pos',pos+'%')
  slider.style.setProperty('--mp-progress',pos/100)
  slider.style.setProperty('--mp-glow',(4+pos*.12)+'px')
  slider.setAttribute('aria-valuemin','0');slider.setAttribute('aria-valuemax',String(all.length-1))
  slider.setAttribute('aria-valuenow',String(Math.max(0,i)));slider.setAttribute('aria-valuetext',text)
 }
 function setEffort(k){
  const all=levels()
  if(!all.length)return
  const value=all[Math.max(0,Math.min(all.length-1,k))]
  if(value===effort.value)return
  effort.value=value
  effort.dispatchEvent(new Event('change',{bubbles:true}))
 }
 const stepEffort=d=>setEffort(levels().indexOf(effort.value)+d)
 function choose(value){
  if(claude())agents.chooseModel(value)
  else if(value!==model.value){model.value=value;model.dispatchEvent(new Event('change',{bubbles:true}))}
  sync()
  input.focus({preventScroll:true})
 }
 function place(){
  const r=trigger.getBoundingClientRect(),pad=8,vw=innerWidth,vh=innerHeight
  const width=Math.min(460,vw-pad*2)
  pop.style.width=width+'px'
  pop.style.left=Math.max(pad,Math.min(r.right-width,vw-width-pad))+'px'
  const above=r.top-pad-6,below=vh-r.bottom-pad-6
  if(above>=260||above>=below){
   pop.style.top='';pop.style.bottom=(vh-r.top+6)+'px';pop.style.maxHeight=above+'px'
  }else{
   pop.style.bottom='';pop.style.top=(r.bottom+6)+'px';pop.style.maxHeight=below+'px'
  }
 }
 function sync(){
  label()
  agentButtons[1].hidden=!agents?.available()
  for(const button of agentButtons)button.setAttribute('aria-pressed',String(button.dataset.agent===(claude()?'claude':'codex')))
  status.textContent=claude()?agents.modelStatus():''
  status.hidden=!status.textContent
  if(!pop.hidden){renderList();renderEffort();renderSpeed()}
 }
 function open(){
  if(!pop.hidden||trigger.disabled)return
  input.value=''
  pop.hidden=false;trigger.setAttribute('aria-expanded','true')
  place();sync()
  if(claude())agents.refreshModels()
  agents?.refreshUsage();renderUsage()
  input.focus({preventScroll:true})
 }
 function close(refocus){
  if(pop.hidden)return
  pop.hidden=true;trigger.setAttribute('aria-expanded','false')
  if(refocus)trigger.focus({preventScroll:true})
 }

 trigger.addEventListener('click',()=>pop.hidden?open():close(true))
 trigger.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();open()}})
 input.addEventListener('input',renderList)
 pop.addEventListener('keydown',e=>{
  const typing=e.target===input&&input.value
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true)}
  else if(agentButtons.includes(e.target)&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();agentButtons[e.target===agentButtons[0]?1:0].focus()
  }
  else if((agentButtons.includes(e.target)||e.target===fast)&&e.key!=='Tab')return
  else if(e.target===slider&&['Home','End','ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   if(e.key==='Home'||e.key==='End')setEffort(e.key==='Home'?0:levels().length-1)
   else stepEffort(e.key==='ArrowUp'?1:-1)
  }
  else if(e.key==='ArrowDown'){e.preventDefault();setActive(active+1,true)}
  else if(e.key==='ArrowUp'){e.preventDefault();setActive(active-1,true)}
  else if(e.key==='Enter'&&e.target!==slider&&!e.isComposing){e.preventDefault();if(rows[active])choose(rows[active].dataset.value)}
  else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!typing){e.preventDefault();stepEffort(e.key==='ArrowLeft'?-1:1)}
  else if(e.key==='Tab'){
   const stops=[input,slider,fast,...agentButtons].filter(el=>!el.hidden),at=stops.indexOf(document.activeElement)
   e.preventDefault();stops[(at+(e.shiftKey?-1:1)+stops.length)%stops.length].focus()
  }
 })
 // Drag along the track to pick the nearest level.
 slider.addEventListener('pointerdown',e=>{
  if(e.button)return
  const all=levels();if(!all.length)return
  e.preventDefault();slider.focus();slider.setPointerCapture?.(e.pointerId)
  const pick=ev=>{const r=track.getBoundingClientRect();setEffort(Math.round(Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width))*(all.length-1)))}
  pick(e)
  slider.onpointermove=pick
  slider.onpointerup=slider.onpointercancel=()=>{slider.onpointermove=slider.onpointerup=slider.onpointercancel=null}
 })
 document.addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!trigger.contains(e.target))close(false)},true)
 addEventListener('resize',()=>{if(!pop.hidden)place()})
 const watch=new MutationObserver(sync)
 for(const s of [model,effort]){watch.observe(s,{childList:true,subtree:true,attributes:true});s.addEventListener('change',sync)}
 sync()
 return {open,close,sync,renderUsage}
}
