import {findPrivate} from '../../shared/private.js'

const selector='textarea,input:not([type]),input:is([type=text],[type=search],[type=url],[type=email],[type=tel],[type=number])'
const typography=['font-family','font-size','font-weight','font-style','font-stretch','font-variant','font-kerning','font-feature-settings','font-variation-settings','letter-spacing','word-spacing','line-height','text-rendering','text-transform','text-indent','text-align','tab-size','direction','word-break','overflow-wrap','white-space','padding']

// The actual edit control always owns the caret, selection, clipboard and value.
// When masked, hide its entire text layer. A late resize or scroll can then
// misalign the mirror briefly but can never uncover the text underneath it.
export function privateFields(isEnabled){
 const fields=new Map()
 function sync(field){
  const mirror=fields.get(field)?.mirror
  if(!mirror)return
  mirror.scrollTop=field.scrollTop
  mirror.scrollLeft=field.scrollLeft
 }
 function place(field){
  const {mirror,hint}=fields.get(field)
  const rect=field.getBoundingClientRect()
  mirror.hidden=!rect.width||!rect.height
  hint.hidden=mirror.hidden||field.id!=='prompt'
  if(mirror.hidden)return
  const style=getComputedStyle(field)
  for(const prop of typography)mirror.style.setProperty(prop,style.getPropertyValue(prop))
  const parent=mirror.offsetParent||document.documentElement,origin=parent.getBoundingClientRect()
  const left=rect.left-origin.left+parent.scrollLeft-parent.clientLeft+field.clientLeft
  const top=rect.top-origin.top+parent.scrollTop-parent.clientTop+field.clientTop
  // Preserve fractional grid widths, but exclude native scrollbars.
  const inner=rect.width-parseFloat(style.borderLeftWidth)-parseFloat(style.borderRightWidth)
  const width=Math.abs(inner-field.clientWidth)<1?inner:field.clientWidth,height=field.clientHeight
  Object.assign(mirror.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
  if(field.tagName==='INPUT'){
   mirror.style.whiteSpace='pre'
   mirror.style.lineHeight=(height-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom))+'px'
  }
  hint.style.top=(top-1)+'px'
  hint.style.left=(left+width-2)+'px'
  sync(field)
 }
 function span(cls){
  const el=document.createElement('span')
  el.className=cls
  el.setAttribute('aria-hidden','true')
  return el
 }
 function paint(field){
  const state=fields.get(field)
  if(!state||!field.isConnected)return
  const value=field.value
  const ranges=isEnabled()&&field.matches(selector)?findPrivate(value,{partial:true}):[]
  if(!ranges.length){
   if(!state.mirror)return
   field.classList.remove('pv-shielded')
   state.resize.disconnect()
   state.mirror.remove()
   state.hint.remove()
   state.mirror=state.hint=null
   return
  }
  if(!state.mirror){
   field.classList.add('pv-shielded')
   state.resize.observe(field)
   state.resize.observe(field.parentElement)
  }
  const mirror=state.mirror??=span('pv-mirror')
  const hint=state.hint??=span('pv-hint')
  if(mirror.previousSibling!==field||hint.previousSibling!==mirror){
   hint.textContent='Hidden on screen · sent as typed'
   field.after(mirror,hint)
  }
  const frag=document.createDocumentFragment()
  let at=0
  for(const {start,end} of ranges){
   if(start>at)frag.append(value.slice(at,start))
   const cover=span('pv-cover')
   // Keep exact glyph widths and line breaks without duplicating the
   // value in searchable page text, a data attribute or the accessibility tree.
   const measure=document.createElement('span')
   measure.style.visibility='hidden'
   measure.attachShadow({mode:'closed'}).textContent=value.slice(start,end)
   cover.append(measure)
   frag.append(cover)
   at=end
  }
  frag.append(value.slice(at)+'\u200b')
  mirror.replaceChildren(frag)
  place(field)
 }
 function watch(field){
  if(field.closest('[data-private-ok]'))return
  if(!fields.has(field)){
   const abort=new AbortController(),{signal}=abort
   const resize=new ResizeObserver(()=>{if(fields.get(field)?.mirror&&field.isConnected)place(field)})
   const properties=new MutationObserver(()=>paint(field))
   const state={abort,resize,properties}
   fields.set(field,state)
   // Draft restore and dictation use .value and setRangeText respectively.
   // Neither operation dispatches an input event.
   const descriptor=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),'value')
   if(descriptor?.set&&!Object.hasOwn(field,'value')){
    state.value=true
    Object.defineProperty(field,'value',{configurable:true,get:descriptor.get,set(v){
     descriptor.set.call(this,v)
     paint(this)
    }})
   }
   if(!Object.hasOwn(field,'setRangeText')){
    state.range=true
    const replace=field.setRangeText
    Object.defineProperty(field,'setRangeText',{configurable:true,value(...args){
     replace.apply(this,args)
     paint(this)
    }})
   }
   field.addEventListener('input',()=>paint(field),{capture:true,signal})
   field.addEventListener('scroll',()=>sync(field),{passive:true,signal})
   properties.observe(field,{attributeFilter:['value','type','hidden'],childList:true})
  }
  paint(field)
 }
 function scan(root){
  if(root.matches?.(selector))watch(root)
  root.querySelectorAll?.(selector).forEach(watch)
 }
 function prune(){
  for(const [field,state] of fields){
   if(field.isConnected&&isEnabled())continue
   state.abort.abort()
   state.resize.disconnect()
   state.properties.disconnect()
   if(state.value)delete field.value
   if(state.range)delete field.setRangeText
   field.classList.remove('pv-shielded')
   state.mirror?.remove()
   state.hint?.remove()
   fields.delete(field)
  }
 }
 function refresh(){
  prune()
  if(isEnabled())scan(document.body)
 }
 function reposition(){
  for(const [field,state] of fields)if(state.mirror&&field.isConnected)place(field)
 }
 const layout=new MutationObserver(reposition)
 layout.observe(document.body,{attributeFilter:['class','data-segment']})
 layout.observe(document.documentElement,{attributeFilter:['data-design']})
 window.addEventListener('resize',reposition)
 document.addEventListener('reset',()=>queueMicrotask(refresh),true)
 return {scan,refresh,prune}
}
