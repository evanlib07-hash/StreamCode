// Real Studio, preview bridge and fit transform with a local agent transport.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {previewStart} from '../adapters/preview.mjs'
import {browser} from './browser.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/overlay-check-'))
process.env.STREAMCODE_TEST_DIR=root
const record=process.argv.indexOf('--record')
const output=record<0?null:resolve(process.argv[record+1]||'.tmp/overlay')
if(output)mkdirSync(output,{recursive:true})
let notify,chrome,studio,game
function transport({onNotification}){
 notify=onNotification
 return {async start(){},close(){},async call(method,p){
  if(method==='account/read')return {account:{type:'chatgpt'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:[{id:'test',model:'test',displayName:'Test',isDefault:true}]}
  if(method==='thread/start')return {thread:{id:'lead'},modelProvider:'openai',approvalPolicy:p.approvalPolicy,
   approvalsReviewer:p.approvalsReviewer,sandbox:{type:'workspaceWrite'}}
  if(method==='turn/start'){
   const turn={id:'pass'}
   notify('turn/started',{threadId:'lead',turn})
   return {turn}
  }
  throw Error('Unexpected method '+method)
 }}
}
try{
 const projectsDir=join(root,'projects'),project=join(projectsDir,'Playground')
 mkdirSync(project,{recursive:true})
 const file=join(project,'index.html')
 const html=readFileSync('scripts/fixtures/outline/index.html','utf8')
 writeFileSync(file,html.replace('</body>',`<style>
  body{width:1360px;height:760px}
  #panel{left:510px;top:450px}
 </style><script>
  window.streamcodeDemo=()=>()=>{}
  window.streamcode.mark('kart',{x:440,y:85,w:240,h:150},document.querySelector('canvas'))
 </script></body>`))
 studio=await serveStudio({home:join(root,'data'),projectsDir,transport})
 await studio.ready
 game=await previewStart(project,0)
 chrome=await browser()
 const page=await chrome.newPage({viewport:{width:1360,height:840}})
 page.setDefaultTimeout(9000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const q=selector=>page.locator(selector)
 const capture=async name=>{if(output)await page.screenshot({path:join(output,name+'.png')})}
 await page.goto(studio.url)
 await q('#account.ready').waitFor({state:'attached'})
 await q('#prompt').fill('Create a game with a moon and stars')
 await q('#prompt').press('Enter')
 await q('#stop').waitFor()
 let seq=0
 const item=(threadId,fields)=>notify('item/completed',{threadId,item:{id:'o'+(++seq),status:'completed',...fields}})
 const tool=(id,tool,structuredContent)=>item(id,{type:'mcpToolCall',server:'larp_preview',tool,result:{structuredContent}})
 const focus=(id,selector,note,style='auto')=>tool(id,'preview_focus',{selector,note,style})
 const users=['Nova','Atlas']
 const ids={},colors={}
 for(const name of users){
  notify('thread/started',{thread:{id:name,parentThreadId:'lead',agentNickname:name,agentRole:'Designer'}})
  const row=q('.crew-card').filter({hasText:name})
  ids[name]=await row.getAttribute('data-agent')
  colors[name]=await row.evaluate(el=>el.style.getPropertyValue('--crew-ink'))
 }
 const ring=id=>q('.sc-focus[data-agent="'+ids[id]+'"]')
 const cursor=id=>q('.sc-avatar[data-agent="'+ids[id]+'"] .sc-cursor')
 const {url,dir,stopKey}=game
 tool('lead','preview_start',{url,dir,stopKey})
 item('Nova',{type:'fileChange',changes:[{path:file,kind:{type:'update'},diff:'@@\n+<div id="panel">Score</div>'}]})
 const iframe=q('.sc-media iframe')
 await iframe.contentFrame().locator('#panel').waitFor()
 const frame=page.frames().find(f=>f.url().startsWith(url))
 await frame.waitForFunction(()=>streamcode.scale<1&&window.destination===0)
 async function aligned(id,selector,style){
  // Theme and Build transitions reset fit to 1 before the next layout.
  // Wait for the fixture's actual backing size before taking a measurement.
  await frame.waitForFunction(()=>innerWidth===1360&&innerHeight===760&&streamcode.scale<1)
  const target=await frame.locator(selector).evaluate(el=>{
   const box=el.getBoundingClientRect()
   return {x:box.x/innerWidth,y:box.y/innerHeight,width:box.width/innerWidth,height:box.height/innerHeight}
  })
  await page.waitForFunction(({id,target,style})=>{
   const ring=document.querySelector('.sc-focus[data-agent="'+id+'"][data-style="'+style+'"]')
   if(!ring)return false
   const box=ring.getBoundingClientRect(),pane=document.querySelector('.sc-media iframe').getBoundingClientRect()
   return Math.abs(target.x*pane.width+pane.x-box.x)<2&&Math.abs(target.y*pane.height+pane.y-box.y)<2&&
    Math.abs(target.width*pane.width-box.width)<2&&Math.abs(target.height*pane.height-box.height)<2
  },{id:ids[id],target,style})
 }
 async function theme(name){
  await q('.lc-style').click()
  await page.getByRole('menuitemradio',{name}).click()
 }
 // Inspect the actual composited rings in the middle third of their left
 // edges, away from either agent's tag. Ellipse corners should stay empty.
 async function painted(id,agents,ellipse=false){
  const box=await ring(id).boundingBox(),pad=8
  const png=await page.screenshot({clip:{x:box.x-pad,y:box.y+1,width:box.width+pad,height:box.height-2}})
  const matches=await page.evaluate(async({src,inks,pad})=>{
   const image=new Image()
   image.src=src
   await image.decode()
   const c=document.createElement('canvas'),w=c.width=image.width,h=c.height=image.height
   const ctx=c.getContext('2d')
   ctx.drawImage(image,0,0)
   const pixels=ctx.getImageData(0,0,w,h).data
   return inks.map(color=>{
    const rgb=color.slice(1).match(/../g).map(s=>parseInt(s,16))
    let edge=0,corner=0
    for(let y=0;y<h;y++)for(let x=0;x<pad+6;x++){
     const i=(y*w+x)*4
     if(rgb.every((value,k)=>Math.abs(pixels[i+k]-value)<20)){
      if(y>h/3&&y<h*2/3)edge++
      if(x>=pad&&y<4)corner++
     }
    }
    return {edge,corner}
   })
  },{src:'data:image/png;base64,'+png.toString('base64'),inks:agents.map(a=>colors[a]),pad})
  for(const [i,{edge,corner}] of matches.entries()){
   assert(edge>=5,'Missing '+agents[i]+' ring '+JSON.stringify(matches))
   if(ellipse)assert.equal(corner,0,'Ellipse leaked into empty corners')
  }
 }
 await theme('Arcade')
 focus('Nova','#panel','Adding a score')
 focus('Atlas','#panel','Checking the score')
 for(const name of users){
  await aligned(name,'#panel','box')
  assert.equal(await cursor(name).evaluate(el=>getComputedStyle(el).getPropertyValue('--sc-ink')),colors[name])
 }
 await cursor('Nova').filter({hasText:'Adding a score'}).waitFor()
 const labels=await q('.sc-focus span').evaluateAll(tags=>tags.map(t=>t.getBoundingClientRect().top))
 assert(Math.abs(labels[0]-labels[1])>=16,'Coincident names overlap')
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.waitForFunction(()=>!document.querySelector('.sc-presence').getAnimations({subtree:true}).length)
 await painted('Nova',users)
 await capture('nested-arcade')
 focus('Atlas','#gone','Finding the missing pickup')
 await q('.sc-avatar[data-agent="'+ids.Atlas+'"] .sc-cursor[data-edge="←"]').waitFor()
 assert(Math.abs((await cursor('Atlas').boundingBox()).x-(await iframe.boundingBox()).x)<5)
 assert(await ring('Atlas').isHidden())
 focus('Nova','3d:kart','Tuning the drift camera','outline')
 await q('.sc-focus[data-style=ellipse]').waitFor()
 await painted('Nova',['Nova'],true)
 await capture('edge-ellipse')
 focus('Atlas','#moon','Lighting the moon')
 focus('Nova','2d:moon','Drawing a second moon')
 await aligned('Atlas','#moon','outline')
 await q('.sc-focus[data-style=outline]').nth(1).waitFor()
 const start=await ring('Nova').boundingBox()
 await frame.evaluate(()=>{window.destination=118})
 await page.waitForFunction(({id,start})=>document.querySelector('.sc-focus[data-agent="'+id+'"]').getBoundingClientRect().x>start.x+45,{id:ids.Nova,start})
 await page.keyboard.press('Control+Shift+s')
 await q('body.stream-safe').waitFor()
 await ring('Nova').filter({hasText:'Nova'}).waitFor()
 assert.doesNotMatch(await q('.sc-presence').innerHTML(),/2d:moon|#moon|index\.html/)
 await theme('Broadcast')
 await q('.ft-full').click()
 await q('body.full-talk[data-segment=build]').waitFor()
 await page.setViewportSize({width:1120,height:720})
 await frame.waitForFunction(()=>streamcode.scale<.86&&innerWidth>=1360)
 await aligned('Atlas','#moon','outline')
 assert.equal(await frame.locator('#moon').evaluate(el=>el.getAnimations().length),0)
 await capture('safe-build')
 tool('Atlas','preview_test',{action:'start',note:'Testing the moon jump'})
 await cursor('Atlas').filter({hasText:'Testing the moon jump'}).waitFor()
 assert.match(await cursor('Atlas').innerText(),/Atlas · testing/i)
 assert.match(await ring('Atlas').innerText(),/Atlas · testing/i)
 await capture('safe-testing')
 tool('Atlas','preview_test',{action:'stop'})
 await cursor('Atlas').filter({hasText:'Lighting the moon'}).waitFor()
 assert.doesNotMatch(await ring('Atlas').innerText(),/testing/i)
 focus('Atlas','#moon','Moving the moon','box')
 await aligned('Atlas','#moon','box')
 await frame.waitForFunction(()=>!document.querySelector('[data-larp-outline]'))
 assert.equal(await ring('Atlas').evaluate(el=>getComputedStyle(el,'::before').borderWidth),'2px')
 const collab=(tool,status)=>item('lead',{type:'collabAgentToolCall',tool,receiverThreadIds:['Nova'],agentsStates:{Nova:{status}}})
 collab('wait','completed')
 await cursor('Nova').waitFor({state:'detached'})
 collab('followupTask','running')
 await cursor('Nova').filter({hasText:'back on it'}).waitFor()
 assert.equal(await cursor('Nova').evaluate(el=>getComputedStyle(el).getPropertyValue('--sc-ink')),colors.Nova)
 collab('closeAgent','shutdown')
 await cursor('Nova').waitFor({state:'detached'})
 assert.deepEqual(errors,[])
 console.log('Passed fitted overlay, nested colors, edge arrow, WebGL ellipse, moving sprite, Stream safe, reduced motion, Full talk Build, testing, return and retirement.')
}catch(error){
 const page=chrome?.contexts()[0]?.pages()[0]
 if(page){
  if(output)await page.screenshot({path:join(output,'failure.png')})
  console.error(await page.locator('.sc-presence').innerHTML({timeout:1000}).catch(()=>String(error)))
 }
 throw error
}finally{
 await chrome?.close()
 game?.close()
 await studio?.close()
 rmSync(root,{recursive:true,force:true,maxRetries:3})
}
