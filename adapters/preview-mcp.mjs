import {createInterface} from 'node:readline'
import {closePreviews} from './preview.mjs'
import {previewTools} from './preview-tools.mjs'

const answer=previewTools()
const input=createInterface({input:process.stdin,crlfDelay:Infinity})
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
  input.close()
  process.stdin.destroy()
  closePreviews()
})
try{
  for await(const line of input){
    let request
    try{request=JSON.parse(line)}catch{continue}
    const reply=await answer(request)
    if(reply)process.stdout.write(JSON.stringify(reply)+'\n')
  }
}finally{closePreviews()}
