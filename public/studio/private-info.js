import {findPrivate,hasPrivate,hidePrivate} from '../../shared/private.js'

// Hide private info on screen: emails, IPs, keys, card numbers and so on.
// Display only. Saved chats, copy buttons and the text sent to Codex keep the
// original. Text in the page is replaced with a labelled chip. Typed or pasted
// text in fields stays editable under an opaque cover.
const storageKey='larp-hide-private'
const skip='script,style,noscript,textarea,input,select,iframe,svg,.pv-mask,.pv-mirror,.pv-hint,[data-private-ok]'
const fieldSelector='textarea,input:not([type]),input[type=text],input[type=search],input[type=url],input[type=email]'
const attributes=['title','aria-label','alt','placeholder']
const blocks=new Set(['P','DIV','LI','PRE','TD','TH','H1','H2','H3','H4','H5','H6','BLOCKQUOTE','SECTION','ARTICLE','ASIDE','HEADER','FOOTER','MAIN','NAV','DD','DT','TR','TABLE','UL','OL','DL','DETAILS','SUMMARY','DIALOG','FORM','FIELDSET','LABEL','BUTTON','BODY','FIGCAPTION'])

const block=node=>{
 let el=node.nodeType===Node.ELEMENT_NODE?node:node.parentElement
 while(el&&!blocks.has(el.tagName))el=el.parentElement
 return el
}

export function privateInfo({header,lab}={}){
 let enabled=true
 try{enabled=localStorage.getItem(storageKey)!=='false'}catch{}
 const masks=new Set(),originals=new WeakMap(),covers=new Map()
 let titleOriginal=null

 // ---- Text in the page ----
 function scanBlock(root){
  if(!root?.isConnected||root.closest?.(skip))return
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest(skip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT})
  const nodes=[],starts=[]
  let text='',lastBlock=null
  for(let n=walker.nextNode();n;n=walker.nextNode()){
   const b=block(n)
   if(nodes.length&&b!==lastBlock)text+='\n'
   lastBlock=b;starts.push(text.length);nodes.push(n);text+=n.data
  }
  if(!nodes.length)return
  const ranges=findPrivate(text,{partial:true})
  if(!ranges.length)return
  // Work backwards so earlier offsets stay valid.
  for(let i=nodes.length-1;i>=0;i--){
   const n=nodes[i],from=starts[i],to=from+n.data.length
   const hits=ranges.filter(r=>r.start<to&&r.end>from)
   if(!hits.length)continue
   const value=n.data,frag=document.createDocumentFragment()
   let at=0
   for(const r of hits){
    const s=Math.max(r.start,from)-from,e=Math.min(r.end,to)-from
    if(s>at)frag.append(value.slice(at,s))
    const chip=document.createElement('span')
    chip.className='pv-mask'
    chip.dataset.kind=r.kind
    // A value split across nodes gets one label; the rest just disappear.
    if(r.start>=from){chip.textContent=r.kind+' hidden'}else chip.classList.add('pv-tail')
    originals.set(chip,value.slice(s,e));masks.add(chip)
    frag.append(chip);at=e
   }
   if(at<value.length)frag.append(value.slice(at))
   n.replaceWith(frag)
  }
 }
 function scanAttributes(el){
  if(el.closest?.('.pv-mask,[data-private-ok]'))return
  for(const name of attributes){
   const value=el.getAttribute?.(name)
   if(!value||!hasPrivate(value))continue
   let saved=originals.get(el)
   if(!saved)originals.set(el,saved={})
   saved[name]=value
   el.setAttribute(name,hidePrivate(value))
   masks.add(el)
  }
 }
 function scanTree(root){
  if(root.nodeType===Node.ELEMENT_NODE){
   scanAttributes(root)
   for(const el of root.querySelectorAll('[title],[aria-label],[alt],[placeholder]'))scanAttributes(el)
   if(root.matches(fieldSelector))cover(root)
   for(const field of root.querySelectorAll(fieldSelector))cover(field)
  }
  scanBlock(block(root)||root)
 }
 function unmaskAll(){
  for(const m of masks){
   if(m.classList?.contains('pv-mask')){
    if(m.isConnected)m.replaceWith(originals.get(m)??'')
   }else{
    const saved=originals.get(m)
    for(const [name,value] of Object.entries(saved||{}))if(m.getAttribute(name)===hidePrivate(value))m.setAttribute(name,value)
    originals.delete(m)
   }
  }
  masks.clear()
  document.body.normalize()
  if(titleOriginal!==null){document.title=titleOriginal;titleOriginal=null}
 }
 function maskTitle(){
  if(!enabled||!hasPrivate(document.title))return
  titleOriginal=document.title
  document.title=hidePrivate(document.title)
 }

 // ---- Typed and pasted text ----
 const copied=['font-family','font-size','font-weight','font-style','font-variant','font-stretch','letter-spacing','word-spacing','line-height','text-transform','text-indent','text-align','tab-size','direction','padding-top','padding-right','padding-bottom','padding-left','border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style','box-sizing']
 function backgroundOf(el){
  for(let e=el;e;e=e.parentElement){
   const bg=getComputedStyle(e).backgroundColor
   if(bg&&bg!=='transparent'&&!/rgba\(.*,\s*0\)$/.test(bg))return bg
  }
  return '#0b0c0d'
 }
 function cover(field){
  if(covers.has(field)||field.type==='password'||field.closest('[data-private-ok]'))return
  const mirror=document.createElement('div')
  mirror.className='pv-mirror';mirror.setAttribute('aria-hidden','true')
  const hint=document.createElement('span')
  hint.className='pv-hint';hint.setAttribute('aria-hidden','true');hint.hidden=true
  hint.textContent='Hidden on screen · sent as typed'
  const state={mirror,hint,value:null}
  covers.set(field,state)
  // Catch programmatic changes too: drafts, dictation and clearing after send.
  const proto=Object.getPrototypeOf(field),descriptor=Object.getOwnPropertyDescriptor(proto,'value')
  if(descriptor?.set)Object.defineProperty(field,'value',{configurable:true,get(){return descriptor.get.call(this)},set(v){descriptor.set.call(this,v);queueMicrotask(()=>paint(field))}})
  field.addEventListener('input',()=>paint(field))
  field.addEventListener('scroll',()=>sync(field),{passive:true})
  resizeObserver.observe(field)
  paint(field)
 }
 function paint(field){
  const state=covers.get(field)
  if(!state)return
  const {mirror,hint}=state
  const value=field.value
  const ranges=enabled&&field.isConnected?findPrivate(value,{partial:document.activeElement===field}):[]
  if(!ranges.length){
   if(mirror.isConnected){mirror.remove();hint.remove()}
   state.value=null
   return
  }
  if(!mirror.isConnected||mirror.previousSibling!==field){field.after(mirror,hint)}
  hint.hidden=false
  if(state.value!==value){
   state.value=value
   const frag=document.createDocumentFragment()
   let at=0
   for(const r of ranges){
    if(r.start>at)frag.append(value.slice(at,r.start))
    const c=document.createElement('span');c.className='pv-cover';c.textContent=value.slice(r.start,r.end)
    frag.append(c);at=r.end
   }
   frag.append(value.slice(at)+'​')
   mirror.replaceChildren(frag)
  }
  place(field)
 }
 function place(field){
  const {mirror,hint}=covers.get(field)
  if(!mirror.isConnected)return
  const cs=getComputedStyle(field)
  for(const p of copied)mirror.style.setProperty(p,cs.getPropertyValue(p))
  const textarea=field.tagName==='TEXTAREA'
  const bl=parseFloat(cs.borderLeftWidth)||0,br=parseFloat(cs.borderRightWidth)||0
  const scrollbar=Math.max(0,field.offsetWidth-field.clientWidth-bl-br)
  Object.assign(mirror.style,{
   left:field.offsetLeft+'px',top:field.offsetTop+'px',width:field.offsetWidth+'px',height:field.offsetHeight+'px',
   paddingRight:(parseFloat(cs.paddingRight)+scrollbar)+'px',borderColor:'transparent',
   whiteSpace:textarea?'pre-wrap':'pre',overflowWrap:textarea?'break-word':'normal',wordBreak:cs.wordBreak
  })
  mirror.style.setProperty('--pv-bg',backgroundOf(field))
  hint.style.left=(field.offsetLeft+field.offsetWidth-8)+'px'
  hint.style.top=(field.offsetTop+(textarea?-2:field.offsetHeight+2))+'px'
  sync(field)
 }
 function sync(field){
  const {mirror}=covers.get(field)||{}
  if(!mirror?.isConnected)return
  mirror.scrollTop=field.scrollTop;mirror.scrollLeft=field.scrollLeft
 }
 const resizeObserver=new ResizeObserver(entries=>{for(const e of entries)if(covers.get(e.target)?.mirror.isConnected)place(e.target)})
 window.addEventListener('resize',()=>{for(const f of covers.keys())if(covers.get(f).mirror.isConnected)place(f)})
 document.addEventListener('focusout',e=>{if(covers.has(e.target))paint(e.target)})

 // ---- Watching the page ----
 const pending=new Set()
 let scheduled=false
 const observer=new MutationObserver(records=>{
  if(!enabled)return
  for(const r of records){
   if(r.type==='attributes'){if(!r.target.classList?.contains('pv-mask'))scanAttributes(r.target);continue}
   if(r.target.closest?.('.pv-mirror')||r.target.parentElement?.closest('.pv-mirror'))continue
   if(r.type==='characterData'){const b=block(r.target);if(b)pending.add(b);continue}
   for(const n of r.addedNodes){
    if(n.nodeType===Node.ELEMENT_NODE&&n.matches('.pv-mask,.pv-mirror,.pv-hint'))continue
    pending.add(n)
   }
  }
  // Mutation callbacks run before paint, so nothing private reaches a frame.
  for(const n of pending)if(n.isConnected)scanTree(n)
  pending.clear()
  observer.takeRecords()
 })
 const titleObserver=new MutationObserver(()=>{
  if(!enabled)return
  if(document.title!==hidePrivate(document.title))maskTitle()
 })
 function start(){
  scanTree(document.body)
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes})
  const title=document.querySelector('title')
  if(title)titleObserver.observe(title,{childList:true,characterData:true,subtree:true})
  maskTitle()
 }

 // ---- Toggle ----
 let button
 if(header&&!lab){
  button=document.createElement('button')
  button.className='lc-safe pv-toggle';button.type='button'
  button.title='Hide private info · Ctrl+Shift+H\nEmails, IPs, keys, card numbers and passwords are hidden on screen. Codex still gets what you type.'
  button.setAttribute('aria-keyshortcuts','Control+Shift+H Meta+Shift+H')
  button.setAttribute('aria-label','Hide private info')
  button.setAttribute('data-private-ok','')
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c5 0 9 4.5 10 7a13 13 0 0 1-2.9 4.1M6.6 6.6A13 13 0 0 0 2 12c1 2.5 5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg><span>Private info</span>'
  header.querySelector('.lc-right')?.prepend(button)
  button.onclick=()=>set(!enabled)
 }
 window.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||!e.shiftKey||e.altKey||e.key.toLowerCase()!=='h')return
  e.preventDefault()
  if(!e.repeat)set(!enabled)
 },true)
 function reflect(){
  document.body.classList.toggle('hide-private',enabled)
  button?.setAttribute('aria-pressed',String(enabled))
  if(button)button.querySelector('span').textContent=enabled?'Private info hidden':'Private info shown'
 }
 function set(value){
  if(enabled===value)return
  enabled=value
  try{localStorage.setItem(storageKey,String(enabled))}catch{}
  if(enabled)start()
  else{observer.disconnect();titleObserver.disconnect();unmaskAll()}
  for(const f of covers.keys())paint(f)
  reflect()
  window.dispatchEvent(new CustomEvent('larp:hide-private',{detail:enabled}))
 }
 reflect()
 if(enabled)start()
 return {get enabled(){return enabled},set,scan:()=>enabled&&scanTree(document.body)}
}
