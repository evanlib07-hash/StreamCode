import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {join, resolve} from 'node:path'
import {mkdirSync, existsSync, readFileSync, writeFileSync, copyFileSync, statSync} from 'node:fs'
import {sound} from './sound.mjs'

export const base=fileURLToPath(new URL('../',import.meta.url))
export const root=resolve(base,'../../..')
export const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
 ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
export const publicDir=join(base,'public')
export function ff(args){
 const r=spawnSync(ffmpeg,['-hide_banner','-y',...args],{encoding:'utf8',windowsHide:true,maxBuffer:1e7})
 if(r.status!==0)throw Error(r.error||r.stderr||'FFmpeg exited '+r.status)
 return r.stderr
}
const read=path=>JSON.parse(readFileSync(path,'utf8'))
export function editLength(bpm,bars){
 const frames=Math.round(60*bars*240/bpm)
 if(!Number.isFinite(frames)||frames<600||frames>1198)throw Error('Choose a tempo that fits the 10–20 second intro')
 return {bars,frames}
}
export async function prepare(standins=false){
 const intro=join(root,'marketing/intro'),audioDir=join(intro,'audio')
 mkdirSync(publicDir,{recursive:true})
 for(const file of ['studio/mark.svg','studio/stream-code.svg','studio/geist.woff2','stream/fonts/jetbrains-mono-400.woff2']){
  copyFileSync(join(root,'public',file),join(publicDir,file.split('/').pop()))
 }
 const song=read(join(audioDir,'track.json'))
 if(song.mode!=='original'||song.bars!==9)throw Error('Expected the nine-bar original score')
 const {bars,frames}=editLength(song.bpm,song.bars)
 const levels=await sound({ffmpeg,out:join(publicDir,'mix.wav'),...song,bars,frames})
 const {beats}=read(join(intro,'clips.json'))
 for(const id of ['crew'])if(beats[id].cut)throw Error(id+' is missing from the edit')
 // Logical crop coordinates stay in Studio units. The high-density clips
 // already exclude the Studio header and have no audio.
 const takes={
  opening:[3840,1472,270,60],
  send:[1974,3240,210,60],
  private:[1974,3240,360,60],
  kart:[3840,1472,311,20],
  harbor:[3840,2160,240,60],
 }
 const durations={},rates={}
 for(const [name,[w,h,count,rate]] of Object.entries(takes)){
  const file='clips/'+name+'-hd.mp4'
  const src=join(intro,file),folder=join(publicDir,'hd',name)
  mkdirSync(folder,{recursive:true})
  if(standins){
   ff(['-f','lavfi','-i','color=c=0x202738:s='+w+'x'+h+':r='+rate,'-vf',"drawtext=fontfile=Arial:text="+name+"_%{n}:fontcolor=white:fontsize=21:x=10:y=10",'-frames:v',String(count),'-q:v','4','-start_number','0',join(folder,'%04d.jpg')])
  }else{
   const fingerprint=JSON.stringify([file,statSync(src).size,statSync(src).mtimeMs,w,h,count,rate])
   const marker=join(folder,'source.json')
   if(!existsSync(marker)||readFileSync(marker,'utf8')!==fingerprint||!existsSync(join(folder,'0000.jpg'))||!existsSync(join(folder,String(count-1).padStart(4,'0')+'.jpg'))){
    ff(['-i',src,'-frames:v',String(count),'-an','-q:v','1','-pix_fmt','yuvj444p','-start_number','0',join(folder,'%04d.jpg')])
    if(!existsSync(join(folder,String(count-1).padStart(4,'0')+'.jpg')))throw Error('Short clip: '+file)
    writeFileSync(marker,fingerprint)
   }
  }
  if(standins)writeFileSync(join(folder,'source.json'),'standins')
  durations[name]=count
  rates[name]=rate
 }
 const config={bpm:song.bpm,bars,frames,standins,durations,rates,crew:beats.crew.focus,vertical:beats.crew.vertical.rect,levels}
 writeFileSync(join(publicDir,'edit.json'),JSON.stringify(config,null,2))
 return config
}
if(process.argv[1]===fileURLToPath(import.meta.url))await prepare(process.argv.includes('--standins'))
