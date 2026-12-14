// A secondary index on the same sanitized event sequence as the OBS frame.
// Rebuilt on backward seeks so every widget agrees with the chat and the clock.
const shades=['#62d9fa','#63f394','#ffd166','#ff9f43','#ff6ac1','#ff6664','#c298ff']
const colorByRole={lead:'#e8eeed',map:'#57c7ff',vehicles:'#5af78e',npcs:'#ffd166',ui:'#ff6ac1',physics:'#ff9f43',audio:'#ff686a',lighting:'#c79cff'}
const verbs={read:'Read',edit:'Edit',test:'Test',bash:'Bash'}
const symbols={read:'r',edit:'e',test:'t',bash:'p'}
const short=s=>String(s||'').replace(/\s+/g,' ').trim()
export const amount=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e3?(n/1e3).toFixed(1)+'k':Math.round(n)+''
export function projection(events){
 const demo=events.some(e=>e.kind==='snapshot'&&e.src==='/city/0.svg')
 const demoChecks={ace:'world',rev:'drive',geo:'streets',zap:'gravity',pip:'pathing',lux:'hud',sol:'light',mix:'audio'}
 const demoTasks={'Teach ducks to jaywalk':'Teach ducks to cross','Spawn hot dog guy':'Spawn vendor'}
 let i,last,index,spend,recent,requests,calls,starts
 function reset(){
  eventsById.clear()
  i=0;index=new Map();spend=[];recent=[];requests=[];calls=0;starts=0
 }
 const eventsById=new Map()
 reset()
 function apply(e){
  const {id,t,kind}=e
  if(kind==='prompt'&&!e.text.includes('[REDACTED]')){
   requests.push({t,text:e.text,calls,starts});return
  }
  if(!index.has(id))index.set(id,{logs:[],usage:[],lane:[]})
  const row=index.get(id)
  const push=(text,letter,important=false)=>{
   const entry={id,t,text:short(text),important}
   row.logs.push(entry)
   if(row.logs.length>18)row.logs.shift()
   recent.push(entry);if(recent.length>20)recent.shift()
   if(letter)row.lane.push({t,letter})
  }
  if(kind==='spawn'){
   if(!row.joined){row.joined=true;if(e.parent)starts++}
   else push('Back online','p',true)
  }
  if(kind==='usage'){
   row.usage.push({t,n:e.input+e.output})
   spend.push({t,value:e.total.cost})
  }
  if(kind==='tool'){
   calls++
   const task=short(e.task),prefix=verbs[e.tool]||'Run'
   const check=demoChecks[id]
   if(demo&&check){
    const file=(eventsById.get(id)||check)+'.luau'
    const line={read:'Read '+file,edit:'Edit '+file,test:'Test '+check+'.spec',bash:'Bash rojo build'}
    push(line[e.tool]||task,symbols[e.tool])
   }else push(task.toLowerCase().startsWith(prefix.toLowerCase()+' ')?task:prefix+'  '+task,symbols[e.tool])
  }
  if(kind==='file'){
   const last=row.logs.at(-1)
   const msg='Edit '+(demo?e.path.split('/').at(-1):e.path)+' +'+e.added+' −'+e.removed
   if(last&&t-last.t<1&&/^Edit/i.test(last.text))last.text=msg
   else push(msg,'e')
  }
  if(kind==='handoff')push('To '+(eventsById.get(e.to)||e.to)+' · '+e.task,'p')
  if(kind==='build')push((e.ok?'✓ ':'!! ')+e.check+' · '+e.label,e.ok?'t':'x',true)
  if(kind==='finish')push('✓ Completed',null,true)
  if(kind==='crash')push('!! '+(e.reason||'Stopped'),'x',true)
 }
 return function project(f,selected){
  if(f.t<last)reset()
  last=f.t
  while(i<events.length&&events[i].t<=f.t){
   const e=events[i++]
   if(e.kind==='spawn')eventsById.set(e.id,e.role||e.name)
   apply(e)
  }
  const bin=4,groups=Math.floor(f.t/bin),windowSize=15
  let tps=0
  const agents=f.agents.map((a,j)=>{
   const row=index.get(a.id),lane=Array(72).fill(' '),series=Array(32).fill(0)
   for(let k=row.lane.length-1;k>=0;k--){
    const event=row.lane[k],pos=71-groups+Math.floor(event.t/bin)
    if(pos<0)break
    if(lane[pos]===' '||event.letter==='x')lane[pos]=event.letter
   }
   for(let k=row.usage.length-1;k>=0;k--){
    const event=row.usage[k],pos=31-groups+Math.floor(event.t/bin)
    if(pos<0)break
    if(f.t-event.t<windowSize)tps+=event.n/windowSize
    series[pos]+=event.n/bin
   }
   const role=short(a.role).toLowerCase()
   const label=role&&role!=='worker'&&f.agents.filter(u=>u.role===a.role).length===1?role:a.name.toLowerCase()
   const accent=colorByRole[role]||shades[j%shades.length]
   return {...a,task:demo&&Object.hasOwn(demoTasks,a.task)?demoTasks[a.task]:a.task,label,accent,logs:row.logs.map(entry=>entry.text),series,lane}
  })
  const chart=[0],begin=Math.min(0,spend[0]?.t||0),count=120
  for(let p=1,k=0;p<count;p++){
   const t=begin+(f.t-begin)*p/count
   while(k<spend.length&&spend[k].t<=t)k++
   chart.push(k?Math.min(f.total.cost,spend[k-1].value):0)
  }
  chart.push(f.total.cost)
  return {agents,selected,tps,chart,recent:recent.slice(-4),requests:requests.slice(-5),calls,starts,active:agents.filter(a=>a.status==='active').length}
 }
}
