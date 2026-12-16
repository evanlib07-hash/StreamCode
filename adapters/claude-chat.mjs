import {claudeBinary,claudeSubscription} from './claude-code.mjs'

const readTools=['Read','Glob','Grep']
const writeTools=['Edit','Write','Bash']
const notice='Use the preceding transcript as conversation context. Answer the final user request.'

export async function listClaudeModels(cwd){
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
 try{
  return (await session.supportedModels()).filter(m=>m.value).map(m=>({
   id:m.value,name:m.displayName||m.value,
   efforts:m.supportedEffortLevels||[],fast:!!m.supportsFastMode
  }))
 }finally{
  controller.abort();session.close();clearTimeout(timer)
 }
}

export async function runClaudeChat({cwd,history,input,controller,mode,model,effort,fast,approve,onText}){
 const binary=claudeBinary()
 await claudeSubscription(binary)
 if(controller.signal.aborted)return
 const {query}=await import('@anthropic-ai/claude-agent-sdk')
 const tools=mode==='read'?readTools:[...readTools,...writeTools]
 const approved=new Set()
 const content=[]
 if(history)content.push({type:'text',text:notice+'\n\n'+history})
 for(const part of input){
  if(part.type==='text')content.push({type:'text',text:part.text})
  if(part.type==='image'){
   const [head,data]=part.url.split(',')
   content.push({type:'image',source:{type:'base64',media_type:head.slice(5,-7),data}})
  }
 }
 async function* prompt(){
  yield {type:'user',message:{role:'user',content},parent_tool_use_id:null,session_id:''}
 }
 let full='',partial='',finished=false
 const messages=query({prompt:prompt(),options:{
  pathToClaudeCodeExecutable:binary,cwd,abortController:controller,model:model||undefined,
  effort:effort||undefined,settings:{fastMode:fast===true},
  persistSession:false,includePartialMessages:true,settingSources:[],strictMcpConfig:true,
  tools,allowedTools:readTools,permissionMode:'default',
  hooks:{PreToolUse:[{timeout:300,hooks:[async(event,id,{signal})=>{
   const name=event.tool_name
   const allow=tools.includes(name)&&(readTools.includes(name)||mode==='full'||await approve(name,event.tool_input,signal))
   if(allow&&id)approved.add(id)
   return {hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:allow?'allow':'deny'}}
  }]}]},
  canUseTool:async(name,input,{toolUseID})=>tools.includes(name)&&approved.has(toolUseID)?
   {behavior:'allow',updatedInput:input}:{behavior:'deny',message:'This tool call was not approved in Stream Code.'}
 }})
 for await(const message of messages){
  if(message.type==='stream_event'&&message.event.type==='content_block_delta'&&message.event.delta.type==='text_delta'){
   partial+=message.event.delta.text
   onText([full,partial].filter(Boolean).join('\n\n'))
  }
  if(message.type==='assistant'){
   const text=message.message.content.filter(item=>item.type==='text').map(item=>item.text).join('')
   if(text){
    full=[full,text].filter(Boolean).join('\n\n')
    partial=''
    onText(full)
   }
  }
  if(message.type==='result'){
   if(message.is_error)throw Error(message.errors?.filter(Boolean).join('\n')||message.result||'Claude Code could not complete this turn.')
   if(!full&&!partial&&message.result)onText(message.result)
   finished=true
  }
 }
 if(!finished&&!controller.signal.aborted)throw Error('Claude Code disconnected before finishing the turn.')
}
