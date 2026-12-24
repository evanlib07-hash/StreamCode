// Common interface primitives for the connected workspace and offline design lab.
const paths={
 mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3',
 auto:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM13 7l-4 5h6l-4 5',
 unlock:'M6 10h12a2 2 0 0 1 2 2v8H4v-8a2 2 0 0 1 2-2ZM8 10V7a4 4 0 0 1 8 0M12 14v2',
 pulse:'M2 12h4l3-8 5 16 3-8h5',
 video:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Z M16 10l6-4v12l-6-4',
 screen:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Z M7 21h10m-5-3v3',
 upload:'M4 15v4q0 1 1 1h14q1 0 1-1v-4M12 15V3m-5 5 5-5 5 5',
 left:'M8.5 4v16m8-11-3 3 3 3 M5 3.5h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2v-13q0-2 2-2Z',
 right:'M15.5 4v16 M5 3.5h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2v-13q0-2 2-2Z',
 search:'M17.4 17.4 21 21 M18.5 10.75a7.75 7.75 0 1 0-15.5 0 7.75 7.75 0 0 0 15.5 0Z',
 filter:'M3 5h18 M6 12h12 M9 19h6',
 folder:'M4 5h5l2 2h9q1 0 1 1v10q0 1-1 1H4q-1 0-1-1V6q0-1 1-1Z',
 folderPlus:'M4 4h5l2 3h9q1 0 1 1v10q0 2-2 2H5q-2 0-2-2V5q0-1 1-1Z M9 13.5h6M12 10.5v6',
 write:'M12 4H5q-2 0-2 2v13q0 2 2 2h13q2 0 2-2v-7 M9 15l1-4 9-9q1-1 3 2l-9 10z',
 radio:'M14 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0 M7 7Q3 12 7 17M17 7Q21 12 17 17M4 4Q-2 12 4 20M20 4Q26 12 20 20',
 x:'M6 6l12 12M6 18 18 6',down:'M12 4v16m-7-7 7 7 7-7',up:'M12 20V4m-7 7 7-7 7 7',
 chevron:'M6 9l6 6 6-6',next:'m9 6 6 6-6 6',
 clip:'m20.5 11-8.9 8.9A6 6 0 0 1 3 11.5l9.3-9.2a4.3 4.3 0 0 1 6.1 6.1L9 17.8a2.2 2.2 0 0 1-3-3l8.4-8.4',
 copy:'M10 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM15 5V4q0-1-1-1H4Q3 3 3 4v10q0 1 1 1h1',
 usage:'M5 19v-4M10 19V9M15 19V4M20 19v-8',
 settings:'M9 4l1-2h4l1 2 2 1 2.6-.2 2 3.4-1.5 2.1v3.4l1.5 2.1-2 3.4L17 19l-2 1-1 2h-4l-1-2-2-1-2.6.2-2-3.4 1.5-2.1v-3.4L2.4 8l2-3.3L7 5ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z',
 palette:'M21.5 11A9.5 9.5 0 1 0 12 21.5q3 0 2-3.5t3-3Q22 15 21.5 11Zm-15 1h.8m1.2-4h.8m3.2-2h.8m3.2 2h.8',
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM9 12l2 2 4-5',
 diff:'M6 2.5h8L20 9v11q0 1.5-1.5 1.5H5.5Q4 21.5 4 20V4q0-1.5 2-1.5ZM13.5 3v6H20M8 10h4m-2-2v4m-2 4h7',
 stop:'M7 7h10v10H7Z',check:'m5 12 4 4L19 6',
 code:'m6 7-5 5 5 5m12-10 5 5-5 5M14 4l-4 16',
 terminal:'m4 6 6 6-6 6m9 0h7',
 branch:'M6 3v11m0 1a3 3 0 1 0 0.1 0M18 3a3 3 0 1 0 .1 0M18 9Q18 15 9 17',
 codex:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2Zm2.5 4 3 3-3 3m6.5 0h4',
 claude:'M12 2v20M7 3.4l10 17.2M3.4 7l17.2 10M2 12h20M3.4 17 20.6 7M7 20.6 17 3.4',
 fast:'m13 2-9 12h7l-1 8 10-12h-8l1-8Z',
 plus:'M5 12h14M12 5v14',file:'M6 3h8l6 6v11q0 1-1 1H6q-2 0-2-2V5q0-2 2-2Zm8 0v6h6',
 eye:'M2 12Q12 -2 22 12 12 26 2 12ZM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 rerun:'M4 4v6h6M4 10a8.3 8.3 0 1 1 .5 6'
}
export function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const path=document.createElementNS(svg.namespaceURI,'path')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('line-icon')
 path.setAttribute('d',paths[name]||paths.code);svg.append(path)
 return svg
}
export function mountIcons(){
 for(const el of document.querySelectorAll('[data-icon]')){
  el.prepend(icon(el.dataset.icon))
  if(el.hasAttribute('aria-label'))el.title=el.getAttribute('aria-label')
 }
}
export function badge(name){
 const tag=document.createElement('span'),words=name.toUpperCase().split(/[\s_-]+/).filter(Boolean)
 tag.className='project-tag';tag.textContent=words.length>1?words[0][0]+words[1][0]:name.slice(0,2).toUpperCase()
 tag.dataset.ink=String([...name].reduce((v,x)=>(v+x.charCodeAt(0))%5,0))
 return tag
}
export const designs=[
 ['carbon','Carbon','Black canvas, compact sidebar and quiet controls.','#707174'],
 ['linen','Linen','Light paper, wide margins and soft shadows.','#f0e9d9'],
 ['harbor','Harbor','Blue slate with an agent panel alongside the chat.','#6196d0'],
 ['orchid','Orchid','Violet details and a floating conversation pane.','#b499fa'],
 ['signal','Signal','Monospaced controls and a compact work log.','#52b998']
]
export function humanTime(ms){
 const seconds=Math.max(1,Math.round(ms/1000))
 if(seconds<60)return seconds+'s'
 const minutes=Math.floor(seconds/60)
 if(minutes<60)return minutes+'m'+(seconds%60?' '+seconds%60+'s':'')
 return Math.floor(minutes/60)+'h '+minutes%60+'m'
}
export function since(t){
 const m=Math.max(0,Math.floor((Date.now()-t)/60000))
 return m<1?'Now':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'
}
export function filesChanged(text){
 let active
 // Studio can receive one patch per edit before the cumulative diff arrives.
 // Summarize those in first-seen order without discarding any hunks.
 const rows=new Map()
 const lines=(text||'').split(/\r?\n/)
 for(const [i,line] of lines.entries()){
  if(line.startsWith('diff --git ')){
   let path=line.split(' b/').at(-1)
   // The separate headers disambiguate paths containing a literal " b/".
   if(lines[i+1]?.startsWith('--- ')&&lines[i+2]?.startsWith('+++ ')){
    const header=lines[i+2]==='+++ /dev/null'?lines[i+1]:lines[i+2]
    path=header.slice(4).split('\t')[0].replace(/^[ab]\//,'')
   }
   active=rows.get(path)
   if(!active){active={path,add:0,del:0};rows.set(path,active)}
  }else if(active&&line.startsWith('+')&&!line.startsWith('+++ '))active.add++
  else if(active&&line.startsWith('-')&&!line.startsWith('--- '))active.del++
 }
 return [...rows.values()]
}
export function workLog(session,record,events,running){
 const details=document.createElement('details')
 details.className='work'
 const summary=document.createElement('summary')
 const elapsed=record.startedAt?(record.finishedAt||(running?Date.now():session.updatedAt))-record.startedAt:0
 summary.append(running?'Live activity':elapsed>0?'Worked for '+humanTime(elapsed):'Activity',icon('next'))
 details.append(summary)
 const labels=new Map()
 for(const event of session.events)if(event.kind==='spawn')labels.set(event.id,event.name||event.role)
 for(const e of events){
  let label='',pic='terminal'
  if(e.kind==='tool'){label=e.task;pic=e.tool==='read'?'eye':e.tool==='edit'?'write':'terminal'}
  if(e.kind==='file'){label=e.path+'  +'+e.added+' −'+e.removed;pic='diff'}
  if(e.kind==='handoff'){
   const name=labels.get(e.to)||'Agent'
   label=e.task==='Back on it'?name+' · back on it':'Delegated to '+name
   pic='branch'
  }
  if(e.kind==='retire'){label=(labels.get(e.id)||'Agent')+' left the crew';pic='branch'}
  if(e.kind==='testing'){label=(labels.get(e.id)||'Agent')+' · '+(e.active?e.note:'Testing ended');pic='eye'}
  if(e.kind==='build'){label=e.label+' · '+(e.ok?'Passed':'Failed');pic=e.ok?'check':'x'}
  if(!label)continue
  const row=document.createElement('div')
  row.append(icon(pic),String(label));details.append(row)
 }
 if(!details.children[1]){
  const info=document.createElement('div')
  info.append(icon('codex'),running?(record.provider==='claude'?'Waiting for Claude…':'Waiting for Codex…'):'No tool calls')
  details.append(info)
 }
 return details
}

// Plan limits look the same everywhere: how much of each window is used.
const span=(mins,backup)=>!mins?backup:mins===10080?'Weekly':mins===1440?'Daily':mins%1440===0?mins/1440+' days':mins%60===0?mins/60+'h':mins+'m'
export function usageRows(limits){
 const all=[['Primary',limits?.primary],['Secondary',limits?.secondary],...(limits?.scoped||[]).map(value=>[value.name,value])]
 return all.filter(([,value])=>Number.isFinite(value?.usedPercent)).map(([name,value])=>{
  const add=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;row.append(n);return n}
  const row=document.createElement('div'),used=Math.max(0,Math.min(100,value.usedPercent))
  row.className='usage-row';row.dataset.level=used>=90?'high':used>=75?'warm':'ok'
  const label=value.name||span(value.windowDurationMins,name)
  add('b',label)
  const bar=add('i','')
  bar.append(document.createElement('i'));bar.firstChild.style.width=used+'%'
  for(const [key,text] of [['role','meter'],['aria-label',label+' limit used'],['aria-valuemin','0'],['aria-valuemax','100'],['aria-valuenow',String(Math.round(used))]])bar.setAttribute(key,text)
  add('span',Math.round(used)+'% used')
  if(value.resetsAt){
   const date=new Date(value.resetsAt*1000),today=date.toDateString()===new Date().toDateString()
   add('small','Resets '+date.toLocaleString(undefined,{...(!today&&{weekday:'short'}),hour:'numeric',minute:'2-digit'}))
  }
  return row
 })
}
