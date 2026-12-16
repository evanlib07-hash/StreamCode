import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {openClaudeCode} from '../adapters/claude-code.mjs'
import {serveStudio} from '../studio.mjs'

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
