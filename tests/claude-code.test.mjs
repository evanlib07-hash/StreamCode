import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {openClaudeCode} from '../adapters/claude-code.mjs'
import {createClaudeTerminals} from '../adapters/claude-terminal.mjs'
import {serveStudio} from '../studio.mjs'
import {EventEmitter} from 'node:events'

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

test('in-app Claude terminal forwards input, resizes and cleans up on disconnect',t=>{
 const project=workspace(t),writes=[],events=[]
 let output,killed=false
 const terminals=createClaudeTerminals((binary,args,options)=>{
  assert.equal(binary,'/official/claude')
  assert.deepEqual(args,[])
  assert.equal(options.cwd,project)
  assert.equal(options.cols,90)
  return {
   write(input){events.push(input)},
   resize(cols,rows){events.push([cols,rows])},
   onData(listener){output=listener},
   onExit(){},
   kill(){killed=true}
  }
 },()=>'/official/claude')
 t.after(()=>terminals.close())
 const {id}=terminals.start(project,{cols:90,rows:25})
 output('ready')
 const stream=Object.assign(new EventEmitter(),{
  writeHead(status){assert.equal(status,200)},
  flushHeaders(){},
  write(line){writes.push(JSON.parse(line))},
  end(){},
  writableLength:0
 })
 terminals.attach(id,stream)
 terminals.action({id,input:'\u0003'})
 terminals.action({id,cols:111,rows:32})
 output('next')
 assert.deepEqual(writes,[{text:'ready'},{text:'next'}])
 assert.deepEqual(events,['\u0003',[111,32]])
 stream.emit('close')
 assert.equal(killed,true)
 assert.throws(()=>terminals.action({id,input:'anything'}),/ended/)
})
