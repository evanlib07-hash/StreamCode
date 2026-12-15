// Three simultaneous assignments from the first Neon Loop turn. Run from
// the repository root with INTRO_RACER set to the sanitized racer replay.
// Add --hd for a double-size view of the game with identical cue times.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {closeSync,mkdirSync,openSync,readFileSync,statSync,writeFileSync,writeSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import {openTape,qa} from './session.mjs'

const manifest=JSON.parse(readFileSync('marketing/intro/clips/opening.json'))
const {fps,beats:{opening}}=manifest
const width=1360,height=765,frames=opening.duration*fps
const first=opening.in*fps,last=first+Math.ceil(fps*4*60/124)
assert(first>=fps&&frames-last>=fps,'One second of handles on each side')
const hd=process.argv.includes('--hd'),name=hd?'opening-hd':'opening'
const out='marketing/intro/clips',file=join(out,name+'.mp4')
const raw=join(qa,name+'.mjpeg')
// The HD plate covers [0,112,1920,736] in the original edit's coordinates.
// Keep the same responsive layout and rasterize the UI at higher density.
const density=3
const clip=hd
 ?{x:0,y:112*width/1920,width,height:736*width/1920,scale:3840/(density*width)}
 :{x:0,y:0,width,height,scale:1920/width}
const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const run=(...args)=>execFileSync(ffmpeg,['-loglevel','error','-nostdin','-y','-threads','4',...args],{windowsHide:true,stdio:'inherit'})

// The pilot's first focus cues land before first paint (21.916 kart,
// 28.938 track, 28.966 circuit framing). Compress the wait for the first
// edits and show them over turn two's 192.808s snapshot with its spoiler
// and turn signs. Both 3D targets retain their original object IDs.
// Hold the event feed just before testing while game and overlay clocks run.
const cues=[[.1,15.1],[.3,22],[.5,29.05],[.7,34.9],[.8,42.25],[1,43.2]]
const tape=await openTape('racer',194,14.5,{style:'Arcade'})
const {p}=tape,geometry=[]
try{
 const cdp=await p.context().newCDPSession(p)
 await p.setViewportSize({width,height})
 if(hd){
  await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:density,mobile:false,screenWidth:width,screenHeight:height})
  assert.deepEqual(await p.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]),[width,height,density])
 }
 for(const [t,source] of cues)await tape.advance(t,source)
 await p.frameLocator('.sc-media iframe').locator('canvas').first().waitFor({state:'attached'})
 const fd=openSync(raw,'w')
 try{
  for(let frame=0;frame<frames;frame++){
   await tape.advance(1.1+frame/fps)
   assert.deepEqual(tape.errors,[])
   const targets=await p.evaluate(()=>{
    if(!document.querySelector('body.stream-safe .lc-safe[aria-pressed=true]')||document.querySelector('#room'))throw Error('Stream safe required')
    if(window.capturePreviewFailed||document.querySelector('.sc-errors:not([hidden])'))throw Error('Preview error')
    if(/larp/i.test(document.body.innerText))throw Error('Old brand on screen')
    window.syncAnimationTime()
    const bounds=el=>{
     const {x,y,width,height}=el.getBoundingClientRect()
     return [x,y,width,height].map(n=>Math.round(n*1920/innerWidth))
    }
    const boxes=selector=>Array.from(document.querySelectorAll(selector)).filter(el=>el.checkVisibility({opacityProperty:true})).map(bounds)
    return {cursors:boxes('.sc-cursor'),outlines:boxes('.sc-focus')}
   })
   geometry.push(targets)
   // Arcade's narrower layout gives labels more room in the vertical cut.
   // Chromium samples the high-density surface at the delivery size.
   const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:hd?99:97,fromSurface:true,optimizeForSpeed:true,clip})
   writeSync(fd,Buffer.from(data,'base64'))
   if(frame%30===0)console.log(frame,JSON.stringify(targets))
  }
 }finally{closeSync(fd)}
}finally{await tape.close()}
writeFileSync(join(qa,name+'-geometry.json'),JSON.stringify(geometry))
for(let i=first;i<last;i++){
 const {cursors,outlines}=geometry[i]
 assert.equal(outlines.length,3,'Missing outline at frame '+i)
 assert.equal(cursors.length,3,'Missing cursor at frame '+i)
 for(const [x,y,w,h] of cursors)
  assert(w>0&&h>0&&x>=0&&y>=(hd?112:0)&&x+w<=1920&&y+h<=(hd?848:1080),'Clipped task at frame '+i)
}
mkdirSync(out,{recursive:true})
run('-f','mjpeg','-framerate','60','-i',raw,
 '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
 '-an','-c:v','libx264','-threads','4','-preset','fast','-crf','15','-movflags','+faststart',
 '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',file)
assert(statSync(file).size<40000000)
run('-i',file,'-vf','select=not(mod(n\\,15)),scale=432:-1,tile=3x6:padding=3:margin=3','-frames:v','1','-q:v','2',join(qa,name+'-sheet.jpg'))
