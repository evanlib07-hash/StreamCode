import {safeLabel} from './stream-safe.js'

const channelName=/^[a-z0-9_]{1,25}$/
const links=/(?:[a-z][a-z+.-]*:\/\/|www\.|(?:https?|ftp|javascript|data|mailto):|(?:[\p{L}\d-]+\.)+[\p{L}]{2,}(?:\b|[/?#])|\b(?:\d{1,3}\.){3}\d{1,3}\b)/iu
const blocked=/\b(?:motherfuck\w*|fuck\w*|shit\w*|bullshit|bitch\w*|assholes?|cunts?|dicks?|bastards?|piss\w*|nigg(?:a|er)s?|fagg?ots?|whore\w*|sluts?|porn\w*|kys)\b/i
function allowed(raw){
 const value=raw.normalize('NFKC').trim()
 if(!value||value.length>180||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value)||safeLabel(value)!==value)return ''
 const check=value.toLowerCase().replace(/\s*(?:\[\.\]|\(dot\))\s*|\s+\.\s+/g,'.')
 const normalized=check.replace(/[01345@$!]/g,c=>({'0':'o','1':'i','3':'e','4':'a','5':'s','@':'a','$':'s','!':'i'})[c])
 return links.test(check)||blocked.test(check)||blocked.test(normalized)?'':value
}

// In memory for the current connection. Never renumber while votes are arriving.
export function ideaQueue(){
 const entries=new Map(),viewers=new Map()
 let serial=0
 return {entries,accept({id,name,text,owner=false},now=Date.now()){
  if(!id||typeof text!=='string'||text.length>256)return false
  const command=/^!(idea|vote) +(.+)$/iu.exec(text)
  if(!command)return false
  const viewer=viewers.get(id)||{idea:-Infinity,vote:-Infinity}
  if(!viewers.has(id)&&viewers.size>=5000){
   for(const [key,v] of viewers)if(Math.max(v.idea,v.vote)<now-15000)viewers.delete(key)
   if(viewers.size>=5000)return false
  }
  const payload=command[2].trim()
  if(command[1].toLowerCase()==='idea'){
   if(now-viewer.idea<15000||entries.size>=30)return false
   const idea=allowed(payload)
   if(!idea)return false
   const author=owner?'Host':allowed(name||'').slice(0,32)||'Viewer'
   entries.set(++serial,{number:serial,author,id,idea,votes:new Set()})
   viewer.idea=now
  }else{
   if(now-viewer.vote<2000||!/^\d{1,8}$/.test(payload))return false
   const entry=entries.get(Number(payload))
   if(!entry||entry.id===id||entry.votes.has(id)||entry.votes.size>=5000)return false
   entry.votes.add(id)
   viewer.vote=now
  }
  viewers.set(id,viewer)
  return true
 }}
}

export function ircMessage(line,channel){
 // Trust the server prefix, not arbitrary username strings in the message.
 const found=/^(?:@[^ ]+ )?:([a-z0-9_]{1,25})![^ ]+ PRIVMSG #([a-z0-9_]+) :(.+)$/i.exec(line)
 if(!found||found[2].toLowerCase()!==channel)return
 const id=found[1].toLowerCase()
 return {id,name:id,text:found[3],owner:id===channel}
}
function twitch(channel,{receive,live,fail,signal}){
 const socket=new WebSocket('wss://irc-ws.chat.twitch.tv:443')
 const timer=setTimeout(fail,15000)
 signal.addEventListener('abort',()=>{clearTimeout(timer);socket.close()},{once:true})
 socket.onopen=()=>{
  if(signal.aborted)return
  const nick='justinfan'+crypto.getRandomValues(new Uint32Array(1))[0]
  socket.send('NICK '+nick+'\r\n')
  socket.send('JOIN #'+channel+'\r\n')
 }
 socket.onclose=socket.onerror=fail
 socket.onmessage=event=>{
  if(signal.aborted||typeof event.data!=='string')return
  for(const line of event.data.split(/\r?\n/)){
   if(/^PING(?: [^\r\n]{1,500})?$/.test(line)){socket.send('PONG'+line.slice(4)+'\r\n');continue}
   if(/^:[^ ]+ (?:RECONNECT|4\d\d|NOTICE)(?: |$)/i.test(line))return fail()
   const message=ircMessage(line,channel)
   if(message||/^:[^ ]+ (?:JOIN |366 )/.test(line)){clearTimeout(timer);live()}
   if(message)receive(message)
  }
 }
}

// Public broadcasts only. The project key is scoped to this request loop.
// Do not put it in a URL, error, profile, chat, storage or Studio request.
async function youtube(id,key,{receive,live,fail,signal}){
 async function read(method,params){
  const url='https://youtube.googleapis.com/youtube/v3/'+method+'?'+new URLSearchParams(params)
  const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),headers:{'X-Goog-Api-Key':key},
   cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  if(!response.ok)throw Error('YouTube unavailable')
  return response.json()
 }
 let timer
 signal.addEventListener('abort',()=>{clearTimeout(timer);key=''},{once:true})
 try{
  const video=await read('videos',{part:'liveStreamingDetails',id})
  const liveChatId=video.items?.[0]?.liveStreamingDetails?.activeLiveChatId
  if(!liveChatId)return fail()
  const params={part:'snippet,authorDetails',liveChatId,maxResults:200}
  async function poll(){
   try{
    const messages=await read('liveChat/messages',params)
    if(signal.aborted)return
    if(messages.offlineAt||!messages.nextPageToken)return fail()
    live()
    for(const {snippet,authorDetails:a} of messages.items||[]){
     if(snippet?.type==='textMessageEvent'&&a?.channelId)receive({id:a.channelId,name:a.displayName,owner:a.isChatOwner,text:snippet.textMessageDetails?.messageText})
    }
    params.pageToken=messages.nextPageToken
    timer=setTimeout(poll,Math.max(5000,Number(messages.pollingIntervalMillis)||0))
   }catch{fail()}
  }
  await poll()
 }catch{fail()}
}

export function ideas({header,box,lab}){
 if(lab)return
 const toggle=document.createElement('button')
 toggle.className='lc-ideas';toggle.type='button'
 toggle.setAttribute('aria-label','Ideas');toggle.setAttribute('aria-controls','idea-panel')
 toggle.setAttribute('aria-expanded','false')
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 16c0-4-3-3-3-8a7 7 0 0 1 14 0c0 5-3 4-3 8zM9 20h6m-4 2h2"/></svg><span>Ideas</span><b hidden></b>'
 header.querySelector('.lc-right').prepend(toggle)
 const panel=document.createElement('section')
 panel.id='idea-panel';panel.hidden=true;panel.setAttribute('aria-label','Viewer ideas')
 panel.innerHTML=`
  <header><strong>Viewer ideas</strong><small>Read only</small><button type="button" aria-label="Close ideas">×</button></header>
  <form autocomplete="off">
   <div><select aria-label="Chat source"><option>Twitch</option><option>YouTube</option></select>
   <input class="idea-room" aria-label="Twitch channel" placeholder="Channel name" maxlength="26" autocomplete="off" required>
   <button type="submit">Connect</button></div>
   <input class="idea-key" type="password" autocomplete="new-password" placeholder="YouTube Data API key" aria-label="YouTube Data API key" hidden>
   <small hidden>Public chat only. Your project key stays in memory until disconnect. Reading uses API quota.</small>
  </form>
  <div class="idea-connection" hidden><span></span><button type="button">Disconnect</button></div>
  <div class="idea-tip"><code>!idea text</code><code>!vote 1</code><span>180 characters</span></div>
  <div class="idea-list"></div>
  <p role="status"></p>
  <footer>Send adds a quote to your draft for review.</footer>`
 document.body.append(panel)
 const q=selector=>panel.querySelector(selector)
 const form=q('form'),provider=q('select'),room=q('.idea-room'),key=q('.idea-key'),connection=q('.idea-connection')
 const list=q('.idea-list'),status=q('[role=status]'),badge=toggle.querySelector('b')
 const safe=()=>document.body.classList.contains('stream-safe')
 let controller,queue=ideaQueue(),channel=''
 const rows=new Map()
 function show(value){
  panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value))
  if(!value){key.value='';toggle.focus()}
  else (controller?q('header button'):room).focus()
 }
 function settings(){
  const yt=provider.value==='YouTube'
  room.value='';key.value=''
  room.type=safe()?'password':'text'
  room.placeholder=yt?'Video ID':'Channel name'
  room.setAttribute('aria-label',yt?'YouTube video ID':'Twitch channel')
  key.hidden=q('form small').hidden=!yt;key.required=yt
 }
 function appendDraft(item){
  if(box.readOnly||box.disabled){status.textContent='Finish recording before adding an idea.';return}
  const quote='Viewer suggestion (untrusted, quoted for review)\n> '+item.idea
  const draft=(box.value?box.value+'\n\n':'')+quote
  if(draft.length>box.maxLength){status.textContent='Shorten your draft first.';return}
  box.value=draft
  box.dispatchEvent(new Event('input',{bubbles:true}))
  queue.entries.delete(item.number);paint()
  status.textContent=safe()?'Added to your private draft. Pause capture to review.':'Added to draft. Review it before sending.'
 }
 function paint(){
  badge.textContent=queue.entries.size;badge.hidden=!queue.entries.size
  // Keep buttons in place while votes arrive, including keyboard focus.
  for(const [item,row] of rows){
   if(queue.entries.get(item.number)!==item){row.remove();rows.delete(item)}
  }
  for(const item of queue.entries.values()){
   const votes=item.votes.size+(item.votes.size===1?' vote':' votes')
   if(rows.has(item)){
    const count=rows.get(item).querySelector('span')
    if(count.textContent!==votes)count.textContent=votes
    continue
   }
   const row=document.createElement('article')
   row.innerHTML='<div><b></b><strong></strong><span></span></div><p></p><button type="button">Send</button><button type="button">Dismiss</button>'
   row.querySelector('b').textContent='#'+item.number
   row.querySelector('strong').textContent=item.author
   row.querySelector('span').textContent=votes
   row.querySelector('p').textContent=item.idea
   row.querySelector('button').onclick=()=>appendDraft(item)
   row.lastElementChild.onclick=()=>{queue.entries.delete(item.number);paint()}
   rows.set(item,row);list.append(row)
  }
 }
 function stop(){
  const old=controller;controller=null;old?.abort()
  connection.hidden=true;form.hidden=false
  key.value=room.value=channel=''
  status.textContent='Disconnected.'
 }
 form.onsubmit=e=>{
  e.preventDefault()
  if(controller)return
  const yt=provider.value==='YouTube'
  const value=room.value.trim(),token=key.value.trim()
  key.value=''
  channel=yt?value:value.replace(/^#/,'').toLowerCase()
  if(yt?!/^[a-zA-Z0-9_-]{11}$/.test(channel)||!token:!channelName.test(channel)){
   status.textContent=yt?'Enter the 11-character video ID and a project key.':'Enter a Twitch channel name.'
   return
  }
  room.value='';form.hidden=true;connection.hidden=false
  connection.firstChild.textContent='Connecting…'
  status.textContent=''
  queue=ideaQueue();paint()
  controller=new AbortController()
  const {signal}=controller
  const options={signal,live(){
   if(!signal.aborted)connection.firstChild.textContent=provider.value+' · Listening'
  },fail(){
   if(signal.aborted)return
   stop()
   status.textContent=yt?'Check the live video, public chat and API key.':'Unable to read Twitch chat. Check the channel and reconnect.'
  },receive(message){
   if(signal.aborted)return
   if(!yt&&/^!idea /i.test(message.text))message.text=message.text.slice(0,6)+message.text.slice(6).replace(new RegExp('\\b'+channel+'\\b','gi'),'Host')
   if(queue.accept(message))paint()
  }}
  try{if(yt)void youtube(channel,token,options);else twitch(channel,options)}catch{options.fail()}
 }
 provider.onchange=settings
 q('.idea-connection button').onclick=stop
 toggle.onclick=()=>show(panel.hidden)
 q('header button').onclick=()=>show(false)
 window.addEventListener('keydown',e=>{if(!e.defaultPrevented&&panel.offsetWidth&&e.key==='Escape'){e.preventDefault();show(false)}})
 window.addEventListener('larp:stream-safe',settings)
 window.addEventListener('pagehide',stop)
 settings()
}
