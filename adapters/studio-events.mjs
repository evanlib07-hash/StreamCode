import {createHash} from 'node:crypto'
import {basename,isAbsolute,relative,resolve,sep} from 'node:path'
import {makeMeter,redact} from '../shared/safe.js'
import {focusTarget,previewText} from './preview-shapes.mjs'

const colors=['#e8eeed','#57c7ff','#5af78e','#ffd166','#ff9f43','#ff6ac1','#ff686a','#c79cff']
const workerId=thread=>'agent-'+createHash('sha256').update(thread).digest('hex').slice(0,12)
const file=path=>redact(String(path||'').split(/[\\/]/).at(-1)).replace(/[\x00-\x1f]/g,'').slice(0,64)
const label=(value,fallback)=>typeof value==='string'&&/^[\p{L}\p{N}_. -]{1,32}$/u.test(value)&&redact(value)===value?value:fallback
const count=n=>Number.isSafeInteger(n)&&n>0?n:0
// A subAgentActivity describes a handoff on the sender's thread. Only
// forwarded edits should switch from the envelope to the acting worker.
export function eventThread(method,p){
 if(method==='thread/started')return p.thread?.id
 if(p.item?.type==='fileChange'||method==='item/fileChange/patchUpdated')
  return p.item?.agentThreadId||p.agentThreadId||p.threadId
 return p.threadId
}
const previewTasks=new Map([
 ['preview_start','Start preview'],['preview_focus','Focus preview'],['preview_ship','Record demo'],
 ['preview_errors','Check preview errors'],['preview_screenshot','Inspect preview'],['preview_reload','Reload preview'],
 ['preview_test','Preview test'],['video_look','Watch video']
])
const checks=new Map([
 ['preview_screenshot','Checking the screen'],['preview_errors','Checking for errors'],
 ['preview_ship','Recording the demo'],['preview_reload','Testing a reload']
])
// Only pass a known public area to the viewer, never text from a delegation.
function assignment(prompt){
 if(typeof prompt!=='string')return
 const topics=['camera','controls','physics','audio','music','lighting','coins','sprites','track','car','menu','HUD','score','terrain','player','tests','levels','scenery','world','pickups','enemies','movement']
 const topic=topics.find(word=>new RegExp('\\b'+word+'\\b','i').test(prompt))
 if(!topic)return
 return 'Planning '+(['camera','track','car','menu','HUD','score','player','world'].includes(topic)?'the ':'')+topic
}

// Inspect commands locally for categories only. Arguments, output, diffs, and
// prompts must never be copied to the broadcast event feed.
function command(item){
 const actions=item.commandActions||[]
 if(actions.length&&actions.every(a=>['read','listFiles','search'].includes(a.type))){
  const a=actions[0]
  const task=a.type==='read'?'Read '+(file(a.path)||'file'):a.type==='search'?'Search files':'List files'
  return {tool:'read',task}
 }
 const cmd=String(item.command||'').trim().replace(/^.*?\s(?:-lc|-command|-c)\s+["']?/i,'').replace(/^(?:cd|set-location)\s+[^;&]+(?:&&|;)\s*/i,'')
 if(/^(?:get-content|select-string|get-childitem|cat|rg|ls|grep|findstr)\b/i.test(cmd))return {tool:'read',task:'Read files'}
 const script=cmd.replace(/^(?:npm(?:\.cmd)?|npx|pnpm|yarn|bun|deno|cargo|dotnet|go|make)\s+(?:run\s+)?/i,'')
 if(/^(?:test|check|pytest|jest|vitest|playwright(?:\s+test)?|node\s+--test|python3?\s+-m\s+(?:pytest|unittest))\b/i.test(script)||
   /^(?:node|bun|python3?)\b.*(?:playwright|puppeteer|\.keyboard\.|[\/\\ \-_."'](?:tests?|check|bot|playtest|smoke)[\-_.])/i.test(cmd))
  return {tool:'test',task:'Run tests',check:'test'}
 if(/^(?:build|compile|rojo\s+build|tsc|make|cmake\s+--build)\b/i.test(script))
  return {tool:'bash',task:'Run build',check:'build'}
 return {tool:'bash',task:'Run command'}
}

function changes({path,kind,diff=''},cwd,previewRoot){
 const lines=diff.split('\n')
 if(!lines.at(-1))lines.pop()
 let added=0,removed=0
 if(kind?.type==='add')added=lines.length
 else if(kind?.type==='delete')removed=lines.length
 else for(const line of lines){
  if(line.startsWith('+')&&!line.startsWith('+++ '))added++
  if(line.startsWith('-')&&!line.startsWith('--- '))removed++
 }
 // Keep same-named files in different folders distinct without broadcasting paths.
 const target=kind?.move_path||path
 const fileId=target?createHash('sha256').update(String(target).replaceAll('\\','/')).digest('hex').slice(0,16):undefined
 let previewPath=null
 if(previewRoot&&typeof target==='string'&&target){
  const local=relative(previewRoot,resolve(cwd,target))
  const parts=local.split(sep)
  if(local&&!isAbsolute(local)&&!parts.some(p=>/^(?:\.\.|\.streamcode|\.larp|\.git|\.gitignore|\.env(?:\..*)?|node_modules)$/i.test(p)))previewPath=parts.join('/')
 }
 return {path:file(target)||'file',fileId,added,removed,previewPath}
}

function previewURL(value){
 try{
  const u=new URL(value)
  if(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)&&!u.username&&!u.password&&Number(u.port)>=1024)
   return 'http://127.0.0.1:'+u.port+'/'
 }catch{}
}

function previewErrors(errors){
 if(!Array.isArray(errors))return []
 return errors.slice(0,50).flatMap(error=>{
  const message=previewText(typeof error==='string'?error:error?.message,500)
  if(!message)return []
  const source=file(typeof error.source==='string'?error.source.split(/[?#]/)[0]:'')
  return [{message,...(source&&{source}),...(count(error.line)&&{line:error.line})}]
 })
}

// One adapter per conversation. The caller routes only its own thread tree.
// Resetting a turn never resets cumulative counters for the same Codex thread.
// Each Claude turn counts from zero. Codex counts for the life of its thread,
// so only its own earlier usage can be the starting point after a restart.
export function studioEvents({emit,leadId='lead',leadName='Codex',clock,rootId,restore=[],onPreview,cwd=process.cwd()}){
 let previewRoot,primaryURL
 const previewURLs=new Set()
 const meter=makeMeter(),people=new Map(),active=new Set(),totals=new Map(),fills=new Map()
 const started=new Set(),completed=new Set(),delegated=new Set()
 const tests=new Map()
 const retired=new Set(),priorCrew=new Set(),waking=new Set()
 const post=(id,kind,fields={})=>emit(meter({t:clock(),id,kind,...fields}))
 const idFor=thread=>!thread||thread===rootId?leadId:workerId(thread)
 for(const e of restore){
  const m=meter(e)
  if(e.kind==='spawn'){
   people.set(e.id,{name:e.name,role:e.role,color:e.color,parent:e.parent})
   retired.delete(e.id)
  }
  if(e.kind==='retire')retired.add(e.id)
  if(e.kind==='usage'&&e.provider!=='claude'&&leadName==='Codex'){
   const old=totals.get(e.id)||{input:0,output:0,cost:0}
   totals.set(e.id,{input:old.input+m.input,output:old.output+m.output,cost:0})
  }
  if(e.kind==='context')fills.set(e.id,e.fill)
  if(e.kind==='handoff')delegated.add(e.to)
 }
 function join(id,parent=leadId,name,role){
  priorCrew.delete(id)
  if(active.has(id))return
  const resumed=people.has(id)&&id!==leadId
  if(id===leadId&&people.has(id))people.set(id,{...people.get(id),name:leadName})
  if(!people.has(id)){
   const n=people.size
   people.set(id,id===leadId?{name:leadName,role:'Lead',parent:null,color:colors[0]}:{
    name:label(name,'Agent '+Math.max(1,n)),role:label(role,'Worker'),parent,color:colors[1+Math.max(0,n-1)%(colors.length-1)]
   })
  }
  active.add(id);retired.delete(id)
  const person=people.get(id)
  // Newer Codex builds send the area as a worker handle (e.g. track),
  // without a role or a handoff prompt. Keep only a recognized topic.
  const task=person.role==='Worker'&&assignment(person.name?.replace(/\d+$/,'').replaceAll('_',' '))
  post(id,'spawn',{...person,...(resumed&&{resumed:true}),...(task&&{task})})
  if(resumed){
   waking.add(id)
   post(people.get(id).parent||leadId,'handoff',{to:id,task:'Back on it'})
  }
 }
 function retire(id){
  if(id===leadId||retired.has(id)||!people.has(id))return
  active.delete(id);tests.delete(id);waking.delete(id);retired.add(id)
  post(id,'retire')
 }
 function stop(id,reason){
  if(!active.delete(id))return
  tests.delete(id);waking.delete(id)
  if(reason)post(id,'crash',{reason})
  else post(id,'finish')
 }
 // Keep a manual test open across any nested checks. Multiple automatic
 // captures may also complete in a different order from their starts.
 function testing(id,key,note){
  const running=tests.get(id)||new Map()
  const label=()=>running.get(null)||[...running.values()].at(-1)
  const before=label()
  if(note)running.set(key,note)
  else running.delete(key)
  if(running.size)tests.set(id,running)
  else tests.delete(id)
  const after=label()
  if(before!==after)post(id,'testing',{active:!!after,note:after||''})
 }
 function handoff(from,to,task,area){
  if(from===to)return
  // Codex can report one resume as both a worker turn and a handoff.
  // Keep the wake-up line, but retain any useful area from the latter.
  if(waking.has(to)||task==='Delegate task'&&delegated.has(to)){
   if(area)post(to,'assignment',{task:area})
   return
  }
  delegated.add(to)
  post(from,'handoff',{to,task,...(area&&{area})})
 }
 function usage(id,u){
  if(!u?.total)return
  const old=totals.get(id)||{input:0,output:0,cost:0}
  // Cached input and reasoning output are already included in these totals.
  const input=count(u.total.inputTokens),output=count(u.total.outputTokens),cost=Math.max(old.cost,u.total.cost||0)
  if(input<old.input||output<old.output)return
  if(input>old.input||output>old.output){
   totals.set(id,{input,output,cost})
   post(id,'usage',{input:input-old.input,output:output-old.output,cost:cost-old.cost})
  }
  if(count(u.modelContextWindow)&&u.last?.totalTokens!=null){
   const fill=Math.min(1,count(u.last.totalTokens)/u.modelContextWindow)
   if(fills.get(id)!==fill){fills.set(id,fill);post(id,'context',{fill})}
  }
 }
 function collab(owner,item){
  const id=item.senderThreadId?idFor(item.senderThreadId):owner
  if(!people.has(id))join(id,owner)
  const states=item.agentsStates||{}
  const targets=new Set([...(item.receiverThreadIds||[]),...Object.keys(states)])
  for(const thread of targets){
   if(!thread)continue
   const target=idFor(thread),status=states[thread]?.status
   const spawn=item.tool==='spawnAgent',send=['sendMessage','sendInput','resumeAgent','followupTask'].includes(item.tool)
   if(status==='notFound'||target===id)continue
   if(['closeAgent','interruptAgent'].includes(item.tool)||status==='shutdown'){retire(target);continue}
   if(!people.has(target)||status==='running'||status==='pendingInit'||(send&&!active.has(target)&&!status))join(target,id)
   if(spawn||send)handoff(id,target,spawn?'Delegate task':'Follow up',assignment(item.prompt))
   if(status==='errored')stop(target,'Task failed')
   else if(status==='interrupted')stop(target,'Interrupted')
   else if(status==='completed')stop(target)
  }
 }
 function preview(id,item){
  const result=item.result?.structuredContent
  if(!result||item.result.isError)return
  const url=previewURL(result.url)
  if(item.tool==='preview_start'){
   if(!url||result.dir!==undefined&&(typeof result.dir!=='string'||!isAbsolute(result.dir)))return
   const root=resolve(result.dir||cwd)
   // Workers can each have their own MCP process (and port) for the same
   // directory. Keep a single playback surface until the directory changes.
   const continuing=!!(result.dir&&previewRoot&&relative(previewRoot,root)==='')
   const shared=continuing&&!!primaryURL
   if(!shared){previewURLs.clear();primaryURL=url}
   previewURLs.add(url)
   previewRoot=root
   const folder=previewText(basename(previewRoot))+'/'
   onPreview?.({id,item,result:{...result,url},folder,primaryURL})
   if(!shared)post(id,'preview',{url,folder,...(continuing&&{continuing:true})})
  }else if(item.tool==='preview_test'){
   if(result.action==='start')testing(id,null,previewText(result.note,40)||'Testing the game')
   if(result.action==='stop')testing(id,null)
  }else if(item.tool==='preview_focus'){
   const target=focusTarget(result),note=previewText(result.note,40)
   if(target&&note)post(id,'focus',{...target,note})
  }else if(item.tool==='preview_screenshot'||item.tool==='preview_ship'){
   if(typeof result.file!=='string')return
   const leaf=result.file.split(/[\\/]/).at(-1),note=previewText(result.note)
   if(!/^\d+-[0-9a-f]{6}\.png$/.test(leaf))return
   if(item.tool==='preview_screenshot')return post(id,'shot',{file:leaf,note})
   const clip=typeof result.clip==='string'&&result.clip.split(/[\\/]/).at(-1)
   if(!note||clip!==leaf.replace(/\.png$/,'.webm')||(result.url&&!url))return
   const focus=focusTarget(result.focus)
   // A completed ship recorded a demo and inspected this version for errors.
   post(id,'ship',{file:leaf,clip,note,testedBy:id,errors:previewErrors(result.errors),url:previewURLs.has(url)?primaryURL:url,...(focus&&{focus})})
  }else if(item.tool==='preview_errors')post(id,'errors',{errors:previewErrors(result.errors),url:previewURLs.has(url)?primaryURL:url})
  else if(item.tool==='preview_reload')post(id,'reload')
 }
 function itemUpdate(id,item,done){
  const key=id+':'+item.id
  if(completed.has(key))return
  waking.delete(id)
  const first=!started.has(key)
  if(done)completed.add(key)
  else started.add(key)
  const tool=(tool,task)=>{if(first)post(id,'tool',{tool,task})}
  switch(item.type){
   case 'agentMessage':
    // Some providers expose the lead's rebuild announcement, but no close
    // event. Never retire a new or already resumed worker in this turn.
    if(done&&id===leadId&&/^\s*(?:\*{1,2})?(?:new|fresh) (?:crew|team) (?:for|on|to)\b/im.test(item.text||'')){
     for(const worker of priorCrew)retire(worker)
    }
    break
   case 'commandExecution':{
    const cmd=command(item)
    tool(cmd.tool,cmd.task)
    if(!done&&cmd.check==='test')testing(id,key,'Running tests')
    if(done&&cmd.check&&item.status!=='declined'&&(item.exitCode!=null||item.status==='failed')){
     const ok=item.status!=='failed'&&item.exitCode===0
     post(id,'build',{check:cmd.check,ok,label:cmd.check==='test'?'Tests':'Build'})
    }
    break
   }
   case 'fileChange':{
    const list=item.changes||[]
    tool('edit','Edit '+(list.length===1?file(list[0].path):'files'))
    if(done&&item.status==='completed')for(const change of list)post(id,'file',changes(change,cwd,previewRoot))
    break
   }
   case 'webSearch':tool('read','Search web');break
   case 'imageView':tool('read','View image');break
   case 'imageGeneration':tool('edit','Generate image');break
   case 'dynamicToolCall':case 'mcpToolCall':{
    const wait=/^(?:wait_?agents?|list_?agents)$/i.test(item.tool)
    const text=wait?'Checking crew progress':item.server==='larp_preview'&&previewTasks.get(item.tool)||'Use connected tool'
    tool(item.readOnlyHint?'read':'bash',text)
    if(!done&&item.server==='larp_preview'&&checks.has(item.tool))testing(id,key,checks.get(item.tool))
    if(done&&item.status==='completed'&&item.server==='larp_preview')preview(id,item)
    break
   }
   case 'collabAgentToolCall':
    if(done&&item.status==='completed')collab(id,item)
    break
   case 'subAgentActivity':{
    if(!first||!item.agentThreadId)break
    const target=idFor(item.agentThreadId)
    if(item.kind==='started'||item.kind==='interacted'){
     join(target,id,file(item.agentPath))
     handoff(id,target,item.kind==='started'?'Delegate task':'Follow up')
    }else if(['closed','retired','shutdown','interrupted'].includes(item.kind))retire(target)
    else stop(target)
    break
   }
  }
  if(done&&tests.get(id)?.has(key))testing(id,key)
 }
 function accept(method,p={}){
  if(method==='thread/started'){
   const thread=p.thread,spawn=(thread?.source?.subAgent||thread?.source?.subagent)?.thread_spawn
   const parent=thread?.parentThreadId||spawn?.parent_thread_id
   if(!thread?.id)return
   if(!parent||thread.id===rootId){rootId??=thread.id;return}
   rootId??=parent
   const from=idFor(parent),to=idFor(thread.id)
   if(!people.has(from))join(from)
   join(to,from,thread.agentNickname||spawn?.agent_nickname||file(spawn?.agent_path),thread.agentRole||spawn?.agent_role)
   handoff(from,to,'Delegate task')
   return
  }
  const thread=eventThread(method,p)
  if(!thread)return
  rootId??=thread
  const id=idFor(thread)
  if(method==='turn/started')join(id)
  else if(method==='turn/completed'){
   const status=p.turn?.status
   stop(id,status==='failed'?'Task failed':status==='interrupted'?'Interrupted':null)
  }else if(method==='thread/tokenUsage/updated'){
   if(!people.has(id))join(id)
   usage(id,p.tokenUsage)
  }else if(method==='item/started'||method==='item/completed'){
   if(!p.item?.id)return
   if(!people.has(id))join(id)
   itemUpdate(id,p.item,method==='item/completed')
  }else if(method==='error'&&!p.willRetry)stop(id,'Task failed')
  else if(method==='thread/status/changed'&&p.status?.type==='systemError')stop(id,'Session error')
  else if(method==='thread/closed')id===leadId?stop(id):retire(id)
 }
 return {accept,idFor,resetTurn(newCounts=false){
  if(newCounts)totals.clear()
  started.clear();completed.clear();tests.clear();waking.clear();primaryURL=undefined;previewURLs.clear()
  priorCrew.clear()
  for(const id of people.keys())if(id!==leadId&&!retired.has(id))priorCrew.add(id)
 }}
}
