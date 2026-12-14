import {test} from 'node:test'
import {Server} from 'node:http'
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {browserPath,previewStart,previewErrors,previewScreenshot,previewReload,localUrl,prune} from '../adapters/preview.mjs'

test('pruning a version removes its clip and leaves other files untouched',t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-prune-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=(i,ext)=>join(dir,(1700000000000+i)+'-abc123.'+ext)
  for(let i=0;i<=200;i++)writeFileSync(file(i,'png'),'image')
  for(const i of [0,1])writeFileSync(file(i,'webm'),'clip')
  writeFileSync(join(dir,'custom.webm'),'unrelated')
  prune(dir)
  for(const ext of ['png','webm']){
    assert(!existsSync(file(0,ext)))
    assert(existsSync(file(1,ext)))
  }
  assert(existsSync(join(dir,'custom.webm')))
})

test('preview serves static files and refuses traversal',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-preview-'));t.after(()=>rmSync(dir,{recursive:true,force:true}))
  writeFileSync(join(dir,'index.html'),'<h1>hello</h1>');writeFileSync(join(dir,'app.js'),'console.log(1)')
  const listen=t.mock.method(Server.prototype,'listen')
  const session=await previewStart(dir,0)
  t.after(()=>session.close())
  assert.equal(listen.mock.calls[0].arguments[0],0)
  assert.equal(Number(new URL(session.url).port),session.server.address().port)
  const html=await fetch(session.url)
  assert.equal(html.status,200)
  assert.match(await html.text(),/<script src="\/__larp\/live\.js"><\/script><h1>hello/)
  assert.match(await (await fetch(session.url+'__larp/live.js')).text(),/new EventSource/)
  const js=await fetch(session.url+'app.js')
  assert.equal(js.headers.get('content-type'),'text/javascript')
  assert.equal(await js.text(),'console.log(1)')
  assert.equal((await fetch(session.url+'%2e%2e%2fpackage.json')).status,403)
  assert.equal((await fetch(session.url+'%2e%2e%2findex.html')).status,403)
  assert.strictEqual(await previewStart(dir,0),session)
  assert.equal(localUrl('http://localhost:5173/path').href,'http://127.0.0.1:5173/path')
  await assert.rejects(previewErrors('https://example.com/'),/Only local/)
  await assert.rejects(previewScreenshot('http://user@127.0.0.1:5173'),/Only local/)
})

test('serves subfolders independently and requires the server key to release them',async t=>{
  const root=mkdtempSync(join(tmpdir(),'larp-preview-')),dir=join(root,'orbit')
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(dir)
  writeFileSync(join(root,'index.html'),'old app')
  writeFileSync(join(dir,'index.html'),'<!doctype html><head></head>orbit')
  const first=await previewStart(root,0)
  t.after(()=>first.close())
  const second=await previewStart(dir,0)
  t.after(()=>second.close())
  assert.notEqual(first.url,second.url)
  assert.match(await (await fetch(second.url)).text(),/^<!doctype html><head><script.*orbit$/)
  assert.equal((await fetch(second.url+'%2e%2e%2findex.html')).status,403)
  const stop=key=>fetch(second.url+'__larp/stop',{method:'POST',headers:{'x-larp-stop':key}})
  assert.equal((await stop(first.stopKey)).status,403)
  assert.equal((await stop(second.stopKey)).status,204)
  assert.throws(()=>previewReload(second.url),/No preview/)
  assert.match(await (await fetch(first.url)).text(),/old app/)
})

test('live feed debounces styles separately from scripts with relative paths',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-preview-'))
  mkdirSync(join(dir,'assets'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const session=await previewStart(dir,0)
  t.after(()=>session.close())
  const res=await fetch(session.url+'__larp/events',{signal:AbortSignal.timeout(5000)})
  assert.equal(res.headers.get('content-type'),'text/event-stream')
  const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
  let text=''
  async function event(){
    while(!text.includes('\n\n')){
      const {value,done}=await reader.read()
      assert(!done,'unexpected end of SSE stream')
      text+=value
    }
    const pos=text.indexOf('\n\n'),line=text.slice(0,pos)
    text=text.slice(pos+2)
    if(line.startsWith(':'))return event()
    return JSON.parse(line.slice('data: '.length))
  }
  writeFileSync(join(dir,'assets','main.css'),'body{}')
  writeFileSync(join(dir,'assets','main.css'),'body{color:red}')
  assert.deepEqual(await event(),{type:'css',path:'assets/main.css'})
  writeFileSync(join(dir,'app.js'),'console.log(1)')
  assert.deepEqual(await event(),{type:'reload',path:'app.js'})
  await reader.cancel()
})

const browser=browserPath()

test('preview screenshots and reads errors through a real browser',{skip:!browser&&'no Chrome or Edge found'},async t=>{
  const dir=mkdtempSync(join(tmpdir(),'larp-preview-'));t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const data=mkdtempSync(join(tmpdir(),'larp-data-'));t.after(()=>rmSync(data,{recursive:true,force:true}))
  const saved=process.env.LOCALAPPDATA;process.env.LOCALAPPDATA=data;t.after(()=>{if(saved===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=saved})
  writeFileSync(join(dir,'index.html'),'<body style="background:#0f0"><script>console.log("hello");setTimeout(()=>{null.x},5)</script>')
  const session=await previewStart(dir,0)
  t.after(()=>session.close())
  // The page is served by this same process, so these calls must not block it.
  const shot=await previewScreenshot(session.url,{width:320,height:200,waitMs:300})
  assert.match(shot.file,/[\\/]previews[\\/]\d+-[0-9a-f]{6}\.png$/)
  assert.ok(existsSync(shot.file)&&shot.data.length>100)
  const {errors,console:log}=await previewErrors(session.url,{waitMs:300})
  assert.ok(errors.some(e=>/^Uncaught TypeError/.test(e.message)))
  assert.ok(log.some(e=>e.message==='hello'))
})

test('the live frame drives canvas and DOM demos, reloads HTML, and hands query demos to the user',{skip:!browser&&'no Chrome or Edge found'},async t=>{
  const {chromium}=await import('playwright-core')
  const root=mkdtempSync(join(tmpdir(),'larp-demo-')),dir=join(root,'game')
  let game,host,chrome
  t.after(async()=>{
    await chrome?.close()
    game?.close();host?.close()
    rmSync(root,{recursive:true,force:true,maxRetries:3})
  })
  mkdirSync(dir)
  game=await previewStart(dir,0)
  host=await previewStart(root,0)
  const index=join(dir,'index.html')
  writeFileSync(index,'<canvas></canvas><script>onkeydown=()=>window.key=true;onmousemove=()=>window.moved=true</script>')
  const origin=new URL(game.url).origin
  writeFileSync(join(root,'index.html'),'<script>'+
    'window.demo=true; window.send=larp=>frames[0].postMessage({larp,demo},'+JSON.stringify(origin)+');'+
    'onmessage=({data})=>{if(data.larp==="mode")demo=data.demo;if(data.larp==="ready")window.ready=data.connected}'+
    '</script><iframe src="'+game.url+'?demo=1" onload="send(\'hello\')"></iframe>')
  chrome=await chromium.launch({executablePath:browser,headless:true})
  const page=await chrome.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(host.url)
  const frame=page.frames()[1]
  await page.waitForFunction(()=>window.ready)
  await frame.waitForFunction(()=>window.key&&window.moved)

  writeFileSync(index,'<body style="height:200vh"><button onmouseover="window.hovered=true">Play</button>')
  await frame.waitForFunction(()=>window.hovered&&scrollY>0)
  writeFileSync(index,'<canvas></canvas><script>window.larpDemo=true;onkeydown=()=>window.unwanted=true</script>')
  await frame.waitForFunction(()=>window.larpDemo===true)
  await page.waitForTimeout(200)
  assert.equal(await frame.evaluate(()=>!!window.unwanted),false)
  await frame.locator('canvas').click()
  await frame.waitForURL(game.url)
  assert.equal(await page.evaluate(()=>window.demo),false)
  await page.evaluate(()=>{window.demo=true;window.send('demo')})
  await frame.waitForURL(game.url+'?demo=1')
})
