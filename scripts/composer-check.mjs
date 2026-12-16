// Real composer and local HTTP process, deterministic fake model and microphone.
// A browser-generated tone is never played. No Codex process or Windows speech
// recognizer is started. All dictation API requests terminate at the test route.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'
import {isClipAudio} from '../adapters/dictation.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/composer-check-'))
const original=join(root,'projects','Playground','index.html')
mkdirSync(join(root,'projects','Playground'),{recursive:true})
writeFileSync(original,'<title>Original game</title>')
const turns=[],threads=[],sent=[],steers=[],audio=[],errors=[]
let notify,request
function transport({onNotification,onRequest}){
 notify=onNotification;request=onRequest
 return {async start(){},close(){},reply(){},async call(method,p){
  switch(method){
   case 'account/read':return {account:{type:'chatgpt',planType:'plus'}}
   case 'account/rateLimits/read':return {}
   case 'model/list':return {data:[{model:'test',displayName:'Test model',isDefault:true,defaultReasoningEffort:'low',supportedReasoningEfforts:[{reasoningEffort:'low'}]}]}
   case 'thread/start':{
    const type={'read-only':'readOnly','workspace-write':'workspaceWrite','danger-full-access':'dangerFullAccess'}[p.sandbox]
    threads.push(p)
    return {thread:{id:'t'+threads.length},modelProvider:'openai',sandbox:{type},
     approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer}
   }
   case 'turn/steer':steers.push(p);return {turnId:p.expectedTurnId}
   case 'turn/start':{
    const turn={id:String(turns.push(p))}
    notify('turn/started',{threadId:p.threadId,turn})
    return {turn}
   }
   default:errors.push(method);throw Error('Unexpected mock method '+method)
  }
 }}
}
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'projects'),transport})
let b
try{
 await server.ready
 b=await browser()
 const p=await b.newPage({viewport:{width:1440,height:900}})
 p.setDefaultTimeout(5500)
 p.on('pageerror',error=>errors.push(error.message))
 p.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url())})
 p.on('request',r=>{
  if(!/\/api\/(?:send|queue)$/.test(r.url()))return
  const body=r.postDataJSON()
  sent.push([body.mode,body.confirmFullAccess])
 })
 let state='missing',downloads=0
 await p.route('**/api/speech',route=>{
  const {action}=route.request().postDataJSON()
  if(action==='download'){downloads++;state='downloading'}
  if(action==='remove')state='missing'
  return route.fulfill({json:{state,windows:true,bytes:5000000,total:732598624,speed:2000000}})
 })
 await p.route('**/api/dictate',route=>{
  const {data}=route.request().postDataJSON()
  audio.push(data)
  return route.fulfill({json:{text:'example'}})
 })
 await p.addInitScript(()=>{
  // Replacing mediaDevices precludes calls to the device or permission picker.
  window.testAudio={deny:false,tracks:[],frames:0}
  async function getUserMedia(constraints){
   if(!constraints.audio||constraints.video)throw Error('Only synthetic audio is available.')
   if(window.testAudio.deny)throw new DOMException('Test permission refused','NotAllowedError')
   const track=new MediaStreamTrackGenerator({kind:'audio'})
   window.testAudio.tracks.push(track)
   const writer=track.writable.getWriter()
   let tick=0
   window.testAudio.frames=0
   const timer=setInterval(async()=>{
    if(track.readyState==='ended'){clearInterval(timer);return}
    const frames=960,sampleRate=48000
    const data=Float32Array.from({length:frames},(_,i)=>.3*Math.sin(2*Math.PI*450*i/sampleRate))
    const chunk=new AudioData({format:'f32-planar',sampleRate,numberOfChannels:1,numberOfFrames:frames,timestamp:tick++*20000,data})
    try{await writer.write(chunk);window.testAudio.frames++}catch{clearInterval(timer)}finally{chunk.close()}
   },20)
   return new MediaStream([track])
  }
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia}})
 })

 const el=selector=>p.locator(selector)
 const visible=selector=>el(selector).waitFor({state:'visible'})
 const hidden=selector=>el(selector).waitFor({state:'hidden'})
 const prompt=el('#prompt')
 const mode=el('#mode')
 const key=id=>'#sheetBody .access-option[data-mode="'+id+'"]'
 const isMode=id=>visible('#mode[data-mode="'+id+'"]')
 async function choose(id,confirm=false){
  await mode.click()
  assert.equal(await el('#sheetBody .access-option').count(),4)
  await el(key(id)).click()
  if(id==='full'){
   assert.match(await el('#sheetBody').innerText(),/outside your project/)
   await p.getByRole('button',{name:confirm?'Allow full access':'Cancel',exact:true}).click()
  }
  await hidden('#sheet')
  if(id!=='full'||confirm)await isMode(id)
 }
 async function submit(text,queued=false){
  await prompt.fill(text)
  const request=p.waitForResponse(r=>r.url().endsWith(queued?'/api/queue':'/api/send'))
  await el(queued?'#queue':'#send').click()
  const result=await request
  assert.equal(result.status(),200)
  await visible(queued?'#pending':'#stop')
 }
 async function complete(queued=false){
  const threadId=turns.at(-1).threadId
  notify('turn/completed',{threadId,turn:{id:String(turns.length),status:'completed'}})
  await hidden(queued?'#pending':'#stop')
 }
 const release=async()=>p.waitForFunction(()=>window.testAudio.tracks.every(t=>t.readyState==='ended'))
 const width=async()=>(await el('#room').boundingBox()).width
 await p.goto(server.url+'/?stream=1')
 await el('#account.ready').waitFor({state:'attached'})
 await isMode('auto')

 // A new build in an occupied folder gets an optional suggestion. Switching
 // through Create transfers this draft, without sending it or touching the game.
 const nudge=el('.project-nudge')
 await el('#pick').click()
 const firstChoice=el('#sheetBody button').first()
 assert.equal(await firstChoice.innerText(),'New project…')
 await firstChoice.click()
 assert(await el('#sheetBody [name=name]:focus').isVisible())
 await p.keyboard.press('Escape')
 await prompt.fill('Renew the title')
 assert(await nudge.isHidden())
 await prompt.fill('Build a NEW game')
 assert.equal(await nudge.locator('span').innerText(),'Playground already has a game. Start this in a new project?')
 assert(await el('#send').isEnabled())
 await nudge.getByText('Keep').click()
 await prompt.press('End')
 await prompt.pressSequentially('!')
 assert(await nudge.isHidden())
 await prompt.fill('')
 const draft='Build a game from scratch'
 await prompt.fill(draft)
 await el('#file').setInputFiles({name:'sketch.txt',mimeType:'text/plain',buffer:Buffer.from('orbits')})
 await visible('#files .file-tag')
 await nudge.getByText('Create').click()
 await el('#sheetBody [name=name]').fill('Playground')
 await el('#sheetBody .primary').click()
 await visible('#sheetBody .notice')
 assert.deepEqual(errors.splice(0),['400 '+server.url+'/api/project'])
 await el('#sheetBody [name=name]').fill('Orbit')
 await el('#sheetBody .primary').click()
 await el('#pick').filter({hasText:'Orbit'}).waitFor()
 assert.equal(await prompt.inputValue(),draft)
 assert.match(await el('#files').innerText(),/sketch\.txt/)
 assert(await nudge.isHidden())
 assert.equal(readFileSync(original,'utf8'),'<title>Original game</title>')
 assert.equal(sent.length,0)
 await el('#pick').click()
 await el('#sheetBody').getByRole('button',{name:'Playground'}).click()
 await el('#pick').filter({hasText:'Playground'}).waitFor()
 assert.equal(await prompt.inputValue(),'')
 assert(await el('#files').isHidden())

 // Moving the split changes both panes while both remain visible.
 const splitter=el('#splitter')
 await visible('#splitter')
 const before=await width(),other=(await el('#lc-stage').boundingBox()).width
 const rect=await splitter.boundingBox()
 const cx=rect.x+rect.width/2,cy=rect.y+rect.height/2
 await p.mouse.move(cx,cy)
 await p.mouse.down()
 await p.mouse.move(cx+110,cy,{steps:10})
 await p.mouse.up()
 await p.waitForFunction(w=>document.querySelector('#room').getBoundingClientRect().width>w+30,before)
 const after=await width()
 assert((await el('#lc-stage').boundingBox()).width<other-30)
 await p.reload()
 await visible('#splitter')
 await el('#account.ready').waitFor({state:'attached'})
 assert(Math.abs(await width()-after)<5,'Split width should be restored in the same browser')
 await splitter.press('Shift+ArrowLeft')
 assert(Math.abs(await width()-(after-60))<5,'Keyboard resizing should work in the split view')
 await splitter.press('Enter')
 assert(Math.abs(await width()-before)<5,'Reset should restore the default panel widths')
 await el('.lc-close').click()
 await hidden('#lc-stage')
 await el('#streamMode').click()
 await visible('#splitter')

 // Discard and denial preserve the draft. Accepted dictation inserts text at
 // the selection and never sends a message on the user's behalf.
 await prompt.fill('Keep this')
 const speech=el('.speech-sheet')
 await el('#dictate').click()
 await visible('.speech-sheet')
 if(process.argv.includes('--record'))await speech.screenshot({path:'.tmp/speech-download.png'})
 await speech.getByText('Cancel',{exact:true}).click()
 await hidden('.speech-sheet')
 assert.equal(downloads,0)
 assert.equal(await p.evaluate(()=>window.testAudio.tracks.length),0)
 await el('#dictate').click()
 await speech.getByText('Download in background',{exact:true}).click()
 await hidden('.speech-sheet')
 await visible('.speech-download')
 assert.match(await el('.speech-download').innerText(),/Downloading dictation/)
 await prompt.fill('Keep this')
 await p.keyboard.press('Meta+e')
 await hidden('.speech-sheet')
 assert.equal(await p.evaluate(()=>window.testAudio.tracks.length),0)
 assert.equal(downloads,1)
 state='ready'
 await el('.speech-download').filter({hasText:'Dictation ready'}).waitFor()
 assert.equal(await el('#voice').isVisible(),false)
 await p.keyboard.press('Meta+e')
 await visible('#voice')
 assert(await el('#send').isDisabled())
 await el('#discardVoice').click()
 await hidden('#voice')
 await release()
 assert.equal(await prompt.inputValue(),'Keep this')
 assert.equal(audio.length,0)
 await p.evaluate(()=>window.testAudio.deny=true)
 await el('#dictate').click()
 await visible('#voiceError')
 assert.match(await el('#voiceError').innerText(),/microphone/i)
 assert.equal(await prompt.inputValue(),'Keep this')
 await p.evaluate(()=>window.testAudio.deny=false)
 await prompt.fill('Insert old here')
 await prompt.evaluate(box=>box.setSelectionRange(7,10))
 await p.keyboard.press('Control+Shift+m')
 await visible('#voice')
 await p.waitForFunction(()=>window.testAudio.frames>=24)
 await p.keyboard.press('Meta+e')
 await hidden('#voice')
 await release()
 assert.equal(await prompt.inputValue(),'Insert example here',await el('#voiceError').textContent())
 assert.equal(audio.length,1)
 assert.match(audio[0],/^data:audio\/wav;base64,/)
 const wav=Buffer.from(audio[0].split(',')[1],'base64')
 assert(isClipAudio(wav)&&wav.subarray(44).some(v=>v!==0))
 assert.equal(sent.length,0)
 await el('#dictate').click()
 await visible('#voice')
 await p.keyboard.press('Escape')
 await hidden('#voice')
 await release()
 assert.equal(audio.length,1)
 assert.equal(await prompt.inputValue(),'Insert example here')
 await el('#account').evaluate(account=>account.click())
 await el('.speech-settings').getByText('Remove').click()
 await el('.speech-settings').getByText('Download').waitFor()
 await p.keyboard.press('Escape')
 await el('#dictate').click()
 await speech.getByText('Use Windows speech').click()
 await visible('#voice')
 await el('#discardVoice').click()
 await release()
 assert.equal(downloads,1)
 assert.equal(sent.length,0)

 // Exercise cancellation, queued turns, re-selection while one is queued,
 // in-memory confirmation for a chat, and reset on switching or reloading.
 await choose('read')
 await choose('full',false)
 await isMode('read')
 await submit('Read new test')
 const first=new URL(p.url()).hash
 assert(first)
 assert.equal(threads[0].sandbox,'read-only')
 async function follow(text,key='Tab'){
  await prompt.fill(text);await prompt.press(key)
  await p.waitForFunction(()=>!document.querySelector('#prompt').value)
 }
 await follow('Keep the existing camera angle.','Enter')
 await visible('.steered')
 await follow('Review the lighting on the harbor bridge.')
 await follow('Check the camera in reverse.')
 await el('.queued-card').nth(1).waitFor()
 await p.keyboard.press('Control+Shift+s')
 await visible('.queue-count')
 assert.equal(await el('.queue-count').innerText(),'2 queued')
 assert(!(await el('body').innerText()).includes('harbor bridge'))
 await p.keyboard.press('Control+Shift+s')
 await el('#pending').getByText('Steer now').first().click()
 await el('.steered').nth(1).waitFor()
 await el('#pending').getByText('Edit',{exact:true}).click()
 await hidden('#pending')
 assert.equal(await prompt.inputValue(),'Check the camera in reverse.')
 await follow('Temporary follow-up')
 await el('#pending [aria-label=Remove]').click()
 await hidden('#pending')
 await choose('edit')
 await submit('Edit test',true)
 await choose('auto')
 assert.match(await el('#pending').innerText(),/Default permissions.*Edit test/s)
 await complete(true)
 assert.equal(turns[1].sandboxPolicy.type,'workspaceWrite')
 assert.equal(turns[1].approvalsReviewer,'user')
 await isMode('auto')
 await submit('Automatic review test',true)
 await complete(true)
 assert.equal(turns[2].approvalsReviewer,'auto_review')
 await complete()
 await choose('full',true)
 await submit('Full access test')
 await submit('Full follow-up',true)
 assert.match(await el('#pending').innerText(),/Full access.*Full follow-up/s)
 await complete(true)
 await complete()
 assert.deepEqual(turns.map(p=>p.sandboxPolicy.type),['readOnly','workspaceWrite','workspaceWrite','dangerFullAccess','dangerFullAccess'])
 assert.deepEqual(turns.map(p=>p.approvalPolicy),['on-request','on-request','on-request','never','never'])
 assert.deepEqual(sent,[...Array(4).fill(['read',undefined]),['edit',undefined],['auto',undefined],['full',true],['full',true]])
 await p.keyboard.press('Control+Shift+n')
 await isMode('auto')
 assert(!new URL(p.url()).hash)
 // A Swarm hard steer applies only to the currently running user message.
 // The draft, original prompt and number of turns must survive it unchanged.
 const originalPrompt='Add a double jump and a checkpoint.'
 await hidden('#swarmHard')
 await submit(originalPrompt)
 const threadId=turns.at(-1).threadId,turnCount=turns.length,steerCount=steers.length
 await visible('#progress #swarmHard')
 notify('item/completed',{threadId,item:{id:'target',status:'completed',type:'mcpToolCall',server:'larp_preview',tool:'preview_focus',
  result:{structuredContent:{selector:'#player',note:'Adding double jump'}}}})
 await el('#progress>span').filter({hasText:'Adding double jump'}).waitFor()
 if(process.argv.includes('--record'))await p.screenshot({path:'.tmp/swarm-main.png'})
 request('review','item/commandExecution/requestApproval',{threadId,command:'example'})
 await visible('#decision')
 assert.equal(await el('#progress>span').innerText(),'Waiting for you')
 await hidden('#swarmHard')
 await el('#decision').getByText('Decline').click()
 await visible('#swarmHard')
 await prompt.fill('Keep this draft')
 await el('.ft-full').click()
 await visible('[data-segment=plan] #swarmHard')
 if(process.argv.includes('--record'))await p.screenshot({path:'.tmp/swarm-plan.png'})
 await p.keyboard.press('Control+Shift+s')
 await visible('.stream-safe #swarmHard')
 assert(!(await el('body').innerText()).includes('Keep this draft'))
 await el('.lc-safe').click()
 await el('#swarmHard').click()
 await hidden('#swarmHard')
 await el('.ft-main').click()
 await visible('[data-role=user]>.swarm-chip')
 assert.equal(await el('.swarm-chip').textContent(),'Swarm hard')
 assert.equal(await el('#conversation .user').count(),1)
 assert.equal(await el('#conversation .user').textContent(),originalPrompt)
 assert.equal(await prompt.inputValue(),'Keep this draft')
 assert.equal(turns.length,turnCount)
 assert.equal(steers.length,steerCount+1)
 assert.equal(steers.at(-1).expectedTurnId,String(turnCount))
 assert.equal(steers.at(-1).threadId,threadId)
 assert.match(steers.at(-1).input[0].text,/subagents/i)
 await hidden('#swarmHard')
 if(process.argv.includes('--record'))await p.screenshot({path:'.tmp/swarm-result.png'})
 await complete()
 assert.equal(threads[1].sandbox,'workspace-write')
 assert.equal(threads[1].approvalsReviewer,'auto_review')
 assert.equal(sent.at(-1)[1],undefined)
 for(const word of ['SWARM','crew','team','squad']){
  await submit('Ask the '+word+' to help.')
  await hidden('#swarmHard')
  await complete()
 }
 await submit('Adjust the steamship.')
 await visible('#swarmHard')
 await complete()
 await hidden('#swarmHard')
 // Changing only the fragment would leave the previous chat in memory.
 await p.goto(server.url+'/?stream=1&check=reload'+first)
 await el('#account.ready').waitFor({state:'attached'})
 await el('article').filter({hasText:'Full follow-up'}).first().waitFor({state:'attached'})
 await isMode('auto')
 assert.deepEqual(errors,[])
 console.log('Composer passed. Checked new projects, draft transfer, splitter, speech, voice input, media denial, permissions, queue scope, Swarm hard, approvals and reset.')
}catch(error){
 if(errors.length)console.error('Local fixture errors',errors)
 throw error
}finally{await b?.close();server.close()}
