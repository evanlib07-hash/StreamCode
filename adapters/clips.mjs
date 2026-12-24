import {createWriteStream,mkdirSync,readdirSync,rmSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {pipeline} from 'node:stream/promises'

export const maxClipBytes=500*1024*1024
const keepClips=20,keepBytes=2*1024*1024*1024
const validId=id=>typeof id==='string'&&/^\d+-[0-9a-f]{12}$/.test(id)

// The original recordings behind video prompts. Agents only ever receive the
// ID, so a tool call cannot name another file on this computer.
export function clipFile(dir,id){
 if(!validId(id))return null
 const file=join(dir,id+'.clip')
 return statSync(file,{throwIfNoEntry:false})?.isFile()?file:null
}
export function removeClip(dir,id){
 if(validId(id))try{rmSync(join(dir,id+'.clip'),{force:true})}catch{/* Another process may be reading it. */}
}
function prune(dir){
 const ids=readdirSync(dir).filter(name=>name.endsWith('.clip')).map(name=>name.slice(0,-5)).filter(validId).sort().reverse()
 let bytes=0
 ids.forEach((id,index)=>{
  bytes+=statSync(join(dir,id+'.clip'),{throwIfNoEntry:false})?.size||0
  if(index&&(index>=keepClips||bytes>keepBytes))removeClip(dir,id)
 })
}
export async function saveClip(dir,source,limit=maxClipBytes){
 mkdirSync(dir,{recursive:true})
 const id=Date.now()+'-'+randomBytes(6).toString('hex')
 const file=join(dir,id+'.clip')
 const out=createWriteStream(file,{flags:'wx',mode:0o600})
 let size=0
 try{
  await pipeline(source,async function*(chunks){
   for await(const chunk of chunks){
    size+=chunk.length
    if(size>limit)throw Error('Choose a video up to '+Math.floor(limit/1024/1024)+' MB.')
    yield chunk
   }
  },out)
  if(!size)throw Error('This recording is empty. Try recording again.')
 }catch(error){
  // The file may still be opening. Removing it first would leave it behind.
  if(!out.closed)await new Promise(done=>out.once('close',done))
  removeClip(dir,id)
  throw error
 }
 prune(dir)
 return {id}
}
