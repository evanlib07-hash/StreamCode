// Real stock Three.js in a fitted preview. Only the operator's focus messages
// are synthetic. Read pixels from the browser composite, not the WebGL buffer.
import assert from 'node:assert/strict'
import {copyFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname,join,resolve} from 'node:path'
import {previewStart} from '../adapters/preview.mjs'
import {browser} from './browser.mjs'

const base=resolve('.tmp')
mkdirSync(base,{recursive:true})
const root=mkdtempSync(join(base,'three-outline-')),game=join(root,'game')
const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/three-outlines')
if(output)mkdirSync(output,{recursive:true})
let chrome,host,session
try{
 mkdirSync(game)
 copyFileSync('scripts/fixtures/outline-three/index.html',join(game,'index.html'))
 const lib=dirname(createRequire(import.meta.url).resolve('three'))
 for(const file of ['three.module.js','three.core.js'])copyFileSync(join(lib,file),join(game,file))
 session=await previewStart(game,0)
 writeFileSync(join(root,'index.html'),`<!doctype html>
  <style>body{margin:0}iframe{border:0;transform-origin:0 0;transform:scale(.75);display:block}</style>
  <script>
   const url=${JSON.stringify(session.url)}
   window.last={}
   onmessage=e=>{if(e.data.larp==='rect')last[e.data.id]=e.data}
   window.send=msg=>frames[0].postMessage(msg,url)
  </script>
  <iframe width="800" height="480" src="${session.url}"></iframe>`)
 host=await previewStart(root,0)
 chrome=await browser()
 const page=await chrome.newPage({viewport:{width:600,height:360},reducedMotion:'reduce'})
 page.setDefaultTimeout(10000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL/i.test(m.text()))errors.push(m.text())})
 await page.goto(host.url)
 const frame=page.frames()[1]
 await frame.waitForFunction(()=>window.draws>0)
 await page.evaluate(()=>send({larp:'hello',scale:.75}))
 const focus=(id,name,color,style='auto')=>page.evaluate(msg=>send(msg),{
  larp:'focus',id,selector:'3d:'+name,color,style,visualization:'arcade',clear:!name})
 const orb='#48f0c8',second='#ff457f',player='#e4b95e'
 const shot=async name=>{
  const buffer=await page.screenshot({path:output?join(output,name+'.png'):undefined})
  return page.evaluate(async ({png,inks})=>{
   const im=new Image()
   im.src='data:image/png;base64,'+png
   await im.decode()
   const c=document.createElement('canvas')
   c.width=im.width;c.height=im.height
   const ctx=c.getContext('2d')
   ctx.drawImage(im,0,0)
   const {data}=ctx.getImageData(0,0,c.width,c.height)
   return inks.map(color=>{
    const [r,g,b]=color.slice(1).match(/../g).map(h=>parseInt(h,16))
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,count=0,corner=0,covered=0
    for(let i=0;i<data.length;i+=4){
     if(Math.abs(data[i]-r)+Math.abs(data[i+1]-g)+Math.abs(data[i+2]-b)>10)continue
     const x=i/4%c.width,y=Math.floor(i/4/c.width)
     left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom)
     if(Math.abs(y-180)>45&&Math.abs(x-150)>45&&x<300)corner++
     if(x>=137&&x<193&&y>=115&&y<=245)covered++
     count++
    }
    return {left,right,top,bottom,count,corner,covered}
   })
  },{png:buffer.toString('base64'),inks:[orb,second,player]})
 }
 await focus('geo','orb',orb)
 await focus('rio','orb',second)
 await focus('lee','player',player)
 await page.waitForFunction(()=>['geo','rio','lee'].every(id=>last[id]?.style==='outline'))
 assert.deepEqual(errors,[])
 const initial=await page.evaluate(()=>last.geo.rect)
 assert(Math.abs(initial.x-130)<1&&Math.abs(initial.w-140)<1)
 const [a,b,c]=await shot('nested')
 for(const pixels of [a,b,c])assert(pixels.count>450&&pixels.corner===0,JSON.stringify(pixels))
 assert(Math.abs(a.left-(initial.x*.75-4))<2&&b.left<a.left-2,'Fitted rings must be separate')
 assert.equal(await frame.evaluate(()=>fixture.shells().length),5,'Three rings and two outer glows')
 await frame.waitForFunction(()=>window.draws>12)
 assert.deepEqual((await shot('reduced'))[0],a,'Reduced motion should stop the pulse')
 await frame.evaluate(()=>fixture.move())
 await page.waitForFunction(()=>last.geo.rect?.x>200&&last.lee.rect?.x<545)
 const [moved,,bent]=await shot('motion')
 assert(moved.left>a.left+50&&bent.left<c.left-15&&bent.count>450,'Skin and motion must move the ink')
 await frame.evaluate(()=>{fixture.reset();fixture.cover.visible=true})
 await page.waitForFunction(()=>last.geo.rect.x<135)
 const [partial]=await shot('occlusion')
 assert(partial.count>150&&partial.count<a.count&&partial.covered===0,'Foreground object must hide the outline')
 await focus('rio')
 await focus('geo','orb',orb,'box')
 await page.waitForFunction(()=>last.geo.style==='box')
 assert.equal(await frame.evaluate(()=>fixture.shells().length),2)
 await frame.evaluate(()=>{fixture.ball.position.x=8})
 await page.waitForFunction(()=>last.geo.style==='edge'&&last.geo.edge.x===1)
 await focus('geo')
 await frame.evaluate(()=>{
  window.disposed=0
  for(const shell of fixture.shells())shell.material.addEventListener('dispose',()=>window.disposed++)
  fixture.player.removeFromParent()
 })
 await page.waitForFunction(()=>last.lee.style==='edge')
 assert(await frame.evaluate(()=>disposed===2&&fixture.shells().length===0&&fixture.scene.onBeforeRender===fixture.before))
 await frame.evaluate(()=>fixture.scene.add(fixture.player))
 await page.waitForFunction(()=>last.lee.style==='outline')
 await focus('lee')
 await frame.waitForFunction(()=>fixture.shells().length===0&&fixture.scene.onBeforeRender===fixture.before)
 assert((await shot('cleanup')).every(p=>!p.count),'Unfocus must clear the image')
 // A raw WebGL game can opt into the projected glow without registering a mesh.
 await frame.evaluate(()=>window.streamcode.mark('raw',{x:150,y:120,w:90,h:60},document.querySelector('canvas'),'ellipse'))
 await focus('geo','raw',orb)
 await page.waitForFunction(()=>last.geo.style==='ellipse')
 assert.deepEqual(await page.evaluate(()=>last.geo.rect),{x:100,y:80,w:60,h:40})
 await focus('geo')
 assert.deepEqual(errors,[])
 console.log('Passed Three.js nested hulls, motion, skinning, occlusion, projection, fitted pixels, reduced motion, edge pin and cleanup.')
}finally{
 await chrome?.close()
 host?.close()
 session?.close()
 rmSync(root,{recursive:true,force:true,maxRetries:3})
}
