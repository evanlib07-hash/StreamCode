// The composer is visible only in this isolated replay. The app receives the
// sanitized pilot events, a local send acknowledgement and a test reply.
// No API calls leave the temporary loopback servers. Never use the clipboard.
// --hd records only the left 658 output pixels at triple density, keeping
// the original 1152×648 CSS layout, interaction times and frame indices.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {closeSync,openSync,statSync,writeFileSync,writeSync} from 'node:fs'
import {join} from 'node:path'
import {browser} from '../../browser.mjs'
import {serveStudio} from '../../../studio.mjs'
import {previewStart} from '../../../adapters/preview.mjs'
import {qa,restoreTape} from './session.mjs'

const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const dry=process.argv.includes('--proof'),hd=process.argv.includes('--hd')
const key='sk-proj-StageOnly88A1b2c3D4',email='pilot@example.test'
const prompt='Add a spoiler and neon trails.'
const test='Link the leaderboard.'
const paste='\nAPI key   '+key+'\nEmail   '+email
const realSize={width:1152,height:648},baseScale=1920/realSize.width
const scale=hd?baseScale*3:baseScale
const clip={x:0,y:0,width:hd?658/baseScale:realSize.width,height:realSize.height,scale}
const image=hd?{format:'png'}:{format:'jpeg',quality:97}
const id='demo',project='Neon',clock=Date.UTC(2026,11,15,20,0)

function transport(){
 return {async start(){},close(){},async call(method){
  if(method==='account/read')return {account:null}
  if(method==='model/list')return {data:[]}
  if(method==='account/rateLimits/read')return {}
  throw Error('No external provider in the composer demo')
 }}
}
async function shoot(shot){
 const privacy=shot==='private'
 const {dir,events,turns,model,input}=restoreTape('racer',privacy?361:132.1)
 const server=await serveStudio({port:0,transport})
 const stop=privacy?360:210,submit=privacy?174:126
 const name=hd?shot+'-hd':shot
 const raw=join(qa,name+(hd?'.pngs':'.mjpeg')),output=join(qa,name+'.mp4')
 let b,game,fd
 try{
  await server.ready
  game=await previewStart(dir,0)
  const origins=[server.url,new URL(game.url).origin]
  for(const origin of origins)assert.match(origin,/^http:\/\/127\.0\.0\.1:(?!4174$)\d+$/)
  const history=events.slice(0,turns[privacy?3:0].eventEnd)
  for(const event of history)if(event.kind==='preview')event.url=game.url
  const messages=[{role:'user',text:privacy?prompt:'Build a neon racing game.',eventStart:0,eventEnd:history.length},
   {role:'assistant',text:privacy?'The spoiler and twin trails are in.':'Neon Loop is ready. Use **WASD** to drive.'}]
  let version=1,sent=false
  const session={id,project,title:'Neon Loop',model,effort:'low',mode:'edit',createdAt:clock-420000,updatedAt:clock,
    status:'done',events:history,messages,preview:{url:game.url,folder:'Game'}}
  const fixture={account:{state:'ready'},session,projects:[{id:project,name:'Arcade',path:'Game'}],
    models:[{id:model,name:model,default:true,efforts:['low'],effort:'low'}],
    chats:[{id,project,title:session.title,status:session.status,updatedAt:clock}]}
  const errors=[]
  b=await browser(['--disable-background-networking','--mute-audio','--disable-audio-input','--hide-scrollbars'])
  const p=await b.newPage({viewport:realSize,deviceScaleFactor:hd?scale:2,serviceWorkers:'block'})
  p.on('pageerror',err=>errors.push(err.message))
  p.setDefaultTimeout(8000)
  await p.route('**/*',route=>{
   const r=route.request(),url=new URL(r.url()),path=url.pathname
   if(!origins.includes(url.origin)){errors.push('Outside replay');return route.abort()}
   if(url.origin===server.url){
    if(path==='/api/state')return route.fulfill({json:r.postDataJSON().since===version?{version}:{...fixture,version}})
    if(path==='/api/send'&&!sent&&r.postDataJSON().text===(privacy?test+paste:prompt)){
     sent=true
     messages.push({role:'user',text:r.postDataJSON().text,eventStart:history.length})
     version++
     return route.fulfill({json:{id}})
    }
    if(path.startsWith('/api/')&&path!=='/api/workspace'){errors.push(path);return route.abort()}
    if(/^\/preview-shots\/\d+-[a-f0-9]{6}\.(png|webm)$/.test(path))
     return route.fulfill({path:join(input,'previews',path.split('/').pop())})
   }
   return route.continue()
  })
  await p.addInitScript(([host,game])=>{
   if(window!==top||location.origin!==host)return
   localStorage.setItem('streamcode-stream-safe','false')
   localStorage.setItem('streamcode-hide-private','true')
   localStorage.setItem('streamcode-mainSplit','0.344')
   window.captureFailed=false
   addEventListener('message',e=>{
    if(e.origin===game&&e.data?.errors?.length)window.captureFailed=true
   })
  },origins)
  await p.clock.install({time:clock-1500})
  await p.clock.pauseAt(clock)
  await p.goto(server.url+'/?stream=1#'+id)
  await p.locator('#account.ready').waitFor({state:'attached'})
  await p.frameLocator('.sc-media iframe').locator('canvas').first().waitFor({state:'attached'})
  await p.evaluate(()=>document.fonts.ready)
  // The final game deliberately demos a pause menu until 2.75 seconds.
  // Roll through it before the first frame, rather than modifying the game.
  await p.clock.runFor(privacy?3500:750)
  const cdp=await p.context().newCDPSession(p)
  const field=p.locator('#prompt')
  await field.focus()
  if(privacy)await p.keyboard.insertText(test)
  const send=await p.locator('#send').boundingBox()
  const click=[send.x+send.width/2,send.y+send.height/2]
  let typed=0
  const checks=[]
  if(!dry)fd=openSync(raw,'w')
  for(let i=0;i<stop;i++){
   if(!privacy){
    const count=Math.min(prompt.length,Math.max(0,Math.ceil((i-59)*prompt.length/49)))
    if(count>typed)await p.keyboard.insertText(prompt.slice(typed,count))
    typed=count
   }else if(i===89){
    await field.evaluate((el,text)=>{
     const data=new DataTransfer()
     data.setData('text/plain',text)
     const e=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true})
     if(el.dispatchEvent(e))document.execCommand('insertText',false,text)
    },paste)
   }
   if(i===submit-6)await p.mouse.move(...click)
   if(i===submit-4)await p.mouse.down()
   if(i===submit){
    await p.mouse.up()
    await p.locator('#conversation .user').nth(1).waitFor()
    assert(sent)
    await p.mouse.move(0,0)
   }
   if(privacy&&i===195){
    messages.push({role:'assistant',text:'Leaderboard linked.\n\n'+key+'  ·  '+email})
    version++
    await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await p.locator('#conversation .assistant').nth(1).locator('.pv-mask').first().waitFor()
   }
   await p.clock.runFor(Math.round((i+1)/60*1000)-Math.round(i/60*1000))
   if(!dry||i%30===0||[59,60,88,89,115,125,126,173,174,194,195,211].includes(i)){
    assert.deepEqual(errors,[])
    if(privacy)assert.equal(await p.frameLocator('.sc-media iframe').locator('#menu').isVisible(),false)
    const measure=await p.evaluate(({i,scale,privacy})=>{
     const q=s=>document.querySelector(s),qa=s=>Array.from(document.querySelectorAll(s))
     if(window.captureFailed||q('.sc-errors:not([hidden]),#warning:not([hidden])'))throw Error('Preview error')
     if(!q('body.hide-private .pv-toggle[aria-pressed=true]')||!q('.lc-safe[aria-pressed=false]'))throw Error('Bad privacy state')
     const text=[document.title,document.body.innerText,...qa('[title]').map(el=>el.title),
      ...qa('iframe').map(el=>el.title)].join('\n')
     if(/larp|sk-proj|StageOnly88|pilot@|[\w.-]+@[\w.-]+\.[a-z]+|[\\/](users|home)[\\/]|[a-z]:[\\/]/i.test(text))
      throw Error('Unmasked text in composition')
     if(privacy&&i>=89&&i<174){
      const prompt=q('#prompt')
      if(qa('#compose .pv-cover').length!==2||getComputedStyle(prompt).webkitTextFillColor!=='rgba(0, 0, 0, 0)')
       throw Error('Composer must mask both values')
     }
     if(privacy&&i>=174){
      const masked=selector=>qa('#conversation '+selector).at(-1).innerText
      for(const label of ['API key hidden','email hidden']){
       if(!masked('.user').includes(label)||i>=195&&!masked('.assistant').includes(label))throw Error('Missing '+label)
      }
     }
     const rect=el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(n=>Math.round(n*scale))}
     return ['#compose','#prompt','#send','.pv-cover','.user','.assistant','.pv-mask'].map(selector=>[selector,qa(selector).map(rect)])
    },{i,scale,privacy})
    const {data}=await cdp.send('Page.captureScreenshot',{...image,fromSurface:true,optimizeForSpeed:true,clip})
    const frame=Buffer.from(data,'base64')
    // PNG IHDR stores the native capture size. Fail before encoding if
    // Chromium rounds the fractional crop or returns a resampled viewport.
    if(hd)assert.deepEqual([frame.readUInt32BE(16),frame.readUInt32BE(20)],[1974,3240])
    if(!dry)assert.equal(writeSync(fd,frame),frame.length)
    if([0,89,115,126,174,195,211,270].includes(i)){
     writeFileSync(join(qa,name+'-'+i+(hd?'.png':'.jpg')),frame)
     checks.push({i,...Object.fromEntries(measure)})
    }
   }
   if(i%60===0)console.log(name,i,stop)
  }
  writeFileSync(join(qa,name+'.json'),JSON.stringify(checks))
  console.log(name,'Frame measurements saved to',join(qa,name+'.json'))
 }finally{
  if(fd!==undefined)closeSync(fd)
  await b?.close()
  game?.close()
  await server.close()
 }
 if(!dry){
  const format=hd?['-f','image2pipe','-vcodec','png']:['-f','mjpeg']
  execFileSync(ffmpeg,['-loglevel','error','-nostdin','-y',...format,'-framerate','60','-i',raw,
   '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p','-an','-c:v','libx264','-threads','4',
   '-preset','fast','-crf',hd?'12':'15','-movflags','+faststart','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',output],
   {windowsHide:true,stdio:'inherit'})
  assert(statSync(output).size<(hd?25000000:40000000),'Clip exceeds size limit')
 }
}

for(const shot of ['send','private'])if(process.argv.includes(shot)||!process.argv.slice(2).some(a=>!a.startsWith('--')))await shoot(shot)
