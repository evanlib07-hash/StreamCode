import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {existsSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {previewStart,previewErrors,previewScreenshot} from '../adapters/preview.mjs'

test('preview serves static files and refuses traversal',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-preview-'));t.after(()=>rmSync(dir,{recursive:true,force:true}))
  writeFileSync(join(dir,'index.html'),'<h1>hello</h1>');writeFileSync(join(dir,'app.js'),'console.log(1)')
  const session=await previewStart(dir,0)
  assert.equal((await fetch(session.url)).status,200)
  assert.equal((await fetch(session.url+'app.js')).headers.get('content-type'),'text/javascript')
  assert.equal((await fetch(session.url+'%2e%2e%2fpackage.json')).status,403)
  assert.strictEqual(await previewStart(dir,0),session)
  await assert.rejects(previewErrors('https://example.com/'),/Only local/)
  session.server.closeAllConnections?.();session.server.close()
})

const browser=['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'].find(p=>existsSync(p))||process.env.LARP_PREVIEW_BROWSER

test('preview screenshots and reads errors through a real browser',{skip:!browser&&'no Chrome or Edge found'},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-preview-'));t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const data=mkdtempSync(join(tmpdir(),'larp-data-'));t.after(()=>rmSync(data,{recursive:true,force:true}))
  const saved=process.env.LOCALAPPDATA;process.env.LOCALAPPDATA=data;t.after(()=>{if(saved===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=saved})
  writeFileSync(join(dir,'index.html'),'<body style="background:#0f0"><script>console.log("hello");setTimeout(()=>{null.x},5)</script>')
  const session=await previewStart(dir,0)
  t.after(()=>{session.server.closeAllConnections?.();session.server.close()})
  // The page is served by this same process, so these calls must not block it.
  const shot=await previewScreenshot(session.url,{width:320,height:200,waitMs:300})
  assert.match(shot.file,/[\\/]previews[\\/]\d+-[0-9a-f]{6}\.png$/)
  assert.ok(existsSync(shot.file)&&shot.data.length>100)
  const {errors,console:log}=await previewErrors(session.url,{waitMs:300})
  assert.ok(errors.some(e=>/^Uncaught TypeError/.test(e.message)))
  assert.ok(log.some(e=>e.message==='hello'))
})
