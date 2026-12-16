// Exercise the real Studio renderer and preview using local fixtures only.
// Pass --record to refresh the two sanitized screenshots in docs/private-info/.
import assert from 'node:assert/strict'
import {cpSync,mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {previewStart} from '../adapters/preview.mjs'
import {browser} from './browser.mjs'

mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/private-check-'))
process.env.STREAMCODE_TEST_DIR=root
const out=process.argv.includes('--record')?resolve('docs/private-info'):root
mkdirSync(out,{recursive:true})
const project=join(root,'Projects','Playground','StarRun')
cpSync('tests/fixtures/preview-video/orbit',project,{recursive:true})
writeFileSync(join(project,'stars.css'),':root{--build:3}')

const key='sk-proj-StageOnly88A1b2c3D4',email='pilot@example.test'
const card='4242 4242 4242 4242',ip='203.0.113.42'
const values=[key,email,card,ip]
const draft=['Test the star shop with this fixture.','API key   '+key,'Email   '+email,'Card   '+card,'Host   '+ip].join('\n')
const sent=[]
let notify
function transport({onNotification}){
 notify=onNotification
 return {async start(){},close(){},async call(method,p){
  switch(method){
   case 'account/read':return {account:{type:'chatgpt',planType:'plus'}}
   case 'account/rateLimits/read':return {}
   case 'model/list':return {data:[{model:'fixture',displayName:'Test',isDefault:true}]}
   case 'thread/start':return {thread:{id:'one'},modelProvider:'openai',approvalPolicy:p.approvalPolicy,
    approvalsReviewer:p.approvalsReviewer,sandbox:{type:'workspaceWrite'}}
   case 'turn/start':{
    sent.push(p.input[0].text)
    const turn={id:String(sent.length)}
    notify('turn/started',{threadId:p.threadId,turn})
    return {turn}
   }
   default:throw Error('Unexpected method '+method)
  }
 }}
}

// Prove that every cover actually paints at the expected location and that
// suppressing the native and mirrored secret glyphs changes zero pixels.
async function checkPixels(page,count=values.length){
 const field=page.locator('#prompt')
 // ResizeObserver places the mirror after a layout switch. Take the geometry
 // and the comparison frames from that same settled layout.
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const rects=await page.evaluate(()=>{
  const box=document.querySelector('#prompt').getBoundingClientRect()
  return [...document.querySelectorAll('#compose .pv-cover')].map(cover=>
   [...cover.getClientRects()].map(r=>[r.left-box.left,r.top-box.top,r.width,r.height]))
 })
 assert.equal(rects.length,count)
 assert.equal(await field.evaluate(el=>getComputedStyle(el).webkitTextFillColor),'rgba(0, 0, 0, 0)')
 assert(await page.locator('#compose .pv-cover > span').evaluateAll(nodes=>
  nodes.every(el=>getComputedStyle(el).visibility==='hidden')))
 const grab=async()=>(await field.screenshot({caret:'hide',scale:'css'})).toString('base64')
 const actual=await grab()
 const style=await page.addStyleTag({content:'#prompt,#compose .pv-cover{-webkit-text-fill-color:transparent!important;text-shadow:none!important}'})
 const noInk=await grab()
 await style.evaluate(el=>el.textContent+='#compose .pv-cover{visibility:hidden!important}')
 const noCovers=await grab()
 await style.evaluate(el=>el.remove())
 const {leaks,coverage}=await page.evaluate(async({images,rects})=>{
  async function pixels(data){
   const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}))
   const canvas=document.createElement('canvas')
   canvas.width=image.width;canvas.height=image.height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(image,0,0)
   return ctx.getImageData(0,0,image.width,image.height)
  }
  const [actual,noInk,noCovers]=await Promise.all(images.map(pixels))
  // Chromium can round the same composited hatch edge by one RGB level
  // when the reference style forces the text layer to repaint.
  const leaks=actual.data.reduce((n,v,i)=>n+Number(Math.abs(v-noInk.data[i])>1),0)
  const coverage=rects.map(parts=>{
   let count=0,changed=0
   for(const [x,y,w,h] of parts){
    for(let j=Math.ceil(y+1);j<y+h-1;j++)for(let i=Math.ceil(x+1);i<x+w-1;i++){
     count++
     if(i<0||j<0||i>=actual.width||j>=actual.height)continue
     const k=4*(j*actual.width+i)
     if([0,1,2].some(c=>Math.abs(actual.data[k+c]-noCovers.data[k+c])>2))changed++
    }
   }
   return changed/count
  })
  return {leaks,coverage}
 },{images:[actual,noInk,noCovers],rects})
 assert.equal(leaks,0,'Private characters were painted')
 for(const [i,fraction] of coverage.entries())assert(fraction>.1,'No meaningful cover over value '+i+' ('+fraction+') '+JSON.stringify(rects[i]))
}

const server=await serveStudio({port:0,transport})
let game,b
try{
 await server.ready
 game=await previewStart(project,0)
 const allowed=new Set([new URL(server.url).origin,new URL(game.url).origin])
 for(const origin of allowed)assert.match(origin,/^http:\/\/127\.0\.0\.1:(?!4174$)\d+$/)
 b=await browser()
 const page=await b.newPage({viewport:{width:1360,height:840},reducedMotion:'reduce',serviceWorkers:'block'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(7000)
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(allowed.has(url.origin))return route.continue()
  errors.push('Unexpected request '+url.origin)
  return route.abort()
 })
 await page.addInitScript(()=>{
  // Never read or write the operating system's clipboard.
  Object.defineProperty(navigator,'clipboard',{value:{async writeText(value){window.copied=value}}})
  localStorage.setItem('streamcode-mainSplit','0.4')
 })
 const q=selector=>page.locator(selector),field=q('#prompt')
 const note=(method,data)=>notify(method,{threadId:'one',...data})
 const item=fields=>note('item/completed',{item:{status:'completed',...fields}})
 const done=id=>note('turn/completed',{turn:{id,status:'completed'}})
 const shot=name=>page.screenshot({path:join(out,name+'.png'),caret:'hide'})
 const toggle=()=>page.keyboard.press('Control+Shift+h')
 await page.goto(server.url)
 await q('#account.ready').waitFor({state:'attached'})
 assert.equal(await q('.pv-toggle').getAttribute('aria-pressed'),'true')
 assert.equal(await q('.lc-safe').getAttribute('aria-pressed'),'false')
 await field.fill('Add a star counter to Star Run.')
 await field.press('Enter')
 await q('#stop').waitFor()
 item({id:'start',type:'mcpToolCall',server:'larp_preview',tool:'preview_start',result:{structuredContent:{url:game.url,dir:game.dir,stopKey:game.stopKey}}})
 item({id:'stars',type:'fileChange',changes:[{path:join(project,'stars.css'),kind:{type:'update'},diff:'@@\n+:root{--build:3}'}]})
 item({id:'first',type:'agentMessage',text:'The counter now updates as you collect stars. Press **Space** to boost.'})
 await page.frameLocator('.sc-media iframe').locator('#game').waitFor()
 done('1')
 await q('#stop').waitFor({state:'hidden'})
 await page.evaluate(()=>document.fonts.ready)

 // Dispatch paste and perform the native edit in one task. An untrusted
 // ClipboardEvent alone does not insert text in Chromium.
 const firstFrame=await field.evaluate((el,text)=>{
  const data=new DataTransfer()
  data.setData('text/plain',text)
  el.focus()
  if(el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))){
   document.execCommand('insertText',false,data.getData('text/plain'))
  }
  return new Promise(resolve=>requestAnimationFrame(()=>resolve([
   el.value,el.matches('.pv-shielded'),document.querySelectorAll('#compose .pv-cover').length
  ])))
 },draft)
 assert.deepEqual(firstFrame,[draft,true,4])
 await q('#compose .pv-hint').waitFor()
 await checkPixels(page)
 await shot('prompt')
 await toggle()
 assert.equal(await q('#compose .pv-cover:visible').count(),0)
 assert.equal(await field.inputValue(),draft)
 await toggle()
 await q('#compose .pv-cover').first().waitFor()
 await field.press('Enter')
 await q('#stop').waitFor()
 assert.equal(sent[1],draft)
 const user=q('#conversation .user').last()
 await user.locator('.pv-mask').first().waitFor()
 for(const value of values)assert(!(await user.innerText()).includes(value))
 const followup='Keep receipts for '+email
 await field.fill(followup)
 await field.press('Tab')
 await q('.queued-text .pv-mask').waitFor()
 assert(!(await q('.queued-text').innerText()).includes(email))
 await q('#pending').getByRole('button',{name:'Edit'}).click()
 await q('#pending').waitFor({state:'hidden'})
 assert.equal(await field.inputValue(),followup)
 await q('#compose .pv-cover').waitFor()
 await field.fill('')

 // Wait for each delta to reach the real renderer before sending the next
 // one. The app polls, so rapid fire notifications would skip partial states.
 await page.evaluate(forbidden=>{
  const log=window.samples={frames:0,leaks:[],seen:[]}
  function sample(){
   const reply=document.querySelectorAll('#conversation .assistant')[1]
   if(reply){
    log.frames++
    const visible=reply.innerText
    for(const [i,value] of forbidden.entries())if(visible.includes(value))log.leaks.push([log.frames,i])
    if(log.seen.at(-1)!==reply.original.length)log.seen.push(reply.original.length)
   }
   log.id=requestAnimationFrame(sample)
  }
  sample()
 },[...values,'StageOnly88','A1b2c3D4','pilot@example'])
 const code='HOST='+ip
 const chunks=['**Shop test passed.**\n\nI used sk-pro','j-StageOnly88','A1b2c3D4 for pilot@exa','mple.test',
  ' and this test card.\n\n'+card,'\n\n```sh\n'+code+'\n```']
 let reply=''
 for(const delta of chunks){
  reply+=delta
  note('item/agentMessage/delta',{itemId:'check',delta})
  await page.waitForFunction(length=>window.samples.seen.at(-1)===length,reply.length)
 }
 item({type:'agentMessage',id:'check',text:reply})
 done('2')
 await q('#stop').waitFor({state:'hidden'})
 const samples=await page.evaluate(()=>{cancelAnimationFrame(window.samples.id);return window.samples})
 assert.deepEqual(samples.leaks,[])
 assert.equal(samples.seen.length,chunks.length)
 assert.equal(sent.length,2,'Editing the queue must not start an extra turn')
 const answer=q('#conversation .assistant').last()
 assert.match(await answer.innerText(),/API key hidden/)
 assert.match(await answer.innerText(),/email hidden/)
 assert.match(await answer.locator('pre').innerText(),/IP address hidden/)
 await shot('reply')
 await answer.locator('.md-copy').click()
 assert.equal(await page.evaluate(()=>window.copied),code)
 await q('article[data-role=assistant] .copy-message').last().click()
 assert.equal(await page.evaluate(()=>window.copied),reply)
 const saved=JSON.parse(readFileSync(join(root,'Studio','chats.json'),'utf8')).sessions[0]
 assert.deepEqual(saved.messages.slice(-2).map(m=>m.text),[draft,reply])
 await toggle()
 assert.equal(await user.textContent(),draft)
 assert.equal(await answer.locator('pre').textContent(),code)
 await toggle()
 assert.match(await answer.locator('pre').innerText(),/IP address hidden/)
 await q('article[data-role=user] .reuse').last().click()
 assert.equal(await field.inputValue(),draft)
 await page.keyboard.press('Control+Shift+s')
 await q('body.stream-safe').waitFor()
 assert.equal(await q('#prompt').count(),0)
 await page.keyboard.press('Control+Shift+s')
 await q('#compose .pv-cover').first().waitFor()
 assert.equal(await field.inputValue(),draft)
 assert.match(await answer.innerText(),/API key hidden/)
 for(const name of ['Arcade','Broadcast','Terminal']){
  await q('.lc-style').click()
  await page.getByRole('menuitemradio',{name}).click()
  await q('#compose .pv-hint').waitFor()
  await checkPixels(page)
 }
 // Full talk centers notifications directly over the prompt.
 await q('#toast').waitFor({state:'hidden'})
 await field.fill('Seat for '+email)
 await q('.ft-full').click()
 await q('body.full-talk #compose .pv-cover').first().waitFor()
 await checkPixels(page,1)
 await q('.ft-main').click()
 // The real field can remain selected or scroll independently of the chat.
 // Exercise the wrapped tail and a dictation-style replacement without input.
 await field.fill('Flight status\n'.repeat(25)+key.repeat(5))
 await field.evaluate(el=>{el.select();el.scrollTop=el.scrollHeight})
 await page.waitForFunction(()=>{
  const el=document.querySelector('#prompt'),mirror=document.querySelector('#compose .pv-mirror')
  return el.scrollTop>0&&Math.abs(mirror.scrollTop-el.scrollTop)<2
 })
 await checkPixels(page,1)
 await field.evaluate((el,email)=>el.setRangeText(email,0,el.value.length,'end'),email)
 assert.equal(await field.inputValue(),email)
 assert.equal(await q('#compose .pv-cover').count(),1)
 await field.fill('')
 // Some renderers retain a Text reference while a reply grows. New suffixes
 // must stay under the same chip, even when the old prefix is already masked.
 const retained=await page.evaluate(async key=>{
  const line=document.createElement('p'),text=document.createTextNode('')
  line.id='incremental'
  line.append(text)
  document.body.append(line)
  const frames=[]
  for(const part of [key.slice(0,6),key.slice(6,-8),key.slice(-8)]){
   text.appendData(part)
   await new Promise(resolve=>requestAnimationFrame(resolve))
   frames.push(line.innerText)
  }
  return frames
 },key)
 assert.deepEqual(retained.slice(1),['API key hidden','API key hidden'])
 await page.evaluate(email=>{
  const el=document.createElement('div')
  el.id='fixture'
  el.title=email
  el.setAttribute('aria-label',email)
  document.body.append(el)
  document.title='Report for '+email
  el.append('Contact '+email.slice(0,5))
 },email)
 await q('#fixture').evaluate((el,value)=>el.appendChild(document.createElement('strong')).textContent=value,email.slice(5))
 assert.match(await q('#fixture').innerText(),/email hidden/)
 for(const attr of ['title','aria-label'])assert(!(await q('#fixture').getAttribute(attr)).includes(email))
 assert(!(await page.title()).includes(email))
 await toggle()
 assert.equal(await q('#incremental').textContent(),key)
 assert.equal(await q('#fixture').textContent(),'Contact '+email)
 assert.equal(await q('#fixture').getAttribute('title'),email)
 assert.equal(await page.title(),'Report for '+email)
 assert.equal(await page.evaluate(()=>localStorage.getItem('streamcode-hide-private')),'false')
 await toggle()
 assert.match(await q('#fixture').innerText(),/email hidden/)
 await q('#fixture,#incremental').evaluateAll(nodes=>nodes.forEach(el=>el.remove()))
 await page.setViewportSize({width:390,height:844})
 await q('.top-actions .pv-toggle').waitFor()
 assert.equal(await q('.top-actions .pv-toggle').getAttribute('aria-pressed'),'true')
 assert.deepEqual(errors,[])
 console.log('Private info passed. Checked first paste frame, four pixel covers, '+samples.frames+' streamed frames, split Markdown, copy and saved originals, queue edit, parking, titles, Full talk, scroll, selection and all three styles.')
}finally{
 await b?.close()
 await server.close()
 game?.close()
}
