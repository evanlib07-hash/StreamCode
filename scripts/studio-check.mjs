// Browser integration check with an isolated deterministic transport. No account use.
import assert from 'node:assert/strict'
import {serveStudio} from '../studio.mjs'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {browser} from './browser.mjs'
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/studio-check-')),home=join(root,'data'),projectsDir=join(root,'projects')
let turn=0,thread=0,api,approval,resumed=false
function transport({onNotification:notice,onRequest:request}){
 api={notice,request}
 return {async start(){},close(){},reply(id,v){approval=v},reject(){throw Error('unexpected request')},async call(method,p){
  switch(method){
   case 'account/read':return {account:{type:'chatgpt',planType:'plus'}}
   case 'model/list':return {data:[{model:'test-model',displayName:'Codex',defaultReasoningEffort:'low',supportedReasoningEfforts:[{reasoningEffort:'low'}],isDefault:true}]}
   case 'account/rateLimits/read':return {rateLimits:{primary:{windowDurationMins:300,usedPercent:6},secondary:{windowDurationMins:10080,usedPercent:32}}}
   case 'thread/resume':resumed=true
   case 'thread/start':return {thread:{id:p.threadId||'t'+(++thread)},sandbox:{type:p.sandbox==='read-only'?'readOnly':'workspaceWrite'},approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer,modelProvider:'openai'}
   case 'turn/start':{
    const id=String(++turn)
    notice('turn/started',{threadId:p.threadId,turn:{id}})
    notice('item/agentMessage/delta',{threadId:p.threadId,itemId:id,delta:'Working…'})
    return {turn:{id}}
   }
   case 'turn/interrupt':notice('turn/completed',{threadId:p.threadId,turn:{id:p.turnId,status:'interrupted'}});return {}
   default:throw Error(method)
  }
 }}
}
let server=await serveStudio({home,projectsDir,transport})
const b=await browser(),p=await b.newPage({viewport:{width:1440,height:900}}),errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
let testingRestart=false
p.on('response',r=>{
 if(testingRestart&&r.status()===403&&['/api/workspace','/api/state'].includes(new URL(r.url()).pathname))return
 if(!r.ok())errors.push([r.status(),r.url()])
})
p.setDefaultTimeout(4500)
const show=async(selector)=>p.locator(selector).first().waitFor({state:'visible'})
async function checkSidecar(page){
 await page.locator('.sc-layout').waitFor({timeout:5000})
 await page.locator('.sc-game canvas:not([hidden]), .sc-game[data-source=waiting] .sc-wait').first().waitFor({timeout:5000})
 assert.equal(await page.locator('body').getAttribute('data-scene'),'sidecar')
}
const send=async(text)=>{await p.locator('#prompt').fill(text);await p.locator('#prompt').press('Enter')}
const note=(method,data)=>api.notice(method,{threadId:'t1',...data})
try{
 await server.ready
 assert.equal((await fetch(server.url+'/api/send',{method:'POST',body:'{}'})).status,403)
 assert.equal((await fetch(server.url+'/api/state',{method:'POST',headers:{origin:server.url,'content-type':'application/json'},body:'{}'})).status,403)
 assert.equal((await fetch(server.url+'/adapters/studio.mjs')).status,404)
 await p.goto(server.url);await checkSidecar(p)
 await p.locator('#account.ready').waitFor({state:'attached'})
 await show('.crew-empty')
 await p.screenshot({path:'.tmp/main-wait.png'})
 await p.locator('.lc-close').click();await show('#account.ready')
 await p.screenshot({path:'.tmp/studio-empty.png'})
 await p.locator('#add').click()
 await p.locator('[name=name]').fill('Test project')
 await p.locator('#sheetBody form .primary').click()
 await p.getByRole('button',{name:'Test project',exact:true}).last().waitFor()
 await send('Build a sample site')
 await show('.assistant')
 const first=new URL(p.url()).hash
 note('item/started',{item:{id:'cmd',type:'commandExecution',command:'npm test'}})
 note('item/completed',{item:{id:'cmd',type:'commandExecution',command:'npm test',status:'completed',exitCode:0}})
 note('thread/tokenUsage/updated',{tokenUsage:{total:{inputTokens:2000,outputTokens:50},last:{totalTokens:2050},modelContextWindow:10000}})
 for(let i=0;i<6;i++){
  const threadId='sub'+i
  api.notice('thread/started',{thread:{id:threadId,parentThreadId:'t1',agentNickname:'Worker '+(i+1),agentRole:['Vehicles','Map','UI','Audio','NPCs','Physics'][i]}})
  api.notice('thread/tokenUsage/updated',{threadId,tokenUsage:{total:{inputTokens:900,outputTokens:100},last:{totalTokens:1000},modelContextWindow:10000}})
 }
 await p.locator('#streamMode').click()
 await p.locator('.crew-bar').getByText('8,050',{exact:true}).waitFor()
 assert.equal(await p.locator('.crew-card').count(),7,'Lead and six workers')
 assert(await p.locator('#room').isVisible())
 await p.screenshot({path:'.tmp/connected-stream.png'})
 await p.setViewportSize({width:789,height:492})
 assert(await p.locator('#prompt').isVisible())
 assert(await p.locator('.lc-stage').isVisible())
 // In a narrow window, Review must return to chat for approval.
 await p.setViewportSize({width:390,height:844})
 await show('#streamMode')
 await p.locator('#streamMode').click()
 note('turn/diff/updated',{diff:'diff --git a/index.html b/index.html\n--- a/index.html\n+++ b/index.html\n@@ -0,0 +1 @@\n+<main>Hi</main>'})
 api.request('r','item/commandExecution/requestApproval',{threadId:'t1',reason:'Check installed tools',command:'node --version'})
 await show('.lc-review')
 assert(!await p.locator('#room').isVisible())
 await p.locator('.lc-review').click()
 const allowOnce=p.getByText('Allow once')
 if(await p.locator('html[data-design=carbon] body.lc-on').count()){
  assert.equal(await allowOnce.evaluate(el=>getComputedStyle(el).color),'rgb(17, 25, 12)')
 }
 await allowOnce.click()
 await p.locator('#decision').waitFor({state:'hidden'})
 assert.deepEqual(approval,{decision:'accept'})
 assert(!await p.locator('.lc-review').isVisible())
 await p.setViewportSize({width:1440,height:900})
 await p.locator('#streamMode').click()
 note('item/fileChange/patchUpdated',{itemId:'sketch',changes:[{kind:{type:'add'},path:'island.html',diff:'<!doctype html>'}]})
 api.request('patch-check','item/fileChange/requestApproval',{threadId:'t1',itemId:'sketch'})
 await p.getByText('The reported patch may be incomplete.').waitFor()
 assert.match(await p.locator('#decision pre').innerText(),/doctype html/)
 if(await p.locator('html[data-design=carbon] body.lc-on').count()){
  assert.equal(await allowOnce.evaluate(el=>getComputedStyle(el).color),'rgb(17, 25, 12)')
 }
 await p.screenshot({path:'.tmp/reported-patch.png'})
 await p.locator('#decision').getByText('Decline').click()
 await p.locator('#decision').waitFor({state:'hidden'})
 assert.deepEqual(approval,{decision:'decline'})
 await p.locator('.lc-close').click()
 await p.locator('#prompt').fill('Follow up');await p.locator('#prompt').press('Tab');await show('#pending')
 note('item/completed',{item:{id:'1',type:'agentMessage',text:'I built **the site**.'}})
 note('turn/completed',{turn:{id:'1',status:'completed'}})
 await p.getByText('Follow up',{exact:true}).waitFor()
 assert.equal(turn,2)
 await p.locator('#stop').click()
 await p.getByText('Stopped.',{exact:true}).first().waitFor()
 await send('Read the change');await show('#stop')
 note('item/completed',{item:{id:'patch',type:'fileChange',status:'completed',changes:[{path:'index.html',kind:{type:'add'},diff:'<main>Hi</main>\n'}]}})
 note('item/completed',{item:{id:'3',type:'agentMessage',text:'Here is the change.\n\n```html\n<main>Hi</main>\n```'}})
 note('turn/completed',{turn:{id:'3',status:'completed'}})
 await show('pre')
 api.notice('item/completed',{threadId:'sub1',item:{type:'fileChange',id:'subdiff',status:'completed',changes:[
  {path:'src/private/map.ts',kind:{type:'update'},diff:'@@ -5 +5 @@\n-const level = 1\n+const level = 7\n'}
 ]}})
 await p.screenshot({path:'.tmp/studio-run.png'})
 await p.locator('.open-diff').click()
 await show('.sb-file')
 assert.match(await p.locator('.sb-file').first().innerText(),/\+<main>Hi<\/main>/)
 await p.reload();await show('.assistant')
 await p.locator('#streamMode').click()
 await checkSidecar(p)
 await p.locator('.crew-card').filter({hasText:'Worker 2'}).click()
 await show('.crew-log .crew-add')
 assert.match(await p.locator('.crew-summary').innerText(),/Map/)
 assert.match(await p.locator('.crew-log').innerText(),/const level = 7/)
 await p.keyboard.press('Escape')
 await p.locator('.crew-card').filter({hasText:'Worker 3'}).click()
 assert.doesNotMatch(await p.locator('.crew-log').innerText(),/const level = 7/)
 await p.goto(server.url+'/styles')
 await checkSidecar(p)
 const [sidecar]=await Promise.all([p.context().waitForEvent('page'),p.locator('button.lc-use').click()])
 await checkSidecar(sidecar)
 await sidecar.locator('.assistant').first().waitFor({timeout:5000})
 assert.equal(new URL(sidecar.url()).hash,first)
 await sidecar.locator('.crew-card').first().waitFor()
 assert.equal(await sidecar.locator('.crew-stat b').first().innerText(),'6')
 await sidecar.close()
 await p.goto(server.url+first);await show('.crew-card')
 await p.setViewportSize({width:390,height:844})
 await show('#prompt')
 await p.locator('#streamMode').click();await show('.lc-stage')
 await p.locator('.lc-close').click()
 await p.locator('#monitor').click();await show('#board');await p.locator('#back').click()
 await p.setViewportSize({width:1440,height:900})
 await p.goto(server.url+first);await show('.assistant')
 const port=Number(new URL(server.url).port),draft='Review before sending'
 await p.locator('#prompt').fill(draft)
 await p.locator('#file').setInputFiles({name:'pending.txt',mimeType:'text/plain',buffer:Buffer.from('unsent')})
 await show('#files .file-tag')
 // WebKit reports a disconnected fetch as "Load failed".
 await p.evaluate(()=>{
  const fetch=window.fetch
  window.fetch=(url,...args)=>url==='/api/state'?Promise.reject(new TypeError('Load failed')):fetch(url,...args)
  window.restoreFetch=()=>{window.fetch=fetch}
 })
 const retry=p.locator('#warning').getByRole('button',{name:'Retry',exact:true})
 await retry.waitFor()
 assert.match(await p.locator('#warning').innerText(),/reach the local Stream Code server/)
 await p.evaluate(()=>window.restoreFetch())
 await retry.click()
 await p.locator('#warning').waitFor({state:'hidden'})
 assert.equal(await p.locator('#prompt').inputValue(),draft)
 await show('#files .file-tag')
 testingRestart=true
 await server.close()
 server=await serveStudio({port,home:join(root,'other'),projectsDir:join(root,'other-projects'),transport});await server.ready
 await p.locator('#warning').getByRole('button',{name:'Reconnect',exact:true}).waitFor()
 await p.keyboard.press('Control+Shift+s')
 assert.equal(await p.locator('#prompt,#warning').count(),0)
 await p.locator('.lc-safe').click()
 await p.locator('#warning button').click()
 await p.getByText(/Workspace or thread changed/).waitFor()
 assert(await p.locator('#send').isDisabled())
 assert.equal(await p.locator('#prompt').inputValue(),draft)
 await server.close()
 server=await serveStudio({port,home,projectsDir,transport});await server.ready
 await p.locator('#warning button').click()
 await p.locator('#warning').waitFor({state:'hidden'})
 testingRestart=false
 assert.equal(new URL(p.url()).hash,first)
 assert.equal(await p.locator('#prompt').inputValue(),draft)
 assert.match(await p.locator('#files').innerText(),/pending.txt/)
 assert.equal(turn,3,'Reconnect must not replay any prompts')
 await p.screenshot({path:'.tmp/reconnected-draft.png'})
 await p.locator('#files .file-tag button').last().click()
 await send('Resume');await show('#stop')
 assert(resumed)
 await p.locator('.lc-close').click()
 assert.equal(await p.locator('.thread-delete').count(),0)
 await p.locator('#stop').click()
 await show('.thread-delete')
 await p.locator('.thread-row').hover()
 await p.locator('.thread-delete').click()
 await p.getByRole('button',{name:'Cancel',exact:true}).click()
 await p.locator('.thread-row').hover()
 await p.locator('.thread-delete').click()
 await p.locator('#sheet .delete-thread').click()
 await p.locator('.thread-row').waitFor({state:'detached'})
 assert.equal(new URL(p.url()).hash,'')
 assert.deepEqual(errors,[])
 console.log('Passed live and replay Main defaults, project creation, streaming, approval, queue, interrupt, diffs, mobile, reconnect, thread resume and origin checks.')
}finally{await b.close();server.close()}
