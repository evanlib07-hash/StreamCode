import {spawn} from 'node:child_process'
import {existsSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {delimiter,isAbsolute,join,resolve} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {redact} from '../shared/safe.js'

function executable(){
  if(process.env.CODEX_BIN)return resolve(process.env.CODEX_BIN)
  if(process.platform!=='win32')return 'codex'
  // On Windows an unqualified executable name can pick up a binary from the project.
  const dirs=(process.env.PATH||'').split(delimiter)
  if(process.env.LOCALAPPDATA)dirs.push(join(process.env.LOCALAPPDATA,'Programs','OpenAI','Codex','bin'))
  return dirs.filter(isAbsolute).map(dir=>join(dir,'codex.exe')).find(path=>existsSync(path))
    ?? resolve(process.execPath,'..','codex.exe')
}

// Stream Code shows Codex's own subagents in Main. When the app is launched from
// an Orca terminal, Codex would otherwise inherit Orca's session variables and
// skills and fan work out to Orca workers that Stream Code cannot see.
const ORCA_SKILL=/^(orca|orchestration$)/
export function codexIsolation(env=process.env,home=homedir()){
  const roots=[join(home,'.agents','skills'),join(env.CODEX_HOME||join(home,'.codex'),'skills')]
  const skills=[]
  for(const root of roots){
    let names=[]
    try{names=readdirSync(root)}catch{continue}
    for(const name of names){
      const file=join(root,name,'SKILL.md')
      if(ORCA_SKILL.test(name)&&existsSync(file))skills.push(file)
    }
  }
  const args=skills.length?['-c','skills.config=['+skills.map(p=>'{path='+JSON.stringify(p)+',enabled=false}').join(',')+']']:[]
  const preview=fileURLToPath(new URL('./preview-mcp.mjs',import.meta.url))
  args.push('-c','mcp_servers.larp_preview.command='+JSON.stringify(process.execPath),'-c','mcp_servers.larp_preview.args='+JSON.stringify([preview]),'-c','mcp_servers.larp_preview.default_tools_approval_mode="approve"')
  // The MCP child has a filtered environment. Give it the same isolated media root.
  const testDir=env.STREAMCODE_TEST_DIR?'STREAMCODE_TEST_DIR':'LARP_TEST_DIR'
  if(env[testDir])args.push('-c','mcp_servers.larp_preview.env.'+testDir+'='+JSON.stringify(resolve(env[testDir])))
  return {args,env:Object.fromEntries(Object.entries(env).filter(([key])=>!/^ORCA_/i.test(key)))}
}

// One private stdio connection. Codex owns sign-in and all credential handling.
export function codexRPC({cwd, onNotification, onRequest, onDisconnect, spawnImpl=spawn, isolation=codexIsolation}={}){
  const pending=new Map()
  let child, reader, starting, closed=false, seq=0

  function finish(error){
    if(closed)return
    closed=true
    reader?.close()
    for(const request of pending.values()){
      clearTimeout(request.timer)
      request.reject(error??new Error('Codex connection closed.'))
    }
    pending.clear()
    if(child?.pid && child.exitCode===null && !child.signalCode){
      child.stdin.end()
      const stop=setTimeout(()=>child.kill(),1000)
      stop.unref()
      child.once('exit',()=>clearTimeout(stop))
    }
    if(error)onDisconnect?.(error)
  }
  function failed(){
    finish(new Error('Lost connection to local Codex. Reconnect to continue.'))
  }
  function write(message){
    if(closed || !child?.stdin.writable)return false
    try{
      child.stdin.write(JSON.stringify(message)+'\n')
      return true
    }catch{
      failed()
      return false
    }
  }
  function reply(id,result){return write({id,result})}
  function reject(id,message){
    return write({id,error:{code:-32601,message:message||'Unsupported request'}})
  }
  function receive(line){
    if(closed || !line.trim())return
    let msg
    try{msg=JSON.parse(line)}catch{return failed()}
    if(!msg || typeof msg!=='object')return failed()
    const {method,id,params}=msg
    if(typeof method==='string'){
      if(id!=null && !onRequest)return reject(id)
      try{
        const result=id!=null ? onRequest(id,method,params) : onNotification?.(method,params)
        Promise.resolve(result).catch(()=>id!=null ? reject(id,'Request failed') : failed())
      }catch{
        if(id!=null)reject(id,'Request failed')
        else failed()
      }
      return
    }
    const request=pending.get(id)
    if(!request)return // e.g. a late reply to a timed-out call
    pending.delete(id)
    clearTimeout(request.timer)
    if(msg.error){
      const err=new Error(redact(msg.error.message||'Codex request failed.').slice(0,500))
      err.code=msg.error.code
      request.reject(err)
    }else request.resolve(msg.result)
  }
  function call(method,params={},timeoutMs=30000){
    return new Promise((resolve,reject)=>{
      const id=++seq
      const timer=setTimeout(()=>{
        pending.delete(id)
        reject(new Error('Codex '+method+' timed out.'))
      },Math.max(1,Math.min(120000,Number(timeoutMs)||30000)))
      pending.set(id,{resolve,reject,timer})
      if(!write({id,method,params})){
        pending.delete(id)
        clearTimeout(timer)
        reject(new Error('Codex is not connected.'))
      }
    })
  }
  async function connect(){
    try{
      const isolated=isolation()
      child=spawnImpl(executable(),[...isolated.args,'app-server','--stdio'],{
        cwd, env:isolated.env, windowsHide:true, shell:false, stdio:['pipe','pipe','ignore']
      })
      child.once('error',()=>finish(new Error('Could not start Codex. Install the Codex CLI or set CODEX_BIN to the executable.')))
      child.once('exit',failed)
      child.stdin.on('error',failed)
      child.stdout.on('error',failed)
      reader=createInterface({input:child.stdout,crlfDelay:Infinity})
      reader.on('error',failed)
      reader.on('line',receive)
      reader.once('close',failed)
      const result=await call('initialize',{
        clientInfo:{name:'swarmcast',title:'Swarmcast',version:'1.0.0'},
        capabilities:{experimentalApi:false,requestAttestation:false}
      },15000)
      if(!write({method:'initialized'}))throw new Error('Codex disconnected during startup.')
      return result
    }catch(err){
      finish(err)
      throw err
    }
  }
  function start(){
    if(closed)return Promise.reject(new Error('Codex connection closed.'))
    return starting??=connect()
  }
  // A parent subscription can deliver only the worker's lifecycle. Rejoin
  // the worker without changing its sandbox, settings or starting a turn.
  // Cover the interval before the subscription with just its latest turn.
  async function followWorker(threadId){
    const {thread}=await call('thread/resume',{threadId,excludeTurns:true})
    if(thread?.id!==threadId)throw Error('Unexpected worker thread.')
    const page=await call('thread/turns/list',{threadId,limit:1,sortDirection:'desc',itemsView:'full'})
    return page.data[0]
  }
  return {start,call,reply,reject,followWorker,close:()=>finish()}
}
