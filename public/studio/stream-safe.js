import {redact} from '../../shared/safe.js'
import {storage} from './preferences.js'

// Park the original chat nodes, including their listeners, drafts and form
// state. They can keep receiving updates without entering the broadcast DOM.
let parked
export function studioNode(selector){
 return document.querySelector(selector)??parked?.querySelector(selector)
}

const paths=/(?:file:\/+|[a-z]:[\\/]|\\\\|\/(?:Users|home|root|private|Volumes|mnt)\/|(?<![\w.])(?:~?[\\/]|[\w.~@-]+[\\/]))[^"'<>|\n]*/gi
const email=/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi
export function safeLabel(value){
 return redact(String(value).replace(paths,'[local path]').replace(email,'[email]')).trim()
}

// Keep coordinates, selectors, agent IDs and loopback routing intact. Only
// the display copy is changed. Never modify the saved chat or the game.
export function safeSession(session,projects=[]){
 if(!session)return session
 const names=projects.map(p=>p.name).filter(Boolean).map(name=>name.replace(/[.*+?^${()}|[\]\\]/g,'\\$&'))
 const privateNames=names.length?new RegExp('(?<![\\p{L}\\d])(?:'+names.join('|')+')(?![\\p{L}\\d])','giu'):null
 const clean=text=>privateNames?safeLabel(text).replace(privateNames,'[project]'):safeLabel(text)
 const events=session.events.map(event=>{
  const item={...event}
  for(const field of ['path','task','note','name','label','tool','role','reason','folder','area']){
   if(typeof item[field]==='string')item[field]=clean(item[field])
  }
  if(item.selector)item.displaySelector=clean(item.selector)
  if(item.folder)item.folder='Game'
  if(item.errors)item.errors=item.errors.map(()=>({message:'Preview error · details hidden'}))
  return item
 })
 const snippets={}
 for(const [id,patch] of Object.entries(session.snippets||{})){
  if(!patch?.lines)continue
  const lines=patch.lines.map(clean).filter(line=>!/\[(?:REDACTED|email|local path)\]/i.test(line))
  if(lines.length)snippets[id]={...patch,name:clean(patch.name),lines}
 }
 const {id,status,preview,createdAt}=session
 return {id,status,createdAt,events,snippets,preview:preview&&{url:preview.url,folder:'Game'}}
}

export function streamSafety({header,lab,showMain,onChange}){
 if(lab)return {enabled:false,restore(){},session:s=>s}
 const storageKey='stream-safe'
 const button=document.createElement('button')
 button.className='lc-safe'
 button.type='button'
 button.hidden=true
 button.title='Stream safe · Ctrl+Shift+S'
 button.setAttribute('aria-keyshortcuts','Control+Shift+S Meta+Shift+S')
 button.setAttribute('aria-label','Stream safe')
 button.setAttribute('aria-pressed','false')
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 5 8 8 9 3-1 8-4 8-9V6z"/><path d="m8.5 12 2.3 2.3 4.8-5"/></svg><span>Stream safe</span>'
 const notice=document.createElement('div')
 notice.className='lc-private-notice'
 notice.setAttribute('role','status');notice.hidden=true
 header.querySelector('.lc-right').prepend(button)
 document.body.append(notice)
 const fragment=document.createDocumentFragment(),anchors=new Map()
 let enabled=false,previous,projection
 function park(){
  const picker=document.querySelector('.model-pop:not([hidden])')
  if(picker)picker.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))
  for(const node of document.querySelectorAll('#room,#rail,#board,#toast')){
   const anchor=document.createComment('private')
   node.replaceWith(anchor);anchors.set(node,anchor);fragment.append(node)
  }
  parked=fragment
  // Closed menus can retain a path or account information from a prior visit.
  const sheet=studioNode('#sheet')
  if(sheet.open)sheet.close()
  studioNode('#sheetBody').replaceChildren()
  studioNode('#sheet strong').textContent=''
  for(const dialog of document.querySelectorAll('.sc-sources')){
   if(dialog.open)dialog.close()
   dialog.querySelector('input').value=''
   dialog.querySelector('[role=alert]').textContent=''
  }
  // Older, closed clip and inspector views can retain their last contents.
  for(const el of document.querySelectorAll('.sc-clip-title,.sc-diffpane'))el.replaceChildren()
  for(const el of document.querySelectorAll('.crew-detail[hidden] .crew-summary,.crew-detail[hidden] .crew-summary *')){
   for(const text of el.childNodes)if(text.nodeType===Node.TEXT_NODE)text.textContent=''
   el.removeAttribute('title')
  }
 }
 function unpark(){
  for(const [node,anchor] of anchors)anchor.replaceWith(node)
  anchors.clear();parked=null
  notice.hidden=true
 }
 function set(value){
  if(enabled===value)return
  enabled=value
  document.body.classList.toggle('stream-safe',enabled)
  button.hidden=!enabled
  button.setAttribute('aria-pressed',String(enabled))
  if(enabled){park();showMain()}
  else unpark()
  storage.setItem(storageKey,String(enabled))
  window.dispatchEvent(new CustomEvent('larp:stream-safe',{detail:enabled}))
  onChange()
 }
 button.onclick=()=>set(!enabled)
 window.addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||!e.shiftKey||e.altKey||e.key.toLowerCase()!=='s')return
  e.preventDefault()
  if(!e.repeat)set(!enabled)
 },true)
 return {
  get enabled(){return enabled},
  restore(){if(storage.getItem(storageKey)==='true')set(true)},
  session(s,projects){
   if(!enabled)return s
   const pending=s?.request?'Approval pending':s?.status==='error'?'Task stopped':''
   notice.hidden=!pending
   notice.textContent=pending?pending+' · Pause capture and turn off Stream safe to review.':''
   // Studio replaces the session on a new server revision. Its one-second
   // clock ticks can reuse the already-filtered copy between revisions.
   if(s!==previous){previous=s;projection=safeSession(s,projects)}
   return projection
  }
 }
}
