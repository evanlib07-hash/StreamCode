// The Style lab uses only sample events. No prompts go to a provider.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/agent-status-'))
const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/agent-status-qa')
if(output)mkdirSync(output,{recursive:true})
const errors=[]
const transport=()=>({async start(){},close(){},async call(method){
 if(method==='account/read')return {account:null}
 errors.push(method);throw Error('Unexpected RPC '+method)
}})
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'projects'),transport})
let chrome
try{
 await server.ready
 chrome=await browser()
 const page=await chrome.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
 page.setDefaultTimeout(8000)
 page.on('pageerror',error=>errors.push(error.message))
 page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))errors.push(r.url())})
 // Freeze the event clock while real CSS transitions keep playing.
 const start=Date.now(),at=seconds=>page.clock.setFixedTime(new Date(start+seconds*1000))
 await at(0)
 await page.goto(server.url+'/chat-styles')
 const q=s=>page.locator(s)
 const card=id=>q('.crew-card[data-agent="'+id+'"]')
 const example=q('#lab select')
 const shot=async name=>{if(output)await page.screenshot({path:join(output,name+'.png')})}
 await q('#streamMode').click()
 await card('test').waitFor()
 const identities=()=>q('.crew-card').evaluateAll(rows=>rows.map(row=>({
  id:row.dataset.agent,name:row.querySelector('.crew-who').textContent,
  color:getComputedStyle(row.querySelector('.crew-who')).color
 })))
 const original=await identities()
 assert.deepEqual(original.map(a=>a.name),['Codex','Nova','Echo'])
 assert.equal(await q('.crew-card[data-phase=done]').count(),3)
 await example.selectOption('followup')
 await q('.crew-card.crew-back[data-agent=camera]').waitFor()
 assert.match(await q('.work').last().textContent(),/Nova · back on it/)
 assert.deepEqual(await identities(),original)
 for(const [id,task] of [['camera','Tuning the drift camera'],['test','Checking the reverse view']]){
  const row=card(id)
  assert.equal(await row.locator('.crew-phase').textContent(),'back on it')
  assert.equal(await row.locator('.crew-file').textContent(),task)
  assert.match(await row.evaluate(el=>getComputedStyle(el).animationName),/crew-return/)
 }
 await shot('returning')
 await q('#swarmHard').click()
 await q('.swarm-chip').waitFor()
 assert.equal(await q('#conversation .user').count(),2)
 assert(await q('#swarmHard').isHidden())
 await at(22)
 await card('camera').locator('.crew-file').filter({hasText:'Waiting for the lead'}).waitFor()
 assert.match(await card('lead').locator('.crew-file').textContent(),/Thinking.*22s/)
 assert(!await q('.crew-back').count())
 await shot('waiting')

 await example.selectOption('rebuild')
 await q('.crew-card[data-phase=retired]').first().waitFor({state:'attached'})
 assert.equal(await q('.crew-card[data-phase=retired]').count(),2)
 for(const id of ['camera','test']){
  const row=card(id)
  assert.equal(await row.locator('.crew-phase').textContent(),'leaving')
  assert.equal(await row.evaluate(el=>getComputedStyle(el).animationName),'crew-retire')
 }
 if(output){
  const retiring=q('.crew-card[data-phase=retired]')
  await retiring.evaluateAll(rows=>rows.forEach(row=>{
   const fade=row.getAnimations().find(a=>a.animationName==='crew-retire')
   fade.pause();fade.currentTime=fade.effect.getTiming().duration*.55
  }))
  await shot('retiring')
  await retiring.evaluateAll(rows=>rows.forEach(row=>row.getAnimations().forEach(a=>a.play())))
 }
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.crew-card[data-phase=retired]')).opacity==='0')
 await at(24)
 await card('camera').waitFor({state:'detached'})
 assert.deepEqual((await identities()).map(a=>[a.id,a.name]),[['lead','Codex'],['track','Atlas'],['car','Geo']])
 assert.equal(await card('car').locator('.crew-file').textContent(),'Shaping the rear spoiler')
 assert.equal(await card('track').locator('.crew-file').textContent(),'Banking the turns')
 assert.match(await q('.work').last().textContent(),/Nova left the crew/)
 assert.equal(await q('#conversation .user').count(),2)
 assert.match(await q('#conversation').textContent(),/New crew for the 3D rebuild/)
 await shot('rebuild')
 assert.deepEqual(errors,[])
 console.log('Passed lab crew reuse, color and name continuity, task lines, Swarm hard, idle status, retirement animation and fresh 3D crew.')
}finally{
 await chrome?.close()
 await server.close()
}
