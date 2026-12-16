// Run at the repository root with INTRO_RACER set to the sanitized Neon Loop
// recording. Replay the original crew take on a 2x surface, without Studio chrome.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {closeSync,copyFileSync,openSync,readFileSync,statSync,writeSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {openTape,qa} from './session.mjs'
import {shots} from './takes.mjs'

const {fps,beats:{crew}}=JSON.parse(readFileSync('marketing/intro/clips.json'))
const {game,edits}=shots.crew
const rate=20,stride=fps/rate,count=Math.round(crew.duration*rate)
const first=edits[0].from+(crew.trimStart??15),end=first+count*stride
assert.equal(crew.take,1)
assert.equal(stride,3)
assert.equal(count/rate,crew.duration)
const raw=join(qa,'kart-hd.mjpeg'),file=join(qa,'kart-hd.mp4')
const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const run=(...args)=>execFileSync(ffmpeg,['-loglevel','error','-nostdin','-y','-threads','4',...args],{windowsHide:true,stdio:'inherit'})

const fd=openSync(raw,'w')
let frames=0
try{
 for(const [index,{snapshot,start,events,roll,from}] of edits.entries()){
  const cut=edits[index+1]?.from??end
  const tape=await openTape(game,snapshot,start)
  const {p}=tape
  try{
   const cdp=await p.context().newCDPSession(p)
   const pre=Math.round(roll*fps)
   let source=start
   for(let i=from-pre;i<cut;i++){
    // Seek events on the original 60 Hz grid, including the pre-roll.
    const local=i-Math.max(0,from)
    for(const [time,event] of events)if(Math.round(time*fps)===local)source=event
    await tape.advance((i-from+pre)/fps,source)
    if(i<from||i<first||(i-first)%stride)continue
    assert.equal(i,first+frames*stride)
    assert.deepEqual(tape.errors,[])
    await p.evaluate(()=>{
     if(!document.querySelector('body.stream-safe .lc-safe[aria-pressed=true]')||document.querySelector('#room'))throw Error('Stream safe required')
     if(window.capturePreviewFailed||document.querySelector('.sc-errors:not([hidden])'))throw Error('Preview failed')
     if(document.body.innerText.includes('Larp Code'))throw Error('Retired brand in replay')
     window.syncAnimationTime()
    })
    if(i-from<stride||i===first){
     const canvas=await p.frameLocator('.sc-media iframe').locator('canvas').first().evaluate(c=>[c.width,c.height])
     assert(canvas[0]>=3840&&canvas[1]>=1472,'Expected a high-density game canvas')
     console.log('Snapshot',snapshot,'at',frames/rate,'s',canvas)
    }
    const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:98,fromSurface:true,optimizeForSpeed:true,
     clip:{x:0,y:112,width:1920,height:736,scale:2}})
    const jpg=Buffer.from(data,'base64')
    const sof=jpg.indexOf(Buffer.from([0xff,0xc0]))
    assert(sof>0&&jpg.readUInt16BE(sof+7)===3840&&jpg.readUInt16BE(sof+5)===1472)
    assert.equal(writeSync(fd,jpg),jpg.length)
    if(++frames%40===0)console.log(frames,'of',count)
   }
  }finally{await tape.close()}
 }
}finally{closeSync(fd)}
assert.equal(frames,count)
run('-f','mjpeg','-framerate',String(rate),'-i',raw,
 '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
 '-an','-c:v','libx264','-threads','5','-preset','fast','-crf','18','-movflags','+faststart',
 '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',file)
assert(statSync(file).size<25e6)
run('-i',file,'-vf','select=not(mod(n\\,10)),scale=384:-2,tile=4x8:padding=3:margin=3','-frames:v','1','-q:v','2',join(qa,'kart-hd-sheet.jpg'))
copyFileSync(file,'marketing/intro/clips/kart-hd.mp4')
console.log('Captured',frames,'frames,',statSync(file).size,'bytes')
