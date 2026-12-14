import {sampleClip} from './frames.js'
import {clipAudio} from './audio.js'

export const clipType='video/frames'
const clock=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
export const clipTitle=clip=>clock(Math.max(1,Math.round(clip.duration)))+' · '+(clip.count||clip.data.length)+((clip.count||clip.data.length)===1?' frame':' frames')+(clip.audio?' + audio':'')
const noCapture='Recording isn’t available in this browser. Open Larp Code in Edge or Chrome, or choose a video.'
const picks={screen:'Record screen',video:'Record camera',upload:'Choose a video'}
const closeStream=stream=>stream?.getTracks().forEach(t=>t.stop())

// A clip stays in the browser. Only the approved sample and optional WAV enter a turn.
export function videoDialog({sheet,content,node,appendButton,icon,save,model,withAudio,lab,file,existing}){
 const lifecycle=new AbortController(),{signal}=lifecycle
 const status=node('p','','clip-status'),actions=node('div','','clip-actions'),note=node('div','','clip-note')
 const stage=node('div','','clip-stage'),player=node('video'),strip=node('div','','clip-strip')
 const audioRow=node('label'),audio=node('input'),audioLabel=node('span')
 const picker=node('input')
 let stream,recorder,timeout,tick,objectURL,selected,previewing=false
 const alive=()=>sheet.open&&!signal.aborted
 sheet.classList.add('video-dialog')
 player.playsInline=true;player.muted=true;player.disablePictureInPicture=true
 stage.append(player);stage.hidden=true;strip.hidden=true
 picker.type='file';picker.accept='video/*';picker.hidden=true
 audio.type='checkbox';audio.disabled=!model?.audio
 audioRow.append(audio,audioLabel);audioRow.className='clip-audio'
 status.setAttribute('role','status')
 content.append(stage,strip,status,audioRow,picker,actions,note)
 const setNote=()=>{
  note.textContent=lab?'Style lab uses a local preview. Nothing is sent to Codex.':'Codex receives up to 10 timed frames'+(audio.checked?' and audio':'')+' when you send. The video stays in this tab.'
 }
 audio.onchange=setNote
 function release(){
  clearTimeout(timeout);clearInterval(tick)
  if(recorder&&recorder.state!=='inactive'){recorder.onstop=null;recorder.stop()}
  recorder=null;closeStream(stream);stream=null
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
  selected=null;previewing=false
  stage.hidden=true;strip.hidden=true;audioRow.hidden=false
  actions.replaceChildren();actions.className='clip-actions sources'
  status.className='clip-status'+(error?' notice':'')
  status.textContent=error||'Show what’s happening in a clip up to one minute long.'
  audioLabel.textContent=model?.audio?'Record microphone':withAudio?'Select '+withAudio.name+' for audio':'This model accepts video frames only'
  setNote()
  for(const [type,label] of Object.entries(picks)){
   if(type==='screen'&&!navigator.mediaDevices?.getDisplayMedia)continue
   const b=action(label,()=>type==='upload'?picker.click():capture(type))
   b.prepend(icon(type))
   if(type!=='upload'&&(!window.MediaRecorder||!navigator.mediaDevices?.[type==='screen'?'getDisplayMedia':'getUserMedia'])){
    b.disabled=true;b.title=noCapture
   }
  }
 }
 picker.onchange=()=>{
  const blob=picker.files[0];picker.value=''
  if(blob)void review(blob)
 }
 async function capture(source){
  const screen=source==='screen',mic=audio.checked
  audioRow.hidden=true;actions.replaceChildren();actions.className='clip-actions'
  status.textContent=screen?'Choose a window, tab or screen…':'Waiting for camera permission…'
  status.className='clip-status'
  try{
   const constraints={width:{ideal:1440},height:{ideal:900},frameRate:{ideal:24,max:30}}
   const input=screen?await navigator.mediaDevices.getDisplayMedia({video:constraints,audio:false}):
    await navigator.mediaDevices.getUserMedia({video:constraints,audio:mic})
   if(!alive()){closeStream(input);return}
   stream=input
   if(screen&&mic){
    const voice=await navigator.mediaDevices.getUserMedia({audio:true})
    if(!alive()){closeStream(voice);return}
    for(const t of voice.getAudioTracks())stream.addTrack(t)
   }
   const videoTrack=stream.getVideoTracks()[0]
   if(!videoTrack||videoTrack.readyState==='ended')throw Error('Capture ended. Select a source again.')
   player.controls=false;player.muted=true;player.srcObject=stream;stage.hidden=false
   player.play().catch(()=>{})
   status.textContent=(screen?'Screen':'Camera')+' preview · Microphone '+(mic?'on':'off')
   videoTrack.onended=()=>{if(alive()&&stream===input&&!recorder)choices('Capture ended. Select a source again.')}
   action('Cancel',()=>choices())
   action('Start recording',()=>record(source),true)
  }catch(e){
   if(alive())choices(e.name==='NotAllowedError'?'Capture was canceled or permission was denied. Try again or choose a video.':e.message||noCapture)
  }
 }
 function record(source){
  try{
   const chunks=[],started=performance.now()
   const sound=stream.getAudioTracks().length>0
   const mimeType=['video/webm;codecs=vp9'+(sound?',opus':''),'video/mp4;codecs=avc1.42001E'+(sound?',mp4a.40.2':''),'video/webm;codecs=vp8'+(sound?',opus':'')].find(t=>MediaRecorder.isTypeSupported(t))
   const rec=recorder=new MediaRecorder(stream,{mimeType:mimeType||'',videoBitsPerSecond:3200000})
   const elapsed=()=>(performance.now()-started)/1000
   function stop(){
    if(rec.state!=='recording')return
    rec.stop();closeStream(stream);clearInterval(tick);clearTimeout(timeout)
    actions.replaceChildren();status.textContent='Finishing recording…'
   }
   rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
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
   rec.start(500)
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
  player.controls=true;player.muted=true
  objectURL=URL.createObjectURL(blob);player.src=objectURL
  status.textContent='Preparing preview…';status.className='clip-status'
  const onProgress=(done,total)=>{status.textContent='Preparing frames · '+done+' / '+total}
  try{
   const sample=existing&&blob===existing.blob?existing:await sampleClip(blob,{duration:recording?.duration,signal,onProgress})
   if(!alive())return
   selected={...sample,blob,type:clipType,name:sample.name||recording?.name||blob.name||'Video clip'}
   if(existing&&blob===existing.blob)audio.checked=!!existing.audio&&!!model?.audio
   else if(!recording)audio.checked=false
   const soundOption=(!recording||audio.checked)&&!!model?.audio
   audioRow.hidden=!soundOption
   audioLabel.textContent=recording?'Include microphone audio':'Include video audio'
   setNote()
   strip.replaceChildren();strip.hidden=false
   for(const {url,time} of sample.data){
    const b=appendButton(strip,'',()=>{player.pause();player.currentTime=time},'frame')
    const image=node('img');image.alt='Frame at '+time+' seconds';image.src=url
    b.title=time+'s';b.append(image,node('span',time.toFixed(1)+'s'))
   }
   status.textContent=clock(Math.max(1,Math.round(sample.duration)))+' · '+sample.data.length+' sampled '+(sample.data.length===1?'frame':'frames')
   action('Start over',()=>{existing=null;choices()})
   action(existing?'Update clip':'Attach clip',commit,true)
  }catch(e){if(alive())choices(e.message||'Unable to decode this video. Try MP4 or WebM.')}
 }
 async function commit(){
  if(previewing||!selected)return
  previewing=true
  const buttons=actions.querySelectorAll('button')
  buttons.forEach(b=>b.disabled=true)
  const include=audio.checked&&!audio.disabled
  audio.disabled=true
  try{
   if(include)status.textContent='Preparing audio…'
   const voice=include?(selected.audio||await clipAudio(selected.blob,{signal,duration:selected.duration})):undefined
   if(!alive())return
   const bytes=url=>Math.floor((url.length-url.indexOf(',')-1)*.75)
   const size=selected.data.reduce((n,f)=>n+bytes(f.url),0)+(voice?bytes(voice):0)
   save({...selected,size,audio:voice})
   sheet.close()
  }catch(e){
   if(!alive())return
   status.textContent=e.message||'Couldn’t read audio. Uncheck audio and attach just the frames.'
   status.className='clip-status notice'
   buttons.forEach(b=>b.disabled=false);audio.disabled=!model?.audio
  }finally{previewing=false}
 }
 if(existing)void review(existing.blob)
 else if(file)void review(file)
 else choices()
}
