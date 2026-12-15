import { fps } from './common.mjs'

const clamp = (x, hi) => Math.max(0, Math.min(x, hi))

// Bilinear subpixel sampling keeps small text steady as the crop animates. The
// perspective filter uses the four corners of an axis-aligned rectangle.
function punches({ clip, start, speed, frames }) {
  const moves = []
  let last = -Infinity
  for (const { t, rect: [x, y, w, h] } of clip.focus ?? []) {
    const center = Math.round((t - start) * fps / speed)
    if (center < 0 || center >= frames || center - last < fps * 1.2) continue
    const zoom = Math.min(1.6, 1600 / w, 860 / h)
    if (zoom < 1.05) continue
    const width = 1920 / zoom, height = 1080 / zoom
    const left = clamp(x + (w - width) / 2, 1920 - width)
    const top = clamp(y + (h - height) / 2, 1080 - height)
    // Hold 0.6 seconds centered on the cue with 0.3 second cosine ramps.
    const ease = `(0.5+0.5*cos(PI*clip((abs(on-${center})-18)/18,0,1)))`
    const corners = [
      [left, top], [left + width, top], [left, top + height], [left + width, top + height]
    ].flatMap(([cx, cy], i) => {
      const ox = i % 2 ? 1920 : 0, oy = i > 1 ? 1080 : 0
      return [`x${i}='${ox}+(${(cx - ox).toFixed(2)})*${ease}'`, `y${i}='${oy}+(${(cy - oy).toFixed(2)})*${ease}'`]
    })
    moves.push(`perspective=eval=frame:enable='between(n,${center - 36},${center + 36})':${corners.join(':')}`)
    last = center
  }
  return moves.join(',') || 'null'
}

// Fit one continuous crop to the track. Clamp each keyframe before easing so
// the pan starts and stops gently even when the subject touches an edge.
function pane(rects, height, { start, speed }) {
  const keys = typeof rects[0] === 'number' ? [{ t: start, rect: rects }] : rects
  const aspect = 1080 / height
  const target = Math.max(...keys.map(({ rect: [, , w, h] }) => Math.max(w, h * aspect)))
  const width = 2 * Math.floor(Math.min(1080 * aspect, Math.max(480, target)) / 2)
  const h = 2 * Math.floor(width / aspect / 2)
  const track = keys.map(({ t, rect: [x, y, rw, rh] }) => ({
    frame: Math.round((t - start) * fps / speed),
    x: Math.round(clamp(x + (rw - width) / 2, 1920 - width)),
    y: Math.round(clamp(y + (rh - h) / 2, 1080 - h))
  }))
  function pan(axis) {
    let expr = String(track[0][axis])
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1], b = track[i], delta = b[axis] - a[axis]
      if (!delta) continue
      const progress = `clip((n-(${a.frame}))/${Math.max(1, b.frame - a.frame)},0,1)`
      expr += `+(${delta / 2})*(1-cos(PI*${progress}))`
    }
    return `'round(${expr})'`
  }
  return `crop=${width}:${h}:${pan('x')}:${pan('y')}:exact=1,scale=1080:${height}:flags=bicubic,setsar=1`
}

export function camera(shot, layout) {
  if (layout !== 'vertical') return punches(shot)
  const { rect, lower } = shot.clip.vertical
  if (!lower) return pane(rect, 1920, shot)
  return [
    'split[top][bottom]',
    `[top]${pane(rect, 1152, shot)}[game]`,
    `[bottom]${pane(lower, 768, shot)}[detail]`,
    '[game][detail]vstack,drawbox=x=0:y=1150:w=iw:h=4:color=0x374256:t=fill'
  ].join(';')
}
