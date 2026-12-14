// A projection of reported session events. All times are seconds on the session clock.
const palette=['#74e8ff','#68fbb4','#ff79c5','#ffc764','#a994ff','#ff8657','#4fb6ff','#e2ff6c']
const count=value=>Number.isSafeInteger(value)&&value>=0?value:0
const seconds=t=>Number.isFinite(t)?Math.max(0,t):0
const validColor=value=>/^#[0-9a-f]{6}$/i.test(value)

// Standard short-context USD per million input/output tokens (2026-12-14).
// https://developers.openai.com/api/docs/pricing.md
// Estimated only. The stream does not distinguish cache hits or service tiers.
// Unknown models and simulations use the standard GPT-5.4 estimate.
const rates=new Map([
 ['gpt-6.3-astra',[8,40]],['gpt-6.2-astra',[8,40]],['gpt-6-astra',[10,50]],
 ['gpt-6.2-sol',[2,10]],['gpt-6.1-sol',[2,10]],['gpt-6-sol',[2,10]],
 ['gpt-6.1-terra',[1,5]],['gpt-6-luna',[.1,.5]],
 ['gpt-5.4',[2.5,15]],['gpt-5.4-mini',[0.75,4.5]],
 ['gpt-5.3-codex',[1.75,14]],['gpt-5.2',[1.75,14]],['gpt-5.5',[5,30]]
])

// Normalized feeds include both deltas and running counters. Prefer the counters to
// handle retries without re-adding a delta. Raw fixtures may contain deltas alone.
function updateTokens(agent,stats,e){
 const {input,output}=stats
 for(const key of ['input','output']){
  const old=agent[key],absolute=e.agent?.[key],overall=e.total?.[key]
  if(Number.isSafeInteger(absolute))agent[key]=Math.max(old,absolute)
  else if(Number.isSafeInteger(overall))agent[key]+=Math.max(0,overall-stats[key])
  else agent[key]+=count(e[key])
  stats[key]=Number.isSafeInteger(overall)?Math.max(stats[key],overall):stats[key]+agent[key]-old
 }
 const [inRate,outRate]=rates.get(e.model)||rates.get('gpt-5.4')
 if(e.total?.cost>0)stats.cost=Math.max(stats.cost,e.total.cost)
 else if(stats.input!==input||stats.output!==output){
  if(e.cost>0)stats.cost+=e.cost
  else{
   stats.estimated=true
   stats.cost+=((stats.input-input)*inRate+(stats.output-output)*outRate)/1e6
  }
 }
 agent.total=agent.input+agent.output
 stats.total=stats.input+stats.output
 if(stats.total!==stats.history.at(-1))stats.history.push(stats.total)
}

export function streamStats(events=[],now,running=true){
 const stats={cost:0,estimated:false,agents:[],input:0,output:0,total:0,active:0,finished:0,failed:0,spawned:0,
  tools:0,edits:0,files:0,added:0,removed:0,elapsed:0,build:null,history:[0]}
 const limit=Number.isFinite(now)?seconds(now):Infinity
 const rows=new Map(),files=new Set(),colors=new Set()
 let lead=null,last=0
 for(const e of events){
  const time=seconds(e.t)
  if(time>limit)continue
  last=Math.max(time,last)
  const {id,kind}=e
  if(kind==='build')stats.build={id,t:time,ok:e.ok,check:e.check,label:e.label}
  if(!id)continue
  let row=rows.get(id)
  if(kind==='spawn'){
   if(id==='lead'||(!lead&&(e.parent===null||e.role?.toLowerCase()==='lead')))lead=id
   if(!row){
    let color=validColor(e.color)?e.color.toLowerCase():palette[rows.size]
    if(!color||colors.has(color))color=palette.find(c=>!colors.has(c))
    for(let j=0;!color||colors.has(color);j++){
     const hue=(rows.size+j)*2.39996
     color='#'+[0,2,4].map(k=>Math.round(175+78*Math.cos(hue+k*Math.PI/3)).toString(16)).join('')
    }
    colors.add(color)
    const agent={id,name:e.name||id,role:e.role||(lead===id?'Lead':'Worker'),parent:e.parent??null,
     status:'active',task:'',input:0,output:0,total:0,tools:0,edits:0,files:0,added:0,removed:0,
     fill:null,started:time,ended:null,elapsed:0,color}
    row={agent,files:new Set(),opened:time}
    rows.set(id,row)
   }else{
    const a=row.agent
    if(a.status!=='active'){
     row.opened=time;a.ended=null;a.status='active';a.task=''
    }
    if(e.name)a.name=e.name
    if(e.role)a.role=e.role
    if(e.parent)a.parent=e.parent
   }
  }
  // A reference to another thread is not evidence that a new agent has started.
  if(!row)continue
  const a=row.agent
  if(kind==='usage')updateTokens(a,stats,e)
  if(kind==='context'&&Number.isFinite(e.fill))a.fill=Math.min(1,Math.max(0,e.fill))
  if(kind==='tool'){
   stats.tools++;a.tools++
   a.task=e.task||e.tool
  }
  if(kind==='handoff'){
   const target=rows.get(e.to)?.agent
   if(target)a.task=(e.task||'Handoff')+' → '+target.name
  }
  if(kind==='file'){
   const key=e.fileId||e.path
   if(key){files.add(key);row.files.add(key)}
   stats.edits++;a.edits++
   for(const field of ['added','removed']){
    const n=count(e[field])
    a[field]+=n;stats[field]+=n
   }
  }
  if((kind==='finish'||kind==='crash')&&a.status==='active'){
   a.elapsed+=Math.max(0,time-row.opened)
   a.ended=time
   a.status=kind==='finish'?'done':'crashed'
   if(e.reason)a.task=e.reason
  }
 }
 stats.elapsed=running&&limit!==Infinity?limit:last
 stats.files=files.size
 for(const {agent:a,opened,files:paths} of rows.values()){
  a.files=paths.size
  if(a.status==='active')a.elapsed+=Math.max(0,stats.elapsed-opened)
  if(a.id===lead){
   a.parent=null
   stats.agents.unshift(a)
  }else{
   stats.agents.push(a)
   stats.spawned++
   if(a.status==='active')stats.active++
   else if(a.status==='done')stats.finished++
   else stats.failed++
  }
 }
 return stats
}
