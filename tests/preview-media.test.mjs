import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {serveStudio} from '../studio.mjs'

async function workspace(t,chat){
 const root=mkdtempSync(join(tmpdir(),'larp-media-')),home=join(root,'home')
 mkdirSync(home)
 mkdirSync(join(root,'previews'))
 if(chat)writeFileSync(join(home,'chats.json'),JSON.stringify({projects:[],sessions:[chat]}))
 const transport=()=>({start(){},close(){},async call(){return {account:null}}})
 const studio=await serveStudio({home,projectsDir:join(root,'projects'),transport})
 t.after(()=>{studio.close();rmSync(root,{recursive:true,force:true})})
 await studio.ready
 const {url}=studio
 const page=await (await fetch(url)).text()
 const headers={'content-type':'application/json','x-studio':page.match(/name="studio" content="([^"]+)"/)[1],origin:url}
 return {root,url,api:async method=>(await fetch(url+'/api/'+method,{method:'POST',headers,body:JSON.stringify({id:chat.id})})).json()}
}

test('preview clips support complete, partial and suffix reads and reject invalid names',async t=>{
 const {root,url}=await workspace(t)
 const file='1234-abcdef.webm',get=(name=file,params)=>fetch(url+'/preview-shots/'+name,params)
 writeFileSync(join(root,'previews',file),'0123456789')
 const head=await get(file,{method:'HEAD'})
 assert.equal(head.headers.get('content-type'),'video/webm')
 assert.equal(head.headers.get('content-length'),'10')
 assert.equal(await (await get()).text(),'0123456789')
 for(const [range,data,span] of [['0-1','01','0-1'],['8-','89','8-9'],['7-100','789','7-9'],['-4','6789','6-9']]){
  const part=await get(file,{headers:{range:'bytes='+range}})
  assert.equal(part.status,206)
  assert.equal(part.headers.get('content-range'),'bytes '+span+'/10')
  assert.equal(await part.text(),data)
 }
 for(const range of ['22-','3-1','1-3,4-5','-0','-'])assert.equal((await get(file,{headers:{range:'bytes='+range}})).status,416)
 for(const name of ['a.webm',file+'.exe','%2e%2e%2f'+file,'1234-abcdef.mp4','1234-bbbbb1.webm'])assert.equal((await get(name)).status,404)
})

test('operator can replay a build while the display feed excludes local preview metadata',async t=>{
 const privateItems=['preview','shot','ship','focus','errors','reload'].map(kind=>({kind,note:'private'}))
 const edit={kind:'file',path:'index.html',previewPath:'private/index.html'}
 const {api}=await workspace(t,{id:'fixture',status:'idle',messages:[],events:[...privateItems,edit],preview:{url:'http://127.0.0.1:5173/'}})
 const state=(await api('state')).session
 assert.equal(state.events.length,7)
 assert.equal(state.preview,undefined,'never connect to a port from a previous Studio process')
 const display=(await api('display')).session
 assert.deepEqual(display.events,[{kind:'file',path:'index.html'}])
 assert.equal(display.preview,undefined)
 assert.doesNotMatch(JSON.stringify(display),/private/)
})

test('the desktop package includes the preview process and all operator assets',async t=>{
 const {url}=await workspace(t)
 const manifest=readFileSync(new URL('../packaging/build.ps1',import.meta.url),'utf8').replaceAll('\\','/')
 for(const file of ['preview-mcp.mjs','preview.mjs','preview-shapes.mjs','preview-capture.mjs','live.js']){
  assert(manifest.includes("'adapters/"+file+"'"),file+' missing in package')
  assert.equal((await fetch(url+'/adapters/'+file)).status,404)
 }
 for(const file of ['sidecar.js','player.js','presence.js','presence.css','timeline.js','timeline.css']){
  assert(manifest.includes("'"+file+"'"),file+' missing in package')
  assert.equal((await fetch(url+'/studio/'+file)).status,200)
 }
})
