// Use a real loopback game, an isolated Studio, and synthetic tool events.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {browser} from './browser.mjs'
import {serveStudio} from '../studio.mjs'
import {previewStart} from '../adapters/preview.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/testing-check-'))
process.env.STREAMCODE_TEST_DIR=root
const record=process.argv.indexOf('--record')
const out=record<0?null:resolve(process.argv[record+1]||'.tmp/testing-qa')
if(out)mkdirSync(out,{recursive:true})
const dir=join(root,'Projects','Playground')
mkdirSync(dir,{recursive:true})
const firstScreen=`<!doctype html><meta charset="utf-8">
<style>
 body{margin:0;height:100vh;display:grid;place-items:center;background:linear-gradient(#15244a,#27204a 70%,#34566e 70%,#172739 72%)}
 #runner{width:9vh;height:10vh;background:#ffbc68;box-shadow:inset 0 -2vh #f4735e;border:0;border-radius:8px}
</style><button id="runner" aria-label="Jump"></button>
<script>window.streamcodeDemo=()=>()=>{}</script>`

let notify,server,game,browserInstance,turnNumber=0
function transport({onNotification}){
 notify=onNotification
 return {async start(){},close(){},async call(method,params){
  if(method==='account/read')return {account:{type:'chatgpt',planType:'plus'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:[{model:'synthetic',displayName:'Test',isDefault:true}]}
  if(method==='thread/start')return {thread:{id:'lead'},sandbox:{type:'workspaceWrite'},modelProvider:'openai',
   approvalPolicy:params.approvalPolicy,approvalsReviewer:params.approvalsReviewer}
  if(method==='turn/start'){
   const turn={id:String(++turnNumber)}
   notify('turn/started',{threadId:'lead',turn})
   return {turn}
  }
  throw Error('Unexpected provider call '+method)
 }}
}
try{
 server=await serveStudio({transport})
 await server.ready
 game=await previewStart(dir,0)
 const {url,stopKey}=game
 browserInstance=await browser()
 const page=await browserInstance.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const errors=[],q=s=>page.locator(s)
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(9000)
 const save=async name=>{if(out)await page.screenshot({path:join(out,name+'.png')})}
 await page.goto(server.url)
 await q('#account.ready').waitFor({state:'attached'})
 await q('#prompt').fill('Give the runner a double jump')
 await q('#prompt').press('Enter')
 await q('#stop').waitFor()
 notify('thread/started',{thread:{id:'runner',parentThreadId:'lead',agentNickname:'Geo',agentRole:'Movement'}})
 let seq=0
 const event=(phase,item)=>notify('item/'+phase,{threadId:'runner',item:{status:phase,...item}})
 const call=tool=>({id:'fixture'+(++seq),type:'mcpToolCall',server:'larp_preview',tool})
 const finish=(tool,structuredContent)=>event('completed',{...tool,result:{structuredContent}})
 const step=(action,note='')=>finish(call('preview_test'),{action,note})
 const mode=(state,text)=>q('.sc-game[data-play='+state+'] .sc-mode').filter({hasText:text}).waitFor()
 const testing=()=>mode('testing','Geo is testing · not playable yet')
 const playable=()=>mode('playable','Your turn · playable')
 const demo=()=>mode('demo','Demo playing')
 const testCard=q('.crew-card[data-testing=true]').filter({hasText:'Geo'})
 const runner=page.frameLocator('.sc-media iframe').locator('#runner')
 const notice=q('.sc-test-notice')
 // Park the agent on the notice, then hit-test what is painted there. Neither
 // layer takes pointer events, so enable them only while sampling.
 const noticeWins=async name=>{
  await runner.click()
  await notice.waitFor()
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const result=await page.evaluate(()=>{
   const $=s=>document.querySelector(s),notice=$('.sc-test-notice'),n=notice.getBoundingClientRect()
   const cursor=$('.sc-cursor'),tag=$('.sc-focus span'),passive=getComputedStyle(notice).pointerEvents
   const park=(el,x,y)=>{
    el.style.translate='none'
    const r=el.getBoundingClientRect()
    el.style.translate=(x-r.left)+'px '+(y-r.top)+'px'
    return el.getBoundingClientRect()
   }
   const c=park(cursor,n.left+20,n.top-10),t=park(tag,n.right-40,n.top+8)
   const style=document.createElement('style')
   style.textContent='.sc-test-notice,.sc-presence *{pointer-events:auto!important}'
   document.head.append(style)
   const hit=(x,y)=>document.elementFromPoint(x,y),covered=new Set()
   for(let x=n.left+1;x<n.right;x+=4)for(let y=n.top+1;y<n.bottom;y+=4){
    const el=hit(x,y)
    if(el!==notice)covered.add(el?.className||el?.tagName)
   }
   const overlaps=r=>r.left<n.right&&r.right>n.left&&r.top<n.bottom&&r.bottom>n.top
   const outside=!!hit(c.left+4,n.top-5)?.closest('.sc-cursor')
   style.remove()
   return {passive,overlaps:overlaps(c)&&overlaps(t),covered:[...covered],outside}
  })
  await save('notice-'+name)
  await q('.sc-cursor').evaluate(el=>el.style.translate='')
  await q('.sc-focus span').evaluate(el=>el.style.translate='')
  assert.deepEqual(result,{passive:'none',overlaps:true,covered:[],outside:true},name+' notice is covered')
 }
 finish(call('preview_start'),{url,dir,stopKey})
 await q('.sc-game[data-source=starting]').waitFor()
 // A worker writes a module before the lead creates the entry page.
 writeFileSync(join(dir,'jump.js'),'// Jump controls')
 event('completed',{id:'worker-file',type:'fileChange',changes:[{path:join(dir,'jump.js'),kind:{type:'add'},diff:'+// Jump controls'}]})
 const waiting=page.frameLocator('.sc-media iframe').getByRole('status')
 await waiting.filter({hasText:'Waiting for the first game screen'}).waitFor()
 assert(await q('.sc-mode').isHidden())
 step('start','Checking jump controls')
 await testing()
 await waiting.click()
 await notice.waitFor()
 step('stop')
 await q('.sc-mode').waitFor({state:'hidden'})
 writeFileSync(join(dir,'index.html'),firstScreen)
 event('completed',{id:'edit',type:'fileChange',changes:[{path:join(dir,'index.html'),kind:{type:'update'},diff:'@@\n+jump()'}]})
 await demo()
 await runner.waitFor()
 finish(call('preview_focus'),{selector:'#runner',note:'Adding a second jump'})
 await q('.sc-focus').waitFor()
 step('start','Testing the double jump')
 await testing()
 await testCard.locator('.crew-who').filter({hasText:'Geo · testing'}).waitFor()
 assert.equal(await testCard.locator('.crew-file').textContent(),'Testing the double jump')
 const color=await testCard.evaluate(el=>el.style.getPropertyValue('--crew-ink'))
 assert.match(color,/^#[a-f\d]{6}$/i)
 assert.equal(await q('.sc-game').evaluate(el=>el.style.getPropertyValue('--sc-tester')),color)
 await q('.sc-cursor').filter({hasText:'Geo · testing'}).waitFor()
 await save('testing')
 // Trusted input reaches the game, but cannot silently replace the testing badge.
 await runner.click()
 await notice.waitFor()
 await testing()
 await save('testing-input')
 await noticeWins('main')
 assert(await page.evaluate(()=>{
  const message=document.querySelector('.sc-message'),n=document.querySelector('.sc-test-notice').getBoundingClientRect(),was=[message.hidden,message.textContent]
  message.hidden=false;message.textContent='Preview message'
  const m=message.getBoundingClientRect();[message.hidden,message.textContent]=was
  return m.height>0&&m.bottom<=n.top
 }),'A preview message covers the notice')
 await q('.sc-mini').click()
 await q('.sc-game.sc-floating').waitFor()
 await noticeWins('floating')
 await q('.sc-mini').click()
 await q('.sc-game:not(.sc-floating)').waitFor()
 await q('.sc-game').evaluate(el=>el.requestFullscreen())
 await page.waitForFunction(()=>document.fullscreenElement?.querySelector('.sc-presence'))
 await noticeWins('fullscreen')
 await page.evaluate(()=>document.exitFullscreen())
 await page.waitForFunction(()=>!document.fullscreenElement)
 // A phone shows the preview only while Stream safe hides the chat.
 await q('#prompt').press('Control+Shift+s')
 await q('body.stream-safe').waitFor({state:'attached'})
 await page.setViewportSize({width:390,height:844})
 await noticeWins('narrow')
 await page.setViewportSize({width:1440,height:900})
 await q('.lc-safe').click()
 await q('body:not(.stream-safe)').waitFor({state:'attached'})
 step('stop')
 await playable()
 assert(await notice.isHidden())
 assert(await testCard.isHidden())
 await save('playable')
 await q('.sc-watch-demo').click()
 await demo()
 const ship=call('preview_ship')
 event('started',ship)
 await testing()
 mkdirSync(join(root,'previews'),{recursive:true})
 const file=join(root,'previews','12345-abc123.png')
 await runner.screenshot({path:file})
 finish(ship,{url,file,clip:file.replace('.png','.webm'),note:'Double jump',errors:[]})
 await demo()
 const verdict=q('.sc-version .sc-verdict')
 await verdict.filter({hasText:'tested ✓'}).waitFor()
 assert.equal(await verdict.getAttribute('aria-label'),'Tested by Geo')
 assert.equal(await verdict.evaluate(el=>getComputedStyle(el).color),await q('.sc-version b').evaluate(el=>getComputedStyle(el).color))
 await save('demo')
 // A restored pre-testing log has no evidence of a test. A later version
 // tested by a different agent must use the tester's color, not the author's.
 const archive=await page.evaluate(async()=>{
  const {timeline}=await import('/studio/timeline.js')
  const host=document.createElement('div'),log=timeline(document.createElement('div'),host)
  const old={kind:'ship',id:'author',file:'12345-abc123.png'}
  log.update([old,{...old,testedBy:'buddy'}],[{id:'author',color:'#000000'},{id:'buddy',name:'Kit',color:'#ff0000'}],'archive',{working:false})
  return Array.from(host.querySelectorAll('.sc-verdict'),el=>[el.textContent,el.style.color])
 })
 assert.deepEqual(archive,[['tested ✓','rgb(255, 0, 0)'],['untested','']])
 const command={type:'commandExecution',id:'check',command:'npm test'}
 event('started',command)
 await testing()
 await page.keyboard.press('Control+Shift+s')
 await testing()
 for(const name of ['Terminal']){
  await testing()
  assert(await verdict.isVisible())
  await save('safe-'+name.toLowerCase())
  await page.setViewportSize({width:390,height:844})
  await testing()
  assert(await verdict.isVisible(),name+' lost its version marker on a phone')
  for(const selector of ['.sc-mode','.sc-verdict']){
   const bounds=await q(selector).boundingBox()
   assert(bounds&&bounds.x>=0&&bounds.x+bounds.width<=390,name+' clips '+selector)
  }
  await save('narrow-'+name.toLowerCase())
  await page.setViewportSize({width:1440,height:900})
 }
 await q('.ft-full').click()
 await q('body.full-talk[data-segment=build]').waitFor()
 await testing()
 await runner.focus()
 await page.keyboard.press('Space')
 await notice.waitFor()
 await save('full-talk')
 event('completed',{...command,exitCode:0})
 await playable()
 await q('.ft-main').click()
 const [popup]=await Promise.all([page.context().waitForEvent('page'),q('.sc-pop').click()])
 popup.setDefaultTimeout(9000)
 await popup.locator('[data-play=demo] .sc-mode').waitFor()
 step('start','Testing controls')
 await popup.locator('[data-play=testing] .sc-mode').waitFor()
 await popup.frameLocator('iframe').locator('#runner').click()
 await popup.locator('.sc-test-notice').waitFor()
 step('stop')
 await popup.locator('[data-play=playable] .sc-mode').waitFor()
 await Promise.all([popup.waitForEvent('close'),q('.sc-dock').click()])
 // The next turn reopens the same project before editing. Its demo and
 // log must remain visible even if no edit has arrived yet.
 await q('.lc-safe').click()
 notify('turn/completed',{threadId:'lead',turn:{id:'1',status:'completed'}})
 await q('#stop').waitFor({state:'hidden'})
 await q('#prompt').fill('Give the jump more height')
 await q('#prompt').press('Enter')
 await q('#stop').waitFor()
 finish(call('preview_start'),{url,dir,stopKey})
 finish(call('preview_focus'),{selector:'#runner',note:'Tuning jump height'})
 await q('.sc-focus').waitFor()
 await runner.waitFor()
 assert(await verdict.isVisible())
 await save('continuing')
 assert.deepEqual(errors,[])
 console.log('Passed explicit tests, capture and command detection, crew and cursor labels, trusted input, play states, version credits, Stream safe, styles, Full talk and floating preview.')
}catch(error){
 const page=browserInstance?.contexts()[0]?.pages()[0]
 if(page){
  if(out)await page.screenshot({path:join(out,'failure.png')})
  console.error((await page.locator('body').innerText()).slice(0,1000))
 }
 throw error
}finally{
 await browserInstance?.close()
 await server?.close()
 game?.close()
 rmSync(root,{recursive:true,force:true,maxRetries:3})
}
