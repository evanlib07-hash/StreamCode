import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trackSnippet,displaySnippets} from '../adapters/snippets.mjs'

function file(session,id,path,diff,method='item/completed',status='completed'){
 return trackSnippet(session,id,method,{item:{id:'call-'+id,type:'fileChange',status,changes:[{path,diff,kind:{type:'update'}}]}})
}
test('edits track the correct worker, update in place and clear on rejection',()=>{
 const s={}
 const diff='@@ -1 +1 @@\n-local speed = 3\n+local speed = 9\n'
 file(s,'one','D:\\projects\\private\\drive.lua',diff,'item/started')
 file(s,'two','lib/music.lua','-tone(1)\n+tone(3)')
 assert.equal(s.snippets.one.name,'drive.lua')
 assert.equal(s.snippets.one.proposed,true)
 assert.deepEqual(s.snippets.two.lines,['-tone(1)','+tone(3)'])
 trackSnippet(s,'one','item/fileChange/patchUpdated',{itemId:'call-one',changes:[{path:'src/drive.lua',diff:diff.replace('9','12')}]})
 assert.equal(s.snippets.one.lines[1],'+local speed = 12')
 const shown=JSON.stringify(displaySnippets(s.snippets))
 assert.doesNotMatch(shown,/call-one|projects|private/)
 file(s,'one','drive.lua',diff,'item/completed','declined')
 assert.equal(s.snippets.one,undefined)
 assert.equal(s.snippets.two.proposed,false)
})
test('the preview omits common credential files, masks recognizable secrets and bounds long lines',()=>{
 const s={}
 file(s,'one','src/a.js','+const password = "fakeExample123"\n+let x = 2\n-'+('word '.repeat(50)))
 assert.doesNotMatch(JSON.stringify(s),/fakeExample123/)
 assert(s.snippets.one.lines.every(l=>l.length<=141))
 for(const fileName of ['.env','dev/.env.local','credentials.json','key.pem','id_rsa']){
  file(s,'one',fileName,'+private content')
  assert.equal(s.snippets.one,undefined)
 }
})
test('turn-wide previews update and do not duplicate worker edits on the lead',()=>{
 const s={}
 const update=n=>trackSnippet(s,'lead','turn/diff/updated',{diff:'diff --git a/app.js b/app.js\n--- a/app.js\n+++ b/app.js\n@@ -1 +1 @@\n-count=1\n+count='+n})
 update(2);update(3)
 assert.deepEqual(s.snippets.lead.lines,['-count=1','+count=3'])
 file(s,'worker','app.js','-count=1\n+count=3')
 update(3)
 assert.equal(s.snippets.lead,undefined)
 assert.deepEqual(s.snippets.worker.lines,['-count=1','+count=3'])
})
