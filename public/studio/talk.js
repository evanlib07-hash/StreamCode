import {originalText} from './private-text.js'
import {dictationShortcut,dictationKeys} from './composer.js'
// Full talk reuses the original composer. Switching modes never copies, sends
// or loses a draft. In Stream safe that entire subtree lives off-document.
export function talk({header,voice,privacy,showTalk,step,resume}){
 const $=s=>document.querySelector(s)
 const compose=$('#compose'),box=$('#prompt'),mic=$('#dictate'),chat=$('#chat')
 const error=$('#voiceError'),status=$('#voiceStatus'),controls=$('#controls')
 const history=document.createElement('button')
 history.className='ft-history';history.type='button';history.title='Transcript'
 history.setAttribute('aria-label','Transcript')
 history.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v13H9l-5 4zM8 9h8m-8 4h5"/></svg><span>Transcript</span>'
 const interrupt=document.createElement('button'),stop=$('#stop')
 interrupt.type='button';interrupt.className='ft-stop';interrupt.hidden=true
 interrupt.textContent='Stop';interrupt.onclick=()=>stop.click()
 header.querySelector('.lc-right').append(interrupt,history)
 const dialog=document.createElement('dialog')
 dialog.className='ft-transcript';dialog.setAttribute('aria-label','Transcript')
 dialog.innerHTML='<header><strong>Transcript</strong><button type="button" aria-label="Close transcript">×</button></header>'
 // Keep the actual history and its copy/expand controls. The dialog lives
 // inside #room so privacy switches also detach an already open transcript.
 chat.after(dialog)
 function closeTranscript(){
  if(dialog.open)dialog.close()
  if(dialog.contains(chat))dialog.before(chat)
 }
 dialog.querySelector('button').onclick=closeTranscript
 dialog.oncancel=e=>{e.preventDefault();closeTranscript()}
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const rect=dialog.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeTranscript()
 })
 history.onclick=()=>{
  if(privacy.enabled)return
  dialog.append(chat)
  dialog.showModal()
  chat.scrollTop=chat.scrollHeight
 }

 const partial=document.createElement('div')
 partial.className='ft-partial';partial.setAttribute('aria-live','polite')
 compose.insertBefore(partial,controls)
 const safe=document.createElement('button')
 safe.type='button';safe.className='ft-private'
 safe.title='F8 to talk. Return to private view to review the draft.'
 safe.setAttribute('aria-keyshortcuts','F8')
 document.body.append(safe)
 const title=mic.title
 let enabled=false,held=null,frame=0,lastRequest
 function paint(){
  frame=0
  if(!enabled)return
  const pill=privacy.enabled?safe:compose
  const level=voice.listening?Math.min(1,voice.level*2):0
  pill.style.setProperty('--ft-level',level.toFixed(2))
  const words=voice.partial||originalText(status)
  if(voice.active&&originalText(partial)!==words){
   partial.textContent=words
   partial.scrollTop=partial.scrollHeight
  }
  if(!voice.active)partial.textContent=''
  if(privacy.enabled){
   safe.setAttribute('aria-pressed',String(voice.active))
   const label=voice.active?(voice.listening?'Listening · F8 to finish':'Preparing audio…'):
    !error.hidden?'Mic unavailable · Review privately':box.value?'Private draft · F8 to add voice':'Private prompt · F8 to talk'
   if(label!==safe.textContent)safe.textContent=label
  }
  if(voice.active)frame=requestAnimationFrame(paint)
 }
 function refresh(){
  cancelAnimationFrame(frame)
  history.hidden=!enabled||privacy.enabled
  if(!enabled||privacy.enabled)closeTranscript()
  if(enabled)paint()
 }
 window.addEventListener('larp:stream-safe',refresh)
 function toggle(){
  if(mic.disabled&&!voice.active)return
  if(voice.active)voice.finish()
  else{
   showTalk()
   void voice.start({live:true})
  }
  refresh()
 }
 safe.onclick=toggle
 // Intercept the existing mic only in this mode, so click and keyboard
 // share the same interim transcript and review flow.
 mic.addEventListener('click',e=>{
  if(!enabled)return
  e.preventDefault();e.stopImmediatePropagation();toggle()
 },true)
 window.addEventListener('keydown',e=>{
  if(!enabled||e.defaultPrevented||e.isComposing||document.pointerLockElement||$('dialog[open],.model-pop:not([hidden]),[role=menu]:not([hidden])'))return
  const key=e.key
  const shortcut=dictationShortcut(e)
  if(!shortcut&&(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey))return
  if(key==='F8'||shortcut){
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat)return
   if(!shortcut&&!voice.active)held=performance.now()
   toggle()
  }else if(key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation()
   held=null
   if(voice.active)voice.cancel(true)
   else resume()
   refresh()
  }else if((key==='ArrowLeft'||key==='ArrowRight')&&!voice.active){
   if(e.target.closest('input,select,[contenteditable],[role=slider],[role=separator],.crew-cards,video,iframe')||
     e.target.matches('textarea')&&e.target.value)return
   e.preventDefault();e.stopImmediatePropagation()
   step(key==='ArrowLeft'?-1:1)
  }
 },true)
 window.addEventListener('keyup',e=>{
  if(e.key!=='F8'||held===null)return
  const duration=performance.now()-held
  held=null
  if(duration>=300&&voice.active)voice.finish()
  refresh()
 },true)
 window.addEventListener('blur',()=>{
  if(held!==null){held=null;voice.cancel();refresh()}
 })
 history.hidden=true
 return {update(state){
  const request=state.session?.request?.key||(state.session?.status==='error'&&state.session.id)
  if(request&&request!==lastRequest)closeTranscript()
  lastRequest=request
  interrupt.hidden=!state.enabled||stop.hidden
  interrupt.disabled=stop.disabled
  if(enabled===state.enabled)return
  enabled=state.enabled
  mic.title=enabled?'Talk · '+(/Mac/.test(navigator.platform)?'⌘E or F8 to toggle · Hold F8 to speak':'F8 to toggle or hold to speak'):title
  mic.setAttribute('aria-keyshortcuts',enabled?'F8 '+dictationKeys:dictationKeys)
  if(!enabled){
   held=null
   voice.cancel()
   partial.textContent=''
   compose.style.removeProperty('--ft-level')
  }
  refresh()
 }}
}
