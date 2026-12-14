import {createReadStream,existsSync,mkdirSync,readdirSync,readFileSync,statSync,unlinkSync,rmSync} from 'node:fs'
import {createServer} from 'node:http'
import {homedir} from 'node:os'
import {extname,join,relative,resolve} from 'node:path'
import {randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'

const servers=new Map()
const sessions=new Map()
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg','.woff2':'font/woff2'}

function localUrl(value){
  let url
  try{url=new URL(value)}catch{throw new Error('Only local preview URLs are allowed.')}
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.protocol!=='http:')throw new Error('Only local preview URLs are allowed.')
  return url
}

function portAvailable(port){return new Promise(resolve=>{const server=createServer();server.once('error',()=>resolve(false));server.listen(port,'127.0.0.1',()=>server.close(()=>resolve(true)))})}
async function freePort(start){for(let port=start;port<start+100;port++)if(await portAvailable(port))return port;throw new Error('No preview port available.')}

export async function previewStart(dir,port=5173){
  const root=resolve(dir)
  if(!resolve(dir).startsWith('/')||!existsSync(root)||!statSync(root).isDirectory())throw new Error('Preview dir must be an existing absolute directory.')
  const prior=servers.get(root)
  if(prior)return prior
  const chosen=Number(port)||5173
  const actual=await freePort(chosen)
  const server=createServer((request,response)=>{
    try{
      const pathname=decodeURIComponent((request.url||'/').split('?')[0])
      const candidate=resolve(root,'.'+pathname)
      if(candidate!==root&&!candidate.startsWith(root+'/')){response.writeHead(403);return response.end('Forbidden')}
      let file=candidate
      if(file===root||file.endsWith('/'))file=join(file,'index.html')
      if(!existsSync(file)||!statSync(file).isFile()){response.writeHead(404);return response.end('Not found')}
      response.writeHead(200,{'Content-Type':types[extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':'no-store'})
      createReadStream(file).pipe(response)
    }catch{response.writeHead(400);response.end('Bad request')}
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(actual,'127.0.0.1',resolve)})
  const session={url:`http://127.0.0.1:${actual}/`,dir:root,server,errors:[]}
  servers.set(root,session)
  sessions.set(session.url,session)
  return session
}

function browserPath(){
  if(process.env.LARP_PREVIEW_BROWSER)return process.env.LARP_PREVIEW_BROWSER
  const candidates=process.platform==='darwin'?['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']:
    process.platform==='win32'?[join(process.env.ProgramFiles||'','Google/Chrome/Application/chrome.exe'),join(process.env.ProgramFiles||'','Microsoft/Edge/Application/msedge.exe'),join(process.env.LOCALAPPDATA||'','Google/Chrome/Application/chrome.exe'),join(process.env.LOCALAPPDATA||'','Microsoft/Edge/Application/msedge.exe')]:['google-chrome','chromium','microsoft-edge']
  return candidates.find(path=>path.includes('/')?existsSync(path):spawnSync('sh',['-c',`command -v ${path}`],{stdio:'ignore'}).status===0)
}

function dataDir(){return join(process.env.LOCALAPPDATA||join(homedir(),'.local','share'),'Larp Code')}
function shotsDir(){const dir=join(dataDir(),'previews');mkdirSync(dir,{recursive:true});return dir}
function prune(dir){const files=readdirSync(dir).filter(file=>/^\d+-[0-9a-f]{6}\.png$/.test(file)).sort().reverse();for(const file of files.slice(200))unlinkSync(join(dir,file))}

export function previewScreenshot(value,{width=1280,height=720,waitMs=1500}={}){
  const url=localUrl(value).href
  const browser=browserPath()
  if(!browser)throw new Error('No Chrome or Edge found for screenshots')
  const dir=shotsDir(), file=join(dir,`${Date.now()}-${randomBytes(3).toString('hex')}.png`), profile=join(dir,`.profile-${process.pid}-${Date.now()}`)
  const result=spawnSync(browser,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking',`--screenshot=${file}`,`--window-size=${Number(width)||1280},${Number(height)||720}`,`--user-data-dir=${profile}`,`--virtual-time-budget=${Math.max(0,Number(waitMs)||1500)}`,url],{stdio:'ignore',timeout:15000})
  try{if(result.error||result.status!==0||!existsSync(file))throw new Error('Screenshot failed.')
    const data=readFileSync(file).toString('base64')
    prune(dir)
    return {url,file,width:Number(width)||1280,height:Number(height)||720,data}
  }finally{try{rmSync(profile,{recursive:true,force:true})}catch{}}
}

export function previewErrors(value){const url=localUrl(value).href;return {url,errors:sessions.get(url)?.errors||[]}}
export function previewReload(value){const session=sessions.get(value);if(!session)throw new Error('No preview has been started.');return {url:session.url,reloadedAt:Date.now()}}
