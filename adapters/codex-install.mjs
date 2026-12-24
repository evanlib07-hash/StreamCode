// Finds the Codex CLI and installs a private copy when the user asks for it.
import {execFile} from 'node:child_process'
import {mkdirSync,statSync} from 'node:fs'
import {homedir} from 'node:os'
import {delimiter,dirname,isAbsolute,join,resolve} from 'node:path'
import {promisify} from 'node:util'
import {dataPath} from './data.mjs'

const windows=process.platform==='win32'
const toolsDir=()=>join(dataPath(),'tools')
const pathDirs=()=>(process.env.PATH||'').split(delimiter).map(p=>p.replace(/^"|"$/g,'')).filter(isAbsolute)
// PATH can include stale, unmounted, or inaccessible directories.
export const isFile=file=>{try{return !!file&&statSync(file).isFile()}catch{return false}}

export function nativeCodexPaths(prefix,platform=process.platform,arch=process.arch){
 const cpu={x64:'x86_64',arm64:'aarch64'}[arch]
 const target={win32:'pc-windows-msvc',darwin:'apple-darwin',linux:'unknown-linux-musl'}[platform]
 if(!cpu||!target)return []
 const name=platform==='win32'?'codex.exe':'codex'
 // Modern npm installs place the native executable in an optional platform
 // package. Older versions vendored it directly under the main package.
 const base=join(prefix,'node_modules','@openai')
 const pkg='codex-'+platform+'-'+arch
 return [join(base,pkg),join(base,'codex','node_modules','@openai',pkg),join(base,'codex')]
  .flatMap(dir=>['bin','codex'].map(bin=>join(dir,'vendor',cpu+'-'+target,bin,name)))
}

export function availableCodex(){
 if(process.env.CODEX_BIN){
  const explicit=resolve(process.env.CODEX_BIN)
  if(!isFile(explicit))throw Error('CODEX_BIN must point to a Codex executable.')
  return explicit
 }
 const tools=toolsDir(),dirs=[...pathDirs(),join(homedir(),'.local','bin')]
 if(windows&&process.env.LOCALAPPDATA)dirs.push(join(process.env.LOCALAPPDATA,'Programs','OpenAI','Codex','bin'))
 const candidates=dirs.map(dir=>join(dir,windows?'codex.exe':'codex'))
 // Prefer npm's own Unix shim over assuming a particular layout inside its
 // optional native package. Windows needs a real .exe for shell-free spawn.
 if(!windows)candidates.push(join(tools,'node_modules','.bin','codex'))
 const prefixes=[tools]
 if(windows){
  prefixes.push(...dirs)
  if(process.env.APPDATA)prefixes.push(join(process.env.APPDATA,'npm'))
 }
 for(const dir of prefixes)candidates.push(...nativeCodexPaths(dir))
 return candidates.find(isFile)
}

export function findNpm(node,dirs,win=windows){
 const bin=dirname(node)
 const cli=[join(bin,'node_modules','npm','bin','npm-cli.js'),join(bin,'..','lib','node_modules','npm','bin','npm-cli.js')]
 if(win)cli.push(...dirs.map(p=>join(p,'node_modules','npm','bin','npm-cli.js')))
 const script=cli.find(isFile)
 if(script)return [node,script]
 const npm=!win&&dirs.map(p=>join(p,'npm')).find(isFile)
 return npm?[npm]:null
}

export async function installCodex({signal}={}){
 const npm=findNpm(process.execPath,pathDirs())
 if(!npm)throw Error('Install Node.js from nodejs.org, then try again.')
 const tools=toolsDir()
 mkdirSync(tools,{recursive:true})
 const [cmd,...prefix]=npm
 try{
  await promisify(execFile)(cmd,[...prefix,'install','--prefix',tools,'--no-audit','--no-fund','--no-save','--no-package-lock','--ignore-scripts','--include=optional','@openai/codex@latest'],
   {cwd:tools,windowsHide:true,timeout:900000,maxBuffer:8<<20,signal})
 }catch{throw Error('Codex could not be downloaded. Check your internet connection and try again.')}
 if(!availableCodex())throw Error('Codex does not support this computer yet. You can still use Claude.')
}
