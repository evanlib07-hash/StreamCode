// node scripts/intro/capture/shoot.mjs cold-open play
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,openSync,closeSync,writeSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {openTape,qa} from './session.mjs'
import {shots,interact} from './takes.mjs'

const beatFrames=bars=>Math.ceil(bars*4*60*60/124)
const raw='marketing/intro/raw'
mkdirSync(raw,{recursive:true})
async function shoot(id,take){
 const shot=shots[id]
 const {game,bars}=shot
 const edits=shot.edits||[{...shot,from:-75}]
 const clip=id+'-'+take
 const fd=openSync(join(raw,clip+'.mjpeg'),'w')
 const log=[],began=Date.now()
 let frames=0,s
 try{
  for(const [index,edit] of edits.entries()){
   const {snapshot,start,events,from}=edit
   let source=start,trim=0
   s=await openTape(game,snapshot,start,{mode:shot.mode,voice:shot.voice})
   const {p}=s
   const cut=edits[index+1]?.from??beatFrames(bars)+75
   const pre=Math.round((edit.roll+(take===2 ? .24 : 0))*60)
   for(let i=from-pre;i<cut;i++){
    const local=i-Math.max(0,from)
    for(const [time,event] of events)if(Math.round(time*60)===local)source=event
    await interact(s,id,i,take)
    // A mode change resizes the browser's WebGL drawing buffer. Let that
    // resize paint before recording the first interactive frame.
    await s.advance((i-from+pre+trim)/60,source)
    if((id==='play'&&i===120)||(id==='control'&&i===352)||(id==='full-talk'&&i===296)){
     await p.locator('.sc-game[data-source=url] iframe').waitFor()
     await p.frameLocator('.sc-game iframe').locator('canvas').first().waitFor({state:'attached'})
     if(id==='play')await p.locator('.sc-game[data-play=playable]').waitFor()
     trim+=3
     await s.advance((i-from+pre+trim)/60,source)
    }
    if(i<from)continue
    const jpg=await s.capture()
    if(i%30===0){
     const status=await p.evaluate(()=>{
      const q=s=>document.querySelector(s)
      const measure=s=>Array.from(document.querySelectorAll(s)).filter(el=>el.offsetWidth).map(el=>{
       const {x,y,width,height}=el.getBoundingClientRect()
       return [el.innerText.slice(0,70),...[x,y,width,height].map(Math.round)]
      })
      if(!q('body.stream-safe .lc-safe[aria-pressed=true]')||q('#room'))throw Error('Unsafe broadcast')
      return {segment:document.body.dataset.segment,mode:q('.sc-game').dataset.play,
       style:document.body.dataset.visualization,
       labels:measure('.sc-cursor,.sc-focus,.crew-stat,.crew-card,#swarmHard,.sc-mode,.ft-private,.ft-plan p,.ft-activity,.lc-style,.lc-safe')}
     })
     log.push({i,t:i/60,source,...status})
     writeFileSync(join(qa,clip+'.json'),JSON.stringify(log,null,1))
     if(i%120===0){
      writeFileSync(join(qa,clip+'-'+i+'.jpg'),jpg)
      console.log(clip,i,status.mode,Math.round((Date.now()-began)/100)/10+'s')
     }
    }
    assert.equal(writeSync(fd,jpg),jpg.length)
    frames++
   }
   if(id==='control')assert(s.wasSteered())
   await s.close()
   s=null
  }
  assert.equal(frames,beatFrames(bars)+150)
  if(id==='play'){
   assert(log.find(e=>e.i===90)?.mode==='testing')
   assert(log.find(e=>e.i===150)?.mode==='playable')
  }
  console.log('OK',clip,frames)
 }finally{closeSync(fd);await s?.close()}
}
const args=process.argv.slice(2)
const {beats}=JSON.parse(readFileSync('marketing/intro/clips.json'))
for(const id of args.length?args:Object.keys(shots)){
 assert(Object.hasOwn(shots,id))
 const takes=process.env.TAKE?[Number(process.env.TAKE)]:new Set([1,2,beats[id].take])
 for(const take of takes){
  assert(Number.isInteger(take)&&take>0)
  await shoot(id,take)
 }
}
