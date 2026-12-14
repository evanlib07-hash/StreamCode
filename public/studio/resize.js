// Keep the user's preferred split separate from the minimum widths of both panes.
export function splitter(root,handle,storage,key='stackSplit'){
 let ratio=Number(storage.getItem(key)),drag=false
 const width=()=>root.getBoundingClientRect().width
 const room=()=>root.querySelector('#room,.lc-chat').getBoundingClientRect().width
 function update(){
  const w=width()
  if(!handle.offsetWidth||!w)return
  handle.setAttribute('aria-valuemin',String(Math.round(30000/w)))
  handle.setAttribute('aria-valuemax',String(Math.round(100-34200/w)))
  handle.setAttribute('aria-valuenow',String(Math.round(100*room()/w)))
  handle.setAttribute('aria-valuetext',Math.round(room())+' pixels for chat')
 }
 function apply(){
  if(ratio>0&&ratio<1)root.style.setProperty('--chat-split',(ratio*100)+'%')
  else root.style.removeProperty('--chat-split')
  update()
 }
 function save(){storage.setItem(key,String(ratio))}
 function set(px){const w=width();ratio=Math.max(300,Math.min(w-342,px))/w;apply()}
 function reset(){ratio=0;apply();save()}
 handle.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return
  handle.setPointerCapture(e.pointerId);root.classList.add('resizing')
  drag=true;e.preventDefault()
 }
 handle.onpointermove=e=>{if(drag&&handle.hasPointerCapture(e.pointerId))set(e.clientX-root.getBoundingClientRect().left)}
 handle.onlostpointercapture=()=>{drag=false;root.classList.remove('resizing');save()}
 handle.ondblclick=reset
 handle.onkeydown=e=>{
  const step=e.shiftKey?60:12
  if(e.key==='Home')set(300)
  else if(e.key==='End')set(width()-342)
  else if(e.key==='Enter')reset()
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight')set(room()+(e.key==='ArrowRight'?step:-step))
  else return
  e.preventDefault();save()
 }
 new ResizeObserver(update).observe(handle)
 new ResizeObserver(update).observe(root)
 apply()
}
