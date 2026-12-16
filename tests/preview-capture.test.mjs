import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {browserPath,previewShip,previewStart} from '../adapters/preview.mjs'

test('ships only local HTTP previews',async()=>{
  for(const url of ['file:///index.html','https://example.com','http://127.0.0.1@example.com/']){
    await assert.rejects(previewShip(url),/Only local/)
  }
})

test('ship captures a matching PNG, WebM and demo errors from one page load',{skip:!browserPath()&&'no Chrome or Edge'},async t=>{
  const project=mkdtempSync(join(tmpdir(),'streamcode-game-')),home=mkdtempSync(join(tmpdir(),'streamcode-ships-'))
  const saved=process.env.LOCALAPPDATA
  process.env.LOCALAPPDATA=home
  let server
  t.after(()=>{
    server?.close()
    if(saved===undefined)delete process.env.LOCALAPPDATA
    else process.env.LOCALAPPDATA=saved
    for(const p of [project,home])rmSync(p,{recursive:true,force:true,maxRetries:3})
  })
  writeFileSync(join(project,'index.html'),`<!doctype html>
  <style>@keyframes orbit {to{transform:translateX(80vw)}} h1 {animation:orbit 1s linear infinite alternate}</style>
  <h1>O</h1><img src="missing.png">
  <script>
    if(location.search==='?demo=1')setTimeout(()=>{throw Error("demo error")},1200)
    console.error("before capture")
  </script>`)
  server=await previewStart(project,0)
  let loads=0
  server.server.on('request',req=>{if(req.url==='/?demo=1')loads++})
  const result=await previewShip(server.url)
  assert.equal(loads,1)
  assert.equal(result.url,server.url)
  assert.match(result.file,/[\\/]previews[\\/]\d+-[0-9a-f]{6}\.png$/)
  assert.equal(result.clip,result.file.replace(/\.png$/,'.webm'))
  assert.equal(readdirSync(dirname(result.file)).length,2)
  const image=readFileSync(result.file),video=readFileSync(result.clip)
  assert.equal(image.toString('base64'),result.data)
  assert.equal(image.readUInt32BE(0),0x89504e47)
  assert.equal(image.readUInt32BE(16),1280)
  assert.equal(image.readUInt32BE(20),720)
  assert.equal(video.readUInt32BE(0),0x1a45dfa3)
  assert.ok(video.includes('V_VP8')&&video.length>1000)
  assert.ok(result.errors.some(e=>e.message==='before capture'))
  assert.ok(result.errors.some(e=>e.source.endsWith('/missing.png')&&e.message.includes('404')))
  assert.ok(result.errors.some(e=>e.message.includes('demo error')&&e.line>0))
})
