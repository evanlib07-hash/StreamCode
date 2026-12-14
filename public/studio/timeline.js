// Only a ship is a version. Screenshots taken for checks stay on the agent rows.
const media=file=>'/preview-shots/'+encodeURIComponent(file)
const ink=a=>/^#[a-f0-9]{6}$/i.test(a?.color)?a.color:'#79d18a'
const clock=s=>Number.isFinite(s)?String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0'):'--:--'
function element(tag,cls='',text=''){
 const el=document.createElement(tag)
 el.className=cls;el.textContent=text
 if(tag==='button')el.type='button'
 return el
}
function attribute(el,agent){
 el.dataset.agent=agent.id
 el.style.setProperty('--author',ink(agent))
 return el
}
function clip(src,loop){
 const video=element('video')
 video.muted=true;video.playsInline=true;video.loop=loop;video.src=src
 return video
}
function release(video){
 if(!video)return
 video.remove();video.pause();video.removeAttribute('src');video.load()
}
function picture(src){
 const img=new Image()
 img.src=src
 return img
}
const editable=el=>el?.closest?.('input,select,textarea,[contenteditable],dialog')

// Difference a tiny copy of each shot. Group adjacent changed pixels so a
// moving object gets one outline instead of hundreds of flashing dots.
function differences(before,after){
 const w=64,h=36
 const canvas=element('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 function pixels(img){
  ctx.clearRect(0,0,w,h);ctx.drawImage(img,0,0,w,h)
  return ctx.getImageData(0,0,w,h).data
 }
 const a=pixels(before),b=pixels(after),changed=new Set(),regions=[]
 for(let i=0;i<a.length;i+=4){
  if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>85)changed.add(i/4)
 }
 for(const start of changed){
  let left=w,right=0,top=h,bottom=0,size=0
  const todo=[start]
  while(todo.length){
   const p=todo.pop()
   if(!changed.delete(p))continue
   const x=p%w,y=Math.floor(p/w)
   left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);size++
   if(x)todo.push(p-1)
   if(x<w-1)todo.push(p+1)
   todo.push(p-w,p+w)
  }
  if(size>=3)regions.push({size,left:left/w,top:top/h,width:(right-left+1)/w,height:(bottom-top+1)/h})
 }
 return regions.sort((a,b)=>b.size-a.size).slice(0,5)
}
// Cached per version. Old screenshots can have expired from disk.
function regionsOf(version,previous){
 if(!previous)return Promise.resolve([])
 version.regions??=(async()=>{
  const before=picture(previous.src),after=picture(version.src)
  await Promise.all([before.decode(),after.decode()])
  return differences(before,after)
 })().catch(()=>[])
 return version.regions
}
function outline(region,agent,label){
 const box=attribute(element('i','sc-change'),agent)
 for(const key of ['left','top','width','height'])box.style[key]=region[key]*100+'%'
 if(label)box.append(element('span','',label))
 return box
}

// "$ larp log": one row per version, newest first. Selecting a row plays its
// clip in the preview. The montage (Play build) shares the same viewer.
function versionLog(game,host){
 const pane=element('section','sc-log'),head=element('div','sc-log-head')
 const bar=element('div','sc-chips'),play=element('button','sc-play-build','▶ play build')
 const diff=element('section','sc-diffpane')
 pane.hidden=diff.hidden=true
 pane.setAttribute('aria-label','Build versions')
 bar.setAttribute('role','group');bar.setAttribute('aria-label','Versions, newest first')
 head.append(element('span','sc-log-title','$ larp log'),play)
 pane.append(head,bar)
 host.prepend(pane)
 pane.after(diff)
 const view=element('figure','sc-snapshot')
 view.hidden=true
 view.innerHTML='<img alt=""><div class="sc-changes"></div><figcaption class="sc-clipbar"><b>▶ clip</b><span class="sc-clip-title" aria-live="polite"></span><i class="sc-progress"><i></i></i><time>--:-- / --:--</time><span class="sc-steps"><button type="button" class="sc-older" title="Older version (←)" aria-label="Older version">←</button><button type="button" class="sc-newer" title="Newer version (→)" aria-label="Newer version">→</button></span><button type="button" class="sc-live" title="Back to the live game (Esc)"><kbd>esc</kbd> live</button></figcaption>'
 game.append(view)
 const $=s=>view.querySelector(s)
 const poster=$('img'),changes=$('.sc-changes'),label=$('.sc-clipbar b'),caption=$('.sc-clip-title')
 const progress=$('.sc-progress i'),time=$('time'),back=$('.sc-live'),older=$('.sc-older'),newer=$('.sc-newer')
 let large,active,limit=0,skip,opener,hidden=true
 const versions=[]

 function stopPlayer(){
  clearTimeout(skip)
  if(large){large.onended=large.onerror=large.ontimeupdate=null;release(large);large=null}
  active?.chip.setAttribute('aria-pressed','false')
  changes.replaceChildren()
 }
 function close(){
  const had=!!active
  stopPlayer();limit=0;active=null;view.hidden=true;play.textContent='▶ play build'
  play.classList.remove('sc-stop-build')
  game.classList.remove('sc-viewing')
  host.classList.remove('sc-reviewing');diff.hidden=true
  if(had&&(document.activeElement===back||view.contains(document.activeElement)))opener?.focus({preventScroll:true})
 }
 function tick(){
  if(!large)return
  const d=large.duration,t=large.currentTime
  progress.style.width=(Number.isFinite(d)&&d>0?Math.min(1,t/d)*100:0)+'%'
  time.textContent=clock(t)+' / '+clock(d)
 }
 // Fit the dashed change outline to the contained screenshot.
 function fit(){
  const w=view.clientWidth,h=view.clientHeight,iw=poster.naturalWidth,ih=poster.naturalHeight
  if(!w||!h||!iw||!ih)return
  const s=Math.min(w/iw,h/ih)
  Object.assign(changes.style,{left:(w-iw*s)/2+'px',top:(h-ih*s)/2+'px',width:iw*s+'px',height:ih*s+'px'})
 }
 new ResizeObserver(fit).observe(view)
 poster.addEventListener('load',fit)
 async function outlineFor(version,index){
  const regions=await regionsOf(version,versions[index-1])
  if(active!==version)return
  const delta=version.added||version.removed?' +'+version.added+' -'+version.removed:''
  changes.replaceChildren(...regions.slice(0,3).map((r,i)=>outline(r,version.agent,i?'':'changed · '+(version.path||'build')+delta)))
  fit()
 }
 function paintDiff(version){
  const lines=version.diff?.lines||[]
  diff.hidden=!lines.length
  host.classList.toggle('sc-reviewing',!!lines.length)
  if(!lines.length)return
  const index=versions.indexOf(version)
  const headline=element('div','sc-log-title','diff '+(index?'v'+index+'..':'')+'v'+(index+1)+'  '+version.diff.name)
  diff.replaceChildren(headline,...lines.map(line=>element('div',line[0]==='-'?'sc-del':line[0]==='+'?'sc-add':'sc-ctx',line[0]+' '+line.slice(1).trim())))
 }
 function open(index){
  stopPlayer()
  if(index<0||index>=(limit||versions.length))return close()
  active=versions[index]
  const {chip,src,movie,agent}=active
  chip.setAttribute('aria-pressed','true')
  label.textContent=limit?'▶ build '+(index+1)+'/'+limit:'▶ clip'
  caption.textContent=active.title
  back.lastChild.textContent=game.dataset.source==='waiting'?' close':' live'
  older.disabled=index===0;newer.disabled=index===versions.length-1
  view.style.setProperty('--author',ink(agent))
  poster.src=src;poster.hidden=false
  progress.style.width='0';time.textContent='--:-- / --:--'
  view.hidden=false;game.classList.add('sc-viewing')
  paintDiff(active)
  outlineFor(active,index)
  // A pruned clip, unavailable codec or blocked autoplay leaves a still.
  const next=()=>open(index+1)
  const still=()=>{
   if(large){large.onended=large.onerror=large.ontimeupdate=null;release(large);large=null}
   poster.hidden=false
   if(limit)skip=setTimeout(next,1600)
  }
  if(!movie)return still()
  const player=large=clip(movie,!limit)
  view.prepend(player)
  player.onplaying=()=>{if(large===player)poster.hidden=true}
  player.ontimeupdate=tick
  player.onloadedmetadata=tick
  if(limit)player.onended=next
  player.onerror=still
  player.play().catch(()=>{if(large===player)still()})
 }
 function step(delta){
  if(!active)return
  const index=versions.indexOf(active)+delta
  if(index<0||index>=versions.length)return
  limit=0;play.textContent='▶ play build';play.classList.remove('sc-stop-build')
  const {chip}=versions[index]
  opener=chip
  open(index)
  // Keep keyboard focus on the row being reviewed.
  if(host.contains(document.activeElement))chip.focus({preventScroll:true})
  chip.scrollIntoView({block:'nearest'})
 }
 back.onclick=close
 older.onclick=()=>step(-1)
 newer.onclick=()=>step(1)
 document.addEventListener('keydown',e=>{
  if(!active||e.ctrlKey||e.metaKey||e.altKey||editable(e.target))return
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
 })
 play.onclick=()=>{
  if(limit)return close()
  close()
  opener=play;limit=versions.length;play.classList.add('sc-stop-build');play.textContent='■ stop build';open(0)
 }

 function append(e,agent,{added=0,removed=0,path='',diff:patch=null}={}){
  const n=versions.length+1,note=e.note||'Preview'
  const id=(/^\d+-([0-9a-f]{6})\.png$/.exec(e.file)?.[1]||'').slice(0,4)
  const chip=attribute(element('button','sc-version sc-latest'),agent)
  chip.dataset.version=n;chip.setAttribute('aria-pressed','false')
  const title='v'+n+' '+id+'  '+(agent.name||'Agent').toLowerCase()+' · '+note
  chip.title=title+(added||removed?'  +'+added+' -'+removed:'')
  const delta=element('small')
  delta.append(element('ins','','+'+added),element('del','','-'+removed))
  chip.append(element('b','','v'+n),element('code','',id),element('em','',agent.name||'Agent'),element('span','',note),delta)
  chip.onclick=()=>{
   if(active?.chip===chip&&!limit)return close()
   close();opener=chip;open(n-1)
  }
  versions.at(-1)?.chip.classList.remove('sc-latest')
  const version={chip,title,src:media(e.file),movie:e.clip?media(e.clip):null,agent,added,removed,path,diff:patch}
  versions.push(version);bar.prepend(chip);pane.hidden=hidden
  return version
 }
 return {
  append,close,
  get previous(){return versions.at(-1)},
  get playing(){return !!active},
  flash(version){
   const {chip}=version
   chip.classList.remove('sc-fresh')
   void chip.offsetWidth
   chip.classList.add('sc-fresh')
   setTimeout(()=>chip.classList.remove('sc-fresh'),1300)
  },
  scroll(){bar.scrollTop=0},
  hide(value){
   hidden=value||!versions.length
   const reveal=pane.hidden&&!hidden
   pane.hidden=hidden
   if(reveal)bar.scrollTop=0
  },
  clear(){
   close();bar.replaceChildren();versions.length=0;pane.hidden=hidden=true
   poster.removeAttribute('src')
  }
 }
}

function describe(task=''){
 const verbs={Read:'reading',Edit:'editing',Run:'running',List:'listing',Search:'searching',Use:'using',Generate:'generating',View:'viewing',
  Start:'starting',Focus:'focusing',Record:'recording',Check:'checking',Inspect:'inspecting',Reload:'reloading'}
 const [verb,...rest]=task.split(' ')
 return verbs[verb]?[verbs[verb],...rest].join(' '):'working'
}

export function timeline(game,host=game){
 const strip=versionLog(game,host),feed=element('div','sc-feed'),effects=element('div','sc-effects')
 effects.setAttribute('aria-live','polite')
 game.append(effects,feed)
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let session,seen=null,source,folder,working,activityTimer,latestShip
 const pending=new Map()
 function flash(node,ms){
  effects.append(node)
  setTimeout(()=>node.remove(),ms)
  return node
 }
 function announce(){
  if(!working||!game.isConnected)return
  if(!strip.playing){
   const text=working.name+': '+describe(working.task)+'…'
   flash(attribute(element('div','sc-activity',text),working),4800)
  }
  activityTimer=setTimeout(announce,10000)
 }
 function restartActivity(){
  clearTimeout(activityTimer)
  effects.querySelector('.sc-activity')?.remove()
  if(working)activityTimer=setTimeout(announce,10000)
 }
 function reset(){
  working=latestShip=null;restartActivity();strip.close();strip.hide(true)
  game.classList.remove('sc-working')
  effects.replaceChildren();feed.replaceChildren()
 }

 function edit(e,agent){
  const row=attribute(element('div','sc-edit'),agent)
  const delta=element('small')
  delta.append(element('ins','','+'+(e.added||0)),element('del','','-'+(e.removed||0)))
  row.append(element('b','',agent.name),element('span','',e.path||'file'),delta)
  feed.prepend(row)
  while(feed.children.length>4)feed.lastChild.remove()
  setTimeout(()=>{row.classList.add('sc-gone');setTimeout(()=>row.remove(),400)},9000)
 }
 // The new row flashes once. The changed area gets a brief dashed outline.
 async function cut(previous,current){
  latestShip=current
  strip.flash(current)
  effects.querySelectorAll('.sc-change').forEach(el=>el.remove())
  if(!previous||reduced.matches)return
  const regions=await regionsOf(current,previous)
  if(current!==latestShip||reduced.matches||strip.playing)return
  for(const region of regions.slice(0,3))flash(outline(region,current.agent),2000)
 }

 return {
  reset,
  update(events,agents,sessionId,{enabled=true,url,starting=false,working:busy=true,snippets={}}={}){
   const initial=seen===null||sessionId!==session||seen>events.length
   if(initial){
    reset();strip.clear();source=undefined;session=sessionId;pending.clear()
   }
   const fresh=initial?events.length:seen
   // Base history on the events. A restored chat has no running server and
   // a manual URL must never become the source for subsequent agent ships.
   const show=enabled&&!starting||game.dataset.source==='waiting'
   if(!show&&strip.playing)strip.close()
   let appended=false,visible=false
   for(let i=initial?0:seen;i<events.length;i++){
    const e=events[i]
    if(e.kind==='preview'){
     if(e.url!==source||e.folder!==folder){strip.clear();pending.clear()}
     source=e.url;folder=e.folder
     if(i>=fresh){reset();visible=true}
     continue
    }
    if(!['file','ship','focus'].includes(e.kind))continue
    // Each version reports the lines its author changed since their last ship.
    if(e.kind==='file'){
     const sum=pending.get(e.id)||{added:0,removed:0,path:''}
     sum.added+=e.added||0;sum.removed+=e.removed||0;sum.path=e.path||sum.path
     pending.set(e.id,sum)
    }
    // Unrelated edits must not suppress an idle update on a quiet preview.
    if(e.kind==='file'&&e.previewPath===null)continue
    if(e.url&&source&&e.url!==source)continue
    const live=i>=fresh&&enabled&&!starting&&!strip.playing&&(!source||!url||url===source)
    const agent=agents.find(a=>a.id===e.id)||{id:e.id,name:'Agent'}
    if(e.kind==='ship'&&e.file){
     const previous=strip.previous,sum=pending.get(e.id)||{added:0,removed:0,path:''}
     pending.delete(e.id)
     // Only a fresh ship can borrow the author's current excerpt.
     const patch=i>=fresh?snippets?.[e.id]:null
     const diff=patch?.lines?.length&&!patch.proposed?{name:String(patch.name),lines:patch.lines.slice(0,9).map(String)}:null
     const version=strip.append(e,agent,{...sum,diff})
     if(live)cut(previous,version)
     appended=true
    }else if(live&&e.kind==='file')edit(e,agent)
    if(live)visible=true
   }
   seen=events.length
   strip.hide(!show)
   if(appended)strip.scroll()
   const wasWorking=!!working
   const active=busy?agents.filter(a=>a.status==='active'):[]
   const last=active.length&&events.findLast(e=>e.kind==='tool'&&active.some(a=>a.id===e.id))
   working=active.find(a=>a.id===last?.id)||active[0]
   game.classList.toggle('sc-working',!!working)
   if(working)game.style.setProperty('--working',ink(working))
   if(visible||wasWorking!==!!working)restartActivity()
  }
 }
}
