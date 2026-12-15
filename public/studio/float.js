// Keep the in-app mini player on screen at any workspace size.
export function movable(game,handle,grip,toggle,move){
 const clamp=(n,lo,hi)=>Math.min(Math.max(lo,n),Math.max(hi,lo))
 let rect,drag
 function place(){
  const width=innerWidth,height=innerHeight
  rect??={w:Math.min(530,width*.54),h:Math.min(316,height*.49),x:width,y:72}
  rect.w=clamp(rect.w,Math.min(width-16,282),width-16)
  rect.h=clamp(rect.h,Math.min(height-16,180),height-16)
  rect.x=clamp(rect.x,8,width-rect.w-8)
  rect.y=clamp(rect.y,8,height-rect.h-8)
  Object.assign(game.style,{width:rect.w+'px',height:rect.h+'px',left:rect.x+'px',top:rect.y+'px'})
 }
 function float(value){
  if(value===game.classList.contains('sc-floating'))return
  game.classList.toggle('sc-floating',value)
  move(value)
  if(value)place()
  else for(const key of ['width','height','left','top'])game.style[key]=''
  grip.hidden=!value
  toggle.setAttribute('aria-pressed',String(value))
  toggle.title=value?'Dock preview':'Float over workspace'
  toggle.setAttribute('aria-label',toggle.title)
 }
 toggle.onclick=()=>float(!game.classList.contains('sc-floating'))
 const locked=()=>game.classList.contains('sc-detached')||document.fullscreenElement===game
 handle.ondblclick=()=>{if(!locked())toggle.onclick()}
 for(const node of [handle,grip]){
  const sizing=node===grip
  node.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||locked())return
   drag={x:e.clientX,y:e.clientY,start:{...rect},sizing,activated:false}
   node.setPointerCapture(e.pointerId)
   e.preventDefault()
  }
  node.onpointermove=e=>{
   if(!drag||!node.hasPointerCapture(e.pointerId))return
   let dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!drag.activated&&Math.hypot(dx,dy)<4)return
   if(!game.classList.contains('sc-floating')){
    float(true);node.setPointerCapture(e.pointerId)
    if(!drag)return
    drag.start={...rect,x:drag.x-50,y:drag.y-16}
   }
   drag.activated=true;game.classList.add('sc-dragging')
   const s=drag.start
   if(sizing){
    rect.w=Math.min(innerWidth-s.x-8,s.w+dx);rect.h=Math.min(innerHeight-s.y-8,s.h+dy)
   }else{rect.x=s.x+dx;rect.y=s.y+dy}
   place()
  }
  node.onlostpointercapture=e=>{
   if(node.hasPointerCapture(e.pointerId))return
   drag=null;game.classList.remove('sc-dragging')
  }
  node.onkeydown=e=>{
   if(!game.classList.contains('sc-floating')||!e.key.startsWith('Arrow'))return
   const delta=e.shiftKey?40:10
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')rect[sizing?'w':'x']+=e.key==='ArrowLeft'?-delta:delta
   else rect[sizing?'h':'y']+=e.key==='ArrowUp'?-delta:delta
   place();e.preventDefault();e.stopPropagation()
  }
 }
 window.addEventListener('resize',()=>{if(game.classList.contains('sc-floating'))place()})
 return float
}

export function divider(layout,bar,key){
 let ratio=0
 try{ratio=Number(localStorage.getItem(key))}catch{}
 const limit=(height)=>[Math.min(110,height*.45),Math.max(height*.45,height-104)]
 function apply(){
  const h=layout.clientHeight
  if(!h)return
  const [low,high]=limit(h)
  const size=Math.round(Math.min(high,Math.max(low,ratio>0?ratio*h:h-Math.min(220,Math.max(166,h*.255)))))
  layout.style.setProperty('--sc-height',size+'px')
  bar.setAttribute('aria-valuemin',Math.round(100*low/h));bar.setAttribute('aria-valuemax',Math.round(100*high/h))
  bar.setAttribute('aria-valuenow',Math.round(100*size/h))
  bar.setAttribute('aria-valuetext',size+' pixels for preview')
 }
 function save(){try{localStorage.setItem(key,String(ratio))}catch{}}
 function set(y){
  const h=layout.clientHeight,[lo,hi]=limit(h)
  ratio=Math.min(hi,Math.max(lo,y))/h;apply()
 }
 bar.onpointerdown=e=>{
  if(e.button!==0)return
  bar.setPointerCapture(e.pointerId);layout.classList.add('sc-adjust');e.preventDefault()
 }
 bar.onpointermove=e=>{if(bar.hasPointerCapture(e.pointerId))set(e.clientY-layout.getBoundingClientRect().top)}
 bar.onlostpointercapture=()=>{layout.classList.remove('sc-adjust');save()}
 bar.ondblclick=()=>{ratio=0;apply();save()}
 bar.onkeydown=e=>{
  if(e.key==='Enter')bar.ondblclick()
  else if(e.key==='Home'||e.key==='End')set(e.key==='Home'?0:layout.clientHeight)
  else if(e.key==='ArrowUp'||e.key==='ArrowDown')set(parseInt(layout.style.getPropertyValue('--sc-height'))+(e.key==='ArrowUp'?-1:1)*(e.shiftKey?54:12))
  else return
  e.preventDefault();e.stopPropagation();save()
 }
 new ResizeObserver(apply).observe(layout);apply()
}

// Each pop-out is paired only with its opener. Native windows have no JS bridge.
export function popout({source,clock,video,onOpen,onClose,onError}){
 let channel,interval,timeout,closing,ready=false,seen,serial=0
 let tester
 function post(data){channel?.postMessage(data)}
 function setTester(value){
  tester=value
  if(ready)post({kind:'tester',tester})
 }
 function sync(){if(ready&&source().kind==='demo')post({kind:'clock',clock:clock()})}
 function stop(){
  clearInterval(interval);clearTimeout(timeout);clearTimeout(closing);serial++
  post({kind:'close'});channel?.close();channel=null
  if(ready){ready=false;onClose()}
 }
 function share(fallback=false){
  if(!ready)return
  const token=++serial
  const spec=source()
  post({kind:'source',source:spec.kind==='capture'?{kind:'bitmap'}:spec,fallback,tester})
  sync()
  if(spec.kind==='capture'){
   const capture=async()=>{
    if(token!==serial||!ready)return
    if(video.readyState>=2){
     let image
     try{
      const w=Math.min(1280,video.videoWidth),h=Math.max(1,Math.round(w*video.videoHeight/video.videoWidth))
      image=await createImageBitmap(video,{resizeWidth:w,resizeHeight:h})
      if(token===serial&&ready)post({kind:'bitmap',image})
     }catch{if(token===serial){stop();onError('Unable to float this capture. Use the in-app float button.')}}finally{image?.close()}
    }
    if(token===serial)setTimeout(capture,50)
   }
   capture()
  }
 }
 function open(){
  if(channel){stop();return}
  const id=crypto.randomUUID()
  channel=new BroadcastChannel('larp-game-'+id)
  channel.onmessage=({data})=>{
   seen=Date.now()
   if(data.kind==='ready'){
    clearTimeout(timeout);clearTimeout(closing)
    if(!ready){ready=true;onOpen()}
    share()
   }else if(data.kind==='gone'){
    // A reload sends pagehide before the new player rejoins the channel.
    clearTimeout(closing);closing=setTimeout(stop,1800)
   }
  }
  timeout=setTimeout(()=>{if(!ready){stop();onError('The window didn’t open. Check popup permissions or use Float over workspace.')}},11000)
  interval=setInterval(()=>{
   if(ready&&Date.now()-seen>25000)stop()
   else if(ready){post({kind:'alive'});sync()}
  },3000)
  window.open('/preview?view=sidecar&float=1#'+id,'_blank','popup,width=720,height=420,noopener')
 }
 window.addEventListener('pagehide',stop)
 return {open,stop,sync,share,setTester,get ready(){return ready}}
}
