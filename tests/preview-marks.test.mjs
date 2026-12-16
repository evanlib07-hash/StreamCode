import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {browserPath,previewStart} from '../adapters/preview.mjs'

const executablePath=browserPath()

test('canvas marks map backing pixels to iframe coordinates, follow motion and leave no stale box',
 {skip:!executablePath&&'no Chrome or Edge'},async t=>{
  const {chromium}=await import('playwright-core')
  const root=mkdtempSync(join(tmpdir(),'streamcode-marks-'))
  let browser,game
  t.after(async()=>{
   await browser?.close()
   game?.close()
   rmSync(root,{recursive:true,force:true,maxRetries:3})
  })
  writeFileSync(join(root,'index.html'),'<style>body{margin:0}canvas{position:absolute;left:10px;top:5px;width:200px;height:100px}</style>'+
   '<canvas width="800" height="400"></canvas><script>larp.mark("car",{x:40,y:80,w:120,h:60})</script>')
  game=await previewStart(root,0)
  browser=await chromium.launch({executablePath,headless:true})
  const page=await browser.newPage()
  page.setDefaultTimeout(8000)
  const host=createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html'}).end(
   '<script>window.boxes=[];onmessage=e=>{if(e.data.larp==="rect")boxes.push(e.data)};'+
   'window.watch=()=>{for(const larp of ["hello","focus"])frames[0].postMessage({larp,id:"nova",selector:"3d:car"},'+JSON.stringify(game.url)+')}</script>'+
   '<iframe width="320" height="160" src="'+game.url+'" onload="watch()"></iframe>'))
  host.listen(0,'127.0.0.1')
  t.after(()=>host.close())
  await once(host,'listening')
  await page.goto('http://127.0.0.1:'+host.address().port)
  const frame=page.frames()[1]
  async function read(index){
   await page.waitForFunction(i=>window.boxes.length>i,index)
   return page.evaluate(i=>window.boxes[i],index)
  }
  const first=await read(0)
  assert.equal(await frame.evaluate(()=>window.streamcode===window.larp&&
   typeof window.streamcode.outline==='function'&&typeof window.streamcode.three.outline==='function'),true)
  await frame.evaluate(()=>{
   window.scales=[]
   for(const name of ['streamcode:viewport','larp:viewport'])addEventListener(name,e=>scales.push(e.detail.scale))
  })
  await page.evaluate(url=>frames[0].postMessage({larp:'viewport',scale:.75},url),game.url)
  await frame.waitForFunction(()=>window.streamcode.scale===.75)
  assert.deepEqual(await frame.evaluate(()=>window.scales),[.75,.75])
  assert.equal(first.mark,'car')
  assert.deepEqual(first.rect,{x:20,y:25,w:30,h:15})
  assert.deepEqual(await frame.evaluate(()=>[
   window.streamcode.mark('bad name',{x:0,y:0,w:40,h:40}),
   window.larp.mark('car',{x:NaN,y:0,w:40,h:40}),
   window.larp.mark('car',{x:80,y:80,w:120,h:60}),
   window.streamcode.mark('car',{x:160,y:80,w:120,h:60})
  ]),[false,false,true,true])
  assert.deepEqual((await read(1)).rect,{x:50,y:25,w:30,h:15})
  await frame.evaluate(()=>window.streamcode.mark('car',null))
  assert.equal((await read(2)).hidden,true)
  await frame.evaluate(()=>window.larp.mark('car',{x:-40,y:80,w:120,h:60}))
  assert.deepEqual((await read(3)).rect,{x:10,y:25,w:20,h:15})
  await frame.evaluate(()=>window.larp.mark('car',{x:0,y:0,w:800,h:400}))
  assert.equal((await read(4)).hidden,true)
 })
