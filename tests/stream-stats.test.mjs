import test from 'node:test'
import assert from 'node:assert/strict'
import {streamStats} from '../shared/stream-stats.js'
import {studioEvents} from '../adapters/studio-events.mjs'

const spawn=(id,parent,t=0)=>({kind:'spawn',id,parent,t,name:id})
const lead=spawn('lead',null)

test('agent history retains completed workers, nesting, and independent usage across turns',()=>{
 const events=[]
 const {accept,resetTurn}=studioEvents({emit:event=>events.push(event),rootId:'owner',clock:()=>events.length})
 const start=(id,parentThreadId,agentNickname)=>accept('thread/started',{thread:{id,parentThreadId,agentNickname}})
 const usage=(threadId,inputTokens,outputTokens)=>accept('thread/tokenUsage/updated',{threadId,tokenUsage:{
  total:{inputTokens,outputTokens,cachedInputTokens:19,reasoningOutputTokens:2},last:{totalTokens:300},modelContextWindow:1000
 }})
 const stop=(threadId,status)=>accept('turn/completed',{threadId,turn:{status}})
 accept('turn/started',{threadId:'owner'})
 start('worker','owner','Map')
 start('worker-two','worker','Cars')
 usage('owner',130,12)
 usage('owner',130,12)
 usage('worker',52,5)
 usage('worker-two',100,10)
 stop('worker-two','failed')
 stop('worker','completed')
 stop('owner','completed')
 resetTurn()
 accept('turn/started',{threadId:'owner'})
 usage('owner',200,22)
 const s=streamStats(events,80,true)
 assert.deepEqual(s.agents.map(a=>a.name),['Codex','Map','Cars'])
 assert.deepEqual(s.agents.map(a=>a.parent),[null,'lead',s.agents[1].id])
 assert.deepEqual(s.agents.map(a=>a.status),['active','done','crashed'])
 assert.deepEqual([s.spawned,s.active,s.finished,s.failed],[2,0,1,1])
 assert.deepEqual([s.input,s.output,s.total],[352,37,389])
 assert.deepEqual(s.agents.map(a=>a.total),[222,57,110])
 assert.deepEqual(s.history,[0,142,199,309,389])
 assert.equal(s.agents[2].fill,.3)
 assert.equal(s.estimated,true)
 assert(Math.abs(s.cost-(352*2.5+37*15)/1e6)<1e-10)
})

test('file counts distinguish duplicate basenames without exposing the source directories',()=>{
 const events=[]
 const {accept}=studioEvents({emit:event=>events.push(event),rootId:'lead',clock:()=>events.length})
 for(const [id,path] of ['private-one/app.js','private-two/app.js','private-one/app.js'].entries()){
  accept('item/completed',{threadId:'lead',item:{id:String(id),type:'fileChange',status:'completed',
   changes:[{path,kind:{type:'update'},diff:'-old\n+line\n+line2'}]}})
 }
 assert(!JSON.stringify(events).includes('private-'))
 const s=streamStats(events)
 for(const row of [s,s.agents[0]])assert.deepEqual([row.files,row.edits,row.added,row.removed,row.tools],[2,3,6,3,3])
})

test('retired agents pause their clocks between turns, duplicate spawns do not reset counters',()=>{
 const events=[lead,spawn('map','lead',2),spawn('map','lead',3),
  {kind:'usage',id:'map',t:4,input:100,output:12},
  {kind:'finish',id:'map',t:5},{kind:'finish',id:'map',t:6},
  spawn('map','lead',30),{kind:'usage',id:'map',t:31,input:12,output:6},
  {kind:'build',id:'map',ok:true,check:'test',t:33,label:'Tests'},
  {kind:'finish',id:'map',t:40},{kind:'finish',id:'lead',t:42}]
 const s=streamStats(events,32,true)
 assert.deepEqual([s.elapsed,s.agents[1].elapsed,s.agents[1].started,s.agents[1].ended],[32,5,2,null])
 assert.deepEqual([s.total,s.active,s.spawned,s.build],[130,1,1,null])
 const idle=streamStats(events,100,false)
 assert.deepEqual([idle.elapsed,idle.agents[1].elapsed,idle.agents[1].ended,idle.build.ok],[42,13,40,true])
 assert.equal(streamStats(events,10,true).agents[1].total,112)
})

test('cumulative counters tolerate repeated and stale reports, and missing details remain unknown',()=>{
 const usage={kind:'usage',id:'lead',t:1,input:110,output:21,agent:{input:110,output:21},total:{input:110,output:21}}
 const early={...usage,agent:{input:50,output:6},total:{input:50,output:6}}
 const events=[lead,usage,usage,early,{kind:'handoff',id:'lead',to:'unconfirmed',task:'Delegate task'}]
 const s=streamStats(events)
 assert.deepEqual(s.history,[0,131])
 assert.equal(s.spawned,0)
 assert.equal(s.agents[0].fill,null)
 assert.deepEqual(streamStats([],0,false).agents,[])
})

test('broader teams retain stable distinct colors and a single lead',()=>{
 const events=[spawn('ace',null),...Array.from({length:60},(_,i)=>({...spawn('w'+i,'ace'),color:'#ab55ee'}))]
 const s=streamStats(events)
 assert.equal(s.active,60)
 assert.equal(new Set(s.agents.map(a=>a.color)).size,61)
 assert(s.agents.every(a=>/^#[0-9a-f]{6}$/i.test(a.color)))
})

test('published GPT-6 standard prices are estimates and unknown models retain the fallback',()=>{
 const spawn={kind:'spawn',id:'lead'}
 for(const [model,input,output] of [
  ['gpt-6.3-astra',8,40],['gpt-6.2-astra',8,40],['gpt-6-astra',10,50],
  ['gpt-6.2-sol',2,10],['gpt-6.1-sol',2,10],['gpt-6-sol',2,10],
  ['gpt-6.1-terra',1,5],['gpt-6-luna',.1,.5],['unlisted',2.5,15]
 ]){
  const stats=streamStats([spawn,{kind:'usage',id:'lead',model,input:10000,output:1000}])
  assert.equal(stats.estimated,true,model)
  assert.equal(stats.cost,(input*10+output)/1000,model)
 }
})

test('usage prices follow the model, prefer reported dollars and ignore repeated counters',()=>{
 const spawn={kind:'spawn',id:'lead'}
 const usage={kind:'usage',id:'lead',model:'gpt-5.4-mini',total:{input:1000000,output:1000000,cost:0}}
 assert.equal(streamStats([spawn,usage,usage]).cost,5.25)
 usage.total.cost=1.23
 const result=streamStats([spawn,usage,usage])
 assert.equal(result.cost,1.23)
 assert.equal(result.estimated,false)
})
