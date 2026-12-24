// Runs on its own after Stream Code has verified an update. It closes the app,
// replaces it and opens it again. If anything fails, the old app reopens.
import {spawn,spawnSync} from 'node:child_process'
import {closeSync,existsSync,openSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'

const {platform,app,file,copy,staging,result,version,pid}=JSON.parse(readFileSync(process.argv[2],'utf8'))
const windows=platform==='win32'
const tool=windows?join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe'):null
const program=join(app,windows?'StreamCode.exe':'Contents/MacOS/StreamCode')

function appProcesses(){
 const {stdout}=spawnSync('/bin/ps',['-axo','pid=,command='],{encoding:'utf8',maxBuffer:32<<20})
 return stdout.split('\n').map(line=>line.match(/^\s*(\d+) (.*)$/)).filter(m=>m&&(m[2]===program||m[2].startsWith(program+' '))).map(m=>+m[1])
}
// Windows keeps a running program locked, exactly like the installer's own check.
function open(){
 if(!windows)return appProcesses().length>0
 try{closeSync(openSync(program,'r+'));return false}catch(error){return error.code!=='ENOENT'}
}
function close(force){
 if(windows)spawnSync(tool,[...(force?['/F']:[]),'/IM','StreamCode.exe'],{windowsHide:true,stdio:'ignore'})
 else for(const id of appProcesses())try{process.kill(id,force?'SIGKILL':'SIGTERM')}catch{}
}
async function until(done,ms){
 for(const end=Date.now()+ms;Date.now()<end;await sleep(150))if(done())return true
 return done()
}
const serverStopped=()=>{try{process.kill(pid,0);return false}catch{return true}}

let ok=false
try{
 close(false)
 if(!await until(()=>!open(),8000)){close(true);await until(()=>!open(),5000)}
 if(!await until(serverStopped,8000)){try{process.kill(pid,'SIGKILL')}catch{};await until(serverStopped,3000)}
 if(windows){
  // Virus scanners can briefly hold a file that was just released.
  for(let n=0;n<5&&!ok;n++){
   if(n)await sleep(1500)
   ok=spawnSync(file,['/S'],{windowsHide:true,stdio:'ignore',timeout:180000}).status===0
  }
 }else{
  const old=join(staging,'previous.app')
  renameSync(app,old)
  try{renameSync(copy,app);ok=true}catch{renameSync(old,app)}
 }
}catch{}
try{writeFileSync(result,JSON.stringify({version,ok}),{mode:0o600})}catch{}
if(ok)try{rmSync(file,{force:true})}catch{}
if(staging)try{rmSync(staging,{recursive:true,force:true})}catch{}
if(existsSync(app))await new Promise(done=>{
 const child=windows?spawn(program,[],{cwd:app,detached:true,stdio:'ignore'}):spawn('/usr/bin/open',[app],{detached:true,stdio:'ignore'})
 child.once('error',done);child.once('spawn',()=>{child.unref();done()})
})
