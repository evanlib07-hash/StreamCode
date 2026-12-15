import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdtempSync,existsSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {serveStudio} from '../studio.mjs'
import {shotsDir} from '../adapters/preview.mjs'
import {codexIsolation} from '../adapters/studio-rpc.mjs'

test('isolated Studio, games and MCP media share a disposable data folder',async t=>{
 const folder=mkdtempSync(join(tmpdir(),'Studio test '))
 const original=process.env.LARP_TEST_DIR
 process.env.LARP_TEST_DIR=folder
 t.after(()=>{
  if(original===undefined)delete process.env.LARP_TEST_DIR
  else process.env.LARP_TEST_DIR=original
  rmSync(folder,{recursive:true,force:true,maxRetries:3})
 })
 const transport=()=>({async start(){},async call(){return {data:[]}},close(){}})
 const studio=await serveStudio({transport})
 try{
  await studio.ready
  assert.equal(shotsDir(),join(folder,'previews'))
  assert.ok(codexIsolation().args.includes('mcp_servers.larp_preview.env.LARP_TEST_DIR='+JSON.stringify(folder)))
  assert.ok(existsSync(join(folder,'Projects','Playground')))
 }finally{await studio.close()}
 assert.ok(existsSync(join(folder,'Studio','chats.json')))
})
