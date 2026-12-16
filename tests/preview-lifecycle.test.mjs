import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {setImmediate as settle} from 'node:timers/promises'
import {previewStart} from '../adapters/preview.mjs'
import {createStudio} from '../adapters/studio.mjs'

// Real preview listeners and an isolated, synthetic Studio transport.
async function fixture(t){
 const home=mkdtempSync(join(tmpdir(),'studio-lifecycle-'))
 const projectsDir=join(home,'projects'),servers=new Set()
 let notify,thread=0,item=0
 function transport({onNotification}){
  notify=onNotification
  return {start(){},close(){},async call(method,p){
   switch(method){
    case 'account/read':return {account:{type:'chatgpt'}}
    case 'model/list':return {data:[{model:'fixture',isDefault:true}]}
    case 'account/rateLimits/read':return {}
    case 'thread/start':
     for(const method of ['outline','three?.outline','mark'])assert(p.developerInstructions.includes('window.streamcode?.'+method))
     return {thread:{id:'t'+(++thread)},modelProvider:'openai',sandbox:{type:'workspaceWrite'}}
    case 'turn/start':
     notify('turn/started',{threadId:p.threadId,turn:{id:'turn'}})
     return {turn:{id:'turn'}}
    default:throw Error('Unexpected method')
   }
  }}
 }
 const studio=createStudio({home,projectsDir,transport}),{action}=studio
 t.after(async()=>{
  await studio.close()
  for(const s of servers)s.close()
  rmSync(home,{recursive:true,force:true,maxRetries:3})
 })
 await studio.connect()
 const project=(await action('state')).projects[0]
 writeFileSync(join(project.path,'index.html'),'original')
 async function begin(){
  const {id}=await action('send',{project:project.id,text:'Fixture'})
  await settle()
  const threadId='t'+thread
  return {id,async preview(dir=project.path){
   const server=await previewStart(dir,0)
   servers.add(server)
   const {url,stopKey}=server
   notify('item/completed',{threadId,item:{id:String(++item),type:'mcpToolCall',server:'larp_preview',
    tool:'preview_start',status:'completed',result:{structuredContent:{url,dir,stopKey}}}})
   const {session}=await action('state',{id})
   assert.equal(session.preview.url,url)
   assert(!JSON.stringify(session).includes(stopKey))
   return server
  },finish(){notify('turn/completed',{threadId,turn:{id:'turn',status:'completed'}})}}
 }
 return {studio,action,project,begin,history:()=>readFileSync(join(home,'chats.json'),'utf8')}
}

test('deletion releases only the last owner, keeps projects and never persists stop keys',async t=>{
 const {action,project,begin,history}=await fixture(t)
 assert.equal((await action('state')).projects[0].hasIndex,true)
 await assert.rejects(action('project',{name:'Playground',createOnly:true}),/already exists/)
 const other=await action('project',{name:'Orbit',createOnly:true})
 const a=await begin(),first=await a.preview()
 await assert.rejects(action('delete',{id:a.id}),/running task/)
 const second=await a.preview(other.path)
 a.finish()
 const b=await begin()
 assert.equal(await b.preview(),first)
 b.finish()
 assert(!history().includes(first.stopKey))
 assert(!history().includes(second.stopKey))
 await action('delete',{id:a.id})
 assert(!second.server.listening)
 assert(first.server.listening)
 assert.equal((await action('state',{id:a.id})).session,null)
 await action('delete',{id:b.id})
 assert(!first.server.listening)
 assert.equal(readFileSync(join(project.path,'index.html'),'utf8'),'original')
})

test('last workspace and Studio shutdown each stop managed previews',async t=>{
 const {studio,action,begin}=await fixture(t)
 studio.workspaceOpen(true)
 const a=await begin(),first=await a.preview()
 a.finish()
 await studio.workspaceOpen(false)
 assert(!first.server.listening)
 assert.equal((await action('state',{id:a.id})).session.preview,undefined)
 studio.workspaceOpen(true)
 const b=await begin(),second=await b.preview()
 b.finish()
 await studio.close()
 assert(!second.server.listening)
})
