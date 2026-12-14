import {browser} from './browser.mjs'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const dir='media/stack'
mkdirSync(dir,{recursive:true})
const b=await browser()
try{
 const p=await b.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message.slice(0,110));console.log(e.message.slice(0,150))})
 p.on('request',r=>{if(/^http/.test(r.url()))errors.push(r.url().slice(0,100))})
 await p.context().setOffline(true)
 p.setDefaultTimeout(3500)
 await p.goto(pathToFileURL('Stack.html').href)
 await p.locator('.lc-art').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 await p.locator('.lc-toggle').click()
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
 console.log('Passed Stack offline, replay controls, agent focus, build and recovery across five viewports.')
}finally{await b.close()}
