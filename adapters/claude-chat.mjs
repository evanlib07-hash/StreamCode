import {randomUUID} from 'node:crypto'
import {claudeBinary,claudeSubscription} from './claude-code.mjs'
import {claudeEvents,claudeChanges} from './claude-events.mjs'
import {previewTools} from './preview-tools.mjs'

const readTools=['Read','Glob','Grep','WebSearch','Agent']
const writeTools=['Edit','Write','Bash']
const previewServer='mcp__larp_preview'
const permissionModes={read:'default',edit:'acceptEdits',auto:'auto',full:'default'}
const leadNotes=[
 'Start subagents with the Agent tool and subagent_type "builder". Put several Agent calls in one message to run them in parallel. Set each description to a one or two word name for its area, such as "physics" or "menu". Viewers see that name on the agent, so reuse it when the same area continues later.',
 'A builder does not see this conversation. Its prompt needs the absolute project folder, the files it owns, the module contract it must follow, the preview folder and what to ship.'
].join('\n')
const builderNotes='You own one area of a larger project. The lead gives you your files and the preview folder. Edit only your files, finish your part, then report briefly what you built and anything the lead must connect.\n\n'
const notice='Use the preceding transcript as conversation context. Answer the final user request.'

// Claude Code marks the models it keeps out of its main list as overflow. Follow
// that, so the choices here change with Claude Code instead of with this app.
export function claudeModelList(models){
 const current=models.filter(m=>m.value&&!m.overflow)
 return models.filter(m=>m.value).map(m=>({
  id:m.value,name:m.value==='default'?current.find(other=>other!==m&&other.resolvedModel&&other.resolvedModel===m.resolvedModel)?.displayName||'':m.displayName||m.value,
  efforts:m.supportedEffortLevels||[],fast:!!m.supportsFastMode,auto:!!m.supportsAutoMode,older:!!m.overflow
 }))
}

// Opens Claude Code without a prompt to ask about the account. Uses no tokens.
async function askClaude(cwd,question){
 const binary=claudeBinary()
 await claudeSubscription(binary)
 const {query}=await import('@anthropic-ai/claude-agent-sdk')
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),10000)
 async function* noPrompt(){
  if(!controller.signal.aborted)await new Promise(resolve=>controller.signal.addEventListener('abort',resolve,{once:true}))
 }
 const session=query({prompt:noPrompt(),options:{
  cwd,pathToClaudeCodeExecutable:binary,abortController:controller,
  persistSession:false,tools:[],settingSources:[],strictMcpConfig:true
 }})
 try{return await question(session)}
 finally{controller.abort();session.close();clearTimeout(timer)}
}
export const listClaudeModels=cwd=>askClaude(cwd,async session=>claudeModelList(await session.supportedModels()))

// Use the same shape as Codex limits. The SDK calls this reading experimental,
// so anything missing or renamed simply shows no usage.
export function claudeLimits(usage){
 const window=(value,mins,name)=>{
  if(!Number.isFinite(value?.utilization))return null
  const resets=Date.parse(value.resets_at)
  return {usedPercent:value.utilization,windowDurationMins:mins,...(name&&{name}),...(resets&&{resetsAt:resets/1000})}
 }
 const limits=usage?.rate_limits_available&&usage.rate_limits
 if(!limits)return null
 const primary=window(limits.five_hour,300),secondary=window(limits.seven_day,10080)
 const scoped=(Array.isArray(limits.model_scoped)?limits.model_scoped:[]).map(m=>window(m,10080,String(m.display_name||'').slice(0,30)+' weekly')).filter(Boolean).slice(0,4)
 return primary||secondary||scoped.length?{primary,secondary,scoped}:null
}
export const readClaudeUsage=cwd=>askClaude(cwd,async session=>
 claudeLimits(await session.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET?.({skipBehaviors:true})))

function userMessage(input,history){
 const content=[]
 if(history)content.push({type:'text',text:notice+'\n\n'+history})
 for(const part of input){
  if(part.type==='text')content.push({type:'text',text:part.text})
  if(part.type==='image'){
   const [head,data]=part.url.split(',')
   content.push({type:'image',source:{type:'base64',media_type:head.slice(5,-7),data}})
  }
 }
 return {type:'user',message:{role:'user',content},parent_tool_use_id:null,session_id:'',uuid:randomUUID()}
}

// The SDK talks to an in-process server through this transport. Results keep
// the preview's stop key and local paths here instead of showing them to Claude.
function previewConnection(answer,results){
 return {async connect(transport){
  transport.onmessage=async request=>{
   const reply=await answer(request)
   if(!reply)return
   const {structuredContent,...shown}=reply.result||{}
   if(structuredContent){
    results.set(request.params._meta?.['claudecode/toolUseId'],structuredContent)
    reply.result=shown
   }
   await transport.send(reply)
  }
  await transport.start?.()
 },async close(){}}
}

function environment(){
 // Orca's session variables would send work to agents this app cannot show.
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^(?:ORCA_|CLAUDECODE$)/i.test(key)))
 return {...env,CLAUDE_CODE_DISABLE_BACKGROUND_TASKS:'1'}
}

export async function runClaudeChat(options){
 const {cwd,history,recent=history,input,controller,mode,model,effort,fast,approve,onText,session,spent,onSession,
  onEvent=()=>{},onSteer=()=>{},guide='',root='claude',preview=previewTools(),load=()=>import('@anthropic-ai/claude-agent-sdk'),
  binary}=options
 const program=binary||claudeBinary()
 if(!binary)await claudeSubscription(program)
 if(controller.signal.aborted)return
 const {query}=await load()
 const tools=mode==='read'?readTools:[...readTools,...writeTools]
 const events=claudeEvents({root,cwd,emit:onEvent,prior:session?spent:{}}),results=new Map()
 const pending=[userMessage(input,session?recent:history)],unread=new Set()
 let wake,closed=false,started=false,tracked=false,finished=false,block=0,partial=''
 async function* prompt(){
  while(true){
   while(pending.length)yield pending.shift()
   if(closed)return
   await new Promise(resolve=>{wake=resolve})
  }
 }
 const close=()=>{closed=true;onSteer(null);wake?.()}
 controller.signal.addEventListener('abort',close,{once:true})
 const messages=query({prompt:prompt(),options:{
  pathToClaudeCodeExecutable:program,cwd,abortController:controller,model:model||undefined,
  effort:effort||undefined,settings:{fastMode:fast===true},env:environment(),
  resume:session||undefined,includePartialMessages:true,settingSources:[],strictMcpConfig:true,
  systemPrompt:{type:'preset',preset:'claude_code',append:[guide,leadNotes].filter(Boolean).join('\n')},
  agents:{builder:{description:'Builds one area of the project in its own files, in parallel with other builders.',
   prompt:builderNotes+guide,model:'inherit',disallowedTools:['Agent']}},
  mcpServers:{larp_preview:{type:'sdk',name:'larp_preview',instance:previewConnection(preview,results),alwaysLoad:true}},
  tools,allowedTools:[...readTools,previewServer],permissionMode:permissionModes[mode]||'default',
  // Commands stay inside the project without a prompt, as they do in Codex.
  // Where no sandbox is available, Claude Code asks before each command.
  ...(mode!=='full'&&mode!=='read'&&process.platform!=='win32'&&{sandbox:{enabled:true,failIfUnavailable:false,autoAllowBashIfSandboxed:true}}),
  hooks:{
   ...(mode==='full'&&{PreToolUse:[{hooks:[async event=>tools.includes(event.tool_name)?
    {hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:'allow'}}:{}]}]}),
   PostToolUse:[{hooks:[async event=>{
    events.toolDone(event,results.get(event.tool_use_id))
    results.delete(event.tool_use_id)
    return {}
   }]}]
  },
  canUseTool:async(name,args,{signal,agentID})=>{
   const known=tools.includes(name)||name==='SandboxNetworkAccess'
   const allow=known&&await approve(name,args,signal,{thread:events.agentThread(agentID),changes:claudeChanges(name,args,cwd)})
   return allow?{behavior:'allow',updatedInput:args}:{behavior:'deny',message:'This tool call was not approved in Stream Code.'}
  }
 }})
 onEvent('turn/started',{threadId:root,turn:{}})
 onSteer(parts=>{
  if(closed)return false
  const message=userMessage(parts)
  message.priority='next'
  pending.push(message);unread.add(message.uuid);wake?.()
  return true
 })
 try{
  for await(const message of messages){
   if(message.type==='system'&&message.subtype==='init')onSession?.(message.session_id)
   // A steer read during this turn is part of its answer. One that arrives
   // too late runs as another turn, so keep the connection open for it.
   if(message.type==='command_lifecycle'){
    tracked=true
    if(message.state!=='queued')unread.delete(message.command_uuid)
   }
   events.message(message)
   const lead=!message.parent_tool_use_id
   if(lead&&message.type==='stream_event'&&message.event.type==='content_block_delta'&&message.event.delta.type==='text_delta'){
    started=true;partial+=message.event.delta.text
    onText(partial,block)
   }
   if(lead&&message.type==='assistant'){
    started=true
    const text=message.message.content.filter(item=>item.type==='text').map(item=>item.text).join('')
    if(text){
     onText(text,block++);partial=''
     onEvent('item/completed',{threadId:root,item:{id:message.uuid,type:'agentMessage',text}})
    }
   }
   if(message.type==='result'){
    if(message.is_error)throw Error(message.errors?.filter(Boolean).join('\n')||message.result||'Claude Code could not complete this turn.')
    if(!block&&!partial&&message.result)onText(message.result,block++)
    onSession?.(message.session_id,events.spent())
    finished=!tracked||!unread.size
    if(finished)close()
   }
  }
  if(!finished&&!controller.signal.aborted)throw Error('Claude Code disconnected before finishing the turn.')
  events.end(controller.signal.aborted?'interrupted':'completed')
 }catch(error){
  close()
  if(controller.signal.aborted){events.end('interrupted');return}
  // Claude Code removes old sessions. Fall back to the saved conversation.
  if(session&&!started&&/No conversation found/i.test(error.message))return runClaudeChat({...options,session:undefined,spent:undefined})
  events.end('failed')
  throw error
 }finally{
  controller.signal.removeEventListener('abort',close)
  messages.close?.()
 }
}
