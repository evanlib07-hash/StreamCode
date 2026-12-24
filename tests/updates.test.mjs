import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash,generateKeyPairSync,sign} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {checkForUpdate,createUpdater,installers,signedRelease} from '../adapters/updates.mjs'

const releases={macos:'2.10.0',windows:'2.9.0'}
const mac={installedVersion:'2.9.1',platform:'darwin',arch:'arm64'}
const win={installedVersion:'2.8.5',platform:'win32',arch:'x64'}
const fetchRelease=async()=>Response.json(releases)

test('update checks compare versions numerically and offer the platform installer',async()=>{
 const darwin=await checkForUpdate({...mac,fetchRelease:async(url,options)=>{
  assert.equal(url.href,'https://stream-code-one.vercel.app/landing/releases.json')
  assert.equal(options.redirect,'error')
  return fetchRelease()
 }})
 assert.deepEqual(darwin,{status:'available',installedVersion:'2.9.1',latestVersion:'2.10.0',
  url:'https://stream-code-one.vercel.app/install/Stream%20Code%20for%20macOS.dmg'})

 const windows=await checkForUpdate({...win,fetchRelease})
 assert.equal(windows.latestVersion,'2.9.0')
 assert.equal(windows.url,'https://stream-code-one.vercel.app/install/Stream%20Code%20Setup.exe')
})

test('update checks do not offer downgrades or installers for unsupported systems',async()=>{
 for(const installedVersion of ['2.9.0','3.0.0']){
  assert.deepEqual(await checkForUpdate({...win,installedVersion,fetchRelease}),{status:'current',installedVersion})
 }
 const unsupported=await checkForUpdate({...win,arch:'arm64',fetchRelease:()=>assert.fail('Unsupported systems should not contact the feed')})
 assert.equal(unsupported.status,'unsupported')
})

test('unavailable and malformed release metadata are rejected',async()=>{
 await assert.rejects(checkForUpdate({...mac,fetchRelease:async()=>new Response('',{status:503})}),/could not be reached/)
 await assert.rejects(checkForUpdate({...mac,fetchRelease:async()=>Response.json({macos:'latest'})}),/could not be verified/)
})

const keys=generateKeyPairSync('ed25519')
const publicKey=keys.publicKey.export({type:'spki',format:'der'}).toString('base64')
const installer=Buffer.from('new installer')
function published(data=installer,version='2.9.0'){
 const signed=JSON.stringify({windows:{version,sha256:createHash('sha256').update(data).digest('hex'),size:data.length}})
 return {windows:version,signed,signature:sign(null,Buffer.from(signed),keys.privateKey).toString('base64')}
}

test('only releases signed with the maintainer key are accepted',()=>{
 const release=published()
 assert.equal(signedRelease(release,'windows',publicKey).version,'2.9.0')
 const forged={...release,signed:release.signed.replace('2.9.0','9.9.9')}
 for(const bad of [forged,{windows:'2.9.0'},null,{...release,signature:''}])assert.throws(()=>signedRelease(bad,'windows',publicKey),/could not be verified/)
 assert.throws(()=>signedRelease(release,'windows'),/could not be verified/)
})

function fixture(t,{releases=published(),body=installer,busy=()=>false}={}){
 const folder=mkdtempSync(join(tmpdir(),'stream-code-update-')),jobs=[]
 t.after(()=>rmSync(folder,{recursive:true,force:true}))
 let quit=0
 const options={installedVersion:'2.8.5',root:'C:\\app',folder,platform:'win32',publicKey,busy,quit:()=>quit++,
  launch:async(helper,job)=>jobs.push(JSON.parse(readFileSync(job,'utf8'))),
  fetchRelease:async url=>url.pathname.endsWith('.json')?Response.json(releases):new Response(body)}
 const updater=createUpdater(options)
 const settled=async()=>{while(['downloading','preparing'].includes(updater.status().phase))await new Promise(done=>setTimeout(done,5));return updater.status()}
 return {folder,jobs,options,updater,settled,quits:()=>quit}
}

test('one click downloads, verifies and hands over the update before the server quits',async t=>{
 const {jobs,updater,settled,quits}=fixture(t)
 updater.start();updater.start()
 assert.equal((await settled()).phase,'restarting')
 assert.equal(jobs.length,1)
 assert.equal(jobs[0].version,'2.9.0');assert.equal(jobs[0].pid,process.pid)
 assert.deepEqual(readFileSync(jobs[0].file),installer)
 assert.equal(quits(),0)
 await new Promise(done=>setTimeout(done,900))
 assert.equal(quits(),1)
})

test('altered, unsigned and older updates never run, and a running task blocks the restart',async t=>{
 for(const [setup,message] of [[{body:Buffer.from('bad installer')},/could not be verified/],[{body:Buffer.from('much longer than signed')},/could not be downloaded/],
  [{releases:{windows:'2.9.0'}},/could not be verified/],[{releases:published(installer,'2.8.5')},/up to date/]]){
  const {jobs,updater,settled}=fixture(t,setup)
  updater.start()
  const state=await settled()
  assert.equal(state.phase,'failed');assert.match(state.error,message)
  assert.deepEqual(jobs,[])
 }
 let running=true
 const {jobs,updater,settled}=fixture(t,{busy:()=>running})
 assert.throws(()=>updater.start(),/Finish or stop/)
 running=false;updater.start();running=true
 assert.match((await settled()).error,/Finish or stop/)
 assert.deepEqual(jobs,[])
})

test('a failed install is reported once after the app reopens',t=>{
 const {folder,options}=fixture(t)
 writeFileSync(join(folder,'result.json'),JSON.stringify({version:'2.9.0',ok:false}))
 assert.equal(createUpdater(options).status().phase,'failed')
 assert.equal(createUpdater(options).status().phase,'idle')
})

test('the published release list matches the installers in this repository',()=>{
 const root=fileURLToPath(new URL('..',import.meta.url))
 const list=JSON.parse(readFileSync(join(root,'landing','releases.json'),'utf8'))
 for(const {key,path} of Object.values(installers)){
  const release=signedRelease(list,key),data=readFileSync(join(root,decodeURIComponent(path)))
  assert.equal(list[key],release.version)
  assert.equal(release.size,data.length)
  assert.equal(release.sha256,createHash('sha256').update(data).digest('hex'))
 }
})
