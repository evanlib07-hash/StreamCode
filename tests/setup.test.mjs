import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdtempSync,mkdirSync,readFileSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existing,freePort,identify,options,retire,start} from '../setup.mjs'
import {findNpm,nativeCodexPaths} from '../adapters/codex-install.mjs'
import {dataPath,studioInstance} from '../adapters/data.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))
const instance=studioInstance(root,join(dataPath(),'Studio'))

test('Windows bootstrap reads LF and CRLF Node archive manifests',{skip:process.platform!=='win32'},()=>{
 const cmd=readFileSync(new URL('../Start Stream Code.cmd',import.meta.url),'utf8')
 const pattern=cmd.match(/findstr\.exe" \/r \/c:"([^"]+)"/i)[1].replace('%CPU%','x64')
 const artifact='node-v24.12.3-win-x64.zip'
 for(const nl of ['\n','\r\n']){
  const input='f'.repeat(64)+'  '+artifact+nl+'a'.repeat(64)+'  node-v24.12.3-win-arm64.zip'+nl
  const result=spawnSync(join(process.env.SystemRoot,'System32','findstr.exe'),['/r','/c:'+pattern],{input,encoding:'utf8',windowsHide:true})
  assert.equal(result.status,0)
  assert.equal(result.stdout.trim(),input.split(nl)[0])
 }
})

test('portable Node includes npm even if its bin folder is absent from PATH',t=>{
 const root=mkdtempSync(join(tmpdir(),'stream-code-npm-'))
 for(const win of [false,true]){
  const node=win?join(root,'node.exe'):join(root,'bin','node')
  const dirs=win?[]:['lib']
  dirs.push('node_modules','npm','bin')
  const folder=join(root,...dirs)
  mkdirSync(folder,{recursive:true})
  const cli=join(folder,'npm-cli.js')
  writeFileSync(cli,'')
  assert.deepEqual(findNpm(node,[],win),[node,cli])
  unlinkSync(cli)
  while(dirs.length){rmdirSync(join(root,...dirs));dirs.pop()}
 }
 rmdirSync(root)
})

function fixture(t,response){
 const srv=createServer((req,res)=>{
  const [status=404,text='']=response[req.url]||[]
  res.writeHead(status)
  res.end(text)
 })
 return new Promise((ok,no)=>{
  srv.once('error',no)
  srv.listen(0,'127.0.0.1',()=>{
   t.after(()=>srv.close())
   ok(srv.address().port)
  })
 })
}

test('setup accepts explicit launch flags and rejects malformed or reserved ports',()=>{
 assert.equal(options([],{}).port,4174)
 assert.equal(options([],{STREAMCODE_TEST_DIR:'fixture'}).port,0)
 assert.equal(options([],{LARP_TEST_DIR:'fixture'}).port,0)
 const opts=options(['--port','4101','--no-open','--no-install'],{STUDIO_PORT:'4202'})
 assert.equal(opts.port,4101)
 assert.ok(opts['no-open']&&opts['no-install'])
 for(const value of ['0','80','65536','8.0','localhost','bad/path','5e3'])assert.throws(()=>options(['--port',value]))
 assert.throws(()=>options(['--unknown-option']))
})

test('launcher reuses the current studio on any selected port',async t=>{
 const port=await fixture(t,{'/health':[200,JSON.stringify({app:'stream-code',version:2,instance})]})
 assert.equal(await identify(port),'studio')
 assert.equal(await existing(port,join('fixtures','no-record.json'),null),port)
})

test('launcher waits for a detached local service and remembers its actual port',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'stream-code-launch-'))
 const entry=join(dir,'ready.mjs'),record=join(dir,'launcher.json')
 t.after(()=>{
  for(const file of [entry,record])try{unlinkSync(file)}catch(e){if(e.code!=='ENOENT')throw e}
  rmdirSync(dir)
 })
 // Deliberately separate from the actual Studio, chat storage and authentication.
 writeFileSync(entry,`
  import {createServer} from 'node:http'
  let probes=0
  const app=createServer((req,res)=>{
    // A startup probe can hit / between the failed health check and
    // the next retry. Only successful health responses count.
    if(req.url!=='/health')return res.writeHead(404).end()
    res.end(JSON.stringify({app:'stream-code',instance:${JSON.stringify(instance)}}))
    if(++probes===2)app.close()
  })
  setTimeout(()=>app.listen(+process.env.STUDIO_PORT,'127.0.0.1'),125)
  setTimeout(()=>app.close(),8000).unref()
 `)
 const port=await freePort(0)
 await start(port,process.execPath,record,entry)
 assert.equal(JSON.parse(readFileSync(record,'utf8')).port,port)
 const other=await fixture(t,{'/health':[200,JSON.stringify({app:'stream-code'})]})
 assert.equal(await existing(other,record,null),port)
})

test('launcher reuses Stream Code from another checkout by its loopback health identity',async t=>{
 const other=studioInstance(root,join(dataPath(),'another-workspace','Studio'))
 const port=await fixture(t,{'/health':[200,JSON.stringify({app:'stream-code',version:2,instance:other})]})
 assert.equal(await identify(port),'studio')
 assert.equal(await existing(port,join('fixtures','no-record.json'),null),port)
})

test('launcher protects an active legacy workspace before migration',async t=>{
 for(const response of [
  {'/':[200,'<meta name="studio"><script src="/studio/app.js"></script>']},
  {'/health':[200,'{"app":"larp-code","version":2}']}
 ]){
  const port=await fixture(t,response)
  assert.equal(await identify(port),'legacy')
  await assert.rejects(existing(port,join('fixtures','no-record.json'),null),/older workspace/)
 }
})

test('an unrelated running service is never treated as Stream Code',async t=>{
 const port=await fixture(t,{'/health':[200,'{"app":"something-else"}'],'/':[200,'<title>Stream Code</title>']})
 assert.equal(await identify(port),null)
 const fallback=await freePort(port)
 assert.notEqual(fallback,port)
 assert.ok(fallback>1023)
 assert.equal(await identify(port),null)
})

test('npm Codex lookup handles native and nested package layouts',()=>{
 const windows=nativeCodexPaths('tools','win32','x64')
 assert.ok(windows.includes(join('tools','node_modules','@openai','codex-win32-x64','vendor','x86_64-pc-windows-msvc','bin','codex.exe')))
 assert.ok(windows.includes(join('tools','node_modules','@openai','codex','node_modules','@openai','codex-win32-x64','vendor','x86_64-pc-windows-msvc','codex','codex.exe')))
 assert.ok(nativeCodexPaths('tools','linux','arm64').some(bin=>bin.includes('aarch64-unknown-linux-musl')))
 assert.ok(nativeCodexPaths('tools','darwin','arm64').some(bin=>bin.includes('aarch64-apple-darwin')))
})

test('an update replaces this folder’s idle server and leaves a busy or unrelated one running',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'stream-code-retire-')),entry=join(dir,'old.mjs'),record=join(dir,'launcher.json')
 const children=[]
 t.after(()=>{
  for(const child of children)child.kill()
  for(const file of [entry,record])unlinkSync(file)
  rmdirSync(dir)
 })
 writeFileSync(entry,`
  import {createServer} from 'node:http'
  const [instance,build,status]=process.argv.slice(2)
  const app=createServer((req,res)=>{
   if(req.url==='/health')return res.end(JSON.stringify({app:'stream-code',version:2,instance,...(build&&{build})}))
   if(req.url==='/')return res.end('<meta name="studio" content="key">')
   const allowed=req.headers['x-studio']==='key'&&req.headers.origin==='http://'+req.headers.host
   res.writeHead(allowed?200:403).end(JSON.stringify({chats:[{status}]}))
  }).listen(0,'127.0.0.1',()=>process.stdout.write(String(app.address().port)))
 `)
 const retired=async(...args)=>{
  const child=spawn(process.execPath,[entry,...args],{stdio:['ignore','pipe','inherit']})
  children.push(child)
  const [port]=await once(child.stdout,'data')
  writeFileSync(record,JSON.stringify({pid:child.pid,port:+port}))
  return retire(record,'9.9.9','ours')
 }
 assert.equal(await retired('ours','','running'),false)
 assert.equal(await retired('ours','9.9.9','idle'),false)
 assert.equal(await retired('other','','idle'),false)
 assert.equal(await retired('ours','','idle'),true)
 assert.equal(await retired('ours','2.3.1','error'),true)
})
