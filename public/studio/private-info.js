import {findPrivate,hidePrivate} from '../../shared/private.js'
import {storage} from './preferences.js'
import {privateFields} from './private-fields.js'
import {chipText} from './private-text.js'

// The renderers, clipboard and persistence continue to use the original model.
// Chips belong only to this view. A removed chat can be garbage-collected.
const storageKey='hide-private'
const attributes=['title','aria-label','alt','placeholder']
const withAttributes=attributes.map(name=>'['+name+']').join(',')
const ignore='script,style,noscript,iframe,svg,.pv-mirror,.pv-hint,[data-private-ok]'
const skip='textarea,input,select,'+ignore
const partial={partial:true}
// Inline formatting and syntax highlighting can split a single value. Independent
// cells in an agent row, by contrast, must not run into each other's words.
const scope='p,div,li,pre,td,th,h1,h2,h3,h4,h5,h6,blockquote,section,article,aside,header,footer,main,nav,dd,dt,tr,table,ul,ol,dl,details,summary,dialog,form,fieldset,label,button,body,figcaption,'+
 '.crew-card>*,.crew-person>*,.crew-task,.crew-ticker>*,.crew-log>*,.sb-entry>*,.member>*,.sc-cursor>*,.sc-bubble code>*,[data-version]>*'

function scanBlock(root){
 const pieces=[]
 let text=''
 function collect(parent){
  for(const node of parent.childNodes){
   const chip=chipText.has(node)
   if(chip||node.nodeType===Node.TEXT_NODE){
    const value=chip?chipText.get(node):node.data
    if(value)pieces.push({node,chip,value,start:text.length})
    text+=value
   }else if(node.nodeType===Node.ELEMENT_NODE){
    if(node.tagName==='BR'||node.matches(scope))text+='\n'
    else if(!node.matches(skip))collect(node)
   }
  }
 }
 collect(root)
 const ranges=findPrivate(text,partial)
 // Walk both sorted lists once, including the original strings of existing
 // chips. Appending a token can lengthen a match or make a partial match safe.
 let index=0
 for(const {node,chip,value,start} of pieces){
  while(index<ranges.length&&ranges[index].end<=start)index++
  const end=start+value.length,first=ranges[index]
  if(!first||first.start>=end){
   if(chip)node.replaceWith(value)
   continue
  }
  if(chip&&first.start<=start&&first.end>=end&&node.dataset.kind===first.kind&&
   node.classList.contains('pv-tail')===(first.start<start))continue
  const frag=document.createDocumentFragment()
  let at=0
  for(let i=index;i<ranges.length&&ranges[i].start<end;i++){
   const range=ranges[i],from=Math.max(0,range.start-start),to=Math.min(value.length,range.end-start)
   if(from>at)frag.append(value.slice(at,from))
   const mask=document.createElement('span')
   mask.className='pv-mask'
   mask.dataset.kind=range.kind
   if(range.start>=start)mask.textContent=range.kind+' hidden'
   else mask.classList.add('pv-tail')
   chipText.set(mask,value.slice(from,to))
   frag.append(mask)
   at=to
  }
  if(chip)node.replaceWith(frag,value.slice(at))
  else{
   // Keep the trailing Text in place for streams that retain it for appendData.
   node.before(frag)
   node.data=value.slice(at)
  }
 }
}

export function privateInfo({header,lab}={}){
 let enabled=storage.getItem(storageKey)!=='false'
 const fields=privateFields(()=>enabled)
 const saved=new WeakMap()

 // Restore only values still owned by the filter. A newer public title or
 // tooltip must never be replaced by an old private one on toggle.
 function update(el,name,reveal=false){
  const values=saved.get(el),previous=values?.[name]
  const value=name==='text'?el.textContent:el.getAttribute(name)
  if(previous&&previous.mask===value&&!reveal)return
  if(previous)delete values[name]
  if(!value)return
  let next
  if(reveal){
   if(previous?.mask!==value)return
   next=previous.raw
  }else{
   next=hidePrivate(value,undefined,partial)
   if(next===value)return
   const record=values||{}
   record[name]={raw:value,mask:next}
   saved.set(el,record)
  }
  if(name==='text')el.textContent=next
  else el.setAttribute(name,next)
 }
 function scanAttributes(el){
  for(const name of attributes)if(el.hasAttribute(name))update(el,name)
 }
 function restore(el){
  if(chipText.has(el))el.replaceWith(chipText.get(el))
  else if(saved.has(el))for(const name of attributes)update(el,name,true)
 }
 function restoreTree(root){
  restore(root)
  for(const el of root.querySelectorAll('.pv-mask,'+withAttributes))restore(el)
 }

 function scanTree(root,dirty){
  if(root.matches(withAttributes))scanAttributes(root)
  for(const el of root.querySelectorAll(withAttributes))scanAttributes(el)
  fields.scan(root)
  dirty.add(root.closest(scope))
  for(const el of root.querySelectorAll(scope))dirty.add(el)
 }
 function paint(dirty){
  for(const root of dirty)if(root?.isConnected&&!root.closest(skip))scanBlock(root)
 }
 function maskTitle(reveal=false){
  const title=document.head.querySelector('title')
  if(title)update(title,'text',reveal)
 }
 function scan(){
  const dirty=new Set()
  scanTree(document.body,dirty)
  paint(dirty)
  maskTitle()
 }

 // Stream safe parks live chat in a detached fragment. Undo just the display
 // layer there so a toggle while parked cannot strand masks on restored nodes.
 function cleanup(records){
  let removed=false
  for(const r of records)for(const el of r.removedNodes){
   if(el.nodeType===Node.ELEMENT_NODE&&!el.isConnected){
    restoreTree(el)
    removed=true
   }
  }
  if(removed)fields.prune()
 }

 const observer=new MutationObserver(records=>{
  // The observer delivers in the same microtask checkpoint, before paint.
  // Ignore our own synchronous writes without deferring to a future frame.
  observer.disconnect()
  try{
   cleanup(records)
   const dirty=new Set(),inserted=new Set()
   let titleChanged=false
   for(const r of records){
    const el=r.target.nodeType===Node.ELEMENT_NODE?r.target:r.target.parentElement
    if(!el?.isConnected)continue
    if(document.head.contains(el)){titleChanged=true;continue}
    if(r.type==='attributes'){update(el,r.attributeName);continue}
    if(el.closest(skip))continue
    if(r.type==='characterData')dirty.add(el.closest(scope))
    else{
     // Changing only block children does not invalidate completed chat rows.
     for(const n of r.addedNodes){
      if(n.nodeType===Node.ELEMENT_NODE&&!n.matches(ignore))inserted.add(n)
      if(n.nodeType===Node.TEXT_NODE)dirty.add(el.closest(scope))
     }
     if(r.removedNodes.length)dirty.add(el.closest(scope))
    }
   }
   for(const el of inserted){
    if(!el.isConnected||el.closest(ignore))continue
    let parent=el.parentElement
    while(parent&&!inserted.has(parent))parent=parent.parentElement
    if(!parent)scanTree(el,dirty)
   }
   paint(dirty)
   if(titleChanged)maskTitle()
  }finally{watch()}
 })
 function watch(){
  if(!enabled)return
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributeFilter:attributes})
  observer.observe(document.head,{subtree:true,childList:true,characterData:true})
 }
 // ---- Toggle ----
 let button
 if(header&&!lab){
  button=document.createElement('button')
  button.className='pv-toggle';button.type='button'
  button.title='Hide private info · Ctrl+Shift+H\nEmails, IPs, keys, card numbers and passwords are hidden on screen. Codex still gets what you type.'
  button.setAttribute('aria-keyshortcuts','Control+Shift+H Meta+Shift+H')
  button.setAttribute('aria-label','Private info')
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
  storage.setItem(storageKey,String(enabled))
  cleanup(observer.takeRecords())
  observer.disconnect()
  if(enabled)scan()
  else{restoreTree(document.body);maskTitle(true)}
  fields.refresh()
  reflect()
  watch()
  window.dispatchEvent(new CustomEvent('streamcode:hide-private',{detail:enabled}))
 }
 reflect()
 if(enabled){scan();watch()}
 return {get enabled(){return enabled},set,scan:()=>{if(enabled)scan()}}
}
