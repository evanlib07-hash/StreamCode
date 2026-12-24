import {execFile} from 'node:child_process'
import {accessSync,constants,mkdtempSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {delimiter,isAbsolute,join} from 'node:path'
import {promisify} from 'node:util'

const run=promisify(execFile)
const quote=value=>"'"+value.replaceAll("'","'\"'\"'")+"'"

// npm on Windows adds a claude.cmd wrapper. Run the program it points to, as
// batch files cannot be started without a shell.
const names=platform=>platform==='win32'?['claude.exe',join('node_modules','@anthropic-ai','claude-code','bin','claude.exe')]:['claude']
export function claudeBinary(env=process.env,userHome=homedir(),platform=process.platform){
 const folders=[join(userHome,'.local','bin'),...(env.PATH||env.Path||'').split(delimiter)]
 if(platform==='win32'&&env.APPDATA)folders.push(join(env.APPDATA,'npm'))
 const binary=folders.filter(isAbsolute).flatMap(folder=>names(platform).map(name=>join(folder,name))).find(file=>{
  try{
   accessSync(file,constants.X_OK)
   return statSync(file).isFile()
  }catch{return false}
 })
 if(!binary)throw Error('Install the Claude Code CLI from Anthropic, then try again.')
 return binary
}

// Pass both paths as data so no character in them can be read as a command.
const windowsLaunch=`$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = $env:STREAMCODE_CLAUDE
$start.WorkingDirectory = $env:STREAMCODE_PROJECT
$start.UseShellExecute = $true
[void][System.Diagnostics.Process]::Start($start)`

export async function openClaudeCode(project,{env=process.env,userHome=homedir(),platform=process.platform,open=script=>
 run('/usr/bin/open',['-b','com.apple.Terminal',script],{timeout:10000}),shell=run}={}){
 const binary=claudeBinary(env,userHome,platform)
 if(platform==='win32'){
  try{
   await shell('powershell.exe',['-NoProfile','-NonInteractive','-Command',windowsLaunch],{windowsHide:true,timeout:15000,
    env:{...env,STREAMCODE_CLAUDE:binary,STREAMCODE_PROJECT:project}})
   return
  }catch{throw Error('Could not open Claude Code in a new window.')}
 }
 const directory=mkdtempSync(join(tmpdir(),'stream-code-claude-'))
 const script=join(directory,'Claude Code.command')
 try{
  // Terminal provides the TTY and runs the published CLI with its own sign-in.
  writeFileSync(script,[
   '#!/bin/sh',
   '/bin/rm -f "$0"',
   '/bin/rmdir "${0%/*}"',
   'cd '+quote(project)+' || exit 1',
   'exec '+quote(binary),
   ''
  ].join('\n'),{mode:0o700})
  await open(script)
 }catch{
  rmSync(directory,{recursive:true,force:true})
  throw Error('Could not open Claude Code in Terminal.')
 }
}

// The installer prints no progress. Watch the file it writes and compare it with
// the size Anthropic publishes for that exact version.
const downloadName=/^claude-(\d+\.\d+\.\d+(?:-[a-z0-9.]+?)?)-((?:darwin|linux|win32)-(?:x64|arm64)(?:-musl)?)(?:\.exe)?(\.zst)?$/
export function watchClaudeDownload(onProgress,{folder=join(homedir(),'.claude','downloads'),every=500,fetchSize=publishedSize}={}){
 const since=Date.now()-2000,sizes=new Map()
 let done=false
 const report=()=>{
  if(done)return
  let files=[]
  try{files=readdirSync(folder)}catch{}
  for(const name of files){
   const match=name.match(downloadName),stat=match&&statSync(join(folder,name),{throwIfNoEntry:false})
   if(!stat?.size||stat.mtimeMs<since)continue
   // A full-size file beside a compressed download is being unpacked.
   if(!match[3]&&[...sizes.keys()].some(other=>other===name+'.zst')){done=true;return onProgress({phase:'installing'})}
   if(!sizes.has(name)){
    sizes.set(name,null)
    fetchSize(match[1],match[2],!!match[3]).then(size=>sizes.set(name,size)).catch(()=>{})
   }
   const total=sizes.get(name)
   if(total&&stat.size>=total){done=true;return onProgress({phase:'installing'})}
   return onProgress({phase:'downloading',received:stat.size,total})
  }
 }
 onProgress({phase:'starting'})
 const timer=setInterval(report,every)
 timer.unref()
 return ()=>clearInterval(timer)
}
async function publishedSize(version,platform,compressed){
 const response=await fetch('https://downloads.claude.ai/claude-code-releases/'+version+'/manifest'+(compressed?'.zst':'')+'.json',{signal:AbortSignal.timeout(10000)})
 const size=(await response.json()).platforms[platform].size
 return Number.isInteger(size)&&size>0?size:null
}

// Anthropic's own installer verifies its download and needs no administrator.
export async function installClaude({signal,onProgress,platform=process.platform,env=process.env,shell=run}={}){
 const [program,args]=platform==='win32'?
  [join(env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command','$ErrorActionPreference = "Stop"; irm https://claude.ai/install.ps1 | iex']]:
  ['/bin/bash',['-c','set -o pipefail; curl -fsSL https://claude.ai/install.sh | bash']]
 const stopWatching=onProgress?watchClaudeDownload(onProgress):null
 try{await shell(program,args,{cwd:homedir(),windowsHide:true,timeout:900000,maxBuffer:8<<20,signal})}
 catch{throw Error('Claude Code could not be installed. Check your internet connection and try again.')}
 finally{stopWatching?.()}
}

// Claude owns account credentials. Check the CLI's resolved billing method
// before a turn so a configured API key cannot silently bill the user.
export async function claudeAccount(binary){
 if(!binary)try{binary=claudeBinary()}catch{return 'missing'}
 let output
 // The CLI exits with an error when signed out but still prints its status.
 try{output=(await run(binary,['auth','status','--json'],{timeout:20000,windowsHide:true})).stdout}
 catch(error){output=error.stdout}
 let status
 try{status=JSON.parse(output)}catch{return 'unknown'}
 return status?.loggedIn&&status.authMethod==='claude.ai'?'ready':'signedOut'
}
export async function claudeSubscription(binary){
 if(await claudeAccount(binary)!=='ready')
  throw Error('Sign in to Claude Code with your Claude subscription, then try again.')
}
