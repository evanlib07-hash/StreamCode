// Offline only. Studio and its embedded preview run locally, in an empty
// test home. The API replays a sanitized pilot log. There is no Codex process.
import assert from 'node:assert/strict'
import {copyFileSync, readFileSync, mkdirSync, mkdtempSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {browser} from '../../browser.mjs'
import {serveStudio} from '../../../studio.mjs'
import {previewStart} from '../../../adapters/preview.mjs'

function transport(){
 return {async start(){},close(){},async call(method){
  if(method==='account/read')return {account:{type:'chatgpt'}}
  if(method==='model/list')return {data:[]}
  if(method==='account/rateLimits/read')return {}
  throw Error('Offline viewer cannot call '+method)
 }}
}

export const qa=resolve('.tmp/intro-capture')
export const script=JSON.parse(readFileSync(new URL('script.json',import.meta.url)))
const clockBase=Date.UTC(2026,11,15,12)

// Shared by the protected pilot takes and the two isolated composer shots.
export function restoreTape(name,sourceAt){
 const input=process.env[name==='racer'?'INTRO_RACER':'INTRO_BERRY']
 assert(input,'Point INTRO_RACER and INTRO_BERRY at the two sanitized pilot directories')
 const {snapshots,events,turns,model}=JSON.parse(readFileSync(join(input,'replay.json')))
 assert.deepEqual(turns.map(e=>e.prompt),script[name].prompts)
 const source=snapshots.findLast(e=>e.t<=sourceAt)
 assert(source?.files['index.html'])
 mkdirSync(qa,{recursive:true})
 const root=mkdtempSync(join(qa,'session-'))
 process.env.STREAMCODE_TEST_DIR=root
 const dir=join(root,'Projects','Playground','Game')
 mkdirSync(join(dir,'vendor'),{recursive:true})
 for(const [file,hash] of Object.entries(source.files)){
  assert(/^[a-z0-9_-]+\.(?:js|html|css)$/i.test(file))
  assert(/^[0-9a-f]{20}$/.test(hash))
  const path=join(input,'sources',hash+'.txt')
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex').slice(0,20),hash)
  copyFileSync(path,join(dir,file))
 }
 for(const f of ['three.module.js','three.core.js'])copyFileSync(join('node_modules','three','build',f),join(dir,'vendor',f))
 return {input,dir,events,turns,model}
}

export async function openTape(name,sourceAt,firstEvent,{style='Terminal',mode='Main',voice=false}={}){
 const {input,dir,events,turns,model}=restoreTape(name,sourceAt)
 const server=await serveStudio({port:0,transport})
 let game,chrome
 async function close(){
  await chrome?.close()
  game?.close()
  await server.close()
 }
 try{
  await server.ready
  game=await previewStart(dir,0)
  const origins=new Set([server.url,new URL(game.url).origin])
  for(const url of origins)assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(url)&&new URL(url).port!=='4174')
  chrome=await browser(['--disable-background-networking','--mute-audio','--disable-audio-input','--hide-scrollbars'])
  const p=await chrome.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2,serviceWorkers:'block'})
  p.setDefaultTimeout(12000)
  const errors=[]
  p.on('pageerror',error=>errors.push(error.message))
  const id='intro',project='Game',title=script[name].name
  const account={state:'ready'},projects=[{id:project,name:'Playground',path:'Game'}]
  const models=[{name:model,id:model,default:true,effort:'low',efforts:['low']}]
  let version=0,cur,steered=false,when=0,ms=0
  function cue(t){
   const past=events.filter(e=>e.t<=t)
   const turn=turns.findLast(x=>x.eventStart<past.length)||turns[0]
   // Match the app's elapsed time to each edit point in the recording.
   const createdAt=clockBase+Math.round((firstEvent-t)*1000)+ms
   const startedAt=createdAt+Math.round(events[turn.eventStart].t*1000)
   const user={role:'user',text:turn.prompt,eventStart:turn.eventStart,startedAt,swarmHard:steered&&turn.swarmHard}
   const session={id,project,title,model,effort:'low',mode:'edit',createdAt,updatedAt:createdAt+t*1000,
    events:past,messages:[user],status:turn.eventEnd<=past.length?'done':'running',
    preview:past.some(e=>e.kind==='preview')?{url:game.url,folder:'Game'}:undefined}
   cur={session,version:++version,account,projects,models,chats:[{id,project,title,status:session.status,updatedAt:session.updatedAt}]}
   when=t
  }
  for(const event of events){
   if(event.kind==='preview'){
    event.url=game.url
    // Following the original project's next turn keeps the existing frame.
    if(event.t>=events[turns[1].eventStart].t)event.continuing=true
   }
  }
  cue(firstEvent)
  await p.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url()),path=url.pathname
   if(!origins.has(url.origin)){errors.push('Outside replay');return route.abort()}
   if(url.origin===server.url){
    if(voice&&path==='/api/speech')return route.fulfill({json:{state:'ready'}})
    if(voice&&path==='/api/dictate')return route.abort()
    if(path==='/api/state')return route.fulfill({json:request.postDataJSON().since===version?{version}:cur})
    if(path==='/api/steer'&&request.postDataJSON().swarmHard&&turns[0].swarmHard){
     steered=true
     cue(when)
     return route.fulfill({json:{}})
    }
    if(path.startsWith('/api/')&&path!=='/api/workspace'){errors.push(path);return route.abort()}
    if(/^\/preview-shots\/\d+-[a-f0-9]{6}\.(png|webm)$/.test(path))
     return route.fulfill({path:join(input,'previews',path.split('/').pop())})
   }
   return route.continue()
  })
  await p.addInitScript(({origin,gameOrigin,style,mode,voice})=>{
   if(window!==top||location.origin!==origin)return
   // Chromium can send an iframe warning over the bridge without a
   // Playwright pageerror. Keep it latched even if the game reloads.
   window.capturePreviewFailed=false
   window.addEventListener('message',({origin,data})=>{
    if(origin===gameOrigin&&['load','errors'].includes(data?.larp)&&data.errors?.length)
     window.capturePreviewFailed=true
   })
   localStorage.setItem('streamcode-stream-safe','true')
   localStorage.setItem('streamcode-visualization-v1',style)
   localStorage.setItem('streamcode-full-talk',String(mode==='Full talk'))
   if(voice)Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(){
    const ctx=new AudioContext(),out=ctx.createMediaStreamDestination(),tone=ctx.createOscillator()
    tone.connect(out)
    tone.start()
    return out.stream
   }}})
  },{origin:server.url,gameOrigin:new URL(game.url).origin,style,mode,voice})
  await p.clock.install({time:clockBase+Math.round(firstEvent*1000)-1500})
  await p.clock.pauseAt(clockBase+Math.round(firstEvent*1000))
  await p.goto(server.url+'/?stream=1#'+id)
  await p.locator('body.stream-safe .lc-safe[aria-pressed=true]').waitFor()
  await p.locator('.crew-card').first().waitFor({state:'attached'})
  if(cur.session.preview)await p.frameLocator('.sc-media iframe').locator('canvas').first().waitFor({state:'attached'})
  await p.evaluate(()=>document.fonts.ready)
  const cdp=await p.context().newCDPSession(p)
  // Playwright's clock drives script, layout and game time. Step CSS and
  // Web Animations in the same timebase even when readback takes >16 ms.
  await p.evaluate(()=>{
   const starts=new WeakMap()
   window.syncAnimationTime=()=>{
    for(const animation of document.getAnimations()){
     if(animation.playState==='finished')continue
     if(!starts.has(animation)){
      starts.set(animation,performance.now())
      animation.pause()
     }
     const time=performance.now()-starts.get(animation)
     if(time>=animation.effect.getComputedTiming().endTime)animation.finish()
     else animation.currentTime=time
    }
   }
  })
  async function advance(t,sourceTime=when){
   const target=Math.round(t*1000)
   if(sourceTime!==when){
    cue(sourceTime)
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
   }
   if(target>ms)await p.clock.runFor(target-ms)
   ms=target
  }
  async function capture(){
   assert.deepEqual(errors,[])
   await p.evaluate(()=>{
    if(!document.querySelector('body.stream-safe .lc-safe[aria-pressed=true]')||document.querySelector('#room'))throw Error('Stream safe required')
    if(window.capturePreviewFailed||document.querySelector('.sc-errors:not([hidden])'))
     throw Error('Preview reported an error during recording')
    window.syncAnimationTime()
   })
   const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:97,fromSurface:true,optimizeForSpeed:true,
    clip:{x:0,y:0,width:1920,height:1080,scale:1}})
   return Buffer.from(data,'base64')
  }
  return {p,advance,capture,close,errors,wasSteered:()=>steered}
 }catch(error){await close();throw error}
}
