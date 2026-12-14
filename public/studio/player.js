import {drawRace,raceReady} from './race.js'

export function localURL(value){
 let raw=value.trim()
 if(!raw.includes('://'))raw='http://'+raw
 const u=new URL(raw)
 if(u.protocol!=='http:'||!['localhost','127.0.0.1'].includes(u.hostname)||u.username||u.password||!u.port||u.port===location.port||Number(u.port)<1024)
  throw Error('Enter a local game server on a different port, for example http://localhost:5173.')
 return u.href
}

export function gamePlayer(holder){
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-label','Harbor City sample game')
 const video=document.createElement('video')
 video.muted=true;video.autoplay=true;video.playsInline=true
 const frame=document.createElement('iframe')
 // Games often load ES modules, which need a real origin. localURL only accepts
 // another port, so the game is still a separate origin from Larp Code.
 frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-pointer-lock')
 frame.setAttribute('allow','gamepad')
 frame.title='Local game preview';frame.referrerPolicy='no-referrer'
 holder.append(canvas,video,frame)
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let source='',clock={time:576,playing:!reduced.matches,rate:1},since=performance.now(),raf=0,last=-1,ready=false,visible=false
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
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;invalidate()}).observe(holder)
 new ResizeObserver(invalidate).observe(holder)
 document.addEventListener('visibilitychange',invalidate)
 Promise.all([raceReady,document.fonts.load('800 87px Race')]).then(()=>{ready=true;invalidate()})
 function show(spec,stream){
  source=spec.kind
  canvas.hidden=source!=='demo'&&source!=='bitmap'
  video.hidden=source!=='capture'
  frame.hidden=source!=='url'
  if(source==='url')frame.src=localURL(spec.url)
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
 return {show,sync,bitmap,video}
}

// Only this trusted, same-origin shell is opened by the native floating window.
// It receives a preview source through a unique in-memory channel, never chat data.
if(location.pathname==='/preview'){
 const root=document.querySelector('#preview')
 const channel=new BroadcastChannel('larp-game-'+location.hash.slice(1))
 const player=gamePlayer(root),notice=document.querySelector('#waiting')
 let last=Date.now()
 channel.onmessage=({data:d})=>{
  last=Date.now()
  if(d.kind==='close'){player.show({kind:'idle'});channel.close();window.close();return}
  if(d.kind==='source'){
   player.show(d.source);notice.hidden=true
   document.title=d.source.kind==='demo'?'Harbor City · Demo':'Game preview · Larp Code'
  }
  if(d.kind==='clock')player.sync(d.clock)
  if(d.kind==='bitmap')player.bitmap(d.image)
 }
 channel.postMessage({kind:'ready'})
 const timer=setInterval(()=>{
  if(Date.now()-last>15000){notice.textContent='Reconnect from Sidecar';notice.hidden=false;channel.postMessage({kind:'ready'})}
  else channel.postMessage({kind:'alive'})
 },3000)
 window.addEventListener('pagehide',()=>{clearInterval(timer);try{channel.postMessage({kind:'gone'})}catch{}channel.close()})
}
