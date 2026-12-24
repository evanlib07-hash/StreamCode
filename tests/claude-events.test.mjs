import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setImmediate as flush} from 'node:timers/promises'
import {claudeLimits,claudeModelList,runClaudeChat} from '../adapters/claude-chat.mjs'
import {claudeEvents} from '../adapters/claude-events.mjs'
import {claudeBinary,openClaudeCode} from '../adapters/claude-code.mjs'
import {createStudio} from '../adapters/studio.mjs'
import {closePreviews} from '../adapters/preview.mjs'
import {streamStats} from '../shared/stream-stats.js'

function folder(t){
 const root=realpathSync(mkdtempSync(join(tmpdir(),'stream-code-claude-events-')))
 t.after(()=>{closePreviews();rmSync(root,{recursive:true,force:true})})
 return root
}
const usage=(output,extra={})=>({input_tokens:2,cache_creation_input_tokens:1000,cache_read_input_tokens:0,output_tokens:output,...extra})
let seq=0
const say=(content,parent=null,id='msg-'+ ++seq)=>({type:'assistant',uuid:'u-'+seq,parent_tool_use_id:parent,message:{id,model:'claude-haiku-5-5',usage:usage(5),content}})
const call=(id,name,input)=>({type:'tool_use',id,name,input})
const task=(id,toolUse,name)=>({type:'system',subtype:'task_started',task_id:id,tool_use_id:toolUse,description:name,subagent_type:'builder'})
const ended=(id,toolUse,status='completed')=>({type:'system',subtype:'task_notification',task_id:id,tool_use_id:toolUse,status})
const success={type:'result',subtype:'success',is_error:false,session_id:'session-1',result:'Done',modelUsage:{}}
const read=(id,state)=>({type:'command_lifecycle',command_uuid:id,state})

// Stand in for the SDK. The script sees the options and the prompt stream.
const sdk=script=>async()=>({query:({prompt,options})=>Object.assign(script(prompt[Symbol.asyncIterator](),options),{close(){}})})
// Call a preview tool as the SDK would, over the in-process transport.
async function previewCall(options,id,name,args){
 const {instance}=options.mcpServers.larp_preview
 const reply=Promise.withResolvers()
 const transport={async send(message){reply.resolve(message)}}
 await instance.connect(transport)
 transport.onmessage({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args,_meta:{'claudecode/toolUseId':id}}})
 const {result}=await reply.promise
 await options.hooks.PostToolUse[0].hooks[0]({tool_name:'mcp__larp_preview__'+name,tool_use_id:id,tool_response:result.content})
 return result
}
function workspace(t,claudeChat,models=[]){
 const root=folder(t)
 const studio=createStudio({home:join(root,'Studio'),projectsDir:join(root,'Projects'),claudeChat,loadClaudeModels:async()=>models,
  transport:()=>({start(){},close(){},reply(){},async call(){return {}}})})
 t.after(()=>studio.close())
 return studio
}
const chat=load=>options=>runClaudeChat({...options,binary:'/fake/claude',load})
async function settled(studio,id,check=s=>s.status!=='running'){
 for(let i=0;i<200;i++){
  const {session}=await studio.action('state',{id})
  if(check(session))return session
  await flush();await new Promise(resolve=>setTimeout(resolve,2))
 }
 throw Error('Timed out waiting for the chat')
}

test('Claude shows a live preview, parallel named agents, their edits and a diff',async t=>{
 let shown,project
 const studio=workspace(t,chat(sdk(async function*(prompt,options){
  await prompt.next()
  const {PostToolUse:[{hooks:[done]}]}=options.hooks
  yield {type:'system',subtype:'init',session_id:'session-1'}
  yield say([call('start','mcp__larp_preview__preview_start',{dir:project})])
  shown=await previewCall(options,'start','preview_start',{dir:project,port:5600})
  yield say([call('a1','Agent',{description:'physics',subagent_type:'builder',prompt:'secret prompt'})],null,'spawn')
  yield task('t1','a1','physics')
  yield say([call('a2','Agent',{description:'menu / HUD',subagent_type:'builder'})],null,'spawn')
  yield task('t2','a2','menu')
  yield say([call('w1','Write',{file_path:join(project,'physics.js'),content:'const g=9.8\n'})],'a1')
  await done({tool_name:'Write',tool_use_id:'w1',agent_id:'t1',tool_response:{type:'create',filePath:join(project,'physics.js'),content:'const g=9.8\n',structuredPatch:[]}})
  yield say([call('e1','Edit',{file_path:join(project,'menu.js'),old_string:'a',new_string:'b'})],'a2')
  await done({tool_name:'Edit',tool_use_id:'e1',agent_id:'t2',tool_response:{filePath:join(project,'menu.js'),structuredPatch:[{oldStart:1,oldLines:1,newStart:1,newLines:1,lines:['-a','+b']}]}})
  yield say([{type:'text',text:'Private worker report'}],'a1')
  yield ended('t1','a1');yield ended('t2','a2')
  yield say([{type:'text',text:'The game runs.'}])
  yield success
 })))
 const [p]=(await studio.action('state')).projects
 project=realpathSync(p.path)
 const {id}=await studio.action('send',{project:p.id,provider:'claude',text:'Build a game',mode:'edit'})
 const s=await settled(studio,id)
 assert.equal(s.status,'idle',JSON.stringify(s.messages))
 const kinds=kind=>s.events.filter(e=>e.kind===kind)
 assert.deepEqual(kinds('spawn').map(e=>[e.name,e.role]),[['Claude','Lead'],['physics','Worker'],['menu HUD','Worker']])
 assert.equal(kinds('spawn')[1].task,'Planning physics')
 const [,physics,menu]=kinds('spawn')
 assert.deepEqual(kinds('file').map(e=>[e.id,e.path,e.added,e.removed]),[[physics.id,'physics.js',1,0],[menu.id,'menu.js',1,1]])
 assert.equal(kinds('finish').length,3)
 // Both agents were at work together.
 assert.ok(s.events.indexOf(menu)<s.events.findIndex(e=>e.kind==='finish'))
 assert.match(s.preview.url,/^http:\/\/127\.0\.0\.1:\d+\/$/)
 assert.equal(kinds('preview').length,1)
 assert.deepEqual(s.snippets[physics.id].lines,['+const g=9.8'])
 assert.match(s.diff,/\+\+\+ b\/physics\.js[\s\S]*\+const g=9\.8[\s\S]*\+\+\+ b\/menu\.js/)
 assert.deepEqual(s.messages.map(m=>m.text),['Build a game','The game runs.'])
 // The model sees the address, and neither it nor the feed sees the stop key.
 assert.doesNotMatch(JSON.stringify(shown),/stopKey|structuredContent/)
 assert.match(shown.content[0].text,/127\.0\.0\.1/)
 assert.doesNotMatch(JSON.stringify(s),/stopKey|secret prompt|Private worker/)
 // The preview outlives the turn, as it does with Codex.
 assert.equal((await fetch(s.preview.url,{headers:{'sec-fetch-dest':'iframe'}})).status,200)
})

test('Claude approvals belong to the acting agent and follow the permission mode',async t=>{
 const seen=[],answers=[]
 const studio=workspace(t,chat(sdk(async function*(prompt,options){
  seen.push(options)
  await prompt.next()
  yield say([call('a1','Agent',{description:'audio'})])
  yield task('t1','a1','audio')
  const ask=(name,input)=>options.canUseTool(name,input,{signal:new AbortController().signal,toolUseID:'x',agentID:'t1'})
  if(seen.length===1){
   answers.push(await ask('Bash',{command:'npm install'}))
   answers.push(await ask('SandboxNetworkAccess',{host:'example.com'}))
   answers.push(await ask('Unknown',{}))
  }
  yield ended('t1','a1')
  yield success
 })),[{id:'reviewed',efforts:[],auto:true},{id:'plain',efforts:[]}])
 await studio.action('claude-models')
 const [p]=(await studio.action('state')).projects
 const send=(extra,id)=>studio.action('send',{id,project:p.id,provider:'claude',text:'Go',...extra})
 const {id}=await send({mode:'edit'})
 let s=await settled(studio,id,s=>s.request)
 const audio=s.events.find(e=>e.name==='audio').id
 assert.deepEqual([s.request.kind,s.request.command],['command','npm install'])
 assert.equal(s.events.findLast(e=>e.kind==='approval').id,audio)
 await studio.action('answer',{id,key:s.request.key,allow:true})
 const first=s.request.key
 s=await settled(studio,id,s=>s.request&&s.request.key!==first)
 assert.equal(s.request.host,'example.com')
 await studio.action('answer',{id,key:s.request.key,allow:false})
 await settled(studio,id)
 assert.deepEqual(answers.map(a=>a.behavior),['allow','deny','deny'])
 for(const [extra,mode] of [[{mode:'auto',model:'reviewed'},'auto'],[{mode:'auto',model:'plain'},'edit'],[{mode:'read'},'read'],[{mode:'full',confirmFullAccess:true},'full']]){
  await send(extra,id)
  assert.equal((await settled(studio,id)).mode,mode)
 }
 const [edit,auto,plain,readOnly,full]=seen
 assert.deepEqual([edit,auto,plain,readOnly,full].map(o=>o.permissionMode),['acceptEdits','auto','acceptEdits','default','default'])
 assert.equal(!!edit.sandbox?.enabled,process.platform!=='win32')
 assert.ok(!full.sandbox&&full.hooks.PreToolUse&&!edit.hooks.PreToolUse&&!auto.hooks.PreToolUse)
 assert.ok(!readOnly.tools.some(name=>['Edit','Write','Bash'].includes(name)))
 assert.ok(readOnly.tools.includes('Agent'))
})

test('Claude accepts steering and Swarm hard mid-turn, including one that arrives late',async t=>{
 const received=[],gate=Promise.withResolvers(),late=Promise.withResolvers()
 const studio=workspace(t,chat(sdk(async function*(prompt){
  const next=async()=>{const {value}=await prompt.next();received.push(value.message.content.at(-1).text);return value.uuid}
  yield read(await next(),'started')
  yield say([{type:'text',text:'Working'}])
  yield read(await next(),'started')
  yield read(await next(),'started')
  gate.resolve()
  await late.promise
  yield say([{type:'text',text:'First answer'}])
  // The last steer is still unread here, so this result does not end the turn.
  yield success
  yield read(await next(),'started')
  yield say([{type:'text',text:'Second answer'}])
  yield success
  assert.equal((await prompt.next()).done,true)
 })))
 const [p]=(await studio.action('state')).projects
 const {id}=await studio.action('send',{project:p.id,provider:'claude',text:'Build it',mode:'edit'})
 let s=await settled(studio,id,s=>s.canSwarm)
 await studio.action('steer',{id,provider:'claude',text:'Make it blue',mode:'edit'})
 await studio.action('steer',{id,swarmHard:true,startedAt:s.messages[0].startedAt})
 await gate.promise
 await studio.action('steer',{id,provider:'claude',text:'Add sound',mode:'edit'})
 late.resolve()
 s=await settled(studio,id)
 assert.equal(s.status,'idle')
 assert.match(received[2],/^Swarm hard now/)
 assert.deepEqual([received[1],received[3]],['Make it blue','Add sound'])
 assert.equal(s.messages[0].swarmHard,true)
 assert.deepEqual(s.messages.filter(m=>m.steered).map(m=>m.text),['Make it blue','Add sound'])
 assert.deepEqual(s.messages.filter(m=>m.role==='assistant').map(m=>m.text),['Working','First answer','Second answer'])
})

test('Claude resumes its session, and replays the transcript if that session is gone',async t=>{
 const prompts=[],sessions=[]
 const studio=workspace(t,chat(sdk(async function*(prompt,options){
  sessions.push(options.resume)
  const {value}=await prompt.next()
  prompts.push(value.message.content.map(c=>c.text).join('\n'))
  if(sessions.length===3)throw Error('No conversation found with session ID: session-1')
  yield {type:'system',subtype:'init',session_id:'session-1'}
  yield say([{type:'text',text:'Reply '+sessions.length}])
  yield success
 })))
 const [p]=(await studio.action('state')).projects
 const {id}=await studio.action('send',{project:p.id,provider:'claude',text:'One',mode:'edit'})
 await settled(studio,id)
 for(const text of ['Two','Three']){await studio.action('send',{id,provider:'claude',text,mode:'edit'});await settled(studio,id)}
 assert.deepEqual(sessions,[undefined,'session-1','session-1',undefined])
 assert.equal(prompts[1],'Two')
 assert.match(prompts[3],/One[\s\S]*Reply 1[\s\S]*Three$/)
})

test('Stopping Claude ends every agent and keeps the queue',async t=>{
 const studio=workspace(t,chat(sdk(async function*(prompt,options){
  await prompt.next()
  yield say([call('a1','Agent',{description:'world'})])
  yield task('t1','a1','world')
  await new Promise(resolve=>options.abortController.signal.addEventListener('abort',resolve))
  throw Error('aborted')
 })))
 const [p]=(await studio.action('state')).projects
 const {id}=await studio.action('send',{project:p.id,provider:'claude',text:'Go',mode:'edit'})
 await settled(studio,id,s=>s.events.some(e=>e.name==='world'))
 await studio.action('queue',{id,provider:'claude',text:'Later',mode:'edit'})
 await studio.action('stop',{id})
 const s=await settled(studio,id,s=>s.status==='idle')
 assert.equal(s.messages.at(-1).text,'Stopped.')
 assert.equal(s.unsent[0].text,'Later')
 assert.deepEqual(s.events.filter(e=>e.kind==='crash').map(e=>e.reason),['Interrupted','Interrupted'])
})

test('Claude usage counts each message once at its own rates and excludes earlier turns',()=>{
 const run=prior=>{
  const seen=[]
  const events=claudeEvents({root:'r',cwd:'/p',prior,emit:(method,p)=>{if(method==='thread/tokenUsage/updated')seen.push(p.tokenUsage.total)}})
  const written={cache_creation:{ephemeral_1h_input_tokens:1000}}
  const message=say([{type:'text',text:'x'}],null,'same');message.message.usage=usage(5,written)
  events.message(message);events.message(message)
  events.message({type:'stream_event',parent_tool_use_id:null,event:{type:'message_delta',usage:usage(100)}})
  assert.deepEqual([seen.at(-1).inputTokens,seen.at(-1).outputTokens],[1002,100])
  // One-hour cache writes cost twice the $0.10 input rate.
  assert.ok(Math.abs(seen.at(-1).cost-(2*.1+1000*.2+100*.5)/1e6)<1e-12)
  events.message({...success,modelUsage:{'claude-haiku-5-5':{inputTokens:4,cacheCreationInputTokens:2000,outputTokens:240,costUSD:.001,contextWindow:1000000}}})
  return seen.at(-1)
 }
 assert.deepEqual([run({}).inputTokens,run({}).outputTokens],[2004,240])
 assert.deepEqual([run({input:1002,output:140,cost:.0005}).inputTokens,run({input:1002,output:140,cost:.0005}).outputTokens],[1002,100])
 assert.equal(run(undefined).inputTokens,1002)
})

test('A chat that mixes providers adds a Claude cost to the Codex estimate',()=>{
 const total={input:1000000,output:0,cost:0}
 const events=[{t:0,id:'lead',kind:'spawn',name:'Codex',role:'Lead',parent:null},
  {t:1,id:'lead',kind:'usage',model:'gpt-6-sol',input:1000000,output:0,cost:0,total,agent:total},
  {t:2,id:'lead',kind:'usage',model:'claude-opus-5-6',provider:'claude',input:10,output:0,cost:.5,total:{input:1000010,output:0,cost:.5},agent:{input:1000010,output:0,cost:.5}},
  {t:3,id:'lead',kind:'usage',model:'gpt-6-sol',input:1000000,output:0,cost:0,total:{input:2000010,output:0,cost:.5},agent:{input:2000010,output:0,cost:.5}}]
 const stats=streamStats(events,4)
 assert.ok(Math.abs(stats.cost-4.5)<1e-9,String(stats.cost))
 assert.equal(stats.estimated,true)
})

test('Windows finds the native and npm copies of Claude Code and passes paths as data',{skip:process.platform==='win32'},async t=>{
 const root=folder(t),home=join(root,'home'),npm=join(root,'npm'),native=join(home,'.local','bin')
 const packaged=join(npm,'node_modules','@anthropic-ai','claude-code','bin')
 for(const dir of [native,packaged])mkdirSync(dir,{recursive:true})
 const env={PATH:'',APPDATA:root}
 assert.throws(()=>claudeBinary(env,home,'win32'),/Install the Claude Code CLI/)
 writeFileSync(join(packaged,'claude.exe'),'',{mode:0o700})
 assert.equal(claudeBinary(env,home,'win32'),join(packaged,'claude.exe'))
 writeFileSync(join(native,'claude.exe'),'',{mode:0o700})
 assert.equal(claudeBinary(env,home,'win32'),join(native,'claude.exe'))
 const project=join(root,"a & b's $(calc)")
 let launch
 await openClaudeCode(project,{env,userHome:home,platform:'win32',shell:async(...args)=>{launch=args}})
 const [program,args,options]=launch
 assert.equal(program,'powershell.exe')
 assert.doesNotMatch(args.join(' '),/calc/)
 assert.equal(options.env.STREAMCODE_PROJECT,project)
 assert.equal(options.env.STREAMCODE_CLAUDE,join(native,'claude.exe'))
})

test('Model choices follow the current list in Claude Code and keep older ones for existing chats',()=>{
 const list=claudeModelList([
  {value:'default',resolvedModel:'claude-opus-5-6',displayName:'Default (recommended)',supportsAutoMode:true},
  {value:'opus',resolvedModel:'claude-opus-5-6',displayName:'Opus 5.6',supportedEffortLevels:['low','high']},
  {value:'claude-opus-5',resolvedModel:'claude-opus-5',displayName:'Opus 5',overflow:true},{value:''}])
 assert.deepEqual(list.map(m=>[m.id,m.name,m.older]),[['default','Opus 5.6',false],['opus','Opus 5.6',false],['claude-opus-5','Opus 5',true]])
 assert.deepEqual(list[1].efforts,['low','high'])
 assert.equal(claudeModelList([{value:'default',displayName:'Default'}])[0].name,'')
})

test('Claude plan usage becomes the shared limit windows and tolerates a changed reading',()=>{
 const week={utilization:94,resets_at:'2026-12-24T04:00:00+00:00'}
 assert.deepEqual(claudeLimits({rate_limits_available:true,rate_limits:{five_hour:{utilization:55,resets_at:null},seven_day:week,model_scoped:[{display_name:'Fable',...week}]}}),{
  primary:{usedPercent:55,windowDurationMins:300},
  secondary:{usedPercent:94,windowDurationMins:10080,resetsAt:1798084800},
  scoped:[{name:'Fable weekly',usedPercent:94,windowDurationMins:10080,resetsAt:1798084800}]})
 for(const odd of [undefined,null,{},{rate_limits_available:false,rate_limits:null},{rate_limits_available:true,rate_limits:{five_hour:null,model_scoped:'x'}}])assert.equal(claudeLimits(odd),null)
})

test('Claude usage is read on request once signed in and cached',async t=>{
 const root=folder(t)
 let reads=0
 const studio=createStudio({home:join(root,'Studio'),projectsDir:join(root,'Projects'),claudeStatus:async()=>'ready',
  claudeUsage:async()=>{if(++reads===2)throw Error('Offline');return {primary:{usedPercent:reads*10}}},
  async claudeChat({onText}){onText('Done','a')},transport:()=>({async start(){throw Error('none')},close(){}})})
 t.after(()=>studio.close())
 await studio.action('claude-usage')
 assert.equal((await studio.action('state')).claudeLimits,null)
 await studio.action('claude-status')
 await studio.action('claude-usage');await studio.action('claude-usage')
 assert.equal(reads,1)
 assert.equal((await studio.action('state')).claudeLimits.primary.usedPercent,10)
})
