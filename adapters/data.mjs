import {createHash} from 'node:crypto'
import {cpSync,lstatSync,mkdtempSync,readFileSync,realpathSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {dirname,isAbsolute,join,relative,resolve,sep} from 'node:path'

export function isolatedDir(env=process.env){
 const test=env.STREAMCODE_TEST_DIR||env.LARP_TEST_DIR
 return test?resolve(test):null
}

const stat=path=>lstatSync(path,{throwIfNoEntry:false})
export function dataPath(env=process.env){
 return isolatedDir(env)||join(env.LOCALAPPDATA||join(homedir(),'.local','share'),'Stream Code')
}

export function studioInstance(root,home){
 return createHash('sha256').update(JSON.stringify([realpathSync(root),resolve(home)])).digest('hex')
}

export function migrationSource(env=process.env){
 if(isolatedDir(env)||stat(dataPath(env)))return null
 const old=join(dirname(dataPath(env)),'Larp Code')
 return stat(old)?.isDirectory()?old:null
}

// The installed app records absolute project paths. Point only its own copied
// games at the new folder. User-selected locations and chat text stay intact.
function rebaseProjects(stage,old,local){
 const studio=join(stage,'Studio'),db=join(studio,'chats.json')
 if(!stat(studio)?.isDirectory()||!stat(db)?.isFile())return
 const history=JSON.parse(readFileSync(db,'utf8'))
 let changed=false
 for(const project of history.projects||[]){
  if(!project.path||!isAbsolute(project.path))continue
  const child=relative(join(old,'Projects'),project.path)
  if(isAbsolute(child)||child==='..'||child.startsWith('..'+sep))continue
  project.path=join(local,'Projects',child)
  changed=true
 }
 if(changed)writeFileSync(db,JSON.stringify(history),{mode:0o600})
}

// Publish only a complete copy. Failed migrations are safe to retry, and a
// second launcher arriving during the copy must never merge two histories.
export function dataDir(env=process.env){
 const local=dataPath(env),old=migrationSource(env)
 if(!old)return local
 const stage=mkdtempSync(join(dirname(local),'.stream-code-'))
 let published=false
 try{
  cpSync(old,stage,{recursive:true,verbatimSymlinks:true,filter:path=>{
   const name=relative(old,path)
   return name!=='launch.lock'&&name!=='launcher.json'&&!/^previews[\\/]\.(?:capture|profile)-/.test(name)
  }})
  rebaseProjects(stage,old,local)
  if(!stat(local)){
   renameSync(stage,local)
   published=true
  }
 }catch(error){
  if(!stat(local))throw Error('Could not copy your previous workspace. Close the older app and check available disk space before retrying. '+error.message,{cause:error})
 }finally{
  if(!published)rmSync(stage,{recursive:true,force:true,maxRetries:3})
 }
 return local
}
