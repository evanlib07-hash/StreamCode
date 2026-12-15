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
export function editLength(bpm){
 const bars=8
 const frames=Math.round(60*bars*240/bpm)
 if(!Number.isFinite(frames)||frames<600||frames>1198)throw Error('Choose a tempo between 97 and 192 BPM for this eight-bar cut')
 return {bars,frames}
}
export async function prepare(standins=false){
 const intro=join(root,'marketing/intro'),audioDir=join(intro,'audio')
 mkdirSync(publicDir,{recursive:true})
 for(const file of ['studio/mark.svg','studio/stream-code.svg','studio/geist.woff2','stream/fonts/jetbrains-mono-400.woff2']){
  copyFileSync(join(root,'public',file),join(publicDir,file.split('/').pop()))
 }
 const song=read(join(audioDir,'track.json'))
 if(!Number.isFinite(song.bpm)||song.bpm<=0||!Number.isFinite(song.offset)||!Number.isFinite(song.drop))throw Error('Invalid track.json')
 const {bars,frames}=editLength(song.bpm)
 const levels=await sound({ffmpeg,audioDir,out:join(publicDir,'mix.wav'),...song,bars,frames})
 const {beats}=read(join(intro,'clips.json'))
 for(const id of ['crew'])if(beats[id].cut)throw Error(id+' is missing from the edit')
 // Crop the two reused pilot views at decode time. Neither the old header
 // nor its version log exists in the images available to the composition.
 const takes={
  opening:['clips/opening.mp4',0,112,1920,736,4],
  send:['clips/send.mp4',0,0,658,1080,3.5],
  private:['clips/private.mp4',0,0,658,1080,6],
  kart:[beats.crew.file,0,112,1920,736,15],
  rows:[beats.crew.file,1038,860,870,166,4.5],
  harbor:['clips/harbor.mp4',0,0,1920,1080,4],
 }
 const durations={}
 for(const [name,[file,x,y,w,h,duration]] of Object.entries(takes)){
  const src=join(intro,file),folder=join(publicDir,name)
  mkdirSync(folder,{recursive:true})
  if(standins){
   ff(['-f','lavfi','-i','color=c=0x202738:s='+w+'x'+h+':r=60','-vf',"drawtext=fontfile=Arial:text="+name+"_%{n}:fontcolor=white:fontsize=21:x=10:y=10",'-t',String(duration),'-q:v','4','-start_number','0',join(folder,'%04d.jpg')])
  }else{
   const fingerprint=JSON.stringify([file,statSync(src).size,statSync(src).mtimeMs,x,y,w,h,duration])
   const marker=join(folder,'source.json')
   if(!existsSync(marker)||readFileSync(marker,'utf8')!==fingerprint||!existsSync(join(folder,'0000.jpg'))||!existsSync(join(folder,String(Math.round(duration*60)-1).padStart(4,'0')+'.jpg'))){
    ff(['-i',src,'-t',String(duration),'-an','-vf','crop='+[w,h,x,y].join(':'),'-q:v','1','-pix_fmt','yuvj444p','-start_number','0',join(folder,'%04d.jpg')])
    writeFileSync(marker,fingerprint)
   }
  }
  if(standins)writeFileSync(join(folder,'source.json'),'standins')
  durations[name]=Math.round(duration*60)
 }
 const config={bpm:song.bpm,bars,frames,standins,durations,crew:beats.crew.focus,vertical:beats.crew.vertical.rect,levels}
 writeFileSync(join(publicDir,'edit.json'),JSON.stringify(config,null,2))
 return config
}
if(process.argv[1]===fileURLToPath(import.meta.url))await prepare(process.argv.includes('--standins'))
