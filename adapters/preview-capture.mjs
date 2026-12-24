import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {browserLifetime,browserPath,localUrl,prune,releaseProfile,shotsDir} from './preview.mjs'

// Chromium's DevTools pipe uses NUL-terminated JSON on two private handles.
// No debugging port or installed browser automation package is needed.
export function chromium(executable,profile,observe){
  const child=spawn(executable,[
    '--headless=new','--remote-debugging-pipe','--disable-background-networking',
    // Some headless GPU drivers return a WebM header without video frames.
    '--disable-accelerated-video-encode',
    '--no-first-run','--no-default-browser-check','--disable-background-timer-throttling',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--user-data-dir='+profile,'about:blank'
  ],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']})
  const [send,receive]=child.stdio.slice(3)
  const pending=new Map()
  let seq=0,buffer='',failure
  function fail(error){
    failure??=error
    for(const {reject} of pending.values())reject(failure)
    pending.clear()
  }
  const lifetime=browserLifetime(child,45000)
  lifetime.done.then(({error})=>fail(error||new Error('The preview browser closed before capture completed.')))
  for(const stream of [send,receive])stream.on('error',fail)
  receive.setEncoding('utf8').on('data',chunk=>{
    buffer+=chunk
    if(!chunk.includes('\0'))return
    let end
    while((end=buffer.indexOf('\0'))!==-1){
      const message=JSON.parse(buffer.slice(0,end))
      buffer=buffer.slice(end+1)
      if(!message.id){observe(message);continue}
      const handler=pending.get(message.id)
      if(!handler)continue
      pending.delete(message.id)
      if(message.error)handler.reject(new Error(message.error.message))
      else handler.resolve(message.result)
    }
  })
  function call(method,params={},sessionId){
    return new Promise((resolve,reject)=>{
      if(failure)return reject(failure)
      const id=++seq
      pending.set(id,{resolve,reject})
      send.write(JSON.stringify({id,method,params,sessionId})+'\0')
    })
  }
  async function tab(){
    const {targetId}=await call('Target.createTarget',{url:'about:blank',newWindow:true})
    const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true})
    return {sessionId,call:(method,params)=>call(method,params,sessionId)}
  }
  async function close(){
    const stop=setTimeout(()=>lifetime.stop(),1500)
    call('Browser.close').catch(()=>lifetime.stop())
    await lifetime.done
    clearTimeout(stop)
  }
  return {tab,close}
}

// This function runs in a separate blank tab. Project code cannot replace the
// encoder or see the frames passed to it. Only the preview viewport is captured.
function recorder(){
  const canvas=document.createElement('canvas')
  canvas.width=960;canvas.height=540
  const ctx=canvas.getContext('2d',{alpha:false})
  const stream=canvas.captureStream(0)
  const encoder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:2000000})
  const chunks=[]
  encoder.ondataavailable=e=>chunks.push(e.data)
  window.paint=async src=>{
    const image=new Image()
    image.src=src
    await image.decode()
    if(encoder.state==='inactive')encoder.start()
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    stream.getVideoTracks()[0].requestFrame()
  }
  window.finish=()=>new Promise((resolve,reject)=>{
    encoder.onstop=()=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.onerror=reject
      reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}))
    }
    encoder.stop()
  })
}

async function record(page,studio,png){
  async function evaluate(expression){
    const {result,exceptionDetails}=await studio.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
    if(exceptionDetails)throw new Error('Could not encode the preview clip: '+(exceptionDetails.exception?.description||exceptionDetails.text))
    return result.value
  }
  await evaluate('('+recorder.toString()+')()')
  await evaluate('paint("data:image/png;base64,'+png+'")')
  const start=performance.now()
  do{
    const next=performance.now()+1000/15
    const {data}=await page.call('Page.captureScreenshot',{fromSurface:true,format:'jpeg',quality:85,optimizeForSpeed:true})
    await evaluate('paint("data:image/jpeg;base64,'+data+'")')
    await delay(Math.max(0,next-performance.now()))
  }while(performance.now()-start<3700)
  const webm=Buffer.from(await evaluate('finish()')||'','base64')
  if(!webm.includes('V_VP8')||!webm.includes(Buffer.from([0x1f,0x43,0xb6,0x75])))
    throw new Error('The browser returned a preview clip without video frames.')
  return webm
}

// Read the composited frame, not WebGL's back buffer (which the browser
// can clear after presenting). Give the renderer a complete paint cycle
// before the first shot, even if the page loaded its scene asynchronously.
async function painted(page){
  const {frameTree}=await page.call('Page.getFrameTree')
  const {executionContextId}=await page.call('Page.createIsolatedWorld',{frameId:frameTree.frame.id})
  await page.call('Runtime.evaluate',{contextId:executionContextId,awaitPromise:true,
    expression:'new Promise(done=>{setTimeout(done,800);requestAnimationFrame(()=>requestAnimationFrame(()=>done()))})'})
}

export function previewShip(value,{waitMs=800}={}){
  return capture(value,{width:1280,height:720,waitMs,recording:true})
}
export function previewScreenshot(value,{width=1280,height=720,waitMs=1500}={}){
  const size=n=>Math.max(1,Math.min(8192,Math.round(n)))
  return capture(value,{width:size(Number(width)||1280),height:size(Number(height)||720),waitMs,recording:false})
}
async function capture(value,{width,height,waitMs,recording}){
  const url=localUrl(value)
  const demo=new URL(url)
  if(recording)demo.searchParams.set('demo','1')
  const executable=browserPath()
  if(!executable)throw new Error('No Chrome or Edge found for preview capture.')
  const dir=shotsDir(),profile=mkdtempSync(join(dir,'.capture-'))
  const errors=[]
  let page,browser,loaded
  const ready=new Promise(resolve=>{loaded=resolve})
  function observe({sessionId,method,params:p}){
    if(!page||sessionId!==page.sessionId)return
    if(method==='Page.loadEventFired')loaded()
    if(errors.length>=50)return
    const add=(message,source='',line=0)=>errors.push({message:message.slice(0,2000),source:source.slice(0,500),line})
    if(method==='Runtime.exceptionThrown'){
      const e=p.exceptionDetails
      add(e.text+' '+(e.exception?.description||'').split('\n')[0],e.url,e.lineNumber+1)
    }else if(method==='Runtime.consoleAPICalled'&&['error','assert'].includes(p.type)){
      const frame=p.stackTrace?.callFrames?.[0]
      add(p.args.map(a=>a.value??a.description).join(' '),frame?.url,(frame?.lineNumber??-1)+1)
    }else if(method==='Network.responseReceived'&&p.response.status>=400&&!p.response.url.endsWith('/favicon.ico')){
      add('Failed to load resource (HTTP '+p.response.status+')',p.response.url)
    }else if(method==='Network.loadingFailed'&&!p.canceled)add('Failed to load resource: '+p.errorText)
  }
  try{
    browser=chromium(executable,profile,observe)
    const studio=recording?await browser.tab():null
    page=await browser.tab()
    for(const name of ['Page','Runtime','Network'])await page.call(name+'.enable')
    await page.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    const {errorText}=await page.call('Page.navigate',{url:demo.href})
    if(errorText)throw new Error('Preview navigation failed: '+errorText)
    // A still-pending asset must not block capturing an otherwise usable page.
    await Promise.race([ready,delay(6000,null,{ref:false})])
    // Engine pages finish loading long before their first frame. They expose a
    // promise for it. Pages without one resolve at once.
    await page.call('Runtime.evaluate',{awaitPromise:true,
      expression:'Promise.race([window.streamcodeLoading,new Promise(done=>setTimeout(done,20000))])'})
    await delay(Math.max(0,Math.min(recording?3000:12000,Number(waitMs)||0)))
    await painted(page)
    const {data}=await page.call('Page.captureScreenshot',{format:'png',fromSurface:true})
    const webm=recording?await record(page,studio,data):null
    const stem=join(dir,Date.now()+'-'+randomBytes(3).toString('hex'))
    const file=stem+'.png',clip=stem+'.webm'
    writeFileSync(file,data,{encoding:'base64',flag:'wx'})
    if(!recording){
      prune(dir)
      return {url:url.href,file,width,height,data}
    }
    try{writeFileSync(clip,webm,{flag:'wx'})}
    catch(error){rmSync(file,{force:true});throw error}
    prune(dir)
    return {url:url.href,file,clip,errors,data}
  }finally{
    await browser?.close()
    await releaseProfile(profile)
  }
}
