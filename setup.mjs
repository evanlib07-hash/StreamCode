// Keep setup independent of npm packages. The app itself offers to add Codex or
// connect Claude, so a missing coding agent never stops it from opening.
import {spawn,spawnSync} from 'node:child_process'
import {closeSync,mkdirSync,openSync,readFileSync,realpathSync,unlinkSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:net'
import {get} from 'node:http'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import {parseArgs} from 'node:util'
import {dataDir,dataPath,isolatedDir,migrationSource,studioInstance} from './adapters/data.mjs'
import {availableCodex,isFile} from './adapters/codex-install.mjs'
import {claudeBinary} from './adapters/claude-code.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const local=dataPath()
const instance=studioInstance(root,join(local,'Studio'))
const windows=process.platform==='win32'
const version=JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version
const url=port=>'http://127.0.0.1:'+port+'/'
const read=file=>{try{return JSON.parse(readFileSync(file,'utf8'))}catch{return null}}
const running=pid=>{try{if(!Number.isInteger(pid)||pid<1)return false;process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}

export function options(args,env=process.env){
 const {values:v}=parseArgs({args,options:{
  port:{type:'string'},'no-open':{type:'boolean'},'no-install':{type:'boolean'},browser:{type:'boolean'},
  check:{type:'boolean'},'dry-run':{type:'boolean'},help:{type:'boolean',short:'h'}
 }})
 const value=v.port??env.STUDIO_PORT??(isolatedDir(env)?null:'4174')
 if(value===null)return {...v,port:0}
 if(!/^\d+$/.test(value)||+value<1024||+value>65535)throw Error('Choose a port from 1024 to 65535.')
 return {...v,port:+value}
}

export function loginState(binary){
 const result=spawnSync(binary,['login','status'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:10000})
 // Never print CLI output. Some versions include hints about the credential.
 if(result.error)return 'unavailable'
 if(result.status!==0)return 'signed-out'
 return /logged in using chatgpt/i.test(result.stdout+' '+result.stderr)?'connected':'other'
}

function probe(port,path){
 return new Promise(done=>{
  const req=get(url(port)+path,{agent:false},res=>{
   let body=''
   res.setEncoding('utf8')
   res.on('data',chunk=>{
    body+=chunk
    if(body.length>65536)req.destroy()
   })
   res.on('end',()=>done(res.statusCode===200?body:''))
   res.on('error',()=>done(''))
  })
  const timer=setTimeout(()=>req.destroy(),1300)
  req.on('error',()=>done(''))
  req.on('close',()=>{clearTimeout(timer);done('')})
 })
}

export async function identify(port){
 const health=await probe(port,'health')
 try{
  const {app,instance:serverInstance}=JSON.parse(health)
  if(app==='stream-code')return 'studio'
  return app==='larp-code'?'legacy':null
 }catch{}
 const html=await probe(port,'')
 return html.includes('name="studio"')&&html.includes('/studio/app.js')?'legacy':null
}

export async function freePort(preferred){
 const listen=port=>new Promise((ok,no)=>{
  const server=createServer()
  server.once('error',no).listen(port,'127.0.0.1',()=>{
   const picked=server.address().port
   server.close(()=>ok(picked))
  })
 })
 try{return await listen(preferred)}catch(e){
  if(!['EADDRINUSE','EACCES'].includes(e.code))throw e
  return listen(0)
 }
}

export async function existing(port,record,fallback=4174){
 const saved=read(record)
 const known=Number.isInteger(saved?.port)&&saved.port>=1024&&saved.port<=65535?saved.port:null
 for(const candidate of new Set([known,port,fallback])){
  if(!candidate)continue
  const service=await identify(candidate)
  if(service==='studio')return candidate
  if(service==='different')throw Error('A different Stream Code checkout or older app is running. Finish active tasks, save drafts and stop that server before switching.')
  if(service==='legacy')throw Error('An older workspace is running. Finish active tasks, save drafts and close its server before switching to Stream Code.')
 }
 if(known&&running(saved.pid))throw Error('Another Stream Code process is starting or unresponsive. Check it before launching a second copy.')
 return null
}

// Closing the window leaves the local server running. After an update, replace
// this folder's idle server so the new version does not talk to the old one.
export async function retire(record,build=version,own=instance){
 const saved=read(record)
 if(!Number.isInteger(saved?.port)||!running(saved.pid))return false
 let health
 try{health=JSON.parse(await probe(saved.port,'health'))}catch{return false}
 if(health.app!=='stream-code'||health.instance!==own||health.build===build)return false
 const base=url(saved.port),nonce=(await probe(saved.port,'')).match(/name="studio" content="([^"]+)"/)?.[1]
 if(!nonce)return false
 try{
  const res=await fetch(base+'api/state',{method:'POST',body:'{}',signal:AbortSignal.timeout(3000),
   headers:{origin:base.slice(0,-1),'content-type':'application/json','x-studio':nonce}})
  const {chats}=await res.json()
  if(!res.ok||chats.some(chat=>['running','stopping'].includes(chat.status)))return false
  process.kill(saved.pid)
 }catch{return false}
 for(let n=0;n<50&&running(saved.pid);n++)await sleep(100)
 return true
}

export async function start(port,bin,record,entry=join(root,'studio.mjs')){
 const child=spawn(process.execPath,[entry],{
  cwd:root,detached:true,windowsHide:true,stdio:'ignore',env:{...process.env,...(bin&&{CODEX_BIN:bin}),STUDIO_PORT:String(port)}
 })
 let failure
 child.once('error',e=>{failure=e})
 child.unref()
 if(child.pid)writeFileSync(record,JSON.stringify({pid:child.pid,port}),{mode:0o600})
 for(let n=0;n<100;n++){
  if(failure||child.exitCode!==null||child.signalCode)break
  if(await identify(port)==='studio')return
  await sleep(120)
 }
 throw Error('Studio did not start. Run node studio.mjs from this folder to see the startup error.')
}

async function openApp(address,browser){
 const candidates=[]
 if(windows){
  if(!browser){
   for(const parts of [['Microsoft','Edge','Application','msedge.exe'],['Google','Chrome','Application','chrome.exe']]){
    for(const dir of [process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA]){
     if(dir&&isFile(join(dir,...parts)))candidates.push([join(dir,...parts),'--app='+address])
    }
   }
  }
  candidates.push([join(process.env.SystemRoot||'C:\\Windows','System32','rundll32.exe'),'url.dll,FileProtocolHandler',address])
 }else candidates.push([process.platform==='darwin'?'open':'xdg-open',address])
 for(const [cmd,...args] of candidates){
  const opened=await new Promise(done=>{
   const child=spawn(cmd,args,{detached:true,stdio:'ignore'})
   child.once('error',()=>done(false))
   child.once('spawn',()=>{child.unref();done(true)})
  })
  if(opened)return
 }
 console.log('Open '+address+' in a browser.')
}

async function launch(opts){
 if(opts.help)return console.log('node setup.mjs [--browser] [--port 4174] [--no-open] [--no-install] [--check | --dry-run]')
 if(+process.versions.node.split('.')[0]<22)throw Error('Use Node.js 22 or newer. On Windows, run Start Stream Code.cmd.')
 for(const file of ['studio.mjs','public/studio/index.html','public/studio/app.js','public/studio/style.css','adapters/studio.mjs']){
  if(!isFile(join(root,file)))throw Error('Missing '+file+'. Clone or extract the whole Stream Code folder and try again.')
 }
 const record=join(local,'launcher.json')
 const inspect=opts.check||opts['dry-run']
 const lock=join(local,'launch.lock')
 let held=false
 if(!inspect){
  // Detect a previous install on a custom port before taking a snapshot.
  const previous=migrationSource()
  if(previous)await existing(opts.port,join(previous,'launcher.json'))
  dataDir()
  mkdirSync(local,{recursive:true})
  for(let i=0;i<150;i++){
   try{
    const fd=openSync(lock,'wx',0o600)
    held=true
    try{writeFileSync(fd,JSON.stringify({pid:process.pid}))}finally{closeSync(fd)}
    break
   }catch(e){
    if(e.code!=='EEXIST')throw e
    const pid=read(lock)?.pid
    if(pid&&!running(pid)){
     try{unlinkSync(lock)}catch{}
    }else await sleep(200)
   }
  }
  if(!held)throw Error('Setup is already running. Wait for it to finish and try again.')
 }
 let address
 try{
  if(!inspect)await retire(record)
  const openPort=isolatedDir()?await existing(null,record,null):await existing(opts.port,record)
  const port=openPort||await freePort(opts.port)
  address=url(port)
  console.log('Node '+process.versions.node)
  const bin=availableCodex()
  if(inspect){
   const state=bin?loginState(bin):'missing'
   console.log('Codex '+({connected:'connected to ChatGPT',other:'uses another login method. Sign in through ChatGPT to use it here.',missing:'is not installed. The app can add it.',unavailable:'could not run', 'signed-out':'needs sign-in. Use the account button in the app.'})[state])
   let claude=false
   try{claude=!!claudeBinary()}catch{}
   console.log('Claude Code '+(claude?'is installed':'is not installed'))
   console.log((openPort?'Existing app at ':'Available address ')+address)
   if(opts.check&&!openPort&&!claude&&['missing','unavailable'].includes(state))process.exitCode=1
   return
  }
  console.log('Codex '+(bin?'found':'is not installed. Choose ChatGPT or Claude in the app.'))
  if(!openPort)await start(port,bin,record)
  console.log((openPort?'Reusing Stream Code at ':'Stream Code ready at ')+address)
 }finally{if(held)unlinkSync(lock)}
 if(!opts['no-open'])await openApp(address,opts.browser)
}
if(process.argv[1]&&isFile(process.argv[1])&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url)){
 try{await launch(options(process.argv.slice(2)))}catch(e){console.error(e.message);process.exitCode=1}
}
