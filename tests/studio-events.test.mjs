import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {studioEvents} from '../adapters/studio-events.mjs'
import {timeline} from '../shared/state.js'
import {projection} from '../public/stream/model.js'

const secret='sk-proj-pretendSecretForTesting'
function session(restore=[],options={}){
 const events=[...restore]
 const {accept,resetTurn}=studioEvents({emit:e=>events.push(e),clock:()=>events.length,restore,rootId:'main',...options})
 const feed=(method,params={},threadId='main')=>accept(method,{threadId,...params})
 const item=(item,threadId='main',done=true)=>feed(done?'item/completed':'item/started',{item},threadId)
 const usage=(inputTokens,outputTokens,totalTokens,threadId)=>feed('thread/tokenUsage/updated',{tokenUsage:{
  total:{inputTokens,outputTokens,totalTokens:inputTokens+outputTokens,cachedInputTokens:12,reasoningOutputTokens:2},
  last:{totalTokens},modelContextWindow:1000
 }},threadId)
 const of=kind=>events.filter(e=>e.kind===kind)
 const frame=()=>timeline(events,new Map(),1200,true)(events.length+1,1)
 return {feed,events,usage,item,of,frame,resetTurn}
}

test('studio meters cumulative thread usage once, restores context and continues across turns',()=>{
 const {feed,events,usage,of,resetTurn}=session()
 feed('thread/started',{thread:{id:'main',preview:secret}})
 assert.equal(events.length,0)
 feed('turn/started')
 feed('turn/started')
 usage(200,30,230)
 usage(200,30,230)
 usage(300,50,260)
 usage(200,30,230)
 assert.deepEqual(of('usage').map(e=>[e.input,e.output,e.cost]),[[200,30,0],[100,20,0]])
 assert.equal(of('spawn').length,1)
 assert.equal(of('context').at(-1).fill,.26)
 feed('turn/completed',{turn:{status:'completed'}})
 resetTurn()
 feed('turn/started')
 usage(320,54,1200)
 assert.equal(of('context').at(-1).fill,1)
 assert.equal(of('usage').at(-1).input,20)
 feed('turn/completed',{turn:{status:'completed'}})
 const next=session(events)
 next.feed('turn/started')
 next.usage(340,60,350)
 assert.equal(next.of('usage').at(-1).input,20)
 assert.equal(next.frame().total.tokens,400)
 assert.equal(next.frame().agents.length,1)
 assert.equal(next.frame().agents[0].status,'active')
 assert(!JSON.stringify(next.events).includes(secret))
})

test('studio recognizes file, test and build activity without revealing private text or paths',()=>{
 const {feed,item,events,of,frame}=session()
 feed('turn/started')
 const cmd={id:'a',type:'commandExecution',command:'powershell.exe -Command "npm.cmd run build --key '+secret+'"',aggregatedOutput:secret}
 item(cmd,'main',false)
 item({...cmd,status:'completed',exitCode:0})
 item({...cmd,status:'completed',exitCode:0})
 item({...cmd,id:'b',command:'cargo test',status:'failed',exitCode:1})
 item({...cmd,id:'c',command:'rg build',commandActions:[{type:'read',path:'C:\\private\\build.ts'}]})
 item({...cmd,id:'d',status:'declined',exitCode:null})
 const patch={type:'fileChange',id:'e',status:'completed',changes:[
  {kind:{type:'update'},path:'C:\\private\\app.ts',diff:'--- a/app.ts\n+++ b/app.ts\n@@ 1 @@\n-a\n+b\n+'+secret},
  {kind:{type:'add'},path:'/private/component.ts',diff:'foo\nbar\n'},
  {kind:{type:'delete'},path:'/private/gone.ts',diff:'old\n'}
 ]}
 item(patch)
 item({...patch,id:'f',status:'failed'})
 item({type:'agentMessage',id:'g',text:secret})
 item({type:'reasoning',id:'h',content:[secret]})
 assert.deepEqual(of('file').map(e=>[e.path,e.added,e.removed]),[['app.ts',2,1],['component.ts',2,0],['gone.ts',0,1]])
 assert.deepEqual(of('build').map(e=>[e.check,e.ok]),[['build',true],['test',false]])
 assert.deepEqual(of('tool').map(e=>e.tool),['bash','test','read','bash','edit','edit'])
 assert.equal(frame().agents[0].files,3)
 assert(!/private|--key|powershell|pretendSecret/.test(JSON.stringify(events)))
})

test('studio merges parallel worker notifications, nested handoffs and independent usage',()=>{
 const {feed,usage,item,of,events,frame}=session()
 feed('turn/started')
 usage(20,3,23)
 feed('thread/started',{thread:{id:'child',parentThreadId:'main',agentNickname:'Hopper',agentRole:'Coder'}})
 const spawn={type:'collabAgentToolCall',tool:'spawnAgent',id:'a',senderThreadId:'main',receiverThreadIds:['child'],prompt:secret,status:'completed'}
 item(spawn)
 item({type:'subAgentActivity',id:'b',kind:'started',agentThreadId:'child',agentPath:'root/worker'})
 feed('turn/started',{},'child')
 item({...spawn,id:'c',senderThreadId:'child',receiverThreadIds:['nested']},'child')
 usage(30,5,35,'child')
 usage(45,12,57,'nested')
 feed('error',{willRetry:true,error:{message:secret}},'child')
 feed('turn/completed',{turn:{status:'failed'}},'nested')
 item({...spawn,tool:'wait',id:'d',agentsStates:{child:{status:'completed',message:secret}}})
 feed('turn/completed',{turn:{status:'completed'}},'child')
 feed('turn/completed',{turn:{status:'completed'}})
 assert.equal(of('spawn').length,3)
 assert.equal(of('handoff').length,2)
 assert.equal(of('finish').length,2)
 assert.equal(of('crash').length,1)
 const f=frame(),m=projection(events)(f)
 assert.equal(f.total.tokens,115)
 assert.equal(m.active,0)
 assert.equal(m.agents[1].name,'Hopper')
 assert.equal(m.agents[2].parent,m.agents[1].id)
 assert.equal(m.agents[2].status,'crashed')
 assert.equal(m.agents[2].tokens,57)
 assert(!JSON.stringify(events).includes(secret))
})

test('studio records preview shots and reload signals for lead and worker threads',()=>{
 const {feed,item,of,events}=session()
 feed('turn/started')
 const start={type:'mcpToolCall',server:'larp_preview',tool:'preview_start',id:'p1',status:'completed',result:{structuredContent:{url:'http://127.0.0.1:5173/'}}}
 item(start)
 feed('thread/started',{thread:{id:'child',parentThreadId:'main',agentNickname:'Painter'}})
 feed('turn/started',{},'child')
 item({type:'mcpToolCall',server:'larp_preview',tool:'preview_screenshot',id:'p2',status:'completed',result:{structuredContent:{file:'/tmp/1710000000000-a1b2c3.png',note:'Start\nbutton works'}}},'child')
 item({type:'mcpToolCall',server:'larp_preview',tool:'preview_reload',id:'p3',status:'completed',result:{structuredContent:{url:'http://127.0.0.1:5173/',reloadedAt:1}}},'child')
 item({type:'fileChange',id:'f',status:'completed',changes:[{kind:{type:'update'},path:'game.js',diff:'+x'}]})
 assert.deepEqual(of('shot').map(e=>[e.id,e.file]),[['agent-'+createHash('sha256').update('child').digest('hex').slice(0,12),'1710000000000-a1b2c3.png']])
 assert.equal(of('reload').length,1,'Only preview_reload requests an explicit reload')
 assert.equal(of('file')[0].previewPath,'game.js')
 assert.equal(of('shot')[0].note,'Start button works')
 assert.equal(events.some(e=>e.file?.includes('/')),false)
})

const previewTool=(id,tool,structuredContent)=>({type:'mcpToolCall',server:'larp_preview',tool,id,status:'completed',result:{structuredContent}})

test('multiple preview servers for the same folder share one timeline per turn',()=>{
 const registered=[],dir=resolve('orbit')
 const {item,of,resetTurn}=session([],{cwd:dir,onPreview:e=>registered.push(e.result.url)})
 const url='http://127.0.0.1:5173/',worker='http://127.0.0.1:5174/'
 item(previewTool('lead','preview_start',{url,dir}))
 item(previewTool('worker','preview_start',{url:worker,dir}),'child')
 assert.deepEqual(registered,[url,worker])
 assert.equal(of('preview').length,1)
 item({id:'scratch',type:'fileChange',status:'completed',changes:[{path:'.streamcode/temp.js'},{path:'.larp/temp.js'},{path:'.gitignore'}]})
 assert.deepEqual(of('file').map(e=>e.previewPath),[null,null,null])
 item(previewTool('v1','preview_ship',{url:worker,file:'123-abcdef.png',clip:'123-abcdef.webm',note:'Moons'}),'child')
 assert.equal(of('ship')[0].url,url)
 resetTurn()
 item(previewTool('lead','preview_start',{url:worker,dir}))
 assert.deepEqual(of('preview').map(e=>e.url),[url,worker])
 assert.equal(of('preview')[1].continuing,true)
 resetTurn()
 item(previewTool('other','preview_start',{url:worker,dir:resolve('other','orbit')}))
 assert(!of('preview')[2].continuing,'Same basename in another directory must still gate the preview')
})

test('preview starts switch exact roots and match only edits inside the latest root',()=>{
 const starts=[],cwd=resolve('private','project'),dir=resolve(cwd,'games','orbit')
 const {item,of,events,resetTurn}=session([],{cwd,onPreview:data=>starts.push(data.result)})
 const edit=(id,path,move_path)=>item({id,type:'fileChange',status:'completed',changes:[{path,kind:{type:'update',move_path},diff:'+hello'}]})
 item(previewTool('1','preview_start',{url:'http://localhost:5173',dir:cwd,stopKey:secret}))
 edit('a','games/orbit/src/game.js')
 item(previewTool('2','preview_start',{url:'http://127.0.0.1:5174/',dir,stopKey:secret}))
 edit('b','index.html')
 edit('c','games/orbit-plus/index.html')
 edit('d',resolve(dir,'src','ship.js'))
 resetTurn()
 edit('e','games/orbit/../style.css')
 edit('f','old.css','games/orbit/css/new.css')
 item(previewTool('3','preview_start',{url:'http://127.0.0.1:5174@invalid.test/',dir:cwd}))
 assert.deepEqual(of('preview').map(e=>[e.url,e.folder]),[['http://127.0.0.1:5173/','project/'],['http://127.0.0.1:5174/','orbit/']])
 assert.deepEqual(of('file').map(e=>e.previewPath),['games/orbit/src/game.js',null,null,'src/ship.js',null,'css/new.css'])
 assert.equal(starts.length,2)
 assert.equal(starts[1].stopKey,secret)
 assert.doesNotMatch(JSON.stringify(events),/private|stopKey|pretendSecret/)
})

test('worker focus and ship events carry safe, bounded structured data exactly once',()=>{
 const {feed,item,of,events}=session()
 feed('thread/started',{thread:{id:'child',parentThreadId:'main',agentNickname:'Scout'}})
 const rect={x:12,y:40,w:85,h:100}
 const focus=previewTool('f','preview_focus',{note:'\t Adjust\n\0HUD  ',rect:{...rect,private:secret}})
 item(focus,'child',false)
 item(focus,'child')
 item(focus,'child')
 item({...previewTool('css','preview_focus',{selector:' #meter ',note:' Tune\tcolor '}),type:'dynamicToolCall'})
 item(previewTool('invalid','preview_focus',{selector:'body',rect,note:'both'}))
 item(previewTool('bad','preview_focus',{rect:{...rect,h:0},note:'empty'}))
 assert.equal(of('focus').length,2)
 assert.deepEqual(of('focus')[0].rect,rect)
 assert.equal(of('focus')[0].note,'Adjust HUD')
 assert.equal(of('focus')[1].selector,'#meter')
 const errors=[{message:'Missing \n'+secret,source:'http://127.0.0.1:5173/private/game.js?token=secret',line:42,extra:secret}]
 const version={url:'http://127.0.0.1:5173/?demo=1',file:'C:\\private\\1-abcdef.png',clip:'/private/1-abcdef.webm',errors,focus:{selector:'#meter'},note:'  Meter\n\0is visible! '+'a '.repeat(45),data:secret}
 const ship=previewTool('s','preview_ship',version)
 item(ship,'child')
 item(ship,'child')
 item(previewTool('mismatch','preview_ship',{...version,clip:'2-abcdef.webm'}))
 item({...ship,id:'wrong',server:'another_server'})
 item({...ship,id:'failed',status:'failed'})
 item(previewTool('e','preview_errors',{errors,console:[secret]}))
 assert.equal(of('ship').length,1)
 assert.equal(of('shot').length,0)
 const v=of('ship')[0]
 assert.equal(v.id,of('focus')[0].id)
 assert.equal(v.file,'1-abcdef.png')
 assert.equal(v.clip,'1-abcdef.webm')
 assert.equal(v.url,'http://127.0.0.1:5173/')
 assert.deepEqual(v.focus,{selector:'#meter'})
 assert.equal(v.note,('Meter is visible! '+'a '.repeat(45)).slice(0,80).trim())
 assert.deepEqual(v.errors,[{message:'Missing [REDACTED]',source:'game.js',line:42}])
 assert.deepEqual(of('errors')[0].errors,v.errors)
 assert.doesNotMatch(JSON.stringify(events),/private|pretendSecret/)
})
