import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {createReadStream,readFileSync,existsSync,statSync} from 'node:fs'
import {resolve,join,extname} from 'node:path'
import {dataDir,isolatedDir,studioInstance} from './adapters/data.mjs'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createStudio} from './adapters/studio.mjs'
import {claudeAccount,installClaude as downloadClaude,openClaudeCode} from './adapters/claude-code.mjs'
import {listClaudeModels,readClaudeUsage,runClaudeChat} from './adapters/claude-chat.mjs'
import {saveClip} from './adapters/clips.mjs'
import {createSpeech} from './adapters/dictation.mjs'
import {checkForUpdate,createUpdater} from './adapters/updates.mjs'
import {redact} from './shared/safe.js'

const root=fileURLToPath(new URL('.',import.meta.url))
const installedVersion=JSON.parse(readFileSync(new URL('package.json',import.meta.url),'utf8')).version
const content={'.js':'text/javascript; charset=utf-8','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml'}
const assets=/^\/(?:studio\/(?:(?:inter|geist|race)\.woff2|instrument\.ttf|(?:typography|app|model-picker|full-talk|talk|composer|speech|stream-safe|visualizations|resize|board|markdown|ui|lab|style|mark|index|video|frames|audio|private-info|private-text|private-fields|preferences|stream-code|cast|stream|stream-ui|stream-demo|updates|preview|crew|sidecar|timeline|presence|player|float|race|replay)\.(?:html|js|css|svg))|stream\/(?:agents\.(?:js|css)|model\.js|fonts\/(?:figtree|jetbrains-mono)-[4-9]00\.woff2)|shared\/(?:state|chat|stream-stats|safe|private)\.js)$/
// WebKit uses range requests even to start a short clip. Stream only the
// requested bytes so hovering a chip never buffers every clip on the server.
function serveClip(req,res,file,size){
 const headers={'Content-Type':'video/webm','Accept-Ranges':'bytes'}
 let start=0,end=size-1
 const range=req.headers.range
 if(range){
  const match=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(match){
   start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
   if(match[1]&&match[2])end=Math.min(end,Number(match[2]))
  }
  if(!match||start>end){
   res.writeHead(416,{'Content-Range':'bytes */'+size})
   return res.end()
  }
  headers['Content-Range']='bytes '+start+'-'+end+'/'+size
 }
 res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1})
 if(req.method==='HEAD'||!size)return res.end()
 const stream=createReadStream(file,{start,end})
 res.once('close',()=>stream.destroy())
 stream.once('error',()=>res.destroy()).pipe(res)
}
const key=()=>randomBytes(24).toString('hex')
// Only invoked by the user's Browse button. The command contains no user input.
async function chooseFolder(){
 const dialog=`
 Add-Type -AssemblyName System.Windows.Forms
 [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
 $picker = New-Object System.Windows.Forms.FolderBrowserDialog
 $picker.Description = 'Select a local project for Stream Code'
 $picker.ShowNewFolderButton = $true
 $owner = New-Object System.Windows.Forms.Form
 $owner.TopMost = $true
 $owner.ShowInTaskbar = $false
 $owner.Opacity = 0
 try {
   $owner.Show()
   if ($picker.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::WriteLine($picker.SelectedPath) }
 } finally { $picker.Dispose(); $owner.Dispose() }`
 try{
  const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-STA','-NonInteractive','-Command',dialog],{windowsHide:true,timeout:180000})
  return {path:stdout.trim()}
 }catch{throw Error('Could not open the folder picker. Paste a project path instead.')}
}
export async function serveStudio({port=0,home,projectsDir,transport,launchClaude=['darwin','win32'].includes(process.platform)?openClaudeCode:null,
 claudeChat=existsSync(join(root,'node_modules','@anthropic-ai','claude-agent-sdk','sdk.mjs'))?runClaudeChat:null,
 loadClaudeModels=claudeChat?listClaudeModels:null,
 claudeStatus=claudeChat===runClaudeChat?claudeAccount:null,claudeUsage=claudeChat===runClaudeChat?readClaudeUsage:null,installCodex,installClaude=downloadClaude,updates={}}={}){
 // Explicit fixture paths must never trigger migration of the user's data.
 const installed=process.env.STREAMCODE_PORTABLE==='1'||existsSync(join(root,'StreamCode.exe'))
 home??=join(dataDir(),'Studio')
 const instance=studioInstance(root,home)
 projectsDir??=isolatedDir()?join(isolatedDir(),'Projects'):
  process.env.LARP_PROJECTS_DIR||join(installed?dataDir():root,'Projects')
 const clips=join(home,'..','clips')
 const studio=createStudio({home,clips,projectsDir,transport,launchClaude,claudeChat,loadClaudeModels,claudeStatus,claudeUsage,installCodex,installClaude})
 const speech=createSpeech(join(home,'..','speech-models'))
 const nonce=key()
 const updater=createUpdater({installedVersion,root,folder:join(home,'..','updates'),busy:studio.busy,
  quit:async()=>{await Promise.race([close(),new Promise(done=>setTimeout(done,3000))]);process.exit(0)},...updates})
 // The desktop launchers can share a detached Studio. Track workspace
 // connections separately so closing one window or refreshing is harmless.
 let windows=0,releaseTimer,closing=false
 const app=createServer(async(req,res)=>{
  const host='127.0.0.1:'+app.address().port
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; frame-src http://127.0.0.1:*; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'")
  function send(status,data,type='application/json'){
   res.writeHead(status,{'Content-Type':type})
   res.end(type==='application/json'?JSON.stringify(data):data)
  }
  const denied=()=>send(403,{error:'Open Studio directly on this computer.'})
  if(req.headers.host!==host)return denied()
  const route=req.url.split('?')[0]
  try{
   if(req.method==='POST'&&route.startsWith('/api/')){
    const upload=route==='/api/clip'
    if(req.headers.origin!=='http://'+host||req.headers['x-studio']!==nonce||req.headers['content-type']!==(upload?'application/octet-stream':'application/json'))return denied()
    if(upload)return send(200,await saveClip(clips,req))
    let size=0,chunks=[]
    for await(const chunk of req){
     size+=chunk.length
     if(size>10*1024*1024)return send(413,{error:'Request is too large.'})
     chunks.push(chunk)
    }
    const body=JSON.parse(Buffer.concat(chunks).toString())
    const method=route.slice(5)
    if(method==='workspace'){
     clearTimeout(releaseTimer)
     windows++;studio.workspaceOpen(true)
     res.writeHead(200,{'Content-Type':'text/event-stream'})
     res.write(': workspace open\n\n')
     res.once('close',()=>{
      if(--windows===0&&!closing)releaseTimer=setTimeout(()=>studio.workspaceOpen(false),4000)
     })
     return
    }
    if(method==='speech')return send(200,await speech.action(body.action))
    if(method==='updates'){
     if(!installed)return send(200,{status:'source',installedVersion})
     const last=updater.status()
     try{return send(200,{...await checkForUpdate({installedVersion,...updates}),...(last.phase==='failed'&&{failed:last.error})})}
     catch{return send(503,{error:'Could not check for updates. Try again in a moment.'})}
    }
    if(method==='update-install'){
     if(!installed)throw Error('Update this source checkout with git.')
     return send(200,updater.start())
    }
    if(method==='update-status')return send(200,updater.status())
    if(method==='dictate')return send(200,{text:await speech.transcribe(body.data,body.windows===true)})
    if(method==='browse'&&process.platform==='win32')return send(200,await chooseFolder())
    return send(200,await studio.action(method,body))
   }
   if((req.method==='GET'||req.method==='HEAD')&&route.startsWith('/preview-shots/')){
    const name=route.slice('/preview-shots/'.length)
    if(!/^\d+-[0-9a-f]{6}\.(?:png|webm)$/.test(name))return send(404,{error:'Not found'})
    const file=join(home,'..','previews',name)
    const stat=statSync(file,{throwIfNoEntry:false})
    if(!stat?.isFile())return send(404,{error:'Not found'})
    if(name.endsWith('.webm'))return serveClip(req,res,file,stat.size)
    return send(200,readFileSync(file),'image/png')
   }
   if(req.method!=='GET')return denied()
   if(route==='/health')return send(200,{app:'stream-code',version:2,build:installedVersion,instance})
   const path=route==='/preview'?'/studio/player.html':['/styles','/stream-lab'].includes(route)?'/studio/stream.html':['/','/chat-styles'].includes(route)?'/studio/index.html':route
   if(!assets.test(path))return send(404,{error:'Not found'})
   const file=join(root,path.startsWith('/shared/')?'':'public',path)
   if(!existsSync(file))return send(404,{error:'Not found'})
   const type=content[extname(file)]
   if(path.endsWith('.html'))return send(200,readFileSync(file,'utf8').replace('__STUDIO_NONCE__',nonce),type)
   return send(200,readFileSync(file),type)
  }catch(e){send(400,{error:redact(e.message).slice(0,800)})}
 })
 await new Promise((ok,no)=>app.once('error',no).listen(port,'127.0.0.1',ok))
 const ready=studio.connect()
 function close(){
  closing=true;clearTimeout(releaseTimer)
  app.close();app.closeAllConnections()
  return Promise.all([studio.close(),speech.close()])
 }
 return {ready,url:'http://127.0.0.1:'+app.address().port,close}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const s=await serveStudio({port:Number(process.env.STUDIO_PORT??(isolatedDir()?0:4174))})
 console.log('Stream Code · '+s.url)
 process.once('SIGINT',()=>s.close())
 process.once('SIGTERM',()=>s.close())
}
