import {closeSync,createReadStream,existsSync,mkdirSync,mkdtempSync,openSync,readdirSync,readFileSync,readSync,realpathSync,statSync,unlinkSync,watch} from 'node:fs'
import {rm} from 'node:fs/promises'
import {createServer} from 'node:http'
import {basename,delimiter,dirname,extname,isAbsolute,join,relative,resolve,sep} from 'node:path'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {createBrotliDecompress,createGunzip} from 'node:zlib'
import {resolveEngine} from './engines.mjs'
import {dataDir} from './data.mjs'
export {previewShip,previewScreenshot} from './preview-capture.mjs'

const servers=new Map()
const sessions=new Map()
const types={'.html':'text/html','.htm':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg','.woff2':'font/woff2','.webp':'image/webp','.webm':'video/webm','.wasm':'application/wasm','.data':'application/octet-stream','.pck':'application/octet-stream','.mem':'application/octet-stream'}

// Unity and Godot ship precompressed files. Name the underlying type and
// encoding. Unity's .unityweb can hold gzip, brotli or raw bytes.
export function packed(file){
  const ext=extname(file).toLowerCase(),inner=file.slice(0,-ext.length)
  let coding={'.br':'br','.gz':'gzip'}[ext]
  if(ext==='.unityweb'){
    const head=Buffer.alloc(64),fd=openSync(file,'r')
    try{readSync(fd,head,0,64,0)}finally{closeSync(fd)}
    coding=head[0]===0x1f&&head[1]===0x8b?'gzip':head.includes('UnityWeb Compressed Content (brotli)')?'br':undefined
  }else if(!coding||!types[extname(inner).toLowerCase()])return {type:types[ext]||'application/octet-stream'}
  return {type:types[extname(inner).toLowerCase()]||'application/octet-stream',coding}
}
function accepts(header,coding){
  return String(header||'').split(',').some(part=>{
    const [name,...params]=part.trim().toLowerCase().split(';')
    return name===coding&&!params.some(p=>/^\s*q=0(?:\.0*)?\s*$/.test(p))
  })
}


export function localUrl(value){
  let url
  try{url=new URL(value)}catch{throw new Error('Only local preview URLs are allowed.')}
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.protocol!=='http:'||url.username||url.password)throw new Error('Only local preview URLs are allowed.')
  url.hostname='127.0.0.1'
  return url
}

async function listen(server,start){
  // Zero requests an OS-assigned port. Do not send a new fixture to a
  // recently closed origin with a stale keep-alive connection.
  if(!Number.isInteger(start)||(start!==0&&start<1024)||start>65535)throw new Error('Invalid preview port.')
  for(let port=start;port<=65535&&port<start+100;port++){
    try{
      await new Promise((resolve,reject)=>{
        const error=e=>{server.off('listening',ready);reject(e)}
        const ready=()=>{server.off('error',error);resolve()}
        server.once('error',error).once('listening',ready).listen(port,'127.0.0.1')
      })
      return server.address().port
    }catch(error){if(!start||error.code!=='EADDRINUSE')throw error}
  }
  throw new Error('No preview port available.')
}

function forbidden(inside){
  return isAbsolute(inside)||inside.split(sep).some(part=>/^(?:\.\.|\.git|\.streamcode|\.larp|\.env(?:\..*)?)$/i.test(part))
}

// Share one recursive watcher between all live views of this folder. Nothing
// stays open when the last browser disconnects or Studio releases the server.
function updates(root,delay=150){
  const clients=new Set(),pending=new Set()
  let watcher,timer
  function flush(){
    const reload=[...pending].find(path=>extname(path).toLowerCase()!=='.css')
    for(const path of reload!==undefined?[reload]:pending){
      const data=JSON.stringify({type:reload!==undefined?'reload':'css',path})
      for(const client of clients)client.write('data: '+data+'\n\n')
    }
    pending.clear()
  }
  function change(event,file){
    const path=file||''
    if(forbidden(path)||path.split(sep).includes('node_modules')||/(?:~|\.tmp|\.swp)$/i.test(path))return
    // macOS also reports the watched directory's own metadata by its basename.
    // A child with that name still produces normal edit and rename events.
    if(event==='change'&&path===basename(root)&&!existsSync(join(root,path)))return
    // On Windows a nested write also updates its enclosing directory.
    try{if(path&&statSync(join(root,path),{throwIfNoEntry:false})?.isDirectory())return}
    catch{} // A file may still be locked while the editor is saving it.
    pending.add(path.split(sep).join('/'))
    clearTimeout(timer)
    timer=setTimeout(flush,delay)
  }
  function close(){
    clearTimeout(timer)
    pending.clear()
    watcher?.close()
    watcher=null
    for(const client of clients)client.end()
    clients.clear()
  }
  function connect(response){
    if(root)watcher??=watch(root,{recursive:true,persistent:false},change).on('error',close)
    clients.add(response)
    response.on('close',()=>{if(clients.delete(response)&&!clients.size)close()})
    response.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
    response.write(': connected\n\n')
  }
  return {connect,close}
}

const page=(body,head='')=>'<!doctype html><html data-larp-waiting><head><style>body{margin:0;background:#0c1013;color:#c9d3d7;display:grid;place-items:center;height:100vh;font:14px system-ui;text-align:center}small{display:block;margin-top:8px;opacity:.7}</style>'+head+'</head><body role="status">'+body+'</body></html>'
const escape=text=>String(text).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
export function waitingPage(engine){
  if(!engine||engine.engine==='web')return page('Waiting for the first game screen…')
  const where=engine.player?'Start the Pixel Streaming signalling server and the game, then this player at '+engine.player+' connects.':
    'Export the web build into '+engine.build+'.'
  // Unreal has no file to watch, so poll the player until it answers.
  const poll=engine.player?'<script>setInterval(()=>fetch("/index.html",{method:"HEAD"}).then(r=>{if(r.ok)location.reload()}).catch(()=>{}),3000)</script>':''
  return page('Waiting for the first '+escape(engine.name)+' web build…<small>'+escape(where)+'</small>',poll)
}
// Unreal streams from its own local player. Frame it and relay its marks,
// errors and demo toggles to window.streamcode through a stage canvas.
export function playerPage(player){
  const origin=new URL(player).origin
  return '<!doctype html><html><head><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe,canvas{position:absolute;inset:0;width:100%;height:100%;border:0}canvas{pointer-events:none}</style></head><body>'+
    '<iframe id="player" src="'+escape(player)+'" allow="autoplay; fullscreen; gamepad"></iframe><canvas id="streamcode-stage"></canvas><script>(()=>{'+
    'const origin='+JSON.stringify(origin)+',frame=document.getElementById("player"),stage=document.getElementById("streamcode-stage");'+
    'const send=data=>frame.contentWindow?.postMessage({streamcode:data},origin);'+
    'addEventListener("message",({source,origin:from,data})=>{'+
    'if(source!==frame.contentWindow||from!==origin||!data||typeof data!=="object")return;'+
    'if(data.type==="mark"){stage.width=stage.clientWidth;stage.height=stage.clientHeight;'+
    'window.streamcode?.mark(data.name,data.remove?null:{x:data.x,y:data.y,w:data.w,h:data.h},stage,data.shape)}'+
    'else if(data.type==="error")dispatchEvent(new ErrorEvent("error",{message:String(data.message||"Unreal error")}))});'+
    'addEventListener("streamcode:viewport",({detail})=>send({type:"viewport",...detail}));'+
    'window.streamcodeDemo=()=>{send({type:"demo",on:true});return ()=>send({type:"demo",on:false})}'+
    '})()</script></body></html>'
}

function inject(html){
  // Keep standards mode, and register the error handlers before project scripts.
  const head=html.match(/<head(?:\s[^>]*)?>/i)||html.match(/^\s*<!doctype[^>]*>/i)
  const pos=head?head.index+head[0].length:0
  return html.slice(0,pos)+'<script src="/__larp/live.js"></script>'+html.slice(pos)
}

export async function previewStart(dir,port=5173){
  if(typeof dir!=='string'||!isAbsolute(dir)||!statSync(dir,{throwIfNoEntry:false})?.isDirectory())throw new Error('Preview dir must be an existing absolute directory.')
  const project=resolve(dir)
  const prior=servers.get(project)
  if(prior)return prior
  // Engine projects serve their exported web build, created empty so a
  // fresh export reloads the preview. Unreal frames its streaming player.
  const engine=resolveEngine(project),root=engine.serve
  if(root){
    const projectRoot=realpathSync(project)
    let parent=root
    while(!existsSync(parent))parent=dirname(parent)
    if(forbidden(relative(projectRoot,realpathSync(parent))))throw new Error('Engine build directory must stay inside the project.')
    mkdirSync(root,{recursive:true})
  }
  if(engine.engine!=='web')engine.build=relative(project,root||project).split(sep).join('/')||'.'
  const realRoot=root&&realpathSync(root)
  const stopKey=randomBytes(16).toString('hex'),live=updates(root,engine.engine==='web'?150:800)
  const server=createServer((request,response)=>{
    response.setHeader('Cache-Control','no-store')
    response.setHeader('X-Content-Type-Options','nosniff')
    // Threaded Godot needs isolation. An iframe ignores COOP and is only
    // isolated when Studio is too, so this helps standalone captures.
    if(engine.isolate){
      response.setHeader('Cross-Origin-Opener-Policy','same-origin')
      response.setHeader('Cross-Origin-Embedder-Policy','require-corp')
    }
    const fail=(status,message)=>{response.writeHead(status);response.end(message)}
    try{
      if(request.headers.host!==new URL(session.url).host)return fail(403,'Forbidden')
      const pathname=decodeURIComponent((request.url||'/').split('?')[0])
      if(pathname==='/__larp/stop'){
        if(request.method!=='POST'||request.headers['x-larp-stop']!==stopKey)return fail(403,'Forbidden')
        response.writeHead(204)
        response.end(close)
        return
      }
      if(!['GET','HEAD'].includes(request.method))return fail(405,'Method not allowed')
      if(pathname==='/__larp/events'&&request.method==='GET')return live.connect(response)
      if(pathname==='/__larp/live.js'){
        // Both helpers must register before the game's first inline script.
        const script=['live.js','live-three.js'].map(name=>readFileSync(new URL(name,import.meta.url),'utf8')).join('\n')
        response.writeHead(200,{'Content-Type':'text/javascript'})
        return response.end(script)
      }
      if(pathname==='/__larp/engine'){
        response.writeHead(200,{'Content-Type':'application/json'})
        return response.end(JSON.stringify({engine:engine.engine,name:engine.name,...(engine.signalling&&{signalling:engine.signalling})}))
      }
      if(!pathname.startsWith('/')||pathname.includes('\0'))return fail(400,'Bad request')
      if(engine.player){
        if(!['/','/index.html'].includes(pathname))return fail(404,'Not found')
        return fetch(engine.player,{redirect:'manual',signal:AbortSignal.timeout(800)}).then(r=>{r.body?.cancel();return r.ok},()=>false).then(up=>{
          if(!up&&request.method==='HEAD')return fail(404,'Not found')
          response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
          response.end(request.method==='HEAD'?undefined:inject(up?playerPage(engine.player):waitingPage(engine)))
        })
      }
      let file=resolve(root,'.'+pathname)
      if(file===root||pathname.endsWith('/'))file=join(file,'index.html')
      if(forbidden(relative(root,file)))return fail(403,'Forbidden')
      if(!statSync(file,{throwIfNoEntry:false})?.isFile()){
        // A worker can write a module before the lead saves index.html.
        // Keep only the embedded root subscribed while it waits. Standalone
        // screenshots and diagnostics must still report the missing entry.
        if(pathname==='/'&&request.headers['sec-fetch-dest']==='iframe'){
          response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
          return response.end(inject(waitingPage(engine)))
        }
        return fail(404,'Not found')
      }
      file=realpathSync(file)
      if(forbidden(relative(realRoot,file)))return fail(403,'Forbidden')
      const {type,coding}=packed(file),direct=coding&&accepts(request.headers['accept-encoding'],coding)
      response.setHeader('Content-Type',type)
      if(coding)response.setHeader('Vary','Accept-Encoding')
      if(direct)response.setHeader('Content-Encoding',coding)
      if(request.method==='HEAD')return response.end()
      if(type==='text/html'&&!coding)return response.end(inject(readFileSync(file,'utf8')))
      // Decode for clients that did not offer this encoding.
      const stream=createReadStream(file),decode=coding&&!direct?(coding==='br'?createBrotliDecompress():createGunzip()):null
      response.once('close',()=>{stream.destroy();decode?.destroy()})
      stream.on('error',()=>response.destroy())
      if(decode)stream.pipe(decode).on('error',()=>response.destroy()).pipe(response)
      else stream.pipe(response)
    }catch{fail(400,'Bad request')}
  })
  function cleanup(){
    live.close()
    if(sessions.get(session.url)===session)sessions.delete(session.url)
    if(servers.get(project)===session)servers.delete(project)
  }
  function close(){
    if(!server.listening)return
    cleanup()
    server.close()
    server.closeAllConnections()
  }
  const actual=await listen(server,port)
  const session={url:'http://127.0.0.1:'+actual+'/',dir:project,engine,server,stopKey,close}
  server.once('close',cleanup)
  servers.set(project,session)
  sessions.set(session.url,session)
  return session
}

export function closePreviews(){for(const session of sessions.values())session.close()}

export function browserPath(){
  const override=process.env.STREAMCODE_PREVIEW_BROWSER||process.env.LARP_PREVIEW_BROWSER
  if(override)return override
  const candidates=process.platform==='darwin'?['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']:
    process.platform==='win32'?[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
      .filter(root=>root&&isAbsolute(root)).flatMap(root=>[join(root,'Google/Chrome/Application/chrome.exe'),join(root,'Microsoft/Edge/Application/msedge.exe')]):
      (process.env.PATH||'').split(delimiter).filter(isAbsolute)
        .flatMap(dir=>['google-chrome','chromium','microsoft-edge'].map(name=>join(dir,name)))
  return candidates.find(path=>existsSync(path))
}

// Chromium helpers can inherit an open pipe after the browser process exits.
// Await exit, allowing a short drain for stderr, never an unbounded 'close'.
export function browserLifetime(child,timeout,drain=0){
  const {promise,resolve}=Promise.withResolvers()
  let timer,finished=false,stopping=false,failure
  function release(status){
    if(finished)return
    finished=true
    clearTimeout(timer)
    for(const pipe of child.stdio)pipe?.destroy()
    child.unref()
    resolve({status,error:failure})
  }
  function stop(error){
    if(finished||stopping)return
    stopping=true
    failure=error
    clearTimeout(timer)
    timer=setTimeout(()=>release(null),1500)
    if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')
    else release(child.exitCode)
  }
  child.once('error',error=>{failure??=error;release(null)})
  child.once('exit',status=>{
    if(finished)return
    if(!drain||stopping)return release(status)
    clearTimeout(timer)
    timer=setTimeout(()=>release(status),drain)
  })
  child.once('close',release)
  timer=setTimeout(()=>stop(new Error('Timed out capturing the preview.')),timeout)
  return {done:promise,stop}
}

// A parallel build can have several workers launching cold Chromium
// profiles. Keep the deadline bounded while allowing for process startup.
async function runBrowser(browser,args,timeout=45000){
  let stderr=''
  const child=spawn(browser,args,{windowsHide:true,stdio:['ignore','ignore','pipe']})
  const lifetime=browserLifetime(child,timeout,250)
  child.stderr.setEncoding('utf8')
  child.stderr.on('error',lifetime.stop)
  child.stderr.on('data',chunk=>{if(stderr.length<8e6)stderr+=chunk})
  const {status,error}=await lifetime.done
  if(error)throw error
  if(status!==0)throw Error('Preview browser exited before diagnostics completed.')
  return stderr
}

export function shotsDir(){const dir=join(dataDir(),'previews');mkdirSync(dir,{recursive:true});return dir}
export function prune(dir){
  const files=readdirSync(dir).filter(file=>/^\d+-[0-9a-f]{6}\.png$/.test(file)).sort().reverse()
  for(const file of files.slice(200))for(const name of [file,file.replace(/\.png$/,'.webm')]){
    try{unlinkSync(join(dir,name))}catch(error){if(!['ENOENT','EBUSY','EPERM'].includes(error.code))throw error}
  }
}

// Loads the page once in headless Chrome or Edge and reads its console log.
// Chrome logs every console level the same way, so uncaught exceptions and
// failed loads count as errors and the rest is returned as console output.
// TODO(polish): use the DevTools protocol for levels, stacks and network errors.
export async function previewErrors(value,{waitMs=1500}={}){
  const url=localUrl(value).href
  const browser=browserPath()
  if(!browser)throw new Error('No Chrome or Edge found to load the preview')
  const profile=mkdtempSync(join(shotsDir(),'.profile-'))
  try{
    const result=await runBrowser(browser,['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--enable-logging=stderr','--v=0',`--user-data-dir=${profile}`,`--virtual-time-budget=${Math.max(0,Number(waitMs)||1500)}`,'--dump-dom',url])
    const lines=[]
    for(const match of result.matchAll(/CONSOLE[:(]\d+\)?\] "([\s\S]*?)", source: (.*?) \((\d+)\)$/gm))lines.push({message:match[1].slice(0,2000),source:match[2],line:Number(match[3])})
    const bad=entry=>/^Uncaught\b|Failed to load resource|Error\b/.test(entry.message)
    return {url,errors:lines.filter(bad).slice(0,50),console:lines.filter(entry=>!bad(entry)).slice(0,50)}
  }finally{await releaseProfile(profile)}
}
// On Windows a renderer may still hold its last cache file after the
// browser exits. Retry without blocking the preview's HTTP event loop.
export async function releaseProfile(profile){
  try{await rm(profile,{recursive:true,force:true,maxRetries:7,retryDelay:100})}
  catch{/* An OS lock must not discard a completed recording. */}
}
export function previewReload(value){const session=sessions.get(value);if(!session)throw new Error('No preview has been started.');return {url:session.url,reloadedAt:Date.now()}}
