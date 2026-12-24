// A quiet bar above the prompt. One click downloads, installs and reopens.
export function updater({bar,api,save,discard}){
 let latest,dismissed=false,polling
 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n}
 function show(text,...buttons){
  bar.replaceChildren(el('span',text),...buttons)
  bar.hidden=false
 }
 function button(label,run){
  const b=el('button',label);b.type='button';b.onclick=run;return b
 }
 function offer(){
  if(!latest||dismissed||polling){if(!polling)bar.hidden=true;return}
  show('Stream Code '+latest.latestVersion+' is ready.',button('Later',()=>{dismissed=true;offer()}),button('Update',start))
 }
 function failed(message){
  polling=false;discard()
  const link=el('a','Download instead');link.href=latest?.url||'https://stream-code-one.vercel.app/';link.target='_blank';link.rel='noopener noreferrer'
  show(message,link,button('Try again',start))
 }
 async function follow(){
  polling=true
  for(;;){
   let state
   try{state=await api('update-status')}
   catch{return show('Restarting Stream Code…')}
   if(state.phase==='failed')return failed(state.error)
   try{save()}catch{} // Keep up with text typed during the download.
   if(state.phase==='restarting')return show('Restarting Stream Code…')
   show(state.phase==='preparing'?'Getting the update ready…':'Downloading the update… '+(state.progress||0)+'%')
   await new Promise(done=>setTimeout(done,400))
  }
 }
 async function start(){
  if(polling)return
  try{save();await api('update-install')}catch(error){return failed(error.message)}
  return follow()
 }
 async function check(){
  if(polling)return
  try{
   const found=await api('updates')
   latest=found.status==='available'?found:null
   if(found.failed)return failed(found.failed)
   offer()
  }catch{} // Offline is normal. The next check tries again.
 }
 setTimeout(check,4000)
 setInterval(check,4*3600000)
 return {start,check}
}
