import {randomUUID} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync,statSync,realpathSync} from 'node:fs'
import {join,basename,isAbsolute,parse,relative} from 'node:path'
import {codexRPC} from './studio-rpc.mjs'
import {installCodex as downloadCodex} from './codex-install.mjs'
import {studioEvents,eventThread} from './studio-events.mjs'
import {trackSnippet} from './snippets.mjs'
import {previewTools} from './preview-tools.mjs'
import {clipFile,removeClip} from './clips.mjs'
import {isClipAudio,maxWavBytes} from './dictation.mjs'
import {redact} from '../shared/safe.js'
import {fileURLToPath} from 'node:url'
import {engines} from './engines.mjs'

const requireThat=(condition,reason)=>{if(!condition)throw Error(reason)}
const running=s=>['running','stopping'].includes(s.status)
function projectInfo(p){
 // A disconnected drive must not prevent opening other projects.
 let hasIndex=false
 try{hasIndex=!!statSync(join(p.path,'index.html'),{throwIfNoEntry:false})?.isFile()}catch{}
 return {...p,hasIndex}
}
const msg=error=>redact(error?.message||'Could not complete the request.').slice(0,800)
const limited=limits=>limits?{primary:limits.primary,secondary:limits.secondary}:null
const field=(s,n=200)=>typeof s==='string'?s.trim().slice(0,n):''
const summary=({id,project,title,status,updatedAt,model,mode,effort,provider,claudeModel,claudeEffort,fast})=>({id,project,title,status,updatedAt,model,mode,effort,provider,claudeModel,claudeEffort,fast})
function transcript(messages){
 const lines=[]
 let size=0
 for(let i=messages.length-1;i>=0;i--){
  const {role,text}=messages[i]
  if((role!=='user'&&role!=='assistant')||!text)continue
  const line=JSON.stringify({role,text:text.slice(-48000)})
  if(size+line.length>120000)break
  lines.unshift(line);size+=line.length+1
 }
 return lines.join('\n')
}
// The app-server uses different sandbox names on thread and turn requests.
// Always send the full policy on each turn because Codex otherwise inherits it.
function permissionMode({mode,confirmFullAccess},previous){
 if(mode===undefined)return previous?.mode==='read'?'read':'edit'
 requireThat(['read','edit','auto','full'].includes(mode),'Choose a supported permission mode.')
 requireThat(mode!=='full'||confirmFullAccess===true,'Confirm full access for this chat before sending.')
 return mode
}
function permissions(mode){
 const full=mode==='full',read=mode==='read'
 const review={approvalPolicy:full?'never':'on-request',approvalsReviewer:mode==='auto'?'auto_review':'user'}
 const sandbox=full?'danger-full-access':read?'read-only':'workspace-write'
 const sandboxPolicy=full?{type:'dangerFullAccess'}:read?{type:'readOnly',networkAccess:false}:
  {type:'workspaceWrite',writableRoots:[],networkAccess:false,excludeTmpdirEnvVar:true,excludeSlashTmp:true}
 return {thread:{...review,sandbox},turn:{...review,sandboxPolicy}}
}
function acceptsPermissions(mode,settings){
 const sandbox=settings.sandboxPolicy||settings.sandbox
 const {turn}=permissions(mode)
 // Older manual-review servers may omit review metadata. Never assume support
 // for automated review or unrestricted operation without an explicit match.
 const manual=mode==='read'||mode==='edit'
 return settings.modelProvider==='openai'&&sandbox?.type===turn.sandboxPolicy.type&&
  (mode==='full'||sandbox.networkAccess!==true)&&
  (settings.approvalPolicy===turn.approvalPolicy||(manual&&settings.approvalPolicy===undefined))&&
  (settings.approvalsReviewer===turn.approvalsReviewer||(manual&&settings.approvalsReviewer===undefined))
}
const permissionError='Codex did not confirm the selected permissions or provider. Review the permission mode and try again.'

const maxMediaBytes=6*1024*1024
const imageTypes=new Map([
 ['image/png',b=>b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'],
 ['image/jpeg',b=>b.subarray(0,3).toString('hex')==='ffd8ff'],
 ['image/webp',b=>b.toString('latin1',0,4)==='RIFF'&&b.toString('latin1',8,12)==='WEBP']
])
const textInput=text=>({type:'text',text,text_elements:[]})
function attachmentName(value){
 const leaf=typeof value==='string'?value.split(/[\\/]/).at(-1):''
 const label=leaf.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>:"|?*]/gu,' ').replace(/\s+/g,' ').trim()
 return label&&!/^\.+$/.test(label)?redact(label.slice(0,128)):'Attachment'
}
// Keep the provider payload separate from saved messages, including while queued.
function preparePrompt({text='',attachments=[]},clips){
 requireThat(Array.isArray(attachments)&&attachments.length<=4,'Attach up to four files.')
 requireThat(typeof text==='string'&&text.length<=48000,'Enter a prompt of up to 48,000 characters.')
 text=text.trim()
 requireThat(text||attachments.length,'Enter a prompt or attach a file.')
 const input=text?[textInput(text)]:[],labels=[]
 let bytes=0,chars=0,hasClip=false
 function decode(type,url){
  const prefix='data:'+type+';base64,'
  requireThat(typeof url==='string'&&url.startsWith(prefix),type==='audio/wav'?'Use inline WAV audio.':'Use an inline image of the selected type.')
  const encoded=url.slice(prefix.length)
  const sizeError='Images, video frames and audio can total up to 6 MB.'
  requireThat(encoded.length<=4*Math.ceil((maxMediaBytes-bytes)/3),sizeError)
  if(type==='audio/wav')requireThat(encoded.length<=4*Math.ceil(maxWavBytes/3),'Video audio can last up to 60 seconds.')
  const binary=Buffer.from(encoded,'base64')
  bytes+=binary.length
  requireThat(bytes<=maxMediaBytes,sizeError)
  requireThat(binary.toString('base64')===encoded,'Invalid base64 attachment.')
  return binary
 }
 function addImage(type,url){
  const matches=imageTypes.get(type)
  requireThat(matches,'Use PNG, JPEG, WebP, plain text or sampled video.')
  requireThat(matches(decode(type,url)),'Invalid image attachment.')
  input.push({type:'image',url})
 }
 for(const file of attachments){
  requireThat(file&&typeof file==='object','Invalid attachment.')
  const name=attachmentName(file.name),{type,data}=file
  if(type==='video/frames'){
   const {duration}=file
   requireThat(!hasClip,'Attach only one video per message.')
   hasClip=true
   requireThat(Number.isFinite(duration)&&duration>0&&duration<=60,'Video duration must be greater than zero and at most 60 seconds.')
   requireThat(Array.isArray(data)&&data.length>=1&&data.length<=10,'Attach 1 to 10 sampled JPEG frames.')
   const label={name,type,duration,count:data.length}
   if(file.clip!==undefined){
    requireThat(clipFile(clips,file.clip),'The saved video is unavailable. Remove it and attach it again.')
    label.clip=file.clip
   }
   if(file.audio!==undefined){
    requireThat(isClipAudio(decode('audio/wav',file.audio)),'Use up to 60 seconds of mono 16 kHz PCM16 WAV audio.')
    label.audio=true
   }
   if(file.transcript!==undefined){
    const {transcript}=file
    requireThat(!label.audio&&typeof transcript==='string'&&transcript.trim()&&!transcript.includes('\0'),'Use one non-empty transcript or a WAV recording.')
    chars+=transcript.length
    requireThat(chars<=80000,'Text attachments can total up to 80,000 characters.')
    label.transcript=true
   }
   const context=label.audio?'. The accompanying audio contains the clip’s narration on the same timeline.':
    label.transcript?'. Local transcript of the recording:\n'+file.transcript.trim():', without audio.'
   input.push(textInput('Video attachment: '+name+' ('+duration+' seconds). '+(label.clip?
    'The original recording is available as video ID '+label.clip+'. Call the larp_preview video_look tool with this ID to watch any part of it, and do so before answering about motion, timing or small details. The following images are only an overview in chronological order':
    'The following images are sampled frames in chronological order')+context))
   let previous=-1
   for(const frame of data){
    const time=frame?.time
    requireThat(Number.isFinite(time)&&time>=0&&time<=duration&&time>previous,'Frame timestamps must increase within the video duration.')
    previous=time
    input.push(textInput('Frame at '+time+' seconds'))
    addImage('image/jpeg',frame.url)
   }
   if(label.audio)input.push({type:'audio',url:file.audio})
   labels.push(label)
   continue
  }
  requireThat(typeof data==='string'&&file.audio===undefined&&file.transcript===undefined,'Invalid attachment.')
  if(type==='text/plain'){
   chars+=data.length
   requireThat(chars<=80000,'Text attachments can total up to 80,000 characters.')
   requireThat(!data.includes('\0'),'The text attachment contains binary data.')
   input.push(textInput('Attached file: '+name+'\n\n'+data))
  }else addImage(type,data)
  labels.push({name,type})
 }
 return {text,labels,input}
}
// A closed transport cannot report any more activity for its open spans.
// Clamp restored sessions to their last observation, excluding time spent offline.
function endTracking(s,at){
 const open=new Map()
 for(const event of s.events){
  if(event.kind==='spawn')open.set(event.id,event)
  if(event.kind==='finish'||event.kind==='crash'||event.kind==='retire')open.delete(event.id)
 }
 const t=Math.max(0,s.events.at(-1)?.t||0,((at||s.createdAt)-s.createdAt)/1000)
 for(const spawn of open.values())s.events.push({...spawn,kind:'crash',reason:'Session disconnected',t})
 return open.size
}
function finishTurn(s){
 const message=s.messages.findLast(m=>m.role==='user'&&!m.steered)
 if(message&&message.finishedAt==null){
  message.finishedAt=Date.now()
  message.eventEnd=s.events.length
 }
}

// Some clients emit only the completed fileChange item. Preserve those exact
// hunks until a cumulative turn diff is available.
export function patchText(cwd,changes){
 return changes.map(({path,kind,diff})=>{
  const local=name=>(isAbsolute(name)?relative(cwd,name):name).replaceAll('\\','/')
  const from=local(path),to=local(kind.move_path||path)
  const add=kind.type==='add',del=kind.type==='delete'
  const header=['diff --git a/'+from+' b/'+to,'--- '+(add?'/dev/null':'a/'+from),'+++ '+(del?'/dev/null':'b/'+to)]
  if(add||del){
   const lines=diff.replace(/\r/g,'').split('\n')
   if(!lines.at(-1))lines.pop()
   header.push(add?'@@ -0,0 +1,'+lines.length+' @@':'@@ -1,'+lines.length+' +0,0 @@')
   for(const line of lines)header.push((add?'+':'-')+line)
  }else header.push(diff.replace(/\n$/,''))
  return header.join('\n')+'\n'
 }).join('')
}

const SWARM_HARD='Swarm hard now. Split the current request across 3–4 subagents in parallel by area, reusing suitable owners or spawning new ones. Give each separate files and the preview_start, preview_focus, edit, preview_test and preview_ship loop. Keep the lead on integration.'

// Standing guidance for the larp_preview tools that Stream Code gives its agents.
const bridges=fileURLToPath(new URL('../engines/',import.meta.url))
// Kept short: preview_start also returns the detected engine and its build command.
export const ENGINE_GUIDE=[
 'For a Unity, Godot or Unreal project call preview_start on the project root. It serves the engine web build, shows a waiting page until the first export and reloads after each export. Install the bridge from '+bridges+'<engine>/ (see its README.md) and name key objects with StreamCode.StreamCode.Mark (Unity C#), StreamCode.mark() (Godot) or the StreamCode subsystem Mark (Unreal), then focus "3d:<name>". After each small change build, wait for the reload, then preview_ship.',
 'Builds: Unity `'+engines.unity.command+'` (Editor closed, or use its Stream Code > Build WebGL menu) writes '+engines.unity.build+'. Godot `'+engines.godot.command+'` (Web preset with Thread Support off) writes '+engines.godot.build+'. Unreal: '+engines.unreal.command+'; copy '+bridges+'unreal/player/ to <project>/StreamCodePlayer and write .streamcode/engine.json {"engine":"unreal","player":"StreamCodePlayer","signalling":"ws://127.0.0.1:80"}.'
]
const PREVIEW_GUIDE=[
 'For visual work (games, pages, dashboards, UI), let the user watch the build unfold in Main. Skip preview tools for nonvisual work.',
 'For a NEW game or app in an existing project, create a fresh subfolder named for it. Never overwrite, move or rename existing files when starting a new project.',
 'Call preview_start on the exact absolute folder before writing features. Use its 127.0.0.1 URL. Before every small edit call preview_focus with a verb phrase of 40 characters or fewer (e.g. “Animating coins”) and a specific DOM selector or rect in page CSS pixels. Never target the whole page or canvas. Leave style on auto unless box or outline is clearer.',
 'Name key objects (player, enemies, pickups, UI). For canvas sprites call window.streamcode?.outline("coin",ctx,image,x,y,w,h) immediately before drawImage each frame, focus "2d:coin". For Three.js register window.streamcode?.three?.outline(mesh,"player") once at creation, focus "3d:player".',
 'Build in tiny visible parts of about 1–2 minutes each. For example, show a ship, make it orbit, add boost, introduce drifting asteroids, add collectible stars, then end the run on impact. Each small edit should change what the user can see. Keep the preview working between edits.',
 'Keep visible actions at most about 15 seconds apart (focus, edit, tool activity or ship). Ship within the first couple of minutes, even if only a shape is visible.',
 'After every part call preview_ship with a short note describing what works. Inspect its screenshot and errors. Fix errors first and ship the fix. Never batch features. Ships are preview versions only. Do not make a Git commit for each part. Use preview_screenshot for checks between versions.',
 'Implement window.streamcodeDemo() returning a cleanup function, or support ?demo=1 and set window.streamcodeDemo=true to disable fallback input. Stop automation immediately on user takeover. Extend the demo with each part so the new feature appears in the first few seconds. For games use a bot that moves, shoots and boosts. For UI scroll, hover, click the main controls and open the newest feature using safe sample data.',
 'For 3D prefer a local Three.js module if available. Otherwise, when network use is allowed, map three to https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js without a build step. Ship ground and camera, player, lighting, props, then effects separately. Set preserveDrawingBuffer:true, render immediately and check each capture. Never ship a black screen. Use window.streamcodeDemo() for a slow orbit or bot drive with cleanup.',
 ...ENGINE_GUIDE,
 'For other web engines project to backing pixels each frame, call window.streamcode?.mark("player",{x,y,w,h},canvas,"ellipse") and focus "3d:player". Skip drawing when window.streamcode?.visible===false. On resize and streamcode:viewport set pixel ratio from window.streamcode?.pixelRatio ?? Math.min(devicePixelRatio,2). Lock mouse on click only, divide movementX/Y by window.streamcode?.scale || 1, use WASD and let Esc release it.',
 'When the user says "swarm" (or "crew", "team", "squad"), that is an explicit request to use subagents in parallel: spawn 2–4 subagents, one per area, and never read the word as a feature of the game or app. The user may write it in any form, such as "swarm it", "swarm this" or "crew it".',
 'Before delegating, the lead sets the module layout and owns shared files such as index.html and the main entry. Assign separate files to each subagent. Each subagent edits only its files and follows the same start, focus, small edits, demo and ship loop on its part so versions interleave.',
 'Before editing on each follow-up, split by area. Resume or follow up with existing owners for continuing areas. Even a small menu plus a scenery effect spans two areas. Once a chat has used subagents, delegate multi-area follow-ups in parallel and keep the lead on integration. For a rebuild (2D to 3D, engine or genre change, rewrite), announce “New crew for the 3D rebuild” or similar, close the old agents and spawn new specialists. For mixed work keep relevant owners and spawn for new areas.',
 'Keep scratch files inside .streamcode/ in the project, add .streamcode/ to .gitignore and remove your scratch files at turn end. Preserve pre-existing user files.',
 'Around every test pass call preview_test with action "start" and a short note like “Testing the double jump”, then action "stop" as soon as you finish, including after errors. The lead checks preview_errors, fixes issues, ships the integration and inspects the result.'
].join('\n')

export function createStudio({home,projectsDir,clips=join(home,'..','clips'),transport=codexRPC,launchClaude,claudeChat,loadClaudeModels,claudeStatus,claudeUsage,installCodex=downloadCodex,installClaude}){
 mkdirSync(home,{recursive:true})
 const db=join(home,'chats.json')
 let disk=existsSync(db)?JSON.parse(readFileSync(db,'utf8')):{projects:[],sessions:[]}
 const projects=disk.projects,sessions=new Map(disk.sessions.map(s=>[s.id,s]))
 const runtime=new Map(),owners=new Map(),requests=new Map(),queues=new Map(),steering=new Set(),held=new WeakSet()
 const claudeRuns=new Map(),claudeChats=new Map()
 let claudeModels=[],claudeModelsAt=0,loadingClaudeModels
 async function claudeCatalog(){
  requireThat(loadClaudeModels,'Claude model discovery is unavailable.')
  if(Date.now()-claudeModelsAt<300000)return {models:claudeModels}
  loadingClaudeModels??=Promise.resolve().then(()=>loadClaudeModels(home)).then(models=>{
   claudeModels=models;claudeModelsAt=Date.now();return {models}
  }).finally(()=>{loadingClaudeModels=null})
  return loadingClaudeModels
 }
 // Preview processes can be shared by several chats. Their stop keys never
 // leave this map for chat history, UI state or the broadcast feed.
 const previews=new Map()
 let unattended=false
 function rememberPreview(s,{url,stopKey}){
  if(!/^http:\/\/127\.0\.0\.1:\d{4,5}\/$/.test(url)||!/^[a-f0-9]{32}$/.test(stopKey))return
  const entry=previews.get(stopKey)??{url,chats:new Set()}
  entry.chats.add(s.id)
  previews.set(stopKey,entry)
 }
 function releasePreviews(chatId){
  const stops=[]
  for(const [key,{url,chats}] of previews){
   if(chatId&&(!chats.delete(chatId)||chats.size))continue
   previews.delete(key)
   stops.push(fetch(url+'__larp/stop',{method:'POST',headers:{'x-larp-stop':key},redirect:'error',signal:AbortSignal.timeout(1500)})
    .then(res=>res.body?.cancel()).catch(()=>{})) // MCP may already have exited.
  }
  for(const s of sessions.values())if((!chatId||chatId===s.id)&&s.preview){delete s.preview;version++}
  return Promise.all(stops)
 }
 function workspaceOpen(open){
  unattended=!open
  if(unattended)return releasePreviews()
 }
 let version=1,account={state:'connecting'},models=[],limits=null,rpc,connecting,saveTimer,storageError=''
 function save(retry=0){
  clearTimeout(saveTimer);saveTimer=null
  try{
   // Full access is never a saved preference. Its confirmation belongs to the
   // incoming request or the pending in-memory follow-up, never to chats.json.
   // A loopback port may belong to a different application after a restart.
   const saved=[...sessions.values()].map(({preview,...s})=>({
    ...s,mode:s.mode==='full'?'edit':s.mode,unsent:[...(s.unsent||[]),...(queues.get(s.id)||[]).map(draftCard)]
   }))
   writeFileSync(db+'.next',JSON.stringify({projects,sessions:saved}),{mode:0o600})
   renameSync(db+'.next',db)
   if(storageError)version++
   storageError=''
  }catch{
   storageError='Unable to save history. Check local storage.';version++
   // A sync client can briefly hold the history file. Retry the latest
   // snapshot even when the turn has ended and no more events will arrive.
   if(retry<3)saveTimer=setTimeout(()=>save(retry+1),200*2**retry)
  }
 }
 function changed(s){
  version++
  if(s)s.updatedAt=Date.now()
  if(!saveTimer)saveTimer=setTimeout(save,480)
 }
 function project({path,name,createOnly}){
  let dir=field(path,2000).replace(/^"|"$/g,'')
  requireThat(!createOnly||!dir,'Enter a name for the new project.')
  if(!dir){
   const label=field(name,70)
   requireThat(/^[\p{L}\p{N}][\p{L}\p{N} _.-]*$/u.test(label)&&!label.endsWith('.'),'Choose a simple project name.')
   dir=join(projectsDir,label)
   if(createOnly){
    mkdirSync(projectsDir,{recursive:true})
    try{mkdirSync(dir)}catch(e){
     if(e.code==='EEXIST')throw Error('That project already exists. Choose a different name.')
     throw e
    }
   }else mkdirSync(dir,{recursive:true})
  }
  requireThat(isAbsolute(dir)&&!/^[/\\]{2}/.test(dir)&&statSync(dir,{throwIfNoEntry:false})?.isDirectory(),'Choose an existing local project folder using its full path.')
  dir=realpathSync(dir)
  requireThat(dir!==parse(dir).root,'Choose a project folder inside the drive.')
  let p=projects.find(x=>x.path===dir)
  if(!p){p={id:randomUUID(),path:dir,name:basename(dir)};projects.push(p);changed()}
  return p
 }
 if(!projects.length)project({name:'Playground'})
 for(const s of sessions.values()){
  delete s.preview
  if(s.draft){s.unsent=[{key:randomUUID(),text:s.draft,attachments:s.draftAttachments}];delete s.draft;delete s.draftAttachments}
  if(!['read','edit','auto'].includes(s.mode))s.mode=s.mode==='full'||s.mode===undefined?'edit':'read'
  if((running(s)||s.status==='error')&&endTracking(s,s.updatedAt))changed(s)
  if(running(s)){finishTurn(s);s.status='error';s.messages.push({role:'notice',text:'Studio stopped during this task. Check the project before continuing.'});changed(s)}
 }
 // Expose the wait, never the approval contents. One agent can have
 // several pending requests, including during a child turn.
 function waiting(s,agent,active){
  if([...requests.values()].some(r=>r.s===s&&r.agent===agent))return
  s.events.push({kind:'approval',id:agent,active,t:Math.max(0,(Date.now()-s.createdAt)/1000)})
  changed(s)
 }
 function clearRequest(key){
  const r=requests.get(key)
  if(!r)return
  requests.delete(key)
  waiting(r.s,r.agent,false)
  version++
 }
 function closeRequests(s){
  for(const [id,r] of requests)if(r.s===s){
   if(r.answer)r.answer(false)
   else rpc?.reply(r.id,r.request.kind==='questions'?{answers:{}}:{decision:'decline'})
   clearRequest(id)
  }
 }
 function forget(s){
  closeRequests(s)
  for(const [thread,owner] of owners)if(owner===s)owners.delete(thread)
  runtime.delete(s.id)
 }
 function card({key,model,effort,fast,mode,provider,prompt}){
  return {key,model,effort,fast,mode,provider,text:prompt.text,attachments:prompt.labels}
 }
 function draftCard(item){
  const {mode,...draft}=card(item)
  return draft
 }
 function holdQueue(s){
  held.add(s)
  s.unsent=[...(s.unsent||[]),...(queues.get(s.id)||[]).map(draftCard)]
  queues.delete(s.id)
 }
 function dispatch(s){
  const list=queues.get(s.id)
  if(!list?.length||steering.has(s.id)||s.status!=='idle')return
  const next=list.shift()
  try{startSession(next)}catch(e){
   list.unshift(next);holdQueue(s);s.messages.push({role:'notice',text:msg(e)});changed(s)
  }
 }
 function failed(s,reason){
  if(!running(s))return
  endTracking(s,Date.now())
  finishTurn(s);forget(s);s.status='error';holdQueue(s)
  if(unattended)void releasePreviews(s.id)
  s.messages.push({role:'notice',text:reason})
  changed(s)
 }
 function disconnected(error){
  // Claude chats run their own previews and do not depend on this connection.
  for(const s of sessions.values())if(s.provider!=='claude')void releasePreviews(s.id)
  rpc=null;models=[];limits=null;account=error?.code==='CODEX_MISSING'?{state:'missing'}:{state:'offline',error:msg(error)}
  for(const s of sessions.values())if(s.provider!=='claude')failed(s,msg(error))
  owners.clear();runtime.clear();version++
 }
 async function readAccount(client){
  const result=await client.call('account/read',{refreshToken:false})
  if(client!==rpc)return
  if(result.account?.type!=='chatgpt'){
   account={state:result.account?'other':'signedOut'};models=[];limits=null;version++;return
  }
  const list=await client.call('model/list',{includeHidden:false,limit:100})
  if(client!==rpc)return
  models=list.data.filter(m=>!m.hidden&&m.model).map(m=>({
   id:m.model,name:m.displayName||m.model,default:!!m.isDefault,audio:!!m.inputModalities?.includes('audio'),
   effort:m.defaultReasoningEffort,efforts:(m.supportedReasoningEfforts||[]).map(x=>x.reasoningEffort),
   fast:m.serviceTiers?.find(t=>t.id==='fast'||t.id==='priority')?.id||(m.additionalSpeedTiers?.includes('fast')?'priority':undefined)
  }))
  account={state:'ready',plan:result.account.planType||'ChatGPT'}
  version++
  client.call('account/rateLimits/read',{},10000).then(r=>{if(rpc===client){limits=limited(r.rateLimits);version++}}).catch(()=>{})
 }
 // Claude Code keeps its own sign-in, so ask it instead of guessing.
 let claudeState=!claudeChat?null:claudeStatus?'checking':'ready',claudeError='',claudeProgress=null,checkingClaude,claudeWatch,installing
 const closing=new AbortController()
 function checkClaude(){
  if(!claudeChat||!claudeStatus||claudeState==='installing')return Promise.resolve()
  return checkingClaude??=Promise.resolve().then(()=>claudeStatus()).catch(()=>'unknown').then(state=>{
   if(state!==claudeState){claudeState=state;if(state!=='ready'){claudeLimits=null;claudeUsageAt=0}version++}
  }).finally(()=>{checkingClaude=null})
 }
 // Plan usage for the account, refreshed when shown and after Claude works.
 let claudeLimits=null,claudeUsageAt=0,readingUsage
 function readUsage(maxAge=60000){
  if(!claudeUsage||claudeState!=='ready'||closing.signal.aborted||Date.now()-claudeUsageAt<maxAge)return Promise.resolve()
  return readingUsage??=Promise.resolve().then(()=>claudeUsage(home)).then(next=>{
   if(JSON.stringify(next)!==JSON.stringify(claudeLimits)){claudeLimits=next;version++}
  }).catch(()=>{}).finally(()=>{readingUsage=null;claudeUsageAt=Date.now()})
 }
 // Notice when the user finishes signing in from the Claude Code window.
 function watchClaude(until=Date.now()+600000){
  clearTimeout(claudeWatch)
  if(claudeState==='ready'||Date.now()>until||closing.signal.aborted)return
  claudeWatch=setTimeout(()=>checkClaude().then(()=>watchClaude(until)),4000)
  claudeWatch.unref()
 }
 function addClaude(){
  requireThat(claudeState==='missing'&&installClaude&&!checkingClaude,'Claude Code is already set up here.')
  claudeState='installing';claudeError='';version++
  installClaude({signal:closing.signal,onProgress(next){
   if(claudeState==='installing'){claudeProgress=next;version++}
  }}).catch(error=>{claudeError=msg(error)}).then(()=>{
   claudeState='checking';claudeProgress=null;version++
   return checkClaude()
  })
 }
 function addCodex(){
  requireThat(account.state==='missing'&&!installing,'Codex is already set up here.')
  account={state:'installing'};version++
  installing=installCodex({signal:closing.signal}).then(()=>{installing=null;return connect()},error=>{
   installing=null;account={state:'missing',error:msg(error)};version++
  })
 }
 function connect(){
  void checkClaude()
  if(connecting)return connecting
  if(installing)return Promise.resolve()
  connecting=(async()=>{
   account={state:'connecting'};version++
   try{
    if(!rpc){
     const c=transport({cwd:projects[0].path&&existsSync(projects[0].path)?projects[0].path:projectsDir,
       onNotification:notify,onRequest:ask,onDisconnect:e=>{if(rpc===c)disconnected(e)}})
     rpc=c;await c.start()
    }
    await readAccount(rpc)
   }catch(e){rpc?.close();disconnected(e)}
  })().finally(()=>{connecting=null})
  return connecting
 }
 function ask(id,method,p={}){
  const s=owners.get(p.threadId)
  if(method==='mcpServer/elicitation/request')return rpc.reply(id,{action:'decline',content:null,_meta:null})
  if(method==='item/permissions/requestApproval')return rpc.reply(id,{permissions:{},scope:'turn'})
  if(!s||s.status!=='running')return rpc.reject(id,'No active Studio task')
  const key=randomUUID()
  let request={key}
  if(['item/commandExecution/requestApproval','item/fileChange/requestApproval'].includes(method)){
   request={key,kind:method.includes('commandExecution')?'command':'file',reason:p.reason||'',command:p.command||'',path:p.grantRoot||p.cwd||'',host:p.networkApprovalContext?.host}
   if(request.kind==='file')request.changes=runtime.get(s.id)?.patches?.get(p.threadId+':'+p.itemId)||[]
  }else if(method==='item/tool/requestUserInput'){
   if(p.questions.some(q=>q.isSecret))return rpc.reply(id,{answers:{}})
   request={key,kind:'questions',questions:p.questions}
  }else return rpc.reject(id,'Unsupported tool in Studio')
  const agent=runtime.get(s.id).tracker.idFor(p.threadId)
  waiting(s,agent,true)
  requests.set(key,{id,s,agent,request});version++
 }
 function resolveRequest({id,key,allow,answers}){
  const r=requests.get(key)
  requireThat(r&&r.s.id===id&&(r.answer||rpc),'This request is no longer active.')
  if(r.answer){r.answer(allow===true);clearRequest(key);return}
  const response={}
  if(r.request.kind==='questions'){
   response.answers=Object.create(null)
   for(const q of r.request.questions)if(field(answers?.[q.id],4000))response.answers[q.id]={answers:[field(answers[q.id],4000)]}
  }else response.decision=allow===true?'accept':'decline'
  rpc.reply(r.id,response);clearRequest(key)
 }
 function worker(s,rt,threadId,follow){
  if(!rt||!threadId||threadId===s.threadId||owners.has(threadId)&&owners.get(threadId)!==s)return
  owners.set(threadId,s)
  if(!follow||!rt.applied||!rpc?.followWorker||rt.following.has(threadId))return
  rt.following.add(threadId)
  const applied=rt.applied,started=s.messages.findLast(m=>m.role==='user'&&!m.steered)?.startedAt
  rpc.followWorker(threadId).then(turn=>{
   if(!turn||runtime.get(s.id)!==rt||rt.applied!==applied||owners.get(threadId)!==s)return
   if(turn.startedAt!=null&&turn.startedAt<Math.floor(started/1000))return
   // Never replay the worker's inherited conversation or an aggregate diff.
   for(const item of turn.items||[]){
    if(item.type==='fileChange'&&item.status==='completed'&&!applied.has(threadId+':'+item.id))
     notify('item/completed',{threadId,turnId:turn.id,item})
   }
  }).catch(()=>{
   // Older providers can send child events directly but refuse to rejoin.
   // Keep routing them, and allow a later lifecycle update to retry.
   rt.following.delete(threadId)
  })
 }
 function notify(method,p={}){
  if(method==='account/rateLimits/updated'){limits=limited(p.rateLimits);version++;return}
  if(method==='account/login/completed'||method==='account/updated'){
   if(rpc&&!connecting)void connect()
   return
  }
  if(method==='serverRequest/resolved'){for(const [k,r] of requests)if(r.id===p.requestId)clearRequest(k);return}
  if(method==='thread/started'){
   if(!p.thread?.id)return
   const source=p.thread.source
   const parent=p.thread.parentThreadId||(source?.subAgent||source?.subagent)?.thread_spawn?.parent_thread_id
   const owner=owners.get(parent)
   if(parent&&(!owner||owners.has(p.thread.id)&&owners.get(p.thread.id)!==owner))return
   if(parent&&p.threadId&&p.threadId!==p.thread.id&&owners.get(p.threadId)!==owner)return
   if(owner)worker(owner,runtime.get(owner.id),p.thread.id,true)
  }
  const thread=eventThread(method,p),s=owners.get(thread)
  if(!s)return
  if(method!=='thread/started'&&thread!==p.threadId&&owners.get(p.threadId)!==s)return
  const rt=runtime.get(s.id)
  if(!rt)return
  if(thread===s.threadId){
   if(method==='thread/closed'||(method==='thread/status/changed'&&p.status?.type==='systemError')){
    if(running(s))failed(s,'Codex closed this session. Send a new message to resume it.')
    else forget(s)
    return
   }
   const turnId=p.turnId||p.turn?.id
   if(turnId&&rt.completed.has(turnId))return
   if(turnId&&rt.turnId&&turnId!==rt.turnId)return
   if(!running(s)&&method!=='thread/tokenUsage/updated')return
   if(method==='thread/settings/updated'&&s.status==='running'&&p.threadSettings&&!acceptsPermissions(s.mode,p.threadSettings)){
    // A running thread can be reconfigured elsewhere. Stop before accepting
    // another request or dispatching a queued prompt under changed permissions.
    rt.permissionRefused=true;s.status='stopping'
    holdQueue(s);closeRequests(s);changed(s)
    void interrupt(s).catch(()=>failed(s,permissionError))
    return
   }
  }
  if(method==='thread/closed')rt.following.delete(thread)
  if(p.item?.type==='collabAgentToolCall'){
   const item=p.item
   for(const id of new Set([...(item.receiverThreadIds||[]),...Object.keys(item.agentsStates||{})])){
    const follow=item.status==='completed'&&['spawnAgent','resumeAgent','followupTask'].includes(item.tool)
    worker(s,rt,id,follow)
   }
  }
  if(p.item?.type==='subAgentActivity'){
   const target=p.item.agentThreadId
   if(owners.has(target)&&owners.get(target)!==s)return
   worker(s,rt,target,['started','interacted'].includes(p.item.kind))
  }
  // Replayed snapshots can race the live completion in either order. Avoid
  // overwriting newer snippets with a duplicate from the older snapshot.
  if(p.item?.type==='fileChange'&&rt.applied?.has(thread+':'+p.item.id))return
  if(trackSnippet(s,rt.tracker.idFor(thread),method,p))changed(s)
  if(p.item?.type==='fileChange'){
   const key=thread+':'+p.item.id
   if(method==='item/started')rt.patches.set(key,p.item.changes)
   if(method==='item/completed'){
    rt.patches.delete(key)
    if(p.item.status==='completed'&&!rt.applied.has(key)){
     rt.applied.add(key)
     if(!rt.hasDiff){
      s.diff=(s.diff+patchText(rt.cwd,p.item.changes||[])).slice(0,350000)
      changed(s)
     }
    }
   }
  }
  if(method==='item/fileChange/patchUpdated')rt.patches.set(thread+':'+p.itemId,p.changes)
  rt.tracker.accept(method,p)
  if(thread!==s.threadId)return
  if(method==='turn/started'){
   rt.turnId=p.turn.id
   if(s.status==='stopping')void interrupt(s).catch(e=>failed(s,msg(e)))
  }
  if(method==='item/agentMessage/delta'||(method==='item/completed'&&p.item.type==='agentMessage')){
   const id=p.itemId||p.item.id
   let m=rt.replies.get(id)
   if(!m){m={role:'assistant',provider:'codex',text:''};s.messages.push(m);rt.replies.set(id,m)}
   m.text=method==='item/completed'?p.item.text:m.text+p.delta
   changed(s)
  }
  if(method==='turn/diff/updated'&&p.diff){rt.hasDiff=true;s.diff=p.diff.slice(0,350000);changed(s)}
  if(method==='model/rerouted'&&p.toModel){s.model=p.toModel;changed(s)}
  if(method==='turn/completed'){
   if(rt.turnId&&p.turn.id!==rt.turnId)return
   rt.turnId=null
   rt.completed.add(p.turn.id)
   closeRequests(s)
   if(rt.permissionRefused){failed(s,permissionError);return}
   if(p.turn.status==='failed'){failed(s,msg(p.turn.error));return}
   finishTurn(s)
   s.codexHistoryOffset=s.messages.length
   if(p.turn.status==='interrupted'||s.status==='stopping'){
    holdQueue(s);s.messages.push({role:'notice',text:'Stopped.'})
   }
   s.status='idle';changed(s);save()
   if(unattended)void releasePreviews(s.id)
   dispatch(s)
  }
 }
 function chooseModel(model,prompt){
  const choice=models.find(m=>m.id===model)||(!model&&(models.find(m=>m.default)||models[0]))
  requireThat(choice,'Select an available model.')
  requireThat(choice.audio||!prompt.labels.some(file=>file.audio),'This model does not accept audio. Reopen the clip to transcribe it locally.')
  return choice
 }
 function chooseProvider(provider,model,prompt){
  if(provider==='claude'){
   requireThat(claudeChat,'Install Claude Code and connect your Claude subscription to continue.')
   requireThat(!prompt.labels.some(file=>file.audio),'Claude accepts the video and a transcript. Reopen the clip to transcribe it locally.')
   const choice=claudeModels.find(entry=>entry.id===(model||'default'))
   requireThat(!model||choice,'Choose an available Claude model.')
   return choice
  }
  return chooseModel(model,prompt)
 }
 function startSession(request){
  const {project:pid,id,prompt,model,effort}=request,provider=request.provider==='claude'?'claude':'codex'
  if(provider==='codex')requireThat(account.state==='ready'&&rpc,'Connect your ChatGPT subscription to continue.')
  const previous=sessions.get(id)
  requireThat(!id||previous,'Chat not found.')
  let mode=permissionMode(request,previous)
  const p=projects.find(x=>x.id===(previous?.project||pid))
  requireThat(p&&statSync(p.path,{throwIfNoEntry:false})?.isDirectory(),'The project folder is unavailable.')
  requireThat(!previous||!running(previous),'This chat is already running.')
  const choice=chooseProvider(provider,model,prompt)
  // Automatic review depends on the Claude model. Ask the user without it.
  if(provider==='claude'&&mode==='auto'&&!choice?.auto)mode='edit'
  const {text,labels,input}=prompt
  const s=previous||{id:randomUUID(),project:p.id,title:(text||labels[0].name).replace(/\s+/g,' ').slice(0,64),createdAt:Date.now(),messages:[],events:[],threadId:null}
  if(provider==='claude'){
   s.claudeModel=choice?.id==='default'?'':choice?.id||''
   s.claudeEffort=choice?.efforts?.includes(effort)?effort:undefined
  }else if(choice){s.model=choice.id;s.effort=choice.efforts.includes(effort)?effort:choice.effort}
  s.fast=choice?.fast&&typeof request.fast==='boolean'?request.fast:undefined
  s.mode=mode;s.provider=provider
  const unseen=s.messages.slice(s.codexHistoryOffset||0)
  const history=provider==='claude'?transcript(s.messages):unseen.some(m=>m.provider==='claude')?transcript(unseen):''
  const sinceClaude=s.messages.slice(s.claudeHistoryOffset||0)
  const recent=sinceClaude.some(m=>m.provider==='codex')?transcript(sinceClaude):''
  held.delete(s)
  s.status='running';s.diff='';s.snippets={}
  s.messages.push({role:'user',provider,text,attachments:labels,startedAt:Date.now(),eventStart:s.events.length})
  sessions.set(s.id,s);changed(s);save()
  if(provider==='claude')void runClaude(s,p,input,history,recent)
  else{
   const delivered=history?[textInput('Transcript since the last Codex turn, for context only:\n'+history),...input]:input
   run(s,p,delivered,rpc).catch(e=>failed(s,msg(e)))
  }
  return {id:s.id}
 }
 function track(s,p,rootId){
  const claude=s.provider==='claude'
  return studioEvents({rootId,leadName:claude?'Claude':'Codex',cwd:p.path,restore:s.events.slice(),clock:()=>Math.max(0,(Date.now()-s.createdAt)/1000),emit:event=>{
   if(event.kind==='usage'){
    event.model=claude?s.claudeRunning:s.model
    if(claude)event.provider='claude'
   }
   s.events.push(event);changed(s)
  },onPreview:({result,folder,primaryURL})=>{
   rememberPreview(s,result)
   s.preview={url:primaryURL,folder}
  }})
 }
 async function runClaude(s,p,input,history,recent){
  const controller=new AbortController(),root='claude:'+s.id,run={controller},replies=new Map()
  claudeRuns.set(s.id,run)
  if(runtime.has(s.id))runtime.get(s.id).stale=true
  let chat=claudeChats.get(s.id)
  if(!chat)claudeChats.set(s.id,chat={preview:previewTools()})
  if(!chat.tracker||chat.stale){chat.tracker=track(s,p,root);chat.stale=false}
  const {tracker,preview}=chat
  tracker.resetTurn(true)
  const current=()=>claudeRuns.get(s.id)===run
  const approve=(tool,args,signal,{thread=root,changes=[]}={})=>new Promise(resolve=>{
   if(signal?.aborted||controller.signal.aborted||!running(s)){resolve(false);return}
   const key=randomUUID(),agent=tracker.idFor(thread)
   const file=tool==='Edit'||tool==='Write'
   const request={key,kind:file?'file':'command',reason:tool==='SandboxNetworkAccess'?'Claude Code requested network access':'Claude Code requested '+tool,
    command:tool==='Bash'?String(args.command||''):'',path:typeof args.file_path==='string'?args.file_path:'',host:args.host,...(file&&{changes})}
   const cancel=()=>{resolve(false);clearRequest(key)}
   signal?.addEventListener('abort',cancel,{once:true})
   waiting(s,agent,true)
   requests.set(key,{s,agent,request,answer:allow=>{signal?.removeEventListener('abort',cancel);resolve(allow)}})
   changed(s)
  })
  const onEvent=(method,event)=>{
   if(!current())return
   if(event.model)s.claudeRunning=event.model
   if(trackSnippet(s,tracker.idFor(event.threadId),method,event))changed(s)
   const {item}=event
   if(method==='item/completed'&&item.type==='fileChange'&&item.status==='completed'){
    s.diff=(s.diff+patchText(p.path,item.changes)).slice(0,350000)
    changed(s)
   }
   tracker.accept(method,event)
  }
  let error
  try{
   await claudeChat({cwd:p.path,history,recent,input,mode:s.mode,model:s.claudeModel,effort:s.claudeEffort,fast:s.fast,controller,approve,
    guide:PREVIEW_GUIDE,root,preview,session:s.claudeSession,spent:s.claudeSpent,
    onSession:(id,spent)=>{if(current()){s.claudeSession=id;s.claudeSpent=spent;changed(s)}},
    onSteer:steer=>{run.steer=steer;version++},onEvent,
    onText:(text,block)=>{
     if(controller.signal.aborted||!current())return
     let reply=replies.get(block)
     if(!reply){reply={role:'assistant',provider:'claude',text:''};s.messages.push(reply);replies.set(block,reply)}
     reply.text=text;changed(s)
    }})
  }catch(e){error=e}
  finally{
   void readUsage(15000)
   claudeRuns.delete(s.id);closeRequests(s)
   s.claudeHistoryOffset=s.messages.length
   if(error)s.claudeSession=undefined
   if(error&&!controller.signal.aborted)failed(s,msg(error))
   else{
    finishTurn(s)
    if(controller.signal.aborted){holdQueue(s);s.messages.push({role:'notice',text:'Stopped.'})}
    s.status='idle';changed(s);save()
    if(unattended)void releasePreviews(s.id)
    dispatch(s)
   }
  }
 }
 async function run(s,p,input,client){
  let rt=runtime.get(s.id)
  if(claudeChats.has(s.id))claudeChats.get(s.id).stale=true
  const access=permissions(s.mode)
  if(!rt){
   const common={cwd:p.path,model:s.model,modelProvider:'openai',developerInstructions:PREVIEW_GUIDE,...access.thread}
   const response=s.threadId?await client.call('thread/resume',{...common,threadId:s.threadId}):await client.call('thread/start',common)
   requireThat(acceptsPermissions(s.mode,response)&&response.thread?.id&&(!s.threadId||response.thread.id===s.threadId),permissionError)
   s.threadId=response.thread.id
   owners.set(s.threadId,s)
   rt={tracker:track(s,p,s.threadId),completed:new Set(),patches:new Map(),following:new Set()};runtime.set(s.id,rt);changed(s)
  }
  // Claude ran since this thread was last used. Pick up its agents and totals.
  if(rt.stale){rt.tracker=track(s,p,s.threadId);rt.stale=false}
  if(s.status==='stopping'){finishTurn(s);holdQueue(s);s.status='idle';s.messages.push({role:'notice',text:'Stopped before sending.'});changed(s);return}
  rt.replies=new Map();rt.cwd=p.path;rt.applied=new Set();rt.hasDiff=false;rt.tracker.resetTurn()
  const params={threadId:s.threadId,input,cwd:p.path,model:s.model,effort:s.effort,...access.turn}
  const fastTier=models.find(m=>m.id===s.model)?.fast
  if(fastTier&&typeof s.fast==='boolean')params.serviceTierForTurn=s.fast?fastTier:'default'
  const result=await client.call('turn/start',params,60000)
  if(running(s)&&!rt.turnId&&!rt.completed.has(result.turn.id)){rt.turnId=result.turn.id;version++;if(s.status==='stopping')await interrupt(s)}
 }
 async function interrupt(s){
  const claude=claudeRuns.get(s.id)
  if(claude){claude.controller.abort();closeRequests(s);return}
  const rt=runtime.get(s.id)
  if(!rt?.turnId||rt.stopping===rt.turnId)return
  rt.stopping=rt.turnId
  try{await rpc.call('turn/interrupt',{threadId:s.threadId,turnId:rt.turnId})}
  catch(e){rt.stopping=null;if(running(s)){s.status='running';changed(s);throw e}}
 }
 function steered(s,list,index,item,original){
  if(index>=0)list.splice(index,1)
  if(s.unsent)s.unsent=s.unsent.filter(d=>d.key!==item.key)
  if(original)original.swarmHard=true
  else s.messages.push({role:'user',provider:s.provider==='claude'?'claude':'codex',steered:true,text:item.prompt.text,attachments:item.prompt.labels,startedAt:Date.now()})
  changed(s);save()
 }
 function swarmTarget(s){
  const steerable=s.provider==='claude'?claudeRuns.get(s.id)?.steer:runtime.get(s.id)?.turnId
  if(s.status!=='running'||!steerable||[...requests.values()].some(r=>r.s===s))return
  const original=s.messages.findLast(m=>m.role==='user'&&!m.steered)
  if(original&&!original.swarmHard&&!/\b(swarm|crew|team|squad)\b/i.test(original.text))return original
 }
 function state({id,since}){
  if(since===version)return {version}
  const s=sessions.get(id)
  const queue=(queues.get(id)||[]).map(card),queued=queues.get(id)?.[0],pending=queued?.prompt,draft=s?.unsent?.[0]
  const session=s?{...summary(s),createdAt:s.createdAt,messages:s.messages,events:s.events,diff:s.diff,preview:s.preview,snippets:s.snippets||{},queue,unsent:s.unsent,draft:draft?.text||draft?.attachments?.[0]?.name,draftAttachments:draft?.attachments,queued:pending?.text||pending?.labels[0].name,queuedMode:queued?.mode,queuedAttachments:pending?.labels,request:[...requests.values()].find(r=>r.s===s)?.request}:null
  if(session)session.canSwarm=!!swarmTarget(s)
  const waiting=new Set([...requests.values()].map(r=>r.s))
  const folders=projects.map(projectInfo)
  return {version,account,models,limits,projects:folders,session,storageError,claudeCode:!!launchClaude,claudeChat:!!claudeChat,claude:claudeState,claudeError,claudeProgress,claudeLimits,chats:[...sessions.values()].map(s=>({...summary(s),pendingApproval:waiting.has(s)})).sort((a,b)=>b.updatedAt-a.updatedAt)}
 }
 async function action(method,body={}){
  if(method==='state')return state(body)
  if(method==='claude-models')return claudeCatalog()
  if(method==='project')return project(body)
  if(method==='claude-code'){
   requireThat(launchClaude,'The Claude Code launcher is available on macOS and Windows.')
   const selected=projects.find(p=>p.id===body.project)
   requireThat(selected&&statSync(selected.path,{throwIfNoEntry:false})?.isDirectory(),'Choose an available project folder to open Claude Code.')
   await launchClaude(selected.path)
   watchClaude()
   return {}
  }
  if(method==='delete'){
   const s=sessions.get(body.id)
   requireThat(s,'Chat not found.')
   requireThat(!running(s)&&!steering.has(s.id),'Stop the running task before deleting this chat.')
   const sent=[...s.messages.map(m=>m.attachments),...(s.unsent||[]).map(d=>d.attachments),...(queues.get(s.id)||[]).map(q=>q.prompt.labels)]
   for(const file of sent.flat())if(file?.clip)removeClip(clips,file.clip)
   forget(s);queues.delete(s.id);sessions.delete(s.id);claudeChats.delete(s.id)
   changed();save()
   await releasePreviews(s.id)
   return {}
  }
  if(method==='send'){requireThat(!steering.has(body.id),'Steering in progress.');return startSession({...body,prompt:preparePrompt(body,clips)})}
  if(['queue','steer','unqueue','move'].includes(method)){
   const {id,model,effort,key}=body,s=sessions.get(id)
   requireThat(s&&!steering.has(id),'Chat unavailable or steering in progress.')
   const list=(body.draft?s.unsent:queues.get(id))||[]
   const index=list.findIndex(item=>item.key===key)
   if(method==='unqueue'||method==='move'){
    requireThat(index>=0,'Message already sent or removed.')
    const [item]=list.splice(index,1)
    if(method==='move')list.splice(Math.max(0,index+(body.up?-1:1)),0,item)
    changed(s);save();return {}
   }
   requireThat(!body.draft&&(!key||index>=0),'Message no longer queued.')
   requireThat(s.status==='running'||(method==='steer'&&s.status==='idle'),'Chat is not running.')
   // A Swarm hard steer is bound to the original message. A late click
   // must never consume a queue card or start a new turn on its own.
   let original,item=list[index]
   if(method==='steer'&&body.swarmHard===true){
    original=swarmTarget(s)
    requireThat(!key&&original&&original.startedAt===body.startedAt,'Swarm hard is unavailable for this turn.')
    item={mode:s.mode,provider:s.provider,prompt:preparePrompt({text:SWARM_HARD})}
   }
   if(!item){
    const mode=permissionMode(body,s),prompt=preparePrompt(body,clips),provider=body.provider==='claude'?'claude':'codex'
    const choice=chooseProvider(provider,model,prompt)
    item={key:randomUUID(),id,model:choice?.id==='default'?'':choice?.id,effort,fast:choice?.fast&&typeof body.fast==='boolean'?body.fast:undefined,mode,provider,confirmFullAccess:mode==='full',prompt}
   }
   const changesSpeed=item.fast!==undefined&&item.fast!==!!s.fast
   if(method==='steer'&&s.provider===item.provider&&s.provider==='claude'&&!changesSpeed&&claudeRuns.get(id)?.steer){
    requireThat(item.mode===s.mode,'Match the running permissions to steer, or queue for later.')
    requireThat(![...requests.values()].some(r=>r.s===s),'Resolve the pending request before steering.')
    if(claudeRuns.get(id).steer(item.prompt.input)){
     steered(s,list,index,item,original)
     return {id}
    }
   }
   if(method==='steer'&&s.provider!=='claude'&&item.provider!=='claude'&&!changesSpeed){
    requireThat(item.mode===s.mode,'Match the running permissions to steer, or queue for later.')
    chooseModel(s.model,item.prompt)
    requireThat(![...requests.values()].some(r=>r.s===s),'Resolve the pending request before steering.')
    const expectedTurnId=runtime.get(id)?.turnId
    if(expectedTurnId){
     // Completion can arrive before the RPC reply. Reserve this turn until
     // the card has either been consumed or returned to the queue.
     steering.add(id)
     try{
      const result=await rpc.call('turn/steer',{threadId:s.threadId,expectedTurnId,input:item.prompt.input})
      if(result.turnId===expectedTurnId){
       steered(s,list,index,item,original)
       return {id}
      }
     }catch(e){
      if(!/no (?:active|running) turn|turn.*(mismatch|match|finished|ended|not active|not found|completed|no longer)|expected.*turn/i.test(msg(e)))throw e
     }finally{steering.delete(id);dispatch(s)}
    }
   }
   requireThat(!original,'This turn finished before Swarm hard could start.')
   if(index<0){
    requireThat(list.length<5,'Up to five follow-ups can be queued.')
    list.push(item)
    if(!held.has(s)&&(s.status==='running'||s.status==='idle'))queues.set(id,list)
    else (s.unsent??=[]).push(draftCard(item))
   }
   changed(s);save();dispatch(s)
   if(held.has(s))return {id,key:item.key,notice:'Turn stopped, saved as unsent'}
   return {id,key:item.key,notice:method==='steer'?(changesSpeed?'Queued with the selected speed.':'Turn finished, queued instead'):undefined}
  }
  if(method==='answer'){resolveRequest(body);return {}}
  if(method==='stop'){
   const s=sessions.get(body.id)
   if(s&&running(s)){s.status='stopping';changed(s);await interrupt(s)}
   return {}
  }
  if(method==='connect'){await connect();return {}}
  if(method==='claude-usage'){await readUsage();return {}}
  if(method==='claude-status'){await checkClaude();return {}}
  if(method==='install-codex'){addCodex();return {}}
  if(method==='install-claude'){await checkingClaude;addClaude();return {}}
  if(method==='login'){
   requireThat(account.state==='signedOut'&&rpc,'Refresh the account connection first.')
   const result=await rpc.call('account/login/start',{type:'chatgpt'})
   const url=new URL(result.authUrl)
   requireThat(url.protocol==='https:'&&['auth.openai.com','auth0.openai.com','chatgpt.com'].includes(url.hostname),'Unexpected sign-in provider.')
   return {url:url.href}
  }
  throw Error('Unknown action.')
 }
 return {connect,action,workspaceOpen,busy:()=>[...sessions.values()].some(running),close(){closing.abort();clearTimeout(claudeWatch);const stopped=releasePreviews();for(const run of claudeRuns.values())run.controller.abort();save(3);rpc?.close();return stopped}}
}
