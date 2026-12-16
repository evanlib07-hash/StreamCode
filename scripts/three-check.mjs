// An offline Three.js game with the same Studio, preview server, WebGL and
// clip encoder as a live build. Only the Codex transport is synthetic.
import assert from 'node:assert/strict'
import {copyFileSync,cpSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {browser} from './browser.mjs'
import {serveStudio} from '../studio.mjs'
import {previewStart,previewShip,previewScreenshot} from '../adapters/preview.mjs'

const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/three')
if(output)mkdirSync(output,{recursive:true})
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/three-check-'))
process.env.STREAMCODE_TEST_DIR=root
let notify,chrome,session,studio
function transport({onNotification}){
 notify=onNotification
 return {async start(){},close(){},async call(method){
  if(method==='account/read')return {account:{type:'chatgpt',planType:'plus'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:[{model:'synthetic',displayName:'Test',isDefault:true}]}
  if(method==='thread/start')return {thread:{id:'lead'},sandbox:{type:'workspaceWrite'},modelProvider:'openai'}
  if(method==='turn/start'){
   const turn={id:'turn'}
   notify('turn/started',{threadId:'lead',turn})
   return {turn}
  }
  throw Error('Unexpected method '+method)
 }}
}

// Detect the actual amber car, violet scene and demo light in the composited
// result. An opaque WebGL failure with only HTML controls must fail.
function sample(source){
 const canvas=document.createElement('canvas')
 canvas.width=320;canvas.height=180
 const ctx=canvas.getContext('2d')
 ctx.drawImage(source,0,0,320,180)
 const data=ctx.getImageData(0,0,320,180).data
 let car=0,road=0,center=0
 for(let i=320*90;i<320*170;i++){
  const r=data[i*4],g=data[i*4+1],b=data[i*4+2]
  if(r>190&&g>50&&g<180&&b<100){car++;center+=i%320}
  if(b>40&&b>r&&b>g)road++
 }
 const [r,g]=ctx.getImageData(17,16,1,1).data
 return {car,road,x:center/car,demo:g>r}
}
function verify(pixels,demo){
 assert(pixels.car>35&&pixels.road>5000,'WebGL render missing '+JSON.stringify(pixels))
 assert.equal(pixels.demo,demo,'Demo camera state')
}

try{
 studio=await serveStudio({transport})
 await studio.ready
 chrome=await browser()
 const page=await chrome.newPage({viewport:{width:1540,height:960},deviceScaleFactor:1.5})
 page.setDefaultTimeout(10000)
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 const q=s=>page.locator(s)
 const save=async name=>{if(output)await page.screenshot({path:join(output,name+'.png'),scale:'css'})}
 await page.goto(studio.url)
 await q('#account.ready').waitFor({state:'attached'})
 const nonce=await q('meta[name=studio]').getAttribute('content')
 async function api(method,body={}){
  const res=await fetch(studio.url+'/api/'+method,{method:'POST',headers:{origin:studio.url,'content-type':'application/json','x-studio':nonce},body:JSON.stringify(body)})
  assert(res.ok,method)
  return res.json()
 }
 const project=(await api('state')).projects[0]
 const folder=join(project.path,'violet-mile')
 cpSync('scripts/fixtures/three',folder,{recursive:true})
 const lib=dirname(createRequire(import.meta.url).resolve('three'))
 for(const file of ['three.module.js','three.core.js'])copyFileSync(join(lib,file),join(folder,file))
 session=await previewStart(folder)
 const {id}=await api('send',{project:project.id,text:'Build a 3D sunset drive with an orbiting camera.'})
 notify('thread/started',{thread:{id:'car',parentThreadId:'lead',agentNickname:'Nova',agentRole:'Vehicle'}})
 notify('thread/tokenUsage/updated',{threadId:'car',tokenUsage:{total:{inputTokens:1020,outputTokens:420}}})
 let seq=0
 const tool=(tool,structuredContent)=>notify('item/completed',{threadId:'car',item:{
  id:'three'+(++seq),status:'completed',type:'mcpToolCall',server:'larp_preview',tool,result:{structuredContent}}})
 await page.goto(studio.url+'/?three=1#'+id)
 await q('.crew-card').filter({hasText:'Nova'}).waitFor()
 const {url,dir,stopKey}=session
 tool('preview_start',{url,dir,stopKey})
 await q('.sc-game[data-source=starting]').waitFor()
 const still=await previewScreenshot(url,{width:1280,height:720,waitMs:450})
 const ship=await previewShip(url)
 assert.deepEqual(ship.errors,[])
 if(output){
  copyFileSync(still.file,join(output,'still.png'))
  copyFileSync(ship.file,join(output,'ship.png'))
  copyFileSync(ship.clip,join(output,'drive.webm'))
 }
 await page.evaluate('window.sample='+sample.toString())
 for(const shot of [still,ship]){
  const pixels=await page.evaluate(async name=>{
   const image=new Image()
   image.src='/preview-shots/'+name
   await image.decode()
   return window.sample(image)
  },basename(shot.file))
  verify(pixels,shot===ship)
 }
 tool('preview_ship',{url,file:ship.file,clip:ship.clip,note:'Sunset demo drive',errors:[]})
 const row=q('.sc-version').filter({hasText:'Sunset demo drive'})
 await row.waitFor()
 const frame=q('.sc-media iframe').contentFrame()
 const canvas=frame.locator('canvas')
 await frame.locator('body[data-demo=on]').waitFor()
 const game=page.frames().find(f=>f.url().startsWith(url))
 await game.waitForFunction(()=>window.sceneState?.ratio<1.5&&window.streamcode.scale<1)
 const panel=await q('.sc-media').boundingBox(),box=await canvas.boundingBox()
 assert(box.x>=panel.x-1&&box.y>=panel.y-1&&box.width<=panel.width+1&&box.height<=panel.height+1,'Fitted canvas outside pane')
 await row.click()
 const clip=q('.sc-snapshot video')
 await page.waitForFunction(()=>document.querySelector('.sc-snapshot video')?.currentTime>.05)
 const first=await clip.evaluate(el=>window.sample(el))
 verify(first,true)
 await page.waitForFunction(x=>Math.abs(window.sample(document.querySelector('.sc-snapshot video')).x-x)>9,first.x)
 await game.waitForFunction(()=>!window.streamcode.visible)
 const paused=await canvas.evaluate(()=>window.sceneState.clock)
 await page.waitForTimeout(120)
 assert.equal(await canvas.evaluate(()=>window.sceneState.clock),paused,'Covered scene still draws')
 await save('review')
 await page.keyboard.press('Escape')
 await q('.sc-snapshot').waitFor({state:'hidden'})
 tool('preview_focus',{selector:'3d:car',note:'Tune player handling'})
 const focus=q('.sc-focus')
 await focus.waitFor()
 const start=await focus.boundingBox()
 await page.waitForFunction(x=>Math.abs(document.querySelector('.sc-focus').getBoundingClientRect().x-x)>36,start.x)
 // Hold a single game frame so the overlay and projection can be compared
 // exactly even when several host animation frames pass between RPC calls.
 const projected=await canvas.evaluate(el=>{
  window.holdFrame=true
  const {area}=window.sceneState
  return {x:area.x/el.width,y:area.y/el.height,w:area.w/el.width,h:area.h/el.height}
 })
 const bounds=await q('.sc-media iframe').boundingBox()
 await page.waitForFunction(({box,p})=>{
  const area=document.querySelector('.sc-focus').getBoundingClientRect()
  return Math.abs(area.x-box.x-p.x*box.width)<3&&Math.abs(area.y-box.y-p.y*box.height)<3&&
   Math.abs(area.width-p.w*box.width)<3&&Math.abs(area.height-p.h*box.height)<3
 },{box:bounds,p:projected})
 const area=await focus.boundingBox(),cursor=await q('.sc-avatar .sc-cursor').boundingBox()
 assert(Math.hypot(cursor.x+cursor.width-area.x-area.width,cursor.y-area.y-area.height)<30,'Cursor lagged behind')
 await page.mouse.move(0,0)
 await save('focus')
 await canvas.evaluate(()=>{window.holdFrame=false})
 // Click the open sky, away from the moving, hoverable focus label.
 await page.mouse.click(bounds.x+bounds.width*.3,bounds.y+bounds.height*.3)
 await q('.sc-mouse-lock').waitFor()
 // A game's keyboard legend can sit flush with its last row. Manual status
 // must sit below the fitted frame, including after the iframe resize pass.
 await q('.sc-status').waitFor()
 await page.waitForFunction(()=>{
  const media=document.querySelector('.sc-media').getBoundingClientRect()
  const frame=document.querySelector('.sc-media iframe').getBoundingClientRect()
  const strip=document.querySelector('.sc-status').getBoundingClientRect()
  return Math.abs(media.bottom-strip.top)<1&&frame.bottom<=strip.top+1&&frame.top>=media.top-1
 })
 await page.mouse.move(box.x+box.width*.6,box.y+box.height*.4,{steps:5})
 await game.waitForFunction(()=>!window.sceneState.demo&&window.sceneState.yaw!==0)
 for(const [key,axis,sign] of [['w','z',-1],['a','x',-1],['s','z',1],['d','x',1]]){
  const start=await game.evaluate(axis=>window.sceneState[axis],axis)
  await page.keyboard.down(key)
  await game.waitForFunction(({axis,start,sign})=>(window.sceneState[axis]-start)*sign>0,{axis,start,sign})
  await page.keyboard.up(key)
 }
 await save('play')
 await page.keyboard.press('Escape')
 await q('.sc-mouse-lock').waitFor({state:'hidden'})
 await q('.sc-watch-demo').click()
 await frame.locator('body[data-demo=on]').waitFor()
 await q('.sc-status').waitFor({state:'hidden'})
 assert.equal((await q('.sc-media').boundingBox()).height,panel.height,'Demo reclaims the manual status row')
 // Switching to Full talk keeps the same running WebGL context. Exercise
 // fit again at 720p and verify the projected box moves in Build too.
 await q('.ft-full').click()
 await q('body.full-talk[data-segment=build] .ft-stats').filter({hasText:'1 subagent'}).waitFor()
 await page.setViewportSize({width:1280,height:720})
 await q('.sc-layout').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
 await game.waitForFunction(()=>window.sceneState.demo&&window.streamcode.visible&&window.streamcode.scale<.88)
 await page.waitForFunction(()=>{
  const pane=document.querySelector('.sc-media').getBoundingClientRect()
  const game=document.querySelector('.sc-media iframe').getBoundingClientRect()
  return game.width>900&&game.left>=pane.left-1&&game.right<=pane.right+1&&
   game.top>=pane.top-1&&game.bottom<=pane.bottom+1&&pane.height>560
 })
 tool('preview_focus',{selector:'3d:car',note:'Check handling at 720p'})
 await focus.waitFor()
 const fullStart=await focus.boundingBox()
 await page.waitForFunction(x=>Math.abs(document.querySelector('.sc-focus').getBoundingClientRect().x-x)>35,fullStart.x)
 await page.mouse.move(0,0)
 await save('full-talk')
 assert.deepEqual(await q('.sc-error-list li').allTextContents(),[])
 await q('.ft-main').click()
 await q('body:not(.full-talk) .sc-crew').waitFor()
 assert.deepEqual(errors,[])
 console.log('Passed Three.js still, demo ship, moving WebM, fit and DPR, hidden pause, 3D focus, cursor, pointer lock, mouse-look, WASD, Esc and Full talk Build at 720p.')
}catch(error){
 if(chrome?.contexts()[0]?.pages()[0]){
  const page=chrome.contexts()[0].pages()[0]
  if(output)await page.screenshot({path:join(output,'failure.png'),scale:'css'})
  console.error((await page.locator('body').innerText()).slice(0,800))
 }
 throw error
}finally{
 await chrome?.close()
 studio?.close()
 session?.close()
 rmSync(root,{recursive:true,force:true,maxRetries:3})
}
