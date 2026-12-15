import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {basename,dirname,join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {browserPath} from '../adapters/preview.mjs'
import {studioEvents} from '../adapters/studio-events.mjs'

const executablePath=browserPath()
const entry=fileURLToPath(new URL('../adapters/preview-mcp.mjs',import.meta.url))

// Budget the operation, not the child's lifetime. Under load the old 40s
// spawn timer could kill a working MCP halfway through rendering a clip.
async function within(task,ms,operation){
 let timer
 const expired=new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error(operation+' timed out after '+ms+'ms')),ms)
 })
 try{return await Promise.race([task,expired])}finally{clearTimeout(timer)}
}

async function closeMcp(child,closed,grace=10000){
 if(!child.stdin.writableEnded)child.stdin.end()
 try{return await within(closed,grace,'MCP shutdown')}
 catch(error){
  // A failed request can leave the server blocked in capture instead of
  // reading EOF. Terminate only this fixture and release its private pipes.
  if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')
  for(const pipe of child.stdio)pipe?.destroy()
  await within(closed,5000,'MCP forced shutdown')
  throw error
 }
}

test('MCP teardown bounds a stalled capture and still reports the timeout',async()=>{
 const closed=Promise.withResolvers(),steps=[]
 const child={stdin:{end:()=>steps.push('EOF')},exitCode:null,signalCode:null,
  kill(signal){steps.push(signal);closed.resolve([null,signal])},
  stdio:[{destroy:()=>steps.push('destroy')}]}
 await assert.rejects(closeMcp(child,closed.promise,1),/MCP shutdown timed out/)
 assert.deepEqual(steps,['EOF','SIGKILL','destroy'])
})

// Use the actual newline-delimited MCP boundary, including shutdown on EOF.
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'streamcode-mcp-')),dir=join(root,'game','orbit')
 mkdirSync(dir,{recursive:true})
 const child=spawn(process.execPath,[entry],{windowsHide:true,
  env:{...process.env,LOCALAPPDATA:root,STREAMCODE_PREVIEW_BROWSER:executablePath||''}})
 const closed=once(child,'close')
 let stopping
 const stop=()=>stopping??=closeMcp(child,closed)
 t.after(async()=>{
  try{await stop()}finally{rmSync(root,{recursive:true,force:true,maxRetries:3})}
 })
 const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
 let seq=0,stderr=''
 child.stderr.setEncoding('utf8').on('data',s=>stderr+=s)
 async function rpc(method,params={}){
  const id=++seq
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')
  const line=await within(lines.next(),120000,'MCP '+(params.name||method))
  assert(!line.done,stderr||'Unexpected end of MCP output')
  const reply=JSON.parse(line.value)
  assert.equal(reply.id,id)
  assert.equal(reply.error,undefined)
  return reply.result
 }
 const events=[]
 const tracker=studioEvents({rootId:'main',clock:()=>events.length,emit:e=>events.push(e)})
 async function call(tool,args){
  const result=await rpc('tools/call',{name:tool,arguments:args})
  tracker.accept('item/completed',{threadId:'main',item:{type:'mcpToolCall',server:'larp_preview',
   id:String(seq),tool,status:'completed',result}})
  return result
 }
 async function end(){
  assert.deepEqual(await stop(),[0,null],stderr)
 }
 return {root,dir,rpc,call,events,end}
}

test('MCP advertises the preview loop, validates targets and switches folders',async t=>{
 const {dir,rpc,call,events,end}=fixture(t)
 assert.equal((await rpc('initialize')).serverInfo.name,'larp_preview')
 const {tools}=await rpc('tools/list')
 const guide=tools.find(tool=>tool.name==='preview_focus').description
 for(const method of ['outline','three.outline','mark'])assert(guide.includes('window.streamcode.'+method))
 const schemas=Object.fromEntries(tools.map(tool=>[tool.name,tool.inputSchema]))
 for(const tool of ['start','focus','ship','test','screenshot','reload','errors'])assert(schemas['preview_'+tool])
 assert.deepEqual(schemas.preview_test.properties.action.enum,['start','stop'])
 for(const args of [{action:'start'},{action:'begin',note:'Checking'},{action:'start',note:'x'.repeat(41)}]){
  assert((await call('preview_test',args)).isError)
 }
 const start={action:'start',note:'Testing the jump'}
 assert.deepEqual((await call('preview_test',start)).structuredContent,start)
 assert.equal((await call('preview_test',{action:'stop'})).structuredContent.action,'stop')
 assert.deepEqual(schemas.preview_ship.required,['note'])
 assert(schemas.preview_ship.properties.focus.properties.selector)
 assert.deepEqual(schemas.preview_focus.properties.rect.required,['x','y','w','h'])
 assert.equal(schemas.preview_focus.properties.note.maxLength,40)
 for(const note of [undefined,'Working…','Joining','   ','a'.repeat(41),123]){
  assert((await call('preview_focus',{selector:'#coins',note})).isError)
 }
 assert((await call('preview_ship',{note:'No project yet'})).isError)
 const rect={x:0,y:1,w:80,h:40}
 for(const args of [{},{selector:' '},{selector:'#hud',rect},{rect:{...rect,w:0}},{rect,note:'\n'}]){
  assert((await call('preview_focus',{note:'Target',...args})).isError)
 }
 for(const selector of ['canvas','canvas#game','3d:','3d:bad mark','3d:node/1','3d:'+'a'.repeat(65),'2d:','2d:.bad','2d:a b']){
  assert((await call('preview_focus',{note:'Track',selector})).isError,selector)
 }
 assert((await call('preview_ship',{note:'Edit',focus:{}})).isError)
 const outer=await call('preview_start',{dir:dirname(dir)})
 writeFileSync(join(dir,'index.html'),'<title>Nested game</title>')
 const {structuredContent:preview,content}=await call('preview_start',{dir})
 assert.match(preview.url,/^http:\/\/127\.0\.0\.1:\d+\/$/)
 assert.notEqual(preview.url,outer.structuredContent.url)
 assert.match(await (await fetch(preview.url)).text(),/Nested game/)
 assert.match(preview.stopKey,/^[a-f0-9]{32}$/)
 assert(!JSON.stringify(content).includes(preview.stopKey))
 assert.deepEqual(events.filter(e=>e.kind==='preview').map(e=>e.folder),['game/','orbit/'])
 await call('preview_focus',{rect,note:'  Update\n\0score '})
 const focus=events.filter(e=>e.kind==='focus')
 assert.equal(focus.length,1)
 assert.equal(focus[0].note,'Update score')
 assert.deepEqual(focus[0].rect,rect)
 const selector='3d:car-1.wheel'
 assert.equal((await call('preview_focus',{selector,note:'Turn wheel'})).structuredContent.selector,selector)
 assert.equal(events.findLast(e=>e.kind==='focus').selector,selector)
 for(const style of ['box','outline','auto']){
  const args={selector:'2d:gold-coin',style,note:'Spin the coin'}
  assert.deepEqual((await call('preview_focus',args)).structuredContent,args)
  assert.equal(events.findLast(e=>e.kind==='focus').style,style)
 }
 assert((await call('preview_focus',{rect,note:'Update score',style:'bogus'})).isError)
 assert((await call('preview_ship',{note:'Score',focus:{rect,style:null}})).isError)
 assert.equal((await call('preview_reload',{})).structuredContent.url,preview.url)
 await end()
})

test('MCP ship delivers one version with an image, a decodable demo clip and errors',{skip:!executablePath&&'no Chrome or Edge'},async t=>{
 const {root,dir,call,events,end}=fixture(t)
 writeFileSync(join(dir,'index.html'),'<p id="hud">Star</p><script>window.larpDemo=()=>{'+
  'document.querySelector("#hud").animate({transform:["translateX(0)","translateX(50vw)"]},{duration:900,iterations:Infinity});'+
  'console.error("demo check")}</script>')
 const {structuredContent:{url,stopKey}}=await call('preview_start',{dir})
 const focus={selector:'#hud'}
 await call('preview_focus',{...focus,note:'Move star'})
 const result=await call('preview_ship',{note:' Star\tmoves ',focus})
 assert(!result.isError,result.content[0].text)
 const {file,clip,errors}=result.structuredContent
 assert.equal(dirname(file),join(root,'Stream Code','previews'))
 assert.equal(clip,file.replace(/\.png$/,'.webm'))
 const image=result.content.find(c=>c.type==='image')
 assert.equal(image.mimeType,'image/png')
 assert.equal(readFileSync(file,'base64'),image.data)
 assert(errors.some(e=>e.message==='demo check'))
 const versions=events.filter(e=>e.kind==='ship'||e.kind==='shot')
 assert.equal(versions.length,1)
 const [v]=versions
 assert.equal(v.kind,'ship')
 assert.equal(v.url,url)
 assert.equal(v.note,'Star moves')
 assert.deepEqual(v.focus,focus)
 assert.equal(v.file,basename(file))
 assert.equal(v.clip,basename(clip))
 assert(v.errors.some(e=>e.message==='demo check'))
 assert(!JSON.stringify(events).includes(stopKey))
 await end()
 const {chromium}=await import('playwright-core')
 const browser=await chromium.launch({executablePath,headless:true})
 try{
  const page=await browser.newPage()
  await page.goto(pathToFileURL(clip).href)
  await page.waitForFunction(()=>{
   const video=document.querySelector('video')
   return video?.videoWidth>0&&video.readyState>=2
  },null,{timeout:8000})
 }finally{await browser.close()}
})
