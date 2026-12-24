// Plan usage in the model picker and Accounts follows the selected provider.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {browser} from './browser.mjs'
import {serveStudio} from '../studio.mjs'
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/usage-check-'))
const window=(usedPercent,windowDurationMins)=>({usedPercent,windowDurationMins})
const answers={'account/read':{account:{type:'chatgpt',planType:'plus'}},'model/list':{data:[{model:'g',displayName:'GPT',isDefault:true}]},
 'account/rateLimits/read':{rateLimits:{primary:window(12,300),secondary:window(78,10080)}}}
let used=40
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'projects'),
 transport:()=>({async start(){},close(){},async call(method){return answers[method]||{}}}),
 claudeChat:async()=>{},claudeStatus:async()=>'ready',loadClaudeModels:async()=>[{id:'default',name:'Opus',efforts:[]}],
 claudeUsage:async()=>({primary:window(used,300),secondary:window(94,10080),scoped:[{name:'Fable weekly',...window(5,10080)}]})})
const b=await browser(),p=await b.newPage({viewport:{width:1440,height:900}}),errors=[]
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000)
const rows=(area,count)=>p.waitForFunction(([area,count])=>{
 const all=[...document.querySelectorAll(area+' .usage-row')];return all.length===count&&all.map(row=>row.querySelector('b').textContent+' '+row.querySelector('span').textContent+' '+row.dataset.level)
},[area,count]).then(value=>value.jsonValue())
try{
 await p.goto(server.url+'/?stream=1');await p.locator('#account.ready').waitFor({state:'attached'})
 await p.click('#modelPick')
 assert.deepEqual(await rows('.mp-usage',2),['5h 12% used ok','Weekly 78% used warm'])
 await p.getByRole('button',{name:'Claude Code'}).click()
 assert.deepEqual(await rows('.mp-usage',3),['5h 40% used ok','Weekly 94% used high','Fable weekly 5% used ok'])
 await p.getByRole('button',{name:'Codex',exact:true}).click()
 assert.equal((await rows('.mp-usage',2))[0],'5h 12% used ok')
 await p.keyboard.press('Escape');await p.locator('#account').evaluate(button=>button.click())
 assert.equal((await rows('.accounts',5)).length,5)
 assert.deepEqual(errors,[])
 console.log('Plan usage passed for both providers.')
}finally{await b.close();await server.close()}
