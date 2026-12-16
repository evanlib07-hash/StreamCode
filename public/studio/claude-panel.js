import {Terminal} from '/terminal/xterm.js'
import {FitAddon} from '/terminal/fit.js'

export function claudePanel({api,connect,report}){
 const dialog=document.createElement('dialog')
 dialog.className='claude-panel'
 dialog.setAttribute('aria-label','Claude Code')
 dialog.setAttribute('data-private-ok','')
 dialog.innerHTML='<header><strong>Claude Code</strong><button type="button" class="popup">Close terminal</button></header><div class="claude-screen"></div>'
 const screen=dialog.querySelector('.claude-screen')
 const hide=()=>{if(dialog.open)dialog.close()}
 let active
 document.body.append(dialog)
 const styles=['/terminal/xterm.css','/terminal/panel.css'].map(href=>new Promise((resolve,reject)=>{
  const link=document.createElement('link')
  link.rel='stylesheet';link.href=href;link.onload=resolve
  link.onerror=()=>reject(Error('Could not load the Claude terminal.'))
  document.head.append(link)
 }))
 const ready=Promise.all(styles)
 dialog.addEventListener('cancel',event=>event.preventDefault())
 dialog.querySelector('button').onclick=()=>{
  const current=active
  active=null;hide()
  if(current?.id)void api('claude-terminal',{id:current.id,end:true}).catch(()=>{})
  current?.stop()
 }
 window.addEventListener('larp:stream-safe',event=>{if(event.detail)hide()})

 async function open(project){
  if(document.body.classList.contains('stream-safe'))return
  if(active){
   if(active.project!==project){report('Close the current Claude terminal before opening it in another project.');return}
   if(!dialog.open)dialog.showModal()
   active.focus()
   return
  }
  const current={project,focus(){},stop(){}}
  active=current
  try{
   await ready
   if(active!==current)return
   if(document.body.classList.contains('stream-safe')){active=null;return}
   if(!dialog.open)dialog.showModal()
   const terminal=new Terminal({cursorBlink:true,scrollback:1500,fontSize:13,theme:{background:'#111418',foreground:'#e3e7eb'}})
   const fit=new FitAddon(),controller=new AbortController()
   terminal.loadAddon(fit);terminal.open(screen)
   const fitVisible=()=>{if(dialog.open)fit.fit()}
   fitVisible();terminal.focus()
   current.focus=()=>{fitVisible();terminal.focus()}
   const resize=new ResizeObserver(fitVisible)
   resize.observe(screen)
   current.stop=()=>{resize.disconnect();controller.abort();terminal.dispose()}
   const {id}=await api('claude-code',{project,embedded:true,cols:terminal.cols,rows:terminal.rows})
   if(active!==current){await api('claude-terminal',{id,end:true});return}
   current.id=id
   let queue=Promise.resolve()
   const send=body=>{queue=queue.then(()=>{
    if(active===current&&!current.ended)return api('claude-terminal',{id,...body})
   }).catch(()=>{})}
   terminal.onData(input=>send({input}))
   terminal.onResize(({cols,rows})=>send({cols,rows}))
   send({cols:terminal.cols,rows:terminal.rows})
   const response=await connect(id,controller.signal)
   if(!response.ok||!response.body)throw Error('Could not connect to the Claude terminal.')
   const reader=response.body.getReader(),decoder=new TextDecoder()
   let pending=''
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    pending+=decoder.decode(value,{stream:true})
    const lines=pending.split('\n');pending=lines.pop()
    for(const line of lines){
     if(!line)continue
     const event=JSON.parse(line)
     if(typeof event.text==='string')terminal.write(event.text)
     if(Number.isInteger(event.exitCode)){
      current.ended=true
      terminal.writeln('\r\nClaude Code exited ('+event.exitCode+').')
     }
    }
   }
   if(active===current&&!current.ended){current.ended=true;terminal.writeln('\r\nClaude terminal disconnected.')}
  }catch(error){
   if(active!==current)return
   active=null;current.stop();hide()
   if(current.id)void api('claude-terminal',{id:current.id,end:true}).catch(()=>{})
   report(error.message)
  }
 }
 return {open}
}
