import {originalText} from './private-text.js'
// All labels, activity, and metrics in the agent table come from the run.
// The six original 9×8 crew sprites, tinted with the agent's existing color.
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
const put=(el,text)=>{if(originalText(el)!==text)el.textContent=text}
const ink=a=>/^#[a-f0-9]{6}$/i.test(a.color)?a.color:'#68c9ff'
const label=a=>a.status==='done'?'Done':a.status==='crashed'?'Stopped':a.testing?'Testing':'Working'
const metricColors=['var(--crew-stat-base,var(--tm-ink))','#f4d765','#ff9d54','#ff7272']

function metricColor(value,anchors,logScale){
 const position=n=>logScale?Math.log1p(n/logScale):n
 const upper=anchors.findIndex(anchor=>value<anchor)
 if(value<=0)return metricColors[0]
 if(upper===-1)return metricColors.at(-1)
 const start=position(anchors[upper-1]??0)
 const progress=(position(value)-start)/(position(anchors[upper])-start)
 return `color-mix(in oklab,${metricColors[upper]},${metricColors[upper+1]} ${progress*100}%)`
}

// The open inspector keeps the full live readout for one agent.
function terminal(el){
 el.innerHTML=`<span class="crew-person">
  <b></b><span></span><small></small>
 </span>
 <span class="crew-task">${icon('active')}<span></span></span>
 <span class="crew-numbers"></span>
 <span class="crew-context"><i></i><span></span></span>`
 const shot=document.createElement('img');shot.className='crew-shot';shot.alt='';shot.hidden=true;el.append(shot)
 const $=s=>el.querySelector(s)
 const role=$('b'),name=$('.crew-person span'),total=$('small')
 const mark=$('.crew-task path'),task=$('.crew-task span'),numbers=$('.crew-numbers')
 const context=$('.crew-context'),meter=$('i'),percent=$('.crew-context span')
 return {el,paint(a,i,latest){
  const primary=a.role==='Worker'?a.name:a.role
  const status=label(a)
  const text=a.task?(a.status==='active'?'':status+' · ')+a.task:status
  el.style.setProperty('--crew-ink',ink(a))
  el.dataset.agent=a.id
  el.dataset.phase=a.status
  mark.setAttribute('d',icons[a.status]||icons.active)
  put(role,a.testing?'▶ '+a.name+' · testing':primary)
  put(name,a.testing||a.name===primary?'':a.name)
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
   case 'testing':text=e.active?e.note:'Testing ended';break
   case 'build':text=(e.ok?'Passed · ':'Failed · ')+e.label;break
   case 'spawn':text='Started';break
   case 'retire':text='Left the crew';break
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

// One line per agent in a top-style table: AGENT  TASK  STATE  TOK.
function phase(a,last,elapsed){
 if(a.status==='retired')return 'leaving'
 if(!a.testing&&a.status==='active'&&elapsed-a.wokeAt<4)return 'back on it'
 if(a.status==='done')return 'done'
 if(a.status==='crashed')return 'stopped'
 if(a.testing)return 'testing'
 if(last?.kind==='ship')return 'shipped'
 if(!last||elapsed-last.t>20)return 'idle'
 if(last.kind==='file'||last.kind==='tool'&&last.tool==='edit')return 'editing'
 return 'working'
}
function line(el){
 el.innerHTML='<b class="crew-who"></b><span class="crew-file"></span><span class="crew-phase"></span><span class="crew-tok"></span><svg class="crew-bot" aria-hidden="true" viewBox="0 0 9 8"><path/></svg>'
 const shot=document.createElement('img');shot.className='crew-shot';shot.alt='';shot.hidden=true;el.append(shot)
 const [who,file,state,tok,bot]=el.children
 return {el,paint(a,i,latest,{last,elapsed,peak}){
  const primary=a.role==='Worker'?a.name:a.role
  const status=label(a)
  el.style.setProperty('--crew-ink',ink(a))
  el.dataset.agent=a.id
  el.dataset.phase=a.status
  el.dataset.testing=String(!!a.testing)
  el.classList.toggle('crew-back',a.status==='active'&&elapsed-a.wokeAt<4)
  put(who,a.testing?'▶ '+a.name+' · testing':a.name||primary)
  put(file,a.task)
  file.title=a.task
  put(state,phase(a,last,elapsed))
  put(tok,count(a.total))
  if(bot.dataset.index!==String(i)){
   bot.dataset.index=i
   bot.firstChild.setAttribute('d',faces[i%faces.length])
  }
  tok.title=a.total.toLocaleString()+' tokens · bar relative to the busiest agent'
  el.style.setProperty('--token-share',a.total/peak*100+'%')
  shot.hidden=!latest
  if(latest){
   const src='/preview-shots/'+encodeURIComponent(latest.file)
   if(shot.getAttribute('src')!==src)shot.src=src
   shot.title=latest.note||'View screenshot'
  }
  el.title=[a.name,a.role,status,a.task,a.total.toLocaleString()+' tokens',a.tools+' tools · '+a.files+' files · '+stamp(a.elapsed)].filter(Boolean).join(' · ')
  el.setAttribute('aria-label','Inspect '+el.title)
 }}
}

export function crew(root,choose,replay=false){
 root.innerHTML=`<div class="crew-bar">
  <b>$ top</b><span class="crew-overflow" hidden></span>
  <span class="crew-ticker"><strong></strong><span></span></span>
  <span class="crew-stat"><span>Subagents</span><b></b></span>
  <span class="crew-stat"><span>Tokens used</span><b></b></span>
  <span class="crew-stat"><span>Cost</span><b></b></span>
  <button type="button" class="crew-close" hidden aria-label="Back to agents" title="Back to agents (Esc)">esc</button>
 </div>
 <div class="crew-empty" hidden><span>no agents yet · they appear here when work starts</span></div>
 <div class="crew-head" aria-hidden="true"><span>AGENT</span><span>TASK</span><span>STATE</span><span>TOK</span></div>
 <div class="crew-cards"></div>
 <div class="crew-detail" hidden>
  <div class="crew-summary"></div>
  <div class="crew-log" tabindex="0" role="region" aria-label="Agent activity"></div>
 </div>`
 const $=s=>root.querySelector(s)
 const close=$('.crew-close')
 const [subagents,tokens,cost]=root.querySelectorAll('.crew-stat b')
 const ticker=$('.crew-ticker')
 const motion=matchMedia('(prefers-reduced-motion: no-preference)')
 function metric(el,value,color){
  el.style.setProperty('--crew-stat-color',color)
  if(el.textContent===value)return
  if(el.textContent&&motion.matches&&!el.getAnimations().length)
   el.animate([{transform:'translateY(1px)'},{transform:'translateY(0)'}],{duration:220,easing:'ease-out'})
  put(el,value)
 }
 const list=$('.crew-cards'),head=$('.crew-head'),empty=$('.crew-empty'),detail=$('.crew-detail'),log=$('.crew-log')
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
  // Only the scripted race replay has a separate narrator outside the crew.
  const agents=(replay&&stats.agents.length>1?stats.agents.slice(1):stats.agents)
    .filter(a=>a.status!=='retired'||motion.matches&&stats.elapsed-a.retiredAt<.7)
  const shotFor=id=>events.findLast(e=>e.id===id&&(e.kind==='shot'||e.kind==='ship')&&e.file)
  const focus=stats.agents.find(a=>a.id===picked&&a.status!=='retired')
  metric(subagents,String(stats.crewCount),metricColor(stats.crewCount,[2,4,6]))
  metric(tokens,stats.total.toLocaleString('en-US'),metricColor(stats.total,[500_000,1_000_000,5_000_000],500_000))
  metric(cost,(stats.estimated?'≈':'')+'$'+stats.cost.toFixed(2),metricColor(stats.cost,[100,1_000,5_000],100))
  cost.title=stats.estimated?'Estimated token cost in USD, excluding discounts. Actual billing may differ.':'Reported cost in USD'
  const lasts=new Map()
  for(let i=events.length-1;i>=0;i--){
   const e=events[i]
   if(!e.id||e.t>stats.elapsed)continue
   if(['file','tool','ship','focus','handoff','spawn'].includes(e.kind)&&!lasts.has(e.id))lasts.set(e.id,e)
  }
  const hadFocus=root.contains(document.activeElement)
  // Before the first version ships, the ticker follows the latest agent task.
  const latest=agents.reduce((best,a)=>(lasts.get(a.id)?.t??-1)>(lasts.get(best?.id)?.t??-1)?a:best,agents[0])
  put(ticker.firstChild,latest?.name||'')
  put(ticker.lastChild,latest?.task||(latest?label(latest):'Waiting for agents'))
  ticker.style.setProperty('--crew-ink',latest?ink(latest):'var(--tm-ink)')
  const peak=agents.reduce((max,a)=>Math.max(max,a.total),1)
  const ids=new Set(agents.map(a=>a.id))
  for(const [id,card] of cards)if(!ids.has(id)){card.el.remove();cards.delete(id)}
  for(const [i,a] of agents.entries()){
   if(!cards.has(a.id)){
    const el=document.createElement('button')
    el.type='button';el.className='crew-card';el.dataset.crewId=a.id
    cards.set(a.id,line(el))
   }
   const card=cards.get(a.id)
   if(list.children[i]!==card.el)list.insertBefore(card.el,list.children[i]||null)
   card.paint(a,i,shotFor(a.id),{last:lasts.get(a.id),elapsed:stats.elapsed,peak})
  }
  empty.hidden=agents.length>0
  list.hidden=head.hidden=!!focus||!agents.length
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
