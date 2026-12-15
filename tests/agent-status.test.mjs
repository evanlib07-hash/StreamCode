import test from 'node:test'
import assert from 'node:assert/strict'
import {studioEvents} from '../adapters/studio-events.mjs'
import {streamStats} from '../shared/stream-stats.js'
import {timeline} from '../shared/state.js'
import {safeSession} from '../public/studio/stream-safe.js'

const lead={kind:'spawn',t:0,id:'lead',role:'Lead',name:'Codex'}
const worker={kind:'spawn',t:1,id:'worker',role:'Worker',name:'Nova',parent:'lead'}
const event=(t,kind,data={})=>({t,kind,id:'worker',...data})

test('task labels agree across both event projections and expire on the session clock',()=>{
 const events=[lead,worker,
  event(2,'handoff',{id:'lead',to:'worker',task:'Tuning the drift camera'}),
  event(3,'tool',{tool:'read',task:'Read coins.js'}),
  event(4,'tool',{tool:'edit',task:'Edit coins.js'}),
  event(5,'focus',{note:'Adding coin spin'}),
  event(6,'file',{path:'src/coins.js'}),
  event(7,'ship',{note:'Added spinning coins'}),
  event(8,'tool',{tool:'test',task:'Run tests'}),
  event(9,'approval',{active:true}),event(10,'approval',{active:false}),
  event(31,'tool',{tool:'read',task:'Working…'})]
 const frame=timeline(events,new Map(),1200,true)
 const expected=[[1,'Reviewing the assignment'],[2,'Tuning the drift camera'],[3,'Reading the code'],
  [4,'Editing coins'],[6,'Adding coin spin'],[7,'Added spinning coins'],[8,'Running tests'],
  [9,'Waiting for approval'],[30,'Waiting for the lead · 20s'],[31,'Reading the code']]
 for(const [t,label] of expected){
  assert.equal(streamStats(events,t).agents[1].task,label)
  assert.equal(frame(t,1).agents[1].task,label)
 }
 assert.equal(frame(31,1).agents[0].task,'Thinking… 29s')
})

test('notes and task lines never echo paths, even from earlier sessions',()=>{
 for(const path of ['src/PrivateFile.js','..\\PrivateFile.js','C:\\Users\\PrivateFile','/home/PrivateFile','~/.config/PrivateFile']){
  const events=[lead,worker,event(2,'focus',{note:'Updating '+path})]
  const safe=safeSession({events})
  assert.doesNotMatch(JSON.stringify(safe),/PrivateFile/)
  for(const list of [events,safe.events])assert.equal(streamStats(list,3).agents[1].task,'Updating the preview')
 }
})

test('delegation uses known topics without exposing a private prompt or command',()=>{
 const events=[]
 const {accept}=studioEvents({emit:e=>events.push(e),rootId:'root',clock:()=>events.length})
 accept('turn/started',{threadId:'root'})
 accept('thread/started',{thread:{id:'child',agentNickname:'Nova',parentThreadId:'root'}})
 accept('item/completed',{threadId:'root',item:{type:'collabAgentToolCall',id:'delegate',tool:'spawnAgent',
  status:'completed',receiverThreadIds:['child'],prompt:'Polish the camera in the PrivateFile project'}})
 assert.doesNotMatch(JSON.stringify(events),/PrivateFile/)
 assert.equal(streamStats(events).agents[1].task,'Planning camera')
})
