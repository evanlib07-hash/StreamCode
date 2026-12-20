import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'

const root=join(dirname(fileURLToPath(import.meta.url)),'..')
const addon=join(root,'addons/streamcode')
const read=path=>readFileSync(join(root,path),'utf8')
const glue=read('addons/streamcode/glue.js')
const shell=read('addons/streamcode/shell.html')
const gd=['addons/streamcode/streamcode.gd','addons/streamcode/target.gd','addons/streamcode/plugin.gd','example/player.gd']

// Godot's ConfigFile format: [section] then key=value lines, ; comments.
function config(text){
 const out={}
 let section=out
 for(const line of text.split('\n')){
  if(!line.trim()||line.startsWith(';'))continue
  const head=/^\[(.+)\]$/.exec(line)
  if(head)section=out[head[1]]={}
  else{
   const [, key,value]=/^([^=]+)=(.*)$/.exec(line)
   section[key]=value
  }
 }
 return out
}
// res:// paths in the example resolve to the example or the shared addon.
function resource(path){
 const rel=path.replace('res://','')
 return rel.startsWith('addons/')?join(root,rel):join(root,'example',rel)
}

test('Web preset exports to build/web without threads and through the Stream Code shell',()=>{
 const text=read('addons/streamcode/export_presets.cfg')
 assert.equal(read('example/export_presets.cfg'),text)
 const preset=config(text)
 assert.equal(preset['preset.0'].name,'"Web"')
 assert.equal(preset['preset.0'].platform,'"Web"')
 assert.equal(preset['preset.0'].export_path,'"build/web/index.html"')
 assert.match(preset['preset.0'].exclude_filter,/build\/\*/)
 const options=preset['preset.0.options']
 assert.equal(options['variant/thread_support'],'false')
 assert.equal(options['html/canvas_resize_policy'],'2')
 assert.ok(existsSync(resource(JSON.parse(options['html/custom_html_shell']))))
})

test('shell fills the frame, loads Godot and inlines the same glue as the autoload',()=>{
 for(const key of ['$GODOT_URL','$GODOT_CONFIG','$GODOT_THREADS_ENABLED','$GODOT_HEAD_INCLUDE','$GODOT_PROJECT_NAME'])assert.ok(shell.includes(key),key)
 assert.match(shell,/<canvas id="canvas"/)
 assert.match(shell,/#canvas\{display:block;width:100%;height:100%/)
 assert.match(shell,/html,body\{margin:0;width:100%;height:100%;overflow:hidden/)
 assert.match(shell,/onPrintError\(\.\.\.args\)\{console\.error\(\.\.\.args\);sc\.printError\(\.\.\.args\)\}/)
 assert.ok(shell.indexOf(glue)>0&&shell.indexOf(glue)<shell.indexOf('$GODOT_URL'),'glue runs before the engine creates its context')
 // GDScript processes backslash escapes in strings and Godot substitutes $ placeholders in the shell.
 assert.ok(!/\\|"""|\$GODOT_/.test(glue))
 const constant=/const GLUE := """\n([\s\S]*?)"""/.exec(read('addons/streamcode/streamcode.gd'))
 assert.equal(constant?.[1],glue)
 // Each inline script parses.
 for(const [, code] of shell.matchAll(/<script>([\s\S]*?)<\/script>/g)){
  new vm.Script(code.replace('$GODOT_CONFIG','{}').replace('$GODOT_THREADS_ENABLED','false'))
 }
})

function page(href='http://127.0.0.1:5000/index.html'){
 const listeners={},events=[],marks=[],contexts=[]
 class Canvas{getContext(type,options){contexts.push({type,options});return {}}}
 const window={
  location:{href},devicePixelRatio:3,URL,queueMicrotask,
  HTMLCanvasElement:Canvas,
  ErrorEvent:class{constructor(type,init){Object.assign(this,{type},init)}},
  addEventListener(type,fn){(listeners[type]??=[]).push(fn)},
  dispatchEvent(event){events.push(event);for(const fn of listeners[event.type]||[])fn(event)},
 }
 window.window=window
 vm.runInNewContext(glue,window)
 return {window,events,marks,contexts,Canvas,emit:type=>window.dispatchEvent({type}),
  live(api){window.streamcode={mark:(...args)=>{marks.push(args);return true},...api}}}
}

test('glue keeps WebGL frames for screenshots and forwards marks to window.streamcode',()=>{
 const {window,marks,contexts,Canvas,live}=page()
 new Canvas().getContext('webgl2',{alpha:false})
 new Canvas().getContext('2d')
 assert.deepEqual(JSON.parse(JSON.stringify(contexts)),[{type:'webgl2',options:{alpha:false,preserveDrawingBuffer:true}},{type:'2d'}])
 const sc=window.streamcodeGodot
 assert.equal(sc.mark('player',1,2,3,4,'ellipse'),false,'no Stream Code page yet')
 assert.equal(sc.visible,true)
 assert.equal(sc.pixelRatio,2)
 live({visible:false,pixelRatio:.75})
 assert.equal(sc.mark('player',1,2,3,4,'ellipse'),true)
 assert.equal(sc.unmark('player'),true)
 assert.deepEqual(JSON.parse(JSON.stringify(marks)),[['player',{x:1,y:2,w:3,h:4},null,'ellipse'],['player',null]])
 assert.equal(sc.visible,false)
 assert.equal(sc.pixelRatio,.75)
 vm.runInNewContext(glue,window)
 assert.equal(window.streamcodeGodot,sc,'evaluating twice keeps the first bridge')
})

test('demo hook starts Godot, returns a cleanup that stops it once, and honors ?demo=1',()=>{
 const {window,emit}=page()
 const sc=window.streamcodeGodot,calls=[]
 assert.equal(sc.demo,false)
 const stop=window.streamcodeDemo()
 assert.equal(sc.demo,true,'an early request waits for the engine')
 sc.start=()=>calls.push('start')
 sc.stop=()=>calls.push('stop')
 sc.onviewport=()=>calls.push('viewport')
 stop()
 assert.equal(sc.demo,false)
 const again=window.streamcodeDemo()
 sc.demo=false // Godot ended it on player input.
 again()
 emit('streamcode:viewport')
 assert.deepEqual(calls,['stop','start','viewport'])
 assert.equal(page('http://127.0.0.1:5000/index.html?demo=1').window.streamcodeGodot.demo,true)
})

test('Godot error output becomes page error events with the res:// location',async()=>{
 const {window,events}=page()
 const sc=window.streamcodeGodot
 sc.printError('USER ERROR: Player has no sprite')
 sc.printError('   at: push_error (res://player.gd:12)')
 sc.printError('SCRIPT ERROR: Invalid call. Nonexistent function "jump".')
 sc.printError('          at: _process (res://enemy.gd:40)')
 sc.printError('WARNING: just a warning')
 sc.printError('ERROR: Engine failure')
 await new Promise(resolve=>setTimeout(resolve))
 assert.deepEqual(events.map(({message,lineno})=>({message,lineno})),[
  {message:'Player has no sprite (res://player.gd:12)',lineno:12},
  {message:'Invalid call. Nonexistent function "jump". (res://enemy.gd:40)',lineno:40},
  {message:'Engine failure',lineno:0},
 ])
 sc.error('Boot failed','',0)
 assert.equal(events.at(-1).message,'Boot failed')
})

// No Godot binary here. Catch the mistakes that would stop a script loading.
test('GDScript files have consistent indentation, balanced brackets and known structure',()=>{
 for(const path of gd){
  const text=read(path)
  assert.match(text,/^(@tool\n)?(class_name \w+\n)?extends \w+\n/,path)
  let depth=0,quote=null,block=false
  const lines=text.split('\n')
  lines.forEach((line,i)=>{
   const where=path+':'+(i+1)
   if(block){if(line.includes('"""'))block=false;return}
   if(/"""/.test(line)&&line.split('"""').length===2){block=true;return}
   assert.ok(!/^ +\S/.test(line)&&!/^\t* +\t/.test(line),'tab indentation at '+where)
   if(/^\s*(func|if|elif|else|for|while|match)\b/.test(line)&&depth===0){
    assert.match(line.replace(/#.*$/,''),/:\s*$/,'block header ends with a colon at '+where)
   }
   for(const ch of line){
    if(quote){if(ch===quote)quote=null;continue}
    if(ch==='"'||ch==="'")quote=ch
    else if(ch==='#')break
    else if('([{'.includes(ch))depth++
    else if(')]}'.includes(ch))depth--
    assert.ok(depth>=0,'unbalanced bracket at '+where)
   }
   assert.equal(quote,null,'unterminated string at '+where)
  })
  assert.equal(depth,0,path)
  assert.equal(block,false,path)
 }
})

test('plugin, autoload and example scene reference files that exist',()=>{
 const plugin=config(read('addons/streamcode/plugin.cfg')).plugin
 assert.ok(existsSync(join(addon,JSON.parse(plugin.script))))
 const project=read('example/project.godot')
 const autoload=/^StreamCode="\*(res:\/\/[^"]+)"$/m.exec(project)[1]
 assert.ok(existsSync(resource(autoload)))
 assert.ok(existsSync(resource(/^run\/main_scene="([^"]+)"$/m.exec(project)[1])))
 assert.match(project,/gl_compatibility/,'web exports need the Compatibility renderer')
 const scene=read('example/main.tscn')
 const refs=[...scene.matchAll(/\[ext_resource [^\]]*path="([^"]+)"[^\]]*id="([^"]+)"\]/g)]
 assert.ok(refs.length)
 for(const [, path] of refs)assert.ok(existsSync(resource(path)),path)
 for(const [, id] of scene.matchAll(/ExtResource\("([^"]+)"\)/g))assert.ok(refs.some(r=>r[2]===id),id)
 assert.match(scene,/\[node name="StreamCodeTarget" type="Node" parent="Player"\]\nscript = ExtResource\("2_target"\)\nmark_name = "player"/)
 assert.equal(Number(/load_steps=(\d+)/.exec(scene)[1]),refs.length+[...scene.matchAll(/\[sub_resource /g)].length+1)
 assert.ok(existsSync(join(root,'example/build/.gdignore')))
})
