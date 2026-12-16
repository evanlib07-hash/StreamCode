const releaseSite=new URL('https://stream-code-one.vercel.app/')
const releaseFeed=new URL('landing/releases.json',releaseSite)
const installers={
 darwin:{key:'macos',path:'install/Stream%20Code%20for%20macOS.dmg'},
 win32:{key:'windows',path:'install/Stream%20Code%20Setup.exe'}
}

function versionParts(value){
 if(typeof value!=='string'||!/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(value))
  throw Error('The release version could not be verified.')
 return value.split('.').map(Number)
}

export async function checkForUpdate({installedVersion,platform=process.platform,arch=process.arch,fetchRelease=fetch}){
 const installer=Object.hasOwn(installers,platform)?installers[platform]:null
 const supported=platform==='darwin'?['arm64','x64'].includes(arch):platform==='win32'&&arch==='x64'
 if(!supported)return {status:'unsupported',installedVersion}

 const response=await fetchRelease(releaseFeed,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)})
 if(!response.ok)throw Error('The release server could not be reached.')
 const releases=await response.json()
 const latestVersion=releases?.[installer.key]
 const current=versionParts(installedVersion)
 const latest=versionParts(latestVersion)
 const difference=latest.map((part,index)=>part-current[index]).find(Boolean)

 if(!(difference>0))return {status:'current',installedVersion}
 return {status:'available',installedVersion,latestVersion,url:new URL(installer.path,releaseSite).href}
}
