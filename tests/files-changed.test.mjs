import test from 'node:test'
import assert from 'node:assert/strict'
import {filesChanged} from '../public/studio/ui.js'

const patch=(path,changes)=>['diff --git a/'+path+' b/'+path,'--- a/'+path,'+++ b/'+path,'@@ -1 +1 @@',changes,''].join('\n')

test('repeated edits to one file produce one summary row with all line changes',()=>{
 const path='PeachPeak/index.html'
 const diff=patch(path,'+start')+patch(path,'-start\n+game\n+coins')+patch(path,'-coins\n+stars')
 assert.deepEqual(filesChanged(diff),[{path,add:4,del:2}])
})

test('interleaved patches keep distinct full paths and preserve first-seen order',()=>{
 const a='level b/index.html',b='index.html'
 const diff=patch(a,'+platform')+patch(b,'-coin')+patch(a,'+sky')
 assert.deepEqual(filesChanged(diff.replaceAll('\n','\r\n')),[{path:a,add:2,del:0},{path:b,add:0,del:1}])
 assert.deepEqual(filesChanged(''),[])
})

test('deletion headers use the original path and metadata-only renames use the destination',()=>{
 const diff=patch('old.html','-x').replace('+++ b/old.html','+++ /dev/null')+'diff --git a/map.js b/scene.js\n'
 assert.deepEqual(filesChanged(diff),[{path:'old.html',add:0,del:1},{path:'scene.js',add:0,del:0}])
})
