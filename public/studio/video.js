import {sampleClip} from './frames.js'
import {clipAudio} from './audio.js'

export const clipType='video/frames'
const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
export const clipTitle=clip=>clock(Math.max(1,Math.round(clip.duration)))+' · '+(clip.count||clip.data.length)+((clip.count||clip.data.length)===1?' frame':' frames')+(clip.audio||clip.transcript?' + audio':'')
const noCapture='Recording isn’t available in this browser. Open Stream Code in Edge or Chrome, or choose a video.'
const picks={screen:'Record screen',video:'Record camera',upload:'Choose a video'}
const closeStream=stream=>stream?.getTracks().forEach(t=>t.stop())

// Keep the source video and a copy of the WAV in this tab. At send time Studio
// chooses between a WAV and its local transcript for the selected model.
export function videoDialog({sheet,content,node,appendButton,icon,save,model,voice,lab,file,existing}){
 const lifecycle=new AbortController(),{signal}=lifecycle
 const status=node('p','','clip-status'),actions=node('div','','clip-actions'),note=node('div','','clip-note')
 const stage=node('div','','clip-stage'),player=node('video'),strip=node('div','','clip-strip')
 const audioRow=node('label'),audio=node('input'),audioLabel=node('span')
 const editor=node('textarea','','clip-transcript-editor')
 editor.hidden=true;editor.rows=3;editor.maxLength=80000
 editor.setAttribute('aria-label','Video transcript')
 editor.setAttribute('spellcheck','false')
 editor.placeholder='Type what you said in the recording'
 const picker=node('input')
 const inputs=new Set(),caption=node('div','','clip-transcript')
 const fullTalk=()=>document.body.classList.contains('full-talk')&&!document.body.classList.contains('stream-safe')
 let stream,mixer,recorder,timeout,tick,objectURL,selected,previewing=false,interim,attach,editing=false
 const alive=()=>sheet.open&&!signal.aborted
 sheet.classList.add('video-dialog')
 player.playsInline=true;player.muted=true;player.disablePictureInPicture=true
 caption.hidden=true;caption.setAttribute('aria-live','polite')
 stage.append(player,caption);stage.hidden=true;strip.hidden=true
 picker.type='file';picker.accept='video/*';picker.hidden=true
 audio.type='checkbox';audio.checked=true
 audioRow.append(audio,audioLabel);audioRow.className='clip-audio'
 status.setAttribute('role','status')
 content.append(stage,strip,status,audioRow,editor,picker,actions,note)
 const setNote=()=>{
  const narration=model?.audio?'audio':'a local transcript of the audio'
  note.textContent=lab?'Style lab uses a local preview. Nothing is sent to Codex.':'When you send, your agent receives up to 10 timed frames'+(audio.checked?' and '+narration:'')+'. The video stays in this tab.'
 }
 function updateReview(){
  editor.hidden=!editing||!audio.checked
  attach.disabled=!editor.hidden&&!editor.value.trim()
  setNote()
 }
 editor.oninput=()=>{
  if(editor.value.trim()){
   status.className='clip-status'
   status.textContent='Review your transcript before attaching the clip.'
  }
  updateReview()
 }
 audio.onchange=()=>{
  if(editing){
   status.className='clip-status'
   status.textContent=audio.checked?'Review your transcript before attaching the clip.':'Only the sampled frames will be attached.'
  }
  updateReview()
 }
 function editTranscript(text,error){
  editing=true
  editor.value=text||''
  status.className='clip-status'+(error?' notice':'')
  status.textContent=error?'Couldn’t transcribe the recording. Enter the missing narration below.':'Review the transcript. Correct any words before attaching the clip.'
  updateReview()
  editor.focus()
 }
 function release(){
  clearTimeout(timeout);clearInterval(tick)
  if(recorder&&recorder.state!=='inactive'){recorder.onstop=null;recorder.stop()}
  recorder=null;closeStream(stream);stream=null
  for(const input of inputs)closeStream(input)
  inputs.clear()
  mixer?.close().catch(()=>{});mixer=null
  caption.hidden=true;caption.textContent=''
  player.pause();player.srcObject=null;player.removeAttribute('src');player.load()
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
 }
 function dispose(){
  if(signal.aborted)return
  lifecycle.abort();release();sheet.classList.remove('video-dialog')
  onOpenChange.disconnect();window.removeEventListener('pagehide',dispose)
  if(content.contains(stage))content.replaceChildren()
 }
 // A queued dialog close event can arrive after the next video is already open.
 // Release the tracks as soon as the open attribute disappears instead.
 const onOpenChange=new MutationObserver(()=>{if(!sheet.open)dispose()})
 onOpenChange.observe(sheet,{attributeFilter:['open']})
 window.addEventListener('pagehide',dispose)
 function action(label,fn,primary=false){
  return appendButton(actions,label,fn,'popup'+(primary?' primary':''))
 }
 function choices(error){
  release()
  selected=null;previewing=false;editing=false
  editor.hidden=true;editor.value=''
  stage.hidden=true;strip.hidden=true;audioRow.hidden=true
  audio.disabled=false;audio.checked=true
  actions.replaceChildren();actions.className='clip-actions sources'
  status.className='clip-status'+(error?' notice':'')
  status.textContent=error||'Record up to one minute with your microphone. Screen recordings also include any tab or system sound you choose to share.'
  setNote()
  for(const [type,label] of Object.entries(picks)){
   if(type==='screen'&&!navigator.mediaDevices?.getDisplayMedia)continue
   const b=action(label,()=>type==='upload'?picker.click():capture(type))
   b.prepend(icon(type))
   if(type!=='upload'&&(!window.MediaRecorder||!navigator.mediaDevices?.getUserMedia)){
    b.disabled=true;b.title=noCapture
   }
  }
 }
 picker.onchange=()=>{
  const blob=picker.files[0];picker.value=''
  if(blob)void review(blob)
 }
 async function capture(source){
  const screen=source==='screen'
  audioRow.hidden=true;actions.replaceChildren();actions.className='clip-actions'
  status.textContent=screen?'Choose a window, tab or screen…':'Waiting for camera permission…'
  status.className='clip-status'
  try{
   const constraints={width:{ideal:1440},height:{ideal:900},frameRate:{ideal:24,max:30}}
   const input=screen?await navigator.mediaDevices.getDisplayMedia({video:constraints,audio:true}):
    await navigator.mediaDevices.getUserMedia({video:constraints,audio:true})
   if(!alive()){closeStream(input);return}
   inputs.add(input)
   const microphone=screen?await navigator.mediaDevices.getUserMedia({audio:true}):input
   if(!alive()){closeStream(microphone);return}
   inputs.add(microphone)
   const mic=microphone.getAudioTracks().find(t=>t.readyState==='live')
   if(!mic)throw Error('Microphone unavailable. Check permission and try again.')
   const shared=screen&&input.getAudioTracks().find(t=>t.readyState==='live')
   const videoTrack=input.getVideoTracks()[0]
   if(!videoTrack||videoTrack.readyState==='ended')throw Error('Capture ended. Select a source again.')
   let sound=mic
   if(shared){
    // MediaRecorder may silently ignore every audio track after the first.
    // A recording-only destination avoids feeding the mic to the speakers.
    const ctx=mixer=new AudioContext()
    const mix=ctx.createMediaStreamDestination()
    for(const track of [mic,shared]){
     const level=ctx.createGain();level.gain.value=.5
     ctx.createMediaStreamSource(new MediaStream([track])).connect(level).connect(mix)
    }
    sound=mix.stream.getAudioTracks()[0]
    inputs.add(mix.stream)
    await ctx.resume()
    if(!alive())return
   }
   stream=new MediaStream([videoTrack,sound])
   player.controls=false;player.muted=true;player.srcObject=stream;stage.hidden=false
   player.play().catch(()=>{})
   status.textContent=(screen?'Screen':'Camera')+' preview · Microphone on'+(shared?' + shared audio':'')
   videoTrack.onended=()=>{if(alive()&&inputs.has(input)&&!recorder)choices('Capture ended. Select a source again.')}
   action('Cancel',()=>choices())
   const start=action('Start recording',async()=>{
    start.disabled=true
    try{await record(source)}finally{start.disabled=false}
   },true)
  }catch(e){
   if(alive())choices(e.name==='NotAllowedError'?'Capture was canceled or permission was denied. Try again or choose a video.':e.message||noCapture)
  }
 }
 async function record(source){
  try{
   const current=stream
   let captions=fullTalk()&&!lab
   if(captions){
    captions=await voice.ensureReady()
    if(!alive()||stream!==current)return
    if(!captions&&!model?.audio)return choices()
   }
   const chunks=[],started=performance.now()
   const mimeType=['video/webm;codecs=vp9,opus','video/mp4;codecs=avc1.42001E,mp4a.40.2','video/webm;codecs=vp8,opus'].find(t=>MediaRecorder.isTypeSupported(t))
   const rec=recorder=new MediaRecorder(stream,{mimeType:mimeType||'',videoBitsPerSecond:3200000})
   const elapsed=()=>(performance.now()-started)/1000
   function stop(){
    if(rec.state!=='recording')return
    rec.stop();closeStream(stream);clearInterval(tick);clearTimeout(timeout)
    actions.replaceChildren();status.textContent='Finishing recording…'
   }
   rec.ondataavailable=e=>{
    if(!e.data.size)return
    chunks.push(e.data)
    if(!captions||!fullTalk()||interim||rec.state!=='recording')return
    // Partial WebM data is decodable in Chromium. If a browser needs the
    // finalized container, the complete clip still gets transcribed below.
    interim=clipAudio(new Blob(chunks,{type:rec.mimeType}),{signal})
     .then(data=>rec===recorder&&fullTalk()?voice.transcribe(data):'')
     .then(text=>{if(rec===recorder&&fullTalk()&&text){caption.textContent=text;caption.hidden=false}})
     .catch(()=>{}).finally(()=>{interim=null})
   }
   rec.onstop=()=>{
    if(!alive()||rec!==recorder)return
    const duration=Math.min(60,elapsed())
    const blob=new Blob(chunks,{type:rec.mimeType||chunks[0]?.type})
    recorder=null;release()
    if(!blob.size||duration<.3)return choices('Record a slightly longer clip.')
    void review(blob,{duration,name:source==='screen'?'Screen recording':'Camera recording'})
   }
   rec.onerror=()=>{if(alive()&&rec===recorder)choices('Recording failed. Try again or choose a video.')}
   stream.getVideoTracks()[0].onended=stop
   rec.start(captions?1800:500)
   status.className='clip-status capturing'
   const update=()=>status.textContent='Recording  '+clock(elapsed())+' / 1:00'
   update();tick=setInterval(update,200);timeout=setTimeout(stop,59500)
   actions.replaceChildren()
   action('Discard',()=>choices());action('Stop recording',stop,true)
  }catch(e){choices(e.message||noCapture)}
 }
 async function review(blob,recording){
  actions.replaceChildren();actions.className='clip-actions'
  audioRow.hidden=true;stage.hidden=false;strip.hidden=true
  player.controls=true;player.muted=false
  objectURL=URL.createObjectURL(blob);player.src=objectURL
  status.textContent='Preparing preview…';status.className='clip-status'
  const onProgress=(done,total)=>{status.textContent='Preparing frames · '+done+' / '+total}
  try{
   const sample=existing&&blob===existing.blob?existing:await sampleClip(blob,{duration:recording?.duration,signal,onProgress})
   if(!alive())return
   selected={...sample,blob,type:clipType,name:sample.name||recording?.name||blob.name||'Video clip',recorded:!!(recording||sample.recorded)}
   audio.checked=existing?!!existing.audio:true
   audioRow.hidden=selected.recorded
   audioLabel.textContent='Include video audio'
   setNote()
   strip.replaceChildren();strip.hidden=false
   for(const {url,time} of sample.data){
    const b=appendButton(strip,'',()=>{player.pause();player.currentTime=time},'frame')
    const image=node('img');image.alt='Frame at '+time+' seconds';image.src=url
    b.title=time+'s';b.append(image,node('span',time.toFixed(1)+'s'))
   }
   status.textContent=clock(Math.max(1,Math.round(sample.duration)))+' · '+sample.data.length+' sampled '+(sample.data.length===1?'frame':'frames')
   action('Start over',()=>{existing=null;choices()})
   attach=action(existing?'Update clip':'Attach clip',commit,true)
   if(audio.checked&&!model?.audio&&!lab&&existing){
    if(selected.transcript)editTranscript(selected.transcript)
    else await commit()
   }
  }catch(e){if(alive())choices(e.message||'Unable to decode this video. Try MP4 or WebM.')}
 }
 async function commit(){
  if(previewing||!selected||attach.disabled)return
  previewing=true
  const buttons=actions.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  const include=audio.checked&&!audio.disabled
  audio.disabled=true
  try{
   if(include)status.textContent='Preparing audio…'
   const wav=include?(selected.audio||await clipAudio(selected.blob,{signal,duration:selected.duration})):undefined
   if(!alive())return
   let transcript=include?selected.transcript:undefined
   if(wav&&!model?.audio&&!editing&&!lab){
    status.textContent='Transcribing audio locally…'
    await interim
    if(!alive())return
    if(!await voice.ensureReady())throw Error('Local transcription cancelled. Your recording is still available.')
    if(!alive())return
    // Keep the original WAV for playback and later model changes. Neither
    // an inaccurate recognition nor a failed one should submit on its own.
    selected.audio=wav
    try{transcript=await voice.transcribe(wav)}catch{transcript=''}
    if(alive())editTranscript(transcript,!transcript?.trim())
    return
   }
   if(!alive())return
   if(include&&editing)transcript=editor.value.trim()
   const bytes=url=>Math.floor((url.length-url.indexOf(',')-1)*.75)
   const size=selected.data.reduce((n,f)=>n+bytes(f.url),0)+(wav?bytes(wav):0)
   save({...selected,size,audio:wav,transcript})
   sheet.close()
  }catch(e){
   if(!alive())return
   status.textContent=e.message||'Couldn’t read audio. Check your recording and try again.'
   if(!selected.recorded&&/No (readable )?audio/.test(status.textContent))status.textContent='No readable audio track. Uncheck “Include video audio” to attach only the frames.'
   status.className='clip-status notice'
  }finally{
   previewing=false
   if(alive()){buttons.forEach(b=>b.disabled=false);audio.disabled=false;updateReview()}
  }
 }
 if(existing)void review(existing.blob)
 else if(file)void review(file)
 else choices()
}
