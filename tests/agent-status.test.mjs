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

test('provider fallback calls retain context and long ship notes end on whole words',()=>{
 const events=[lead,worker,event(2,'ship',{note:'Race past yellow chevrons with the new markings'}),
  event(3,'tool',{tool:'read',task:'Use connected tool'})]
 assert.equal(streamStats(events).agents[1].task,'Race past yellow chevrons with the new…')
 const {item,stats}=fixture()
 item({type:'dynamicToolCall',tool:'wait_agent',readOnlyHint:true})
 assert.equal(stats().agents[0].task,'Checking crew progress')
})

test('delegation uses known topics without exposing a private prompt or command',()=>{
 const events=[]
 const {accept}=studioEvents({emit:e=>events.push(e),rootId:'root',clock:()=>events.length})
 accept('turn/started',{threadId:'root'})
 accept('thread/started',{thread:{id:'child',agentNickname:'Nova',parentThreadId:'root'}})
 accept('item/completed',{threadId:'root',item:{type:'collabAgentToolCall',id:'delegate',tool:'spawnAgent',
  status:'completed',receiverThreadIds:['child'],prompt:'Polish the camera in the PrivateFile project'}})
 assert.doesNotMatch(JSON.stringify(events),/PrivateFile/)
 assert.equal(streamStats(events).agents[1].task,'Planning the camera')
 accept('thread/started',{thread:{id:'world',agentNickname:'world3',parentThreadId:'root'}})
 assert.equal(streamStats(events).agents[2].task,'Planning the world')
})

function fixture(){
 const events=[]
 let next=1
 const tracker=studioEvents({emit:e=>events.push(e),rootId:'root',clock:()=>events.length})
 const tell=(method,p={},threadId='root')=>tracker.accept(method,{threadId,...p})
 const item=(fields,threadId='root',done=true)=>tell(done?'item/completed':'item/started',
  {item:{id:String(next++),status:done?'completed':'inProgress',...fields}},threadId)
 const join=(id,name)=>tell('thread/started',{thread:{id,parentThreadId:'root',agentNickname:name}})
 const stats=()=>streamStats(events)
 tell('turn/started')
 join('old','Nova')
 return {events,tracker,tell,item,join,stats}
}

test('continuing handoffs keep identity and color, and a closed crew stays in history',()=>{
 const {events,tracker,tell,item,stats}=fixture()
 const original=stats().agents[1]
 tell('turn/completed',{},'old')
 tracker.resetTurn()
 const call={type:'collabAgentToolCall',receiverThreadIds:['old']}
 item({...call,tool:'followupTask',prompt:'Polish the camera'})
 tell('turn/started',{},'old')
 const reused=stats().agents[1]
 for(const key of ['name','color','id'])assert.equal(reused[key],original[key])
 assert.equal(reused.task,'Planning the camera')
 assert.equal(reused.status,'active')
 assert.equal(events.filter(e=>e.resumed).length,1)
 assert.equal(events.filter(e=>e.kind==='handoff'&&e.task==='Back on it').length,1)
 assert.equal(events.filter(e=>e.kind==='handoff'&&e.task==='Follow up').length,0)
 item({type:'commandExecution',command:'cat index.html'},'old')
 item({...call,tool:'sendMessage'})
 assert.equal(events.filter(e=>e.kind==='handoff'&&e.task==='Follow up').length,1)
 tell('turn/completed',{},'old')
 item({...call,tool:'closeAgent'})
 tell('thread/closed',{},'old')
 assert.equal(events.filter(e=>e.kind==='retire').length,1)
 assert.equal(stats().agents[1].status,'retired')
 assert.equal(stats().spawned,1)
 assert.equal(stats().crewCount,0)
})

test('a rebuild announcement retires only the untouched prior crew, without copying private text',()=>{
 const {events,tracker,tell,item,join,stats}=fixture()
 join('audio','Echo')
 for(const id of ['old','audio'])tell('turn/completed',{},id)
 tracker.resetTurn()
 join('mesh','Geo')
 item({type:'subAgentActivity',agentThreadId:'audio',kind:'interacted'})
 item({type:'agentMessage',text:'**New crew for the 3D rebuild** in PrivateProject'})
 assert.deepEqual(stats().agents.map(a=>[a.name,a.status]),[['Codex','active'],['Nova','retired'],['Echo','active'],['Geo','active']])
 assert.equal(stats().crewCount,2)
 assert.doesNotMatch(JSON.stringify(events),/PrivateProject/)
})

test('manual testing covers nested checks and captures that finish out of order',()=>{
 const {events,item,stats}=fixture()
 const tool=(tool,id,content)=>item({type:'mcpToolCall',id,server:'larp_preview',tool,
  result:{structuredContent:content}},'old',content!==undefined)
 const current=()=>stats().agents[1]
 const original=current()
 tool('preview_test','start',{action:'start',note:'Testing jump height'})
 for(const name of ['preview_screenshot','preview_errors','preview_reload','preview_ship'])tool(name,name)
 assert.equal(current().task,'Testing jump height')
 tool('preview_ship','preview_ship',{file:'2-abcdef.png',clip:'2-abcdef.webm',note:'Jump height'})
 assert.equal(events.find(e=>e.kind==='ship').testedBy,original.id)
 assert.equal(current().task,'Testing jump height')
 tool('preview_test','stop',{action:'stop'})
 assert.equal(current().task,'Testing a reload')
 tool('preview_screenshot','preview_screenshot',{})
 tool('preview_reload','preview_reload',{})
 assert.equal(current().task,'Checking for errors')
 tool('preview_errors','preview_errors',{})
 assert.equal(current().testing,false)
 assert.equal(current().id,original.id)
 assert.equal(current().color,original.color)
 assert.equal(current().name,original.name)
})

test('shell checks and scripted play clear their badges on failure, cancellation and turn end',()=>{
 for(const command of ['npm.cmd run test:ui','node --test','node scripts/smoke-check.mjs',
  'python -m pytest','node bot.js','node -e "await page.keyboard.press()"']){
  const {item,tell,stats}=fixture()
  const event={type:'commandExecution',id:'one',command}
  item(event,'old',false)
  assert.equal(stats().agents[1].testing,true,command)
  item({...event,status:'failed',exitCode:1},'old')
  assert.equal(stats().agents[1].testing,false)
  item({...event,id:'two'},'old',false)
  tell('turn/completed',{turn:{status:'interrupted'}},'old')
  assert.equal(stats().agents[1].testing,false)
  assert(!stats().agents[0].testing)
 }
})
