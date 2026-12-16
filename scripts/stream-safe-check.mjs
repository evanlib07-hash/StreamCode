// Real Studio and preview, no account, external requests or service streams.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {previewStart} from '../adapters/preview.mjs'
import {browser} from './browser.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/stream-safe-'))
const record=process.argv.indexOf('--record')
const output=record<0?root:resolve(process.argv[record+1]||'.tmp/stream-safe')
mkdirSync(output,{recursive:true})
const home=join(root,'data'),projectsDir=join(root,'private-workspace'),project=join(projectsDir,'Playground')
mkdirSync(project,{recursive:true})
writeFileSync(join(project,'index.html'),'<!doctype html><style>body{background:#0c1424;display:grid;place-items:center;height:100vh;margin:0}#planet{border-radius:50%;width:30vh;height:30vh;background:radial-gradient(circle at 35% 32%,#ffee93,#ff796a 40%,#631e67 78%);box-shadow:0 0 14vh #ff507026}</style><div id="planet"></div>')
let notify,request,reply,turns=0
function transport({onNotification,onRequest}){
 notify=onNotification;request=onRequest
 return {async start(){},close(){},reply(id,response){reply=response},async call(method,p){
  if(method==='account/read')return {account:{type:'chatgpt',planType:'privateplan'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:[{model:'fake-model',displayName:'Test',isDefault:true}]}
  if(method==='thread/start')return {thread:{id:'one'},modelProvider:'openai',approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer,sandbox:{type:'workspaceWrite'}}
  if(method==='turn/start'){
   const turn={id:String(++turns)}
   notify('turn/started',{threadId:'one',turn})
   return {turn}
  }
  throw Error('Unexpected call '+method)
 }}
}
const server=await serveStudio({home,projectsDir,transport}),game=await previewStart(project)
let b
try{
 await server.ready
 b=await browser()
 const page=await b.newPage({viewport:{width:1920,height:1080}}),errors=[]
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>errors.push(e.message))
 const q=sel=>page.locator(sel)
 const toggle=page.getByRole('button',{name:'Stream safe',exact:true})
 const privateData=[homedir(),homedir().replaceAll('\\','/'),project,project.replaceAll('\\','/'),'private-workspace',
  'sk-proj-PrivateToken','PrivatePlan','PrivateLabel','PrivatePrompt','PrivateDraft','PrivateCommand','Playground','PrivateFile']
 async function clean(){
  const html=(await page.content()).toLowerCase()
  for(const value of privateData)assert(!html.includes(value.toLowerCase()),'Private content reached Studio DOM ('+privateData.indexOf(value)+')')
  assert.equal(await q('#room,#rail,#board,#toast,#prompt').count(),0)
  assert.equal(await toggle.getAttribute('aria-pressed'),'true')
 }
 await page.goto(server.url)
 await q('#account.ready').waitFor({state:'attached'})
 assert.equal(await q('.lc-safe').isVisible(),false)
 assert.equal(await page.getByRole('button',{name:'Ideas'}).count(),0)
 await q('#prompt').fill('PrivatePrompt')
 await q('#prompt').press('Enter')
 await q('#stop').waitFor()
 const sentinels='Playground at '+project
 await q('#prompt').fill('PrivateDraft')
 let number=0
 const item=fields=>notify('item/completed',{threadId:'one',item:{id:'event'+(++number),status:'completed',...fields}})
 const tool=(tool,structuredContent)=>item({type:'mcpToolCall',server:'larp_preview',tool,result:{structuredContent}})
 item({type:'agentMessage',text:'PrivateLabel '+sentinels})
 notify('thread/started',{thread:{id:'worker',parentThreadId:'one',agentNickname:'Nova',agentRole:'Scenery'}})
 notify('thread/tokenUsage/updated',{threadId:'worker',tokenUsage:{total:{inputTokens:5500,outputTokens:1850}}})
 tool('preview_start',{url:game.url,dir:game.dir,stopKey:game.stopKey})
 item({type:'fileChange',changes:[{path:join(project,'index.html'),kind:{type:'update'},diff:'@@\n+const password="sk-proj-PrivateToken"\n+// '+sentinels+'\n+let gravity=3'}]})
 await page.frameLocator('.sc-media iframe').locator('#planet').waitFor()
 mkdirSync(join(root,'previews'),{recursive:true})
 const file=join(root,'previews','12345-abc123.png')
 await page.frameLocator('.sc-media iframe').locator('#planet').screenshot({path:file})
 tool('preview_ship',{url:game.url,file,clip:file.replace('.png','.webm'),note:'New planet · '+sentinels})
 await q('.sc-version').waitFor()
 await q('.crew-card').first().click()
 await q('.crew-close').click()
 // Check the unfiltered value explicitly, then enable value masking again.
 await page.keyboard.press('Control+Shift+h')
 assert((await page.content()).includes(project))
 await page.keyboard.press('Control+Shift+h')
 assert.equal(await q('.pv-toggle').getAttribute('aria-pressed'),'true')
 await q('#menu').click()
 await q('#account').click()
 await q('#sheet').waitFor()
 await page.keyboard.press('Control+Shift+s')
 await q('body.stream-safe').waitFor()
 await clean()
 assert.match(await q('.sc-version').getAttribute('title'),/New planet/)
 const frame=page.frameLocator('.sc-media iframe')
 await frame.locator('#planet').evaluate(el=>{setTimeout(()=>{throw Error('/home/PrivateFile/app.js')},0)})
 await q('.sc-errors').waitFor()
 await q('.sc-errors').click()
 await clean()
 await q('.sc-errors').click()
 tool('preview_focus',{selector:'#planet',note:'Tuning Playground at /home/PrivateFile'})
 await q('.sc-focus').waitFor()
 await q('.crew-card[data-agent="lead"] .crew-file').filter({hasText:'Updating the preview'}).waitFor()
 await q('.crew-card').first().click()
 await q('.crew-log').waitFor()
 await clean()
 await q('.crew-close').click()
 for(const name of ['Arcade','Broadcast','Terminal']){
  await q('.lc-style').click()
  await page.getByRole('menuitemradio',{name}).click()
  await clean()
 }
 await q('.sc-avatar:not(.sc-flying):not(.sc-arriving)').first().waitFor()
 await clean()
 await page.screenshot({path:join(output,'stream-safe-1920.png')})
 request('review','item/commandExecution/requestApproval',{threadId:'one',reason:sentinels,command:'PrivateCommand'})
 await q('.lc-private-notice').waitFor()
 await clean()
 assert.equal(reply,undefined)
 await toggle.click()
 await q('#decision').waitFor()
 assert.equal(await q('.lc-safe').isVisible(),false)
 assert.equal(await q('#prompt').inputValue(),'PrivateDraft')
 // Check the unfiltered value explicitly, then enable value masking again.
 await page.keyboard.press('Control+Shift+h')
 assert((await page.content()).includes(project))
 await page.keyboard.press('Control+Shift+h')
 assert.equal(await q('.pv-toggle').getAttribute('aria-pressed'),'true')
 await page.getByText('Decline',{exact:true}).click()
 await q('#decision').waitFor({state:'hidden'})
 assert.equal(reply.decision,'decline')
 await q('#modelPick').click()
 await page.keyboard.press('Control+Shift+s')
 assert(await q('.model-pop').isHidden())
 await clean()
 await page.setViewportSize({width:390,height:844})
 await page.reload()
 await q('body.stream-safe').waitFor()
 await q('.crew-card').first().waitFor()
 await clean()
 assert(await toggle.isVisible())
 await page.screenshot({path:join(output,'stream-safe-390.png')})
 await toggle.click()
 assert.equal(await q('#prompt').count(),1)
 assert.equal(turns,1)
 // The one deliberate preview exception reached the diagnostic control
 // but neither its raw text nor its path appeared in Studio's document.
 assert.deepEqual(errors,['/home/PrivateFile/app.js'])
 console.log('Passed Stream safe DOM, privacy toggle, inspector, preview diagnostics, approval, draft, shortcut and narrow persistence checks.')
}finally{
 await b?.close()
 await server.close()
 game.close()
}
