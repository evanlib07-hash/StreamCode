import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createServer,request} from 'node:http'
import {existsSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {brotliCompressSync,gzipSync} from 'node:zlib'
import {detectEngine,resolveEngine,engineHint} from '../adapters/engines.mjs'
import {previewStart,packed} from '../adapters/preview.mjs'
import {ENGINE_GUIDE} from '../adapters/studio.mjs'

function project(t,files={}){
  const root=mkdtempSync(join(tmpdir(),'streamcode-engine-'))
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:3}))
  for(const [name,body] of Object.entries(files)){
    mkdirSync(join(root,name,'..'),{recursive:true})
    if(body!==null)writeFileSync(join(root,name),body)
  }
  return root
}
const unity={'ProjectSettings/ProjectVersion.txt':'m_EditorVersion: 6000.0.30f1','Assets/.keep':''}
async function start(t,dir){
  const session=await previewStart(dir,0)
  t.after(()=>session.close())
  return session
}
// fetch() negotiates and decodes on its own; read raw bytes and headers.
function raw(url,headers={},method='GET'){
  return new Promise((resolve,reject)=>{
    request(url,{method,headers},res=>{
      const chunks=[]
      res.on('data',c=>chunks.push(c)).on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))
    }).on('error',reject).end()
  })
}
const frame={'sec-fetch-dest':'iframe'}

test('detects each engine from tiny fixture folders',t=>{
  assert.equal(detectEngine(project(t,unity)),'unity')
  assert.equal(detectEngine(project(t,{'ProjectSettings/ProjectVersion.txt':'x'})),'web','Unity needs Assets/ too')
  assert.equal(detectEngine(project(t,{'project.godot':'config_version=5'})),'godot')
  assert.equal(detectEngine(project(t,{'Racer.uproject':'{}'})),'unreal')
  assert.equal(detectEngine(project(t,{'index.html':'<canvas>'})),'web')
})

test('resolves build folders, Unreal players and engine.json overrides',t=>{
  const u=project(t,unity)
  assert.deepEqual([resolveEngine(u).serve,resolveEngine(u).isolate],[join(u,'Builds/StreamCode/web'),false])
  const g=project(t,{'project.godot':''})
  assert.deepEqual([resolveEngine(g).serve,resolveEngine(g).isolate],[join(g,'build/web'),true])
  const r=project(t,{'Game.uproject':'{}'})
  assert.equal(resolveEngine(r).player,'http://127.0.0.1/')
  assert.equal(resolveEngine(r).serve,undefined)
  mkdirSync(join(r,'.streamcode'))
  const config=value=>{writeFileSync(join(r,'.streamcode','engine.json'),JSON.stringify(value));return resolveEngine(r)}
  assert.equal(config({player:'http://localhost:8080/'}).player,'http://127.0.0.1:8080/')
  assert.equal(config({player:'https://example.com/'}).player,'http://127.0.0.1/','remote players fall back')
  const folder=config({engine:'unreal',player:'StreamCodePlayer',signalling:'ws://127.0.0.1:8888'})
  assert.deepEqual([folder.serve,folder.signalling],[join(r,'StreamCodePlayer'),'ws://127.0.0.1:8888'])
  assert.equal(config({player:'../elsewhere'}).serve,undefined,'player folders stay inside the project')
  assert.equal(config({player:'.git'}).serve,undefined)
  assert.equal(config({signalling:'ws://example.com'}).signalling,undefined)
  assert.equal(config({engine:'godot',isolate:false}).isolate,false)
  assert.equal(config({engine:'nope'}).engine,'unreal')
  assert.match(engineHint(resolveEngine(u)),/executeMethod StreamCode\.Editor\.StreamCodeBuild\.BuildWebGL/)
  assert.equal(engineHint(resolveEngine(project(t))),undefined)
})

test('the agent guide names each engine build and bridge',()=>{
  const guide=ENGINE_GUIDE.join('\n')
  for(const text of ['Builds/StreamCode/web','build/web','engine.json','StreamCode.Mark','StreamCode.mark()','Thread Support off'])assert(guide.includes(text),text)
})

test('compressed engine files name their underlying type and encoding',t=>{
  const dir=project(t,{'a.wasm.br':'x','a.js.gz':'x','a.data':'x','a.pck':'x','a.mem':'x','a.symbols.json':'{}','a.tar.gz':'x',
    'g.wasm.unityweb':gzipSync('wasm'),'b.data.unityweb':Buffer.concat([Buffer.from([0x6b,0x8d,0,0x0b,0x24]),Buffer.from('UnityWeb Compressed Content (brotli)')]),'p.js.unityweb':'plain'})
  const of=name=>packed(join(dir,name))
  assert.deepEqual(of('a.wasm.br'),{type:'application/wasm',coding:'br'})
  assert.deepEqual(of('a.js.gz'),{type:'text/javascript',coding:'gzip'})
  for(const name of ['a.data','a.pck','a.mem'])assert.deepEqual(of(name),{type:'application/octet-stream'})
  assert.deepEqual(of('a.symbols.json'),{type:'application/json'})
  assert.deepEqual(of('a.tar.gz'),{type:'application/octet-stream'},'an archive download is not decoded')
  assert.deepEqual(of('g.wasm.unityweb'),{type:'application/wasm',coding:'gzip'})
  assert.deepEqual(of('b.data.unityweb'),{type:'application/octet-stream',coding:'br'})
  assert.deepEqual(of('p.js.unityweb'),{type:'text/javascript',coding:undefined})
})

test('a Unity preview waits for the first build, serves encodings and reloads on export',async t=>{
  const dir=project(t,unity),session=await start(t,dir),build=join(dir,'Builds/StreamCode/web')
  assert(existsSync(build),'the build folder is created so it can be watched')
  assert.equal(session.dir,dir)
  assert.equal(session.engine.build,'Builds/StreamCode/web')
  const waiting=await raw(session.url,frame)
  assert.match(waiting.body.toString(),/Waiting for the first Unity web build…/)
  assert.match(waiting.body.toString(),/__larp\/live\.js/)
  assert.equal((await raw(session.url)).status,404,'standalone captures still see the missing entry')
  assert.equal(waiting.headers['cross-origin-embedder-policy'],undefined)
  assert.deepEqual(JSON.parse((await raw(session.url+'__larp/engine')).body),{engine:'unity',name:'Unity'})

  const res=await fetch(session.url+'__larp/events',{signal:AbortSignal.timeout(8000)})
  const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
  let text=''
  while(!text.includes('connected'))text+=(await reader.read()).value
  mkdirSync(join(build,'Build'))
  writeFileSync(join(build,'Build','web.wasm.br'),brotliCompressSync('wasm bytes'))
  writeFileSync(join(build,'Build','web.data.gz'),gzipSync('data bytes'))
  writeFileSync(join(build,'index.html'),'<!doctype html><html><head></head><body><canvas></canvas></body></html>')
  while(!text.includes('"reload"'))text+=(await reader.read()).value
  await reader.cancel()

  assert.match((await raw(session.url)).body.toString(),/<head><script src="\/__larp\/live\.js">/)
  const br=await raw(session.url+'Build/web.wasm.br',{'accept-encoding':'gzip, br'})
  assert.deepEqual([br.headers['content-type'],br.headers['content-encoding'],br.headers.vary],['application/wasm','br','Accept-Encoding'])
  assert.deepEqual(br.body,brotliCompressSync('wasm bytes'))
  const plain=await raw(session.url+'Build/web.wasm.br',{'accept-encoding':'gzip'})
  assert.equal(plain.headers['content-encoding'],undefined)
  assert.equal(plain.body.toString(),'wasm bytes','decoded for clients without brotli')
  const gz=await raw(session.url+'Build/web.data.gz',{'accept-encoding':'br;q=1, gzip'})
  assert.deepEqual([gz.headers['content-type'],gz.headers['content-encoding']],['application/octet-stream','gzip'])
  assert.equal((await raw(session.url+'Build/web.data.gz',{'accept-encoding':'gzip;q=0'})).body.toString(),'data bytes')
  const head=await raw(session.url+'Build/web.wasm.br',{'accept-encoding':'br'},'HEAD')
  assert.deepEqual([head.headers['content-encoding'],head.body.length],['br',0])
})

test('path safety still applies inside an engine build',async t=>{
  const dir=project(t,{...unity,'secret.txt':'project file','Builds/StreamCode/web/.env':'KEY=1','Builds/StreamCode/web/index.html':'ok'})
  const session=await start(t,dir)
  assert.equal((await raw(session.url+'.env')).status,403)
  assert.notEqual((await raw(session.url+'../../../secret.txt')).body.toString(),'project file')
  assert.notEqual((await raw(session.url+'%2e%2e/%2e%2e/%2e%2e/secret.txt')).body.toString(),'project file')
})

test('Godot previews opt into cross-origin isolation and keep the live helper',async t=>{
  const dir=project(t,{'project.godot':'','build/web/index.html':'<!doctype html><html><head></head><body></body></html>','build/web/index.pck':'pck'})
  const session=await start(t,dir)
  const page=await raw(session.url)
  assert.equal(page.headers['cross-origin-opener-policy'],'same-origin')
  assert.equal(page.headers['cross-origin-embedder-policy'],'require-corp')
  assert.match(page.body.toString(),/__larp\/live\.js/)
  // The injected helper is same-origin, so require-corp still loads it.
  const live=await raw(session.url+'__larp/live.js')
  assert.deepEqual([live.status,live.headers['cross-origin-embedder-policy']],[200,'require-corp'])
  assert.equal((await raw(session.url+'index.pck')).headers['content-type'],'application/octet-stream')
  const web=await start(t,project(t,{'index.html':'<p>web</p>'}))
  assert.equal((await raw(web.url)).headers['cross-origin-embedder-policy'],undefined,'plain web games are unchanged')
})

test('an Unreal preview waits for the player and then frames it',async t=>{
  let playerStatus=200
  const player=createServer((req,res)=>res.writeHead(playerStatus).end('<video></video>'))
  await new Promise(resolve=>player.listen(0,'127.0.0.1',resolve))
  const {port}=player.address()
  t.after(()=>player.close())
  const dir=project(t,{'Racer.uproject':'{}','.streamcode/engine.json':JSON.stringify({player:'http://127.0.0.1:'+port+'/',signalling:'ws://127.0.0.1:8888'})})
  const session=await start(t,dir)
  const page=(await raw(session.url)).body.toString()
  assert.match(page,new RegExp('<iframe id="player" src="http://127.0.0.1:'+port+'/"'))
  assert.match(page,/__larp\/live\.js/)
  assert.match(page,/window\.streamcodeDemo=/)
  assert.equal((await raw(session.url+'index.html',{},'HEAD')).status,200)
  assert.equal((await raw(session.url+'other.js')).status,404)
  assert.equal(JSON.parse((await raw(session.url+'__larp/engine')).body).signalling,'ws://127.0.0.1:8888')
  playerStatus=404
  assert.equal((await raw(session.url,{},'HEAD')).status,404)
  await new Promise(resolve=>player.close(resolve))
  const down=(await raw(session.url)).body.toString()
  assert.match(down,/Waiting for the first Unreal web build…/)
  assert.match(down,/Pixel Streaming signalling server/)
  assert.equal((await raw(session.url+'index.html',{},'HEAD')).status,404,'the waiting page polls until the player answers')
})

test('MCP preview_start reports the engine, build folder and build command',async t=>{
  const {spawn}=await import('node:child_process')
  const {createInterface}=await import('node:readline')
  const dir=project(t,{'project.godot':''})
  const child=spawn(process.execPath,[fileURLToPath(new URL('../adapters/preview-mcp.mjs',import.meta.url))],{stdio:['pipe','pipe','ignore']})
  t.after(()=>child.kill())
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'preview_start',arguments:{dir,port:0}}})+'\n')
  const {result}=JSON.parse((await lines.next()).value)
  assert.deepEqual([result.structuredContent.engine,result.structuredContent.build,result.structuredContent.dir],['godot','build/web',dir])
  assert.match(result.structuredContent.hint,/--export-release "Web" build\/web\/index\.html/)
  assert.doesNotMatch(result.content[0].text,/stopKey/)
  child.stdin.end()
})
