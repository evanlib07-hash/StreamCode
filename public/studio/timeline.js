// Build timeline and live edit feed drawn over the Sidecar game preview.
// Versions come from agent screenshots ('shot' events); the feed from file edits.
const FEED_MS=9000,FEED_MAX=4

export function timeline(game){
 const feed=document.createElement('div')
 feed.className='sc-feed';feed.setAttribute('aria-live','off')
 const bar=document.createElement('div')
 bar.className='sc-builds';bar.hidden=true;bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Build versions')
 const view=document.createElement('figure')
 view.className='sc-snapshot';view.hidden=true
 view.innerHTML='<img alt=""><figcaption><span></span><button type="button">Back to live</button></figcaption>'
 game.append(view,feed,bar)
 const img=view.querySelector('img'),caption=view.querySelector('span')
 let seen=null,session,viewing=null,count=0
 const chips=new Map()

 function close(){viewing=null;view.hidden=true;game.classList.remove('sc-viewing');mark()}
 view.querySelector('button').onclick=close
 function open(n,v){
  viewing=n;img.src=v.src
  caption.textContent='v'+n+(v.note?' · '+v.note:'')+(v.who?' · '+v.who:'')
  view.hidden=false;game.classList.add('sc-viewing');mark()
 }
 function mark(){
  for(const [n,chip] of chips){
   chip.setAttribute('aria-pressed',String(viewing===n))
   chip.classList.toggle('sc-latest',n===count)
  }
 }
 bar.onclick=e=>{
  const chip=e.target.closest('[data-version]')
  if(!chip)return
  const n=Number(chip.dataset.version)
  if(viewing===n)close();else open(n,chip.version)
 }

 function name(agents,id){
  const a=agents.find(x=>x.id===id)
  return {who:a?(a.role==='Worker'||!a.role?a.name:a.name||a.role):'',color:/^#[a-f0-9]{6}$/i.test(a?.color)?a.color:'#c8f560'}
 }
 function edit(e,agents){
  const {who,color}=name(agents,e.id)
  const row=document.createElement('div')
  row.className='sc-edit'
  const dot=document.createElement('i');dot.style.background=color
  const person=document.createElement('b');person.textContent=who||'Agent'
  const path=document.createElement('span');path.textContent=e.path||'file'
  const delta=document.createElement('small')
  const add=document.createElement('ins');add.textContent='+'+(e.added||0)
  const del=document.createElement('del');del.textContent='−'+(e.removed||0)
  delta.append(add,del)
  row.append(dot,person,path,delta)
  feed.prepend(row)
  while(feed.children.length>FEED_MAX)feed.lastChild.remove()
  setTimeout(()=>{row.classList.add('sc-gone');setTimeout(()=>row.remove(),400)},FEED_MS)
 }

 return {
  update(events,agents,sessionId){
   if(sessionId!==session){
    session=sessionId;seen=null;close()
    feed.replaceChildren();bar.replaceChildren();chips.clear();count=0
   }
   // Only edits that arrive while this view is open go to the feed.
   if(seen===null||seen>events.length)seen=events.length
   for(const e of events.slice(seen))if(e.kind==='file')edit(e,agents)
   seen=events.length
   const shots=events.filter(e=>e.kind==='shot'&&typeof e.file==='string')
   for(let i=count;i<shots.length;i++){
    const e=shots[i],n=i+1,{who,color}=name(agents,e.id)
    const chip=document.createElement('button')
    chip.type='button';chip.className='sc-version';chip.dataset.version=n
    chip.version={src:'/preview-shots/'+encodeURIComponent(e.file),note:e.note||'',who}
    chip.title='v'+n+(e.note?' · '+e.note:'')+(who?' · '+who:'')
    const thumb=document.createElement('img');thumb.src=chip.version.src;thumb.alt='';thumb.loading='lazy'
    const label=document.createElement('span')
    const num=document.createElement('b');num.textContent='v'+n;num.style.color=color
    label.append(num,document.createTextNode(e.note||'Screenshot'))
    chip.append(thumb,label)
    bar.append(chip);chips.set(n,chip)
   }
   if(shots.length!==count){
    count=shots.length
    bar.hidden=!count
    mark()
    bar.scrollLeft=bar.scrollWidth
   }
  }
 }
}
