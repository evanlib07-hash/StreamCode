// Synthetic media and provider only. See video-proof.mjs for the separate live probe.
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {serveStudio} from '../studio.mjs'
import {videoLook} from '../adapters/video-look.mjs'
import {isClipAudio} from '../adapters/dictation.mjs'
import {browser} from './browser.mjs'
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/video-check-')),home=join(root,'data'),projectsDir=join(root,'projects')
const ff=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const video=join(root,'sample.webm')
execFileSync(ff,['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=640x360:d=1:r=24','-f','lavfi','-i','color=c=yellow:s=640x360:d=1:r=24','-f','lavfi','-i','sine=frequency=520:duration=2','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[out]','-map','[out]','-map','2:a','-c:v','libvpx','-c:a','libopus',video],{windowsHide:true})
const out=resolve(process.argv[2]||'.tmp')
mkdirSync(out,{recursive:true})
// Recognize each source in the actual resampled WAV. Windowed measurements
// avoid depending on exact frame boundaries and Opus encoder delay.
function checkTones(data,frequencies){
 const wav=Buffer.from(data.split(',')[1],'base64')
 assert(isClipAudio(wav))
 for(const hz of frequencies){
  let peak=0
  for(let at=44;at+3200<wav.length;at+=3200){
   let x=0,y=0
   for(let i=0;i<1600;i++){
    const sample=wav.readInt16LE(at+i*2)/32768,angle=2*Math.PI*i*hz/16000
    x+=sample*Math.cos(angle);y+=sample*Math.sin(angle)
   }
   peak=Math.max(peak,Math.hypot(x,y)/800)
  }
  assert(peak>.04,'Missing '+hz+' Hz source in WAV, peak '+peak)
 }
}
let turn,finish,turnCount=0
const transport=({onNotification})=>({async start(){},close(){},async call(method,p){
 switch(method){
  case 'account/read':return {account:{type:'chatgpt'}}
  case 'model/list':return {data:[{model:'test',isDefault:true,inputModalities:['image','audio','text']},{model:'silent',inputModalities:['image','text']}]}
  case 'account/rateLimits/read':return {}
  case 'thread/start':return {thread:{id:'synthetic'},sandbox:{type:p.sandbox==='read-only'?'readOnly':'workspaceWrite'},approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer,modelProvider:'openai'}
  case 'turn/start':{
   turn=p
   const id=String(++turnCount)
   onNotification('turn/started',{threadId:p.threadId,turn:{id}})
   finish=()=>onNotification('turn/completed',{threadId:p.threadId,turn:{id,status:'completed'}})
   return {turn:{id}}
  }
  default:throw Error(method)
 }
}})
const look=args=>videoLook({clip:turn.input.map(x=>x.text?.match(/video ID (\S+)\./)?.[1]).find(Boolean),...args},join(root,'clips'))
const b=await browser(['--disable-accelerated-video-encode'])
const server=await serveStudio({home,projectsDir,transport})
try{
 await server.ready
 const p=await b.newPage({viewport:{width:1320,height:800}}),errors=[]
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{
  if(m.type()!=='error')return
  if(m.location().url.endsWith('/api/dictate')&&failRecognition&&m.text().includes('400'))return
  console.log(m.text().slice(0,200))
 })
 const button=name=>p.getByRole('button',{name,exact:true})
 const seen=async css=>p.locator(css).first().waitFor({state:'visible'})
 const text=async()=>console.log((await p.locator('.clip-status').allTextContents()).join(' ').slice(0,180))
 const review=async()=>{
  try{await p.getByRole('button',{name:/^(Attach|Update) clip$/}).waitFor()}catch(e){await text();throw e}
  assert.equal(await p.locator('.clip-stage video').evaluate(v=>v.muted),false)
 }
 const transcript='The track disappears when I turn left.'
 const corrected='The track disappears when I turn right.',manual='Please increase the contrast of the score.'
 const editor=p.getByRole('textbox',{name:'Video transcript'})
 let modelReady=false,downloads=0,failRecognition=false
 const dictated=[]
 await p.route('**/api/speech',route=>{
  if(route.request().postDataJSON().action==='download'){modelReady=true;downloads++}
  return route.fulfill({json:{state:modelReady?'ready':'missing',windows:false,total:100,bytes:modelReady?100:0}})
 })
 await p.route('**/api/dictate',route=>{
  dictated.push(route.request().postDataJSON().data)
  if(failRecognition)return route.fulfill({status:400,json:{error:'No speech detected.'}})
  return route.fulfill({json:{text:transcript}})
 })
 // Generate frames directly. The test never asks the OS for camera, mic or screen access.
 await p.addInitScript(()=>{
  const tracks=window.captureTracks=[]
  const ctx=new AudioContext()
  function tone(frequency){
   const oscillator=ctx.createOscillator(),output=ctx.createMediaStreamDestination()
   oscillator.frequency.value=frequency
   oscillator.connect(output);oscillator.start()
   return output.stream.getAudioTracks()[0]
  }
  function videoTrack(){
   const track=new MediaStreamTrackGenerator({kind:'video'})
   const writer=track.writable.getWriter(),start=performance.now()
   let i=0
   const t=setInterval(async()=>{
    if(track.readyState==='ended'){clearInterval(t);return}
    const frame=new VideoFrame(new Uint8Array(480*270*4).fill(i++*6),{format:'RGBA',codedWidth:480,codedHeight:270,timestamp:Math.round((performance.now()-start)*1000)})
    try{await writer.write(frame)}catch{clearInterval(t)}finally{frame.close()}
   },50)
   return track
  }
  async function synthetic({video,audio},screen=false){
   if(!audio)throw Error('Recording must ask for audio.')
   const captured=video?[videoTrack()]:[]
   if(!screen||!window.noSharedSound)captured.push(tone(screen?880:440))
   tracks.push(...captured)
   return new MediaStream(captured)
  }
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:opts=>synthetic(opts),getDisplayMedia:opts=>synthetic(opts,true)}})
 })
 await p.goto(server.url);await p.locator('#account.ready').waitFor({state:'attached'})
 await p.locator('#mode').click()
 await p.locator('.access-option[data-mode=read]').click()
 {
  await p.locator('#videoPrompt').click();await seen('.sources')
  await p.screenshot({path:join(out,'clip-picker.png')})
  await button('Record camera').click()
  await button('Start recording').click()
  await p.waitForTimeout(1500)
  await button('Stop recording').click();await review()
  await button('Attach clip').click();await seen('.clip-badge')
  await p.locator('.clip-badge').click();await review()
  await button('Close').click()
  assert.match(await p.locator('.clip-badge').innerText(),/\+ audio/)
  await button('Send').click();await seen('.file-labels')
  assert.equal(turn.input.at(-1).type,'audio')
  checkTones(turn.input.at(-1).url,[440])
  // Browser recordings have no length in their header.
  const recorded=await look({count:3})
  assert(recorded.duration>.8&&recorded.duration<5,'Recorded length '+recorded.duration)
  assert.equal(new Set(recorded.looks.map(x=>x.data)).size,3)
  assert.equal(dictated.length,0)
  finish();await button('Send').waitFor()
  await p.evaluate(()=>window.noSharedSound=true)
  await p.locator('#videoPrompt').click()
  await button('Record screen').click();await button('Start recording').click()
  await button('Discard').click();await seen('.sources');await button('Close').click()
  assert(await p.evaluate(()=>window.captureTracks.every(t=>t.readyState==='ended')))
  await p.evaluate(()=>window.noSharedSound=false)
  await p.locator('#modelPick').click()
  await p.locator('.mp-row[data-value=silent]').click()
  await p.locator('#videoPrompt').click()
  await button('Record screen').click();await button('Start recording').click()
  assert.equal(await p.locator('.clip-stage video').evaluate(v=>v.srcObject.getAudioTracks().length),1)
  await p.waitForTimeout(1500)
  await button('Stop recording').click();await review()
  assert(await p.evaluate(()=>window.captureTracks.every(t=>t.readyState==='ended')))
  await button('Attach clip').click();await seen('.speech-sheet')
  await p.screenshot({path:join(out,'clip-local-speech.png')})
  await button('Cancel').click();await seen('.clip-status.notice')
  assert.equal(dictated.length,0)
  await button('Attach clip').click();await button('Download in background').click()
  await editor.waitFor()
  assert.equal(await editor.inputValue(),transcript)
  assert.equal(turnCount,1)
  await editor.fill(corrected)
  await p.screenshot({path:join(out,'clip-edit-transcript.png')})
  await button('Attach clip').click();await seen('.clip-badge')
  await p.locator('.clip-badge').click();await editor.waitFor()
  assert.equal(await editor.inputValue(),corrected)
  await editor.fill('Unsaved change')
  await button('Close').click()
  assert.equal(downloads,1)
  assert.equal(dictated.length,1)
  checkTones(dictated[0],[440,880])
  assert.match(await p.locator('.clip-badge').innerText(),/\+ audio/)
  await button('Send').click();await button('Queue follow-up').waitFor()
  assert(turn.input[0].text.endsWith(corrected))
  assert(turn.input.some(x=>x.type==='image'))
  assert(!turn.input.some(x=>x.type==='audio'))
  assert.equal(await p.locator('.file-labels').filter({hasText:'+ audio'}).count(),2)
  finish();await button('Send').waitFor()
  await p.locator('#modelPick').click()
  await p.locator('.mp-row[data-value=test]').click()
 }
 await p.locator('#file').setInputFiles(video);await review()
 assert(await p.locator('.clip-audio input').isChecked())
 await p.screenshot({path:join(out,'clip-review.png')})
 await button('Attach clip').click()
 try{await seen('.clip-badge')}catch(e){await text();throw e}
 assert.match(await p.locator('.clip-badge').innerText(),/audio/)
 // Switching models reopens the clip before sending. Simulate the Windows
 // recognizer reporting silence and fill in the narration manually.
 failRecognition=true
 await p.locator('#modelPick').click()
 await p.locator('.mp-row[data-value=silent]').click()
 await button('Send').click();await editor.waitFor()
 assert.equal(turnCount,2)
 assert.match(await p.locator('.clip-status').innerText(),/missing narration/)
 assert.equal(await editor.inputValue(),'')
 await editor.fill('  ')
 assert(await button('Update clip').isDisabled())
 await editor.fill(manual)
 await p.screenshot({path:join(out,'clip-manual-transcript.png')})
 await button('Update clip').click()
 assert.equal(turnCount,2)
 await button('Send').click();await button('Queue follow-up').waitFor()
 assert(turn.input[0].text.endsWith(manual))
 assert(!turn.input.some(x=>x.type==='audio'))
 assert.equal(dictated.length,2)
 checkTones(dictated.at(-1),[520])
 finish();await button('Send').waitFor()
 await p.locator('#modelPick').click()
 await p.locator('.mp-row[data-value=test]').click()
 await p.locator('#file').setInputFiles(video);await review()
 await button('Attach clip').click();await seen('.clip-badge')
 await button('Send').click()
 await button('Queue follow-up').waitFor()
 {
  assert.equal(turn.input.at(-1).type,'audio')
  checkTones(turn.input.at(-1).url,[520])
  assert.doesNotMatch(await p.locator('.file-labels').last().innerText(),/frame/)
  // The uploaded original is blue for one second, then yellow.
  const {looks}=await look({from:.5,to:1.5,count:2})
  assert.equal(looks.length,2)
  const blue=await p.evaluate(async images=>Promise.all(images.map(async data=>{
   const image=new Image();image.src='data:image/jpeg;base64,'+data;await image.decode()
   const c=document.createElement('canvas').getContext('2d');c.drawImage(image,0,0)
   const [r,,b]=c.getImageData(9,9,1,1).data
   return b>r
  })),looks.map(x=>x.data))
  assert.deepEqual(blue,[true,false])
  await p.locator('#file').setInputFiles(video);await review()
  await p.locator('.clip-audio input').uncheck()
  await button('Attach clip').click();await seen('.clip-badge')
  await button('Queue follow-up').click();await seen('#pending')
  await p.locator('#pending').getByText('Edit',{exact:true}).click();await seen('.clip-badge')
  assert.equal(await p.locator('.clip-badge').innerText().then(t=>t.includes('audio')),false)
  await p.waitForTimeout(350)
  const history=readFileSync(join(home,'chats.json'),'utf8')
  assert.doesNotMatch(history,/data:(image|audio)/)
  for(const words of [transcript,corrected,manual])assert(!history.includes(words))
 }
 assert.deepEqual(errors,[])
 console.log('Passed camera mic, mixed screen mic + tab tones, discard, unmuted review, local transcript download/cancel, corrections, manual narration, model changes, queued uploads, original clips the agent can revisit and private history.')
}finally{await b.close();server.close()}
