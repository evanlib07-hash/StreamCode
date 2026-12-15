import {drawRace,raceReady} from './race.js'

export function localURL(value){
 let raw=value.trim()
 if(!raw.includes('://'))raw='http://'+raw
 const u=new URL(raw)
 if(u.protocol!=='http:'||!['localhost','127.0.0.1'].includes(u.hostname)||u.username||u.password||!u.port||u.port===location.port||Number(u.port)<1024)
  throw Error('Enter a local game server on a different port, for example http://127.0.0.1:5173.')
 u.hostname='127.0.0.1'
 return u.href
}

// A test takes priority over the game's current input mode. Keep the demo
// running until a real player takes control, including during a test.
export function showPlayState(host,mode,watch,player,tester){
 const state=tester?'testing':!player.live?'':player.demo?'demo':'playable'
 const label=tester?tester.name+' is testing · not playable yet':state==='demo'?'Demo playing':state==='playable'?'Your turn · playable':''
 if(host.dataset.play!==state){
  host.dataset.play=state
  host.querySelector('.sc-test-notice').hidden=true
 }
 if(mode.textContent!==label)mode.textContent=label
 mode.hidden=!state
 mode.title=state==='demo'?'Click the game to play':label
 watch.hidden=state!=='playable'
 if(tester)host.style.setProperty('--sc-tester',tester.color)
 else host.style.removeProperty('--sc-tester')
}

export function gamePlayer(holder,onLive=()=>{}){
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-label','Harbor City sample game')
 const video=document.createElement('video')
 video.muted=true;video.autoplay=true;video.playsInline=true
 const frame=document.createElement('iframe')
 // Games often load ES modules, which need a real origin. localURL only accepts
 // another port, so the game is still a separate origin from Stream Code.
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-pointer-lock')
 frame.setAttribute('allow','gamepad')
 frame.title='Local game preview';frame.referrerPolicy='no-referrer'
 const hint=document.createElement('span')
 hint.className='sc-mouse-lock';hint.hidden=true
 hint.textContent='Esc to release mouse'
 hint.setAttribute('role','status')
 const warning=document.createElement('span')
 warning.className='sc-test-notice';warning.hidden=true
 warning.textContent='Agent is testing; your input may be ignored'
 warning.setAttribute('role','status')
 holder.append(canvas,video,frame,hint,warning)
 // A loopback project is still a different, untrusted origin. Only talk to
 // the current frame, and forget its reported files whenever it navigates.
 let origin='',demo=false,connected=false,live=false,scale=1,visible=false
 const files=new Set()
 const game=holder.closest('.sc-game')
 let warningTimer
 function post(larp){
  const showing=visible&&!document.hidden&&!game?.classList.contains('sc-viewing')
  if(origin)frame.contentWindow?.postMessage({larp,demo,scale,visible:showing},origin)
 }
 function viewport(){post('viewport')}
 if(game)new MutationObserver(viewport).observe(game,{attributes:true,attributeFilter:['class']})
 document.addEventListener('visibilitychange',viewport)
 function disconnect(){files.clear();connected=live=false;hint.hidden=true}
 // The game measures itself across the loopback origin boundary. Start
 // each new pane size at 100% so responsive games can reflow freely.
 let passes=0,lastFit=0
 function resetFit(){
  passes=0
  frame.removeAttribute('style')
  if(scale!==1){scale=1;viewport()}
 }
 // Resizing an iframe while Chromium is delivering resize notifications
 // can interrupt the game's own ResizeObservers during a mode switch.
 new ResizeObserver(()=>{if(frame.hasAttribute('style'))requestAnimationFrame(resetFit)}).observe(holder)
 function fit({width,height,viewportWidth,viewportHeight}){
  if(viewportWidth!==frame.clientWidth||viewportHeight!==frame.clientHeight)return
  const w=holder.clientWidth,h=holder.clientHeight
  if(!w||!h||![width,height].every(n=>Number.isFinite(n)&&n>=0&&n<=16384))return
  width=Math.max(w,width);height=Math.max(h,height)
  if(width===frame.clientWidth&&height===frame.clientHeight)return
  // Bound feedback from layouts such as 100vh plus a fixed header.
  const now=performance.now()
  if(now-lastFit>250)passes=0
  lastFit=now
  if(++passes>4)return
  scale=Math.min(w/width,h/height)
  Object.assign(frame.style,{width:width+'px',height:height+'px',transformOrigin:'0 0',
   transform:`translate(${(w-width*scale)/2}px,${(h-height*scale)/2}px) scale(${scale})`})
  viewport()
 }
 frame.addEventListener('load',()=>{
  resetFit()
  if(!origin)return
  disconnect()
  onLive({larp:'load'})
  post('hello')
 })
 window.addEventListener('message',event=>{
  const data=event.data
  if(!origin||event.origin!==origin||event.source!==frame.contentWindow||!data)return
  switch(data.larp){
   case 'size':return fit(data)
   case 'input':
    if((game||document.body).dataset.play==='testing'){
     clearTimeout(warningTimer)
     warning.hidden=false
     warningTimer=setTimeout(()=>warning.hidden=true,3200)
    }
    return
   case 'pointer':
    hint.hidden=data.locked!==true
    return
   case 'ready':
    if(typeof data.demo!=='boolean'||typeof data.connected!=='boolean'||!Array.isArray(data.files))return
    live=data.waiting!==true;connected=data.connected
    // A waiting frame has no running game. Preserve the requested mode
    // for the first real page, including a demo requested by Studio.
    if(live)demo=data.demo
    files.clear()
    for(const path of data.files.slice(0,4096))if(typeof path==='string'&&path.length<=2048)files.add(path)
    break
   case 'mode':
    if(typeof data.demo!=='boolean')return
    demo=data.demo
    break
   case 'rect':
    if(typeof data.id!=='string')return
    if(data.hidden===true&&(typeof data.mark==='string'||data.style==='edge'&&[data.edge?.x,data.edge?.y].every(Number.isFinite)))break
    if(![data.width,data.height,data.rect?.x,data.rect?.y,data.rect?.w,data.rect?.h].every(Number.isFinite)
      ||Math.min(data.width,data.height,data.rect.w,data.rect.h)<=0)return
    break
   case 'errors':
    if(!Array.isArray(data.errors))return
    break
   default:return
  }
  onLive(data)
 })
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let source='',clock={time:576,playing:!reduced.matches,rate:1},since=performance.now(),raf=0,last=-1,ready=false
 const ctx=canvas.getContext('2d',{alpha:false})
 function redraw(now){
  raf=0
  if(source!=='demo'||!visible||!ready||document.hidden)return
  if(clock.playing)raf=requestAnimationFrame(redraw)
  if(last>0&&now-last<24)return
  last=now
  const width=holder.clientWidth,height=holder.clientHeight
  if(!width||!height)return
  const scale=Math.min(2,Math.max(devicePixelRatio,1.2),2250/width,1400/height)
  const w=Math.round(width*scale),h=Math.round(height*scale)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const dt=clock.playing?(now-since)*clock.rate/1000:0
  const time=clock.time+dt
  const step=clock.stage??(time<140?0:time<278?1:time<415?2:time<554?3:4)
  drawRace(ctx,w,h,time,step,{rain:clock.rain,boost:clock.boost,drift:(clock.drift||0)+(clock.boost?dt*.65:0)})
 }
 function invalidate(){
  last=-1
  if(!raf&&source==='demo')raf=requestAnimationFrame(redraw)
 }
 new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;invalidate();viewport()}).observe(holder)
 new ResizeObserver(invalidate).observe(holder)
 document.addEventListener('visibilitychange',invalidate)
 Promise.all([raceReady,document.fonts.load('800 87px Race')]).then(()=>{ready=true;invalidate()})
 function show(spec,stream){
  resetFit()
  warning.hidden=true
  source=spec.kind
  origin='';disconnect()
  demo=false
  canvas.hidden=source!=='demo'&&source!=='bitmap'
  video.hidden=source!=='capture'
  frame.hidden=source!=='url'
  if(source==='url'){
   const url=new URL(localURL(spec.url))
   demo=spec.demo??(!!spec.agent||url.searchParams.get('demo')==='1')
   if(demo)url.searchParams.set('demo','1')
   origin=url.origin
   frame.src=url.href
  }
  else frame.removeAttribute('src')
  if(source==='capture'){video.srcObject=stream;video.play().catch(()=>{})}
  else video.srcObject=null
  if(source==='demo')invalidate()
 }
 function sync(data){clock=data;since=performance.now();invalidate()}
 function bitmap(b){
  if(source==='bitmap'){
   if(canvas.width!==b.width||canvas.height!==b.height){canvas.width=b.width;canvas.height=b.height}
   ctx.drawImage(b,0,0)
  }
  b.close()
 }
 return {show,sync,bitmap,video,files,
  get connected(){return connected},get live(){return live},get demo(){return demo},
  watch(){demo=true;post('demo')}
 }
}

// Only this trusted, same-origin shell is opened by the native floating window.
// It receives a preview source and the tester's display label, never chat data.
if(location.pathname==='/preview'){
 const root=document.querySelector('#preview')
 const channel=new BroadcastChannel('larp-game-'+location.hash.slice(1))
 const watch=document.createElement('button'),mode=document.createElement('span')
 watch.className='sc-watch-demo';watch.textContent='Watch demo';watch.hidden=true
 mode.className='sc-mode';mode.setAttribute('role','status');mode.hidden=true
 document.body.append(watch,mode)
 let tester
 const renderMode=()=>showPlayState(document.body,mode,watch,player,tester)
 const player=gamePlayer(root,renderMode),notice=document.querySelector('#waiting')
 watch.onclick=()=>player.watch()
 let last=Date.now()
 channel.onmessage=({data:d})=>{
  last=Date.now()
  if(d.kind==='close'){player.show({kind:'idle'});channel.close();window.close();return}
  if(d.kind==='source'){
   if(d.fallback&&player.connected)return
   tester=d.tester
   player.show(d.fallback?{...d.source,demo:player.demo}:d.source);renderMode()
   notice.hidden=!['starting','waiting'].includes(d.source.kind)
   notice.textContent=d.source.kind==='starting'?'Starting preview…':'Waiting for agents'
   document.title=d.source.kind==='demo'?'Harbor City · Demo':'Game preview · Stream Code'
  }
  if(d.kind==='tester'){tester=d.tester;renderMode()}
  if(d.kind==='clock')player.sync(d.clock)
  if(d.kind==='bitmap')player.bitmap(d.image)
 }
 channel.postMessage({kind:'ready'})
 const timer=setInterval(()=>{
  if(Date.now()-last>15000){notice.textContent='Reconnect from Main';notice.hidden=false;channel.postMessage({kind:'ready'})}
  else channel.postMessage({kind:'alive'})
 },3000)
 window.addEventListener('pagehide',()=>{clearInterval(timer);try{channel.postMessage({kind:'gone'})}catch{}channel.close()})
}
