// Exercise the real composer against a synthetic catalog. --record [directory]
// captures each stop at desktop and phone sizes without submitting a prompt.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'

const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/effort')
if(output)mkdirSync(output,{recursive:true})
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/effort-check-'))
const levels=['none','minimal','low','medium','high','xhigh','max','ultra']
const labels=['None','Min','Low','Med','High','XHigh','Max','Ultra']
const model=(name,values)=>({model:name,displayName:name,defaultReasoningEffort:values[0],
 supportedReasoningEfforts:values.map(reasoningEffort=>({reasoningEffort}))})
const catalog=[{...model('GPT-6.2-Sol',levels),isDefault:true,serviceTiers:[{id:'priority'}]},model('Compact',['low','medium','high']),model('Fixed',['low']),model('Automatic',[])]
const errors=[]
function transport(){
 return {async start(){},close(){},async call(method){
  if(method==='account/read')return {account:{type:'chatgpt',planType:'plus'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:catalog}
  throw Error('Unexpected call '+method)
 }}
}
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'projects'),transport,
 claudeChat:async()=>{throw Error('Unexpected Claude turn')},
 loadClaudeModels:async()=>[
  {id:'default',name:'Default',efforts:['low','high','max'],fast:true},
  {id:'limited',name:'Limited',efforts:['low']}
 ]
})
let b
try{
 await server.ready
 b=await browser()
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const p=await b.newPage({viewport,reducedMotion:'no-preference'})
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(!r.ok())errors.push(r.status()+' '+r.url())})
  await p.goto(server.url+'/?stream='+(viewport.width>734?'1':'0'))
  const el=s=>p.locator(s),trigger=el('#modelPick'),slider=el('.mp-slider')
  await trigger.filter({hasText:catalog[0].model}).click()
  await p.keyboard.press('Tab')
  assert(await slider.evaluate(s=>s===document.activeElement))
  const pop=await el('.model-pop').boundingBox()
  assert(pop.x>=0&&pop.x+pop.width<=viewport.width&&pop.y>=0&&pop.y+pop.height<=viewport.height)
  const colors=new Set(),triggerColors=new Set()
  for(const [i,value] of levels.entries()){
   if(i)await p.keyboard.press('ArrowRight')
   assert.equal(await el('#effort').inputValue(),value)
   assert.equal(await slider.getAttribute('aria-valuetext'),labels[i])
   assert.equal(await el('.mp-level').innerText(),labels[i])
   assert.equal(await el('.mp-current').innerText(),labels[i])
   await p.waitForFunction(()=>!['.mp-knob','.mp-level','.mp-current span'].some(s=>document.querySelector(s).getAnimations().length))
   const css=await p.evaluate(()=>{
    const style=s=>getComputedStyle(document.querySelector(s))
    const center=s=>{const r=document.querySelector(s).getBoundingClientRect();return r.x+r.width/2}
    const dot='.mp-dot:nth-of-type('+(Number(document.querySelector('.mp-slider').ariaValueNow)+1)+')'
    return {knob:style('.mp-knob').backgroundColor,label:style('.mp-current').color,trigger:style('.mp-level').color,
     gradient:style('.mp-fill').backgroundImage,pulse:style('.mp-fill').animationName,
     delta:Math.abs(center(dot)-center('.mp-knob'))}
   })
   assert.equal(css.label,css.knob)
   assert(css.delta<1,'Knob should be centered on the selected stop')
   assert(css.gradient.startsWith('linear-gradient('))
   assert.equal(css.pulse,i===levels.length-1?'mp-pulse':'none')
   colors.add(css.knob);triggerColors.add(css.trigger)
   if(output)await p.screenshot({path:join(output,viewport.width+'-'+value+'.png')})
  }
  assert.equal(colors.size,levels.length)
  assert.equal(triggerColors.size,levels.length)
  const fast=el('.mp-fast')
  await fast.click()
  assert.equal(await fast.getAttribute('aria-pressed'),'true')
  const switcher=el('.mp-rail')
  await switcher.getByRole('button',{name:'Claude Code'}).click()
  await slider.waitFor()
  assert.equal(await fast.getAttribute('aria-pressed'),'false')
  await slider.press('End')
  assert.equal(await el('#effort').inputValue(),'max')
  await fast.click()
  await el('.mp-row').filter({hasText:'Limited'}).click()
  assert.equal(await trigger.getAttribute('aria-expanded'),'true')
  await fast.waitFor({state:'hidden'})
  await slider.press('End')
  assert.equal(await el('#effort').inputValue(),'low')
  await switcher.getByRole('button',{name:'Codex'}).click()
  assert.equal(await fast.getAttribute('aria-pressed'),'true')
  assert.equal(await el('#effort').inputValue(),'ultra')
  await p.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await el('.mp-fill').evaluate(e=>getComputedStyle(e).animationName),'none')
  await slider.press('Home')
  await slider.press('ArrowUp')
  assert.equal(await el('#effort').inputValue(),'minimal')
  await slider.press('End')
  await slider.press('ArrowDown')
  assert.equal(await el('#effort').inputValue(),'max')
  await el('.mp-dot[aria-label="Med"]').click()
  assert.equal(await el('#effort').inputValue(),'medium')
  const r=await el('.mp-track').boundingBox(),y=r.y+r.height/2
  await p.mouse.move(r.x+1,y)
  await p.mouse.down()
  await p.mouse.move(r.x+r.width-1,y,{steps:14})
  await p.mouse.up()
  assert.equal(await el('#effort').inputValue(),'ultra')
  for(const choice of catalog.slice(1)){
   await el('.mp-row').filter({hasText:choice.displayName}).click()
   assert.equal(await trigger.getAttribute('aria-expanded'),'true')
   const count=choice.supportedReasoningEfforts.length
   assert.equal(await slider.isVisible(),!!count)
   assert.equal(await el('.mp-level').isVisible(),!!count)
   if(count){
    assert.equal(await el('.mp-dot').count(),count)
    await slider.press('End')
    assert.equal(await el('#effort').inputValue(),choice.supportedReasoningEfforts.at(-1).reasoningEffort)
   }
  }
  await p.keyboard.press('Escape')
  await el('.model-pop').waitFor({state:'hidden'})
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('Effort passed. Eight levels at 1440 and 390 px, dot clicks, dragging, keyboard, reduced motion and model-specific stops.',output||'')
}catch(error){
 if(errors.length)console.error('Effort fixture errors',errors)
 throw error
}finally{await b?.close();server.close()}
