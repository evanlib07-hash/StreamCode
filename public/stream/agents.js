// Keep the same buttons between refreshes so a live log never steals focus.
const consoles = new WeakMap()
const spinners = ['⠋','⠙','⠹','⠸','⠼','⠴','⠦','⠧','⠇','⠏']
const ticks = '▁▂▃▄▅▆▇█'
const lanes = {e:'edit',r:'read',t:'test',p:'plan',x:'crash'}
const formatTokens = n => n >= 1e6 ? (n / 1e6).toFixed(2)+'M' : n >= 1e3 ? (n / 1e3).toFixed(1)+'k' : String(Math.round(n || 0))
const pct = a => Math.round(a.fill * 100) + '%'
const shortName = a => a.label || a.name
const action = a => a.status === 'crashed' ? 'crashed' : a.status === 'done' ? 'complete' : a.task || 'joining'
const icon = (a,f,i) => a.status === 'crashed' ? '✗' : a.status === 'done' ? '✓' : spinners[(Math.floor(f.now * 6) + i) % 10]
const color = a => a.status === 'crashed' ? 'var(--r)' : a.accent || a.color
const keep = (el, text) => { if (el.textContent !== text) el.textContent = text }
const px = n => n.toFixed(2)+'px'

function node(tag,cls,parent) {
  const el=document.createElement(tag)
  el.className='sa-'+cls
  parent.append(el)
  return el
}
function keyed(parent,key,make) {
  const kids=parent.children
  while(kids.length>key.length)parent.lastElementChild.remove()
  return key.map((entry,i)=>{
    const el=kids[i] || make(parent)
    return {entry,el,i}
  })
}
function control(parent,cls,view) {
  const el=node('button',cls,parent)
  el.type='button'
  el.addEventListener('click',()=>view.choose?.(el.dataset.agent))
  return el
}
function describe(el,a,view) {
  el.dataset.agent=a.id
  el.dataset.state=a.status
  el.style.setProperty('--tone',color(a))
  const info=[a.name,a.role,action(a),formatTokens(a.tokens)+' tokens','$'+a.cost.toFixed(2),pct(a)+' context'].join(' · ')
  el.title=info
  el.setAttribute('aria-label','Director cam · '+info)
  el.setAttribute('aria-pressed',String(a.id===view.selected))
}
function showLog(parent,a,count) {
  const lines=(a.logs || []).slice(-count-1)
  const last=lines.at(-1)?.replace(/^(Read|Edit|Bash|Test)\s+/i,'')
  if(last===action(a)||(a.status==='done'&&last==='✓ Completed'))lines.pop()
  const recent=count>0?lines.slice(-count):[]
  for(const {el,entry} of keyed(parent,recent,p=>node('span','line',p))){
    keep(el,entry)
    el.dataset.ink=/^!!|^✗|failed|crashed/i.test(entry)?'crash':/^(?:bash|test|run)\b/i.test(entry)?'test':''
  }
}
function paneButton(p,view) {
  const el=control(p,'pane',view)
  const head=node('span','head',el)
  node('span','name',head)
  node('span','tokens',head)
  node('span','log',el)
  node('span','task',el)
  return el
}
function renderPanes(view,f,agents,w,h,tmux) {
  const {root}=view, n=agents.length
  const cols=Math.min(n, n>6?4:3)
  const rows=Math.ceil(n/cols), gap=.007*w
  const paneH=(h-gap*(rows-1))/rows
  const paneW=(w-gap*(cols-1))/cols
  const fs=Math.max(1,Math.min(w*(tmux ? .0144 : .0155),paneH/3.05,paneW/14))
  const padY=Math.min(fs*.45,paneH*.06)
  const available=Math.floor((paneH-2-2*padY)/(fs*1.31))
  const logs=Math.max(0,Math.min(tmux?5:6,available-2))
  root.style.fontSize=px(fs)
  root.style.gap=px(gap)
  root.style.setProperty('--sa-pad',px(padY))
  root.style.gridTemplateColumns='repeat(12,minmax(0,1fr))'
  root.style.gridTemplateRows='repeat('+rows+',minmax(0,1fr))'
  for(const {entry:a,el,i} of keyed(root,agents,p=>paneButton(p,view))){
    const inRow=Math.min(cols,n-Math.floor(i/cols)*cols)
    el.style.gridColumn='span '+(12/inRow)
    describe(el,a,view)
    const [head,log,task]=el.children
    keep(head.children[0],icon(a,f,i)+' '+shortName(a))
    keep(head.children[1],'· '+formatTokens(a.tokens))
    showLog(log,a,logs)
    keep(task,(a.status==='active'?'❯ ':'')+action(a))
  }
}
function drawHistory(el,lane,n) {
  const cells=lane.slice(-n)
  while(cells.length<n)cells.unshift(' ')
  const signature=cells.join('')
  if(el.dataset.line===signature)return
  el.dataset.line=signature
  const groups=[]
  for(const c of cells){
    const ink=lanes[c]||''
    const symbol=c==='x'?'✗':ink?'█':'·'
    if(groups.at(-1)?.ink===ink)groups.at(-1).text+=symbol
    else groups.push({ink,text:symbol})
  }
  for(const {el:piece,entry} of keyed(el,groups,p=>node('span','piece',p))){
    piece.dataset.ink=entry.ink
    piece.style.flex=entry.text.length+' 1 0'
    keep(piece,entry.text)
  }
}
function listButton(p,view,timeline) {
  const el=control(p,'row',view)
  node('span','name',el)
  if(timeline)node('span','history',el)
  else for(const cls of ['activity','spark','tokens','meter','percent'])node('span',cls,el)
  return el
}
function renderList(view,f,agents,w,h,timeline) {
  const {root}=view
  const fs=Math.min(w*(timeline ? .017 : .018),h/agents.length/1.25)
  root.style.fontSize=px(fs)
  const cells=Math.max(1,Math.min(72,Math.floor((w/fs-8.8)/.607)))
  for(const {entry:a,el,i} of keyed(root,agents,p=>listButton(p,view,timeline))){
    describe(el,a,view)
    const [name,act,spark,tok,meter,context]=el.children
    keep(name,timeline?shortName(a):icon(a,f,i)+' '+shortName(a))
    if(timeline){
      drawHistory(act,a.lane||[],cells)
    }else{
      keep(act,action(a))
      const series=(a.series||[]).slice(-17)
      const high=Math.max(1,...series)
      keep(spark,series.map(v=>v>0?ticks[Math.min(7,Math.floor(v/high*8))]:'·').join(''))
      keep(tok,formatTokens(a.tokens))
      const k=Math.max(0,Math.min(8,Math.round(a.fill*8)))
      meter.dataset.ink=a.fill>.8?'crash':''
      keep(meter,'█'.repeat(k)+'░'.repeat(8-k))
      keep(context,pct(a))
    }
  }
}
function camera(view,f,agents,w,h) {
  const {root}=view
  if(!root.children.length){
    const rail=node('div','rail',root)
    node('span','focus',rail)
    node('span','stats',rail)
    node('div','pick',rail)
    node('div','log',root)
    node('div','task',root)
  }
  const [rail,log,task]=root.children
  const [name,stats,pick]=rail.children
  const pinned=agents.find(a=>a.id===view.selected)
  const latest=agents.find(a=>a.status==='crashed')
  const unit=agents.find(a=>a.id===view.current&&a.status==='active')
  const active=agents.filter(a=>a.status==='active')
  const score=a=>(a.series||[]).slice(-4).reduce((sum,x)=>sum+x,0)
  const best=active.sort((a,b)=>score(b)-score(a)||b.changed-a.changed)[0]
  const change=!unit||f.now<view.since||f.now-view.since>4||Math.abs(f.t-view.time)>5*f.speed
  const a=pinned||latest||(change?best:unit)||agents.at(-1)
  if(change||view.current!==a.id)view.since=f.now
  view.current=a.id
  view.time=f.t
  const fs=Math.min(w*.021,h/4.1)
  const count=Math.max(0,Math.min(12,Math.floor(h/(1.4*fs))-2))
  root.style.fontSize=px(fs)
  root.style.setProperty('--tone',color(a))
  root.dataset.state=a.status
  keep(name,'→ '+shortName(a))
  keep(stats,formatTokens(a.tokens)+' tok · $'+a.cost.toFixed(2)+' · ctx '+pct(a))
  for(const {entry:x,el} of keyed(pick,agents,p=>control(p,'choose',view))){
    describe(el,x,view)
    el.classList.toggle('sa-active',x.id===a.id)
    keep(el,x.status==='crashed'?'✗':x.id===a.id?'●':'○')
  }
  showLog(log,a,count)
  keep(task,(a.status==='active'?'❯ ':'')+action(a))
}
export function renderAgents(body,kind,f,model,onSelect) {
  const w=body.clientWidth,h=body.clientHeight
  if(!w||!h)return
  let view=consoles.get(body)
  const all=model.agents
  const workers=all.filter(a=>a.parent||a.role?.toLowerCase()!=='lead')
  const pinnedLead=kind==='cam'&&model.selected&&!workers.some(a=>a.id===model.selected)
  const agents=kind==='table'||kind==='timeline'||pinnedLead||!workers.length?all:workers
  const mode=agents.length?kind:'idle'
  if(!view||view.kind!==mode||view.root.parentNode!==body){
    body.replaceChildren()
    const root=node('div','agents',body)
    root.dataset.kind=mode
    view={kind:mode,root}
    consoles.set(body,view)
  }
  view.choose=onSelect;view.selected=model.selected
  if(mode==='idle'){view.root.style.fontSize=px(w*.018);keep(view.root,'Waiting for agents…');return}
  if(kind==='cam')camera(view,f,agents,w,h)
  else if(kind==='table'||kind==='timeline')renderList(view,f,agents,w,h,kind==='timeline')
  else renderPanes(view,f,agents,w,h,kind==='panes')
}
