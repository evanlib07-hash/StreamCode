import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {browserPath,releaseProfile,shotsDir} from './preview.mjs'
import {chromium} from './preview-capture.mjs'
import {clipFile} from './clips.mjs'
import {dataDir} from './data.mjs'

export const maxLooks=12

// Runs in a blank tab whose file input already holds the recording.
async function viewer({from,to,count}){
 const video=document.createElement('video')
 function settle(ready,start){
  return new Promise((resolve,reject)=>{
   const events=['loadedmetadata','loadeddata','durationchange','seeked','canplay','error']
   const timer=setTimeout(()=>finish(Error('Timed out reading the video.')),10000)
   function finish(error){
    clearTimeout(timer)
    for(const name of events)video.removeEventListener(name,check)
    if(error)reject(error)
    else resolve()
   }
   function check(){
    if(video.error)finish(Error('This browser cannot decode the video.'))
    else if(ready())finish()
   }
   for(const name of events)video.addEventListener(name,check)
   start();check()
  })
 }
 video.muted=true;video.preload='auto'
 await settle(()=>video.readyState>=2,()=>{video.src=URL.createObjectURL(document.querySelector('input').files[0]);video.load()})
 if(!video.videoWidth)throw Error('The file has no video track.')
 // MediaRecorder leaves the length out of WebM files. Seeking past the end finds it.
 if(!Number.isFinite(video.duration))
  await settle(()=>!video.seeking&&video.readyState>=2,()=>{video.currentTime=1e6})
 const duration=Number.isFinite(video.duration)?video.duration:video.currentTime
 const last=Math.max(0,duration-Math.min(.02,duration*.025))
 const start=Math.min(from??0,last),end=Math.max(start,Math.min(to??last,last))
 const total=end>start?count:1
 // Fewer moments leave room for more detail in each one.
 const scale=Math.min(1,(total<=4?1600:1000)/Math.max(video.videoWidth,video.videoHeight))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(video.videoWidth*scale))
 canvas.height=Math.max(1,Math.round(video.videoHeight*scale))
 const ctx=canvas.getContext('2d',{alpha:false})
 ctx.imageSmoothingQuality='high'
 const looks=[]
 for(let i=0;i<total;i++){
  const time=Number((total===1?start:start+(end-start)*i/(total-1)).toFixed(3))
  await settle(()=>!video.seeking&&video.readyState>=2,()=>{if(video.currentTime!==time)video.currentTime=time})
  ctx.drawImage(video,0,0,canvas.width,canvas.height)
  looks.push({time,data:canvas.toDataURL('image/jpeg',.85).split(',')[1]})
 }
 return {duration:Number(duration.toFixed(3)),looks}
}

export async function videoLook({clip,from,to,count=6}={},dir=join(dataDir(),'clips')){
 for(const time of [from,to])if(time!==undefined&&!(Number.isFinite(time)&&time>=0))throw Error('Give from and to as seconds from the start of the video.')
 if(from!==undefined&&to!==undefined&&to<from)throw Error('Set to after from.')
 if(!Number.isInteger(count)||count<1||count>maxLooks)throw Error('Ask for 1 to '+maxLooks+' moments.')
 const file=clipFile(dir,clip)
 if(!file)throw Error('That video is no longer saved. Ask the user to attach it again.')
 const executable=browserPath()
 if(!executable)throw Error('No Chrome or Edge found to open the video. Use the overview images from the prompt.')
 const profile=mkdtempSync(join(shotsDir(),'.capture-'))
 let browser
 try{
  browser=chromium(executable,profile,()=>{})
  const page=await browser.tab()
  const evaluate=async(expression,options)=>{
   const {result,exceptionDetails:problem}=await page.call('Runtime.evaluate',{expression,awaitPromise:true,...options})
   if(problem)throw Error((problem.exception?.description||problem.text).split('\n')[0].replace(/^Error: /,''))
   return result
  }
  const {objectId}=await evaluate('document.body.appendChild(Object.assign(document.createElement("input"),{type:"file"}))')
  await page.call('DOM.setFileInputFiles',{files:[file],objectId})
  return (await evaluate('('+viewer+')('+JSON.stringify({from,to,count})+')',{returnByValue:true})).value
 }finally{
  await browser?.close()
  await releaseProfile(profile)
 }
}
