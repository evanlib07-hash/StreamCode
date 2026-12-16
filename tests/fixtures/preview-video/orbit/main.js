// Tiny playable fixture. The replay swaps stylesheets to ship each new feature.
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),score=document.querySelector('output')
const tau=Math.PI*2
let demo=false,ticks=0,burst=0,angle=0,last=0,points=0,stars=[]
canvas.dataset.demo='off'
canvas.dataset.ticks='0'
window.streamcodeDemo=()=>{
 demo=true
 canvas.dataset.demo='on'
 return ()=>{demo=false;burst=0;canvas.dataset.demo='off'}
}
window.addEventListener('keydown',event=>{if(event.code==='Space')burst=.45})
canvas.addEventListener('pointerdown',()=>{canvas.focus();burst=.45})

function disk(x,y,r,fill){
 ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill()
}
function glow(x,y,r,color){
 const light=ctx.createRadialGradient(x,y,0,x,y,r)
 light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00')
 disk(x,y,r,light)
}
function polygon(points,color){
 ctx.beginPath()
 for(const [x,y] of points)ctx.lineTo(x,y)
 ctx.closePath();ctx.fillStyle=color;ctx.fill()
}
function star(x,y,r){
 glow(x,y,3*r,'#ffb82c88')
 ctx.save();ctx.translate(x,y);ctx.scale(r,r)
 polygon([[0,-1],[.26,-.26],[1,0],[.26,.26],[0,1],[-.26,.26],[-1,0],[-.26,-.26]],'#fff69b')
 ctx.restore()
}
function planet(x,y,r,palette){
 ctx.save();ctx.translate(x,y);ctx.rotate(-.4);ctx.scale(r,r)
 glow(0,0,1.6,palette[0]+'8a')
 const sky=ctx.createRadialGradient(-.48,-.73,0,-.35,-.5,1.55)
 palette.forEach((c,i)=>sky.addColorStop(i/(palette.length-1),c))
 disk(0,0,1,sky);ctx.clip()
 for(let i=0;i<18;i++){
  ctx.beginPath();ctx.ellipse(Math.sin(i*4)*.68,i*.107-.99,.45+.32*Math.cos(i*3),.015+.03*(i%3),0,0,tau)
  ctx.fillStyle=i%3?'#ffffff24':'#04124230';ctx.fill()
 }
 const rim=ctx.createRadialGradient(0,0,.86,0,0,1)
 rim.addColorStop(0,'#ffffff00');rim.addColorStop(1,'#d0faff80')
 disk(0,0,1,rim);ctx.restore()
}
function skiff(x,y,heading,size){
 ctx.save();ctx.translate(x,y);ctx.rotate(heading);ctx.scale(size,size)
 glow(-1.05,0,2.2,'#32f7ffb0')
 polygon([[-.6,-.25],[-(burst?3.6:2),0],[-.6,.25]],'#8affff')
 polygon([[-1,-.96],[1.28,0],[-1,.96],[-.64,0]],'#fff')
 polygon([[-.64,0],[1.28,0],[-1,.96]],'#99c3ff')
 polygon([[-.36,-.29],[.47,0],[-.36,.29]],'#172f62')
 ctx.restore()
}
function frame(now){
 const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,2),s=Math.min(h,w*.72)
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 const build=Number(getComputedStyle(document.documentElement).getPropertyValue('--build'))
 const dt=Math.min(.05,(now-last)/1000)
 last=now
 if(demo){
  canvas.dataset.ticks=String(++ticks)
  if(Math.cos(angle*2)>.95)burst=.25
 }
 burst=Math.max(0,burst-dt)
 angle+=dt*(burst?2.6:.86)
 ctx.setTransform(dpr,0,0,dpr,0,0)
 ctx.fillStyle='#080e24';ctx.fillRect(0,0,w,h)
 glow(w*.32,h*.07,w*.59,'#155381a0')
 glow(w*.85,h*.72,w*.53,'#692181a1')
 for(let i=1;i<260;i++){
  const x=w*(.5+.5*Math.sin(i*137.3)),y=h*((i*.61803399)%1)
  if(x<w*.22&&y>h*.21&&y<h*.45)continue
  if(i%37===0)star(x,y,3.5)
  else disk(x,y,.5+i%6*.16,i%3?'#b9ecff80':'#ffffffc0')
 }
 if(build<3&&stars.length){
  stars=[];points=0;score.value='000'
 }
 if(build<1){
  requestAnimationFrame(frame)
  return
 }
 if(build>=2){
  planet(w*.82,h*.27,s*.077,['#fff7b8','#f49067','#933876','#32215e'])
  planet(w*.91,h*.4,s*.04,['#ffb7de','#9f72f4','#3a2369'])
 }
 ctx.translate(w*.5,h*.49);ctx.rotate(-.2)
 const rx=w*.276,ry=s*.276
 ctx.strokeStyle='#a3dfff70';ctx.lineWidth=1.5
 ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,tau);ctx.stroke()
 planet(0,0,s*.205,['#c8fff3','#40d8dd','#146cbb','#262364','#431963'])
 if(build>=3){
  if(!stars.length)stars=Array.from({length:8},(_,i)=>angle+(i+1)*tau/8)
  for(let i=0;i<stars.length;i++){
   if(angle>=stars[i]){
    points++;score.value=String(points).padStart(3,'0')
    stars[i]+=tau
   }
   star(Math.cos(stars[i])*rx,Math.sin(stars[i])*ry,s*.019)
  }
 }
 for(let i=1;i<42;i++){
  const a=angle-i*(burst ? .014 : .007)
  disk(Math.cos(a)*rx,Math.sin(a)*ry,s*.008*(1-i/42),'#6bffff8c')
 }
 skiff(Math.cos(angle)*rx,Math.sin(angle)*ry,Math.atan2(Math.cos(angle)*ry,-Math.sin(angle)*rx),s*.034)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
