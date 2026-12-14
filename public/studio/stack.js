// A pane keeps its DOM and cursor while token reports advance independently.
const screens=new WeakMap()
const faces=['[•_•]','[^-^]','[>_<]','[o.o]','[+_+]','[¬_¬]','[*-*]','[º_º]']
const count=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1000?(n/1000).toFixed(1)+'k':String(n)
const digits=n=>String(n).padStart(2,'0')
const stamp=t=>(t>=3600?Math.floor(t/3600)+':':'')+digits(Math.floor(t/60)%60)+':'+digits(Math.floor(t%60))
const put=(el,t)=>{if(el.textContent!==t)el.textContent=t}
function add(parent,cls,tag='span',text=''){
 const el=document.createElement(tag)
 el.className=cls
 if(text)el.textContent=text
 parent.append(el)
 return el
}
function message(e,agents){
 switch(e.kind){
  case 'spawn':return ['Start',e.name]
  case 'file':return ['Patch',e.path,'+'+e.added+' −'+e.removed]
  case 'build':return [e.ok?'Pass':'Fail',e.label,e.ok?'✓':'×']
  case 'handoff':return ['Send',agents.get(e.to)?.name||e.task]
  case 'usage':return ['Usage',count(e.input)+' in · '+count(e.output)+' out']
  case 'context':return ['Context',Math.round(e.fill*100)+'% used']
  case 'finish':return ['Done','Task complete','✓']
  case 'crash':return ['Stop',e.reason||'Interrupted','×']
  case 'tool':{
   const verb={read:'Read',edit:'Edit',test:'Test',bash:'Run'}[e.tool]||'Tool'
   const raw=e.task||e.tool
   const match=raw.match(/^(Read|Edit|Write|Run|List|Search|View|Build|Check|Test|Patch|Create|Fix|Add|Mix|Tune|Sync|Update|Place|Route|Draw|Repair|Adjust|Balance|Inspect) (.+)$/i)
   return match?[match[1],match[2]]:[verb,raw]
  }
 }
}

function pane(root,a){
 const box=add(root,'st-pane','div')
 box.setAttribute('role','button');box.tabIndex=0;box.dataset.unit=a.id
 const head=add(box,'st-head','div'),face=add(head,'st-face')
 const role=add(head,'st-role','b'),name=add(head,'st-name')
 const total=add(head,'st-total','b')
 const log=add(box,'st-log','div')
 const current=add(box,'st-prompt','div')
 const front=add(current,'st-chevron'),work=add(current,'st-work')
 add(current,'st-cursor')
 const summary=add(box,'st-summary','div')
 const metrics=['Input','Output','Tools','Files','Time'].map(text=>{
  const cell=add(summary,'st-stat','div')
  add(cell,'st-label','span',text)
  return add(cell,'st-value','b')
 })
 const tail=add(box,'st-tail','div')
 const meter=add(tail,'st-meter','div'),fill=add(meter,'st-fill')
 const pct=add(tail,'st-ctx')
 const status=add(tail,'st-status')
 const phase=add(status,'st-phase')
 add(status,'st-lamp')
 const motif=add(log,'st-motif')
 motif.setAttribute('aria-hidden','true')
 let prev,capacity=-1
 function alignLog(){
  const line=log.querySelector('.st-line')
  if(!line){motif.hidden=true;return}
  const h=parseFloat(getComputedStyle(line).lineHeight)
  if(h>0){
   const space=log.clientHeight-2
   const visible=Math.max(0,Math.floor(space/h))
   log.style.paddingBottom=2+Math.max(0,space%h)/2+'px'
   const spare=space-(log.childElementCount-1)*h
   motif.hidden=!root.classList.contains('st-solo')||spare<105
   if(visible!==capacity){
    capacity=visible
    for(const [i,node] of log.querySelectorAll('.st-line').entries())node.hidden=i>=visible
   }
  }
 }
 return {box,alignLog,paint(agent,index,rows,selected,solo){
  const color=/^#[0-9a-f]{6}$/i.test(agent.color)?agent.color:'#78f1e2'
  box.style.setProperty('--st-ink',color)
  box.dataset.phase=agent.status
  box.setAttribute('aria-pressed',String(agent.id===selected))
  const dead=agent.status==='crashed',done=agent.status==='done'
  put(face,dead?'[x_x]':faces[index%faces.length])
  put(motif,face.textContent)
  const main=agent.role==='Worker'?agent.name:agent.role
  put(role,main)
  put(name,main===agent.name?'':agent.name)
  put(total,count(agent.total))
  const suffix=agent.fill==null?'':Math.round(agent.fill*100)+'%'
  put(pct,suffix?'ctx '+suffix:'ctx —')
  fill.style.width=suffix||'0%'
  put(phase,dead?'stopped':done?'done':'live')
  put(front,dead?'×':done?'✓':'❯')
  const task=dead?agent.task||'Interrupted':done?'Task complete':agent.task||'Working'
  put(work,task)
  work.title=agent.task||task
  if(solo){
   const values=[count(agent.input),count(agent.output),agent.tools,agent.files,stamp(agent.elapsed)]
   metrics.forEach((el,i)=>put(el,String(values[i])))
  }
  const desc=agent.name+' · '+agent.role+' · '+agent.total.toLocaleString()+' tokens · '+task
  box.title=done&&agent.task?desc+' · '+agent.task:desc;box.setAttribute('aria-label',desc)
  const key=JSON.stringify(rows)
  if(prev===key)return
  prev=key
  const fragment=document.createDocumentFragment()
  for(const [time,kind,verb,file,diff] of rows){
   const row=add(fragment,'st-line','div')
   row.dataset.kind=kind
   if(kind==='removed'||kind==='added'){
    row.title=verb+' '+file
    add(row,'st-op','span',verb);add(row,'st-source','code',file)
    continue
   }
   row.title=[stamp(time),verb,file,diff].filter(Boolean).join(' ')
   add(row,'st-clock','time',stamp(time))
   add(row,'st-verb','span',verb)
   add(row,'st-path','span',file)
   if(diff)add(row,'st-diff','span',diff)
  }
  log.replaceChildren(fragment,motif)
  capacity=-1
  alignLog()
 }}
}

function reveal(root,box){
 if(!box)return
 const frame=root.getBoundingClientRect(),pane=box.getBoundingClientRect()
 if(pane.top<frame.top)root.scrollTop-=Math.ceil(frame.top-pane.top)
 else if(pane.bottom>frame.bottom)root.scrollTop+=Math.ceil(pane.bottom-frame.bottom)
}

function navigate(view,event){
 const {root,positions}=view,box=event.target.closest('.st-pane')
 if(!box||!positions||event.altKey||event.ctrlKey||event.metaKey)return
 const index=positions.findIndex(row=>row.includes(box))
 if(index<0)return
 const row=positions[index],column=row.indexOf(box)
 let next
 switch(event.key){
  case 'Enter':case ' ':if(!event.repeat)box.click();break
  case 'Home':next=positions[0][0];break
  case 'End':next=positions.at(-1).at(-1);break
  case 'ArrowLeft':next=column?row[column-1]:positions[index-1]?.at(-1);break
  case 'ArrowRight':next=row[column+1]||positions[index+1]?.[0];break
  case 'ArrowUp':case 'ArrowDown':{
   const dest=positions[index+(event.key==='ArrowUp'?-1:1)]
   if(dest)next=dest[Math.floor((column+.5)*dest.length/row.length)]
   break
  }
  default:return
 }
 event.preventDefault();event.stopPropagation()
 if(next){next.focus({preventScroll:true});reveal(root,next)}
}

function arrange(view){
 const {root,panes,agents}=view,n=agents.length
 // offsetWidth stays stable when the browser adds a vertical scrollbar.
 const w=root.offsetWidth,h=root.clientHeight
 if(!n||!w||!h)return
 const narrow=w<525&&n<=3&&h>=n*150
 const columns=w<285||narrow?1:w<663?2:w<906||n<=6?3:4
 const cols=Math.min(n===4?2:n,columns)
 const rows=Math.ceil(n/cols),gap=parseFloat(getComputedStyle(root).rowGap)||0
 const min=Math.min(150,Math.max(86,Math.floor((h+gap)/Math.min(3,rows)-gap)))
 const overflow=rows*min+(rows-1)*gap>h
 // Reorder only when there are more rows than fit. Existing panes stay in place
 // during tool and usage updates. Active workers precede completed workers.
 let order=agents
 if(overflow){
  const recent=agents.slice().reverse()
  order=[...recent.filter(a=>a.status==='active'),...recent.filter(a=>a.status!=='active')]
 }
 const focused=root.contains(document.activeElement)?document.activeElement:null
 const short=Math.floor(n/rows),extra=n%rows
 const tracks=extra?short*(short+1):short
 root.style.setProperty('--st-cols',String(tracks))
 root.style.setProperty('--st-rows',String(rows))
 root.style.setProperty('--st-min',min+'px')
 root.classList.toggle('st-solo',n===1)
 view.positions=[]
 let i=0
 for(let r=0;r<rows;r++){
  const cells=short+Number(r<extra),row=[]
  for(let c=0;c<cells;c++,i++){
   const box=panes.get(order[i].id).box
   box.style.gridColumn='span '+(tracks/cells)
   const before=root.children[i]
   if(before!==box)root.insertBefore(box,before||null)
   row.push(box)
  }
  view.positions.push(row)
 }
 if(focused){
  if(document.activeElement!==focused)focused.focus({preventScroll:true})
  reveal(root,focused)
 }
 for(const pane of panes.values())pane.alignLog()
}

export function stack(root,stats,selected,events=[],snippets={}){
 const agents=stats.agents.length>1?(stats.agents[0].id===selected?[stats.agents[0]]:stats.agents.slice(1)):stats.agents
 let view=screens.get(root)
 if(!view){
  view={root,panes:new Map(),agents:[]}
  screens.set(root,view)
  root.addEventListener('keydown',e=>navigate(view,e))
  new ResizeObserver(()=>arrange(view)).observe(root)
 }
 if(!agents.length){
  root.replaceChildren();view.panes.clear();view.agents=[];view.positions=[];view.signature=null
  return
 }
 const byId=new Map(stats.agents.map(a=>[a.id,a]))
 const logs=new Map(agents.map(a=>[a.id,[]]))
 // The event stream contains labels only. Code excerpts arrive separately.
 for(let i=events.length-1;i>=0;i--){
  const e=events[i],log=logs.get(e.id)
  if(!log||log.length>=36||e.t>stats.elapsed)continue
  if(agents.length>1&&(e.kind==='usage'||e.kind==='context'))continue
  const row=message(e,byId)
  if(row)log.push([e.t,e.kind,...row])
 }
 const signature=JSON.stringify(agents.map(a=>[a.id,a.status==='active']))
 const changed=view.signature!==signature||!root.contains(view.panes.get(agents[0].id)?.box||null)
 const wasFocused=changed&&root.contains(document.activeElement)
 view.agents=agents
 if(changed){
  view.signature=signature
  for(const [id,item] of view.panes){
   if(!logs.has(id)){item.box.remove();view.panes.delete(id)}
  }
  for(const a of agents)if(!view.panes.has(a.id))view.panes.set(a.id,pane(root,a))
  arrange(view)
 }
 for(const [i,a] of agents.entries()){
  const rows=logs.get(a.id)
  // The prompt line already shows the latest action while it is in progress.
  const latest=rows.findIndex(row=>row[1]!=='usage'&&row[1]!=='context')
  if(['tool','finish','crash'].includes(rows[latest]?.[1]))rows.splice(latest,1)
  const patch=snippets[a.id]
  if(patch?.lines?.length){
   const sample=patch.lines.slice(0,agents.length===1||a.id===selected?5:3)
   const added=patch.lines.find(line=>line.startsWith('+'))
   if(added&&!sample.includes(added))sample[sample.length-1]=added
   const index=rows.findIndex(row=>row[1]==='file'&&row[3]===patch.name)
   const item=index<0?null:rows.splice(index,1)[0]
   rows.unshift([item?.[0]??rows[0]?.[0]??a.started,'excerpt',patch.proposed?'Draft':'Diff',patch.name,item?.[4]])
   for(const line of sample)rows.unshift([0,line[0]==='+'?'added':'removed',line[0],line.slice(1)])
  }
  view.panes.get(a.id).paint(a,i,rows,selected,agents.length===1)
 }
 if(wasFocused&&!root.contains(document.activeElement))root.firstElementChild?.focus({preventScroll:true})
 if(selected!==view.selected)reveal(root,view.panes.get(selected)?.box)
 view.selected=selected
}
