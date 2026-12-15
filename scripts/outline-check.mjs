// Exercise the real injected bridge across two loopback origins. Sample the
// composited iframe, including its fit transform, not the game's source pixels.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdirSync} from 'node:fs'
import {createServer} from 'node:http'
import {join,resolve} from 'node:path'
import {previewStart} from '../adapters/preview.mjs'
import {browser} from './browser.mjs'

const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/outlines')
if(output)mkdirSync(output,{recursive:true})
const scale=.75,pink='#ff00bf',green='#00ff80'
const game=await previewStart(resolve('scripts/fixtures/outline'),0)
const host=createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html'}).end(
 '<!doctype html><style>body{margin:0}iframe{border:0;transform-origin:0 0;transform:scale('+scale+')}</style>'+
 '<iframe width="960" height="480" src="'+game.url+'"></iframe>'))
let chrome
try{
 host.listen(0,'127.0.0.1')
 await once(host,'listening')
 chrome=await browser()
 const page=await chrome.newPage({viewport:{width:720,height:360},reducedMotion:'reduce'})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto('http://127.0.0.1:'+host.address().port)
 const frame=page.frames().find(f=>f.url()===game.url)
 await frame.waitForFunction(()=>window.destination===0)
 const before=await frame.locator('#moon').getAttribute('style')
 await page.evaluate(({origin,scale})=>{
  window.boxes={}
  window.send=data=>frames[0].postMessage(data,origin)
  onmessage=({source,data})=>{
   if(source===frames[0]&&data.larp==='rect')boxes[data.id]=data
  }
  send({larp:'hello',scale,demo:false})
 },{origin:new URL(game.url).origin,scale})
 await frame.waitForFunction(s=>window.streamcode.scale===s,scale)
 async function focus(id,selector,expected,style='auto',color=pink,visualization='arcade'){
  await page.evaluate(target=>{
   delete boxes[target.id]
   send({larp:'focus',reduced:true,...target})
  },{id,selector,color,style,visualization})
  await page.waitForFunction(({id,expected})=>boxes[id]?.style===expected,{id,expected})
  return page.evaluate(id=>boxes[id],id)
 }
 async function clear(...ids){
  await page.evaluate(ids=>ids.forEach(id=>send({larp:'focus',id,clear:true})),ids)
 }
 async function capture(name,targets=[]){
  // A focus change takes effect on the next game draw, after postMessage.
  await frame.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const png=await page.screenshot({path:output?join(output,name+'.png'):undefined})
  const counts=await page.evaluate(async({src,targets,scale})=>{
   const image=new Image()
   image.src=src
   await image.decode()
   const canvas=document.createElement('canvas')
   const w=canvas.width=image.width,h=canvas.height=image.height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(image,0,0)
   const pixels=ctx.getImageData(0,0,w,h).data
   let total=0
   const rings=targets.map(()=>({pink:0,green:0,corners:0}))
   for(let i=0;i<w*h;i++){
    const r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2]
    const ink=r>g+75&&b>g+45?'pink':g>r+75&&b>r+30?'green':null
    if(!ink)continue
    total++
    targets.forEach(({x,diamond,clip},j)=>{
     const dx=Math.abs((i%w+.5)/scale-x),y=(Math.floor(i/w)+.5)/scale
     if(clip){
      // The lower sides of the Lives trapezoid slope away from both corners.
      const edge=70-.4*(y-300)
      if(y>349&&y<366&&dx>=edge&&dx<edge+7)rings[j][ink]++
      if(y>355&&y<370&&dx>=62&&dx<=73)rings[j].corners++
      return
     }
     const dy=Math.abs(y-120)
     const distance=diamond?dx+dy:Math.hypot(dx,dy)
     if(distance>=54&&distance<=68)rings[j][ink]++
     if(dx>50&&dx<=63&&dy>50&&dy<=63)rings[j].corners++
    })
   }
   return {total,rings}
  },{src:'data:image/png;base64,'+png.toString('base64'),targets,scale})
  if(!targets.length)assert.equal(counts.total,0,name+' left colored pixels behind')
  for(const [i,{pink,green,corners}] of counts.rings.entries()){
   const label=name+' at x='+targets[i].x
   assert(pink>20,label+' missing the pink silhouette')
   if(targets[i].shared)assert(green>20,label+' missing the green silhouette')
   else assert.equal(green,0,label+' unexpected green outline')
   assert.equal(corners,0,label+' colored an empty corner')
  }
 }

 await focus('a','#panel','box')
 await focus('a','#panel','outline','outline')
 await focus('a','#round','outline')
 await focus('a','#tilt','outline')
 await focus('a','#clipped','outline')
 await capture('clipped',[{x:850,clip:true}])
 await focus('a','#speed','box')
 assert.equal(await frame.locator('[data-larp-clip]').count(),0)
 await frame.locator('#speed').evaluate(el=>{el.style.left='820px'})
 await page.waitForFunction(()=>boxes.a.style==='outline'&&boxes.a.rect.x===820)
 await focus('a','#large','outline')
 await focus('a','#moon','box','box')
 await capture('forced-box')
 await focus('a','#moon','outline')
 await focus('b','#gem','outline')
 await focus('c','#moon','outline','auto',green)
 assert.equal(await frame.evaluate(()=>document.getAnimations().length),0,'Reduced motion')
 await capture('dom',[{x:150,diamond:true},{x:390,shared:true}])
 await clear('b','c')
 await capture('one-left',[{x:390}])
 await clear('a')
 await frame.waitForFunction(()=>!document.querySelector('[data-larp-outline],style[data-larp-outline-sheet]'))
 assert.equal(await frame.locator('#moon').getAttribute('style'),before)
 await capture('unfocused')

 const start=await focus('a','2d:moon','outline')
 assert.deepEqual(start.rect,{x:564,y:64,w:112,h:112})
 await capture('canvas',[{x:620}])
 await frame.evaluate(()=>{window.destination=180})
 await page.waitForFunction(()=>boxes.a.rect?.x===744)
 await focus('b','2d:moon','outline','auto',green)
 await capture('moved',[{x:800,shared:true}])
 await clear('a','b')
 // Terminal strokes are narrower than one backing pixel on a magnified
 // pixel-art canvas. Check both rings in both axes after the fit transform.
 await frame.locator('canvas').evaluate(canvas=>{
  canvas.width=80
  canvas.height=32
  canvas.style.imageRendering='pixelated'
  window.pixelMode=true
 })
 await focus('a','2d:coin','outline','auto',pink,'terminal')
 await focus('b','2d:coin','outline','auto',green,'terminal')
 await capture('pixel-coin',[{x:685,shared:true}])
 const ink=await frame.locator('canvas').evaluate(canvas=>{
  const ctx=canvas.getContext('2d')
  return [[17,16],[16,16],[29,4],[29,3]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data))
 })
 // PNG sampling can differ by a few channel values across Chromium builds.
 for(const [i,[r,g,b,a]] of ink.entries()){
  assert(a>220&&(i%2?g>220&&r<35&&b>90:r>220&&g<35&&b>150),'Missing pixel ring '+i+' at '+[r,g,b,a])
 }
 await frame.evaluate(()=>{window.collected=true})
 await page.waitForFunction(()=>boxes.a?.style==='edge'&&boxes.b?.style==='edge')
 await capture('collected')
 await frame.evaluate(()=>{window.collected=false})
 await page.waitForFunction(()=>boxes.a?.style==='outline'&&boxes.b?.style==='outline')
 await clear('a','b')
 const edge=await focus('a','#gone','edge')
 assert.equal(edge.hidden,true)
 assert.equal(edge.edge.x,0)
 assert(edge.edge.y>=0&&edge.edge.y<=1)
 await capture('offscreen')
 await focus('a','#missing','edge')
 await clear('a')

 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.evaluate(()=>send({larp:'focus',id:'a',selector:'#tilt',reduced:false,color:'#ff00bf'}))
 const tilt=frame.locator('#tilt')
 await frame.waitForFunction(()=>document.querySelector('#tilt').getAnimations().some(a=>a.effect.getTiming().iterations===Infinity))
 assert.equal(await tilt.evaluate(el=>getComputedStyle(el).outlineStyle),'solid')
 await clear('a')
 await frame.waitForFunction(()=>document.getAnimations().length===0&&!document.querySelector('[data-larp-outline]'))
 assert.deepEqual(errors,[])
 console.log('Passed auto/forced highlights, fitted SVG and PNG silhouettes, shared colors, pixel-art pickup removal and return, motion, cleanup and offscreen direction.')
}finally{
 await chrome?.close()
 host.close()
 game.close()
}
