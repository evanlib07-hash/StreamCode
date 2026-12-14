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
p.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])})
p.setDefaultTimeout(4500)
const show=async(selector)=>p.locator(selector).first().waitFor({state:'visible'})
async function checkSidecar(page){
 await page.locator('.lc-side[aria-pressed=true]').waitFor({timeout:5000})
 await page.locator('.sc-game canvas:not([hidden]), .sc-game[data-source=waiting] .sc-wait').first().waitFor({timeout:5000})
 assert.equal(await page.locator('body').getAttribute('data-scene'),'sidecar')
}
async function selectStack(){
 await p.locator('.lc-split').click()
 await show('.lc-split[aria-pressed=true]')
 assert.equal(await p.locator('body').getAttribute('data-scene'),'stack')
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
 assert(await p.locator('.lc-obs').isDisabled())
 await selectStack();await show('.lc-wait')
 await p.waitForTimeout(230)
 await p.screenshot({path:'.tmp/stack-wait.png'})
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
 await p.locator('.lc-total').getByText('8,050',{exact:true}).waitFor()
 assert.equal(await p.locator('.lc-total strong').innerText(),'8,050')
 await show('.viz-stack [data-unit]')
 await p.locator('.lc-focus').click()
 assert(!await p.locator('#room').isVisible())
 await p.locator('.lc-obs').click()
 assert.match(await p.locator('#sheetBody a').getAttribute('href'),/display\?view=stack&focus=1#/)
 await p.keyboard.press('Escape')
 await p.locator('.lc-split').click()
 await p.waitForTimeout(230)
 await p.screenshot({path:'.tmp/connected-stream.png'})
 await p.setViewportSize({width:789,height:492})
 assert(await p.locator('#prompt').isVisible())
 assert(await p.locator('.lc-stage').isVisible())
 await p.setViewportSize({width:1440,height:900})
 await p.locator('.lc-focus').click()
 note('turn/diff/updated',{diff:'diff --git a/index.html b/index.html\n--- a/index.html\n+++ b/index.html\n@@ -0,0 +1 @@\n+<main>Hi</main>'})
 api.request('r','item/commandExecution/requestApproval',{threadId:'t1',reason:'Check installed tools',command:'node --version'})
 await show('.lc-review')
 assert(!await p.locator('#room').isVisible())
 await p.locator('.lc-review').click()
 await p.getByText('Allow once').click()
 await p.locator('#decision').waitFor({state:'hidden'})
 assert.deepEqual(approval,{decision:'accept'})
 assert(!await p.locator('.lc-review').isVisible())
 await p.locator('.lc-close').click()
 await send('Follow up');await show('#pending')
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
 await show('.lc-split[aria-pressed=true]')
 await show('.st-source')
 const map=p.locator('.st-pane').filter({hasText:'Map'}).first()
 assert.match(await map.innerText(),/const level = 7/)
 assert.equal(await p.locator('.st-pane').filter({hasText:'const level = 7'}).count(),1)
 await p.locator('.lc-obs').click()
 const link=p.locator('#sheetBody a')
 assert.doesNotMatch(await link.getAttribute('href'),/code=1/)
 await p.getByLabel('Show code diffs in terminals').check()
 assert.match(await link.getAttribute('href'),/code=1/)
 await p.keyboard.press('Escape')
 await p.goto(server.url+'/display'+first);await show('.assistant')
 await show('.lc-stage [data-unit]')
 assert.equal(await p.locator('.lc-count strong').innerText(),'6')
 const focusReply=p.waitForResponse(r=>r.url().endsWith('/api/display')&&r.request().postDataJSON().agentsOnly===true)
 await p.goto(server.url+'/display?focus=1&view=stack'+first);await show('.viz-stack [data-unit]')
 assert(!await p.locator('#room').isVisible())
 const statsResponse=(await (await focusReply).json()).session
 assert.deepEqual(statsResponse.messages,[])
 assert(!('snippets' in statsResponse))
 assert.doesNotMatch(JSON.stringify(statsResponse),/const level = 7/)
 await p.goto(server.url+'/display?focus=1&code=1'+first)
 await show('.st-source')
 assert.match(await p.locator('.viz-stack').innerText(),/const level = 7/)
 assert.doesNotMatch(await p.locator('.viz-stack').innerText(),/src\/private/)
 assert(!await p.locator('#composer').isVisible())
 assert(!await p.locator('[data-page="changes"]').isVisible())
 await p.goto(server.url+first);await show('.viz-stack [data-unit]')
 await p.goto(server.url+'/styles')
 // The replay starts in Sidecar even when the operator prefers Stack.
 await checkSidecar(p)
 const [sidecar]=await Promise.all([p.context().waitForEvent('page'),p.locator('button.lc-use').click()])
 await checkSidecar(sidecar)
 await sidecar.locator('.assistant').first().waitFor({timeout:5000})
 assert.equal(new URL(sidecar.url()).hash,first)
 await sidecar.close()
 await selectStack()
 await show('.viz-stack [data-unit]')
 const [launched]=await Promise.all([p.context().waitForEvent('page'),p.locator('button.lc-use').click()])
 await launched.locator('.viz-stack [data-unit]').first().waitFor({timeout:5000})
 assert.equal(await launched.locator('.lc-count strong').innerText(),'6')
 await launched.close()
 await p.goto(server.url+first);await show('.viz-stack [data-unit]')
 await p.setViewportSize({width:390,height:844})
 await show('#prompt')
 await p.locator('#streamMode').click();await show('.lc-stage')
 await p.locator('.lc-close').click()
 await p.locator('#monitor').click();await show('#board');await p.locator('#back').click()
 await p.setViewportSize({width:1440,height:900})
 await p.goto('about:blank')
 server.close()
 server=await serveStudio({home,projectsDir,transport});await server.ready
 await p.goto(server.url+first);await show('.assistant')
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
 console.log('Passed live and replay Sidecar defaults, Stack persistence, project creation, streaming, approval, queue, interrupt, diffs, mobile, OBS, reconnect, thread resume and origin checks.')
}finally{await b.close();server.close()}
