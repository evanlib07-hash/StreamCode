// Only a ship is a version. Screenshots taken for checks stay on the crew cards.
const media=file=>'/preview-shots/'+encodeURIComponent(file)
const ink=a=>/^#[a-f0-9]{6}$/i.test(a?.color)?a.color:'#c8f560'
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

// Keep just the hovered tile and the large player decoded, even on long builds.
function filmstrip(game){
 const rail=element('div','sc-builds'),bar=element('div','sc-chips')
 const play=element('button','sc-play-build','Play build')
 const view=element('figure','sc-snapshot')
 rail.hidden=view.hidden=true
 rail.setAttribute('role','group');rail.setAttribute('aria-label','Build versions')
 rail.append(play,bar)
 view.innerHTML='<img alt=""><figcaption><span aria-live="polite"></span><button type="button">Back to live</button></figcaption>'
 game.append(view,rail)
 const poster=view.querySelector('img'),caption=view.querySelector('span'),back=view.querySelector('button')
 let hover,large,active,limit=0,skip,opener
 const versions=[]

 function stopHover(){release(hover);hover=null}
 function stopPlayer(){
  clearTimeout(skip)
  if(large){large.onended=large.onerror=null;release(large);large=null}
  active?.chip.setAttribute('aria-pressed','false')
 }
 function close(){
  stopPlayer();limit=0;active=null;view.hidden=true;play.textContent='Play build'
  play.classList.remove('sc-stop-build')
  game.classList.remove('sc-viewing')
  if(document.activeElement===back)opener?.focus({preventScroll:true})
 }
 function open(index){
  stopHover();stopPlayer()
  if(index>=(limit||versions.length))return close()
  active=versions[index]
  const {chip,src,movie,title,agent}=active
  chip.setAttribute('aria-pressed','true')
  caption.textContent=title
  back.textContent=game.dataset.source==='waiting'?'Close':'Back to live'
  view.style.setProperty('--author',ink(agent))
  poster.src=src;poster.hidden=false
  view.hidden=false;game.classList.add('sc-viewing')
  // A pruned clip, unavailable codec or blocked autoplay leaves a still.
  const next=()=>open(index+1)
  const still=()=>{
   stopPlayer();chip.setAttribute('aria-pressed','true')
   poster.hidden=false
   if(limit)skip=setTimeout(next,1600)
  }
  if(!movie)return still()
  const player=large=clip(movie,!limit)
  view.prepend(player)
  player.onplaying=()=>{if(large===player)poster.hidden=true}
  if(limit)player.onended=next
  player.onerror=still
  player.play().catch(()=>{if(large===player)still()})
 }
 back.onclick=close
 game.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&active){e.stopPropagation();close()}
 })
 play.onclick=()=>{
  if(limit)return close()
  opener=play;limit=versions.length;play.classList.add('sc-stop-build');play.textContent='Stop build';open(0)
 }

 function append(e,agent){
  const n=versions.length+1,note=e.note||'Preview'
  const chip=attribute(element('button','sc-version sc-latest'),agent)
  chip.dataset.version=n;chip.setAttribute('aria-pressed','false')
  chip.title='v'+n+' · '+note+' · '+agent.name
  const thumb=element('img'),label=element('span')
  const src=media(e.file),movie=e.clip?media(e.clip):null
  thumb.src=src;thumb.alt='';thumb.loading='lazy'
  label.append(element('b','','v'+n),document.createTextNode(' '+note))
  chip.append(thumb,label)
  chip.onmouseenter=()=>{
   stopHover()
   if(!movie)return
   const player=hover=clip(movie,true)
   chip.append(player)
   player.play().catch(()=>{if(hover===player)stopHover()})
  }
  chip.onmouseleave=stopHover
  chip.onclick=()=>{
   if(active?.chip===chip)return close()
   close();opener=chip;open(n-1)
  }
  versions.at(-1)?.chip.classList.remove('sc-latest')
  const version={chip,thumb,title:chip.title,src,movie,agent}
  versions.push(version);bar.append(chip);rail.hidden=false
  return version
 }
 return {
  append,close,
  get previous(){return versions.at(-1)},
  get playing(){return !!active},
  scroll(){bar.scrollLeft=bar.scrollWidth},
  hide(hidden){
   if(hidden)stopHover()
   const reveal=rail.hidden&&!hidden&&versions.length
   rail.hidden=hidden||!versions.length
   if(reveal)bar.scrollLeft=bar.scrollWidth
  },
  clear(){
   close();stopHover();bar.replaceChildren();versions.length=0;rail.hidden=true
   poster.removeAttribute('src')
  }
 }
}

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

function describe(task=''){
 const verbs={Read:'reading',Edit:'editing',Run:'running',List:'listing',Search:'searching',Use:'using',Generate:'generating',View:'viewing',
  Start:'starting',Focus:'focusing',Record:'recording',Check:'checking',Inspect:'inspecting',Reload:'reloading'}
 const [verb,...rest]=task.split(' ')
 return verbs[verb]?[verbs[verb],...rest].join(' '):'working'
}

export function timeline(game){
 const strip=filmstrip(game),feed=element('div','sc-feed'),effects=element('div','sc-effects')
 effects.setAttribute('aria-live','polite')
 game.append(effects,feed)
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let session,seen=null,source,folder,working,activityTimer,latestShip
 function flash(node,ms){
  effects.append(node)
  setTimeout(()=>node.remove(),ms)
  return node
 }
 function announce(){
  if(!working||!game.isConnected)return
  if(!strip.playing){
   const text=working.name+' is '+describe(working.task)+'…'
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

 function edit(e,agent,files){
  const row=attribute(element('div','sc-edit'),agent)
  const delta=element('small')
  delta.append(element('ins','','+'+(e.added||0)),element('del','','−'+(e.removed||0)))
  row.append(element('i'),element('b','',agent.name),element('span','',e.path||'file'),delta)
  feed.prepend(row)
  while(feed.children.length>4)feed.lastChild.remove()
  setTimeout(()=>{row.classList.add('sc-gone');setTimeout(()=>row.remove(),400)},9000)
  if(!e.previewPath||reduced.matches||!files.has(e.previewPath))return
  const pulse=attribute(element('div','sc-pulse'),agent)
  pulse.append(element('span','',e.path))
  flash(pulse,1400)
 }
 async function cut(previous,current){
  latestShip=current
  effects.querySelectorAll('.sc-caption,.sc-wipe,.sc-change').forEach(el=>el.remove())
  flash(attribute(element('div','sc-caption',current.title),current.agent),3300)
  if(!previous||reduced.matches)return
  const wipe=attribute(element('img','sc-wipe'),current.agent)
  wipe.alt='';wipe.src=previous.src
  flash(wipe,850)
  try{
   await Promise.all([wipe.decode(),current.thumb.decode()])
   if(current!==latestShip||reduced.matches||strip.playing)return
   for(const region of differences(wipe,current.thumb)){
    const box=attribute(element('i','sc-change'),current.agent)
    for(const key of ['left','top','width','height'])box.style[key]=region[key]*100+'%'
    flash(box,2000)
   }
  }catch{} // Old screenshots can have expired from disk.
 }

 return {
  reset,
  update(events,agents,sessionId,{enabled=true,files=new Set(),url,starting=false,working:busy=true}={}){
   const initial=seen===null||sessionId!==session||seen>events.length
   if(initial){
    reset();strip.clear();source=undefined;session=sessionId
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
     if(e.url!==source||e.folder!==folder)strip.clear()
     source=e.url;folder=e.folder
     if(i>=fresh){reset();visible=true}
     continue
    }
    if(!['file','ship','focus'].includes(e.kind))continue
    // Unrelated edits must not suppress an idle update on a quiet preview.
    if(e.kind==='file'&&e.previewPath===null)continue
    if(e.url&&source&&e.url!==source)continue
    const live=i>=fresh&&enabled&&!starting&&!strip.playing&&(!source||!url||url===source)
    const agent=agents.find(a=>a.id===e.id)||{id:e.id,name:'Agent'}
    if(e.kind==='ship'&&e.file){
     const previous=strip.previous
     const version=strip.append(e,agent)
     if(live)cut(previous,version)
     appended=true
    }else if(live&&e.kind==='file')edit(e,agent,files)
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
