import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {safeLabel,safeSession} from '../public/studio/stream-safe.js'

test('stream labels mask local paths, emails and the same secret patterns used by snippets',()=>{
 for(const path of ['C:\\Users\\Private Name\\demo','D:/Private/docs','/home/Private/project','~/Private Folder','\\\\network\\Private','file:///Users/Private/src']){
  assert.doesNotMatch(safeLabel('Edit '+path),/Private/i)
 }
 for(const token of ['sk-proj-PrivateToken','secret=PrivateValue','Bearer PrivateHeader','PrivateUser@example.com']){
  assert.doesNotMatch(safeLabel('Edit '+token),/Private/i)
 }
 assert.equal(safeLabel('Edit src/coin.js'),'Edit [local path]')
 assert.equal(safeLabel('Editing coins'),'Editing coins')
 for(const prefix of ['+','-','=',':','…','(','[','—','...']){
  assert.doesNotMatch(safeLabel(prefix+'/Users/Private Name/folder'),/Private/i)
 }
})

test('stream projection protects prompt, names and code while retaining routing and harmless snippets',()=>{
 const selector='[data-file="/home/private/ship.js"]'
 const s={id:'t',messages:[{text:'private prompt'}],request:{reason:'private request'},
  events:[{kind:'focus',selector,note:'Editing Private+Name'},{kind:'file',path:'~/Private/ship.js'},
   {kind:'ship',note:'Private+Name complete',errors:[{message:'private error'}]}],
  preview:{url:'http://127.0.0.1:5112/',folder:'Private+Name'},
  snippets:{lead:{name:'ship.js',lines:['+let speed = 3','+password=PrivatePassword','-/Users/Private','+sk-proj-PrivateSecret']}}}
 const safe=safeSession(s,[{name:'Private+Name'}])
 assert.equal(safe.id,s.id)
 assert.equal(safe.preview.url,s.preview.url)
 assert.equal(safe.events[0].selector,selector)
 assert.doesNotMatch(safe.events[0].displaySelector,/private/i)
 delete safe.events[0].selector
 assert.doesNotMatch(JSON.stringify(safe),/private/i)
 assert.deepEqual(safe.snippets.lead.lines,['+let speed = 3'])
 assert.equal(s.snippets.lead.lines.length,4)
 assert.equal(s.events[0].note,'Editing Private+Name')
})
