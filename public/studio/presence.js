// The entire crew shares a layer in the host document. A preview can report
// geometry, but never supplies markup, colors, code, names or agent identities.
const LIMIT=8, IDLE_MS=20000, MOVE_MS=160
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const offset=(x,y)=>'translate('+x+'px,'+y+'px)'
const hits=(a,b)=>a.left<b.right+3&&a.right>b.left-3&&a.top<b.bottom+3&&a.bottom>b.top-3
const round=n=>Math.round(n)
const agentLabel=(agent,name)=>agent.testing?'▶ '+name+' · testing':name

// A cursor hangs below a focus corner, extending left. Its diff sits to the
// right of the corner or, when mirrored, below the cursor and extending left.
function footprint(px,py,mirror,{cw,ch,bw,bh}){
 const rects=[{left:px-cw,top:py+2,right:px,bottom:py+2+ch}]
 if(bw)rects.push(mirror
  ?{left:px-bw,top:py+4+ch,right:px,bottom:py+4+ch+bh}
  :{left:px+6,top:py+2,right:px+6+bw,bottom:py+2+bh})
 return rects
}

// Try nearby points in rings. Keep the focus geometry exact even when several
// agents are working on the same component, and keep cursors and diffs apart.
function separate(x,y,w,h,occupied,size,top){
 const inside=r=>r.left>=2&&r.right<=w-2&&r.top>=top&&r.bottom<=h-2
 for(let i=0;i<65;i++){
  const angle=i*Math.PI/4,radius=Math.ceil(i/8)*28
  const px=round(clamp(x+radius*Math.cos(angle),size.cw+2,w-2))
  const py=round(clamp(y+radius*Math.sin(angle),top-2,h-size.ch-4))
  for(const mirror of [false,true]){
   if(mirror&&!size.bw)continue
   const rects=footprint(px,py,mirror,size)
   if(rects.every(inside)&&rects.every(r=>occupied.every(o=>!hits(r,o)))){
    occupied.push(...rects)
    return {x:px,y:py,mirror}
   }
  }
 }
 const px=round(clamp(x,size.cw+2,w-2)),py=round(clamp(y,top-2,h-size.ch-4))
 const mirror=!!size.bw&&px+6+size.bw>w-2
 occupied.push(...footprint(px,py,mirror,size))
 return {x:px,y:py,mirror}
}

// "nova: canvas 468,182 264×264" or "atlas: #hud". Text only, never markup.
const title=(name,event)=>name.toLowerCase()+': '+(event.selector?String(event.displaySelector??event.selector).slice(0,120)
 :'canvas '+round(event.rect.x)+','+round(event.rect.y)+' '+round(event.rect.w)+'×'+round(event.rect.h))

export function presence(layout){
 const game=layout.querySelector('.sc-game'),media=game.querySelector('.sc-media')
 const feed=game.querySelector('.sc-feed'),notice=media.querySelector('.sc-test-notice')
 const frame=media.querySelector('iframe'),overflow=layout.querySelector('.crew-overflow')
 const layer=document.createElement('div')
 layer.className='sc-presence'
 layer.setAttribute('aria-hidden','true')
 layout.append(layer)
 // Play mode collapses everything to one status line at the bottom of the game.
 const status=document.createElement('div')
 status.className='sc-status';status.hidden=true
 status.innerHTML='<span class="sc-status-crew"></span><button type="button" class="sc-overlay-toggle" aria-pressed="false" title="Show agent boxes (o)"></button>'
 game.append(status)
 const statusCrew=status.firstChild,toggle=status.lastChild
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 const team=new Map(),touches=new Map()
 let roster=[],patches={},session,seen=null,raf=0,shown=false
 const card=id=>layout.querySelector('.crew-card[data-agent="'+CSS.escape(id)+'"]')

 function send(a,clear=false){
  if(!frame.contentWindow||!frame.hasAttribute('src'))return
  const url=new URL(frame.src)
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.origin===location.origin)return
  const target=clear?{clear:true}:{...a.target,color:a.color,visualization:document.body.dataset.visualization||'terminal',
   reduced:reduced.matches,collapsed:layer.classList.contains('sc-collapsed')}
  frame.contentWindow.postMessage({larp:'focus',id:a.id,...target},url.origin)
 }
 function refresh(){
  for(const a of team.values())if(a.target)send(a)
  schedule()
 }
 function message(data){
  if(data.larp==='ready'){
   refresh()
  }else if(data.larp==='rect'){
   const a=team.get(data.id),{rect:r,width:w,height:h}=data
   if(!a?.target||a.mark!==data.mark)return
   if(data.hidden===true){
    // A missing target has no direction. Use the last known position, or
    // the right edge when the game has never supplied a visible rectangle.
    const {x=1,y=.5}=data.edge||a.spot
    if(![x,y].every(Number.isFinite))return
    Object.assign(a.spot,{x:clamp(x,0,1),y:clamp(y,0,1),w:0,h:0})
    a.focus.dataset.style='edge'
    schedule()
    return
   }
   if(!r||![r.x,r.y,r.w,r.h,w,h].every(Number.isFinite)||Math.min(w,h,r.w,r.h)<=0)return
   // Keep a normalized area so an edit to this file can reuse its last
   // location after the outline expires, even if the preview has resized.
   const spot={x:r.x/w,y:r.y/h,w:r.w/w,h:r.h/h}
   if(!Object.values(spot).every(Number.isFinite))return
   Object.assign(a.spot,spot)
   const style=['outline','ellipse'].includes(data.style)?data.style:'box'
   if(a.focus.dataset.style!==style)a.focus.dataset.style=style
   schedule()
  }
 }

 // The last two changed lines as a real diff: "-" removals, "+" additions.
 function paintBubble(a){
  const patch=patches[a.id]
  const lines=patch?.lines?.length&&(patch.proposed||patch.name===a.file)
   ?patch.lines.slice(-2).map(line=>String(line).slice(0,1)+' '+String(line).slice(1).trim().slice(0,60)):[]
  const key=lines.join('\n')
  if(key===a.code)return
  a.code=key
  const code=a.avatar.querySelector('code')
  code.replaceChildren(...lines.map(line=>{
   const row=document.createElement('span')
   row.className=line[0]==='-'?'sc-del':line[0]==='+'?'sc-add':''
   row.textContent=line
   return row
  }))
  a.avatar.querySelector('.sc-bubble').hidden=!lines.length
  schedule()
 }
 // The roster already contains the same current task as the crew table.
 // Never copy a selector, filename or raw tool argument into a private chip.
 function paintCursor(a){
  const agent=roster.find(agent=>agent.id===a.id)
  if(!agent)return
  const name=agent.name||agent.role||'Agent',task=agent.task||'Planning the next step'
  const safe=document.body.classList.contains('stream-safe')
  const label=agentLabel(agent,name)
  const key=[label,task,safe,a.waking].join('\n')
  if(key===a.label)return
  a.label=key
  a.name=name
  if(a.avatar){
   const cursor=a.avatar.firstChild
   cursor.querySelector('b').textContent=a.waking&&!agent.testing?name+' · back on it':label
   cursor.querySelector('small').textContent=task
  }
  if(a.focus){
   const tag=a.focus.firstChild
   tag.textContent=safe||agent.testing?label:title(name,a.target)
   tag.title=label+' · '+task
  }
  schedule()
 }
 function acquire(){
  let count=0,extra=0
  for(const a of team.values())if(a.avatar)count++
  for(const a of team.values()){
   if(a.avatar)continue
   if(count>=LIMIT){extra++;continue}
   const avatar=document.createElement('div')
   avatar.className='sc-avatar sc-arriving'
   avatar.dataset.agent=a.id
   avatar.style.setProperty('--sc-ink',a.color)
   avatar.innerHTML='<span class="sc-cursor"><b></b><small></small></span><div class="sc-bubble" hidden><code></code></div>'
   card(a.id)?.classList.add('crew-away')
   layer.append(avatar)
   a.avatar=avatar
   a.code=a.label=null
   paintCursor(a)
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
  a.idle=setTimeout(()=>{
   if(roster.some(agent=>agent.id===a.id&&agent.testing))active(a)
   else home(a.id)
  },IDLE_MS)
 }
 function spawn(id){
  let a=team.get(id)
  if(!a){
   const agent=roster.find(agent=>agent.id===id)
   if(!agent)return
   const color=/^#[a-f0-9]{6}$/i.test(agent.color)?agent.color:'#68c9ff'
   a={id,name:agent.name||agent.role||'Agent',color,spot:{}}
   team.set(id,a)
   acquire()
  }
  if(a.returning){
   a.returning=false
   clearTimeout(a.leaving)
   a.avatar?.classList.remove('sc-returning')
  }
  active(a)
  schedule()
  return a
 }
 function welcome(id,resumed){
  const a=spawn(id)
  if(!a)return
  a.entering=true
  if(resumed){
   a.waking=true
   clearTimeout(a.wake)
   a.wake=setTimeout(()=>{a.waking=false;paintCursor(a)},1900)
  }
 }
 function clearTarget(a){
  clearTimeout(a.fade)
  if(a.target)send(a,true)
  a.target=null
  a.mark=undefined
  a.focus?.remove()
  a.focus=null
 }
 function move(id,event){
  const a=spawn(id)
  if(!a)return
  clearTarget(a)
  a.testOnly=false
  a.file=null
  a.spot={}
  a.target=event.selector?{selector:event.selector}:{rect:event.rect}
  a.target.style=event.style||'auto'
  if(/^[23]d:/.test(event.selector))a.mark=event.selector.slice(3)
  const focus=document.createElement('div'),tag=document.createElement('span')
  focus.className='sc-focus'
  focus.dataset.agent=id
  focus.style.setProperty('--sc-ink',a.color)
  focus.hidden=true
  focus.append(tag)
  layer.prepend(focus)
  a.focus=focus
  a.label=null
  paintCursor(a)
  // The box stays until this agent focuses elsewhere, ships, finishes or goes idle.
  send(a)
 }
 function place(id,event){
  const a=spawn(id)
  if(!a)return
  a.testOnly=false
  const key=event.previewPath||event.fileId||event.path
  if(a.target)touches.set(key,a.spot)
  else a.spot=touches.get(key)||{}
  a.file=event.path
  if(!a.avatar)return
  paintBubble(a)
  clearTimeout(a.place)
  a.avatar.classList.remove('sc-placing')
  // Restart even when two edits arrive during a single highlight.
  void a.avatar.offsetWidth
  a.avatar.classList.add('sc-placing')
  a.place=setTimeout(()=>a.avatar?.classList.remove('sc-placing'),690)
 }
 // A ship clears the cursor. The new log row flashes instead.
 function celebrate(id){
  const a=team.get(id)
  if(!a)return
  dispose(a)
  acquire()
 }
 function dispose(a){
  clearTarget(a)
  clearTimeout(a.idle);clearTimeout(a.place);clearTimeout(a.leaving);clearTimeout(a.wake)
  a.flight?.cancel()
  a.avatar?.remove()
  card(a.id)?.classList.remove('crew-away')
  team.delete(a.id)
  paintStatus()
 }
 function home(id){
  const a=team.get(id)
  if(!a||a.returning)return
  const finish=()=>{dispose(a);acquire()}
  clearTarget(a)
  clearTimeout(a.idle)
  if(!a.avatar||reduced.matches)return finish()
  // A short fade, then the row in the agent table shows the agent as idle.
  a.returning=true
  a.avatar.classList.add('sc-returning')
  a.leaving=setTimeout(finish,MOVE_MS)
 }

 function size(a){
  const cursor=a.avatar.firstChild,bubble=a.avatar.lastChild
  const cw=cursor.offsetWidth||a.name.length*6.2+22,ch=cursor.offsetHeight||16
  const open=!bubble.hidden
  return {cw,ch,bw:open?bubble.offsetWidth:0,bh:open?bubble.offsetHeight:0}
 }
 // Move straight to the next point, briefly, or simply appear there.
 function go(a,point){
  const {avatar}=a,next=offset(point.x,point.y)
  if(!a.entering&&a.dest&&Math.abs(point.x-a.dest.x)<1&&Math.abs(point.y-a.dest.y)<1)return
  // A new flight on every rendered frame would trail a moving 3D target.
  let from
  if(a.entering&&!reduced.matches){
   const row=card(a.id)?.getBoundingClientRect(),origin=layer.getBoundingClientRect()
   from=row?.width?offset(row.left+row.width/2-origin.left,row.top-origin.top):offset(point.x,point.y+54)
  }else if(a.dest&&!a.mark&&!reduced.matches)from=getComputedStyle(avatar).transform
  a.entering=false
  a.flight?.cancel()
  a.dest=point
  avatar.style.transform=next
  if(!from||from==='none'){avatar.classList.remove('sc-flying');return}
  avatar.classList.add('sc-flying')
  const flight=a.flight=avatar.animate([{transform:from},{transform:next}],{duration:MOVE_MS,easing:'ease-out'})
  flight.onfinish=flight.oncancel=()=>{if(a.flight===flight)avatar.classList.remove('sc-flying')}
 }

 function position(){
  raf=0
  const origin=layer.getBoundingClientRect(),box=(frame.hidden?media:frame).getBoundingClientRect()
  const w=box.width,h=box.height,ox=box.left-origin.left,oy=box.top-origin.top,occupied=[],rings=new Map()
  if(!w||!h)return
  const header=game.querySelector('.sc-overlay')
  const controls=header?Math.max(0,header.getBoundingClientRect().bottom-box.top):0
  // Keep cursors and diffs clear of the edit feed as it grows upward.
  const edits=feed?.getBoundingClientRect()
  if(edits?.height)occupied.push({left:edits.left-box.left,right:edits.right-box.left,top:edits.top-box.top,bottom:edits.bottom-box.top})
  for(const a of team.values()){
   if(a.returning||!a.avatar)continue
   const r=a.spot
   a.avatar.hidden=!!a.mark&&r.w===undefined
   if(a.avatar.hidden)continue
   let x=w-12,y=h*.5
   const edge=a.focus?.dataset.style==='edge'
   if(edge){
    a.focus.hidden=true
    const side=Math.min(r.x,1-r.x,r.y,1-r.y)
    const left=side===r.x,right=side===1-r.x
    a.avatar.firstChild.dataset.edge=left?'←':right?'→':side===r.y?'↑':'↓'
    x=left?0:right?w:r.x*w
    y=left||right?r.y*h:side===r.y?0:h
   }else if(a.avatar.firstChild.hasAttribute('data-edge'))delete a.avatar.firstChild.dataset.edge
   if(r.w){
    const left=clamp(r.x*w,0,w),top=clamp(r.y*h,0,h)
    x=clamp((r.x+r.w)*w,0,w);y=clamp((r.y+r.h)*h,0,h)
    if(a.focus){
     a.focus.hidden=x<=left||y<=top
     Object.assign(a.focus.style,{left:ox+left+'px',top:oy+top+'px',width:(x-left)+'px',height:(y-top)+'px'})
     // Keep projected geometry exact. Nest only the paint, never the anchor.
     const key=[left,top,x,y].map(round).join(),rank=rings.get(key)||0
     rings.set(key,rank+1)
     a.focus.style.setProperty('--sc-gap',-4*rank+'px')
     const tag=a.focus.firstChild,tw=tag.offsetWidth
     const tx=left+6+tw>w-2?Math.max(-left,w-2-left-tw):6
     tag.style.left=tx+'px'
     // Place both agents' names, even when the two objects coincide.
     const above=a.focus.dataset.style==='box'?9:20
     const ty=top-above-rank*18>=controls?top-above-rank*18:Math.min(h-16,top+3+rank*18)
     tag.style.top=ty-top+'px'
     occupied.push({left:left+tx,right:left+tx+tw,top:ty,bottom:ty+16})
    }
   }
   // Wrap longer steps before letting them pull a left-hand cursor away
   // from its anchor. Keep enough room for a short name at the far edge.
   const limit=r.w?clamp(Math.floor(x)-2,96,300):300
   if(a.limit!==limit){
    a.avatar.style.setProperty('--sc-limit',limit+'px')
    a.limit=limit
   }
   const footprint=size(a)
   const point=separate(x,y,w,h,occupied,footprint,controls+2)
   if(point.mirror)a.avatar.style.setProperty('--sc-below',footprint.ch+4+'px')
   a.avatar.classList.remove('sc-arriving')
   a.avatar.classList.toggle('sc-mirror',point.mirror)
   go(a,{x:ox+point.x,y:oy+point.y})
  }
 }
 function schedule(){
  if(!raf&&team.size)raf=requestAnimationFrame(position)
 }

 // Compact task lines in play mode, even when the overlay is hidden.
 function paintStatus(){
  const manual=game.classList.contains('sc-manual')
  status.hidden=!manual
  if(layer.classList.contains('sc-collapsed')!==(manual&&!shown)){
   layer.classList.toggle('sc-collapsed',manual&&!shown)
   refresh()
  }
  game.classList.toggle('sc-overlay-shown',manual&&shown)
  if(!manual)return
  const workers=roster.length>1?roster.filter(a=>a.role!=='Lead'&&a!==roster[0]||team.has(a.id)):roster
  const parts=[]
  for(const agent of workers){
   if(agent.status==='retired')continue
   const name=document.createElement('b')
   name.textContent=agentLabel(agent,agent.name||agent.role||'Agent')
   name.dataset.agent=agent.id
   if(/^#[a-f0-9]{6}$/i.test(agent.color))name.style.color=agent.color
   const what=document.createElement('span')
   what.textContent=agent.status==='done'?'done':agent.status==='crashed'?'stopped':agent.task||'Planning the next step'
   if(parts.length)parts.push(Object.assign(document.createElement('i'),{textContent:'·'}))
   parts.push(name,what)
  }
  const key=parts.map(p=>p.textContent+(p.style?.color||'')).join('|')
  if(statusCrew.dataset.key!==key){statusCrew.dataset.key=key;statusCrew.replaceChildren(...parts)}
  toggle.textContent=(shown?'overlay on':'overlay hidden')+' · o'
  toggle.setAttribute('aria-pressed',String(shown))
  toggle.title=(shown?'Hide':'Show')+' agent boxes (o)'
 }
 function setShown(value){
  shown=value
  paintStatus()
  schedule()
 }
 toggle.onclick=()=>setShown(!shown)
 document.addEventListener('keydown',e=>{
  if(e.key!=='o'||e.ctrlKey||e.metaKey||e.altKey||e.repeat||!game.classList.contains('sc-manual'))return
  if(e.target.closest?.('input,select,textarea,[contenteditable],dialog'))return
  e.preventDefault()
  setShown(!shown)
 })

 // The testing notice always wins. When docked, .sc-game isolates it from this
 // layer, so no z-index can lift it. Leave a hole in the layer instead.
 function uncover(){
  const n=notice.getBoundingClientRect(),o=layer.getBoundingClientRect()
  const left=Math.floor(n.left-o.left),right=Math.ceil(n.right-o.left)
  const top=Math.floor(n.top-o.top),bottom=Math.ceil(n.bottom-o.top)
  layer.style.clipPath=n.width&&o.width
   ?`path(evenodd,"M0 0H${o.width}V${o.height}H0ZM${left} ${top}H${right}V${bottom}H${left}Z")`:''
 }

 function mount(){
  const parent=document.fullscreenElement===game||game.classList.contains('sc-floating')?game:layout
  if(layer.parentElement!==parent)parent.append(layer)
  layer.hidden=game.matches('.sc-viewing,.sc-detached')
  if(!game.classList.contains('sc-manual'))shown=false
  uncover()
  paintStatus()
  schedule()
 }
 const resize=new ResizeObserver(schedule)
 resize.observe(media)
 new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['data-visualization']})
 new MutationObserver(schedule).observe(frame,{attributes:true,attributeFilter:['style']})
 if(feed)resize.observe(feed)
 const covering=new ResizeObserver(uncover)
 for(const el of [notice,media,layer])covering.observe(el)
 new MutationObserver(mount).observe(game,{attributes:true,attributeFilter:['class']})
 reduced.addEventListener('change',()=>{
  if(reduced.matches)for(const a of team.values())if(a.flight?.playState==='running')a.flight.finish()
  refresh()
 })
 document.addEventListener('fullscreenchange',mount)
 layout.addEventListener('scroll',schedule,true)

 // Link both directions, including keyboard navigation. No preview code is
 // involved in handling hover or painting the corresponding row and edits.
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
  statusCrew.replaceChildren();delete statusCrew.dataset.key
  overflow.hidden=true
  if(highlighted)highlight(null)
 }
 function update(events,agents,snippets,sessionId,enabled){
  const previous=roster
  roster=agents
  patches=snippets||{}
  if(session!==sessionId||seen===null||seen>events.length){
   reset();session=sessionId;seen=events.length
  }
  const fresh=events.slice(seen)
  seen=events.length
  if(!enabled){
   if(team.size)reset()
   paintStatus()
   return
  }
  for(const e of fresh){
   if(e.kind==='preview')reset()
   else if(e.kind==='spawn'&&e.parent){
    const resumed=e.resumed||previous.some(agent=>agent.id===e.id&&agent.status==='done')
    welcome(e.id,resumed)
   }
   else if(e.kind==='focus')move(e.id,e)
   else if(e.kind==='file'&&e.previewPath!==null)place(e.id,e)
   else if(e.kind==='ship')celebrate(e.id)
   else if(e.kind==='finish'||e.kind==='crash'||e.kind==='retire')home(e.id)
   else if(e.kind==='tool'&&team.has(e.id))active(team.get(e.id))
  }
  // A screenshot or a shell test can start without a focus event. Reuse
  // its author's cursor and remove a temporary one when the pass ends.
  for(const agent of roster){
   const current=team.get(agent.id)
   if(agent.testing&&agent.status==='active'&&(!current||current.returning)){
    spawn(agent.id).testOnly=true
   }else if(!agent.testing&&current?.testOnly)home(agent.id)
  }
  for(const a of team.values()){
   paintCursor(a)
   if(a.avatar)paintBubble(a)
  }
  if(highlighted&&fresh.length)highlight(highlighted)
  paintStatus()
 }
 return {update,message,spawn,move,place,celebrate,return:home,reset}
}
