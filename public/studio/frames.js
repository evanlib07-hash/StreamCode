const LIMIT=60
const MAX_BYTES=4_500_000 // Encoded URL bytes, including the base64 overhead.
const validDuration=t=>Number.isFinite(t)&&t>0
const decodeError=()=>new Error('Could not read this video. Try an MP4 or WebM clip.')
const tooLong=()=>new Error('Choose a video up to 60 seconds long.')
const cancel=signal=>signal?.reason||new DOMException('Video processing cancelled.','AbortError')

function waitForVideo(video,ready,signal,start,timeout=8000){
 return new Promise((resolve,reject)=>{
  const events=['loadedmetadata','loadeddata','durationchange','seeked','canplay','timeupdate','error']
  const timer=setTimeout(()=>finish(new Error('Timed out decoding the video. Try a shorter clip.')),timeout)
  function finish(error){
   clearTimeout(timer)
   for(const name of events)video.removeEventListener(name,check)
   signal?.removeEventListener('abort',abort)
   if(error)reject(error)
   else resolve()
  }
  function abort(){finish(cancel(signal))}
  function check(){
   if(video.error)finish(decodeError())
   else if(ready())finish()
  }
  if(signal?.aborted)return abort()
  for(const name of events)video.addEventListener(name,check)
  signal?.addEventListener('abort',abort,{once:true})
  try{start();check()}catch(error){finish(error)}
 })
}

function frameURL(video,canvas,budget){
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)throw new Error('This browser cannot capture video frames.')
 const longEdge=Math.max(video.videoWidth,video.videoHeight)
 // Keep text sharp first. For unusually noisy frames, shrink instead of adding artifacts.
 for(const maxEdge of [1280,960,720,480]){
  const scale=Math.min(1,maxEdge/longEdge)
  canvas.width=Math.max(1,Math.round(video.videoWidth*scale))
  canvas.height=Math.max(1,Math.round(video.videoHeight*scale))
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(video,0,0,canvas.width,canvas.height)
  for(const quality of [.87,.74,.6,.47]){
   const url=canvas.toDataURL('image/jpeg',quality)
   if(!url.startsWith('data:image/jpeg;base64,'))throw decodeError()
   if(url.length<=budget)return url
  }
 }
 throw new Error('The sampled frames are too large. Try a shorter clip.')
}

export async function sampleClip(blob,{duration,signal,onProgress}={}){
 if(signal?.aborted)throw cancel(signal)
 if(!blob?.size)throw new Error('This recording is empty. Try recording again.')
 const video=document.createElement('video'),canvas=document.createElement('canvas')
 video.muted=true;video.playsInline=true;video.preload='auto'
 const url=URL.createObjectURL(blob)
 try{
  await waitForVideo(video,()=>video.readyState>=1,signal,()=>{video.src=url;video.load()},12000)
  if(!video.videoWidth||!video.videoHeight)throw new Error('Choose a file with a video track.')
  let seconds=video.duration
  if(!validDuration(seconds)){
   // MediaRecorder WebM often has no duration header. A bounded seek lets the
   // demuxer discover the end without scanning an arbitrarily long input.
   const fallback=Number(duration)
   try{
    await waitForVideo(video,()=>validDuration(video.duration)||(!video.seeking&&video.readyState>=2&&video.currentTime>0),
     signal,()=>{video.currentTime=LIMIT+1},4500)
   }catch(error){
    if(signal?.aborted||video.error||!validDuration(fallback))throw error
   }
   seconds=validDuration(video.duration)?video.duration:validDuration(fallback)?fallback:video.currentTime
  }
  if(!validDuration(seconds))throw new Error('Could not determine the length of this video.')
  if(seconds>LIMIT)throw tooLong()
  const total=Math.min(10,Math.max(1,Math.ceil(seconds*2)))
  const end=Math.max(0,seconds-Math.min(.02,seconds*.025))
  const data=[]
  let size=0
  for(let i=0;i<total;i++){
   const time=total===1?0:Number((i*end/(total-1)).toFixed(3))
   await waitForVideo(video,()=>!video.seeking&&video.readyState>=2,signal,()=>{
    if(video.seeking||video.currentTime!==time)video.currentTime=time
   })
   if(signal?.aborted)throw cancel(signal)
   const frame=frameURL(video,canvas,Math.floor((MAX_BYTES-size)/(total-i)))
   size+=frame.length
   data.push({time,url:frame})
   onProgress?.(data.length,total)
  }
  if(signal?.aborted)throw cancel(signal)
  return {duration:seconds,data,size}
 }finally{
  video.pause()
  video.removeAttribute('src')
  video.load()
  URL.revokeObjectURL(url)
  canvas.width=canvas.height=0
 }
}
