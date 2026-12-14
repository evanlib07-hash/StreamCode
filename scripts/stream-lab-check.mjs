import {browser} from './browser.mjs'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const dir='media/stack'
mkdirSync(dir,{recursive:true})
mkdirSync('media/sidecar',{recursive:true})

// Sample a scaled frame. A blank canvas or an unloaded scene has no highlights.
function frameSignature(){
 const source=document.querySelector('.sc-media canvas')
 if(!source?.clientWidth||source.hidden||source.width<300)return 0
 const canvas=document.createElement('canvas')
 canvas.width=128;canvas.height=72
 const ctx=canvas.getContext('2d')
 ctx.drawImage(source,0,0,128,72)
 const {data}=ctx.getImageData(0,0,128,72)
 let lit=0,hash=0
 for(let i=0;i<data.length;i+=4){
  if(Math.max(data[i],data[i+1],data[i+2])>160)lit++
  hash=Math.imul(hash,31)+(data[i]<<16)+(data[i+1]<<8)+data[i+2]
 }
 return lit>150?hash:0
}

async function checkSidecar(p){
 const el=selector=>p.locator(selector)
 const value=()=>el('#lc-controls input').inputValue()
 const frame=()=>p.evaluate(frameSignature)
 const nextFrame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 await el('body[data-scene=sidecar] .sc-media canvas').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForFunction(frameSignature)
 await nextFrame()
 assert.equal(await el('.lc-side').textContent(),'Main')
 assert.equal(await el('.sc-layout').getAttribute('aria-label'),'Main')
 const metrics=await el('.crew-stat b').allTextContents()
 assert.equal(metrics[0],'6')
 assert.match(metrics[1],/^[0-9,]+$/)
 assert.match(metrics[2],/^≈\$[0-9]+\.[0-9]{2}$/)
 assert.equal(await value(),'576')
 assert.equal(await el('.lc-clock b').textContent(),'09:36')
 assert.equal(await el('.lc-speed').textContent(),'1×')
 assert.equal(await el('.crew-card[data-phase=active]').count(),6)
 assert.equal(await el('.lc-chapters [aria-current=step]').textContent(),'Race HUD')
 assert.equal(await el('.sc-badge span').textContent(),'Build 05')
 assert(!await el('select').isVisible())
 await p.screenshot({path:'media/sidecar/sidecar.png'})

 await el('.crew-card').first().click()
 await el('.crew-detail .crew-add').first().waitFor()
 await p.keyboard.press('Escape')
 assert(!await el('.crew-detail').isVisible())
 for(const effect of ['rain','boost']){
  const button=el('[data-a="'+effect+'"]')
  const before=await frame()
  await button.click()
  await nextFrame()
  assert.equal(await button.getAttribute('aria-pressed'),'true')
  assert.notEqual(await frame(),before,effect+' must change the paused game')
  await button.click()
  await nextFrame()
  assert.equal(await button.getAttribute('aria-pressed'),'false')
 }
 for(const [i,t] of [0,140,278,415,554].entries()){
  const button=el('.lc-chapters [data-chapter="'+i+'"]')
  const before=await frame()
  await button.click()
  await nextFrame()
  assert.equal(await value(),String(t))
  assert.equal(await button.getAttribute('aria-current'),'step')
  assert.equal(await el('.sc-badge span').textContent(),'Build 0'+(i+1))
  assert.notEqual(await frame(),before,'Chapter '+i+' must update the scene')
 }
 await el('.lc-toggle').click()
 await p.waitForFunction(()=>document.querySelector('#lc-controls input').valueAsNumber>554)
 await el('.lc-toggle').click()
 await el('.sc-mini').click()
 await el('body > .sc-floating canvas').waitFor()
 await el('.viz-stack .st-pane').first().waitFor()
 await el('.sc-mini').click()
 await el('.sc-layout .sc-game canvas').waitFor()
 assert.equal(await el('.sc-floating').count(),0)
 for(const [width,height] of [[1280,720],[586,620],[390,844],[320,600]]){
  await p.setViewportSize({width,height})
  await nextFrame()
  await p.waitForFunction(frameSignature)
  const overflow=await p.evaluate(()=>[...document.querySelectorAll('#lc-controls,#lc-bar,.crew-cards,.replay-actions')]
   .filter(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2).map(el=>el.id||el.className))
  assert.deepEqual(overflow,[],'Main overflow at '+width)
  assert(await el('.lc-split').isVisible())
  assert(await el('.replay-messages').isVisible())
  assert(await el('[data-a=boost]').isVisible())
 }
 await p.setViewportSize({width:1440,height:900})
 await el('.lc-split').click()
 await el('#lc-controls select').selectOption('335')
}

const b=await browser()
try{
 // Reduced motion starts the replay paused at the exact reference frame.
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message.slice(0,110));console.log(e.message.slice(0,150))})
 p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url().slice(0,100))})
 await p.context().setOffline(true)
 p.setDefaultTimeout(3500)
 await p.goto(pathToFileURL('Sidecar.html').href)
 await checkSidecar(p)
 await p.locator('.lc-art').waitFor()
 assert.equal(await p.locator('[data-view]').count(),0)
 assert.equal(await p.locator('.st-pane:has(.st-source)').count(),6)
 await p.locator('#splitter').focus()
 const size=async()=> (await p.locator('#lc-lines').boundingBox()).width
 const initial=await size()
 await p.keyboard.press('ArrowRight')
 assert((await size())>initial)
 await p.keyboard.press('Enter')
 assert.equal(await p.locator('body').getAttribute('data-scene'),'stack')
 const key='stack'
 for(const [width,height] of [[1440,900],[1280,720],[1080,760],[586,620],[390,844]]){
  await p.setViewportSize({width,height})
  {
   await p.waitForTimeout(160)
   const status=await p.evaluate(()=>{
    const scope=document.querySelector('.lc-art'),items=new Set([...scope.querySelectorAll('[data-unit]')].map(e=>e.dataset.unit))
    const over=[...document.querySelectorAll('.lc-metrics,.lc-stagebar,.lc-header,.lc-feed,#lc-controls,.lc-art')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.id)
    return [items.size,over,document.querySelector('.lc-count strong').textContent]
   })
   if(status[0]<6||status[1].length||status[2]!=='6')errors.push({width,key,status})
   if([1440,390].includes(width))await p.screenshot({path:dir+'/'+key+(width===390?'-phone':'')+'.png'})
   if(width===1440){
    await p.locator('.lc-art [data-unit]').first().click({timeout:1300}).catch(e=>errors.push(key+' click '+e.message.slice(0,90)))
    if(!await p.locator('.lc-detail').isVisible())errors.push(key+' focus')
    else {
     await p.screenshot({path:dir+'/detail.png'})
     await p.keyboard.press('Escape')
     assert(!await p.locator('.lc-detail').isVisible())
    }
   }
  }
 }
 await p.setViewportSize({width:1360,height:768})
 await p.locator('.lc-focus').click()
 assert(!await p.locator('.lc-chat').isVisible())
 for(const [value,count,failed] of [[22,1,0],[501,6,1],[582,6,0],[717,6,0]]){
  await p.locator('select').selectOption(String(value))
  if(Number(await p.locator('.lc-count strong').innerText())!==count)errors.push('count at '+value)
  if(Number(await p.locator('.lc-run.bad:visible').count())!==failed)errors.push('build at '+value)
  assert.equal(await p.locator('.viz-stack [data-unit]').count(),count)
  if(value===22)await p.screenshot({path:dir+'/solo.png'})
 }
 console.log(JSON.stringify(errors).slice(0,1200))
 assert.deepEqual(errors,[])
 console.log('Passed offline Main and Stack. Checked game pixels, effects, chapters, floating preview, agent focus, failed build and recovery.')
}finally{await b.close()}
