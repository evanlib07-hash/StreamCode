import {updater} from './updates.js'
import {permissions,dictation} from './composer.js'
import {storage} from './preferences.js'
import {splitter} from './resize.js'
import {studioBoard} from './board.js'
import {cast} from './stream-ui.js'
import {hasPrivate} from '../../shared/private.js'
import {renderMessage,protectLinks} from './markdown.js'
import {clipType,clipTitle,videoDialog} from './video.js'
import {mountIcons,badge,designs,icon,since,filesChanged,workLog,usageRows} from './ui.js'
import {modelPicker} from './model-picker.js'
import {fullTalk} from './full-talk.js'
import {talk} from './talk.js'
import {privateInfo} from './private-info.js'
import {originalText} from './private-text.js'
import {streamSafety,studioNode as $} from './stream-safe.js'
const attr=(el,key,value)=>el.setAttribute(key,String(value))
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
const appendButton=(root,label,fn,cls='popup')=>{
 const b=node('button',label,cls);b.type='button';b.onclick=fn;root.append(b);return b
}
mountIcons()
const params=new URLSearchParams(location.search)
const lab=document.body.hasAttribute('data-lab')||location.pathname==='/chat-styles'
const mock=lab?(await import('./lab.js')).preview():null
const initialStyle=params.get('style')||storage.getItem(lab?'labStyle':'design')
let design=designs.find(d=>d[0]===initialStyle)?.[0]||'carbon'
let header=document.querySelector('[name=studio]').content
let stale=false,reconnecting=false,reopenWorkspace
const board=studioBoard($('#board')),studio=$('#studio'),box=$('#prompt'),sheet=$('#sheet'),content=$('#sheetBody')
let id=lab?mock.initial:location.hash.slice(1),project=lab?'harbor':storage.getItem('project'),data={},s=null,revision=0,epoch=0,busy=false,toastTimer,pollTimer,err='',lastPrompt='',lastDecision,lastNav,lastChoice
let codingAgent='codex',agentPicked=false,agentOwner,claudeModel='',claudeModels=[],claudeModelsAt=0,claudeModelsPending,claudeModelsError=''
const isActive=()=>['running','stopping'].includes(s?.status)
const tablet=matchMedia('(max-width:1010px)'),small=matchMedia('(max-width:850px)')
const drafts=new Map(),savedDrafts=lab?null:takeDrafts(),queuedDrafts=new Map(),closed=new Set()
let paper=[],filter='all',reading=false
const preference=k=>(lab?'lab:':'live:')+k
let modeOwner=null,loading=true
const streamHeader=$('#lc-bar'),streamStage=$('#lc-stage')
let streamEnabled=false,compactSplit=false
const access=permissions({openSheet,sheet,content,button:appendButton,box,canReview:()=>canReview()})
const voice=dictation({box,api,resize,lab})
if(!lab)splitter(studio,$('#splitter'),storage)
const streamer=cast({header:streamHeader,stage:streamStage,wrapper:document.body,exit:()=>setStreaming(false)})
const queueCount=node('small','','queue-count')
queueCount.hidden=true;document.body.append(queueCount)
const privacy=streamSafety({header:streamHeader,lab,showMain:()=>setStreaming(true),onChange:()=>{updateStream();renderQueue();resize()}})
const protection=privateInfo({header:streamHeader,lab})
// Keep the same toggle available in the narrow chat-only layout.
const privateToggle=streamHeader.querySelector('.pv-toggle')
if(privateToggle)$('#streamMode').before(privateToggle)
const protectTargets=()=>protectLinks($('#conversation'),protection.enabled?hasPrivate:null)
protectTargets()
window.addEventListener('streamcode:hide-private',protectTargets)
const full=fullTalk({header:streamHeader,stage:streamStage,voice,lab,showMain:()=>setStreaming(true),privacy,talk})
const progress=$('#progress'),progressText=node('span')
progress.append(progressText)
const swarm=appendButton(progress,'Swarm hard',swarmHard,'swarm-hard')
swarm.id='swarmHard';swarm.hidden=true
swarm.title='Steer this turn to split the work among 3–4 agents'
const compactMain=matchMedia('(max-width:734px)')
function placeSwarm(){
 // Keep one control even when Stream safe parks the composer off-document.
 const parent=full.enabled||privacy.enabled||streamEnabled&&compactMain.matches?streamHeader.querySelector('.lc-right'):progress
 if(swarm.parentNode!==parent)parent.append(swarm)
}
new MutationObserver(placeSwarm).observe(document.body,{attributeFilter:['class']})
compactMain.addEventListener('change',placeSwarm)
let swarming=false
function swarmTarget(){
 if(stale||loading||swarming||s?.status!=='running'||s.request)return
 const user=s.messages.findLast(m=>m.role==='user'&&!m.steered)
 if(user&&!user.swarmHard&&(s.canSwarm??!(/\b(swarm|crew|team|squad)\b/i.test(user.text))))return user
}
async function swarmHard(){
 const user=swarmTarget()
 if(!user||busy)return
 busy=swarming=true;renderInputs()
 try{
  await api('steer',{id,swarmHard:true,startedAt:user.startedAt})
  await refresh(true)
 }catch(e){toast(alertText(e))}
 finally{busy=swarming=false;renderInputs()}
}
if(!lab){
 const review=appendButton(streamHeader.querySelector('.lc-right'),'Review request',()=>{
  if(innerWidth<735)setStreaming(false)
  $('#decision').scrollIntoView({block:'nearest'})
 },'lc-review')
 review.title='Open chat to review a pending request'
}
function setStreaming(enable){
 if(!enable&&(privacy.enabled||full.enabled))return
 streamEnabled=enable;compactSplit=false
 if(!lab)history.replaceState(null,'',location.pathname+(enable?'?stream=1':'?stream=0')+location.hash)
 document.body.classList.toggle('lc-on',enable)
 streamHeader.hidden=streamStage.hidden=!enable
 if(privateToggle){
  if(enable)streamHeader.querySelector('.lc-right').prepend(privateToggle)
  else $('#streamMode').before(privateToggle)
 }
 if(enable){
  studio.classList.add('collapsed','solo')
  studio.classList.remove('panel')
  $('#back').hidden=true
  attr($('#monitor'),'aria-pressed',false)
  updateStream()
  streamer.redraw()
 }else{
  streamer.leave()
  board.render(s,planUsage(),codingAgent==='claude'?'Claude':'Codex')
  responsive()
 }
}
function updateStream(){
 if(!streamEnabled)return
 const seconds=s?.createdAt?(Date.now()-s.createdAt)/1000:0
 const session=privacy.session(s,data.projects)
 const stats=streamer.update(session?.events||[],seconds,session?.status||'idle',session?.id||'empty',session?.snippets,session?.preview)
 updateProgress(stats.agents.find(a=>a.id==='lead'&&a.status==='active')?.task)
 full.update({session:s,stats,err})
}
function updateProgress(task){
 progress.hidden=!isActive()
 progressText.textContent=s?.request?'Waiting for you':s?.status==='stopping'?'Stopping…':task||'Planning the next step'
}
setInterval(()=>{if(streamEnabled&&isActive()&&!document.hidden)updateStream()},1000)
$('#streamMode').onclick=()=>setStreaming(true)
window.addEventListener('larp:open-main',()=>setStreaming(true))
const ready=()=>data.account?.state==='ready'
const name=()=>data.projects?.find(p=>p.id===project)
const offlineMessage='Can’t reach the local Stream Code server.'
const alertText=e=>e?.message||'Something went wrong. Try again.'
// Let the shared launcher release its preview servers when the last window
// closes. A held connection also works when the native shell exits abruptly.
if(!lab){
 let controller,retry
 async function register(){
  const current=controller=new AbortController()
  try{
   const response=await fetch('/api/workspace',{method:'POST',headers:{'content-type':'application/json','x-studio':header},body:'{}',signal:current.signal})
   if(!response.ok)return
   await response.text()
  }catch{}
  if(!current.signal.aborted)retry=setTimeout(register,1200)
 }
 reopenWorkspace=()=>{controller?.abort();clearTimeout(retry);register()}
 window.addEventListener('pagehide',()=>{controller?.abort();clearTimeout(retry)})
 window.addEventListener('pageshow',e=>{if(e.persisted)register()})
 register()
}
async function api(method,body={},type='application/json'){
 if(lab)return mock.action(method,body)
 if(stale)throw Error(err)
 const token=header
 let r
 try{
  r=await fetch('/api/'+method,{method:'POST',redirect:'error',headers:{'content-type':type,'x-studio':token},body:body instanceof Blob?body:JSON.stringify(body)})
 }catch{
  throw Error(offlineMessage)
 }
 if(token!==header)throw Error('Connection changed. Review your draft.')
 if(r.status===403){
  const hasDraft=box.value.trim()||paper.length||[...drafts.values()].some(d=>d.text.trim()||d.files.length)
  if(!hasDraft&&!sheet.open&&!voice.active&&!reading)location.reload()
  stale=true;clearTimeout(pollTimer)
  if($('#mode').value==='full')access.restore('edit')
  err='Server restarted. Reconnect to review your draft.'
  warning();renderInputs();throw Error(err)
 }
 const d=await r.json()
 if(!r.ok)throw Error(d.error)
 return d
}
// Reconnect only after a click. Check the workspace before adopting its nonce.
// The text, selection and attachments stay in the existing composer.
async function reconnect(){
 if(!stale||reconnecting||privacy.enabled)return
 const thread=id,pid=project,path=name()?.path
 reconnecting=true;warning()
 try{
  const page=await fetch('/',{cache:'no-store',redirect:'error'})
  const token=(await page.text()).match(/<meta name="studio" content="([a-f0-9]{48})">/)?.[1]
  if(!page.ok||!token)throw Error()
  const response=await fetch('/api/state',{method:'POST',redirect:'error',headers:{'content-type':'application/json','x-studio':token},body:JSON.stringify({id:thread})})
  if(!response.ok)throw Error()
  const next=await response.json()
  if(id!==thread||project!==pid||!path||!next.projects?.some(p=>p.id===pid&&p.path===path)||
     (thread&&(next.session?.id!==thread||next.session?.project!==pid))){
   err='Workspace or thread changed. Copy your draft before refreshing.'
   return
  }
  header=token;document.querySelector('[name=studio]').content=token
  stale=false;err='';revision=0;lastDecision=null;loading=true
  reopenWorkspace();await refresh(true)
 }catch{err='Could not reconnect. Your draft is still here.'}
 finally{reconnecting=false;warning()}
}
function toast(message){clearTimeout(toastTimer);$('#toast').hidden=false;$('#toast').textContent=message;toastTimer=setTimeout(()=>$('#toast').hidden=true,3000)}
async function copy(value){
 try{await navigator.clipboard.writeText(value)}
 catch{
  // A native prompt bypasses every Studio mask. Supply the original to the
  // clipboard event directly, without selecting text or displaying a dialog.
  let written=false
  const send=e=>{
   if(!e.clipboardData)return
   e.preventDefault();e.clipboardData.setData('text/plain',value);written=true
  }
  document.addEventListener('copy',send)
  try{document.execCommand('copy')}catch{}finally{document.removeEventListener('copy',send)}
  if(!written){
   if(protection.enabled){toast('Copy failed. Allow clipboard access and try again.');return false}
   window.prompt('Copy this text',value)
   return
  }
 }
 toast('Copied')
}
function openSheet(title){
 voice.cancel()
 $('#sheet strong').textContent=title;content.replaceChildren()
 if(!sheet.open)sheet.showModal()
}
$('#close').onclick=()=>sheet.close()
sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()}})
function showDesign(key,persist=true){
 design=key;document.documentElement.dataset.design=key
 if(persist)storage.setItem(lab?'labStyle':'design',key)
 for(const btn of document.querySelectorAll('[data-theme]'))attr(btn,'aria-pressed',btn.dataset.theme===key)
}
function appearance(){
 openSheet('Appearance')
 for(const [key,label,description,color] of designs){
  const b=appendButton(content,'',()=>{showDesign(key);sheet.close();layoutForDesign()},'design')
  b.dataset.theme=key;attr(b,'aria-pressed',key===design)
  const swatch=node('i');swatch.style.background=color
  const info=node('span',label);info.append(node('small',description))
  b.append(swatch,info,icon('check'))
 }
}
$('#themes').onclick=appearance
// Text that was not sent yet survives the restart for an update.
function takeDrafts(){
 try{return JSON.parse(storage.getItem('updateDrafts')||'null')}catch{return null}
 finally{storage.setItem('updateDrafts','')}
}
function saveDrafts(){
 const all=new Map(drafts)
 all.set(id||project,{text:box.value,files:paper,provider:codingAgent,claudeModel})
 if([...all.values()].some(d=>d.files.length))throw Error('Send or remove your attachments, then update.')
 storage.setItem('updateDrafts',JSON.stringify({id,project,drafts:[...all].filter(([,d])=>d.text.trim()).map(([key,{text,provider,claudeModel}])=>[key,{text,provider,claudeModel}])}))
}
function updateControls(){
 const status=node('p','','notice')
 status.setAttribute('role','status')
 status.hidden=true
 const check=appendButton(content,'Check for Updates',async()=>{
  check.disabled=true;install.hidden=true
  status.textContent='Checking for updates…';status.hidden=false
  try{
   const {status:result,installedVersion,latestVersion}=await api('updates')
   if(result==='available'){
    status.textContent='Stream Code '+latestVersion+' is available. Installed version: '+installedVersion+'.'
    install.hidden=false
   }else if(result==='current')status.textContent='Stream Code '+installedVersion+' is up to date.'
   else if(result==='source')status.textContent='This copy runs from a source checkout. Update the checkout to get a newer version.'
   else status.textContent='Desktop updates are unavailable for this system.'
  }catch(e){status.textContent=alertText(e)}
  finally{check.disabled=false}
 })
 const install=appendButton(content,'Update now',()=>{sheet.close();updates.start()},'popup primary')
 install.hidden=true
 content.append(status)
}
let accounts,accountsView,claudeWas,setupBar
function accountDialog(){
 openSheet(lab?'ChatGPT subscription':'Accounts')
 if(lab){content.append(node('p','The style preview uses sample conversations and never sends your prompts to Codex.'));return}
 accounts=node('div',null,'accounts');accountsView=null
 content.append(accounts);drawAccounts()
 voice.settings(content)
 updateControls()
 if(canUseClaude())api('claude-status').then(refreshUsage).catch(()=>{})
}
// Redraw only on a real change so a sign-in link or focused button survives polling.
function drawAccounts(){
 if(!accounts?.isConnected)return
 const a=data.account,claude=data.claude,view=JSON.stringify([a,claude,data.claudeError,project,data.limits,data.claudeLimits])
 if(view===accountsView)return drawSetup()
 accountsView=view
 const section=(title,text)=>{
  const box=node('section'),error=node('p','','notice')
  error.setAttribute('role','status');error.hidden=true
  box.append(node('h3',title),node('p',text))
  const act=(label,fn,cls)=>{
   const button=appendButton(box,label,async()=>{
    button.disabled=true;error.hidden=true
    try{await fn(box);refresh(true)}catch(e){error.textContent=alertText(e);error.hidden=false}
    finally{button.disabled=false}
   },cls)
   box.append(error)
  }
  return {box,act}
 }
 const link=(box,label,href)=>{
  const n=node('a',label,'popup');n.href=href;n.target='_blank';n.rel='noopener noreferrer';box.append(n);return n
 }
 const gpt=section('ChatGPT',{ready:'Connected with ChatGPT '+(a.plan||'')+'.',missing:a.error||'Uses Codex, which is not on this computer yet. Stream Code can add it for you.',
  installing:'Adding Codex. This can take a few minutes…',offline:a.error,signedOut:'Sign in with your ChatGPT account to use Codex.',connecting:'Connecting to Codex…',
  other:'Codex is signed in another way. Run codex login to use ChatGPT, then reconnect.'}[a.state])
 if(a.state==='ready')gpt.box.append(...usageRows(data.limits))
 if(a.state==='missing')gpt.act('Set up ChatGPT',()=>api('install-codex'),'popup primary')
 if(a.state==='signedOut')gpt.act('Sign in with ChatGPT',async box=>{
  const {url}=await api('login')
  box.querySelector('a')?.remove()
  link(box,'Continue to ChatGPT ↗',url).click()
 },'popup primary')
 if(['ready','offline','other','signedOut'].includes(a.state))gpt.act('Reconnect',()=>api('connect'))
 accounts.replaceChildren(gpt.box)
 if(!canUseClaude())return
 const own=section('Claude',{ready:'Connected with your Claude subscription.',checking:'Checking Claude Code…',installing:'This happens once. You can keep this open or close it.',
  signedOut:data.claudeCode?'Sign in with your Claude subscription to use Claude Code.':'Run claude in a terminal and sign in with your Claude subscription, then check again.',
  missing:data.claudeError||'Uses Claude Code, which is not on this computer yet. Stream Code can add it for you.'}[claude]||'Claude Code did not answer. Check again in a moment.')
 if(claude==='ready')own.box.append(...usageRows(data.claudeLimits))
 if(claude==='installing'){
  setupBar={label:node('span'),bar:node('progress')}
  setupBar.bar.setAttribute('aria-label','Claude Code setup')
  const row=node('div',null,'setup-progress');row.append(setupBar.label,setupBar.bar);own.box.append(row)
 }
 if(claude==='missing')own.act('Set up Claude',()=>api('install-claude'),'popup primary')
 if(claude==='signedOut'&&data.claudeCode)own.act('Sign in with Claude',()=>api('claude-code',{project}),'popup primary')
 if(!['ready','checking','installing','missing'].includes(claude))own.act('Check again',()=>api('claude-status'))
 if(claude==='ready'&&codingAgent!=='claude')own.act('Use Claude',async()=>{selectAgent('claude');sheet.close()})
 accounts.append(own.box);drawSetup()
}
// Update in place so the bar moves without rebuilding the buttons around it.
function claudeSetup(){
 const {phase,received,total}=data.claudeProgress||{},mb=n=>Math.round(n/1e6)
 const percent=phase==='downloading'&&total?Math.min(99,Math.floor(received/total*100)):null
 return {percent,text:phase==='installing'?'Downloaded. Installing Claude Code…':phase!=='downloading'?'Contacting Anthropic…':
  percent===null?'Downloading Claude Code… '+mb(received)+' MB':'Downloading Claude Code… '+percent+'% · '+mb(received)+' of '+mb(total)+' MB'}
}
function drawSetup(){
 if(!setupBar?.bar.isConnected)return
 const {percent,text}=claudeSetup()
 if(setupBar.label.textContent!==text)setupBar.label.textContent=text
 if(percent===null)setupBar.bar.removeAttribute('value')
 else{setupBar.bar.max=100;setupBar.bar.value=percent}
}
$('#connection').onclick=$('#account').onclick=accountDialog
const canUseClaude=()=>!lab&&!!data.claudeChat
const claudeBlocked=()=>['missing','installing','signedOut'].includes(data.claude)
const claudeReady=()=>canUseClaude()&&data.claude==='ready'
function loadClaudeModels(){
 if(!canUseClaude()||claudeModelsPending||Date.now()-claudeModelsAt<300000)return
 claudeModelsError=''
 claudeModelsPending=api('claude-models').then(({models})=>{
  claudeModels=models
  claudeModelsAt=Date.now()
  if(!models.some(model=>model.id===claudeModel))claudeModel=''
 }).catch(error=>{claudeModelsError=alertText(error)}).finally(()=>{
  claudeModelsPending=null;efforts();picker.sync();renderInputs()
 })
 picker.sync()
}
function selectAgent(agent,auto){
 agentPicked=!auto
 codingAgent=agent==='claude'&&canUseClaude()?'claude':'codex'
 agentOwner=id||project
 checkReview()
 if(codingAgent==='claude')loadClaudeModels()
 efforts();picker.sync();warning();renderInputs()
}
function projectDialog(createOnly=false){
 openSheet(createOnly?'New project':'Project folder')
 if(!createOnly&&name())content.append(node('p','Working in '+name().name),node('code',name().path))
 const form=node('form')
 form.innerHTML=createOnly?
  '<label>Project name<input name="name" maxlength="70" required autocomplete="off"></label><p>Your draft and attachments will move to a new thread in an empty folder.</p><button class="popup primary">Create project</button>':
  '<label>Open an existing folder<input name="path" placeholder="Paste an absolute folder path" autocomplete="off"></label><label>Or create a new project<input name="name" maxlength="70" placeholder="Project name" autocomplete="off"></label><p>Choose a folder you trust. Edit mode lets Codex change files there.</p><button class="popup primary">Open project</button>'
 const path=form.elements.path,label=form.elements.name,submit=form.querySelector('.primary')
 if(path){
  path.oninput=()=>{label.disabled=!!path.value};label.oninput=()=>{path.disabled=!!label.value}
 }
 const error=node('p','','notice')
 attr(error,'role','alert')
 if(path&&!lab&&/Win/.test(navigator.platform)){
  const browse=appendButton(path.parentNode,'Browse…',async()=>{
   browse.disabled=true
   try{
    const selected=await api('browse')
    if(selected.path){path.disabled=false;label.value='';path.value=selected.path;path.oninput()}
   }catch(e){error.textContent=alertText(e)}
   finally{browse.disabled=false}
  })
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  submit.disabled=true
  try{
   const selected=await api('project',{path:path?.value,name:label.value,createOnly})
   if(!sheet.open||!form.isConnected)return
   sheet.close();switchTo('',selected.id,createOnly)
  }catch(e){error.textContent=alertText(e)}
  finally{submit.disabled=false}
 }
 content.append(form,error);(path||label).focus()
}
$('#add').onclick=$('#folder').onclick=()=>projectDialog()
$('#pick').onclick=()=>{
 openSheet('Switch project')
 const create=appendButton(content,'New project…',()=>projectDialog(true),'choice')
 create.append(icon('folderPlus'))
 for(const p of data.projects||[]){
  const option=appendButton(content,p.name,()=>{sheet.close();switchTo('',p.id)},'choice')
  option.title=p.path
  if(p.id===project)option.append(icon('check'))
 }
 appendButton(content,'Open a folder…',()=>projectDialog(),'choice')
 create.focus()
}
const nudge=node('div','','project-nudge'),suggestion=node('span')
nudge.hidden=true
attr(suggestion,'role','status')
nudge.append(suggestion)
let keptDraft=false
appendButton(nudge,'Create',()=>projectDialog(true),'create-project')
appendButton(nudge,'Keep',()=>{keptDraft=true;nudge.hidden=true;box.focus()},'keep-project')
$('#compose').before(nudge)
function suggestProject(){
 const p=name()
 if(!/\b(?:new|from\s+scratch)\b/i.test(box.value)){keptDraft=false;nudge.hidden=true;return}
 nudge.hidden=!p?.hasIndex||keptDraft||loading||busy||reading||voice.active
 if(nudge.hidden)return
 const question=' already has a game. Start this in a new project?'
 if(originalText(suggestion)!==p.name+question)suggestion.replaceChildren(node('strong',p.name),question)
}
function showBoard(show,page){
 if(streamEnabled&&!show)return
 if(streamEnabled&&show)setStreaming(false)
 const floating=small.matches
 studio.classList.toggle('panel',floating&&show)
 studio.classList.toggle('solo',floating||!show)
 $('#back').hidden=!(floating&&show)
 attr($('#monitor'),'aria-pressed',show)
 if(show){
  if(tablet.matches)studio.classList.add('collapsed')
  if(page)$('#board [data-page='+page+']')?.click()
 }
}
function layoutForDesign(){
 if(streamEnabled)return
 const side=design==='harbor'||(design==='signal'&&window.innerWidth>1280)
 showBoard(!small.matches&&side,design==='signal'?'technical':'activity')
}
function responsive(){studio.classList.toggle('collapsed',tablet.matches||streamEnabled);layoutForDesign()}
showDesign(design,true)
if(!lab&&params.has('style'))history.replaceState(null,'',location.pathname+location.hash)
responsive()
small.onchange=tablet.onchange=responsive
$('#menu').onclick=$('#closeRail').onclick=$('#scrim').onclick=()=>studio.classList.toggle('collapsed')
$('#monitor').onclick=$('#back').onclick=()=>showBoard($('#monitor').getAttribute('aria-pressed')!=='true')
$('#usage').onclick=()=>lab?showBoard(true,'activity'):setStreaming(true)
$('#new').onclick=$('#quickNew').onclick=()=>switchTo('',project)
function switchTo(chat,pid,moveDraft=false){
 voice.clear();access.restore('auto')
 const current={text:box.value,files:paper,keptDraft,provider:codingAgent,claudeModel}
 if(moveDraft)drafts.delete(id||project)
 else drafts.set(id||project,current)
 id=chat;project=pid;revision=0;s=null;lastChoice=null;lastDecision=null;lastNav=null;loading=true;modeOwner=null
 updateStream()
 if(!lab)history.replaceState(null,'',location.pathname+(streamEnabled?'?stream=1':'?stream=0')+(id?'#'+id:''))
 const draft=moveDraft?current:drafts.get(id||project)
 agentOwner=draft?id||project:null;agentPicked=!!draft;codingAgent=draft?.provider==='claude'&&canUseClaude()?'claude':'codex'
 claudeModel=draft?.claudeModel??storage.getItem(preference('claude-model'))??''
 if(codingAgent==='claude')loadClaudeModels()
 efforts();picker.sync()
 keptDraft=!moveDraft&&!!draft?.keptDraft
 box.value=draft?.text||'';paper=draft?.files||[];files();resize()
 $('#conversation').replaceChildren();$('#patches')?.remove();$('#decision').hidden=true;$('#pending').hidden=true;queueCount.hidden=true;queueView=null
 $('#search').value='';filter='all';closed.delete(pid)
 if(tablet.matches||streamEnabled)studio.classList.add('collapsed')
 board.clear();if(design==='signal')$('#board [data-page=technical]').click();renderInputs();refresh(true);if(!small.matches)box.focus()
}
function switchFilter(){
 openSheet('Show threads')
 for(const [key,label] of [['all','All threads'],['active','Working'],['done','Completed'],['error','Interrupted or failed']]){
  const btn=appendButton(content,label,()=>{filter=key;navigation();sheet.close()},'choice')
  if(filter===key)btn.append(icon('check'))
 }
}
$('#filter').onclick=switchFilter
$('#search').oninput=navigation
function confirmDelete(item){
 openSheet('Delete thread?')
 content.append(node('p','Delete “'+item.title+'” and its local chat history? Your project files will stay in place.'))
 appendButton(content,'Cancel',()=>sheet.close()).focus()
 appendButton(content,'Delete thread',async e=>{
  const button=e.currentTarget
  button.disabled=true
  try{
   await api('delete',{id:item.id})
   sheet.close()
   if(id===item.id)switchTo('',item.project)
   else refresh(true)
   drafts.delete(item.id)
   for(const [key,value] of queuedDrafts)if(value.id===item.id)queuedDrafts.delete(key)
   // An explicit empty value keeps a deleted thread from resurfacing via legacy fallback.
   if(storage.getItem('recentThread')===item.id)storage.setItem('recentThread','')
  }catch(error){button.disabled=false;toast(alertText(error))}
 },'popup delete-thread')
}
function navigation(){
 if(!data.projects)return
 const search=$('#search').value.trim().toLowerCase()
 const key=JSON.stringify([id,project,search,filter,[...closed],data.projects,data.chats.map(c=>[c.id,c.title,c.status,c.pendingApproval])])
 if(lastNav===key)return
 lastNav=key
 attr($('#filter'),'aria-pressed',filter!=='all')
 const target=$('#projects')
 target.replaceChildren()
 for(const p of data.projects){
  const chats=data.chats.filter(c=>c.project===p.id&&(!search||(c.title+' '+p.name).toLowerCase().includes(search))&&
   (filter==='all'||filter==='done'&&c.status==='idle'||filter==='active'&&['running','stopping'].includes(c.status)||filter===c.status))
  if(!chats.length&&(search||filter!=='all'))continue
  const fold=closed.has(p.id)&&!search
  const row=node('div','','project-head')
  const toggle=appendButton(row,'',()=>{if(fold)closed.delete(p.id);else closed.add(p.id);navigation()},'fold')
  toggle.append(icon(fold?'next':'chevron'));toggle.title=fold?'Expand project':'Collapse project';attr(toggle,'aria-label',toggle.title)
  const b=appendButton(row,'',()=>switchTo('',p.id),'project-name')
  b.append(badge(p.name),node('span',p.name));attr(b,'aria-label',p.name);b.title=p.path
  const plus=appendButton(row,'',()=>switchTo('',p.id),'project-add')
  plus.append(icon('plus'));plus.title='New thread in '+p.name;attr(plus,'aria-label',plus.title)
  target.append(row)
  if(fold)continue
  if(!id&&p.id===project){
   const n=appendButton(target,'New thread',()=>box.focus(),'topic new-thread');attr(n,'aria-current',true)
  }
  for(const item of chats){
   const line=node('div','','thread-row')
   target.append(line)
   const x=appendButton(line,'',()=>switchTo(item.id,p.id),'topic')
   attr(x,'aria-current',item.id===id);x.title=item.title
   const state=item.pendingApproval?'Approval':item.status==='running'?'Working':item.status==='stopping'?'Stopping':item.status==='error'?'Stopped':since(item.updatedAt)
   const time=node('small',state);time.dataset.status=item.pendingApproval?'approval':item.status
   x.append(node('span',item.title),time)
   if(!lab&&!['running','stopping'].includes(item.status)){
    const del=appendButton(line,'',()=>confirmDelete(item),'thread-delete')
    del.title='Delete thread';attr(del,'aria-label','Delete thread '+item.title)
    del.append(icon('x'))
   }
  }
 }
 if(!target.childElementCount)target.append(node('p','No matching threads','empty-result'))
}
function selectOptions(el,list,want){
 el.replaceChildren()
 for(const x of list)el.append(new Option(x.label,x.value))
 if(list.some(x=>x.value===want))el.value=want
}
function efforts(effort){
 const m=selectedModel(),levels=m?.efforts||[]
 const options=levels.map(value=>({value,label:value[0].toUpperCase()+value.slice(1)}))
 if(codingAgent==='claude'&&levels.length)options.unshift({value:'',label:'Auto'})
 const saved=storage.getItem(modelPreference('effort'))
 const previous=codingAgent==='claude'?(s?.claudeModel===claudeModel?s.claudeEffort:undefined):(s?.model===m?.id?s?.effort:undefined)
 selectOptions($('#effort'),options,effort??saved??previous??m?.effort)
}
const selectedModel=()=>codingAgent==='claude'?claudeModels.find(m=>m.id===(claudeModel||'default')):data.models?.find(m=>m.id===$('#model').value)
// Claude reports its limits only when asked. Codex sends them on its own.
function planUsage(){return codingAgent==='claude'?data.claudeLimits:data.limits}
function refreshUsage(){if(claudeReady())api('claude-usage').then(()=>refresh()).catch(()=>{})}
function claudeDefault(){
 const name=claudeModels.find(m=>m.id==='default')?.name
 return name?'Default · '+name:'Claude default'
}
const modelPreference=key=>preference(codingAgent+':'+(selectedModel()?.id||'default')+':'+key)
const fastSetting=()=>selectedModel()?.fast?storage.getItem(modelPreference('fast'))==='true':undefined
const canReview=()=>codingAgent==='codex'||!!selectedModel()?.auto
// Automatic review depends on the Claude model. Ask about commands without it.
const checkReview=()=>{if(access.params().mode==='auto'&&!canReview())access.restore('edit')}
const canSteer=()=>codingAgent===(s?.provider==='claude'?'claude':'codex')&&(fastSetting()===undefined||fastSetting()===!!s?.fast)
const picker=modelPicker({trigger:$('#modelPick'),model:$('#model'),effort:$('#effort'),
 speed:{available:()=>!!selectedModel()?.fast,enabled:()=>fastSetting()===true,toggle:()=>{
  storage.setItem(modelPreference('fast'),String(!fastSetting()))
  renderInputs();renderQueue()
 }},
 agents:{available:canUseClaude,current:()=>codingAgent,select:selectAgent,
  // An older model stays listed only while this chat still uses it.
  models:()=>[{value:'',label:claudeDefault()},
   ...claudeModels.filter(m=>m.id!=='default'&&(!m.older||m.id===claudeModel)).map(m=>({value:m.id,label:m.name}))],
  model:()=>claudeModel,chooseModel:value=>{claudeModel=value;storage.setItem(preference('claude-model'),value);checkReview();efforts();picker.sync();renderInputs();renderQueue()},
  modelStatus:()=>claudeModelsPending?'Loading Claude models…':claudeModelsError,
  refreshModels:loadClaudeModels,usage:planUsage,refreshUsage}})
$('#model').onchange=()=>{storage.setItem(preference('model'),$('#model').value);efforts();renderInputs();renderQueue()}
$('#effort').addEventListener('change',()=>{storage.setItem(modelPreference('effort'),$('#effort').value);renderQueue()})
function controls(){
 const current=id||project
 if(modeOwner!==current){access.restore(s?.mode);modeOwner=current}
 if(agentOwner!==current){
  agentOwner=current;agentPicked=!!s;codingAgent=s?.provider==='claude'&&canUseClaude()?'claude':'codex'
  claudeModel=s?.claudeModel??storage.getItem(preference('claude-model'))??''
  checkReview()
  if(codingAgent==='claude')loadClaudeModels()
  efforts();picker.sync()
 }
 // Start new chats with the account that is connected.
 if(!agentPicked&&!lab&&!busy){
  const agent=!ready()&&!['connecting','installing'].includes(data.account.state)&&claudeReady()?'claude':ready()?'codex':codingAgent
  if(agent!==codingAgent)selectAgent(agent,true)
 }
 if(claudeWas!==data.claude){
  claudeWas=data.claude
  if(codingAgent==='claude'&&claudeReady())loadClaudeModels()
 }
 const list=data.models
 const key=JSON.stringify([id,list])
 if(lastChoice===key)return
 lastChoice=key
 const selected=s?.model||storage.getItem(preference('model'))||list.find(m=>m.default)?.id
 selectOptions($('#model'),list.map(m=>({label:m.name,value:m.id})),selected)
 if(!list.length)$('#model').append(new Option('Codex',''))
 efforts()
}
sheet.addEventListener('close',renderInputs)
function renderInputs(){
 suggestProject()
 const active=isActive()
 const steering=active&&canSteer()
 const providerReady=codingAgent==='claude'?canUseClaude()&&!claudeBlocked():ready()
 swarm.hidden=!swarmTarget()
 swarm.disabled=busy
 $('#send').disabled=stale||loading||voice.active||busy||reading||!providerReady||(!box.value.trim()&&!paper.length)||s?.status==='stopping'||(active&&!steering&&s?.queue?.length>=5)
 $('#videoPrompt').disabled=$('#attach').disabled=$('#dictate').disabled=busy||loading||reading||voice.active
 $('#mode').disabled=stale||loading||busy||voice.active
 $('#accessNote').classList.toggle('full',active&&s?.mode==='full')
 $('#accessNote').textContent=active?(s.mode==='full'?'Full access running':'For next prompt'):''
 $('#stop').hidden=!active;$('#stop').disabled=s?.status==='stopping'
 $('#queue').hidden=$('#steerHint').hidden=!steering
 $('#queue').disabled=$('#send').disabled||s?.queue?.length>=5
 const reason=steering&&s?.request?'Resolve the request to steer':steering&&access.params().mode!==s.mode?'Match running permissions to steer':''
 $('#steerHint').textContent=(reason||'Enter to steer')+' · Tab to queue'
 if(reason)$('#send').disabled=true
 const label=active?(steering?'Steer':'Queue follow-up'):'Send'
 attr($('#send'),'aria-label',label);$('#send').title=label
 box.placeholder=active?(steering?'Steer '+(codingAgent==='claude'?'Claude':'Codex')+', or press Tab to queue…':'Queue a follow-up…'):s?'Ask for a follow-up…':'Ask anything, or drop files here…'
}
function fitPrompt(){
 box.style.height='auto'
 box.style.height=Math.max(48,box.scrollHeight)+'px'
}
function resize(){fitPrompt();renderInputs()}
// Splitting panes or switching to the narrow chat can wrap a draft without
// firing input. Only react to width changes to avoid a resize feedback loop.
let promptWidth=0
new ResizeObserver(([entry])=>{
 const width=entry.contentRect.width
 if(width&&width!==promptWidth&&box.value)requestAnimationFrame(fitPrompt)
 promptWidth=width
}).observe(box)
function files(){
 const target=$('#files');target.replaceChildren();target.hidden=!paper.length
 paper.forEach((item,index)=>{
  const tag=node('div','','file-tag')
  if(item.type===clipType){
   const preview=appendButton(tag,'',()=>openClip(null,item),'clip-badge')
   const img=node('img');img.src=item.data[0].url;img.alt=''
   preview.title='Review video prompt';preview.append(img,icon('video'),node('span',clipTitle(item)))
  }else{
   if(item.type.startsWith('image/')){const img=node('img');img.src=item.data;img.alt=item.name;tag.append(img)}
   else tag.append(icon('file'))
   tag.append(node('span',item.name))
  }
  const remove=appendButton(tag,'',()=>{paper.splice(index,1);files();renderInputs()},'remove')
  remove.append(icon('x'));attr(remove,'aria-label','Remove '+item.name)
  target.append(tag)
 })
}
function openClip(file,existing){
 if(sheet.open||busy||reading||voice.active)return
 if(!existing&&paper.length>=4)return toast('Attach up to four files.')
 if(!existing&&paper.some(x=>x.type===clipType))return toast('Remove the attached clip before adding another.')
 const source=id||project
 openSheet('Video prompt')
 videoDialog({sheet,content,node,appendButton,icon,voice,model:selectedModel(),lab,file,existing,save:item=>{
  if(source!==(id||project))throw Error('The active conversation changed. Reopen this clip in your new chat.')
  const other=paper.filter(x=>x!==existing)
  if(other.reduce((n,x)=>n+x.size,item.size)>6*1024*1024)throw Error('Files must total 6 MB or less. Try a shorter clip.')
  paper=[...other,item];files();renderInputs()
  requestAnimationFrame(()=>box.focus())
 }})
}
$('#videoPrompt').onclick=()=>openClip(undefined,paper.find(x=>x.type===clipType))
async function attach(selected){
 const source=id||project
 if(reading||busy||sheet.open||voice.active)return
 const video=selected.find(f=>f.type.startsWith('video/')||/\.(mp4|m4v|webm|mov|mkv)$/i.test(f.name))
 if(video)return selected.length===1?openClip(video):toast('Attach the video separately so you can review it first.')
 reading=true;renderInputs()
 try{
  const next=[...paper]
  for(const f of selected){
   if(next.length>=4)throw Error('Attach up to four files.')
   if(f.size+next.reduce((n,x)=>n+x.size,0)>6*1024*1024)throw Error('Files must total 6 MB or less.')
   let type=f.type,data
   if(['image/png','image/jpeg','image/webp'].includes(type)){
    data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error('Unable to read image.'));r.readAsDataURL(f)})
   }else{
    if(f.size>320000||type.startsWith('image/')||type.startsWith('video/'))throw Error('Choose PNG, JPEG, WebP or a small text file.')
    type='text/plain';data=await f.text()
    if(data.includes('\0')||data.includes('\ufffd'))throw Error('Choose UTF-8 text files.')
    if(data.length+next.reduce((n,x)=>n+(x.type===type?x.data.length:0),0)>80000)throw Error('Text files can total up to 80,000 characters.')
   }
   next.push({name:f.name,size:f.size,type,data})
  }
  if(source===(id||project)){paper=next;files();box.focus()}
 }catch(e){toast(e.message)}
 finally{reading=false;renderInputs()}
}
$('#attach').onclick=()=>$('#file').click()
$('#file').onchange=e=>{void attach([...e.target.files]);e.target.value=''}
box.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();attach([...e.clipboardData.files])}}
document.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('#compose').classList.add('drag')}}
document.ondragleave=e=>{if(!e.relatedTarget)$('#compose').classList.remove('drag')}
document.ondrop=e=>{e.preventDefault();if(privacy.enabled)return;$('#compose').classList.remove('drag');attach([...e.dataTransfer.files])}
box.oninput=resize
box.onkeydown=e=>{
 if(e.shiftKey||e.isComposing)return
 const queue=e.key==='Tab'&&isActive()&&(box.value.trim()||paper.length)
 if(e.key!=='Enter'&&!queue)return
 e.preventDefault()
 const button=$(queue?'#queue':'#send')
 if(!button.disabled)$('#compose').requestSubmit(button)
}
$('#compose').onsubmit=async e=>{
 e.preventDefault()
 if((e.submitter||$('#send')).disabled)return
 const text=box.value,initial=id,initialProject=project
 const queueing=isActive(),sending=paper
 const model=codingAgent==='claude'?claudeModel:$('#model').value,allowAudio=selectedModel()?.audio
 // Switching models can change how a clip is delivered. Let the author
 // review the local transcript before committing a prompt or queue entry.
 const pending=sending.find(item=>item.audio&&!allowAudio&&!item.transcript)
 if(pending)return openClip(undefined,pending)
 const args={id,project,text,attachments:[],provider:codingAgent,model,effort:$('#effort').value,fast:fastSetting(),...access.params()}
 busy=true;renderInputs()
 try{
  for(const item of sending){
   const {name,type,data,duration}=item,attachment={name,type,data,duration}
   if(item.audio&&allowAudio)attachment.audio=item.audio
   else if(item.transcript)attachment.transcript=item.transcript
   // Hand over the original recording only once the author sends it.
   if(item.type===clipType&&item.blob&&!lab){
    item.clip??=(await api('clip',item.blob,'application/octet-stream')).id
    attachment.clip=item.clip
   }
   args.attachments.push(attachment)
  }
  const queueOnly=e.submitter?.id==='queue'||!canSteer()
  const reply=await api(queueing?(queueOnly?'queue':'steer'):'send',args)
  if(reply.notice)toast(reply.notice)
  if(reply.key&&sending.length)queuedDrafts.set(reply.key,{id:initial,text,files:sending})
  if(id===initial&&project===initialProject){
   if(box.value===text)box.value=''
   paper=[];files()
   drafts.delete(id||project)
   if(!id){id=reply.id;modeOwner=id;agentOwner=id;loading=true;if(!lab)history.replaceState(null,'','#'+id)}
   resize();box.focus()
  }
  refresh(true)
 }catch(e){toast(alertText(e))}
 finally{busy=false;renderInputs()}
}
$('#stop').onclick=async()=>{
 try{await api('stop',{id});refresh(true)}catch(e){toast(alertText(e))}
}
function decision(request){
 const target=$('#decision')
 if(lastDecision===request?.key)return
 lastDecision=request?.key;target.hidden=!request;target.replaceChildren()
 if(!request)return
 const inputs=new Map(),key=request.key
 async function answer(allow){
  const answers=Object.fromEntries([...inputs].map(([k,n])=>[k,n.value]))
  try{await api('answer',{id,key,allow,answers});target.hidden=true;refresh(true)}
  catch(e){toast(alertText(e))}
 }
 if(request.kind==='questions'){
  for(const q of request.questions){
   const label=node('label',q.question),input=node('input');label.append(input);target.append(label);inputs.set(q.id,input)
   for(const option of q.options||[])appendButton(label,option.label,()=>{input.value=option.label}).title=option.description
  }
  appendButton(target,'Reply',()=>answer(true),'primary')
 }else{
  target.append(node('strong',request.kind==='command'?'Allow this command?':'Allow this file change?'))
  for(const text of [request.reason,request.path,request.host])if(text)target.append(node('p',text))
  if(request.command)target.append(node('pre',request.command))
  if(request.kind==='file')target.append(node('p',request.changes?.length?'The reported patch may be incomplete.':'No patch was provided for review.'))
  for(const file of request.changes||[]){
   target.append(node('p',file.kind.type+' · '+file.path),node('pre',file.diff))
  }
  appendButton(target,'Allow once',()=>answer(true),'primary')
  appendButton(target,'Decline',()=>answer(false))
 }
}
function changesCard(text){
 const totals=filesChanged(text)
 if(!totals.length)return
 const group=node('div','','patches')
 const head=node('div','','patch-heading')
 const fold=appendButton(head,'',()=>{group.classList.toggle('expanded');attr(fold,'aria-expanded',group.classList.contains('expanded'))},'toggle-files')
 const counts=rows=>{
  const more=rows.reduce((n,r)=>n+r.add,0),less=rows.reduce((n,r)=>n+r.del,0)
  const wrap=node('span','','counts')
  wrap.append(node('b','+'+more),node('b','−'+less))
  return wrap
 }
 attr(fold,'aria-expanded',false)
 fold.append(icon('next'),totals.length+(totals.length===1?' changed file':' changed files'),counts(totals))
 const diff=appendButton(head,'',()=>showBoard(true,'changes'),'open-diff')
 diff.append(icon('diff'),'Open diff')
 group.append(head)
 for(const row of totals){
  const line=appendButton(group,'',()=>showBoard(true,'changes'),'changed-file')
  line.append(icon('file'),node('span',row.path),counts([row]))
 }
 return group
}
function messages(){
 const root=$('#conversation'),scroll=$('#chat'),messages=s?.messages||[]
 const follow=lastPrompt!==id||scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<100
 lastPrompt=id
 $('#intro').hidden=messages.length>0
 studio.classList.toggle('empty',!messages.length)
 const latest=messages.findLastIndex(m=>m.role==='user'&&!m.steered)
 for(let i=0;i<messages.length;i++){
  const m=messages[i],user=m.role==='user'
  if(!root.children[i])root.append(node('article'))
  const row=root.children[i]
  if(m.role==='assistant')row.dataset.provider=m.provider==='claude'?'claude':'codex'
  else delete row.dataset.provider
  if(!row.body||row.dataset.role!==m.role){
   row.dataset.role=m.role;row.body=node('div');row.replaceChildren(row.body)
   if(m.role!=='notice'){
    const bar=node('div','','message-actions')
    if(m.startedAt){const date=new Date(m.startedAt);bar.append(node('time',date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})))}
    const clipboard=appendButton(bar,'',()=>copy(row.body.original),'copy-message')
    clipboard.append(icon('copy'));clipboard.title='Copy message';attr(clipboard,'aria-label','Copy message')
    if(user){
     const reuse=appendButton(bar,'',()=>{box.value=[box.value,m.text].filter(Boolean).join('\n');resize();box.focus()},'reuse')
     reuse.append(icon('write'));reuse.title='Reuse prompt';attr(reuse,'aria-label','Reuse prompt')
    }
    row.append(bar)
   }
  }
  if(row.body.original!==m.text){
   renderMessage(row.body,m,{copy});row.body.original=m.text
   if(m.steered)row.body.prepend(node('small','steered','steered'))
   if(m.attachments?.length){
    const files=node('div','','file-labels')
    for(const item of m.attachments){
     const tag=node('span'),clip=item.type===clipType;tag.append(icon(clip?'video':'file'),clip?clipTitle(item):item.name);tag.title=item.name;files.append(tag)
    }
    row.body.prepend(files)
   }
  }
  if(user){
   if(m.swarmHard&&!row.querySelector('.swarm-chip')){
    const chip=node('small','Swarm hard','swarm-chip')
    chip.title='Steered the running turn to use parallel agents'
    row.body.after(chip)
   }
   const start=m.eventStart??(i===latest?0:null)
   const finish=m.eventEnd??s.events.length
   const working=i===latest&&isActive()
   const key=[start,finish,working,m.finishedAt].join('/')
   if(row.logKey!==key&&start!=null){
    row.logKey=key
    const open=row.log?.open
    row.log?.remove()
    if(finish>start||working||m.finishedAt){
     row.log=workLog(s,m,s.events.slice(start,finish),working)
     row.log.open=open===true;row.append(row.log)
    }
   }
  }
 }
 while(root.children.length>messages.length)root.lastChild.remove()
 const after=$('#patches')
 if(s?.diff){
  if(after?.original!==s.diff){
   after?.remove()
   const card=changesCard(s.diff)
   if(card){card.id='patches';card.original=s.diff;root.after(card)}
  }
 }else after?.remove()
 if(follow)scroll.scrollTop=scroll.scrollHeight
 updateJump()
}
function updateJump(){
 const v=$('#chat')
 $('#latest').hidden=v.scrollHeight-v.scrollTop-v.clientHeight<120
}
$('#chat').onscroll=updateJump
$('#latest').onclick=()=>$('#chat').scrollTo({top:$('#chat').scrollHeight,behavior:'smooth'})
let warningView
function warning(){
 const target=$('#warning')
 // Only ask for the account the selected agent uses.
 const usesClaude=codingAgent==='claude'&&canUseClaude(),state=data.account?.state
 const waiting=usesClaude?data.claude==='installing'&&claudeSetup().text:
  {connecting:'Connecting to Codex…',installing:'Adding Codex. This can take a few minutes…'}[state]
 const needs=usesClaude?claudeBlocked()&&(waiting||(data.claude==='missing'?'Set up Claude to start coding.':'Sign in with Claude to start coding.')):
  !ready()&&(waiting||(canUseClaude()?'Connect ChatGPT or Claude to start coding.':'Connect ChatGPT to start coding.'))
 const message=err||data.storageError||needs||''
 const action=stale?(reconnecting?'Reconnecting…':'Reconnect'):err===offlineMessage?'Retry':!err&&needs&&!waiting?'Connect':''
 const view=JSON.stringify([message,action])
 if(view===warningView)return
 warningView=view
 target.replaceChildren(node('span',message))
 target.hidden=!message
 if(message&&action)appendButton(target,action,stale?reconnect:err===offlineMessage?()=>refresh(true):accountDialog,'').disabled=reconnecting
}
let queueView=null
const expanded=new Set()
function renderQueue(){
 const root=$('#pending'),queue=s?.queue||[],unsent=s?.unsent||[],owner=id
 queueCount.hidden=!queue.length
 queueCount.textContent=queue.length+' queued'
 // Keep focus and scroll position through unrelated streaming updates.
 const view=JSON.stringify([owner,privacy.enabled,s?.status,s?.mode,s?.fast,!!s?.request,codingAgent,selectedModel()?.id,$('#effort').value,fastSetting(),queue,unsent])
 if(queueView===view)return
 queueView=view
 root.replaceChildren()
 root.hidden=privacy.enabled||!(queue.length+unsent.length)
 const keys=new Set([...queue,...unsent].map(item=>item.key))
 for(const [key,value] of queuedDrafts)if(value.id===owner&&!keys.has(key))queuedDrafts.delete(key)
 if(root.hidden)return
 function draw(item,i,draft){
  const {key,text,attachments,mode,model,effort,fast,provider}=item
  const card=node('div','','queued-card'),bar=node('div','','queued-bar')
  const meta=[draft?'Unsent':'Queued '+(i+1),mode&&access.label(mode),provider==='claude'?'Claude':null,model!==selectedModel()?.id&&model,effort!==$('#effort').value&&effort,fast&&'Fast']
  bar.append(node('span',meta.filter(Boolean).join(' · ')))
  card.append(bar);root.append(card)
  async function act(method,edit=false,up=false){
   if(busy||loading||owner!==id||reading||voice.active)return
   const prev=queuedDrafts.get(key)
   busy=true;renderInputs()
   try{
    const result=await api(method,{id,key,draft,up})
    if(result.notice)toast(result.notice)
    if(edit&&owner===id){
     const useClaude=provider==='claude'
     if(!box.value&&!paper.length&&(useClaude?canUseClaude():data.models.some(m=>m.id===model))){
      selectAgent(useClaude?'claude':'codex')
      if(useClaude)claudeModel=model||''
      else $('#model').value=model
      if(typeof fast==='boolean'&&selectedModel()?.fast)storage.setItem(modelPreference('fast'),String(fast))
      efforts(effort);picker.sync()
      if(mode&&mode!=='full')access.restore(mode)
     }
     box.value=[box.value,prev?.text??text].filter(Boolean).join('\n')
     if(prev){paper=[...paper,...prev.files];files()}
     else if(attachments?.length)toast('Select the attachments again before sending.')
     resize();box.focus()
    }
    await refresh(true)
   }catch(e){toast(alertText(e))}
   finally{busy=false;renderInputs()}
  }
  if(!draft){
   if(i>0)attr(appendButton(bar,'↑',()=>act('move',false,true),''),'aria-label','Move up')
   if(i<queue.length-1)attr(appendButton(bar,'↓',()=>act('move'),''),'aria-label','Move down')
   const steer=appendButton(bar,'Steer now',()=>act('steer'),'')
   steer.disabled=!!s.request||mode!==s.mode||s.status!=='running'||(provider==='claude')!==(s.provider==='claude')||(fast!==undefined&&fast!==!!s.fast)
   if(steer.disabled)steer.title=s.request?'Resolve the request before steering':'Steering requires matching running permissions'
  }
  appendButton(bar,draft?'Restore':'Edit',()=>act('unqueue',true),'')
  const remove=appendButton(bar,draft?'Discard':'×',()=>act('unqueue'),'')
  if(!draft)attr(remove,'aria-label','Remove')
  if(text){
   const body=appendButton(card,text,()=>{
    if(expanded.has(key))expanded.delete(key);else expanded.add(key)
    attr(body,'aria-expanded',String(expanded.has(key)))
   },'queued-text')
   attr(body,'aria-expanded',String(expanded.has(key)))
  }
  for(const file of attachments||[])card.append(node('span',file.name,'queued-file'))
 }
 queue.forEach((item,i)=>draw(item,i,false))
 unsent.forEach((item,i)=>draw(item,i,true))
}
function render(){
 if(!streamEnabled)board.render(s,planUsage(),codingAgent==='claude'?'Claude':'Codex')
 updateStream()
 if(s)project=s.project
 if(!name())project=data.projects[0].id
 if(!lab)storage.setItem('project',project)
 streamer.project(project)
 navigation();controls();renderInputs()
 const p=name()
 $('#folder').replaceChildren(badge(p.name),node('span',p.name));$('#folder').title=p.path
 $('#pick').replaceChildren(badge(p.name),p.name,icon('chevron'))
 $('#title').textContent=s?.title||'New thread'
 $('#title').title=s?.title||p.path
 const a=data.account
 const plan=a.plan&&a.plan!=='unknown'?a.plan[0].toUpperCase()+a.plan.slice(1):''
 const viaClaude=claudeReady()&&(codingAgent==='claude'||!ready()),connected=ready()||claudeReady()
 const pendingAccount=data.claude==='installing'?'Adding Claude…':{connecting:'Connecting…',installing:'Adding Codex…'}[a.state]
 $('#accountName').textContent=lab?'Preview':viaClaude?'Claude':ready()?('ChatGPT '+plan):pendingAccount||'Connect an account'
 $('#account').classList.toggle('ready',connected)
 $('#connection').hidden=false;$('#connection').title=viaClaude?'Claude connected':ready()?'ChatGPT connected':'Connect ChatGPT or Claude'
 $('#connection').textContent=lab?'Preview':viaClaude?'Claude':ready()?'ChatGPT':pendingAccount||'Sign in'
 $('#connection').classList.toggle('ready',connected)
 drawAccounts();picker.renderUsage()
 if(!streamEnabled)updateProgress(s?.events?.at(-1)?.task)
 renderQueue()
 warning();decision(s?.request);messages()
}
async function refresh(force=false){
 clearTimeout(pollTimer)
 const t=++epoch
 try{
  const next=await api('state',{id,since:force?0:revision})
  if(t!==epoch)return
  if(err){err='';warning()}
  if('session' in next||next.projects){
   data=next;s=data.session||null;loading=false
   if(!s&&id){id='';history.replaceState(null,'',location.pathname)}
   if(!lab&&id)storage.setItem('recentThread',id)
   render();revision=data.version
  }
 }catch(e){if(t===epoch){err=alertText(e);warning()}}
 finally{if(t===epoch&&!stale)pollTimer=setTimeout(()=>refresh(),isActive()?185:1100)}
}
if(!lab)matchMedia('(max-width:734px)').addEventListener('change',e=>{
 if(e.matches&&streamEnabled&&!privacy.enabled&&!full.enabled){
  setStreaming(false);compactSplit=true
 }else if(!e.matches&&compactSplit)setStreaming(true)
})
if(!lab&&params.get('stream')!=='0'&&innerWidth>=735)setStreaming(true)
if(lab)mock.mount({designs,switchTo,showDesign:key=>{showDesign(key);layoutForDesign()},getDesign:()=>design,refresh:()=>refresh(true)})
if(!lab)window.addEventListener('storage',e=>{
 if(e.key===storage.key('design')&&designs.some(d=>d[0]===e.newValue)){showDesign(e.newValue,false);layoutForDesign()}
})
document.onvisibilitychange=()=>{if(!document.hidden)refresh(true)}
document.onkeydown=e=>{
 if(privacy.enabled)return
 if(document.querySelector('dialog[open]'))return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();studio.classList.remove('collapsed');$('#search').focus();return}
 if(lab&&!e.target.matches('textarea,input,select')&&/^[1-5]$/.test(e.key))$('#lab [data-theme="'+designs[Number(e.key)-1][0]+'"]').click()
 if(e.key.toLowerCase()==='n'&&(e.metaKey||e.ctrlKey)&&e.shiftKey){e.preventDefault();switchTo('',project)}
 if(e.key==='Escape'&&small.matches){showBoard(false);studio.classList.add('collapsed')}
}
const updates=lab?null:updater({bar:$('#update'),api,save:saveDrafts,discard:()=>storage.setItem('updateDrafts','')})
if(savedDrafts){
 for(const [key,draft] of savedDrafts.drafts)drafts.set(key,{...draft,files:[]})
 if(!location.hash)id=savedDrafts.id
 project=savedDrafts.project
 const draft=drafts.get(id||project)
 if(draft){box.value=draft.text;agentPicked=true;agentOwner=id||project;codingAgent=draft.provider;claudeModel=draft.claudeModel;resize()}
}
privacy.restore()
full.restore()
renderInputs();refresh(true)
