// Exercise the real stage against deterministic, local agent notifications.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {serveStudio} from '../studio.mjs'
import {previewStart} from '../adapters/preview.mjs'
import {browser} from './browser.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/full-talk-'))
const record=process.argv.indexOf('--record')
const output=record<0?root:resolve(process.argv[record+1]||'.tmp/full-talk')
mkdirSync(output,{recursive:true})
const projectsDir=join(root,'projects'),project=join(projectsDir,'Playground')
mkdirSync(project,{recursive:true})
writeFileSync(join(project,'index.html'),`<!doctype html><style>
body{background:#091125;height:100dvh;display:grid;place-items:center;margin:0}
#moon{height:37vmin;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 32% 20%,#fff9a6,#f68337 50%,#9c2963);box-shadow:0 0 25vmin #ff994166}
</style><div id="moon"></div>`)
let notify,request,reply,turns=0
function transport({onNotification,onRequest}){
 notify=onNotification;request=onRequest
 return {async start(){},close(){},reply(id,data){reply=data},async call(method,p){
  if(method==='account/read')return {account:{type:'chatgpt'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:[{model:'example',displayName:'Codex',isDefault:true}]}
  if(method==='thread/start')return {thread:{id:'one'},modelProvider:'openai',approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer,sandbox:{type:'workspaceWrite'}}
  if(method==='turn/start'){
   const turn={id:String(++turns)}
   notify('turn/started',{threadId:'one',turn})
   return {turn}
  }
  throw Error('Unexpected call '+method)
 }}
}
const server=await serveStudio({home:join(root,'Studio'),projectsDir,transport})
const game=await previewStart(project,0)
let browserInstance
try{
 await server.ready
 browserInstance=await browser()
 const page=await browserInstance.newPage({viewport:{width:1440,height:900}}),errors=[]
 page.setDefaultTimeout(6000)
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 const q=selector=>page.locator(selector)
 const segment=name=>q('body.full-talk[data-segment="'+name+'"]').waitFor()
 async function shot(name){
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.animationName==='ft-enter').map(a=>a.finished.catch(()=>{}))))
  await page.screenshot({path:join(output,name+'.png')})
 }
 await page.goto(server.url)
 await q('#account.ready').waitFor({state:'attached'})
 const prompt='Build a game where I can fly around a glowing moon.'
 await q('#prompt').fill(prompt)
 await q('.ft-full').click()
 await segment('talk')
 assert.equal(await q('#prompt').inputValue(),prompt)
 await shot('talk')
 await q('#send').click()
 await segment('plan')
 const threadId='one'
 let number=0
 const item=fields=>notify('item/completed',{threadId,item:{id:'event'+(++number),status:'completed',...fields}})
 const tool=(tool,structuredContent)=>item({type:'mcpToolCall',server:'larp_preview',tool,result:{structuredContent}})
 item({type:'agentMessage',text:'I’ll build the moon first. Nova will add the glow and Scout will handle the flight controls.'})
 for(const name of ['Nova','Scout'])notify('thread/started',{thread:{id:name,parentThreadId:threadId,agentNickname:name,agentRole:'Designer'}})
 notify('thread/tokenUsage/updated',{threadId,tokenUsage:{total:{inputTokens:5500,outputTokens:1850}}})
 await q('.ft-team span').filter({hasText:'Scout'}).waitFor()
 assert.match(await q('.ft-plan p').textContent(),/flight controls/)
 item({type:'commandExecution',command:'rg PrivateValue ./PrivateFolder',exitCode:0})
 const progress=q('.ft-activity')
 await progress.filter({hasText:/Reviewing the project · 1 tool call · \d+:\d\d/}).waitFor()
 await q('.ft-plan .ft-team span').filter({hasText:'Codex · Reading the code'}).waitFor()
 const before=await progress.textContent()
 await page.waitForFunction(old=>document.querySelector('.ft-activity').textContent!==old,before)
 await shot('plan')
 const toggle=q('.lc-safe')
 await page.keyboard.press('Control+Shift+s')
 assert.doesNotMatch(await q('.ft-panel').innerHTML(),/PrivateValue|PrivateFolder|flight controls|glowing moon/)
 assert.doesNotMatch(await page.content(),/flight controls|glowing moon/)
 assert.match(await progress.textContent(),/Reviewing the project · 1 tool call/)
 await shot('safe-plan')
 await toggle.click()
 await segment('plan')
 tool('preview_start',{url:game.url,dir:game.dir,stopKey:game.stopKey})
 item({type:'fileChange',changes:[{path:join(project,'index.html'),kind:{type:'update'},diff:'@@\n+<div id="moon"></div>'}]})
 await segment('build')
 await q('#swarmHard').waitFor()
 const moon=page.frameLocator('.sc-media iframe').locator('#moon')
 await moon.waitFor()
 tool('preview_focus',{selector:'#moon',note:'Lighting the moon'})
 await q('.sc-focus').waitFor()
 await q('.ft-roster span').filter({hasText:'Codex · Lighting the moon'}).waitFor()
 assert.match(await q('.ft-stats').textContent(),/2 subagents.*7,350 tokens/)
 async function clearGame(){
  const chip=await q('.ft-stats').boundingBox(),game=await q('.sc-media').boundingBox()
  assert(chip&&chip.y+chip.height<=game.y,'Build stats must not cover the game HUD')
  assert(await q('#lc-bar').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 }
 await clearGame()
 await shot('build')
 const previews=join(root,'previews'),file=join(previews,'1700000000000-abc123.png')
 mkdirSync(previews,{recursive:true})
 await moon.screenshot({path:file})
 tool('preview_ship',{url:game.url,file,clip:file.replace('.png','.webm'),note:'Added a glowing moon'})
 await q('.ft-ship').filter({hasText:'Added a glowing moon'}).waitFor()
 await shot('ship')
 await page.keyboard.press('ArrowLeft')
 await segment('plan')
 await page.keyboard.press('ArrowRight')
 await segment('build')
 request('review','item/commandExecution/requestApproval',{threadId,reason:'Test approval',command:'example'})
 await q('#decision').waitFor()
 const box=await q('#decision').boundingBox()
 assert(Math.abs(box.y+box.height/2-450)<3)
 await shot('approval')
 await page.getByText('Decline',{exact:true}).click()
 await q('#decision').waitFor({state:'hidden'})
 assert.equal(reply.decision,'decline')
 await page.keyboard.press('Control+Shift+s')
 await segment('build')
 assert.doesNotMatch(await page.content(),/flight controls|Test approval/)
 assert.doesNotMatch(await q('.ft-panel').innerHTML(),/glowing moon/)
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.setViewportSize({width:390,height:844})
 await shot('safe-build')
 assert(await q('.ft-stats').isHidden())
 await q('.ft-meter button').click()
 await clearGame()
 await shot('safe-stats')
 await q('.ft-meter button').click()
 assert(await q('.ft-stats').isHidden())
 notify('turn/completed',{threadId,turn:{id:'1',status:'completed'}})
 await segment('talk')
 await q('.ft-private').waitFor()
 await toggle.click()
 await q('#prompt').waitFor()
 await page.keyboard.press('ArrowLeft')
 await segment('build')
 await page.keyboard.press('Escape')
 await segment('talk')
 await q('.ft-history').click()
 await q('.ft-transcript[open]').waitFor()
 assert.match(await q('.ft-transcript').innerText(),/flight controls/)
 await q('[aria-label="Close transcript"]').click()
 await shot('return')
 await page.reload()
 await segment('talk')
 await q('#prompt').fill('Make the moon blue.')
 await q('#send').click()
 await segment('plan')
 notify('turn/completed',{threadId,turn:{id:'2',status:'failed',error:{message:'Test turn failed'}}})
 await q('.ft-error').waitFor()
 assert.match(await q('.ft-error').textContent(),/Test turn failed/)
 await q('.ft-error button').click()
 await q('.ft-main').click()
 assert.equal(await q('body.full-talk').count(),0)
 await page.goto(pathToFileURL(resolve('Stream Code Replay.html')).href)
 await q('.ft-full').click()
 await segment('talk')
 for(const [time,value] of [[560,'plan'],[580,'build'],[725,'talk']]){
  await q('#lc-controls input').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))},time)
  await segment(value)
 }
 assert.deepEqual(errors,[])
 console.log('Full talk passed. Checked Talk → Plan → Build → Talk, approvals, errors, live peek, transcript, privacy, narrow layout, persistence, reduced motion and offline replay.')
}finally{
 await browserInstance?.close()
 game.close()
 await server.close()
}
