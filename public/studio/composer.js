import {clipAudio} from './audio.js'
import {speechModel} from './speech.js'

export const dictationKeys='Meta+E Control+Shift+M Meta+Shift+M'
export function dictationShortcut(e){
 return !e.altKey&&((e.metaKey&&!e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='e')||
  (e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='m')
}
import {icon} from './ui.js'

import {studioNode as $} from './stream-safe.js'
const modes=[
 ['read','Read only','eye','Inspect files without editing the project.'],
 ['edit','Default permissions','shield','Edit project files. Ask me when a command needs approval.'],
 ['auto','Approve for me','auto','Codex reviews supported requests automatically. Project restrictions still apply.'],
 ['full','Full access','unlock','Allow commands, network access and edits outside the project without asking.']
]
export function permissions({openSheet,sheet,content,button,box,isClaude=()=>false}){
 const mode=$('#mode')
 let selected='auto'
 function set(id){
  const [value,title,glyph,description]=modes.find(m=>m[0]===id)||modes[1]
  selected=value
  mode.value=value;mode.dataset.mode=value;mode.title=isClaude()&&value==='edit'?'Review Claude file changes and commands before they run.':description
  const label=document.createElement('span');label.textContent=title
  mode.replaceChildren(icon(glyph),label,icon('chevron'))
  mode.setAttribute('aria-label','Permissions, '+title)
 }
 function apply(id){set(id);sheet.close();box.focus()}
 function confirm(){
  openSheet('Allow full access?')
  const message=document.createElement('p')
  message.textContent='The selected agent can change or delete files outside your project, run commands and use the network without asking. Only use this with work you trust.'
  const scope=document.createElement('p')
  scope.textContent='This applies to new prompts in this chat, including follow-ups you queue. Switching chats or reloading resets this choice. A task already sent keeps its permissions.'
  content.append(message,scope)
  const back=button(content,'Cancel',()=>sheet.close(),'popup')
  button(content,'Allow full access',()=>apply('full'),'popup danger')
  back.focus()
 }
 mode.onclick=()=>{
  openSheet('Permissions')
  for(const [id,title,glyph,description] of modes){
   if(id==='auto'&&isClaude())continue
   const option=button(content,'',()=>id==='full'&&selected!=='full'?confirm():apply(id),'access-option')
   option.dataset.mode=id;option.setAttribute('aria-pressed',String(selected===id))
   const label=document.createElement('span'),hint=document.createElement('small')
   label.textContent=title;hint.textContent=isClaude()&&id==='edit'?'Ask before running commands or changing files.':description;label.append(hint)
   option.append(icon(glyph),label,icon('check'))
  }
  content.querySelector('[aria-pressed=true]')?.focus()
 }
 set('auto')
 return {
  restore(mode){set(mode==='full'||!mode?'auto':mode)},
  label(mode){return modes.find(m=>m[0]===mode)?.[1]||''},
  params(){return selected==='full'?{mode:'full',confirmFullAccess:true}:{mode:selected}}
 }
}

export function dictation({box,api,resize,lab}){
 const mic=$('#dictate'),bar=$('#voice'),status=$('#voiceStatus'),elapsed=$('#voiceTime'),meter=$('#voiceWave')
 const done=$('#useVoice'),discard=$('#discardVoice'),error=$('#voiceError')
 const speech=speechModel(api)
 const lines=Array.from({length:30},()=>meter.appendChild(document.createElement('i')))
 let current
 function report(text){
  error.textContent=text
  error.hidden=!text
 }
 function cleanup(r){
  clearInterval(r.timer);clearTimeout(r.limit);cancelAnimationFrame(r.frame)
  if(r.recorder?.state==='recording')try{r.recorder.stop()}catch{}
  for(const track of r.stream?.getTracks()||[])track.stop()
  if(r.audio)r.audio.close().catch(()=>{})
 }
 function close(r,message='',restore=true){
  if(current!==r)return
  current=null;cleanup(r)
  bar.hidden=true;box.readOnly=false;mic.setAttribute('aria-pressed','false')
  $('#compose').classList.remove('listening')
  report(message);resize()
  if(restore)box.focus()
 }
 function insert(r,text){
  if(current!==r)return
  text=text?.trim()
  if(!text)return close(r,'No speech detected. Try again closer to the microphone.')
  if(box.value!==r.original)return close(r,'Draft changed. Start dictation again.')
  const prefix=r.start&&/\S$/.test(box.value.slice(0,r.start))?' ':''
  const suffix=/^\S/.test(box.value.slice(r.end))?' ':''
  if(box.value.length-r.end+r.start+text.length+prefix.length+suffix.length>box.maxLength)return close(r,'The transcript is too long for this prompt. Shorten the draft and try again.')
  box.setRangeText(prefix+text+suffix,r.start,r.end,'end')
  close(r);box.scrollTop=box.scrollHeight
 }
 function live(r){
  status.textContent='Listening';done.disabled=false;r.started=performance.now()
  const tick=()=>{
   const sec=Math.floor((performance.now()-r.started)/1000)
   elapsed.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')
   if(sec>=60)finish()
  }
  r.timer=setInterval(tick,200);tick()
 }
 function finish(){
  const r=current
  if(!r||r.finishing)return
  if(!r.started){cancel();return}
  r.finishing=true;done.disabled=true;status.textContent='Transcribing…';clearInterval(r.timer)
  cancelAnimationFrame(r.frame);clearTimeout(r.limit)
  r.limit=setTimeout(()=>close(r,'Transcription timed out. Please try again.'),65000)
  try{r.recorder.stop()}catch{close(r,'Recording stopped unexpectedly. Try again.')}
  for(const track of r.stream.getTracks())track.stop()
 }
 function waveform(r){
  if(!window.AudioContext)return
  try{
   const ctx=r.audio=new AudioContext(),analyser=ctx.createAnalyser()
   analyser.fftSize=512
   ctx.createMediaStreamSource(r.stream).connect(analyser)
   const samples=new Uint8Array(analyser.fftSize)
   let prior=0
   function paint(t){
    if(current!==r||done.disabled)return
    if(t-prior>64){
     analyser.getByteTimeDomainData(samples)
     let peak=0
     for(const sample of samples)peak=Math.max(peak,Math.abs(sample-128))
     r.level=peak/128
     const line=meter.appendChild(lines.shift());lines.push(line)
     line.style.height=Math.min(100,10+peak*1.8)+'%';prior=t
    }
    r.frame=requestAnimationFrame(paint)
   }
   r.frame=requestAnimationFrame(paint)
  }catch{}
 }
 async function start({live:interim=false}={}){
  if(current||mic.disabled)return
  if(lab)return report('Open the live workspace to dictate a prompt.')
  const r=current={start:box.selectionStart,end:box.selectionEnd,original:box.value}
  try{
   if(!await speech.ensureReady())return close(r)
   if(current!==r)return
  }catch(e){return close(r,e.message)}
  report('');bar.hidden=false;box.readOnly=true;status.textContent='Starting mic…';elapsed.textContent='00:00'
  for(const line of lines)line.style.height='10%'
  $('#compose').classList.add('listening');mic.setAttribute('aria-pressed','true');done.disabled=true
  resize();discard.focus()
  try{
   if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('This browser cannot record microphone audio.')
   r.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
   if(current!==r){cleanup(r);return}
   const recorder=r.recorder=new MediaRecorder(r.stream),parts=[]
   // Full talk can show a tentative transcript from the recording so far.
   // Keep at most one request running. A browser that needs a finalized
   // container can still decode and transcribe the complete recording.
   recorder.ondataavailable=e=>{
    if(!e.data?.size)return
    parts.push(e.data)
    if(interim&&!r.finishing&&!r.pending&&current===r){
     r.pending=clipAudio(new Blob(parts,{type:recorder.mimeType}))
      .then(data=>current===r&&!r.finishing?speech.transcribe(data):'')
      .then(text=>{r.partial=text}).catch(()=>{}).finally(()=>{r.pending=null})
    }
   }
   recorder.onerror=()=>close(r,'The microphone stopped. Check your input device.')
   recorder.onstop=async()=>{
    if(current!==r)return
    if(!r.finishing)return close(r,'Recording ended unexpectedly. Try again.')
    try{
     const data=await clipAudio(new Blob(parts,{type:recorder.mimeType}))
     if(current!==r)return
     await r.pending
     if(current===r)insert(r,await speech.transcribe(data))
    }catch(e){close(r,e.message)}
   }
   if(interim)recorder.start(1800)
   else recorder.start()
   live(r);waveform(r)
  }catch(e){
   close(r,e.name==='NotAllowedError'?'Allow microphone access to dictate.':e.name==='NotFoundError'?'Connect a microphone and try again.':e.message)
  }
 }
 const cancel=(focus=false)=>{if(current){speech.cancel();close(current,'',focus)}}
 mic.onclick=start;done.onclick=finish;discard.onclick=()=>cancel(true)
 mic.title='Dictate locally · '+(/Mac/.test(navigator.platform)?'⌘E':'Ctrl+Shift+M')
 mic.setAttribute('aria-keyshortcuts',dictationKeys)
 window.addEventListener('pagehide',()=>cancel())
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&current&&!current.finishing)cancel()})
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||document.querySelector('dialog[open]'))return
  if(current&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel(true)}
  if(!e.isComposing&&dictationShortcut(e)&&box.offsetWidth){
   e.preventDefault();if(!e.repeat)current?finish():start()
  }
 },true)
 box.addEventListener('input',()=>report(''))
 return {start,finish,cancel,settings:speech.settings,ensureReady:speech.ensureReady,transcribe:speech.transcribe,
  get active(){return !!current},get listening(){return !!current?.started&&!current.finishing},
  get partial(){return current?.partial||''},get level(){return current?.level||0},
  clear(){cancel();report('')}}
}
