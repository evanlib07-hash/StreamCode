// Browser speech and camera fixtures only. No provider, mic or camera access.
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {isClipAudio} from '../adapters/dictation.mjs'
import {browser} from './browser.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/talk-check-'))
const record=process.argv.indexOf('--record')
const output=resolve(process.argv[record+1]||'.tmp/talk')
if(record>0)mkdirSync(output,{recursive:true})
let notify,turns=0,chrome
const transport=({onNotification})=>{
 notify=onNotification
 return {async start(){},close(){},async call(method,p){
  switch(method){
   case 'account/read':return {account:{type:'chatgpt'}}
   case 'model/list':return {data:[{model:'sample',displayName:'Test model',isDefault:true,defaultReasoningEffort:'high',supportedReasoningEfforts:[{reasoningEffort:'high'}]}]}
   case 'account/rateLimits/read':return {}
   case 'thread/start':return {thread:{id:'thread'},modelProvider:'openai',sandbox:{type:'workspaceWrite'},approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer}
   case 'turn/start':{
    const turn={id:String(++turns)}
    notify('turn/started',{threadId:p.threadId,turn})
    return {turn}
   }
   default:throw Error('Unexpected mock method '+method)
  }
 }}
}
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'games'),transport})
try{
 await server.ready
 chrome=await browser(['--disable-accelerated-video-encode'])
 const p=await chrome.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(8000)
 const errors=[],samples=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  const audio=new AudioContext()
  async function synthetic({video}){
   const source=audio.createOscillator(),out=audio.createMediaStreamDestination()
   source.connect(out);source.start()
   const stream=out.stream
   if(video){
    const canvas=document.createElement('canvas')
    canvas.width=960;canvas.height=540
    const ctx=canvas.getContext('2d')
    const [track]=canvas.captureStream(15).getVideoTracks()
    stream.addTrack(track)
    const timer=setInterval(()=>{
     if(track.readyState==='ended')return clearInterval(timer)
     ctx.fillStyle='#121d38';ctx.fillRect(0,0,960,540)
     for(let i=0;i<=2;i++){
      const angle=performance.now()*.0007*(i===1?1:-1)
      const radius=i===0?0:i===1?175:130
      ctx.fillStyle=['#4763cb','#ffcf6f','#e0edff'][i]
      ctx.beginPath();ctx.arc(480+Math.cos(angle)*radius,245+Math.sin(angle)*radius*.5,[74,24,17][i],0,Math.PI*2);ctx.fill()
     }
    },65)
   }
   return stream
  }
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:synthetic}})
 })
 await p.route('**/api/speech',route=>route.fulfill({json:{state:'ready'}}))
 await p.route('**/api/dictate',route=>{
  samples.push(Buffer.from(route.request().postDataJSON().data.split(',')[1],'base64'))
  return route.fulfill({json:{text:'Add a golden trail'}})
 })
 const el=s=>p.locator(s)
 const visible=s=>el(s).waitFor({state:'visible'})
 const shot=async name=>{if(record>0)await p.screenshot({path:join(output,name+'.png'),animations:'disabled'})}
 await p.goto(server.url)
 await el('.ft-full').click()
 await visible('body.full-talk[data-segment=talk] #prompt')
 await visible('#modelPick .mp-level')
 const box=el('#prompt')
 const test='Make a tiny planet with two moons'
 await p.waitForTimeout(200)
 await shot('ready')
 await box.fill(test)
 await p.keyboard.press('ArrowLeft')
 assert.equal(await box.evaluate(t=>t.selectionStart),test.length-1)
 await p.keyboard.press('End')
 await p.waitForTimeout(200)
 await shot('typed')
 await p.keyboard.press('Meta+e')
 await visible('#useVoice:enabled')
 await p.keyboard.press('Escape')
 await visible('#prompt')
 assert.equal(await box.inputValue(),test)
 await p.keyboard.down('F8')
 await visible('#useVoice:enabled')
 await el('.ft-partial').filter({hasText:'Add a golden trail'}).waitFor()
 await shot('listening')
 await p.keyboard.up('F8')
 await visible('#prompt')
 assert.equal(await box.inputValue(),test+' Add a golden trail',await el('#voiceError').textContent())
 assert(samples.length>=2&&samples.every(isClipAudio))
 await box.fill('')
 await p.keyboard.press('F8')
 await visible('#useVoice:enabled')
 await p.waitForTimeout(650)
 await p.keyboard.press('F8')
 await visible('#prompt')
 assert.equal(await box.inputValue(),'Add a golden trail')
 await p.setViewportSize({width:390,height:844})
 await visible('#send:enabled')
 const bounds=await el('#compose').boundingBox()
 assert(bounds.x>=0&&bounds.x+bounds.width<=390)
 await shot('phone')
 await el('#send').click()
 await visible('[data-segment=plan]')
 notify('turn/completed',{threadId:'thread',turn:{id:'1',status:'completed'}})
 await visible('[data-segment=talk]')
 await el('.ft-history').click()
 await visible('.ft-transcript[open] #chat')
 assert.match(await el('.ft-transcript #chat').innerText(),/Add a golden trail/)
 await shot('transcript')
 await p.keyboard.press('Escape')
 await el('#room>#chat').waitFor({state:'attached'})
 await box.fill('Private draft')
 await el('.ft-history').click()
 await p.keyboard.press('Control+Shift+s')
 await visible('.ft-private')
 assert.equal(await el('#room').count(),0)
 await p.keyboard.press('F8')
 await el('.ft-private').filter({hasText:/Listening/}).waitFor()
 assert.doesNotMatch(await el('body').innerHTML(),/Private draft|Add a golden trail/)
 await p.keyboard.press('Escape')
 await p.keyboard.press('Control+Shift+s')
 assert.equal(await box.inputValue(),'Private draft')
 await p.setViewportSize({width:1440,height:900})
 await el('#videoPrompt').click()
 await p.getByRole('button',{name:'Record camera'}).click()
 await p.getByRole('button',{name:'Start recording'}).click()
 await visible('.clip-status.capturing')
 await visible('.clip-transcript')
 assert((await el('.clip-stage video').boundingBox()).height>500)
 await shot('video')
 await p.keyboard.press('Escape')
 await el('.ft-main').click()
 assert.equal(await box.inputValue(),'Private draft')
 assert.equal(turns,1)
 assert.deepEqual(errors,[])
 console.log('Passed Full talk typing, mic hold/toggle, live caption, Esc, mobile, history, private recording and video overlay.')
}finally{
 await chrome?.close()
 await server.close()
 rmSync(root,{recursive:true,force:true,maxRetries:3})
}
