import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {dataDir,dataPath,migrationSource} from '../adapters/data.mjs'
import {serveStudio} from '../studio.mjs'

function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'stream-code-upgrade-'))
 t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:3}))
 const old=join(root,'Larp Code'),local=join(root,'Stream Code')
 mkdirSync(join(old,'Studio'),{recursive:true})
 return {root,old,local,env:{LOCALAPPDATA:root}}
}

test('first launch copies models, settings, previews, chats and games without editing originals',t=>{
 const {old,local,env}=fixture(t)
 const game=join('Projects','Cloud Run')
 const projects=[{id:'a',path:join(old,game)},{id:'b',path:join(old,'Projects backup','City')}]
 const sessions=[{project:'a',draft:'resume '+projects[0].path,unsent:[{text:'queued'}]}]
 const files=[
  [game,'index.html'],['speech-models','model.onnx'],['WebView2','prefs'],
  ['previews','1234-abcdef.webm'],['tools','cli']
 ]
 for(const [folder,name] of [...files,['previews/.capture-test','temp']]){
  mkdirSync(join(old,folder),{recursive:true})
  writeFileSync(join(old,folder,name),name)
 }
 const chat=join('Studio','chats.json'),original=JSON.stringify({projects,sessions})
 writeFileSync(join(old,chat),original)
 for(const name of ['launch.lock','launcher.json'])writeFileSync(join(old,name),'stale')
 assert.equal(dataPath(env),local)
 assert.equal(migrationSource(env),old)
 assert.equal(existsSync(local),false)
 assert.equal(dataDir(env),local)
 assert.equal(migrationSource(env),null)
 for(const [folder,name] of files){
  for(const root of [old,local])assert.equal(readFileSync(join(root,folder,name),'utf8'),name)
 }
 for(const name of ['launch.lock','launcher.json','previews/.capture-test']){
  assert.equal(existsSync(join(old,name)),true)
  assert.equal(existsSync(join(local,name)),false)
 }
 assert.equal(readFileSync(join(old,chat),'utf8'),original)
 assert.deepEqual(JSON.parse(readFileSync(join(local,chat),'utf8')),{
  projects:[{id:'a',path:join(local,game)},projects[1]],sessions
 })
 writeFileSync(join(local,chat),'newer')
 assert.equal(readFileSync(join(dataDir(env),chat),'utf8'),'newer')
 assert.equal(readFileSync(join(old,chat),'utf8'),original)
})

test('even an empty destination blocks migration, isolated directories never import personal data',t=>{
 const {root,old,local,env}=fixture(t)
 writeFileSync(join(old,'prefs'),'old')
 const isolated=join(root,'isolated')
 assert.equal(dataDir({...env,STREAMCODE_TEST_DIR:isolated,LARP_TEST_DIR:old}),isolated)
 assert.equal(dataDir({...env,LARP_TEST_DIR:isolated}),isolated)
 assert.ok(!existsSync(local)&&!existsSync(isolated))
 mkdirSync(local)
 assert.equal(dataDir(env),local)
 assert.deepEqual(readdirSync(local),[])
})

test('failed import preserves source and leaves no partial destination, so the next launch can retry',t=>{
 const {root,old,local,env}=fixture(t)
 const db=join(old,'Studio','chats.json')
 writeFileSync(db,'{')
 assert.throws(()=>dataDir(env),/Could not copy/)
 assert.equal(readFileSync(db,'utf8'),'{')
 assert.deepEqual(readdirSync(root),['Larp Code'])
 writeFileSync(db,'{"projects":[],"sessions":[]}')
 assert.equal(dataDir(env),local)
 assert.ok(existsSync(join(local,'Studio','chats.json')))
})

test('Studio starts in the copied project and saves the recovered draft in the new history only',async t=>{
 const {env,old,local}=fixture(t)
 const original=process.env
 process.env={...original,...env,STREAMCODE_TEST_DIR:'',LARP_TEST_DIR:''}
 t.after(()=>{process.env=original})
 const game=join('Projects','Arcade'),chat=join('Studio','chats.json')
 mkdirSync(join(old,game),{recursive:true})
 const history=JSON.stringify({
  projects:[{id:'a',path:join(old,game)}],
  sessions:[{id:'b',project:'a',status:'idle',mode:'read',messages:[],events:[],draft:'Add a scoreboard'}]
 })
 writeFileSync(join(old,chat),history)
 let cwd
 const studio=await serveStudio({transport:options=>{
  cwd=options.cwd
  return {start(){},async call(){return {account:null}},close(){}}
 }})
 try{
  await studio.ready
  assert.equal(cwd,join(local,game))
 }finally{await studio.close()}
 const [saved]=JSON.parse(readFileSync(join(local,chat),'utf8')).sessions
 assert.equal(saved.mode,'read')
 assert.equal(saved.unsent[0].text,'Add a scoreboard')
 assert.equal(readFileSync(join(old,chat),'utf8'),history)
})
