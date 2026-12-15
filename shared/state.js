import {conversation} from './chat.js'
import {updateTask,taskLine} from './stream-stats.js'
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export const ease=n=>1-(1-clamp(n))**3
export function timeline(events,images,duration=1200,live=false){
 let units,features,beats,history,raw,prompt,build,snapshot,prev,total,cursor,shipped,usage,chat,previousTime
 const scripted=!live&&events.some(e=>e.kind==='snapshot'&&e.src==='/city/0.svg')
 function reset(){
  chat=conversation(scripted)
  units=new Map();features=new Map();beats=[];history=[0];raw=[];prompt='';build=snapshot=prev=null
  total={input:0,output:0,cost:0};cursor=0;shipped=false;usage=[]
 }
 reset()
 function apply(e){
  chat.accept(e)
  const {t,id,kind}=e
  let u=units.get(id)
  const beat=(kind,label)=>beats.push({kind,label,id:id||'',t})
  if(kind==='spawn'){
   u={input:0,output:0,cost:0,fill:0,edits:0,errors:0,files:0,landed:0,...u,...e,born:t,changed:t,tool:'',status:'active'}
   units.set(id,u);beat(kind,u.name+' joined')
  }
  if(kind==='prompt'){prompt=e.text;beat(kind,prompt)}
  if(kind==='build'){
   build=e
   if(u&&!e.ok)u.errors++
   shipped=e.ok&&features.size>0&&[...features.values()].every(f=>f.progress===1)
   beat(shipped?'ship':e.ok?'pass':'fail',e.label)
  }
  if(kind==='snapshot'){prev=snapshot;snapshot=e}
  if(kind==='feature'){
   if(e.progress===1&&features.get(e.feature)?.progress!==1){beat('land',e.feature);if(u)u.landed++}
   features.set(e.feature,e)
  }
  if(kind==='usage'){
   if(Math.floor(e.total.cost/100)>Math.floor(total.cost/100))beat('cost','$'+100*Math.floor(e.total.cost/100))
   total=e.total;history.push(total.cost);usage.push(e)
   if(u) Object.assign(u,e.agent)
  }
  if(!u)return
  updateTask(u,e,t,units.get(e.to))
  if(kind==='context')u.fill=e.fill
  if(kind==='tool'){u.tool=e.tool;u.changed=t;if(e.tool==='edit')u.edits++}
  if(kind==='file')u.files++
  if(kind==='handoff')beat(kind,u.name+' → '+(units.get(e.to)?.name||e.to))
  if(kind==='crash'){u.status='crashed';u.task=e.reason||'Crashed';u.errors++;beat(kind,u.name+' offline')}
  if(kind==='finish'){u.status='done';u.task='Complete';beat(kind,u.name+' done')}
  if(kind==='retire'){u.status='retired';beat(kind,u.name+' left')}
 }
 return function frame(t,speed=10,now=t/speed){
  if(t<previousTime)reset()
  previousTime=t
  while(cursor<events.length&&events[cursor].t<=t){
   const e=events[cursor++];raw.push(e);apply(e)
  }
  const agents=[...units.values()].map(a=>({...a,task:taskLine(a,t)})), sum={...total}
  let rate=0
  for(let i=usage.length-1;i>=0;i--){
   const e=usage[i],age=t-e.t
   if(age>Math.max(30,speed))break
   if(age<30)rate+=e.cost*2
   if(age<.42*speed){
    const u=agents.find(a=>a.id===e.id), k=1-ease(age/(.42*speed))
    for(const key of ['input','output','cost']){sum[key]-=e[key]*k;if(u)u[key]-=e[key]*k}
   }
  }
  for(const a of [...agents,sum]){a.input=Math.max(0,Math.round(a.input));a.output=Math.max(0,Math.round(a.output));a.tokens=a.input+a.output;a.cost=Math.max(0,a.cost)}
  const fs=[...features.values()],bs=beats.slice(-24).map(b=>({...b,age:(t-b.t)/speed})).reverse()
  return {t,speed,now,duration,live,agents,chat:chat.read(t),total:sum,rate,history:history.slice(-100),raw:raw.slice(-100),prompt,features:fs,progress:fs.reduce((s,f)=>s+f.progress,0)/(fs.length||1),build,snapshot,shipped,product:images.get(snapshot?.src)||null,previous:images.get(prev?.src)||null,beats:bs,beat:bs.find(b=>b.age<2.6&&!['finish','prompt','handoff'].includes(b.kind))||bs.find(b=>b.age<2.6)||null}
 }
}
