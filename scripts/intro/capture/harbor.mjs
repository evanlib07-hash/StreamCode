// Offline Harbor City reshoot. Keep the drive at 1x and condense the
// replay's actual card changes at 10x, using identical crops on both passes.
// After npm run replay, run node scripts/intro/capture/harbor.mjs [--proof].
// Review .tmp/intro-capture/harbor-sheet.jpg before promoting harbor.mp4.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {closeSync,mkdirSync,openSync,readFileSync,statSync,writeFileSync,writeSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {browser} from '../../browser.mjs'

const qa='.tmp/intro-capture',film=join(qa,'harbor.mp4')
const metrics=[]
const proof=process.argv.includes('--proof')
const {fps,beats:{harbor}}=JSON.parse(readFileSync('marketing/intro/clips/harbor.json'))
const {duration,replay:{drive,crew}}=harbor
const clip={x:300,y:105,width:1344,height:756,scale:1920/1344}
const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const run=(...args)=>execFileSync(ffmpeg,['-loglevel','error','-nostdin','-y','-threads','4',...args],{windowsHide:true,stdio:'inherit'})
mkdirSync(qa,{recursive:true})
const b=await browser(['--disable-background-networking','--mute-audio','--hide-scrollbars'])
let rects
try{
 const p=await b.newPage({viewport:{width:1644,height:942},deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'})
 await p.context().setOffline(true)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Outside replay')})
 p.setDefaultTimeout(6000)
 await p.addInitScript(()=>{
  localStorage.setItem('streamcode-visualization-v1','Arcade')
  localStorage.setItem('streamcode-replaySplit','.1')
  localStorage.setItem('streamcode-sidecarDemoHeight','.74')
 })
 await p.goto(pathToFileURL('Stream Code Replay.html').href)
 assert.equal(await p.title(),'Harbor City replay · Stream Code')
 await p.locator('body[data-visualization=arcade].lc-paused .sc-media canvas').waitFor()
 await p.waitForFunction(()=>document.querySelector('.sc-media canvas').width>=1920)
 await p.evaluate(()=>document.fonts.ready)
 const cdp=await p.context().newCDPSession(p)
 const changes=Array.from({length:6},()=>new Set())
 async function take(name,rate,source){
  const fd=proof?null:openSync(join(qa,'harbor-'+name+'.mjpeg'),'w')
  try{
   for(let i=0;i<duration*rate;i++){
    if(i===source.boostFrame)await p.locator('[data-a=boost]').click()
    if(proof&&name==='drive'&&![0,59,60,90,150,239].includes(i))continue
    const time=source.start+i*source.rate/rate
    const {bounds,text,values}=await p.evaluate(async({clip,time})=>{
     const q=s=>document.querySelector(s)
     // Seek in fractions of a second so every output frame is painted by
     // the game's own canvas renderer, even while playback is paused.
     const slider=q('#lc-controls input')
     slider.step='any'
     slider.value=time
     slider.dispatchEvent(new Event('input'))
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
     const rect=el=>{
      const {x,y,width,height}=el.getBoundingClientRect()
      return [x-clip.x,y-clip.y,width,height].map(n=>Math.round(n*clip.scale))
     }
     const cards=[...document.querySelectorAll('.crew-card[data-phase=active]')]
     if(cards.length!==6||q('.crew-stat b').innerText!=='6')throw Error('Missing agent')
     if(q('.sc-errors:not([hidden])')||/larp|@|[a-z]:[\\/]/i.test(q('.sc-layout').innerText))throw Error('Unexpected text')
     for(const span of document.querySelectorAll('.crew-file,.crew-who,.crew-tok,.crew-phase')){
      if(span.scrollWidth>span.clientWidth+1)throw Error('Cropped label '+span.innerText)
     }
     return {bounds:{game:rect(q('.sc-media')),stats:rect(q('.crew-bar')),
      cards:Object.fromEntries(cards.map(el=>[el.querySelector('.crew-who').innerText,rect(el)]))},
      text:cards.map(el=>el.innerText),values:[...document.querySelectorAll('.crew-stat b')].map(el=>el.innerText)}
    },{clip,time})
    assert.deepEqual(errors,[])
    if(!rects){rects=bounds;console.log(rects)}
    assert.deepEqual(bounds,rects)
    if(name==='deck'){
     text.forEach((label,index)=>changes[index].add(label))
     const [agents,tokens,cost]=values
     metrics.push({frame:i*fps/rate,agents,tokens,cost})
    }
    const still=i===0||name==='drive'&&[59,60,90,150,239].includes(i)||name==='deck'&&[19,39].includes(i)
    if(proof&&!still)continue
    const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:98,fromSurface:true,optimizeForSpeed:true,clip})
    const bytes=Buffer.from(data,'base64')
    if(!proof)assert.equal(writeSync(fd,bytes),bytes.length)
    if(still)writeFileSync(join(qa,'harbor-'+name+'-'+i+'.jpg'),bytes)
    if(i%60===0)console.log(name,i)
   }
  }finally{if(fd!==null)closeSync(fd)}
 }
 // This part of the demo changes the cards on whole simulated seconds.
 await take('deck',crew.rate,crew)
 writeFileSync(join(qa,'harbor-metrics.json'),JSON.stringify(metrics,null,2))
 assert.deepEqual(rects.cards,harbor.cards)
 assert.deepEqual(rects.stats,harbor.stats)
 assert.equal(rects.game[1]+rects.game[3],harbor.game[3])
 const readings=metrics.filter((row,i)=>row.tokens!==metrics[i-1]?.tokens||row.cost!==metrics[i-1]?.cost)
 assert.deepEqual(readings.map(({frame,agents,tokens,cost})=>({
  frame,agents:Number(agents),tokens:Number(tokens.replaceAll(',','')),estimatedUsd:Number(cost.replace('≈$',''))
 })),harbor.metrics)
 console.log('Distinct card states',changes.map(s=>s.size))
 assert(changes.every(s=>s.size>1))
 await take('drive',fps,drive)
}finally{await b.close()}

if(!proof){
 const input=(name,rate)=>['-f','mjpeg','-framerate',String(rate),'-i',join(qa,'harbor-'+name+'.mjpeg')]
 const cut=harbor.game[3]
 run(...input('drive',fps),...input('deck',crew.rate),
  '-filter_complex',`[0:v]crop=1920:${cut}:0:0[g];[1:v]fps=${fps},crop=1920:${1080-cut}:0:${cut}[c];[g][c]vstack,scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p`,
  '-an','-c:v','libx264','-threads','4','-preset','fast','-crf','15','-movflags','+faststart',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',film)
 assert(statSync(film).size<40000000)
 run('-i',film,'-vf','select=not(mod(n\\,15)),scale=448:252,tile=4x4:padding=3:margin=3','-frames:v','1','-q:v','2',join(qa,'harbor-sheet.jpg'))
}
