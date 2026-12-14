// Exercise the live Sidecar UI with local fixtures only. No Codex, mic or desktop capture.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'
import {replayBuild} from './sidecar-replay.mjs'

let notify=()=>{}
function transport({onNotification}){
 notify=onNotification
 return {async start(){},close(){},async call(method,params){
  switch(method){
   case 'account/read':return {account:{type:'chatgpt',planType:'plus'}}
   case 'model/list':return {data:[{model:'synthetic',displayName:'Test',isDefault:true}]}
   case 'account/rateLimits/read':return {rateLimits:{}}
   case 'thread/start':return {thread:{id:'thread'},modelProvider:'openai',sandbox:{type:'workspaceWrite'}}
   case 'turn/start':{
    const turn={id:'fixture-turn'}
    notify('turn/started',{threadId:'thread',turn})
    return {turn}
   }
   default:throw Error('Unexpected provider method '+method)
  }
 }}
}

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/sidecar-check-'))
const home=join(root,'Larp Code','Studio')
const game=createServer((req,res)=>{
 res.writeHead(200,{'content-type':'text/html','cache-control':'no-store'})
 res.end('<!doctype html><title>Test game</title><button style="margin:90px;width:120px;height:60px" onclick="this.textContent=1">0</button>')
})
const errors=[]
let studio,b
try{
 await new Promise((ok,no)=>game.once('error',no).listen(0,'127.0.0.1',ok))
 const gameURL='http://127.0.0.1:'+game.address().port
 studio=await serveStudio({home,projectsDir:join(root,'projects'),transport})
 await studio.ready
 b=await browser(['--mute-audio','--disable-audio-input'])
 const context=await b.newContext({viewport:{width:1440,height:900}})
 context.setDefaultTimeout(7500)
 context.on('page',page=>page.on('pageerror',err=>errors.push(err.message)))
 context.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url())})
 const origins=new Set([studio.url,gameURL])
 await context.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(origins.has(url.origin))return route.continue()
  errors.push('Unexpected destination '+url.origin)
  return route.abort()
 })
 const p=await context.newPage()
 const q=selector=>p.locator(selector)
 const click=selector=>q(selector).click()
 const box=async selector=>{
  const rect=await q(selector).boundingBox()
  assert(rect,selector+' is hidden')
  return rect
 }
 async function drag(selector,dx,dy){
  const r=await box(selector),x=r.x+r.width/2,y=r.y+r.height/2
  await p.mouse.move(x,y)
  await p.mouse.down()
  await p.mouse.move(x+dx,y+dy,{steps:6})
  await p.mouse.up()
 }
 async function pop(){
  const [page]=await Promise.all([context.waitForEvent('page'),click('.sc-pop')])
  await page.locator('#preview').waitFor()
  const url=new URL(page.url())
  assert.equal(url.origin,studio.url)
  assert.equal(url.pathname+url.search,'/preview?view=sidecar&float=1')
  assert.match(url.hash,/^#[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i)
  assert(await page.evaluate(()=>window.opener===null))
  assert.equal(await page.locator('#prompt,#conversation,meta[name=studio]').count(),0)
  await page.locator('#waiting').waitFor({state:'hidden'})
  await q('.sc-detached .sc-dock').waitFor()
  return page
 }
 async function dock(page){
  await Promise.all([page.waitForEvent('close'),click('.sc-dock')])
  await q('.sc-dock').waitFor({state:'detached'})
  assert.equal(await q('.sc-pop').getAttribute('aria-pressed'),'false')
 }
 async function checkGame(page){
  const frame=page.locator('.sc-media iframe')
  await frame.waitFor()
  assert.equal(await frame.getAttribute('src'),gameURL+'/game')
  assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer')
  assert.deepEqual((await frame.getAttribute('sandbox')).split(/\s+/).sort(),['allow-pointer-lock','allow-same-origin','allow-scripts'])
  const score=page.frameLocator('.sc-media iframe').getByRole('button',{name:'0'})
  // Wait for a painted frame after the modal closes and pointer events move to the game.
  await score.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  // The embedded page can still be wiring its handler, so retry the click briefly.
  const done=page.frameLocator('.sc-media iframe').getByRole('button',{name:'1'})
  for(let i=0;i<10&&!await done.isVisible();i++){await score.click().catch(()=>{});await page.waitForTimeout(250)}
  await done.waitFor()
 }
 // Replace the picker before any app code runs. Only synthetic canvas pixels are shared.
 await p.addInitScript(()=>{
  Object.defineProperty(navigator,'mediaDevices',{value:{
   async getDisplayMedia(options){
    const canvas=document.createElement('canvas')
    canvas.width=320;canvas.height=180
    const ctx=canvas.getContext('2d')
    const stream=canvas.captureStream(12),track=stream.getVideoTracks()[0]
    window.testCapture={options,track}
    const paint=()=>{
     if(track.readyState==='ended')return
     ctx.fillStyle='#ff00ff';ctx.fillRect(0,0,320,180)
     setTimeout(paint,75)
    }
    paint()
    return stream
   }
  }})
 })
 await p.goto(studio.url)
 await q('#account.ready').waitFor({state:'attached'})
 await q('.lc-side[aria-pressed=true]').waitFor()
 // Live Sidecar waits for an agent preview instead of showing a sample game.
 await q('.sc-game[data-source=waiting] .sc-wait').waitFor({state:'visible'})
 assert.equal(await q('.sc-badge span').textContent(),'Waiting for agents')
 const useDemo=async()=>{await click('.sc-source');await click('.sc-sources [data-act=demo]');await q('.sc-game canvas').waitFor()}
 await useDemo()
 await p.waitForFunction(()=>document.querySelector('.sc-game canvas').width>300)
 assert.equal(await q('body').getAttribute('data-scene'),'sidecar')
 const original=await box('.sc-game')
 await drag('.sc-divider',0,-95)
 const adjusted=await box('.sc-game')
 assert(adjusted.height<original.height-80,'Divider did not resize the game')
 await p.reload()
 await q('.sc-game').waitFor()
 assert(Math.abs((await box('.sc-game')).height-adjusted.height)<2,'Preview height was not restored')
 await q('.sc-divider').press('Enter')
 assert(Math.abs((await box('.sc-game')).height-original.height)<2,'Preview reset failed')

 const badge=await box('.sc-badge')
 await drag('.sc-badge',140,175)
 const detached=await box('.sc-floating')
 assert(detached.x>badge.x+100&&detached.y>badge.y+140,'Drag straight out of dock failed')
 await q('.sc-badge').dblclick()
 await q('.sc-layout>.sc-game:not(.sc-floating)').waitFor()
 await click('.sc-mini')
 const initial=await box('.sc-floating')
 await drag('.sc-badge',-200,72)
 const moved=await box('.sc-floating')
 assert(moved.x<initial.x-180&&moved.y>initial.y+60,'Badge drag failed')
 await drag('.sc-corner',90,50)
 const resized=await box('.sc-floating')
 assert(resized.width>moved.width+75&&resized.height>moved.height+40,'Corner resize failed')
 await p.setViewportSize({width:800,height:500})
 await p.waitForFunction(()=>{
  const r=document.querySelector('.sc-floating').getBoundingClientRect()
  return r.left>=0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth
 })
 await click('.sc-mini')
 await q('.sc-layout>.sc-game:not(.sc-floating)').waitFor()
 await p.setViewportSize({width:1440,height:900})
 await useDemo()
 const demo=await pop()
 await demo.waitForFunction(()=>document.querySelector('#preview canvas').width>300)
 await demo.reload()
 await demo.locator('#waiting').waitFor({state:'hidden'})
 await demo.waitForFunction(()=>document.querySelector('#preview canvas').width>300)
 await dock(demo)

 await click('.sc-source')
 const url=q('.sc-sources input')
 for(const invalid of ['https://localhost:5173','http://test.invalid:5173','localhost','localhost:80',
   'http://guest@127.0.0.1:5173',studio.url]){
  await url.fill(invalid)
  await click('.sc-link')
  assert(await q('.sc-sources[open] [role=alert]').isVisible(),'Accepted invalid URL '+invalid)
 }
 await url.fill(gameURL+'/game')
 await click('.sc-link')
 await checkGame(p)
 const remote=await pop()
 assert(!await q('.sc-game iframe').isVisible())
 await checkGame(remote)
 await dock(remote)
 await checkGame(p)

 await click('.sc-source')
 await click('.sc-sources [data-act=window]')
 await p.waitForFunction(()=>document.querySelector('.sc-media video').videoWidth===320)
 assert.deepEqual(await p.evaluate(()=>window.testCapture.options),{video:true,audio:false})
 const shared=await pop()
 await shared.waitForFunction(()=>{
  const c=document.querySelector('#preview canvas')
  if(c.width!==320||c.height!==180)return false
  const [r,g,b]=c.getContext('2d').getImageData(100,80,1,1).data
  return r>220&&g<30&&b>220
 })
 await dock(shared)
 await click('.sc-source')
 await click('.sc-sources [data-act=demo]')
 await q('.sc-game[data-source=waiting] .sc-wait').waitFor({state:'visible'})
 assert.equal(await p.evaluate(()=>window.testCapture.track.readyState),'ended')

 for(const next of ['.lc-focus','.lc-split','.lc-close']){
  await click('.sc-source')
  await click('.sc-sources [data-act=window]')
  await p.waitForFunction(()=>document.querySelector('.sc-media video').videoWidth===320)
  await click(next)
  assert(await p.evaluate(()=>window.testCapture.track.readyState==='ended'&&document.querySelector('.sc-media video').srcObject===null),'Hidden capture on '+next)
  if(next==='.lc-close')await click('#streamMode')
  else await click('.lc-side')
 }
 await click('.lc-split')
 await q('.lc-split[aria-pressed=true]').waitFor()
 await q('.lc-wait').waitFor()
 assert(!await q('.sc-game').isVisible())
 await click('.lc-side')
 await q('.sc-game').waitFor()
 assert.deepEqual(errors,[])

 console.log('Passed Sidecar layout, divider, floating controls, docking, local URL validation, sandbox, simulated window capture and Stack.')
 // SIDECAR_SHOTS=<dir> also saves building, play and review screenshots there.
 await replayBuild({p,root,origins,studio,notify,errors,record:process.argv.includes('--record'),shots:process.env.SIDECAR_SHOTS})
}finally{
 await b?.close()
 studio?.close()
 game.close()
 game.closeAllConnections()
}
