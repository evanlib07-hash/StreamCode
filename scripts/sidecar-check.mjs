// Exercise the live Sidecar UI with local fixtures only. No Codex, mic or desktop capture.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'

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
const home=join(root,'home')
mkdirSync(join(root,'previews'),{recursive:true})
writeFileSync(join(root,'previews','1-a1b2c3.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'))
writeFileSync(join(root,'previews','2-b4c5d6.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'))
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
 await context.route('**/*',route=>{
  const url=new URL(route.request().url())
  if([studio.url,gameURL].includes(url.origin))return route.continue()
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

 // Fixture: feed one real-looking preview_start and one worker screenshot through
 // the adapter so the agent preview affordances are exercised by this UI check.
 const html=await (await fetch(studio.url+'/')).text()
 const nonce=html.match(/name="studio" content="([^"]+)"/)?.[1]
 const api=async(method,body={})=>await (await fetch(studio.url+'/api/'+method,{method:'POST',headers:{'content-type':'application/json','origin':studio.url,'x-studio':nonce},body:JSON.stringify(body)})).json()
 const project=(await api('state')).projects[0].id
 const {id}=await api('send',{project,text:'Preview fixture'})
 notify('thread/started',{thread:{id:'worker',parentThreadId:'thread',agentNickname:'Scout',agentRole:'UI'}})
 notify('item/completed',{threadId:'thread',item:{id:'preview',type:'dynamicToolCall',server:'larp_preview',tool:'preview_start',status:'completed',result:{structuredContent:{url:gameURL}}}})
 notify('item/completed',{threadId:'worker',item:{id:'shot',type:'dynamicToolCall',server:'larp_preview',tool:'preview_screenshot',status:'completed',result:{structuredContent:{file:'1-a1b2c3.png',note:'Title screen'}}}})
 notify('item/completed',{threadId:'thread',item:{id:'shot2',type:'dynamicToolCall',server:'larp_preview',tool:'preview_screenshot',status:'completed',result:{structuredContent:{file:'2-b4c5d6.png',note:'Start button starts the game'}}}})
 notify('turn/completed',{threadId:'thread',turn:{id:'fixture-turn',status:'completed'}})
 await p.goto(studio.url+'/?stream=1&view=sidecar#'+encodeURIComponent(id))
 await q('.crew-shot:not([hidden])').waitFor({state:'visible'})
 assert.equal(await q('.crew-shot:not([hidden])').count(),1)
 assert.equal(await q('.crew-shot:not([hidden])').getAttribute('src'),'/preview-shots/1-a1b2c3.png')
 assert.equal(await q('.sc-badge b').textContent(),'Agent preview')
 // Each labelled screenshot is a version chip; clicking one shows that snapshot.
 await q('.sc-version[data-version="2"].sc-latest').waitFor({state:'visible'})
 assert.match(await q('.sc-version[data-version="1"]').innerText(),/v1\s*Title screen/)
 await click('.sc-version[data-version="1"]')
 await q('.sc-snapshot:not([hidden]) img[src="/preview-shots/1-a1b2c3.png"]').waitFor({state:'attached'})
 assert.match(await q('.sc-snapshot figcaption span').textContent(),/v1 · Title screen · Scout/)
 await click('.sc-snapshot button')
 await q('.sc-snapshot').waitFor({state:'hidden'})
 // Edits that arrive while watching appear in the live feed.
 await api('send',{id,project,text:'Another step'})
 notify('item/completed',{threadId:'worker',item:{id:'edit',type:'fileChange',status:'completed',changes:[{kind:{type:'update'},path:'enemies.js',diff:'@@\n+a\n+b\n-c'}]}})
 await q('.sc-edit').filter({hasText:'enemies.js'}).waitFor({state:'visible'})
 assert.match(await q('.sc-edit').first().innerText(),/Scout\s*enemies\.js\s*\+2\s*−1/)
 await p.screenshot({path:resolve(root,'timeline-1600x1000.png')})
 await click('.sc-source')
 await q('.sc-sources [data-act=agent]').waitFor({state:'visible'})
 await p.screenshot({path:resolve(root,'agent-preview-1600x1000.png')})
 await p.setViewportSize({width:900,height:900})
 await p.screenshot({path:resolve(root,'agent-preview-900x900.png')})
 console.log('Passed Sidecar default, divider persistence, floating controls, docking, preview channel, URL checks, sandboxed game, simulated window capture, Stack toggle, agent preview, version timeline and edit feed.')
}finally{
 await b?.close()
 studio?.close()
 game.close()
 game.closeAllConnections()
}
