import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {claudeBinary} from './claude-code.mjs'

const require=createRequire(import.meta.url)
const maxOutput=512*1024
const size=(value,min,max,fallback)=>Number.isInteger(value)?Math.max(min,Math.min(max,value)):fallback

export function createClaudeTerminals(spawn,resolveBinary=claudeBinary){
 if(!spawn){
  if(process.platform!=='darwin')return
  try{spawn=require('node-pty').spawn}catch{return}
 }
 const sessions=new Map()
 function close(id){
  const session=sessions.get(id)
  if(!session)return
  sessions.delete(id)
  clearTimeout(session.timer)
  session.output?.end()
  if(!session.exited)try{session.pty.kill()}catch{} // The child can exit before its callback runs.
 }
 function start(project,{cols,rows}={}){
  if(sessions.size>=4)throw Error('Close a Claude terminal before starting another.')
  const id=randomUUID()
  const env={...process.env,TERM:'xterm-256color',COLORTERM:'truecolor'}
  const pty=spawn(resolveBinary(),[],{cwd:project,env,name:env.TERM,cols:size(cols,20,300,80),rows:size(rows,5,150,24)})
  const session={pty,buffer:[],length:0}
  sessions.set(id,session)
  session.timer=setTimeout(()=>close(id),10000).unref()
  const write=data=>{
   if(!sessions.has(id))return
   const line=JSON.stringify(data)+'\n'
   if(session.output){
    if(session.output.writableLength+line.length>maxOutput)close(id)
    else session.output.write(line)
   }else{
    session.length+=line.length
    if(session.length>maxOutput)close(id)
    else session.buffer.push(line)
   }
  }
  pty.onData(text=>write({text}))
  pty.onExit(({exitCode})=>{
   session.exited=true
   write({exitCode})
   if(session.output)close(id)
  })
  return {id}
 }
 function attach(id,response){
  const session=sessions.get(id)
  if(!session||session.output)throw Error('That Claude terminal is unavailable.')
  clearTimeout(session.timer)
  session.output=response
  response.on('close',()=>close(id))
  response.writeHead(200,{'Content-Type':'application/x-ndjson'})
  response.flushHeaders()
  for(const line of session.buffer)response.write(line)
  session.buffer=[]
  if(session.exited)close(id)
 }
 function action({id,input,cols,rows,end}){
  if(end){close(id);return {}}
  const session=sessions.get(id)
  if(!session||session.exited)throw Error('That Claude terminal has ended.')
  if(typeof input==='string'&&input.length<=65536)session.pty.write(input)
  if(Number.isInteger(cols)&&Number.isInteger(rows))session.pty.resize(size(cols,20,300,80),size(rows,5,150,24))
  return {}
 }
 return {start,attach,action,close(){for(const id of sessions.keys())close(id)}}
}
