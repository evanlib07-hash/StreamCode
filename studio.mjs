import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {readFileSync,existsSync,statSync} from 'node:fs'
import {resolve,join,extname} from 'node:path'
import {homedir} from 'node:os'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createStudio} from './adapters/studio.mjs'
import {transcribe} from './adapters/dictation.mjs'
import {displaySnippets} from './adapters/snippets.mjs'
import {redact} from './shared/safe.js'

const root=fileURLToPath(new URL('.',import.meta.url))
const content={'.js':'text/javascript; charset=utf-8','.css':'text/css','.html':'text/html; charset=utf-8','.woff2':'font/woff2','.svg':'image/svg+xml'}
const assets=/^\/(?:studio\/(?:(?:inter|race)\.woff2|(?:app|composer|resize|board|markdown|ui|lab|style|mark|index|video|frames|audio|larp|cast|stream|stream-ui|stream-demo|preview|stack|crew|sidecar|timeline|player|float|race|replay)\.(?:html|js|css|svg))|stream\/(?:agents\.(?:js|css)|model\.js|fonts\/(?:figtree|jetbrains-mono)-[4-9]00\.woff2)|shared\/(?:state|chat|stream-stats)\.js)$/
const key=()=>randomBytes(24).toString('hex')
// Only invoked by the user's Browse button. The command contains no user input.
async function chooseFolder(){
 const dialog=`
 Add-Type -AssemblyName System.Windows.Forms
 [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
 $picker = New-Object System.Windows.Forms.FolderBrowserDialog
 $picker.Description = 'Select a local project for Larp Code'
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
export async function serveStudio({port=0,home,projectsDir,transport}={}){
 const local=process.env.LOCALAPPDATA||join(homedir(),'.local','share')
 projectsDir??=existsSync(join(root,'Larp Code.exe'))?join(local,'Larp Code','Projects'):join(root,'Projects')
 const studio=createStudio({home:home||join(local,'Larp Code','Studio'),projectsDir,transport})
 const nonce=key()
 const app=createServer(async(req,res)=>{
  const host='127.0.0.1:'+app.address().port
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-src http://127.0.0.1:* http://localhost:*; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'")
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
    if(method==='dictate')return send(200,{text:await transcribe(body.data)})
    if(method==='browse'&&process.platform==='win32')return send(200,await chooseFolder())
    if(method==='display'){
     const result=await studio.action('state',body)
     const s=result.session
     // Only the explicitly selected chat, never operator controls or patches.
     return send(200,{version:result.version,session:s?{id:s.id,status:s.status,model:s.model,createdAt:s.createdAt,updatedAt:s.updatedAt,events:s.events.filter(e=>!['shot','reload'].includes(e.kind)),diff:'',
      ...(body.showCode===true?{snippets:displaySnippets(s.snippets)}:{}),
      messages:body.agentsOnly===true?[]:s.messages.filter(m=>m.role!=='notice').map(m=>({role:m.role,text:redact(m.text)}))}:undefined})
    }
    return send(200,await studio.action(method,body))
   }
   if(req.method!=='GET')return denied()
   if(route==='/health')return send(200,{app:'larp-code',version:2})
   if(req.method==='GET'&&route.startsWith('/preview-shots/')){
    const name=route.slice('/preview-shots/'.length)
    if(!/^\d+-[0-9a-f]{6}\.png$/.test(name))return send(404,{error:'Not found'})
    const file=join((home||join(local,'Larp Code','Studio')),'..','previews',name)
    if(!existsSync(file)||!statSync(file).isFile())return send(404,{error:'Not found'})
    return send(200,readFileSync(file),'image/png')
   }
   const path=route==='/preview'?'/studio/player.html':['/styles','/stream-lab'].includes(route)?'/studio/stream.html':['/','/display','/chat-styles'].includes(route)?'/studio/index.html':route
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
 return {ready,url:'http://127.0.0.1:'+app.address().port,close(){studio.close();app.close();app.closeAllConnections()}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const s=await serveStudio({port:+process.env.STUDIO_PORT||4174})
 console.log('Larp Code · '+s.url)
 process.once('SIGINT',()=>s.close())
 process.once('SIGTERM',()=>s.close())
}
