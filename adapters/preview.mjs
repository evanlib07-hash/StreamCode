import {createReadStream,existsSync,mkdirSync,readdirSync,readFileSync,realpathSync,statSync,unlinkSync,rmSync,watch} from 'node:fs'
import {createServer} from 'node:http'
import {homedir} from 'node:os'
import {delimiter,extname,isAbsolute,join,relative,resolve,sep} from 'node:path'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
export {previewShip} from './preview-capture.mjs'

const servers=new Map()
const sessions=new Map()
const types={'.html':'text/html','.htm':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg','.woff2':'font/woff2','.webp':'image/webp','.webm':'video/webm','.wasm':'application/wasm'}

export function localUrl(value){
  let url
  try{url=new URL(value)}catch{throw new Error('Only local preview URLs are allowed.')}
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.protocol!=='http:'||url.username||url.password)throw new Error('Only local preview URLs are allowed.')
  url.hostname='127.0.0.1'
  return url
}

async function listen(server,start){
  if(!Number.isInteger(start)||start<1024||start>65535)throw new Error('Invalid preview port.')
  for(let port=start;port<=65535&&port<start+100;port++){
    try{
      await new Promise((resolve,reject)=>{
        const error=e=>{server.off('listening',ready);reject(e)}
        const ready=()=>{server.off('error',error);resolve()}
        server.once('error',error).once('listening',ready).listen(port,'127.0.0.1')
      })
      return port
    }catch(error){if(error.code!=='EADDRINUSE')throw error}
  }
  throw new Error('No preview port available.')
}

function forbidden(inside){
  return isAbsolute(inside)||inside.split(sep).some(part=>/^(?:\.\.|\.git|\.larp|\.env(?:\..*)?)$/i.test(part))
}

// Share one recursive watcher between all live views of this folder. Nothing
// stays open when the last browser disconnects or Studio releases the server.
function updates(root){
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
  function change(_,file){
    const path=file||''
    if(forbidden(path)||path.split(sep).includes('node_modules')||/(?:~|\.tmp|\.swp)$/i.test(path))return
    // On Windows a nested write also updates its enclosing directory.
    try{if(path&&statSync(join(root,path),{throwIfNoEntry:false})?.isDirectory())return}
    catch{} // A file may still be locked while the editor is saving it.
    pending.add(path.split(sep).join('/'))
    clearTimeout(timer)
    timer=setTimeout(flush,150)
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
    watcher??=watch(root,{recursive:true,persistent:false},change).on('error',close)
    clients.add(response)
    response.on('close',()=>{if(clients.delete(response)&&!clients.size)close()})
    response.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
    response.write(': connected\n\n')
  }
  return {connect,close}
}

function inject(html){
  // Keep standards mode, and register the error handlers before project scripts.
  const head=html.match(/<head(?:\s[^>]*)?>/i)||html.match(/^\s*<!doctype[^>]*>/i)
  const pos=head?head.index+head[0].length:0
  return html.slice(0,pos)+'<script src="/__larp/live.js"></script>'+html.slice(pos)
}

export async function previewStart(dir,port=5173){
  if(typeof dir!=='string'||!isAbsolute(dir)||!statSync(dir,{throwIfNoEntry:false})?.isDirectory())throw new Error('Preview dir must be an existing absolute directory.')
  const root=resolve(dir),realRoot=realpathSync(root)
  const prior=servers.get(root)
  if(prior)return prior
  const stopKey=randomBytes(16).toString('hex'),live=updates(root)
  const server=createServer((request,response)=>{
    response.setHeader('Cache-Control','no-store')
    response.setHeader('X-Content-Type-Options','nosniff')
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
        const script=readFileSync(new URL('./live.js',import.meta.url))
        response.writeHead(200,{'Content-Type':'text/javascript'})
        return response.end(script)
      }
      if(!pathname.startsWith('/')||pathname.includes('\0'))return fail(400,'Bad request')
      let file=resolve(root,'.'+pathname)
      if(file===root||pathname.endsWith('/'))file=join(file,'index.html')
      if(forbidden(relative(root,file)))return fail(403,'Forbidden')
      if(!statSync(file,{throwIfNoEntry:false})?.isFile())return fail(404,'Not found')
      file=realpathSync(file)
      if(forbidden(relative(realRoot,file)))return fail(403,'Forbidden')
      const type=types[extname(file).toLowerCase()]||'application/octet-stream'
      response.setHeader('Content-Type',type)
      if(request.method==='HEAD')return response.end()
      if(type==='text/html')return response.end(inject(readFileSync(file,'utf8')))
      createReadStream(file).on('error',()=>response.destroy()).pipe(response)
    }catch{fail(400,'Bad request')}
  })
  function cleanup(){
    live.close()
    if(sessions.get(session.url)===session)sessions.delete(session.url)
    if(servers.get(root)===session)servers.delete(root)
  }
  function close(){
    if(!server.listening)return
    cleanup()
    server.close()
    server.closeAllConnections()
  }
  const actual=await listen(server,Number(port)||5173)
  const session={url:'http://127.0.0.1:'+actual+'/',dir:root,server,stopKey,close}
  server.once('close',cleanup)
  servers.set(root,session)
  sessions.set(session.url,session)
  return session
}

export function closePreviews(){for(const session of sessions.values())session.close()}

export function browserPath(){
  if(process.env.LARP_PREVIEW_BROWSER)return process.env.LARP_PREVIEW_BROWSER
  const candidates=process.platform==='darwin'?['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']:
    process.platform==='win32'?[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
      .filter(root=>root&&isAbsolute(root)).flatMap(root=>[join(root,'Google/Chrome/Application/chrome.exe'),join(root,'Microsoft/Edge/Application/msedge.exe')]):
      (process.env.PATH||'').split(delimiter).filter(isAbsolute)
        .flatMap(dir=>['google-chrome','chromium','microsoft-edge'].map(name=>join(dir,name)))
  return candidates.find(path=>existsSync(path))
}

// Runs the browser without blocking: the static servers live in this same
// process and must keep answering while the page loads.
function runBrowser(browser,args,timeout=20000){
  return new Promise(done=>{
    let stderr='',timer
    const child=spawn(browser,args,{windowsHide:true,stdio:['ignore','ignore','pipe']})
    child.stderr.setEncoding('utf8')
    child.stderr.on('data',chunk=>{if(stderr.length<8e6)stderr+=chunk})
    const finish=status=>{clearTimeout(timer);done({status,stderr})}
    timer=setTimeout(()=>{child.kill();finish(null)},timeout)
    child.once('error',()=>finish(null))
    child.once('close',finish)
  })
}

function dataDir(){return process.env.LARP_TEST_DIR||join(process.env.LOCALAPPDATA||join(homedir(),'.local','share'),'Larp Code')}
export function shotsDir(){const dir=join(dataDir(),'previews');mkdirSync(dir,{recursive:true});return dir}
export function prune(dir){
  const files=readdirSync(dir).filter(file=>/^\d+-[0-9a-f]{6}\.png$/.test(file)).sort().reverse()
  for(const file of files.slice(200))for(const name of [file,file.replace(/\.png$/,'.webm')]){
    try{unlinkSync(join(dir,name))}catch(error){if(!['ENOENT','EBUSY','EPERM'].includes(error.code))throw error}
  }
}

export async function previewScreenshot(value,{width=1280,height=720,waitMs=1500}={}){
  const url=localUrl(value).href
  const browser=browserPath()
  if(!browser)throw new Error('No Chrome or Edge found for screenshots')
  const dir=shotsDir(), file=join(dir,`${Date.now()}-${randomBytes(3).toString('hex')}.png`), profile=join(dir,`.profile-${process.pid}-${Date.now()}`)
  const result=await runBrowser(browser,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking',`--screenshot=${file}`,`--window-size=${Number(width)||1280},${Number(height)||720}`,`--user-data-dir=${profile}`,`--virtual-time-budget=${Math.max(0,Number(waitMs)||1500)}`,url])
  try{if(result.status!==0||!existsSync(file))throw new Error('Screenshot failed.')
    const data=readFileSync(file).toString('base64')
    prune(dir)
    return {url,file,width:Number(width)||1280,height:Number(height)||720,data}
  }finally{try{rmSync(profile,{recursive:true,force:true})}catch{}}
}

// Loads the page once in headless Chrome or Edge and reads its console log.
// Chrome logs every console level the same way, so uncaught exceptions and
// failed loads count as errors and the rest is returned as console output.
// TODO(polish): use the DevTools protocol for levels, stacks and network errors.
export async function previewErrors(value,{waitMs=1500}={}){
  const url=localUrl(value).href
  const browser=browserPath()
  if(!browser)throw new Error('No Chrome or Edge found to load the preview')
  const profile=join(shotsDir(),`.profile-${process.pid}-${Date.now()}`)
  try{
    const result=await runBrowser(browser,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--enable-logging=stderr','--v=0',`--user-data-dir=${profile}`,`--virtual-time-budget=${Math.max(0,Number(waitMs)||1500)}`,'--dump-dom',url])
    const lines=[]
    for(const match of String(result.stderr||'').matchAll(/CONSOLE[:(]\d+\)?\] "([\s\S]*?)", source: (.*?) \((\d+)\)$/gm))lines.push({message:match[1].slice(0,2000),source:match[2],line:Number(match[3])})
    const bad=entry=>/^Uncaught\b|Failed to load resource|Error\b/.test(entry.message)
    return {url,errors:lines.filter(bad).slice(0,50),console:lines.filter(entry=>!bad(entry)).slice(0,50)}
  }finally{try{rmSync(profile,{recursive:true,force:true})}catch{}}
}
export function previewReload(value){const session=sessions.get(value);if(!session)throw new Error('No preview has been started.');return {url:session.url,reloadedAt:Date.now()}}
