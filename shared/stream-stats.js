// A projection of reported session events. All times are seconds on the session clock.
const palette=['#74e8ff','#68fbb4','#ff79c5','#ffc764','#a994ff','#ff8657','#4fb6ff','#e2ff6c']
const count=value=>Number.isSafeInteger(value)&&value>=0?value:0
const seconds=t=>Number.isFinite(t)?Math.max(0,t):0
const validColor=value=>/^#[0-9a-f]{6}$/i.test(value)

// Shared by the live table and the event timeline. A task is a display
// label, never the command, private handoff prompt or a literal file path.
function words(value){
 const text=String(value||'').replace(/[\s\p{Cc}\p{Cf}]+/gu,' ').trim()
 if(/^(?:working|joining|delegate task|follow up)[.…! ]*$/i.test(text))return ''
 if(/[\\/]|\[(?:local path|email|REDACTED)\]|\b\S+\.[a-z0-9]{1,8}\b/i.test(text))return ''
 const letters=Array.from(text)
 if(letters.length<=40)return text
 const cut=letters.slice(0,39).join('')
 const boundary=letters[39]===' '?cut:cut.replace(/\s+\S*$/,'')
 return (boundary||cut).trimEnd()+'…'
}
function editLabel(path){
 const stem=String(path||'').split(/[\\/]/).at(-1).split('.')[0]
 const feature=stem.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').trim().toLowerCase()
 if(!/^[\p{L}\p{N} ]{1,30}$/u.test(feature))return 'Editing the code'
 const name={index:'the page',style:'the layout',styles:'the layout',main:'the main logic',app:'the app'}[feature]
 return 'Editing '+(typeof name==='string'?name:feature)
}
function toolLabel(e){
 const text=words(e.task)
 if(e.tool==='edit'&&/^edit\s+\S+\.\w+$/i.test(e.task))return editLabel(e.task.slice(5))
 if(e.tool==='read'&&(!text||/^read /i.test(text)))return 'Reading the code'
 if(e.tool==='test')return 'Running tests'
 if(e.tool==='bash'&&text==='Run command')return 'Running a command'
 if(text==='Run build')return 'Building the project'
 return text||({edit:'Editing the code',read:'Reading the code',bash:'Running a command'}[e.tool])||'Checking the project'
}
export function updateTask(agent,e,time,target){
 if(e.kind==='spawn'){
  const role=words(agent.role).toLowerCase()
  const fallback=!agent.parent?'Planning the next step':role==='designer'?'Reviewing the design':
   role&&!/^(worker|coder|agent|default|explorer)$/.test(role)?'Planning '+role:'Reviewing the assignment'
  agent.assignment=words(e.task)||fallback
  agent.step=agent.action=agent.release=''
  agent.approval=agent.testing=false
 }else if(e.kind==='testing'){
  agent.testing=!!e.active&&agent.status==='active'
  agent.testNote=words(e.note)||'Testing the game'
 }else if(e.kind==='finish'||e.kind==='crash'||e.kind==='retire'){
  agent.testing=false
 }else if(e.kind==='assignment')agent.assignment=words(e.task)||agent.assignment
 else if(e.kind==='approval')agent.approval=e.active
 else if(e.kind==='handoff'){
  if(target&&e.task!=='Back on it')target.assignment=words(e.area)||words(e.task)||target.assignment
  agent.action='Coordinating the crew'
 }else if(e.kind==='focus')agent.step=words(e.note)||'Updating the preview'
 else if(e.kind==='ship'){
  agent.step=''
  agent.release=words(e.note)||'Reviewing the new version'
 }else if(e.kind==='tool'||e.kind==='file'){
  if(e.task==='Preview test')return
  // Some providers omit the tool name. Keep the last meaningful step,
  // instead of replacing it with the provider's plumbing label.
  if(e.task==='Use connected tool'){
   agent.activityAt=time
   return
  }
  agent.release=''
  agent.action=e.kind==='file'?editLabel(e.path):toolLabel(e)
 }else if(!['build','preview','reload','shot','errors'].includes(e.kind))return
 agent.activityAt=time
}
export function taskLine(a,t){
 if(a.status!=='active')return a.status==='crashed'?'Task stopped':'Complete'
 if(a.approval)return 'Waiting for approval'
 if(a.testing)return a.testNote
 const seconds=Math.floor(t-a.activityAt)
 if(seconds>=20)return a.parent?'Waiting for the lead · '+seconds+'s':'Thinking… '+seconds+'s'
 return a.step||a.release||a.action||a.assignment||'Planning the next step'
}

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
 // Claude turns report a cost and Codex turns are estimated. A chat can mix
 // both, so add only what is new in the reported total.
 const reported=stats.reported||0,claude=e.provider==='claude'
 if(claude)stats.estimated=true
 if(e.total?.cost>reported){stats.cost+=e.total.cost-reported;stats.reported=e.total.cost}
 else if(!claude&&(stats.input!==input||stats.output!==output)){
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
 const stats={cost:0,estimated:false,agents:[],input:0,output:0,total:0,active:0,finished:0,failed:0,spawned:0,crewCount:0,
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
     if(a.status==='done'&&id!==lead)a.wokeAt=time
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
  updateTask(a,e,time,rows.get(e.to)?.agent)
  if(kind==='usage')updateTokens(a,stats,e)
  if(kind==='context'&&Number.isFinite(e.fill))a.fill=Math.min(1,Math.max(0,e.fill))
  if(kind==='tool'){
   stats.tools++;a.tools++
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
  if(kind==='spawn'&&e.resumed)a.wokeAt=time
  if((kind==='finish'||kind==='crash'||kind==='retire')&&a.status==='active'){
   a.elapsed+=Math.max(0,time-row.opened)
   a.ended=time
   a.status=kind==='finish'?'done':'crashed'
   if(e.reason)a.task=e.reason
  }
  if(kind==='retire'){a.status='retired';a.retiredAt=time}
 }
 stats.elapsed=running&&limit!==Infinity?limit:last
 stats.files=files.size
 for(const {agent:a,opened,files:paths} of rows.values()){
  a.files=paths.size
  a.task=taskLine(a,stats.elapsed)
  if(a.status==='active')a.elapsed+=Math.max(0,stats.elapsed-opened)
  if(a.id===lead){
   a.parent=null
   stats.agents.unshift(a)
  }else{
   stats.agents.push(a)
   stats.spawned++
   if(a.status!=='retired')stats.crewCount++
   if(a.status==='active')stats.active++
   else if(a.status==='done'||a.status==='retired')stats.finished++
   else stats.failed++
  }
 }
 return stats
}
