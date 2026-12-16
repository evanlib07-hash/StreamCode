import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdtempSync,existsSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {serveStudio} from '../studio.mjs'
import {shotsDir} from '../adapters/preview.mjs'
import {codexIsolation} from '../adapters/studio-rpc.mjs'

for(const key of ['STREAMCODE_TEST_DIR','LARP_TEST_DIR'])test(key+' isolates Studio, games and MCP media',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'Studio test '))
 const original=process.env
 process.env={...original}
 delete process.env.STREAMCODE_TEST_DIR
 process.env[key]=folder
 t.after(()=>{
  process.env=original
  rmSync(folder,{recursive:true,force:true,maxRetries:3})
 })
 const transport=()=>({async start(){},async call(){return {data:[]}},close(){}})
 const studio=await serveStudio({transport})
 try{
  await studio.ready
  assert.equal(shotsDir(),join(folder,'previews'))
  assert.ok(codexIsolation().args.includes('mcp_servers.larp_preview.env.'+key+'='+JSON.stringify(folder)))
  const {app,version,instance}=await (await fetch(studio.url+'/health')).json()
  assert.equal(app,'stream-code')
  assert.equal(version,2)
  assert.match(instance,/^[a-f0-9]{64}$/)
  for(const file of ['preferences.js','stream-code.svg'])assert.equal((await fetch(studio.url+'/studio/'+file)).status,200)
  assert.ok(existsSync(join(folder,'Projects','Playground')))
 }finally{await studio.close()}
 assert.ok(existsSync(join(folder,'Studio','chats.json')))
})
