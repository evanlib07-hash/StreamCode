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
 function prompt(initial){
  const sheet=dialog=element('dialog',null,'speech-sheet')
  sheet.setAttribute('aria-label','Local dictation')
  const title=element('strong','Local dictation')
  const intro=element('p','Local dictation needs a one-time 730 MB download. Audio never leaves this computer.')
  const bar=element('progress'),status=element('p',null,'speech-status')
  status.setAttribute('role','status')
  const download=button('Download',()=>update('download'),'primary')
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
   download.textContent=s.error?'Retry download':'Download'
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
   try{render(await request(action))}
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
    else await prompt(await request('status'))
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
