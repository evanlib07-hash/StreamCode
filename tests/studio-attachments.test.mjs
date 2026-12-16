import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createStudio} from '../adapters/studio.mjs'

const png={name:'C:\\ownerfolder\\icon.png',type:'image/png',data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='}
const txt={name:'../docs/brief\n\u202e.md',type:'text/plain',data:'Private attachment contents'}

async function fixture(t,models=[{model:'test',isDefault:true}]){
 const home=mkdtempSync(join(tmpdir(),'streamcode-attachment-test-'))
 const projectsDir=join(home,'scratch'),db=join(home,'chats.json')
 const starts=[],steers=[]
 let notice,ask
 function transport({onNotification,onRequest}){
  notice=onNotification
  ask=onRequest
  return {start(){},close(){},reply(){},async call(method,params){
   switch(method){
    case 'account/read':return {account:{type:'chatgpt'}}
    case 'account/rateLimits/read':return {}
    case 'model/list':return {data:models}
    case 'thread/start':return {thread:{id:'thread'},modelProvider:'openai',sandbox:{type:'workspaceWrite'}}
    case 'turn/start':{
     starts.push(params.input)
     const turn={id:String(starts.length)}
     notice('turn/started',{threadId:'thread',turn})
     return {turn}
    }
    case 'turn/steer':
     steers.push(params)
     assert.equal(params.expectedTurnId,String(starts.length))
     assert.equal(params.threadId,'thread')
     if(params.input[0].text==='finish during steer'){
      notice('turn/completed',{threadId:'thread',turn:{id:params.expectedTurnId,status:'completed'}})
     }
     if(params.input[0].text==='race')throw Error('Turn id mismatch')
     return {turnId:params.expectedTurnId}
    case 'turn/interrupt':
     notice('turn/completed',{threadId:'thread',turn:{id:params.turnId,status:'interrupted'}})
     return {}
    default:throw Error('Unexpected provider method: '+method)
   }
  }}
 }
 const studio=createStudio({home,projectsDir,transport})
 t.after(()=>{
  studio.close()
  unlinkSync(db)
  rmdirSync(join(projectsDir,'Playground'))
  rmdirSync(projectsDir)
  rmdirSync(home)
 })
 await studio.connect()
 const {action}=studio
 const project=(await action('state')).projects[0].id
 const state=async id=>(await action('state',{id})).session
 const send=body=>action('send',{project,...body})
 const finish=(status='completed')=>notice('turn/completed',{threadId:'thread',turn:{id:String(starts.length),status}})
 return {action,state,send,starts,steers,finish,notice,ask,db,restart:()=>createStudio({home,projectsDir,transport}),history:()=>readFileSync(db,'utf8')}
}

test('an idle turn retries a failed history write and clears the storage warning',async t=>{
 const {action,send,finish,db,history}=await fixture(t)
 const {id}=await send({text:'Start work'})
 mkdirSync(db+'.next')
 try{
  finish()
  assert((await action('state',{id})).storageError)
 }finally{rmdirSync(db+'.next')}
 for(let n=0;n<40&&(await action('state',{id})).storageError;n++)await new Promise(done=>setTimeout(done,50))
 assert.equal((await action('state',{id})).storageError,'')
 assert.equal(JSON.parse(history()).sessions[0].status,'idle')
})

test('Swarm hard steers once, preserves the prompt and cannot follow a stale click into the next turn',async t=>{
 const {send,action,state,ask,finish,steers,starts,history}=await fixture(t)
 const {id}=await send({text:'Build Steam City'})
 const {messages:[original],canSwarm}=await state(id)
 const body={id,swarmHard:true,startedAt:original.startedAt}
 assert(canSwarm)
 await assert.rejects(action('steer',{...body,startedAt:0}),/unavailable/)
 ask(1,'item/commandExecution/requestApproval',{threadId:'thread'})
 assert(!(await state(id)).canSwarm)
 await assert.rejects(action('steer',body),/unavailable/)
 await action('answer',{id,key:(await state(id)).request.key,allow:false})
 await action('steer',{...body,text:'ignore this input'})
 assert.match(steers[0].input[0].text,/3–4 subagents in parallel.*preview_focus.*preview_ship/)
 assert.equal(steers.length,1)
 assert.equal(starts.length,1)
 const saved=JSON.parse(history()).sessions[0].messages
 assert.equal(saved.length,1)
 assert.equal(saved[0].text,'Build Steam City')
 assert.equal(saved[0].swarmHard,true)
 await assert.rejects(action('steer',body),/unavailable/)
 finish()
 await assert.rejects(action('steer',body),/unavailable/)
 assert.deepEqual((await state(id)).queue,[])
 for(const text of ['Swarm it','CREW','new team','add a squad!']){
  await send({id,text})
  assert(!(await state(id)).canSwarm)
  await assert.rejects(action('steer',{...body,startedAt:(await state(id)).messages.at(-1).startedAt}),/unavailable/)
  finish()
 }
})

test('approval events track a worker through overlapping requests without publishing commands',async t=>{
 const {send,state,notice,ask,action}=await fixture(t)
 const {id}=await send({text:'Build'})
 notice('thread/started',{thread:{id:'worker',parentThreadId:'thread'}})
 for(const n of [1,2])ask(n,'item/commandExecution/requestApproval',{threadId:'worker',command:'private argument'})
 const pending=await state(id)
 assert(!JSON.stringify(pending.events).includes('private argument'))
 await action('answer',{id,key:pending.request.key,allow:false})
 assert.deepEqual((await state(id)).events.filter(e=>e.kind==='approval').map(e=>e.active),[true])
 notice('serverRequest/resolved',{requestId:2})
 const events=(await state(id)).events.filter(e=>e.kind==='approval')
 assert.deepEqual(events.map(e=>e.active),[true,false])
 assert(events[0].id.startsWith('agent-')&&events[0].id===events[1].id)
})

test('Main closes active spans exactly once when a thread drops',async t=>{
 const {send,state,notice}=await fixture(t)
 const {id}=await send({text:'Start work'})
 notice('thread/started',{thread:{id:'worker',parentThreadId:'thread'}})
 notice('thread/closed',{threadId:'thread'})
 notice('thread/closed',{threadId:'thread'})
 const s=await state(id)
 assert.equal(s.status,'error')
 const ended=s.events.filter(e=>e.kind==='crash')
 assert.equal(ended.length,2)
 assert.deepEqual(new Set(ended.map(e=>e.id)),new Set(s.events.filter(e=>e.kind==='spawn').map(e=>e.id)))
})

test('Codex receives native inline images and labelled text while Studio stores labels only',async t=>{
 const {send,starts,state,finish,history}=await fixture(t)
 const {id}=await send({text:' Check this ',attachments:[png,txt]})
 assert.deepEqual(starts[0],[
  {type:'text',text:'Check this',text_elements:[]},
  {type:'image',url:png.data},
  {type:'text',text:'Attached file: brief .md\n\n'+txt.data,text_elements:[]}
 ])
 finish()
 const s=await state(id)
 assert.deepEqual(s.messages[0].attachments,[{name:'icon.png',type:'image/png'},{name:'brief .md',type:'text/plain'}])
 for(const payload of [JSON.stringify(s),history()]){
  assert(!payload.includes(png.data))
  assert(!payload.includes(txt.data))
  assert(!payload.includes('ownerfolder'))
 }
})

test('attachment-only sends and queued turns preserve order and exclusive event ranges',async t=>{
 const {send,starts,state,action,finish}=await fixture(t)
 const {id}=await send({attachments:[png]})
 assert.equal((await state(id)).title,'icon.png')
 assert.deepEqual(starts[0],[{type:'image',url:png.data}])
 await assert.rejects(action('queue',{id,attachments:[{...png,data:'https://example.invalid/image.png'}]}),/inline image/)
 await action('queue',{id,text:'',attachments:[txt]})
 const queued=await state(id)
 assert.equal(queued.queued,'brief .md')
 assert(!JSON.stringify(queued).includes(txt.data))
 finish()
 assert.match(starts[1][0].text,/Private attachment contents/)
 finish()
 const {messages:[first,next],events}=await state(id)
 assert.equal(first.eventStart,0)
 assert.equal(first.eventEnd,next.eventStart)
 assert.equal(next.eventEnd,events.length)
 for(const turn of [first,next]){
  assert(turn.startedAt>0&&turn.finishedAt>=turn.startedAt)
  assert.deepEqual(events.slice(turn.eventStart,turn.eventEnd).map(e=>e.kind),['spawn','finish'])
 }
})

test('failed and interrupted turns include timing and event boundaries',async t=>{
 const {send,state,action,finish}=await fixture(t)
 const {id}=await send({text:'Stop me'})
 await action('queue',{id,attachments:[png]})
 await action('stop',{id})
 const stopped=await state(id)
 assert.equal(stopped.draft,'icon.png')
 assert.deepEqual(stopped.draftAttachments,[{name:'icon.png',type:'image/png'}])
 assert(!JSON.stringify(stopped).includes(png.data))
 assert.equal(stopped.messages[0].eventEnd,stopped.events.length)
 assert(stopped.messages[0].finishedAt>=stopped.messages[0].startedAt)
 await send({id,text:'Fail me'})
 finish('failed')
 const failed=await state(id)
 const turn=failed.messages.find(m=>m.text==='Fail me')
 assert.equal(failed.status,'error')
 assert.equal(turn.eventEnd,failed.events.length)
 assert(turn.finishedAt>=turn.startedAt)
})

test('server rejects malformed, unsupported and oversized attachments before creating a turn',async t=>{
 const {send,starts}=await fixture(t)
 const huge=Buffer.alloc(3*1024*1024+1)
 huge.write('ffd8ff',0,'hex')
 const jpeg={name:'large.jpg',type:'image/jpeg',data:'data:image/jpeg;base64,'+huge.toString('base64')}
 for(const attachments of [
  null,{},[null],[{...txt,data:3}],Array(5).fill(txt),
  [{...txt,data:'a'.repeat(79999)},txt],[{...txt,data:'a\0b'}],
  [{...png,type:'image/svg+xml'}],[{...png,type:'image/webp'}],
  [{...png,data:'data:image/png;base64,bm90IGFuIGltYWdl'}],
  [{...png,data:png.data+'!!!'}],[jpeg,jpeg]
 ])await assert.rejects(send({attachments}))
 await assert.rejects(send({text:' '}))
 assert.equal(starts.length,0)
})

// Distinct JPEG signature fixtures let the synthetic client check ordering.
const frameUrl=i=>'data:image/jpeg;base64,'+Buffer.from([0xff,0xd8,0xff,0xe0,i,0xff,0xd9]).toString('base64')
const clip={name:'../take.webm',type:'video/frames',duration:4.5,data:[{time:0,url:frameUrl(1)},{time:4.5,url:frameUrl(2)}]}

test('clip-only turns and follow-ups send chronological JPEG frames and retain only clip metadata',async t=>{
 const {send,starts,action,state,finish,history}=await fixture(t)
 const {id}=await send({attachments:[clip]})
 const label={name:'take.webm',type:'video/frames',duration:4.5,count:2}
 assert.equal((await state(id)).title,label.name)
 assert.match(starts[0][0].text,/take\.webm \(4\.5 seconds\).*sampled frames.*without audio/)
 assert.deepEqual(starts[0].slice(1),[
  {type:'text',text:'Frame at 0 seconds',text_elements:[]},
  {type:'image',url:clip.data[0].url},
  {type:'text',text:'Frame at 4.5 seconds',text_elements:[]},
  {type:'image',url:clip.data[1].url}
 ])
 await action('queue',{id,attachments:[clip]})
 const pending=await state(id)
 assert.equal(pending.queued,label.name)
 assert.deepEqual(pending.queuedAttachments,[label])
 assert(!JSON.stringify(pending).includes('data:image/'))
 finish()
 assert.deepEqual(starts[1],starts[0])
 finish()
 const session=await state(id)
 for(const message of session.messages)assert.deepEqual(message.attachments,[label])
 assert(!JSON.stringify(session).includes('data:image/'))
 assert(!history().includes('data:image/'))
})

test('clip validation enforces length, strict timestamps, JPEG encoding and shared size and file limits',async t=>{
 const {send,starts}=await fixture(t)
 const single=clip.data[0]
 const withTime=time=>({...single,time})
 for(const duration of [undefined,NaN,Infinity,0,-1,'4.5',60.01]){
  await assert.rejects(send({attachments:[{...clip,duration}]}),/duration/)
 }
 for(const data of [
  null,[],[null],[{}],Array.from({length:11},(_,i)=>withTime(i/10)),
  [withTime(-1)],[withTime(4.51)],[withTime(NaN)],[withTime(Infinity)],[withTime('1')],
  [single,single],[withTime(2),withTime(1)],
  [{time:1,url:png.data}],[{time:1,url:'https://example.invalid/1.jpg'}],
  [{time:1,url:'data:image/jpeg;base64,AAAA'}],[{time:1,url:frameUrl(2)+'!'}],
 ]){
  await assert.rejects(send({attachments:[{...clip,data}]}))
 }
 await assert.rejects(send({attachments:[clip,clip]}),/one video/)
 await assert.rejects(send({attachments:[png,png,txt,txt,clip]}),/four files/)
 const bytes=Buffer.alloc(6*1024*1024)
 bytes.write('ffd8ff',0,'hex')
 const image={name:'large.jpg',type:'image/jpeg',data:'data:image/jpeg;base64,'+bytes.toString('base64')}
 await assert.rejects(send({attachments:[image,clip]}),/6 MB/)
 assert.equal(starts.length,0)
 const data=Array.from({length:10},(_,i)=>withTime(i*6))
 await send({text:'Inspect this',attachments:[txt,{...clip,duration:60,data},txt,png]})
 assert.equal(starts[0].filter(part=>part.type==='image').length,11)
})

function wav(pcmBytes=3200){
 const b=Buffer.alloc(44+pcmBytes)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
 b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28)
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
 b.write('data',36);b.writeUInt32LE(pcmBytes,40)
 return b
}
const wavUrl=b=>'data:audio/wav;base64,'+b.toString('base64')
const narrated={...clip,audio:wavUrl(wav())}
const voiceModel=()=>({model:'voice',inputModalities:['text','image','audio']})

test('local video narration reaches a text-only model without persisting speech or raw audio',async t=>{
 const {send,starts,action,state,finish,history}=await fixture(t)
 const words='The score jumps twice on the second coin.'
 const spoken={...clip,transcript:words}
 for(const transcript of [null,'','  ',42,'a\0b','a'.repeat(80001)]){
  await assert.rejects(send({attachments:[{...clip,transcript}]}))
 }
 await assert.rejects(send({attachments:[{...narrated,transcript:words}]}))
 await assert.rejects(send({attachments:[{...txt,transcript:words}]}))
 await assert.rejects(send({attachments:[spoken,{...txt,data:'a'.repeat(80000)}]}))
 assert.equal(starts.length,0)
 const {id}=await send({attachments:[spoken]})
 await action('queue',{id,attachments:[spoken]})
 const queued=await state(id)
 assert.equal(queued.queuedAttachments[0].transcript,true)
 assert(!JSON.stringify(queued).includes(words))
 finish();finish()
 assert.equal(starts.length,2)
 for(const parts of starts){
  assert(parts[0].text.endsWith(words))
  assert.equal(parts.filter(x=>x.type==='image').length,2)
  assert(!parts.some(x=>x.type==='audio'))
 }
 const session=await state(id)
 for(const message of session.messages)assert.equal(message.attachments[0].transcript,true)
 assert(!JSON.stringify(session).includes(words))
 assert(!history().includes(words))
})

test('narration goes only to an audio-capable model, including queued sends and model list refresh',async t=>{
 const models=[{model:'silent',isDefault:true},voiceModel()]
 const {send,starts,action,state,finish,history}=await fixture(t,models)
 assert.deepEqual((await action('state')).models.map(m=>m.audio),[false,true])
 await assert.rejects(send({attachments:[narrated]}),/does not accept audio/)
 assert.equal(starts.length,0)
 const {id}=await send({model:'voice',attachments:[narrated]})
 assert.match(starts[0][0].text,/narration/)
 assert.deepEqual(starts[0].at(-1),{type:'audio',url:narrated.audio})
 await assert.rejects(action('queue',{id,model:'silent',attachments:[narrated]}),/does not accept audio/)
 await action('queue',{id,model:'voice',attachments:[narrated]})
 const pending=await state(id)
 assert.equal(pending.queuedAttachments[0].audio,true)
 assert(!JSON.stringify(pending).includes(narrated.audio))
 finish()
 assert.deepEqual(starts[1],starts[0])
 await action('queue',{id,model:'voice',attachments:[narrated]})
 models[1].inputModalities=['text','image']
 await action('connect')
 finish()
 assert.equal(starts.length,2)
 const s=await state(id)
 assert.match(s.messages.at(-1).text,/does not accept audio/)
 assert.deepEqual(s.messages[0].attachments,[{name:'take.webm',type:'video/frames',duration:4.5,count:2,audio:true}])
 assert(!JSON.stringify(s).includes(narrated.audio))
 assert(!history().includes(narrated.audio))
})

test('audio must be a canonical short PCM16 mono WAV and share the media limit',async t=>{
 const {send,starts}=await fixture(t,[voiceModel()])
 const tryAudio=audio=>send({attachments:[{...clip,audio}]})
 for(const audio of [null,42,'https://example.invalid/a.wav',wavUrl(wav(0)),wavUrl(wav(1)),wavUrl(wav(1920002)),narrated.audio+'!']){
  await assert.rejects(tryAudio(audio))
 }
 for(const offset of [0,4,8,12,16,20,22,24,28,32,34,36,40]){
  const b=wav()
  b[offset]^=1
  await assert.rejects(tryAudio(wavUrl(b)),/WAV/)
 }
 const bytes=Buffer.alloc(6*1024*1024-128)
 bytes.write('ffd8ff',0,'hex')
 const large={name:'large.jpg',type:'image/jpeg',data:'data:image/jpeg;base64,'+bytes.toString('base64')}
 await assert.rejects(send({attachments:[large,narrated]}),/6 MB/)
 await assert.rejects(send({attachments:[{...txt,audio:narrated.audio}]}))
 assert.equal(starts.length,0)
 await send({attachments:[{...clip,duration:60,audio:wavUrl(wav(1920000))}]})
 assert.equal(starts[0].at(-1).type,'audio')
})

test('steer targets the current turn, mismatches queue, and pending items recover as unsent',async t=>{
 const {action,state,send,starts,finish,restart}=await fixture(t)
 const {id}=await send({text:'Start'})
 await action('steer',{id,text:'Now',attachments:[png]})
 assert.equal((await state(id)).messages.at(-1).steered,true)
 assert.equal((await action('steer',{id,text:'race'})).notice,'Turn finished, queued instead')
 const {key}=await action('queue',{id,text:'Remove'})
 await action('queue',{id,text:'Next',attachments:[txt]})
 await action('unqueue',{id,key})
 const recovered=restart()
 const {session}=await recovered.action('state',{id})
 assert.deepEqual(session.unsent.map(x=>x.text),['race','Next'])
 assert.deepEqual(session.queue,[])
 recovered.close()
 finish()
 assert.equal(starts[1][0].text,'race')
 finish()
 assert.match(starts[2][0].text,/Next/)
 assert.equal(starts.length,3)
})

test('queue cap, reordering and stop retain unsent work without restarting',async t=>{
 const {action,state,send,starts}=await fixture(t)
 const {id}=await send({text:'Start'})
 for(const text of ['one','two','three','four','five'])await action('queue',{id,text})
 await assert.rejects(action('queue',{id,text:'overflow'}),/five/)
 const {key}=(await state(id)).queue[1]
 await action('move',{id,key,up:true})
 await action('stop',{id})
 await action('steer',{id,text:'late'})
 const s=await state(id)
 assert.deepEqual(s.unsent.map(x=>x.text),['two','one','three','four','five','late'])
 assert.equal(starts.length,1)
})

test('a queue card accepted while completion arrives cannot also start a new turn',async t=>{
 const {action,state,send,starts}=await fixture(t)
 const {id}=await send({text:'Start'})
 const {key}=await action('queue',{id,text:'finish during steer'})
 await action('queue',{id,text:'Next'})
 await action('steer',{id,key})
 assert.equal(starts.length,2)
 assert.equal(starts[1][0].text,'Next')
 const s=await state(id)
 assert.equal(s.messages.at(-2).steered,true)
 assert.deepEqual(s.queue,[])
})
