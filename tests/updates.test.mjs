import test from 'node:test'
import assert from 'node:assert/strict'
import {checkForUpdate} from '../adapters/updates.mjs'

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
