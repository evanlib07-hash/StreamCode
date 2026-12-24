import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createReadStream,mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Readable} from 'node:stream'
import {fileURLToPath} from 'node:url'
import {clipFile,saveClip} from '../adapters/clips.mjs'
import {videoLook} from '../adapters/video-look.mjs'
import {previewTools} from '../adapters/preview-tools.mjs'
import {browserPath} from '../adapters/preview.mjs'
import {createStudio} from '../adapters/studio.mjs'

function folder(t){
 const root=mkdtempSync(join(tmpdir(),'streamcode-clips-'))
 t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:3}))
 return root
}
const demo=fileURLToPath(new URL('../landing/star-run-preview.mp4',import.meta.url))

test('saved clips are private to their IDs, bounded in size and pruned',async t=>{
 const root=folder(t),dir=join(root,'clips')
 await assert.rejects(saveClip(dir,Readable.from([Buffer.alloc(8),Buffer.alloc(8)]),10),/up to/)
 await assert.rejects(saveClip(dir,Readable.from([])),/empty/)
 assert.deepEqual(readdirSync(dir),[])
 writeFileSync(join(root,'secret.clip'),'x')
 for(const id of ['../secret','secret',undefined,42,'1-abcdefabcdef'])assert.equal(clipFile(dir,id),null)
 for(let i=0;i<20;i++)writeFileSync(join(dir,(1000+i)+'-abcdefabcdef.clip'),'old')
 const {id}=await saveClip(dir,Readable.from([Buffer.from('video')]))
 assert(clipFile(dir,id))
 assert.equal(clipFile(dir,'1000-abcdefabcdef'),null)
 assert.equal(readdirSync(dir).length,20)
})

test('the agent can look at any part of the original recording',{skip:!browserPath()&&'no Chrome or Edge'},async t=>{
 const root=folder(t),saved=process.env.STREAMCODE_TEST_DIR
 process.env.STREAMCODE_TEST_DIR=root
 t.after(()=>{if(saved===undefined)delete process.env.STREAMCODE_TEST_DIR;else process.env.STREAMCODE_TEST_DIR=saved})
 const {id:clip}=await saveClip(join(root,'clips'),createReadStream(demo))
 for(const args of [{clip:'../x'},{clip,from:-1},{clip,from:2,to:1},{clip,count:0},{clip,count:13}])await assert.rejects(videoLook(args))
 const {result}=await previewTools()({id:1,method:'tools/call',params:{name:'video_look',arguments:{clip,from:1,to:3,count:3}}})
 assert(!result.isError,result.content[0].text)
 assert.deepEqual(result.structuredContent.times,[1,2,3])
 const images=result.content.filter(part=>part.type==='image')
 assert.equal(images.length,3)
 assert.equal(new Set(images.map(part=>part.data)).size,3)
 for(const {data} of images)assert.equal(Buffer.from(data,'base64').toString('hex',0,3),'ffd8ff')
 const past=await videoLook({clip,from:9999})
 assert.equal(past.looks.length,1)
 assert(past.looks[0].time<=past.duration)
})

test('prompts name the saved recording and deleting the chat removes it',async t=>{
 const root=folder(t),home=join(root,'Studio'),dir=join(root,'clips'),starts=[]
 let notice
 const studio=createStudio({home,projectsDir:join(root,'Projects'),transport:({onNotification})=>{
  notice=onNotification
  return {start(){},close(){},async call(method,p){
   if(method==='account/read')return {account:{type:'chatgpt'}}
   if(method==='model/list')return {data:[{model:'test',isDefault:true}]}
   if(method==='thread/start')return {thread:{id:'thread'},modelProvider:'openai',sandbox:{type:'workspaceWrite'}}
   if(method==='turn/start'){starts.push(p.input);return {turn:{id:'1'}}}
   return {}
  }}
 }})
 t.after(()=>studio.close())
 await studio.connect()
 mkdirSync(dir,{recursive:true})
 const {id:clip}=await saveClip(dir,Readable.from([Buffer.from('video')]))
 const url='data:image/jpeg;base64,'+Buffer.from([0xff,0xd8,0xff,0xe0]).toString('base64')
 const file={name:'take.webm',type:'video/frames',duration:2,data:[{time:0,url}]}
 const project=(await studio.action('state')).projects[0].id
 await assert.rejects(studio.action('send',{project,attachments:[{...file,clip:'../Studio/chats'}]}),/attach it again/)
 const {id}=await studio.action('send',{project,attachments:[{...file,clip}]})
 await new Promise(done=>setTimeout(done,20))
 assert(starts[0][0].text.includes(clip)&&starts[0][0].text.includes('video_look'))
 assert(!JSON.stringify(starts).includes(root))
 notice('turn/completed',{threadId:'thread',turn:{id:'1',status:'completed'}})
 await studio.action('delete',{id})
 assert.equal(clipFile(dir,clip),null)
})
