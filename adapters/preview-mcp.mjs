import {previewStart,previewScreenshot,previewErrors,previewReload} from './preview.mjs'
import {createInterface} from 'node:readline'

const tools=[
  {name:'preview_start',description:'Start a local static preview server.',inputSchema:{type:'object',properties:{dir:{type:'string'},port:{type:'number'}},required:['dir']}},
  {name:'preview_screenshot',description:'Capture a local preview screenshot.',inputSchema:{type:'object',properties:{url:{type:'string'},width:{type:'number'},height:{type:'number'},waitMs:{type:'number'}}}},
  {name:'preview_errors',description:'Read preview console errors.',inputSchema:{type:'object',properties:{url:{type:'string'}}}},
  {name:'preview_reload',description:'Signal that the current preview should reload.',inputSchema:{type:'object',properties:{}}}
]
let last
function result(value,text=JSON.stringify(value),extra=[]){return {structuredContent:value,content:[{type:'text',text},...extra]}}
async function call(name,args={}){
  if(name==='preview_start'){last=await previewStart(args.dir,args.port);return result({url:last.url,dir:last.dir})}
  if(name==='preview_screenshot'){const value=previewScreenshot(args.url||last?.url,args);return result({url:value.url,file:value.file,width:value.width,height:value.height},JSON.stringify({url:value.url,file:value.file,width:value.width,height:value.height}),[{type:'image',data:value.data,mimeType:'image/png'}])}
  if(name==='preview_errors')return result(previewErrors(args.url||last?.url))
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
