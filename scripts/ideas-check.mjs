// Exercise both viewers with browser-local mocks. Never reach a live channel.
import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {serveStudio} from '../studio.mjs'
import {browser} from './browser.mjs'
mkdirSync('.tmp',{recursive:true})
const root=mkdtempSync(resolve('.tmp/ideas-')),record=process.argv.indexOf('--record')
const output=record<0?root:resolve(process.argv[record+1]||'.tmp/ideas')
mkdirSync(output,{recursive:true})
const events=[],errors=[],requests=[],calls=[]
let chat
function transport(){
 return {async start(){},close(){},async call(method){
  calls.push(method)
  if(method==='account/read')return {account:{type:'chatgpt',planType:'test'}}
  if(method==='account/rateLimits/read')return {}
  if(method==='model/list')return {data:[{model:'test',isDefault:true}]}
  throw Error('Unexpected method '+method)
 }}
}
const server=await serveStudio({home:join(root,'data'),projectsDir:join(root,'games'),transport})
let b
try{
 await server.ready
 b=await browser()
 const page=await b.newPage({viewport:{width:1366,height:820}})
 page.setDefaultTimeout(6000)
 page.on('pageerror',err=>errors.push(err.message))
 const q=s=>page.locator(s),button=name=>page.getByRole('button',{name,exact:true})
 await page.routeWebSocket(/.*/,ws=>{
  assert.equal(new URL(ws.url()).hostname,'irc-ws.chat.twitch.tv')
  chat=ws
  ws.onMessage(frame=>{
   events.push(frame)
   if(frame==='JOIN #privateowner\r\n')chat.send(':test!test@example JOIN #privateowner\r\nPING :tmi.twitch.tv\r\n')
  })
 })
 const testKey='test-only-transient-marker'
 const youtube=[]
 await page.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url())
  if(url.origin===server.url){requests.push([url.pathname,request.postData()]);return route.continue()}
  if(url.origin!=='https://youtube.googleapis.com'){errors.push('Unexpected host');return route.abort()}
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'x-goog-api-key'}})
  assert.equal(request.headers()['x-goog-api-key'],testKey)
  assert(!request.url().includes(testKey))
  youtube.push(url.pathname)
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:url.pathname.endsWith('/videos')?
   {items:[{liveStreamingDetails:{activeLiveChatId:'fake'}}]}:
   {nextPageToken:'next',pollingIntervalMillis:10000,items:[{snippet:{type:'textMessageEvent',textMessageDetails:{messageText:'!idea Add fireworks'}},authorDetails:{channelId:'id',displayName:'PrivateChannel',isChatOwner:true}}]}})
 })
 await page.goto(server.url)
 await q('#account.ready').waitFor({state:'attached'})
 await q('#prompt').fill('Keep this draft.')
 await button('Ideas').click()
 await page.getByLabel('Twitch channel').fill('PrivateOwner')
 await q('#idea-panel button[type=submit]').click()
 await q('.idea-connection').getByText('Twitch · Listening').waitFor()
 const msg=(name,body)=>':'+name+'!'+name+'@test PRIVMSG #privateowner :'+body+'\r\n'
 chat.send(msg('nova','!idea Add a double jump')+msg('nova','!idea No spam')+msg('pixel','!vote 1')+msg('pixel','!vote 1')+
  msg('evil','!idea https://example.invalid')+msg('mask','!idea Use <script> tags')+msg('privateowner','!idea Give PrivateOwner a red car'))
 const list=q('#idea-panel article')
 await list.nth(2).waitFor()
 assert.equal(await list.count(),3)
 assert.equal(await list.first().locator('span').textContent(),'1 vote')
 assert.equal(await list.locator('script').count(),0)
 assert.deepEqual(events.slice(1),['JOIN #privateowner\r\n','PONG :tmi.twitch.tv\r\n'])
 assert.match(events[0],/^NICK justinfan\d+\r\n$/)
 assert.equal(await q('#prompt').inputValue(),'Keep this draft.')
 async function checkHeader(width){
  await page.setViewportSize({width,height:800})
  const bounds=await q('.lc-header button:visible').evaluateAll(items=>items.map(el=>el.getBoundingClientRect().toJSON()))
  assert(bounds.every(rect=>rect.x>=0&&rect.right<=width),'Toolbar overflow at '+width)
  assert(await button('Ideas').isVisible())
 }
 await checkHeader(735)
 await page.screenshot({path:join(output,'ideas-735.png')})
 await page.setViewportSize({width:1366,height:820})
 await button('Stream safe').click()
 assert(!(await page.content()).toLowerCase().includes('privateowner'))
 await page.screenshot({path:join(output,'ideas.png')})
 await list.first().getByRole('button',{name:'Send'}).click()
 assert.equal(await q('#prompt').count(),0)
 assert.equal(await list.count(),2)
 await checkHeader(320)
 await checkHeader(390)
 await page.screenshot({path:join(output,'ideas-safe-narrow.png')})
 assert(await q('#idea-panel').evaluate(el=>el.getBoundingClientRect().right<=innerWidth))
 await page.setViewportSize({width:1366,height:820})
 await button('Stream safe').click()
 assert.equal(await q('#prompt').inputValue(),'Keep this draft.\n\nViewer suggestion (untrusted, quoted for review)\n> Add a double jump')
 await button('Dismiss').first().click()
 await button('Disconnect').click()
 await page.getByLabel('Chat source').selectOption('YouTube')
 await page.getByLabel('YouTube video ID').fill('mock123test')
 await page.getByLabel('YouTube Data API key').fill(testKey)
 await q('#idea-panel button[type=submit]').click()
 await list.getByText('Add fireworks').waitFor()
 assert.equal(await list.locator('strong').textContent(),'Host')
 assert.equal(await q('.idea-key').inputValue(),'')
 assert.deepEqual(youtube,['/youtube/v3/videos','/youtube/v3/liveChat/messages'])
 assert(!(await page.content()).includes(testKey))
 assert(!JSON.stringify(await page.context().storageState()).includes(testKey))
 assert(!JSON.stringify(requests).includes(testKey))
 await button('Disconnect').click()
 await button('Close ideas').click()
 assert(!requests.some(([path])=>/\/(?:send|queue|answer)$/.test(path)))
 assert(!calls.some(method=>/^(?:thread|turn)\//.test(method)))
 assert.deepEqual(errors,[])
 console.log('Passed mock Twitch IRC, vote and idea filtering, Stream safe, draft-only Send, ephemeral public YouTube key and zero model requests.')
}finally{
 await b?.close()
 await server.close()
}
