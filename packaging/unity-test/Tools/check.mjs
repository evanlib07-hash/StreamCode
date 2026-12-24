// Shows the Unity build through Stream Code's own preview server, using the same
// messages Main sends to a game. No agent, account or prompt is involved.
import {createServer} from 'node:http'
import {existsSync,readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('..',import.meta.url)),project=join(root,'UnityTest')
const {previewStart,previewShip}=await import(new URL('../StreamCode/adapters/preview.mjs',import.meta.url))
const preview=await previewStart(project,5173)
const version=/m_EditorVersion: (\S+)/.exec(readFileSync(join(project,'ProjectSettings/ProjectVersion.txt'),'utf8'))?.[1]
let shooting
const server=createServer(async(request,response)=>{
  const host='127.0.0.1:'+server.address().port
  const send=(status,body,type='application/json')=>{response.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});response.end(body)}
  if(request.headers.host!==host)return send(403,'{}')
  if(request.method==='GET'&&request.url==='/')return send(200,readFileSync(new URL('check.html',import.meta.url),'utf8')
    .replace('"__DATA__"',()=>JSON.stringify({preview:preview.url,version,platform:process.platform+' '+process.arch,node:process.versions.node})),'text/html; charset=utf-8')
  if(request.method==='POST'&&request.url==='/clip'&&request.headers.origin==='http://'+host){
    try{
      shooting??=previewShip(preview.url).finally(()=>{shooting=null})
      const {data,errors}=await shooting
      return send(200,JSON.stringify({data,errors}))
    }catch(error){return send(500,JSON.stringify({error:error.message}))}
  }
  send(404,'{}')
})
await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
const address='http://127.0.0.1:'+server.address().port+'/'
const built=existsSync(join(project,'Builds/StreamCode/web/index.html'))
console.log(built?'Found the Unity build.':'No Unity build yet. The page updates by itself when the build finishes.')
console.log('\nCheck page:                     '+address)
console.log('Address to Connect in Stream Code: '+preview.url)
console.log('\nKeep this window open while testing. Close it when you are done.')
if(!process.argv.includes('--no-open')){
  const [command,...args]=process.platform==='win32'?[join(process.env.SystemRoot||'C:\\Windows','System32','rundll32.exe'),'url.dll,FileProtocolHandler',address]:
    [process.platform==='darwin'?'open':'xdg-open',address]
  spawn(command,args,{stdio:'ignore'}).on('error',()=>console.log('Open the check page address in your browser.'))
}
