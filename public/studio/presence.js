// The entire crew shares a layer in the host document. A preview can report
// geometry, but never supplies markup, colors, code, names or agent identities.
const LIMIT=8, FOCUS_MS=12000, IDLE_MS=20000
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const center=(el,origin)=>{
 const box=el.getBoundingClientRect()
 return {x:box.left-origin.left+box.width/2,y:box.top-origin.top+box.height/2}
}
const offset=(x,y,scale=1)=>'translate('+x+'px,'+y+'px) scale('+scale+')'

// Sample a curved arc between the current on-screen position and the next
// destination. The browser interpolates the frames, including during a resize.
function fly(a,from,to,back,reduced){
 const {avatar}=a
 a.flight?.cancel()
 a.dest=to
 avatar.style.transform=offset(to.x,to.y,back?.5:1)
 const distance=Math.hypot(to.x-from.x,to.y-from.y)
 if(reduced||distance<2){
  avatar.classList.remove('sc-flying')
  return
 }
 const lift=Math.min(distance*.22,88),bend=from.x<to.x?-1:1
 const frames=Array.from({length:13},(_,i)=>{
  const t=i/12,k=4*t*(1-t)
  const x=from.x+(to.x-from.x)*t+bend*lift*k*.6
  const y=from.y+(to.y-from.y)*t-lift*k
  return {transform:offset(x,y,back?1-t*.5:from.slot?.5+t*.5:1)}
 })
 avatar.classList.add('sc-flying')
 const animation=avatar.animate(frames,{duration:back?580:clamp(300+distance*.8,350,790),easing:'cubic-bezier(.32,.04,.17,1)'})
 a.flight=animation
 animation.onfinish=()=>avatar.classList.remove('sc-flying')
 return animation
}

// Try nearby points in rings. Keep the focus geometry exact even when several
// agents are working on the same component.
function separate(x,y,w,h,occupied,bubble){
 const bottom=Math.max(h/2,h-89),top=Math.min(83,bottom)
 for(let i=0;i<65;i++){
  const angle=i*Math.PI/4,radius=Math.ceil(i/8)*78
  const px=Math.round(clamp(x+radius*Math.cos(angle),32,w-32))
  const py=Math.round(clamp(y+radius*Math.sin(angle),top,bottom))
  for(const mirror of [px>w/2,px<=w/2]){
   const room=mirror?px:w-px
   if(i<64&&room<Math.min(104,w/2))continue
   const extent=Math.min(bubble+36,room)
   const left=px-(mirror?extent:27),right=px+(mirror?27:extent)
   if(i===64||occupied.every(p=>Math.abs(py-p.y)>p.clearance||left>p.right||right<p.left)){
    occupied.push({left,right,y:py,clearance:62})
    return {x:px,y:py,mirror,room}
   }
  }
 }
}

export function presence(layout){
 const game=layout.querySelector('.sc-game'),media=game.querySelector('.sc-media')
 const feed=game.querySelector('.sc-feed')
 const frame=media.querySelector('iframe'),overflow=layout.querySelector('.crew-overflow')
 const layer=document.createElement('div')
 layer.className='sc-presence'
 layer.setAttribute('aria-hidden','true')
 layout.append(layer)
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 const team=new Map(),touches=new Map()
 let roster=[],patches={},session,seen=null,raf=0
 const card=id=>layout.querySelector('.crew-card[data-agent="'+CSS.escape(id)+'"]')

 function send(id,target){
  if(!frame.contentWindow||!frame.hasAttribute('src'))return
  const url=new URL(frame.src)
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.origin===location.origin)return
  frame.contentWindow.postMessage({larp:'focus',id,...target},url.origin)
 }
 function message(data){
  if(data.larp==='ready'){
   for(const a of team.values())if(a.target)send(a.id,a.target)
  }else if(data.larp==='rect'){
   const a=team.get(data.id),{rect:r,width:w,height:h}=data
   if(!a?.target||!r||![r.x,r.y,r.w,r.h,w,h].every(Number.isFinite)||Math.min(w,h,r.w,r.h)<=0)return
   // Keep a normalized area so an edit to this file can reuse its last
   // location after the outline expires, even if the preview has resized.
   const spot={x:r.x/w,y:r.y/h,w:r.w/w,h:r.h/h}
   if(!Object.values(spot).every(Number.isFinite))return
   Object.assign(a.spot,spot)
   schedule()
  }
 }

 function paintBubble(a){
  const patch=patches[a.id]
  const code=a.avatar.querySelector('code')
  const text=patch?.lines?.length&&(patch.proposed||patch.name===a.file)
   ?patch.lines.slice(-2).map(line=>line.trim().slice(0,60)).join('\n'):''
  if(text!==code.textContent){code.textContent=text;schedule()}
 }
 function acquire(){
  let count=0,extra=0
  for(const a of team.values())if(a.avatar)count++
  for(const a of team.values()){
   if(a.avatar)continue
   if(count>=LIMIT){extra++;continue}
   const slot=card(a.id)
   if(!slot)continue
   const avatar=document.createElement('div')
   avatar.className='sc-avatar'
   avatar.dataset.agent=a.id
   avatar.style.setProperty('--sc-ink',a.color)
   avatar.innerHTML='<div class="sc-bot"><div class="sc-keys"><i></i><i></i></div><i class="sc-spark">{</i><i class="sc-spark">+</i><i class="sc-spark">}</i></div><div class="sc-bubble"><b></b><code></code></div>'
   avatar.firstChild.prepend(slot.querySelector('.crew-bot').cloneNode(true))
   avatar.querySelector('b').textContent=a.name
   const pos=slotPosition(a,layer.getBoundingClientRect())
   avatar.style.transform=offset(pos.x,pos.y,.5)
   if(!reduced.matches)avatar.classList.add('sc-flying')
   else avatar.hidden=true
   slot.classList.add('crew-away')
   layer.append(avatar)
   a.avatar=avatar
   paintBubble(a)
   count++
  }
  overflow.hidden=!extra
  overflow.textContent='+'+extra
  overflow.title=extra+' more working in the preview'
  schedule()
 }
 function active(a){
  clearTimeout(a.idle)
  a.idle=setTimeout(()=>home(a.id),IDLE_MS)
 }
 function spawn(id){
  let a=team.get(id)
  if(!a){
   const agent=roster.find(agent=>agent.id===id)
   if(!agent)return
   const color=/^#[a-f0-9]{6}$/i.test(agent.color)?agent.color:'#68c9ff'
   a={id,name:agent.name||agent.role||'Agent',color}
   team.set(id,a)
   acquire()
  }
  if(a.returning){
   a.returning=false
   a.flight?.cancel()
   a.avatar.classList.remove('sc-returning')
  }
  a.shipped=0
  a.avatar?.classList.remove('sc-celebrating')
  active(a)
  schedule()
  return a
 }
 function clearTarget(a){
  clearTimeout(a.fade)
  if(a.target)send(a.id,{clear:true})
  a.target=null
  a.focus?.remove()
  a.focus=null
 }
 function move(id,event){
  const a=spawn(id)
  if(!a)return
  clearTarget(a)
  a.file=null
  a.spot={}
  a.target=event.selector?{selector:event.selector}:{rect:event.rect}
  const focus=document.createElement('div'),tag=document.createElement('span')
  focus.className='sc-focus'
  focus.dataset.agent=id
  focus.style.setProperty('--sc-ink',a.color)
  focus.hidden=true
  tag.textContent=a.name+(event.note?' · '+event.note:'')
  tag.title=tag.textContent
  focus.append(tag)
  layer.prepend(focus)
  a.focus=focus
  a.fade=setTimeout(()=>clearTarget(a),FOCUS_MS)
  send(id,a.target)
 }
 function place(id,event){
  const a=spawn(id)
  if(!a)return
  const key=event.previewPath||event.fileId||event.path
  if(a.target)touches.set(key,a.spot)
  else a.spot=touches.get(key)
  a.file=event.path
  if(!a.avatar)return
  paintBubble(a)
  clearTimeout(a.place)
  a.avatar.classList.remove('sc-placing')
  // Restart even when two edits arrive during a single animation.
  void a.avatar.offsetWidth
  a.avatar.classList.add('sc-placing')
  a.place=setTimeout(()=>a.avatar?.classList.remove('sc-placing'),690)
 }
 function celebrate(id){
  const a=spawn(id)
  if(!a)return
  clearTarget(a)
  a.shipped=performance.now()+1200
  a.avatar?.classList.add('sc-celebrating')
 }
 function dispose(a){
  clearTarget(a)
  clearTimeout(a.idle);clearTimeout(a.place)
  a.flight?.cancel()
  a.avatar?.remove()
  card(a.id)?.classList.remove('crew-away')
  team.delete(a.id)
 }
 function slotPosition(a,origin){
  const icon=card(a.id)?.querySelector('.crew-bot')
  const box=layout.querySelector('.crew-cards').getBoundingClientRect()
  if(icon&&icon.getBoundingClientRect().width){
   const pos=center(icon,origin)
   pos.y=clamp(pos.y,box.top-origin.top,box.bottom-origin.top-8)
   return {...pos,slot:true}
  }
  return {x:origin.width/2,y:origin.height-12,slot:true}
 }
 function home(id){
  const a=team.get(id)
  if(!a||a.returning)return
  const finish=()=>{dispose(a);acquire()}
  clearTarget(a)
  clearTimeout(a.idle)
  // A final ship and turn completion can arrive in the same state update.
  if(a.avatar&&a.shipped>performance.now()&&!reduced.matches){
   a.idle=setTimeout(()=>home(id),a.shipped-performance.now())
   return
  }
  if(!a.avatar||!a.dest||reduced.matches)return finish()
  a.returning=true
  a.avatar.classList.add('sc-returning')
  const origin=layer.getBoundingClientRect()
  const flight=fly(a,center(a.avatar,origin),slotPosition(a,origin),true,false)
  if(flight)flight.onfinish=finish
  else finish()
 }

 function position(){
  raf=0
  const origin=layer.getBoundingClientRect(),box=media.getBoundingClientRect()
  const w=box.width,h=box.height,occupied=[],labels=[]
  if(!w||!h)return
  const controls=game.querySelector('.sc-overlay')?.offsetHeight||0
  // The feed grows upward as edits arrive. Keep sprites and code bubbles
  // clear of it, then let them settle closer to their chips when it empties.
  const edits=feed?.getBoundingClientRect()
  if(edits?.height)occupied.push({
   left:edits.left-origin.left,right:edits.right-origin.left,
   y:edits.top-origin.top+edits.height/2,clearance:edits.height/2+33
  })
  for(const a of team.values()){
   if(a.returning)continue
   if(!a.avatar)continue
   const r=a.spot
   let x=w-44,y=h*.5
   if(a.shipped){
    const chip=[...game.querySelectorAll('.sc-version')].findLast(el=>el.dataset.agent===a.id)
    if(chip){
     x=center(chip,origin).x
     y=chip.getBoundingClientRect().top-origin.top-32
    }
   }else if(r?.w){
    const left=clamp(r.x*w,0,w),top=clamp(r.y*h,0,h)
    x=clamp((r.x+r.w)*w,0,w);y=clamp((r.y+r.h)*h,0,h)
    if(a.focus){
     a.focus.hidden=x<=left||y<=top
     Object.assign(a.focus.style,{left:left+'px',top:top+'px',width:(x-left)+'px',height:(y-top)+'px'})
     const tag=a.focus.firstChild
     const tx=clamp(left,6,w-210),ty=clamp(top<controls+25?top+5:top-25,controls,h-28)
     tag.style.left=tx-left+'px'
     tag.style.top=ty-top+'px'
     // A stack of agents on one target shares one visible focus label.
     // Hovering any of those cards reveals its own note.
     const shared=labels.some(p=>Math.abs(tx-p.x)<130&&Math.abs(ty-p.y)<22)
     tag.classList.toggle('sc-shared',shared)
     if(!a.focus.hidden&&!shared){
      labels.push({x:tx,y:ty})
      occupied.push({left:tx,right:tx+tag.offsetWidth,y:ty+10,clearance:40})
     }
    }
   }
   const bubble=!a.shipped&&a.avatar.querySelector('code').textContent?180:Math.min(180,20+a.name.length*8)
   const point=separate(x,y,w,h,occupied,bubble)
   a.avatar.hidden=false
   a.avatar.classList.toggle('sc-mirror',point.mirror)
   a.avatar.style.setProperty('--sc-room',point.room-36+'px')
   if(a.dest&&Math.abs(point.x-a.dest.x)<1&&Math.abs(point.y-a.dest.y)<1)continue
   const from=a.dest?center(a.avatar,origin):slotPosition(a,origin)
   fly(a,from,point,false,reduced.matches)
  }
 }
 function schedule(){
  if(!raf&&team.size)raf=requestAnimationFrame(position)
 }
 function mount(){
  const parent=document.fullscreenElement===game||game.classList.contains('sc-floating')?game:layout
  if(layer.parentElement!==parent)parent.append(layer)
  layer.hidden=game.matches('.sc-viewing,.sc-detached')
  schedule()
 }
 const resize=new ResizeObserver(schedule)
 resize.observe(media)
 if(feed)resize.observe(feed)
 new MutationObserver(mount).observe(game,{attributes:true,attributeFilter:['class']})
 reduced.addEventListener('change',()=>{
  if(reduced.matches)for(const a of team.values())if(a.flight?.playState==='running')a.flight.finish()
 })
 document.addEventListener('fullscreenchange',mount)
 layout.addEventListener('scroll',schedule,true)

 // Link both directions, including keyboard navigation. No preview code is
 // involved in handling hover or painting the corresponding card and edits.
 let highlighted
 function highlight(id){
  highlighted=id
  const color=roster.find(a=>a.id===id)?.color
  for(const el of layout.querySelectorAll('[data-agent]')){
   const on=!!id&&el.dataset.agent===id
   el.classList.toggle('sc-linked',on)
   if(on&&/^#[a-f0-9]{6}$/i.test(color))el.style.setProperty('--sc-ink',color)
  }
 }
 const selector='.crew-card,.sc-version,.sc-focus'
 const linkOf=el=>el?.closest?.(selector)?.dataset.agent
 for(const event of ['pointerover','focusin'])layout.addEventListener(event,e=>{
  const id=linkOf(e.target)
  if(id&&id!==highlighted)highlight(id)
 })
 for(const event of ['pointerout','focusout'])layout.addEventListener(event,e=>{
  if(highlighted&&linkOf(e.target)&&linkOf(e.relatedTarget)!==highlighted)highlight(null)
 })

 function reset(){
  for(const a of team.values())dispose(a)
  touches.clear()
  overflow.hidden=true
  if(highlighted)highlight(null)
 }
 function update(events,agents,snippets,sessionId,enabled){
  roster=agents
  patches=snippets||{}
  if(session!==sessionId||seen===null||seen>events.length){
   reset();session=sessionId;seen=events.length
  }
  const fresh=events.slice(seen)
  seen=events.length
  if(!enabled){
   if(team.size)reset()
   return
  }
  for(const e of fresh){
   if(e.kind==='preview')reset()
   else if(e.kind==='focus')move(e.id,e)
   else if(e.kind==='file'&&e.previewPath!==null)place(e.id,e)
   else if(e.kind==='ship')celebrate(e.id)
   else if(e.kind==='finish'||e.kind==='crash')home(e.id)
   else if(e.kind==='tool'&&team.has(e.id))active(team.get(e.id))
  }
  for(const a of team.values())if(a.avatar)paintBubble(a)
  if(highlighted&&fresh.length)highlight(highlighted)
 }
 return {update,message,spawn,move,place,celebrate,return:home,reset}
}
