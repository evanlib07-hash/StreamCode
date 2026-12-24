import {existsSync} from 'node:fs'
import {resolve} from 'node:path'

// Claude Code reports messages, hooks and task updates. Restate them as the
// notifications Codex sends, so one tracker draws the agents for both.
const preview='mcp__larp_preview__'

// List prices per million tokens: input, output, cache read. These only drive
// the on-screen meter. Subscription turns are not billed at these rates.
const rates=[
 [/(?:fable|mythos)-5-2/,8,40,.2],[/(?:fable|mythos)-5-1/,10,50,.25],[/fable|mythos/,10,50,1],
 [/opus-5-[56]/,4,20,.2],[/opus/,5,25,.5],
 [/sonnet-5-[56]/,2,10,.1],[/sonnet-5/,2,10,.2],[/sonnet/,3,15,.3],
 [/haiku-5/,.1,.5,.01],[/haiku/,1,5,.1]
]
const n=value=>Number.isFinite(value)&&value>0?value:0
function measure(model,usage){
 const [,inRate,outRate,readRate]=rates.find(([name])=>name.test(model||''))||rates[4]
 const fresh=n(usage.input_tokens),read=n(usage.cache_read_input_tokens),written=n(usage.cache_creation_input_tokens)
 const hour=Math.min(written,n(usage.cache_creation?.ephemeral_1h_input_tokens)),output=n(usage.output_tokens)
 const cost=(fresh*inRate+read*readRate+(written-hour)*inRate*1.25+hour*inRate*2+output*outRate)/1e6
 return {input:fresh+read+written,output,cost:usage.speed==='fast'?cost*2:cost}
}

// A worker is named by its area. Keep only what the agent label accepts.
function areaName(value){
 const text=String(value||'').replace(/[^\p{L}\p{N}_. -]+/gu,' ').replace(/\s+/g,' ').trim()
 if(text.length<=32)return text||'builder'
 return text.slice(0,33).replace(/\s+\S*$/,'').slice(0,32).trim()
}

const hunks=patch=>patch.map(h=>'@@ -'+h.oldStart+','+h.oldLines+' +'+h.newStart+','+h.newLines+' @@\n'+h.lines.join('\n')).join('\n')
const signed=(sign,text)=>String(text??'').replace(/\n$/,'').split('\n').map(line=>sign+line).join('\n')
export function claudeChanges(tool,input,cwd,done){
 if(typeof input?.file_path!=='string')return []
 const path=resolve(cwd,input.file_path)
 if(done?.structuredPatch?.length)return [{path,kind:{type:'update'},diff:hunks(done.structuredPatch)}]
 if(tool==='Write'){
  const type=(done?done.type==='create':!existsSync(path))?'add':'update',text=String(input.content??'')
  // An identical rewrite reports an existing file without any hunks.
  return [{path,kind:{type},diff:type==='add'?text:done?'':signed('+',text)}]
 }
 return [{path,kind:{type:'update'},diff:[input.old_string&&signed('-',input.old_string),input.new_string&&signed('+',input.new_string)].filter(Boolean).join('\n')}]
}

function startItem(id,tool,input,cwd){
 if(tool.startsWith(preview))return {id,type:'mcpToolCall',server:'larp_preview',tool:tool.slice(preview.length)}
 if(tool==='Edit'||tool==='Write')return {id,type:'fileChange',changes:claudeChanges(tool,input,cwd)}
 if(tool==='Bash')return {id,type:'commandExecution',command:String(input.command||'')}
 if(tool==='Read')return {id,type:'commandExecution',commandActions:[{type:'read',path:input.file_path}]}
 if(tool==='Grep')return {id,type:'commandExecution',commandActions:[{type:'search'}]}
 if(tool==='Glob')return {id,type:'commandExecution',commandActions:[{type:'listFiles'}]}
 if(tool==='WebSearch')return {id,type:'webSearch'}
}

export function claudeEvents({root,cwd,emit,prior}){
 const items=new Map(),areas=new Map(),workers=new Map(),tasks=new Map(),active=new Set(),usage=new Map()
 let window,spent
 const threadFor=parent=>parent?spawn(parent):root
 function spawn(toolUse,parent=root){
  if(workers.has(toolUse))return workers.get(toolUse)
  const area=areas.get(toolUse)||{name:'builder',parent}
  const base=root+'/'+area.name.toLowerCase()
  let thread=base
  // The same area keeps its avatar on a later turn. Parallel twins do not.
  for(let i=2;active.has(thread);i++)thread=base+'-'+i
  workers.set(toolUse,thread);active.add(thread)
  emit('thread/started',{thread:{id:thread,parentThreadId:area.parent,agentNickname:area.name,agentRole:'Worker'}})
  return thread
 }
 function finish(thread,status){
  if(!active.delete(thread))return
  emit('turn/completed',{threadId:thread,turn:{status}})
 }
 function complete(id,fields){
  const entry=items.get(id)
  if(!entry)return
  items.delete(id)
  emit('item/completed',{threadId:entry.thread,item:{...entry.item,status:'completed',...fields}})
 }
 // Every content block repeats its message's usage. Count each message once,
 // using the largest output count reported for it.
 function spend(thread,id,model,raw){
  if(!raw)return
  const total=usage.get(thread)||{input:0,output:0,cost:0,last:{input:0,output:0,cost:0}}
  if(total.id!==id){
   for(const key of ['input','output','cost'])total[key]+=total.last[key]
   total.last={input:0,output:0,cost:0};total.id=id
  }
  if(model)total.model=model
  // Final counts omit details such as the cache lifetime. Keep the earlier ones.
  const merged={...total.last.raw,...raw},next=measure(total.model,merged)
  if(next.output<total.last.output)return
  total.last={...next,raw:merged};usage.set(thread,total)
  report(thread,next.input+next.output)
 }
 function report(thread,context){
  const {input,output,cost,last,model}=usage.get(thread)
  emit('thread/tokenUsage/updated',{threadId:thread,model,tokenUsage:{
   total:{inputTokens:input+last.input,outputTokens:output+last.output,cost:cost+last.cost},
   ...(window&&context&&{modelContextWindow:window,last:{totalTokens:context}})
  }})
 }
 // Worker messages carry an early output count. The result has final totals,
 // so add what was missed to the lead rather than understate the session.
 function settle(models){
  if(!models)return
  const final={input:0,output:0,cost:0}
  for(const m of Object.values(models)){
   final.input+=n(m.inputTokens)+n(m.cacheReadInputTokens)+n(m.cacheCreationInputTokens)
   final.output+=n(m.outputTokens);final.cost+=n(m.costUSD)
  }
  spent=final
  const lead=usage.get(root)
  if(!lead)return
  // A resumed session reports every turn so far, including ones already shown.
  if(prior)for(const key of ['input','output','cost']){
   const seen=[...usage.values()].reduce((sum,u)=>sum+u[key]+u.last[key],0)
   lead[key]+=Math.max(0,final[key]-n(prior[key])-seen)
  }
  window=n(models[lead.model]?.contextWindow)||window
  report(root,lead.last.input+lead.last.output)
 }
 function message(m){
  if(m.type==='stream_event'){
   if(m.event.type!=='message_delta')return
   const thread=threadFor(m.parent_tool_use_id)
   spend(thread,usage.get(thread)?.id,null,m.event.usage)
   return
  }
  if(m.type==='assistant'){
   const thread=threadFor(m.parent_tool_use_id)
   spend(thread,m.message.id,m.message.model,m.message.usage)
   for(const part of m.message.content){
    if(part.type!=='tool_use')continue
    if(part.name==='Agent'){areas.set(part.id,{name:areaName(part.input.description),parent:thread});continue}
    const item=startItem(part.id,part.name,part.input||{},cwd)
    if(!item)continue
    items.set(part.id,{thread,item,tool:part.name,input:part.input||{}})
    emit('item/started',{threadId:thread,item})
   }
   return
  }
  if(m.type==='user'&&Array.isArray(m.message?.content)){
   for(const part of m.message.content){
    if(part.type!=='tool_result'||!part.is_error)continue
    const text=typeof part.content==='string'?part.content:part.content?.map(c=>c.text||'').join('\n')||''
    const code=text.match(/^(?:Error: )?Exit code (\d+)/)?.[1]
    complete(part.tool_use_id,code?{status:'failed',exitCode:Number(code)}:{status:items.get(part.tool_use_id)?.item.type==='commandExecution'?'declined':'failed'})
   }
   return
  }
  if(m.type==='system'&&m.subtype==='task_started'&&areas.has(m.tool_use_id))tasks.set(m.task_id,spawn(m.tool_use_id))
  if(m.type==='system'&&m.subtype==='task_notification'&&tasks.has(m.task_id))
   finish(tasks.get(m.task_id),m.status==='completed'?'completed':m.status==='failed'?'failed':'interrupted')
  if(m.type==='result')settle(m.modelUsage)
 }
 // The PostToolUse hook has results for workers as well as the lead.
 function toolDone({tool_name:tool,tool_use_id:id,tool_response:result},structured){
  if(tool==='Agent'){
   if(workers.has(id))spend(workers.get(id),'final:'+id,result?.resolvedModel,result?.usage)
   return
  }
  const entry=items.get(id)
  if(!entry)return
  if(entry.item.type==='fileChange')complete(id,{changes:claudeChanges(tool,entry.input,cwd,result||{})})
  else if(entry.item.type==='mcpToolCall')complete(id,structured?{result:{structuredContent:structured}}:{})
  else complete(id,tool==='Bash'&&!result?.interrupted?{exitCode:0}:{})
 }
 function end(status){
  for(const thread of [...active])finish(thread,status==='completed'?'completed':'interrupted')
  emit('turn/completed',{threadId:root,turn:{status}})
 }
 return {message,toolDone,end,agentThread:id=>tasks.get(id)||root,spent:()=>spent}
}
