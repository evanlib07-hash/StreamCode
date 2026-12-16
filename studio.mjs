import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {createReadStream,readFileSync,existsSync,statSync} from 'node:fs'
import {resolve,join,extname} from 'node:path'
import {dataDir,isolatedDir,studioInstance} from './adapters/data.mjs'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createStudio} from './adapters/studio.mjs'
import {openClaudeCode} from './adapters/claude-code.mjs'
import {createClaudeTerminals} from './adapters/claude-terminal.mjs'
import {createSpeech} from './adapters/dictation.mjs'
import {redact} from './shared/safe.js'

const root=fileURLToPath(new URL('.',import.meta.url))
const terminalAssets={
 '/terminal/xterm.js':'node_modules/@xterm/xterm/lib/xterm.mjs',
 '/terminal/fit.js':'node_modules/@xterm/addon-fit/lib/addon-fit.mjs',
 '/terminal/xterm.css':'node_modules/@xterm/xterm/css/xterm.css',
 '/terminal/panel.js':'public/studio/claude-panel.js',
 '/terminal/panel.css':'public/studio/claude-panel.css'
}
const content={'.js':'text/javascript; charset=utf-8','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml'}
const assets=/^\/(?:studio\/(?:(?:inter|geist|race)\.woff2|(?:app|model-picker|full-talk|talk|composer|speech|stream-safe|visualizations|resize|board|markdown|ui|lab|style|mark|index|video|frames|audio|private-info|private-text|private-fields|preferences|stream-code|cast|stream|stream-ui|stream-demo|preview|crew|sidecar|timeline|presence|player|float|race|replay)\.(?:html|js|css|svg))|stream\/(?:agents\.(?:js|css)|model\.js|fonts\/(?:figtree|jetbrains-mono)-[4-9]00\.woff2)|shared\/(?:state|chat|stream-stats|safe|private)\.js)$/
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
export async function serveStudio({port=0,home,projectsDir,transport,launchClaude=process.platform==='darwin'?openClaudeCode:null}={}){
 // Explicit fixture paths must never trigger migration of the user's data.
 const installed=process.env.STREAMCODE_PORTABLE==='1'||existsSync(join(root,'StreamCode.exe'))
 home??=join(dataDir(),'Studio')
 const instance=studioInstance(root,home)
 projectsDir??=isolatedDir()?join(isolatedDir(),'Projects'):
  process.env.LARP_PROJECTS_DIR||join(installed?dataDir():root,'Projects')
 const terminals=launchClaude&&Object.values(terminalAssets).every(file=>existsSync(join(root,file)))&&createClaudeTerminals()
 const studio=createStudio({home,projectsDir,transport,launchClaude,startClaude:terminals?.start})
 const speech=createSpeech(join(home,'..','speech-models'))
 const nonce=key()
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
    if(req.headers.origin!=='http://'+host||req.headers['x-studio']!==nonce||req.headers['content-type']!=='application/json')return denied()
    let size=0,chunks=[]
    for await(const chunk of req){
     size+=chunk.length
     if(size>10*1024*1024)return send(413,{error:'Request is too large.'})
     chunks.push(chunk)
    }
    const body=JSON.parse(Buffer.concat(chunks).toString())
    const method=route.slice(5)
    if(method==='claude-terminal-stream'&&terminals){terminals.attach(body.id,res);return}
    if(method==='claude-terminal'&&terminals)return send(200,terminals.action(body))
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
   if(route==='/health')return send(200,{app:'stream-code',version:2,instance})
   if(terminals&&Object.hasOwn(terminalAssets,route)){
    return send(200,readFileSync(join(root,terminalAssets[route])),content[extname(route)])
   }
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
 return {ready,url:'http://127.0.0.1:'+app.address().port,close(){
  closing=true;clearTimeout(releaseTimer)
  terminals?.close?.()
  app.close();app.closeAllConnections()
  return Promise.all([studio.close(),speech.close()])
 }}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const s=await serveStudio({port:Number(process.env.STUDIO_PORT??(isolatedDir()?0:4174))})
 console.log('Stream Code · '+s.url)
 process.once('SIGINT',()=>s.close())
 process.once('SIGTERM',()=>s.close())
}
