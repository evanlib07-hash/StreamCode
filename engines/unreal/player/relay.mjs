// Pure helpers for the Unreal player page; kept DOM-free so node:test can cover them.

// Where a contained (letterboxed) video sits inside bounds, in the same units as bounds.
export function videoRect(video, bounds) {
  const scale=Math.min(bounds.width/video.videoWidth,bounds.height/video.videoHeight);
  const width=video.videoWidth*scale,height=video.videoHeight*scale;
  return {left:bounds.left+(bounds.width-width)/2,top:bounds.top+(bounds.height-height)/2,width,height};
}
// Unreal viewport pixels (mark.x..h within mark.vw x mark.vh) -> backing pixels of a canvas
// whose CSS box is bounds and which shows the video contained (letterboxed) across that box.
export function scaleMark(mark, video, bounds, backingWidth, backingHeight) {
  const rect=videoRect(video,bounds), sx=backingWidth/bounds.width, sy=backingHeight/bounds.height;
  const kx=rect.width/mark.vw, ky=rect.height/mark.vh;
  return {x:(rect.left-bounds.left+mark.x*kx)*sx,y:(rect.top-bounds.top+mark.y*ky)*sy,w:mark.w*kx*sx,h:mark.h*ky*sy};
}
export function parseMessage(raw) {
  if(typeof raw!=='string')return raw&&typeof raw==='object'?raw:null;
  try{const msg=JSON.parse(raw);return msg&&typeof msg==='object'?msg:null}catch{return null}
}
const finite=(...v)=>v.every(Number.isFinite);
// Handles one Unreal response ({type:"mark"|"unmark"|"error"|"demo"}). Returns the type it acted on, or null.
export function handleMessage(raw, api, canvas, video, bounds) {
  const msg=parseMessage(raw);
  if(!msg||typeof msg.type!=='string')return null;
  if(msg.type==='mark'){
    if(typeof msg.name!=='string'||!finite(msg.x,msg.y,msg.w,msg.h,msg.vw,msg.vh)||msg.vw<=0||msg.vh<=0)return null;
    if(!video?.videoWidth||!video.videoHeight||!bounds?.width||!bounds.height||!canvas?.width||!canvas.height)return null;
    api.mark(msg.name,scaleMark(msg,video,bounds,canvas.width,canvas.height),canvas,typeof msg.shape==='string'?msg.shape:undefined);
  }else if(msg.type==='unmark'){
    if(typeof msg.name!=='string')return null;
    api.mark(msg.name,null);
  }else if(msg.type==='error')window.dispatchEvent(new ErrorEvent('error',{message:String(msg.message||'Unreal error')}));
  // Unreal stopped its demo itself (real input reached the game).
  else if(msg.type==='demo')window.dispatchEvent(new CustomEvent('streamcode:unreal-demo',{detail:{demo:!!msg.on}}));
  else return null;
  return msg.type;
}
