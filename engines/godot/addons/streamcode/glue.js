// Stream Code page glue for Godot web exports. shell.html inlines this file and
// streamcode.gd evaluates the same text when a project keeps Godot's default
// shell. tests/godot.test.mjs keeps all three copies identical. No backslashes.
;(()=>{
 if(window.streamcodeGodot)return
 // WebGL frames must survive compositing so preview screenshots are not black.
 const context=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(type,options){
  if(/^(webgl2?|experimental-webgl)$/.test(type))options={...options,preserveDrawingBuffer:true}
  return context.call(this,type,options)
 }
 let pending
 function flush(){
  const error=pending
  pending=null
  if(error)sc.error(error.message,error.source,error.line)
 }
 const sc=window.streamcodeGodot={
  demo:new URL(location.href).searchParams.get('demo')==='1',
  start:null,stop:null,onviewport:null,
  get visible(){return window.streamcode?.visible!==false},
  get pixelRatio(){return window.streamcode?.pixelRatio||Math.min(devicePixelRatio,2)},
  mark:(name,x,y,w,h,shape)=>!!window.streamcode?.mark(name,{x,y,w,h},null,shape||undefined),
  unmark:name=>!!window.streamcode?.mark(name,null),
  // live.js reports window error events, so errors need no other channel.
  error(message,source,line){
   const at=source?' ('+source+(line>0?':'+line:'')+')':''
   dispatchEvent(new ErrorEvent('error',{message:String(message)+at,lineno:line>0?line:0}))
  },
  // Godot prints an error line, then an indented "at: function (res://file.gd:12)" line.
  printError(...args){
   const text=args.join(' ')
   const at=/^[ ]*at: .*[(](res:[^()]+):([0-9]+)[)][ ]*$/.exec(text)
   if(pending&&at){
    pending.source=at[1]
    pending.line=Number(at[2])
    return
   }
   const error=/^(?:USER |SCRIPT )?ERROR: (.+)$/.exec(text)
   if(!error)return
   flush()
   pending={message:error[1]}
   queueMicrotask(flush)
  }
 }
 // Studio calls this when it wants an attract loop and calls the result on input.
 window.streamcodeDemo=function(){
  sc.demo=true
  sc.start?.()
  return ()=>{
   if(!sc.demo)return
   sc.demo=false
   sc.stop?.()
  }
 }
 addEventListener('streamcode:viewport',()=>sc.onviewport?.())
})()
