// Run after npm run replay. Pass --record [directory] for all six captures.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {browser} from './browser.mjs'

const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/styles')
if(output)mkdirSync(output,{recursive:true})
const b=await browser(),errors=[]
try{
 const p=await b.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
 p.setDefaultTimeout(5500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.context().setOffline(true)
 await p.goto(pathToFileURL('Stream Code Replay.html').href)
 const el=s=>p.locator(s),trigger=el('.lc-style')
 const current=()=>el('body').getAttribute('data-visualization')
 const nextFrame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 await el('.crew-card').first().waitFor()
 assert.equal(await current(),'terminal')
 await trigger.click()
 await p.keyboard.press('ArrowDown')
 await p.keyboard.press('Enter')
 assert.equal(await current(),'arcade')
 await p.reload()
 await el('.crew-card').first().waitFor()
 assert.equal(await current(),'arcade','Style did not persist on reload')
 await trigger.click()
 await p.keyboard.press('Escape')
 assert.equal(await trigger.getAttribute('aria-expanded'),'false')
 for(const name of ['Terminal','Arcade','Broadcast']){
  const style=name.toLowerCase()
  await trigger.click()
  await p.getByRole('menuitemradio',{name}).click()
  assert.equal(await current(),style)
  assert.equal(await el('.crew-bot').first().isVisible(),name==='Arcade')
  assert.equal(await el('.crew-ticker').isVisible(),name==='Broadcast')
  assert.equal(await el('.crew-card').count(),6)
  assert.equal(await el('.crew-stat b').first().innerText(),'6')
  await p.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[1280,720],[390,844],[320,600]]){
   await p.setViewportSize({width,height})
   await nextFrame()
   const overflow=await p.evaluate(()=>[...document.querySelectorAll('#lc-bar,.crew-cards,.crew-card,.crew-bar')]
    .filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.id||el.className))
   assert.deepEqual(overflow,[],name+' should fit at '+width+' px')
   assert(await el('.crew-card').first().isVisible())
   if(width===1280)assert(await el('.crew-cards').evaluate(x=>x.scrollHeight<=x.clientHeight+1),name+' should show all six agents at 720p')
   const animations=await el('.sc-layout').evaluate(x=>x.getAnimations({subtree:true}).map(a=>[a.effect.target.className,a.animationName||a.transitionProperty]))
   assert.deepEqual(animations,[],name+' should honor reduced motion at '+width+' px')
   if(output&&width!==320)await p.screenshot({path:join(output,style+'-'+width+'.png')})
  }
  await el('.crew-card').first().click()
  await el('.crew-log').waitFor()
  await p.keyboard.press('Escape')
  await el('.crew-cards').waitFor()
  await p.setViewportSize({width:1280,height:720})
 }
 assert.deepEqual(errors,[])
 console.log('Styles passed. Offline Terminal, Arcade and Broadcast, keyboard menu, persistence, reduced motion and 1280/390/320 px.',output||'')
}finally{await b.close()}
