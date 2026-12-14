// The replay has a script like the city illustrations. Every reply is keyed to
// an observed event. A live session uses only sanitized event descriptions.
const demo={
  'spawn:ace':[1,'I’ll split this up. Geo, take the map. Rev, take the cars.'],
  'spawn:geo':[2,'I’ll start with a few blocks by the water.'],
  'spawn:rev':[8,'Zap, can you handle physics? I’ll get the car moving.'],
  'spawn:zap':[12,'On it. I’ll keep the wheels on the ground.'],
  'spawn:lux':[28,'I’ll take the speedometer. Mix, can you do sound?'],
  'spawn:mix':[42,'Yep. Starting with the horn.'],
  'spawn:pip':[63,'I’ve got the pedestrians. And the duck.'],
  'pass:Street grid':'Streets are in. You can cross downtown now.',
  'handoff:Lay out the harbor':[10,'Geo, can you give the harbor a park?'],
  'task:Zone downtown':[20,'I’ll leave a strip of grass by the water.'],
  'pass:Harbor park':'The park is in. Take a look.',
  'handoff:Add street racing':'Rev, the streets are yours. Ready to race?',
  'task:Bounce test':'Trying the first jump now.',
  'task:Spawn hot dog guy':'The hot dog guy is at the park.',
  'pass:City blocks':'Downtown is built. The roads are all connected.',
  'finish:geo':'Map’s done. Handing it back to Ace.',
  'fail:Cars in orbit':'The car left the map. I’m checking gravity.',
  'crash:zap':'Physics stopped. The last build is still up.',
  'handoff:Rescue physics':[6,'Ace, can you bring Zap back?'],
  'task:Fix reverse gear':'I’ll check the wheels while we wait.',
  'fail:Wheel collider':'Build failed. The wheels are clipping through the road.',
  'return:zap':'I’m back. I found the gravity loop.',
  'handoff:Retry collisions':[18,'Zap, try the jump again.'],
  'pass:Gravity restored':'Landed on all four wheels this time.',
  'pass:Physics fixed':'The fix is in. Cars stay on the road.',
  'task:Route commuters':[27,'I’ll keep people off the race route, then.'],
  'pass:Drift cars':'You can drift around the whole block now.',
  'finish:rev':'The car is ready. I’ve sent Lux the speed data.',
  'handoff:Wire speedometer':'Lux, can you hook that up to the dial?',
  'pass:Collisions':'The brakes work. Using them is up to you.',
  'finish:zap':'Physics checks passed. Back to you, Rev.',
  'pass:Crowds':'The crossing is full. Good luck getting through.',
  'finish:pip':'Crowds are done. The mayor made it across.',
  'handoff:Cue final lap':'Mix, can you cue the music on the final lap?',
  'pass:Race HUD':'Speed and position are on screen now.',
  'pass:City radio':'The radio’s in. Listen for the last lap.',
  'finish:mix':'Sound check done.',
  'task:Polish the sun':[277,'I’ll warm up the light over the harbor.'],
  'pass:Golden hour':'Golden hour is live. That’s your thumbnail.',
  'pass:City Rush live':'City Rush is live. You can drive now.',
}
export function conversation(scripted=false){
 const people=new Map(),lastTask=new Map(),queue=[],sent=[],branches=new Map()
 let sequence=0
 function accept(e){
  const {id,t}=e
  let kind=e.kind,subject=id,body='',to
  const a=people.get(id)
  if(kind==='prompt'){
    sent.push({t,id:'user',name:'You',role:'Streamer',parent:null,depth:0,kind,text:e.text,seq:sequence++})
    return
  }
  if(kind==='spawn'){
    people.set(id,e);kind=a?'return':'join'
    body=a?'Back online.':'Joined to work on '+e.role.toLowerCase()+'.'
    if(!a&&e.parent)branches.set(id,e.parent)
    subject=id
  }else if(kind==='tool'){
    if(!e.task||lastTask.get(id)?.name===e.task)return
    const prev=lastTask.get(id)
    if(!scripted&&prev&&t-prev.t<20)return
    lastTask.set(id,{name:e.task,t});kind='task';subject=e.task
    body=e.task
  }else if(kind==='build'){
    kind=e.ok?'pass':'fail';subject=e.label
    body=(e.check==='test'?'Test':'Build')+(e.ok?' passed. ':' failed. ')+e.label
  }else if(kind==='handoff'){
    subject=e.task;to=e.to;body=(people.get(to)?.name||to)+', '+e.task
  }else if(kind==='finish')body='Done with '+(a?.role||'my task').toLowerCase()+'.'
  else if(kind==='crash')body='Stopped. '+(e.reason||'')
  else if(kind==='feature'&&e.progress===1){kind='land';subject=e.feature;body=e.feature+' is ready.'}
  else return
  const who=people.get(id)
  let delay=0
  if(scripted){
    const cue=demo[(kind==='join'?'spawn':kind)+':'+subject]
    if(!cue)return
    if(Array.isArray(cue))[delay,body]=cue;else body=cue
  }
  let depth=0,branch=id
  while(branches.has(branch)&&depth<4){branch=branches.get(branch);depth++}
  const m={t:t+delay,id:id||'system',name:who?.name||'Build',role:who?.role||'System',parent:who?.parent||null,depth,kind,text:body,to,feature:e.label||e.feature,seq:sequence++}
  if(delay)queue.push(m);else sent.push(m)
 }
 function read(t){
  for(let i=queue.length-1;i>=0;i--)if(queue[i].t<=t)sent.push(...queue.splice(i,1))
  sent.sort((a,b)=>a.t-b.t||a.seq-b.seq)
  if(sent.length>64)sent.splice(0,sent.length-64)
  return sent.slice()
 }
 return {accept,read}
}
