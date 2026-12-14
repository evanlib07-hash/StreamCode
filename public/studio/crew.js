// Sidecar's six 9×8 sprites. All labels, activity, and metrics come from the run.
const faces=[
 ['010000010','001111100','011111110','110010011','110010011','111111111','010101010','100000001'],
 ['001000100','011101110','111111111','100111001','100111001','111111111','011000110','010000010'],
 ['000010000','001111100','011111110','110111011','111010111','111111111','001111100','001000100'],
 ['100000001','010000010','111111111','101111101','101111101','111000111','011111110','010000010'],
 ['011000110','111101111','111111111','100111001','101111101','111111111','001111100','001000100'],
 ['001111100','011111110','111111111','100010001','110111011','111111111','010010010','010010010']
].map(rows=>rows.map((row,y)=>[...row].map((pixel,x)=>pixel==='1'?'M'+x+' '+y+'h1v1h-1z':'').join('')).join(''))
const icons={
 agents:'M4 7h16v12H4zM12 7V3M10 3h4M1 11v4m22-4v4M9 12v2m6-2v2',
 tokens:'m4 7 8-4 8 4-8 4z M4 12l8 4 8-4M4 17l8 4 8-4',
 files:'M6 3h8l5 5v13H6zM14 3v5h5M9 12h7M9 16h5',
 active:'m4 5 7 7-7 7m8 0h8', done:'M4 12l5 5L20 6', crashed:'M5 5l14 14M19 5 5 19'
}
const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'
const count=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1000?(n/1000).toFixed(1)+'k':String(n)
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const put=(el,text)=>{if(el.textContent!==text)el.textContent=text}
const ink=a=>/^#[a-f0-9]{6}$/i.test(a.color)?a.color:'#68c9ff'
const state=a=>a.status==='done'?'Done':a.status==='crashed'?'Stopped':'Working'

// Both compact terminals and the open inspector use the same live readout.
function terminal(el){
 el.innerHTML=`<span class="crew-person">
  <svg viewBox="0 0 9 8" aria-hidden="true" class="crew-bot"><path/></svg>
  <b></b><span></span><small></small>
 </span>
 <span class="crew-task">${icon('active')}<span></span></span>
 <span class="crew-numbers"></span>
 <span class="crew-context"><i></i><span></span></span>`
 const shot=document.createElement('img');shot.className='crew-shot';shot.alt='';shot.hidden=true;el.append(shot)
 const $=s=>el.querySelector(s)
 const face=$('.crew-bot path'),role=$('b'),name=$('.crew-person span'),total=$('small')
 const mark=$('.crew-task path'),task=$('.crew-task span'),numbers=$('.crew-numbers')
 const context=$('.crew-context'),meter=$('i'),percent=$('.crew-context span')
 return {el,paint(a,i,latest){
  const primary=a.role==='Worker'?a.name:a.role
  const status=state(a)
  const text=a.task?(a.status==='active'?'':status+' · ')+a.task:status
  el.style.setProperty('--crew-ink',ink(a))
  el.dataset.agent=a.id
  el.dataset.phase=a.status
  face.setAttribute('d',faces[i%faces.length])
  mark.setAttribute('d',icons[a.status]||icons.active)
  put(role,primary)
  put(name,a.name===primary?'':a.name)
  put(total,count(a.total))
  put(task,text)
  put(numbers,a.tools+' tool'+(a.tools===1?'':'s')+' · '+a.files+' file'+(a.files===1?'':'s')+' · '+stamp(a.elapsed))
  context.hidden=a.fill==null
  if(a.fill!=null){
   const value=Math.round(a.fill*100)+'%'
   meter.style.setProperty('--fill',value)
   put(percent,value+' ctx')
  }
  shot.hidden=!latest
  if(latest){
   const src='/preview-shots/'+encodeURIComponent(latest.file)
   if(shot.getAttribute('src')!==src)shot.src=src
   shot.title=latest.note||'View screenshot'
  }
  el.title=[a.name,a.role,status,a.task,a.total.toLocaleString()+' tokens',numbers.textContent].filter(Boolean).join(' · ')
  if(el.tagName==='BUTTON')el.setAttribute('aria-label','Inspect '+el.title)
 }}
}

function activity(agent,events,elapsed,patch){
 if(patch?.lines?.length)return [(patch.proposed?'Draft':'Diff')+' · '+patch.name,...patch.lines.slice(0,12)]
 const lines=['Recent activity']
 for(let i=events.length-1;i>=0&&lines.length<14;i--){
  const e=events[i]
  if(e.id!==agent.id||e.t>elapsed)continue
  let text
  switch(e.kind){
   case 'file':text=e.path+'  +'+e.added+' −'+e.removed;break
   case 'focus':case 'ship':text=(e.kind==='ship'?'Shipped':'Focus')+' · '+e.note;break
   case 'tool':case 'handoff':text=e.task||e.tool;break
   case 'build':text=(e.ok?'Passed · ':'Failed · ')+e.label;break
   case 'spawn':text='Started';break
   case 'finish':text='Done';break
   case 'crash':text=e.reason||'Stopped';break
  }
  if(text)lines.push(stamp(e.t)+'  '+text)
 }
 return lines
}

function reveal(list,button){
 if(!button)return
 const box=button.getBoundingClientRect(),view=list.getBoundingClientRect()
 if(box.top<view.top)list.scrollTop-=Math.ceil(view.top-box.top)
 else if(box.bottom>view.bottom)list.scrollTop+=Math.ceil(box.bottom-view.bottom)
}

function navigate(list,event){
 const button=event.target.closest('[data-crew-id]')
 if(!button||event.altKey||event.ctrlKey||event.metaKey)return
 if(['Enter',' '].includes(event.key)){event.stopPropagation();return}
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return
 event.preventDefault();event.stopPropagation()
 let next
 if(event.key==='Home')next=list.firstElementChild
 else if(event.key==='End')next=list.lastElementChild
 else if(event.key==='ArrowLeft')next=button.previousElementSibling
 else if(event.key==='ArrowRight')next=button.nextElementSibling
 else{
  const center=el=>el.offsetLeft+el.offsetWidth/2
  const below=event.key==='ArrowDown'
  let distance=Infinity
  for(const other of list.children){
   const dy=(other.offsetTop-button.offsetTop)*(below?1:-1)
   if(dy<=0)continue
   const delta=dy*list.clientWidth+Math.abs(center(button)-center(other))
   if(delta<distance){next=other;distance=delta}
  }
 }
 if(next){next.focus({preventScroll:true});reveal(list,next)}
}

export function crew(root,choose){
 root.innerHTML=`<div class="crew-bar">
  ${icon('agents')}<b>Agents</b><span class="crew-count"></span><span class="crew-overflow" hidden></span><span class="crew-state"></span>
  <span class="crew-stat">${icon('tokens')}<b></b><span>tokens</span></span>
  <span class="crew-stat">${icon('files')}<b></b><span>files</span></span>
  <button type="button" class="crew-close" hidden aria-label="Back to agents" title="Back to agents (Esc)">${icon('crashed')}</button>
 </div>
 <div class="crew-empty" hidden><div class="crew-ghost" aria-hidden="true"><i></i><i></i><i></i></div><span>Agents will appear here when work starts.</span></div>
 <div class="crew-cards"></div>
 <div class="crew-detail" hidden>
  <div class="crew-summary"></div>
  <div class="crew-log" tabindex="0" role="region" aria-label="Agent activity"></div>
 </div>`
 const $=s=>root.querySelector(s)
 const badge=$('.crew-count'),status=$('.crew-state'),close=$('.crew-close')
 const [tokens,files]=root.querySelectorAll('.crew-stat')
 const list=$('.crew-cards'),empty=$('.crew-empty'),detail=$('.crew-detail'),log=$('.crew-log')
 const summary=terminal($('.crew-summary')),cards=new Map()
 let selected=null,lastLog
 list.onclick=e=>{
  const shot=e.target.closest('.crew-shot')
  if(shot){e.preventDefault();e.stopPropagation();window.open(shot.src,'_blank','noopener');return}
  const button=e.target.closest('[data-crew-id]')
  if(button)choose(button.dataset.crewId)
 }
 list.onkeydown=e=>navigate(list,e)
 close.onclick=()=>choose(selected)
 root.onkeydown=e=>{
  if(selected&&e.key==='Escape'){
   e.stopPropagation();e.preventDefault();choose(selected)
  }
 }
 return (stats,picked,events=[],snippets={})=>{
  // During a live build the lead also needs a slot to leave and return to.
  const agents=stats.agents.length>1&&!events.some(e=>e.kind==='preview')?stats.agents.slice(1):stats.agents
  const shotFor=id=>events.findLast(e=>e.id===id&&(e.kind==='shot'||e.kind==='ship')&&e.file)
  const focus=stats.agents.find(a=>a.id===picked)
  const working=agents.filter(a=>a.status==='active').length
  const done=agents.filter(a=>a.status==='done').length
  const stopped=agents.length-working-done
  const description=working+' working · '+done+' done'+(stopped?' · '+stopped+' stopped':'')
  put(badge,String(agents.length))
  badge.title=description
  put(status,agents.length?description:'')
  put(tokens.querySelector('b'),count(stats.total))
  tokens.title=stats.total.toLocaleString()+' tokens'
  put(files.querySelector('b'),String(stats.files))
  put(files.querySelector('span'),stats.files===1?'file':'files')
  files.title=stats.files+(stats.files===1?' file':' files')
  const hadFocus=root.contains(document.activeElement)
  const ids=new Set(agents.map(a=>a.id))
  for(const [id,card] of cards)if(!ids.has(id)){card.el.remove();cards.delete(id)}
  for(const [i,a] of agents.entries()){
   if(!cards.has(a.id)){
    const el=document.createElement('button')
    el.type='button';el.className='crew-card';el.dataset.crewId=a.id
    cards.set(a.id,terminal(el))
   }
   const card=cards.get(a.id)
   if(list.children[i]!==card.el)list.insertBefore(card.el,list.children[i]||null)
   card.paint(a,i,shotFor(a.id))
  }
  empty.hidden=agents.length>0
  list.hidden=!!focus||!agents.length
  detail.hidden=close.hidden=!focus
  if(focus){
   summary.paint(focus,Math.max(0,agents.indexOf(focus)))
   detail.style.setProperty('--crew-ink',ink(focus))
   const lines=activity(focus,events,stats.elapsed,snippets?.[focus.id])
   const next=JSON.stringify(lines)
   if(lastLog!==next||focus.id!==selected){
    lastLog=next
    log.replaceChildren(...lines.map((line,i)=>{
     const node=document.createElement(i?'code':'b')
     if(i)node.className=line.startsWith('+')?'crew-add':line.startsWith('-')?'crew-remove':''
     node.textContent=line
     return node
    }))
    log.scrollTop=log.scrollLeft=0
   }
   if(hadFocus&&focus.id!==selected)close.focus({preventScroll:true})
  }else{
   if(lastLog){log.replaceChildren();lastLog=null}
   if(hadFocus&&(selected||!root.contains(document.activeElement))){
    const target=cards.get(selected)?.el||list.firstElementChild
    target?.focus({preventScroll:true});reveal(list,target)
   }
  }
  selected=focus?.id??null
 }
}
