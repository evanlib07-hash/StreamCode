// Synthetic transport only. No Codex process, accounts, or tool execution.
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {setImmediate as settle} from 'node:timers/promises'
import {createStudio} from '../adapters/studio.mjs'
import {streamStats} from '../shared/stream-stats.js'

const modes={
 read:['read-only','readOnly','on-request','user'],
 edit:['workspace-write','workspaceWrite','on-request','user'],
 auto:['workspace-write','workspaceWrite','on-request','auto_review'],
 full:['danger-full-access','dangerFullAccess','never','user']
}
function verify(thread,turn,mode){
 const [sandbox,type,policy,reviewer]=modes[mode]
 if(thread){
  assert.equal(thread.sandbox,sandbox)
  assert.equal(thread.approvalPolicy,policy)
  assert.equal(thread.approvalsReviewer,reviewer)
  assert.equal(thread.modelProvider,'openai')
  assert.equal(thread.cwd,turn.cwd)
  assert(!('confirmFullAccess' in thread))
 }
 assert(!('confirmFullAccess' in turn))
 assert.equal(turn.approvalPolicy,policy)
 assert.equal(turn.approvalsReviewer,reviewer)
 const expected=type==='workspaceWrite'?{type,writableRoots:[],networkAccess:false,excludeTmpdirEnvVar:true,excludeSlashTmp:true}:
  type==='dangerFullAccess'?{type}:{type,networkAccess:false}
 assert.deepEqual(turn.sandboxPolicy,expected)
}

async function fixture(t,followWorker){
 const home=mkdtempSync(join(tmpdir(),'streamcode-permissions-')),projectsDir=join(home,'projects'),db=join(home,'chats.json')
 const calls=[],replies=[]
 let api,studio,project,turn=0,threadId
 const methods=name=>calls.filter(([m])=>m===name).map(([,p])=>p)
 const setup={
  methods,replies,
  history:()=>readFileSync(db,'utf8'),
  state:async id=>(await studio.action('state',{id})).session,
  send:async (params={})=>{
   const result=await studio.action('send',{project,text:'Synthetic turn',...params})
   await settle()
   return result.id
  },
  action:(method,params)=>studio.action(method,params),
  queue:(id,body={})=>studio.action('queue',{text:'Synthetic follow-up',id,...body}),
  done:()=>api.onNotification('turn/completed',{threadId,turn:{id:String(turn),status:'completed'}}),
  notify:(event,body)=>api.onNotification(event,{threadId,...body}),
  ask:(id,event,body)=>api.onRequest(id,event,{threadId,...body}),
  async reopen(){
   studio?.close()
   studio=createStudio({home,projectsDir,transport})
   await studio.connect()
   project=(await studio.action('state')).projects[0].id
  }
 }
 function transport(events){
  api=events
  return {start(){},close(){},followWorker,reply(id,result){replies.push([id,result])},reject(){throw Error('Unexpected rejection')},
   async call(method,p){
    calls.push([method,p])
    switch(method){
     case 'account/read':return {account:{type:'chatgpt'}}
     case 'account/rateLimits/read':return {}
     case 'model/list':return {data:[{model:'synthetic',isDefault:true}]}
     case 'thread/start':
     case 'thread/resume':{
      threadId=p.threadId||'thread-'+calls.length
      const [,type]=Object.values(modes).find(([key])=>key===p.sandbox)
      return {thread:{id:threadId},modelProvider:'openai',sandbox:{type},
       approvalPolicy:p.approvalPolicy,approvalsReviewer:p.approvalsReviewer,...setup.override}
     }
     case 'turn/start':{
      if(setup.turnError)throw Error('Policy refused')
      const active={id:String(++turn)}
      api.onNotification('turn/started',{threadId,turn:active})
      return {turn:active}
     }
     case 'turn/interrupt':
      api.onNotification('turn/completed',{threadId,turn:{id:p.turnId,status:'interrupted'}})
      return {}
     default:throw Error(method)
    }
   }}
 }
 t.after(()=>{
  studio.close()
  unlinkSync(db)
  rmdirSync(join(projectsDir,'Playground'))
  rmdirSync(projectsDir)
  rmdirSync(home)
 })
 await setup.reopen()
 return setup
}

for(const mode of Object.keys(modes))test(mode+' permissions are sent on thread start, resume and every turn',async t=>{
 const f=await fixture(t)
 const opts={mode,confirmFullAccess:mode==='full'}
 const id=await f.send(opts)
 verify(f.methods('thread/start')[0],f.methods('turn/start')[0],mode)
 f.done()
 assert.equal((await f.state(id)).mode,mode)
 assert(!f.history().includes('confirmFullAccess'))
 await f.reopen()
 assert.equal((await f.state(id)).mode,mode==='full'?'edit':mode)
 await f.send({...opts,id})
 verify(f.methods('thread/resume')[0],f.methods('turn/start')[1],mode)
 assert.equal(f.methods('thread/resume')[0].threadId,f.methods('turn/start')[0].threadId)
})

test('manual project edits are the default and only explicit mode changes can increase access',async t=>{
 const f=await fixture(t)
 const id=await f.send()
 const turns=f.methods.bind(null,'turn/start')
 verify(f.methods('thread/start')[0],turns()[0],'edit')
 for(const [body,expected] of [
  [{mode:'read'},'read'],[{},'read'],[{mode:'auto'},'auto'],
  [{mode:'full',confirmFullAccess:true},'full'],[{},'edit'],[{mode:'read'},'read']
 ]){
  f.done()
  await f.send({id,...body})
  verify(null,turns().at(-1),expected)
 }
 assert.equal(f.methods('thread/start').length,1)
 assert.equal(f.methods('thread/resume').length,0)
})

test('full needs strict confirmation on each send and queue, including the same chat',async t=>{
 const f=await fixture(t)
 const mode='full'
 for(const flag of [null,undefined,false,1,'true',{}]){
  await assert.rejects(f.send({mode,confirmFullAccess:flag}),/Confirm full access/)
 }
 for(const value of ['danger-full-access','write','AUTO','',null,{}])
  await assert.rejects(f.send({mode:value,confirmFullAccess:true}),/supported permission/)
 assert.equal(f.methods('thread/start').length,0)
 const id=await f.send({mode,confirmFullAccess:true})
 await assert.rejects(f.queue(id,{mode}),/Confirm full access/)
 assert(!f.history().includes('"mode":"full"'))
 assert(!JSON.stringify(await f.state(id)).includes('confirmFullAccess'))
 await f.queue(id,{mode:'auto'})
 const pending=await f.state(id)
 assert.equal(pending.mode,'full')
 assert.equal(pending.queuedMode,'auto')
 f.done()
 verify(null,f.methods('turn/start')[1],'auto')
 await f.queue(id,{mode,confirmFullAccess:true})
 assert.equal((await f.state(id)).queuedMode,'full')
 f.done()
 verify(null,f.methods('turn/start')[2],'full')
 f.done()
 await assert.rejects(f.send({id,mode}),/Confirm full access/)
 await f.reopen()
 await assert.rejects(f.send({id,mode}),/Confirm full access/)
 assert.equal(f.methods('turn/start').length,3)
})

test('a refused sandbox or approval selection never dispatches a prompt',async t=>{
 const f=await fixture(t)
 for(const [mode,override] of [
  ['read',{sandbox:{type:'workspaceWrite'}}],
  ['edit',{sandbox:{type:'dangerFullAccess'}}],
  ['auto',{approvalsReviewer:'user'}],
  ['auto',{approvalsReviewer:undefined}],
  ['edit',{approvalPolicy:'never'}],
  ['edit',{sandbox:{type:'workspaceWrite',networkAccess:true}}],
  ['full',{approvalPolicy:'on-request'}],
  ['full',{sandbox:{type:'workspaceWrite'}}],
  ['read',{modelProvider:'other'}]
 ]){
  f.override=override
  const id=await f.send({mode,confirmFullAccess:mode==='full'})
  const s=await f.state(id)
  assert.equal(s.status,'error')
  assert.match(s.messages.at(-1).text,/permissions or provider/)
 }
 assert.equal(f.methods('turn/start').length,0)
})

test('a provider refusal while changing modes is surfaced without retries',async t=>{
 const f=await fixture(t)
 const id=await f.send()
 f.done()
 f.turnError=true
 await f.send({id,mode:'auto'})
 const s=await f.state(id)
 assert.equal(s.status,'error')
 assert.match(s.messages.at(-1).text,/Policy refused/)
 assert.equal(f.methods('turn/start').length,2)
})

test('automatic review never auto-accepts fallback requests, and mismatched settings stop queued work',async t=>{
 const f=await fixture(t)
 const id=await f.send({mode:'auto'})
 await f.queue(id,{mode:'read'})
 f.ask('one','item/permissions/requestApproval',{})
 f.ask('two','item/commandExecution/requestApproval',{command:'synthetic only'})
 assert.deepEqual(f.replies,[['one',{permissions:{},scope:'turn'}]])
 assert.equal((await f.state(id)).request.kind,'command')
 const settings={modelProvider:'openai',approvalPolicy:'on-request',approvalsReviewer:'auto_review',sandboxPolicy:{type:'workspaceWrite',networkAccess:false}}
 f.notify('thread/settings/updated',{threadSettings:settings})
 assert.equal((await f.state(id)).status,'running')
 f.notify('thread/settings/updated',{threadSettings:{...settings,sandboxPolicy:{type:'dangerFullAccess'}}})
 const s=await f.state(id)
 assert.equal(s.status,'error')
 assert.equal(s.draft,'Synthetic follow-up')
 assert.equal(f.methods('turn/start').length,1)
 assert.equal(f.methods('turn/interrupt').length,1)
 assert.deepEqual(f.replies.at(-1),['two',{decision:'decline'}])
})

test('parallel worker edits reach Main and chats.json once, even across the subscription boundary',async t=>{
 const followed=[]
 const edit=path=>({type:'fileChange',id:'same',status:'completed',changes:[{path,kind:{type:'add'},diff:'one\n'}]})
 const f=await fixture(t,async thread=>{
  followed.push(thread)
  return {id:'early',items:[{type:'agentMessage',text:'Worker private reply'},edit(thread+'.js')]}
 })
 const id=await f.send(),parentThreadId=f.methods('turn/start')[0].threadId
 f.notify('thread/started',{thread:{id:'sky',parentThreadId,agentNickname:'Nova'}})
 f.notify('item/completed',{item:{type:'collabAgentToolCall',tool:'spawnAgent',id:'s1',status:'completed',receiverThreadIds:['sky']}})
 f.notify('item/completed',{item:{type:'subAgentActivity',id:'s2',kind:'started',agentThreadId:'road',agentPath:'root/Scout'}})
 f.notify('item/completed',{threadId:'sky',item:edit('sky.js')})
 f.notify('item/completed',{item:edit('lead.js')})
 await settle()
 assert.deepEqual(followed,['sky','road'])
 f.notify('item/completed',{item:{...edit('road.js'),agentThreadId:'road'}})
 f.notify('item/completed',{threadId:'road',item:edit('road.js')})
 f.notify('item/completed',{item:{...edit('wheel.js'),id:'wheel',agentThreadId:'road'}})
 f.notify('turn/diff/updated',{diff:'diff --git a/road.js b/road.js\n+++ b/road.js\n+aggregate'})
 f.done()
 const s=await f.state(id)
 const {agents}=streamStats(s.events)
 assert.deepEqual(agents.map(a=>[a.name,a.files]),[['Codex',1],['Nova',1],['Scout',2]])
 const saved=JSON.parse(f.history()).sessions.find(chat=>chat.id===id)
 const edits=saved.events.filter(e=>e.kind==='file')
 assert.equal(edits.length,4)
 for(const [i,path] of ['lead.js','sky.js','wheel.js'].entries()){
  assert.equal(edits.find(e=>e.path===path).id,agents[i].id)
  assert.equal(saved.snippets[agents[i].id].name,path)
 }
 assert.equal(edits.find(e=>e.path==='road.js').id,agents[2].id)
 assert(!f.history().includes('Worker private reply'))
})

test('late worker snapshots and foreign envelopes cannot move edits between turns or chats',async t=>{
 let finishSnapshot
 const f=await fixture(t,()=>new Promise(resolve=>{finishSnapshot=resolve}))
 const id=await f.send()
 const first=f.methods('turn/start')[0].threadId
 f.notify('thread/started',{thread:{id:'child',parentThreadId:first}})
 f.done()
 await f.send({id})
 const item={type:'fileChange',id:'late',status:'completed',changes:[{kind:{type:'add'},path:'old.js',diff:'old'}]}
 finishSnapshot({id:'old',items:[item]})
 await settle()
 const other=await f.send()
 const second=f.methods('turn/start').at(-1).threadId
 f.notify('thread/started',{thread:{id:'child',parentThreadId:second}})
 f.notify('item/completed',{item:{...item,agentThreadId:'child'}})
 for(const chat of [id,other]){
  const s=await f.state(chat)
  assert.equal(s.events.filter(e=>e.kind==='file').length,0)
  assert.deepEqual(s.snippets,{})
 }
 f.notify('item/completed',{threadId:'child',item})
 assert.equal((await f.state(id)).events.filter(e=>e.kind==='file').length,1)
 assert.equal((await f.state(other)).events.filter(e=>e.kind==='file').length,0)
})

test('reviewing a file change exposes its proposal only for the corresponding agent and turn',async t=>{
 const f=await fixture(t)
 const id=await f.send()
 const changes=[{kind:{type:'add'},path:'src/hello.js',diff:'const greeting = "hello"\n'}]
 const item={id:'file-edit',type:'fileChange',changes}
 f.notify('item/started',{item})
 f.ask('approval','item/fileChange/requestApproval',{itemId:item.id})
 const initial=await f.state(id)
 assert.equal(initial.snippets.lead.proposed,true)
 assert.equal(initial.snippets.lead.name,'hello.js')
 assert.deepEqual(initial.request.changes,changes)
 await f.action('answer',{id,key:initial.request.key,allow:false})
 assert.deepEqual(f.replies.at(-1),['approval',{decision:'decline'}])
 f.notify('item/completed',{item:{...item,status:'declined'}})
 assert.deepEqual((await f.state(id)).snippets,{})
 f.notify('thread/started',{thread:{id:'worker',parentThreadId:f.methods('turn/start')[0].threadId}})
 f.notify('item/completed',{threadId:'worker',item:{...item,id:'worker-edit',status:'completed'}})
 const {events,snippets}=await f.state(id)
 const worker=events.find(e=>e.kind==='spawn'&&e.id!=='lead')
 assert.deepEqual(Object.keys(snippets),[worker.id])
 assert.equal(snippets[worker.id].proposed,false)
 assert(!JSON.stringify(events).includes('const greeting'))
 f.done()
 await f.send({id,mode:'read'})
 assert.deepEqual((await f.state(id)).snippets,{})
})
