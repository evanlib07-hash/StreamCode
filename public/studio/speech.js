const mb=n=>(n/1e6).toFixed(1)
function element(tag,text,cls){
 const el=document.createElement(tag)
 if(text)el.textContent=text
 if(cls)el.className=cls
 return el
}
function button(text,click,cls=''){
 const el=element('button',text,'popup '+cls)
 el.type='button';el.onclick=click
 return el
}

// This dialog can also sit over a video review. Closing it never tears
// down Studio's download or discards the underlying recording.
export function speechModel(api){
 let windows=false,pending,dialog
 const request=action=>api('speech',{action})
 const progress=button('',()=>{progress.hidden=true},'speech-download')
 progress.hidden=true
 progress.setAttribute('aria-live','polite')
 document.body.append(progress)
 let timer
 function background(s){
  clearTimeout(timer)
  const running=s.state==='downloading'
  progress.hidden=false
  progress.disabled=running
  progress.textContent=running?'Downloading dictation · '+Math.round(100*s.bytes/s.total)+'%':
   s.state==='ready'?'Dictation ready · Dismiss':(s.error||'Dictation download paused')+' · Retry'
  progress.onclick=()=>{
   if(s.state==='ready')progress.hidden=true
   else void request('download').then(background).catch(e=>background({state:'error',error:e.message}))
  }
  if(running)timer=setTimeout(()=>request('status').then(background).catch(e=>background({state:'error',error:e.message})),1000)
 }
 // Rejoin an existing server download after a workspace reload.
 void request('status').then(s=>{if(s.state==='downloading')background(s)}).catch(()=>{})
 window.addEventListener('pagehide',()=>clearTimeout(timer))
 function prompt(initial){
  const sheet=dialog=element('dialog',null,'speech-sheet')
  sheet.setAttribute('aria-label','Local dictation')
  const title=element('strong','Local dictation')
  const intro=element('p','Local dictation needs a one-time 730 MB download. Audio never leaves this computer.')
  const bar=element('progress'),status=element('p',null,'speech-status')
  status.setAttribute('role','status')
  const download=button('Download in background',()=>update('download'),'primary')
  const cancel=button('Cancel',()=>sheet.close())
  const fallback=button('Use Windows speech',()=>{windows=true;sheet.close('ready')})
  fallback.hidden=!initial.windows
  sheet.append(title,intro,bar,status,download,cancel,fallback)
  document.body.append(sheet)
  let timer
  function render(s){
   if(!sheet.open)return
   if(s.state==='ready'){windows=false;sheet.close('ready');return}
   const running=s.state==='downloading'
   bar.hidden=!running
   bar.max=s.total;bar.value=s.bytes
   download.hidden=running;download.disabled=false
   download.textContent=s.error?'Retry download':'Download in background'
   cancel.textContent=running?'Close':'Cancel'
   status.textContent=running?mb(s.bytes)+' / '+mb(s.total)+' MB · '+mb(s.speed)+' MB/s':s.error||''
   status.hidden=!status.textContent
   fallback.hidden=!initial.windows||running
   intro.textContent=running?'You can close this window. The download will continue.':
    'Local dictation needs a one-time 730 MB download. Audio never leaves this computer.'
   if(running)timer=setTimeout(()=>update('status'),500)
  }
  async function update(action){
   download.disabled=true
   try{
    const s=await request(action)
    if(action==='download'&&s.state!=='ready'){
     background(s);sheet.close();return
    }
    render(s)
   }
   catch(e){render({...initial,state:'error',error:e.message})}
  }
  return new Promise(resolve=>{
   sheet.onclose=()=>{
    clearTimeout(timer);sheet.remove();dialog=null
    resolve(sheet.returnValue==='ready')
   }
   sheet.showModal();render(initial)
  })
 }
 async function check(){
  const state=await request('status')
  if(state.state==='ready'){windows=false;return true}
  if(windows&&state.windows)return true
  if(state.state==='downloading'){background(state);return false}
  return prompt(state)
 }
 function ensureReady(){
  return pending??=check().finally(()=>{pending=null})
 }
 function settings(content){
  const row=element('div',null,'speech-settings')
  const label=element('span','Speech model · Checking…')
  const action=button('Download',async()=>{
   action.disabled=true
   try{
    if(action.dataset.ready)await request('remove')
    else{
     const s=await request('status')
     if(s.state==='downloading')background(s)
     else await prompt(s)
    }
    await refresh()
   }catch(e){label.textContent=e.message}
   finally{action.disabled=false}
  })
  row.append(label,action);action.hidden=true;content.append(row)
  async function refresh(){
   if(!row.closest('dialog[open]'))return
   try{
    const s=await request('status'),ready=s.state==='ready',running=s.state==='downloading'
    label.textContent='Speech model: '+(ready?'ready · 731 MB':running?mb(s.bytes)+' / '+mb(s.total)+' MB':'not installed')
    action.hidden=false;action.dataset.ready=ready?'yes':''
    action.textContent=ready?'Remove':running?'Progress':'Download'
    if(running)setTimeout(refresh,1000)
   }catch(e){label.textContent=e.message}
  }
  refresh()
 }
 return {
  settings,ensureReady,
  cancel(){dialog?.close()},
  async transcribe(data){
   if(!await ensureReady())throw Error('Local transcription cancelled. Your recording is still available.')
   return (await api('dictate',{data,windows})).text
  }
 }
}
