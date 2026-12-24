// The Update bar: offer, progress, a refused restart, and drafts kept across it.
import assert from 'node:assert/strict'
import {createHash,generateKeyPairSync,sign} from 'node:crypto'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {browser} from './browser.mjs'
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/update-check-'))
process.env.STREAMCODE_PORTABLE='1'
const {serveStudio}=await import('../studio.mjs')
const keys=generateKeyPairSync('ed25519'),installer=Buffer.alloc(400000,7)
const signed=JSON.stringify({windows:{version:'99.0.0',sha256:createHash('sha256').update(installer).digest('hex'),size:installer.length}})
const list={windows:'99.0.0',signed,signature:sign(null,Buffer.from(signed),keys.privateKey).toString('base64')}
let running=true,release,quits=0
const updates={platform:'win32',arch:'x64',root,busy:()=>running,quit:()=>quits++,launch:async()=>{},
 publicKey:keys.publicKey.export({type:'spki',format:'der'}).toString('base64'),
 fetchRelease:async url=>url.pathname.endsWith('.json')?Response.json(list):new Response(new ReadableStream({async start(c){
  c.enqueue(installer.subarray(0,200000));await new Promise(done=>release=done);c.enqueue(installer.subarray(200000));c.close()
 }}))}
const transport=()=>({async start(){},close(){},async call(method){
 return method==='account/read'?{account:{type:'chatgpt',planType:'plus'}}:method==='model/list'?{data:[{model:'m',displayName:'Codex',isDefault:true}]}:{}}})
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'projects'),transport,claudeChat:null,updates})
const b=await browser(),p=await b.newPage({viewport:{width:1440,height:900}}),errors=[]
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9000)
try{
 await p.goto(server.url)
 const bar=p.locator('#update')
 await bar.getByText('Stream Code 99.0.0 is ready.').waitFor()
 await p.locator('#prompt').fill('A half-written idea')
 if(process.argv[2])await p.screenshot({path:process.argv[2]})
 await bar.getByRole('button',{name:'Update'}).click()
 await bar.getByText('Finish or stop the running task').waitFor()
 running=false
 await bar.getByRole('button',{name:'Try again'}).click()
 await bar.getByText('50%').waitFor()
 await p.locator('#prompt').fill('A finished idea')
 await p.waitForTimeout(900)
 release()
 await bar.getByText('Restarting Stream Code').waitFor()
 await p.waitForTimeout(900)
 assert.equal(quits,1)
 await p.goto(server.url+'/?stream=1');await p.locator('#account.ready').waitFor({state:'attached'})
 assert.equal(await p.locator('#prompt').inputValue(),'A finished idea')
 await p.reload();await p.locator('#account.ready').waitFor({state:'attached'})
 assert.equal(await p.locator('#prompt').inputValue(),'')
 assert.deepEqual(errors,[])
 console.log('Update bar, refusal, progress and drafts passed.')
}finally{await b.close();await server.close()}
