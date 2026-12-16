import {Terminal} from '/terminal/xterm.js'
import {FitAddon} from '/terminal/fit.js'

export function claudePanel({room,dock,api,connect,report,onClose}){
 const panel=document.createElement('section')
 panel.className='claude-panel'
 panel.setAttribute('aria-label','Claude Code')
 panel.setAttribute('data-private-ok','')
 panel.hidden=true
 panel.innerHTML='<header><strong>Claude Code</strong><button type="button" class="popup">Close session</button></header>'
 dock.before(panel)
 const sessions=new Map()
 let visible
 function hide(){
  if(visible)visible.screen.hidden=true
  visible=null;panel.hidden=true
 }
 const styles=['/terminal/xterm.css','/terminal/panel.css'].map(href=>new Promise((resolve,reject)=>{
  const link=document.createElement('link')
  link.rel='stylesheet';link.href=href;link.onload=resolve
  link.onerror=()=>reject(Error('Could not load the Claude terminal.'))
  document.head.append(link)
 }))
 const ready=Promise.all(styles)
 function close(current){
  if(!current)return
  sessions.delete(current.key)
  if(visible===current)hide()
  if(current.id)void api('claude-terminal',{id:current.id,end:true}).catch(()=>{})
  current.stop()
  current.screen.remove()
 }
 panel.querySelector('button').onclick=()=>{close(visible);onClose()}

 async function open(project,key){
  if(document.body.classList.contains('stream-safe'))return
  hide()
  const previous=sessions.get(key)
  if(previous&&!previous.ended){
   visible=previous;panel.hidden=false;previous.screen.hidden=false
   previous.focus();return
  }
  close(previous)
  const screen=document.createElement('div')
  screen.className='claude-screen'
  panel.append(screen)
  const current={key,screen,focus(){},stop(){}}
  sessions.set(key,current);visible=current;panel.hidden=false
  try{
   await ready
   if(sessions.get(key)!==current)return
   const terminal=new Terminal({cursorBlink:true,scrollback:1500,fontSize:13,theme:{background:'#111418',foreground:'#e3e7eb'}})
   const fit=new FitAddon(),controller=new AbortController()
   terminal.loadAddon(fit);terminal.open(screen)
   const fitVisible=()=>{if(visible===current&&room.isConnected)fit.fit()}
   current.focus=()=>{fitVisible();terminal.focus()}
   if(visible===current)current.focus()
   const resize=new ResizeObserver(fitVisible)
   resize.observe(screen)
   current.stop=()=>{resize.disconnect();controller.abort();terminal.dispose()}
   const {id}=await api('claude-code',{project,embedded:true,cols:terminal.cols,rows:terminal.rows})
   if(sessions.get(key)!==current){await api('claude-terminal',{id,end:true});return}
   current.id=id
   let queue=Promise.resolve()
   const send=body=>{queue=queue.then(()=>{
    if(sessions.get(key)===current&&!current.ended)return api('claude-terminal',{id,...body})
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
   if(sessions.get(key)===current&&!current.ended){current.ended=true;terminal.writeln('\r\nClaude terminal disconnected.')}
  }catch(error){
   if(sessions.get(key)!==current)return
   const showing=visible===current
   close(current)
   if(showing){onClose();report(error.message)}
  }
 }
 return {open,hide}
}
