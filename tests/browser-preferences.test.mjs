import test from 'node:test'
import assert from 'node:assert/strict'
import {preferences} from '../public/studio/preferences.js'

function profile(initial){
 const values=new Map(Object.entries(initial))
 const source=()=>({
  getItem:name=>values.get(name)??null,
  setItem:(name,value)=>values.set(name,String(value))
 })
 return {values,source}
}

test('Studio copies old settings on demand without changing the original profile',()=>{
 const legacy={
  'larp-stream-safe':'true','larp-full-talk':'false','larp-visualization-v1':'Arcade',
  'larp-hide-private':'false',project:'orbit',design:'carbon',labStyle:'paper',
  'live:model':'live-choice','lab:model':'demo-choice',recentThread:'thread-1',
  mainSplit:'0.4',replaySplit:'0.6',sidecarHeight:'0.55',sidecarDemoHeight:'0.8'
 }
 const {values,source}=profile(legacy)
 const storage=preferences(source)
 assert.equal(values.size,Object.keys(legacy).length)
 for(const [old,value] of Object.entries(legacy)){
  const name=old.replace(/^larp-/,'')
  assert.equal(storage.getItem(name),value)
  assert.equal(values.get('streamcode-'+name),value)
  storage.setItem(name,'changed')
  assert.equal(values.get(old),value)
  assert.equal(preferences(source).getItem(name),'changed')
 }
})

test('an explicit false or cleared thread wins over a legacy setting on reload',()=>{
 const {values,source}=profile({
  'larp-stream-safe':'true','streamcode-stream-safe':'false',recentThread:'deleted'
 })
 assert.equal(preferences(source).getItem('stream-safe'),'false')
 preferences(source).setItem('recentThread','')
 assert.equal(preferences(source).getItem('recentThread'),'')
 assert.equal(values.get('recentThread'),'deleted')
 assert.equal(preferences(source).getItem('hide-private'),null)
 assert(!values.has('streamcode-hide-private'))
})

test('offline or full storage never blocks startup or hides a readable old setting',()=>{
 const blocked=preferences(()=>{throw new Error('storage disabled')})
 assert.equal(blocked.getItem('hide-private'),null)
 blocked.setItem('stream-safe','true')
 const full=preferences(()=>({
  getItem:name=>name==='larp-stream-safe'?'true':null,
  setItem(){throw new Error('quota exceeded')}
 }))
 assert.equal(full.getItem('stream-safe'),'true')
})
