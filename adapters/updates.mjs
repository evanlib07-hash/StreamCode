import {execFile,spawn} from 'node:child_process'
import {createHash,verify} from 'node:crypto'
import {createWriteStream,copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {Readable,Transform} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {fileURLToPath} from 'node:url'
import {promisify} from 'node:util'

const run=promisify(execFile)
const releaseSite=new URL('https://stream-code-one.vercel.app/')
const releaseFeed=new URL('landing/releases.json',releaseSite)
// The private half stays with the maintainer. packaging/sign-release.mjs uses it.
export const releaseKey='MCowBQYDK2VwAyEASXYML9HwXHy/d43oCSTm7+FU55vcDQCdZdCZN9FONnM='
export const installers={
 darwin:{key:'macos',path:'install/Stream%20Code%20for%20macOS.dmg'},
 win32:{key:'windows',path:'install/Stream%20Code%20Setup.exe'}
}

function versionParts(value){
 if(typeof value!=='string'||!/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(value))
  throw Error('The release version could not be verified.')
 return value.split('.').map(Number)
}
export function newer(candidate,current){
 const now=versionParts(current)
 return versionParts(candidate).map((part,index)=>part-now[index]).find(Boolean)>0
}

async function releaseList(fetchRelease){
 const response=await fetchRelease(releaseFeed,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)})
 if(!response.ok)throw Error('The release server could not be reached.')
 return response.json()
}

// The website only delivers updates. This signature proves who released them.
export function signedRelease(releases,key,publicKey=releaseKey){
 const {signed,signature}=releases??{}
 if(typeof signed!=='string'||typeof signature!=='string'||
  !verify(null,Buffer.from(signed),{key:Buffer.from(publicKey,'base64'),format:'der',type:'spki'},Buffer.from(signature,'base64')))
  throw Error('The update could not be verified.')
 const release=JSON.parse(signed)[key]
 versionParts(release?.version)
 if(!/^[a-f0-9]{64}$/.test(release.sha256)||!Number.isInteger(release.size)||release.size<1||release.size>1e9)
  throw Error('The update could not be verified.')
 return release
}

export async function checkForUpdate({installedVersion,platform=process.platform,arch=process.arch,fetchRelease=fetch}){
 const installer=Object.hasOwn(installers,platform)?installers[platform]:null
 const supported=platform==='darwin'?['arm64','x64'].includes(arch):platform==='win32'&&arch==='x64'
 if(!supported)return {status:'unsupported',installedVersion}
 const latestVersion=(await releaseList(fetchRelease))?.[installer.key]
 if(!newer(latestVersion,installedVersion))return {status:'current',installedVersion}
 return {status:'available',installedVersion,latestVersion,url:new URL(installer.path,releaseSite).href}
}

const sha256=file=>createHash('sha256').update(readFileSync(file)).digest('hex')

// Downloads and checks the installer here. A small helper then finishes the job
// outside the app, because neither system can replace files that are in use.
export function createUpdater({installedVersion,root,folder,busy,quit,platform=process.platform,fetchRelease=fetch,publicKey=releaseKey,launch=launchHelper}){
 let state={phase:'idle'},staging
 const result=join(folder,'result.json')
 try{
  const last=JSON.parse(readFileSync(result,'utf8'))
  rmSync(result,{force:true})
  if(!last.ok&&newer(last.version,installedVersion))state={phase:'failed',version:last.version,error:'The update could not be installed. Download it from the website instead.'}
 }catch{}

 async function download(release,url){
  const file=join(folder,platform==='win32'?'Stream Code Setup.exe':'Stream Code.dmg')
  if(statSync(file,{throwIfNoEntry:false})?.size===release.size&&sha256(file)===release.sha256)return file
  const response=await fetchRelease(url,{redirect:'error',signal:AbortSignal.timeout(1800000)})
  if(!response.ok||!response.body)throw Error('The update could not be downloaded. Try again.')
  const hash=createHash('sha256')
  let size=0
  const meter=new Transform({transform(chunk,_,done){
   size+=chunk.length;hash.update(chunk)
   state.progress=Math.min(99,Math.floor(size/release.size*100))
   done(size>release.size?Error('Unexpected size'):null,chunk)
  }})
  try{await pipeline(Readable.fromWeb(response.body),meter,createWriteStream(file,{mode:0o700}))}
  catch{rmSync(file,{force:true});throw Error('The update could not be downloaded. Check your internet connection and try again.')}
  if(size!==release.size||hash.digest('hex')!==release.sha256){
   rmSync(file,{force:true});throw Error('The update could not be verified. Try again later.')
  }
  return file
 }
 // Copy the new Mac app beside the old one first, so the swap is only a rename.
 async function unpack(file,app,version){
  try{staging=mkdtempSync(join(dirname(app),'.streamcode-update-'))}
  catch{throw Error('Stream Code cannot change this folder. Move it to Applications, then try again.')}
  const mount=join(staging,'image'),copy=join(staging,'Stream Code.app')
  mkdirSync(mount)
  await run('/usr/bin/hdiutil',['attach',file,'-nobrowse','-readonly','-noautoopen','-mountpoint',mount])
  try{await run('/usr/bin/ditto',[join(mount,'Stream Code.app'),copy])}
  finally{await run('/usr/bin/hdiutil',['detach',mount,'-force'])}
  await run('/usr/bin/codesign',['--verify','--strict',copy])
  const {stdout}=await run('/usr/libexec/PlistBuddy',['-c','Print :CFBundleShortVersionString',join(copy,'Contents','Info.plist')])
  if(stdout.trim()!==version)throw Error('The update could not be verified. Try again later.')
  return copy
 }
 const idle=()=>{if(busy())throw Error('Finish or stop the running task, then update.')}
 async function update(){
  const {key,path}=installers[platform]
  const release=signedRelease(await releaseList(fetchRelease),key,publicKey)
  if(!newer(release.version,installedVersion))throw Error('Stream Code is already up to date.')
  state.version=release.version
  const app=platform==='win32'?root:resolve(root,'..','..','..')
  if(platform==='darwin'&&(!app.endsWith('.app')||/^\/Volumes\/|\/AppTranslocation\//.test(app)))
   throw Error('Move Stream Code to your Applications folder, then try again.')
  mkdirSync(folder,{recursive:true})
  const url=new URL(path,releaseSite);url.searchParams.set('v',release.version)
  const file=await download(release,url)
  state={phase:'preparing',version:release.version}
  const copy=platform==='darwin'?await unpack(file,app,release.version):null
  idle()
  const helper=join(folder,'apply-update.mjs')
  copyFileSync(fileURLToPath(new URL('./apply-update.mjs',import.meta.url)),helper)
  const job=join(folder,'job.json')
  writeFileSync(job,JSON.stringify({platform,app,file,copy,staging,result,version:release.version,pid:process.pid}),{mode:0o600})
  await launch(helper,job)
  state={phase:'restarting',version:release.version}
  setTimeout(quit,800)
 }
 return {
  status:()=>state,
  start(){
   if(['downloading','preparing','restarting'].includes(state.phase))return state
   idle()
   state={phase:'downloading',progress:0}
   void update().catch(error=>{
    if(staging)rmSync(staging,{recursive:true,force:true})
    staging=null
    state={phase:'failed',version:state.version,error:error.code||error.cmd?'The update could not be installed. Try again.':error.message}
   })
   return state
  }
 }
}

function launchHelper(helper,job){
 return new Promise((ok,no)=>{
  const child=spawn(process.execPath,[helper,job],{cwd:dirname(helper),detached:true,windowsHide:true,stdio:'ignore'})
  child.once('error',no)
  child.once('spawn',()=>{child.unref();ok()})
 })
}
