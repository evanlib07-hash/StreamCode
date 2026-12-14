import {previewStart,previewScreenshot,previewErrors,previewReload} from './preview.mjs'
import {createInterface} from 'node:readline'

const tools=[
  {name:'preview_start',description:'Serve a project folder (static files, index.html) on 127.0.0.1 so you and the user can see it. Call this early when building anything visual, with the absolute project folder. Returns the URL; Larp Code shows it in Sidecar.',inputSchema:{type:'object',properties:{dir:{type:'string'},port:{type:'number'}},required:['dir']}},
  {name:'preview_screenshot',description:'Take a screenshot of the running preview (default: the last started one) and return it as an image. Each screenshot becomes a numbered version in the Sidecar timeline, labelled with note. Take one after each milestone (for example "Title screen", "Start button starts the game", "Enemies chase the player") and before saying visual work is done.',inputSchema:{type:'object',properties:{note:{type:'string',description:'Short label for what this version adds or fixes, under 60 characters.'},url:{type:'string'},width:{type:'number'},height:{type:'number'},waitMs:{type:'number'}}}},
  {name:'preview_errors',description:'Load the preview once and return uncaught errors, failed loads and console output. Use it when the preview is blank or looks wrong.',inputSchema:{type:'object',properties:{url:{type:'string'}}}},
  {name:'preview_reload',description:'Tell Larp Code to reload the preview the user is watching, for example after changing assets that are not code files.',inputSchema:{type:'object',properties:{}}}
]
let last
const noteText=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]+/g,' ').trim().slice(0,80):''
function result(value,text=JSON.stringify(value),extra=[]){return {structuredContent:value,content:[{type:'text',text},...extra]}}
async function call(name,args={}){
  if(name==='preview_start'){last=await previewStart(args.dir,args.port);return result({url:last.url,dir:last.dir})}
  if(name==='preview_screenshot'){
    const value=await previewScreenshot(args.url||last?.url,args)
    const info={url:value.url,file:value.file,width:value.width,height:value.height,note:noteText(args.note)}
    return result(info,JSON.stringify(info),[{type:'image',data:value.data,mimeType:'image/png'}])
  }
  if(name==='preview_errors')return result(await previewErrors(args.url||last?.url))
  if(name==='preview_reload')return result(previewReload(last?.url))
  throw new Error('Unknown tool: '+name)
}
const input=createInterface({input:process.stdin,crlfDelay:Infinity})
for await(const line of input){if(!line.trim())continue;let request;try{request=JSON.parse(line)}catch{continue}if(request.method==='notifications/initialized')continue
  if(request.method==='initialize')process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,result:{protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'larp_preview',version:'1.0.0'}}})+'\n')
  else if(request.method==='tools/list')process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,result:{tools}})+'\n')
  else if(request.method==='tools/call')try{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,result:await call(request.params.name,request.params.arguments)})+'\n')}catch(error){process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,result:{isError:true,content:[{type:'text',text:error.message}]}})+'\n')}
  else if(request.id!=null)process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,error:{code:-32601,message:'Unsupported request'}})+'\n')
}
