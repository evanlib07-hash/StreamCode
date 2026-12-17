export function videoRect(video, bounds) {
  const scale=Math.min(bounds.width/video.videoWidth,bounds.height/video.videoHeight);
  const width=video.videoWidth*scale,height=video.videoHeight*scale;
  return {left:bounds.left+(bounds.width-width)/2,top:bounds.top+(bounds.height-height)/2,width,height};
}
export function scaleMark(mark, video, bounds, backingWidth, backingHeight) {
  const rect=videoRect(video,bounds), sx=backingWidth/rect.width, sy=backingHeight/rect.height;
  return {x:(mark.x*rect.width/mark.vw+rect.left-bounds.left)*sx,y:(mark.y*rect.height/mark.vh+rect.top-bounds.top)*sy,w:mark.w*rect.width/mark.vw*sx,h:mark.h*rect.height/mark.vh*sy};
}
export function handleMessage(raw, api, canvas, video, bounds, ratio=1) {
 const msg=typeof raw==='string'?JSON.parse(raw):raw;
 if(msg.type==='mark'&&video.videoWidth){api.mark(msg.name,scaleMark(msg,video,bounds,canvas.width,canvas.height),canvas,msg.shape)}
 else if(msg.type==='error') console.error(msg.message||'Unreal error');
 else if(msg.type==='demo') window.dispatchEvent(new CustomEvent('streamcode:demo',{detail:msg.on}));
 return msg.type;
}
