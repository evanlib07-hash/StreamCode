import {createHash,randomUUID} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {mkdir,open,rename,rm,stat} from 'node:fs/promises'
import {dirname,join} from 'node:path'

// Official handy-computer repositories. The LFS object id is the SHA-256
// from /api/models/handy-computer/<name>-gguf?blobs=true at each revision.
export const speechModels=[
 {
  name:'parakeet-unified-en-0.6b',size:731357568,
  url:'https://huggingface.co/handy-computer/parakeet-unified-en-0.6b-gguf/resolve/843b1b175ace04f5a89d379c79e2518c0d065b25/parakeet-unified-en-0.6b-Q8_0.gguf',
  sha256:'4b50b6dd862bf6e346929aaf4f5eaacec003bfa3f56462d6c874b41ef2f38795'
 },
 {
  name:'silero-vad-v6.2',size:1241056,
  url:'https://huggingface.co/handy-computer/silero-vad-v6.2-gguf/resolve/a9b2d61c20ae4ddf3644edb34969e8185a485448/silero-vad-v6.2-F32.gguf',
  sha256:'0d871a800c420fdd5d1b17a3aea4296d1c39608f0ff4a9295eb76457eb1c88e6'
 }
]

async function identity(file){
 try{
  const s=await stat(file,{bigint:true})
  return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':')
 }catch(e){if(e.code!=='ENOENT')throw e}
}
async function verify(file,model){
 const hash=createHash('sha256')
 let size=0
 for await(const chunk of createReadStream(file)){
  size+=chunk.length
  if(size>model.size)return false
  hash.update(chunk)
 }
 return size===model.size&&hash.digest('hex')===model.sha256
}

async function install(model,fetchFile,signal,progress){
 await mkdir(dirname(model.file),{recursive:true})
 const temp=model.file+'.'+randomUUID()+'.part'
 try{
  const response=await fetchFile(model.url,{signal:AbortSignal.any([signal,AbortSignal.timeout(30*60*1000)])})
  if(!response.ok||!response.body)throw Error('Download failed (HTTP '+response.status+'). Retry the download.')
  let bytes=0
  const out=await open(temp,'wx',0o600)
  try{
   for await(const chunk of response.body){
    signal.throwIfAborted()
    bytes+=chunk.length
    if(bytes>model.size)throw Error('Speech model exceeds the pinned size.')
    await out.writeFile(chunk)
    progress(chunk.length)
   }
  }finally{await out.close()}
  if(!await verify(temp,model))throw Error('Speech model size or SHA-256 did not match. Retry the download.')
  signal.throwIfAborted()
  await rename(temp,model.file)
 }finally{await rm(temp,{force:true})}
}

// A download belongs to Studio, not to a request or browser tab. Reuse a
// complete, verified model on retry and restart only the interrupted file.
export function modelStore(root,{models=speechModels,fetchFile=fetch}={}){
 const files=models.map(m=>({...m,file:join(root,m.name,m.url.split('/').at(-1))}))
 const total=files.reduce((n,m)=>n+m.size,0)
 let job,problem='',bytes=0,received=0,started=0,controller
 async function valid(m){
  const stamp=await identity(m.file)
  if(!stamp)return false
  if(m.verified===stamp)return true
  if(!await verify(m.file,m)||stamp!==await identity(m.file))return false
  m.verified=stamp
  return true
 }
 async function ready(){
  for(const m of files)if(!await valid(m))return false
  return true
 }
 async function run(before,signal){
  await before()
  started=performance.now()
  for(const m of files){
   signal.throwIfAborted()
   if(await valid(m)){bytes+=m.size;continue}
   await install(m,fetchFile,signal,n=>{bytes+=n;received+=n})
   if(!await valid(m))throw Error('Speech model failed verification.')
  }
 }
 return {
  paths:files.map(m=>m.file),
  get busy(){return !!job},
  async status(){
   const installed=!job&&await ready()
   const speed=received*1000/Math.max(1,performance.now()-started)
   return {total,bytes:installed?total:bytes,speed:job?speed:0,
    state:job?'downloading':installed?'ready':problem?'error':'missing',error:problem}
  },
  download(before){
   if(job)return
   bytes=received=0;problem=''
   controller=new AbortController()
   job=run(before,controller.signal).catch(e=>{
    problem=e.code==='ENOSPC'?'Insufficient disk space for speech models.':
     /^(Local dictation|Download failed|Speech model )/.test(e.message)?e.message:
      'Download interrupted. Check your network and disk space, then retry.'
   }).finally(()=>{job=null})
  },
  async remove(){
   if(job)throw Error('Wait for the download to finish first.')
   for(const m of files)await rm(m.file,{force:true})
   bytes=0;problem=''
  },
  close(){controller?.abort();return job}
 }
}
