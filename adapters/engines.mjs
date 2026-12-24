import {readdirSync,readFileSync,statSync} from 'node:fs'
import {isAbsolute,join,relative,resolve,sep} from 'node:path'

// Engine projects export a web build that Stream Code serves in Main. The
// bridges in engines/<name>/ name objects through window.streamcode.
export const engines={
 unity:{name:'Unity',build:'Builds/StreamCode/web',bridge:'engines/unity',
  command:'Unity -batchmode -quit -nographics -projectPath <project> -executeMethod StreamCode.Editor.StreamCodeBuild.BuildWebGL -logFile -'},
 godot:{name:'Godot',build:'build/web',bridge:'engines/godot',isolate:true,
  command:'godot --headless --path <project> --export-release "Web" build/web/index.html'},
 unreal:{name:'Unreal',player:'http://127.0.0.1:80/',bridge:'engines/unreal',
  command:'Package or launch the game with -PixelStreamingURL=ws://127.0.0.1:8888 -RenderOffScreen, and start the Pixel Streaming signalling server'},
 web:{name:'Web',build:'',command:''}
}

const is=(path,kind)=>statSync(path,{throwIfNoEntry:false})?.[kind]()
function list(dir){try{return readdirSync(dir)}catch{return []}}

export function detectEngine(dir){
 if(is(join(dir,'ProjectSettings','ProjectVersion.txt'),'isFile')&&is(join(dir,'Assets'),'isDirectory'))return 'unity'
 if(is(join(dir,'project.godot'),'isFile'))return 'godot'
 if(list(dir).some(name=>/\.uproject$/i.test(name)))return 'unreal'
 return 'web'
}

// Only loopback HTTP players. Anything else falls back to the default.
function loopback(value){
 try{
  const url=new URL(value)
  if(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)&&!url.username&&!url.password){url.hostname='127.0.0.1';return url.href}
 }catch{}
}
function inside(root,path){
 if(typeof path!=='string'||!path||isAbsolute(path))return
 const full=resolve(root,path),rel=relative(root,full)
 if(rel&&!rel.startsWith('..')&&!isAbsolute(rel)&&!rel.split(sep).some(part=>/^\.(?:git|streamcode|larp|env)/i.test(part)))return full
}
export function engineConfig(dir){
 try{
  const value=JSON.parse(readFileSync(join(dir,'.streamcode','engine.json'),'utf8'))
  return value&&typeof value==='object'&&!Array.isArray(value)?value:{}
 }catch{return {}}
}

// Resolve what preview_start serves: a web-build folder, a project folder
// holding a player page, or (Unreal) a local Pixel Streaming player URL.
export function resolveEngine(dir){
 const config=engineConfig(dir)
 const engine=Object.hasOwn(engines,config.engine)?config.engine:detectEngine(dir)
 const spec=engines[engine],out={engine,name:spec.name,command:spec.command,bridge:spec.bridge}
 out.isolate=typeof config.isolate==='boolean'?config.isolate:!!spec.isolate
 if(engine==='web')return {...out,serve:dir}
 if(engine==='unreal'){
  const signalling=String(config.signalling||'')
  if(/^wss?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/?$/.test(signalling))out.signalling=signalling
  const folder=!/^\w+:/.test(config.player)&&inside(dir,config.player)
  return folder?{...out,serve:folder}:{...out,player:loopback(config.player)||loopback(spec.player)}
 }
 return {...out,serve:inside(dir,config.build)||join(dir,spec.build)}
}

export function engineHint({name,command,bridge}){
 if(!command)return
 return name+' project. Build with: '+command+'. Name objects with the bridge in '+bridge+'/ and ship after each export.'
}
