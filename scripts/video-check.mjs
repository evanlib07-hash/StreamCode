// Synthetic media and provider only. See video-proof.mjs for the separate live probe.
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/video-check-')),home=join(root,'data'),projectsDir=join(root,'projects')
const ff=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const video=join(root,'sample.webm')
execFileSync(ff,['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=640x360:d=1:r=24','-f','lavfi','-i','color=c=yellow:s=640x360:d=1:r=24','-f','lavfi','-i','sine=frequency=520:duration=2','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[out]','-map','[out]','-map','2:a','-c:v','libvpx','-c:a','libopus',video],{windowsHide:true})
let turn
const transport=({onNotification})=>({async start(){},close(){},async call(method,p){
 switch(method){
  case 'account/read':return {account:{type:'chatgpt'}}
  case 'model/list':return {data:[{model:'test',isDefault:true,inputModalities:['image','audio','text']},{model:'silent',inputModalities:['image','text']}]}
  case 'account/rateLimits/read':return {}
  case 'thread/start':return {thread:{id:'synthetic'},sandbox:{type:p.sandbox==='read-only'?'readOnly':'workspaceWrite'},approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer,modelProvider:'openai'}
  case 'turn/start':turn=p;onNotification('turn/started',{threadId:p.threadId,turn:{id:'1'}});return {turn:{id:'1'}}
  default:throw Error(method)
 }
}})
const b=await browser(['--disable-accelerated-video-encode'])
const server=await serveStudio({home,projectsDir,transport})
try{
 await server.ready
 const p=await b.newPage({viewport:{width:1320,height:800}}),errors=[]
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 const button=name=>p.getByRole('button',{name,exact:true})
 const seen=async css=>p.locator(css).first().waitFor({state:'visible'})
 const text=async()=>console.log((await p.locator('.clip-status').allTextContents()).join(' ').slice(0,180))
 const review=async()=>{
  try{await seen('.frame')}catch(e){await text();throw e}
 }
 // Generate frames directly. The test never asks the OS for camera, mic or screen access.
 await p.addInitScript(()=>{
  async function synthetic(){
   const track=new MediaStreamTrackGenerator({kind:'video'})
   const writer=track.writable.getWriter(),start=performance.now()
   let i=0
   const t=setInterval(async()=>{
    if(track.readyState==='ended'){clearInterval(t);return}
    const frame=new VideoFrame(new Uint8Array(480*270*4).fill(i++*6),{format:'RGBA',codedWidth:480,codedHeight:270,timestamp:Math.round((performance.now()-start)*1000)})
    try{await writer.write(frame)}catch{clearInterval(t)}finally{frame.close()}
   },50)
   return new MediaStream([track])
  }
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:synthetic,getDisplayMedia:synthetic}})
 })
 await p.goto(server.url);await p.locator('#account.ready').waitFor({state:'attached'})
 await p.locator('#mode').click()
 await p.locator('.access-option[data-mode=read]').click()
 {
  await p.locator('#videoPrompt').click();await seen('.sources')
  await p.screenshot({path:'.tmp/clip-picker.png'})
  await button('Record camera').click()
  await button('Start recording').click()
  await p.waitForTimeout(1500)
  await button('Stop recording').click();await review()
  await button('Attach clip').click();await seen('.clip-badge')
  await p.locator('.clip-badge').click();await review()
  await button('Close').click()
  await p.locator('.file-tag .remove').click()
  await p.locator('#videoPrompt').click()
  await button('Record screen').click();await button('Start recording').click()
  await button('Discard').click();await seen('.sources');await button('Close').click()
  await p.locator('#modelPick').click()
  await p.locator('.mp-row[data-value=silent]').click()
  await p.locator('#file').setInputFiles(video);await review()
  assert.equal(await p.locator('.clip-audio').isVisible(),false)
  await button('Close').click()
  await p.locator('#modelPick').click()
  await p.locator('.mp-row[data-value=test]').click()
 }
 await p.locator('#file').setInputFiles(video);await review()
 await p.locator('.clip-audio input').check()
 await p.screenshot({path:'.tmp/clip-review.png'})
 await button('Attach clip').click()
 try{await seen('.clip-badge')}catch(e){await text();throw e}
 assert.match(await p.locator('.clip-badge').innerText(),/audio/)
 await button('Send').click()
 await seen('.file-labels')
 {
  assert.equal(turn.input.at(-1).type,'audio')
  assert.equal(turn.input.filter(x=>x.type==='image').length,await p.locator('.file-labels').innerText().then(t=>Number(t.match(/(\d+) frames/)[1])))
  await p.locator('#file').setInputFiles(video);await review()
  await button('Attach clip').click();await seen('.clip-badge')
  await button('Queue follow-up').click();await seen('#pending')
  await button('Remove').click();await seen('.clip-badge')
  assert.equal(await p.locator('.clip-badge').innerText().then(t=>t.includes('audio')),false)
  await p.waitForTimeout(350)
  assert.doesNotMatch(readFileSync(join(home,'chats.json'),'utf8'),/data:(image|audio)/)
 }
 assert.deepEqual(errors,[])
 console.log('Passed recording, discard, review, video-only submission, optional audio, model checks, queued clips and local storage.')
}finally{await b.close();server.close()}
