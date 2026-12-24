import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {openClaudeCode,watchClaudeDownload} from '../adapters/claude-code.mjs'
import {serveStudio} from '../studio.mjs'
import {createStudio} from '../adapters/studio.mjs'
import {setImmediate as flush} from 'node:timers/promises'

function workspace(t){
 const root=mkdtempSync(join(tmpdir(),'stream-code-claude-test-'))
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 return root
}

test('Claude opens interactively in the selected directory with literal shell characters',{skip:process.platform==='win32'},async t=>{
 const root=workspace(t),bin=join(root,"tool's bin"),project=join(root,"game's $(exit 99)")
 mkdirSync(bin);mkdirSync(project)
 writeFileSync(join(bin,'claude'),'#!/bin/sh\npwd -P\nprintf "args: %s\\n" "$#"\n',{mode:0o700})
 await openClaudeCode(project,{userHome:root,env:{PATH:bin},open(script){
  const result=spawnSync('/bin/sh',[script],{encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  assert.equal(result.stdout,realpathSync(project)+'\nargs: 0\n')
  assert.equal(existsSync(dirname(script)),false)
 }})
 await assert.rejects(openClaudeCode(project,{userHome:root,env:{PATH:''}}),/Install the Claude Code CLI/)
})

test('Claude launcher accepts only a registered project on the protected Studio endpoint',async t=>{
 const root=workspace(t),launches=[]
 const server=await serveStudio({home:join(root,'Studio'),projectsDir:join(root,'Projects'),
  launchClaude:path=>launches.push(path),transport:()=>({start(){},close(){},async call(){return {}}})})
 t.after(()=>server.close())
 const base=new URL(server.url)
 const html=await (await fetch(base)).text()
 const nonce=html.match(/name="studio" content="([^"]+)"/)[1]
 const send=(method,body={},token=nonce)=>fetch(new URL('api/'+method,base),{
  method:'POST',headers:{origin:base.origin,'content-type':'application/json','x-studio':token},body:JSON.stringify(body)
 })
 const state=await (await send('state')).json()
 assert.equal(state.claudeCode,true)
 const [project]=state.projects
 assert.equal((await send('claude-code',{project:project.id},'wrong')).status,403)
 assert.equal((await send('claude-code',{path:project.path})).status,400)
 assert.deepEqual(launches,[])
 assert.equal((await send('claude-code',{project:project.id,path:root})).status,200)
 assert.deepEqual(launches,[project.path])
})

test('Codex and Claude share a transcript, pass context when switching, and use the same approval UI',async t=>{
 const root=workspace(t),codexInputs=[]
 const tiers=[]
 const sonnet={id:'sonnet-test',name:'Sonnet Test',efforts:['low','high'],fast:true}
 let claudeInput,claudeAllowed,threadSettings,catalogReads=0
 const studio=createStudio({home:join(root,'Studio'),projectsDir:join(root,'Projects'),
  async loadClaudeModels(){catalogReads++;return [sonnet]},
  async claudeChat({history,input,model,effort,fast,approve,onText,controller}){
   claudeInput={history,input,model,effort,fast}
   claudeAllowed=await approve('Bash',{command:'pwd'},controller.signal)
   onText('Claude reply')
  },
  transport:({onNotification})=>({start(){},close(){},reply(){},async call(method,args){
   if(method==='account/read')return {account:{type:'chatgpt'}}
   if(method==='account/rateLimits/read')return {}
   if(method==='model/list')return {data:[{model:'test-model',isDefault:true,serviceTiers:[{id:'priority'}]}]}
   if(method==='thread/start'){
    threadSettings={thread:{id:'codex-thread'},modelProvider:'openai',sandbox:{type:'workspaceWrite'},approvalPolicy:'on-request',approvalsReviewer:'user'}
    return threadSettings
   }
   if(method==='turn/start'){
    codexInputs.push(args.input)
    tiers.push(args.serviceTierForTurn)
    const turn={id:'turn-'+codexInputs.length,status:'completed'}
    setImmediate(()=>{
     onNotification('item/completed',{threadId:args.threadId,turnId:turn.id,item:{type:'agentMessage',id:'reply-'+turn.id,text:'Codex reply'}})
     onNotification('turn/completed',{threadId:args.threadId,turn})
    })
    return {turn}
   }
   throw Error('Unexpected method '+method)
  }})})
 t.after(()=>studio.close())
 await studio.connect()
 const catalog=await studio.action('claude-models')
 assert.deepEqual(catalog.models,[sonnet])
 await studio.action('claude-models')
 assert.equal(catalogReads,1)
 const [{id:project}]=(await studio.action('state')).projects
 const {id}=await studio.action('send',{project,text:'Codex first',fast:true,mode:'edit'})
 await flush()
 await assert.rejects(studio.action('send',{id,provider:'claude',model:'unlisted',text:'Claude second',mode:'edit'}),/available Claude model/)
 await studio.action('send',{id,provider:'claude',model:'sonnet-test',text:'Claude second',effort:'high',fast:true,mode:'edit'})
 const pending=(await studio.action('state',{id})).session
 assert.equal(pending.provider,'claude')
 assert.equal(pending.claudeModel,'sonnet-test')
 assert.equal(pending.request.command,'pwd')
 assert.match(claudeInput.history,/Codex first/)
 assert.match(claudeInput.history,/Codex reply/)
 assert.equal(claudeInput.input[0].text,'Claude second')
 assert.equal(claudeInput.model,'sonnet-test')
 assert.equal(claudeInput.effort,'high')
 assert.equal(claudeInput.fast,true)
 await studio.action('queue',{id,provider:'codex',text:'Codex third',fast:false,mode:'edit'})
 assert.equal((await studio.action('state',{id})).session.queue[0].fast,false)
 await studio.action('answer',{id,key:pending.request.key,allow:true})
 await flush()
 await flush()
 assert.equal(claudeAllowed,true)
 assert.deepEqual(tiers,['priority','default'])
 assert.match(codexInputs[1][0].text,/Claude reply/)
 assert.equal(codexInputs[1].at(-1).text,'Codex third')
 assert.deepEqual((await studio.action('state',{id})).session.messages.map(m=>m.text),
  ['Codex first','Codex reply','Claude second','Claude reply','Codex third','Codex reply'])
})

test('A missing Codex is offered for setup while Claude keeps working',async t=>{
 const root=workspace(t)
 let installed=false,fail=true,claude='missing',claudeFails=true
 const studio=createStudio({home:join(root,'Studio'),projectsDir:join(root,'Projects'),
  claudeStatus:async()=>claude,async claudeChat({onText}){onText('Done')},
  async installClaude(){if(claudeFails)throw Error('No network');claude='signedOut'},
  async installCodex(){if(fail)throw Error('Offline');installed=true},
  transport:({onDisconnect})=>({close(){},async start(){
   if(installed)return
   const error=Object.assign(Error('Codex is not installed'),{code:'CODEX_MISSING'})
   onDisconnect(error);throw error
  },async call(method){return method==='account/read'?{account:null}:{}}})})
 t.after(()=>studio.close())
 const until=async check=>{for(let n=0;n<200;n++){const s=await studio.action('state');if(check(s))return s;await new Promise(ok=>setTimeout(ok,10))}assert.fail('No matching state')}
 await studio.connect()
 const {projects:[project]}=await until(s=>s.account.state==='missing'&&s.claude==='missing')
 await studio.action('install-claude')
 assert.equal((await until(s=>s.claude==='missing'&&s.claudeError)).claudeError,'No network')
 claudeFails=false
 await studio.action('install-claude')
 await until(s=>s.claude==='signedOut'&&!s.claudeError)
 await assert.rejects(studio.action('install-claude'),/already set up/)
 claude='ready'
 await studio.action('claude-status')
 assert.equal((await studio.action('state')).claude,'ready')
 await studio.action('install-codex')
 assert.equal((await until(s=>s.account.state==='missing')).account.error,'Offline')
 const {id}=await studio.action('send',{project:project.id,provider:'claude',text:'Go',mode:'read'})
 assert.equal((await until(s=>s.chats.find(c=>c.id===id)?.status==='idle')).account.state,'missing')
 fail=false
 await studio.action('install-codex')
 await until(s=>s.account.state==='signedOut')
 await assert.rejects(studio.action('install-codex'),/already set up/)
})

test('Claude setup reports download progress from the installer file and its published size',async t=>{
 const folder=workspace(t),seen=[],asked=[]
 writeFileSync(join(folder,'notes.txt'),'unrelated')
 const stop=watchClaudeDownload(p=>seen.push(p),{folder,every:5,fetchSize:async(...args)=>{asked.push(args);return 1000}})
 t.after(stop)
 const until=async check=>{for(let n=0;n<200;n++){if(check(seen.at(-1)))return;await new Promise(ok=>setTimeout(ok,5))}assert.fail(JSON.stringify(seen.at(-1)))}
 assert.deepEqual(seen,[{phase:'starting'}])
 const file=join(folder,'claude-2.1.357-win32-x64.exe')
 writeFileSync(file,Buffer.alloc(250))
 await until(p=>p.received===250&&p.total===1000)
 assert.deepEqual(asked,[['2.1.357','win32-x64',false]])
 writeFileSync(file,Buffer.alloc(1000))
 await until(p=>p.phase==='installing')
 rmSync(file)
 await new Promise(ok=>setTimeout(ok,30))
 assert.equal(seen.at(-1).phase,'installing')
 // A compressed download is unpacked next to itself before installing.
 const more=[],unpack=watchClaudeDownload(p=>more.push(p),{folder,every:5,fetchSize:async()=>1000})
 t.after(unpack)
 const packed=join(folder,'claude-2.1.357-darwin-arm64')
 writeFileSync(packed+'.zst',Buffer.alloc(400))
 for(let n=0;n<200&&more.at(-1).total!==1000;n++)await new Promise(ok=>setTimeout(ok,5))
 rmSync(packed+'.zst');writeFileSync(packed,Buffer.alloc(100))
 for(let n=0;n<200&&more.at(-1).phase!=='installing';n++)await new Promise(ok=>setTimeout(ok,5))
 assert.deepEqual(more.map(p=>p.phase).filter((phase,i,all)=>phase!==all[i-1]),['starting','downloading','installing'])
})
