// Compare takes, then export selected clips with 60-frame handles.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,statSync,readFileSync,writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {shots} from './takes.mjs'

const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
const qa=resolve('.tmp/intro-capture'),out='marketing/intro/clips'
const run=(...args)=>execFileSync(ffmpeg,['-loglevel','error','-nostdin','-y','-threads','4',...args],{windowsHide:true,stdio:'inherit'})
const reviewing=process.argv.includes('--takes')
const ids=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const selected=JSON.parse(readFileSync('marketing/intro/clips.json')).beats
mkdirSync(out,{recursive:true})
mkdirSync(qa,{recursive:true})

for(const id of ids.length?ids:Object.keys(shots)){
 assert(Object.hasOwn(shots,id))
 const frames=Math.ceil(60*60*4*shots[id].bars/124)+120
 const {take,duration,trimStart=15}=selected[id]
 assert(trimStart>=0&&trimStart<=30&&Number.isInteger(trimStart))
 const source=take=>['-f','mjpeg','-framerate','60','-i','marketing/intro/raw/'+id+'-'+take+'.mjpeg']
 const cols=4,rows=Math.ceil(frames/(30*cols))
 const tile='scale=416:234,tile='+cols+'x'+rows+':padding=3:margin=3:color=0x303030'
 if(reviewing){
  for(const take of process.env.TAKE?[Number(process.env.TAKE)]:new Set([1,2,selected[id].take])){
   // All frames have a known length from the JPEG end marker. Avoid
   // decoding thousands of throwaway pictures just to compare the sheets.
   const name=id+'-'+take
   const data=readFileSync(source(take).at(-1))
   let pos=0,i=0
   const samples=[]
   while(pos<data.length){
    assert.equal(data.readUInt16BE(pos),0xffd8)
    const end=data.indexOf(Buffer.from([0xff,0xd9]),pos)
    assert(end>pos)
    if(i>=trimStart&&i<frames+trimStart&&(i-trimStart)%30===0)samples.push(data.subarray(pos,end+2))
    pos=end+2
    i++
   }
   assert.equal(i,frames+30)
   const file=join(qa,name+'-sample.mjpeg')
   writeFileSync(file,Buffer.concat(samples))
   run('-f','mjpeg','-i',file,'-vf',tile,'-frames:v','1','-q:v','2',join(qa,name+'-sheet.jpg'))
   console.log('Compared',name,i,'frames')
  }
  continue
 }
 const file=join(out,id+'.mp4')
 assert.equal(Math.round(duration*60),frames)
 run(...source(take),'-vf','trim=start_frame='+trimStart+':end_frame='+(trimStart+frames)+',setpts=PTS-STARTPTS,scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
  '-an','-c:v','libx264','-threads','4','-preset','fast','-crf','15','-movflags','+faststart',
  '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',file)
 const bytes=statSync(file).size
 assert(bytes<40000000,id+' exceeds 40 MB')
 const folder=join(qa,id)
 mkdirSync(folder,{recursive:true})
 run('-i',file,'-vf','select=not(mod(n\\,30))','-vsync','0','-q:v','2',join(folder,'%03d.jpg'))
 run('-i',join(folder,'%03d.jpg'),'-vf',tile,'-frames:v','1','-q:v','2',join(qa,id+'-sheet.jpg'))
 console.log('Exported',file,frames,'frames',bytes,'bytes')
}
