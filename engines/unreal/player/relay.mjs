export function scaleMark(mark, video) {
  const sx = video.width / mark.vw, sy = video.height / mark.vh;
  return { x: mark.x * sx, y: mark.y * sy, w: mark.w * sx, h: mark.h * sy };
}
export function handleMessage(raw, api, video) {
  const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (msg.type === 'mark') api.mark(msg.name, scaleMark(msg, video), video, msg.shape);
  else if (msg.type === 'error') { const e = new Error(msg.message || msg.error || 'Unreal error'); console.error(e); }
  return msg.type;
}
