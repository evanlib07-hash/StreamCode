import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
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
  assert.throws(()=>previewErrors('https://example.com/'),/Only local/)
  session.server.closeAllConnections?.();session.server.close()
})

test('preview screenshot is optional when no browser is installed',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-preview-'));t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const session=await previewStart(dir,0)
  try{const shot=previewScreenshot(session.url,{waitMs:0});assert.match(shot.file,/\.png$/)}catch(error){assert.match(error.message,/No Chrome|Screenshot failed/)}finally{session.server.closeAllConnections?.();session.server.close()}
})
