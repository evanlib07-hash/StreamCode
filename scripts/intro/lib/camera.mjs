import { fps } from './common.mjs'

const clamp = (x, hi) => Math.max(0, Math.min(x, hi))

// Hold the Full talk game viewport through the final jump. The opening
// race crop stays inside the canvas to keep the poster free of UI fragments.
function framing(id, i, [x, y, w, h]) {
  if (id === 'control' && i === 2) return [140, 104, 1640, 922.5]
  if (id === 'cold-open') return [442, 174, 1200, 675]
  const cap = { stats: 1.28, styles: 1.4, control: i === 0 ? 1.22 : 1.6, play: i === 0 ? 1.375 : 1.6 }
  const zoom = Math.min(cap[id] ?? 1.6, 1600 / w, 860 / h)
  if (zoom < 1.05) return
  const width = 1920 / zoom, height = 1080 / zoom
  const left = clamp(x + (w - width) / 2, 1920 - width)
  const top = clamp(y + (h - height) / 2, 1080 - height)
  return [left, top, width, height]
}

// Bilinear subpixel sampling keeps small text steady as the crop animates. The
// perspective filter uses the four corners of an axis-aligned rectangle.
function punches({ id, clip, start, speed, frames }) {
  const moves = []
  const frame = t => Math.round((t - start) * fps / speed)
  const cues = clip.focus ?? []
  let previous = -1
  for (const [i, { t, until, rect }] of cues.entries()) {
    // Hold controls for the entire interaction, even if a teaser starts
    // mid-gesture. Cut directly between adjoining shots of separate panes.
    const controlGame = id === 'control' && i === 2
    const center = frame(t)
    const a = controlGame ? frame(cues[i - 1].until) : until ? center : center - 18
    const b = controlGame ? frames : until ? frame(until) : center + 18
    const next = cues[i + 1]
    const first = Math.max(previous + 1, a - 18)
    let last = Math.min(frames - 1, b + 18)
    if (until && next) last = Math.min(last, frame(next.t) - 1)
    if (id === 'control' && i === 1) last = b - 1
    if (first > last || (!until && (center < 0 || center >= frames || previous >= center - 12))) continue
    const view = framing(id, i, rect)
    if (!view) continue
    const [left, top, width, height] = view
    const ease = `(0.5+0.5*cos(PI*clip(max((${a})-on,on-(${b}))/18,0,1)))`
    const corners = [
      [left, top], [left + width, top], [left, top + height], [left + width, top + height]
    ].flatMap(([cx, cy], i) => {
      const ox = i % 2 ? 1920 : 0, oy = i > 1 ? 1080 : 0
      return [`x${i}='${ox}+(${(cx - ox).toFixed(2)})*${ease}'`, `y${i}='${oy}+(${(cy - oy).toFixed(2)})*${ease}'`]
    })
    moves.push(`perspective=eval=frame:enable='between(n,${first},${last})':${corners.join(':')}`)
    previous = last
  }
  return moves.join(',') || 'null'
}

// Fit one continuous crop to the track. Clamp each keyframe before easing so
// the pan starts and stops gently even when the subject touches an edge.
function pane(rects, height, { start, speed }, limit = 1080, top = 0) {
  const keys = typeof rects[0] === 'number' ? [{ t: start, rect: rects }] : rects
  const aspect = 1080 / height
  const target = Math.max(...keys.map(({ rect: [, , w, h] }) => Math.max(w, h * aspect)))
  const width = 2 * Math.floor(Math.min(limit * aspect, target) / 2)
  const h = 2 * Math.floor(width / aspect / 2)
  const track = keys.map(({ t, rect: [x, y, rw, rh] }) => ({
    frame: Math.round((t - start) * fps / speed),
    x: Math.round(clamp(x + (rw - width) / 2, 1920 - width)),
    y: top + Math.round(clamp(y + (rh - h) / 2 - top, limit - h))
  }))
  function pan(axis) {
    let expr = String(track[0][axis])
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1], b = track[i], delta = b[axis] - a[axis]
      if (!delta) continue
      if (b.frame - a.frame <= 2) {
        expr += `+(${delta})*gte(n,${b.frame})`
        continue
      }
      const progress = `clip((n-(${a.frame}))/${b.frame - a.frame},0,1)`
      expr += `+(${delta / 2})*(1-cos(PI*${progress}))`
    }
    return `'round(${expr})'`
  }
  return `crop=${width}:${h}:${pan('x')}:${pan('y')}:exact=1,scale=1080:${height}:flags=bicubic,setsar=1`
}

function crop([x, y, w, h], height) {
  return `crop=${w}:${h}:${x}:${y},scale=1080:${height}:flags=bicubic,setsar=1`
}

function stack(...panes) {
  const names = panes.map((_, i) => `[src${i}]`)
  const parts = panes.map((p, i) => `${names[i]}${p}[pane${i}]`)
  return [`split=${panes.length}${names.join('')}`, ...parts,
    `${parts.map((_, i) => `[pane${i}]`).join('')}vstack=inputs=${parts.length}`].join(';')
}

// The player teleports when the level restarts. Cut on the reset frame
// instead of panning backwards across the scenery. Times include handles.
const berry = {
  stats: [[1, 1200], [1.67, 1360], [2.6, 1360], [2.617, 560], [3.8, 840], [5.35, 1360],
    [6.43, 1360], [6.45, 560], [6.8, 615]],
  styles: [[1, 1120], [2.1, 1370], [3, 1370], [3.017, 550], [4.45, 932], [5.35, 1270], [5.88, 1390]]
}

function talk(shot) {
  const control = shot.id === 'control'
  // Keep both ends of the plan's longest row of worker chips. Extend
  // the empty background of the original pane above and below its text.
  const toolbar = crop(control ? [1380, 0, 540, 80] : [0, 0, 540, 80], 160)
  const plan = control ? crop([578, 148, 764, 822], 1162) : crop([486, 120, 948, 900], 1026)
  const pad = control ? 236 : 290
  const bottom = 1760 - pad - (control ? 1162 : 1026)
  const body = `${plan},pad=1080:1760:0:${pad},fillborders=top=${pad}:bottom=${bottom}`
  const game = control
    ? pane([{ t: 6.85, rect: [160, 287, 414, 610] }, { t: 7.78, rect: [530, 287, 414, 610] },
        { t: 8.75, rect: [910, 287, 414, 610] }], 1920, shot, 610, 287)
    : crop([854, 458, 320, 568], 1920)
  const cut = Math.round(((control ? 6.85 : 5.92) - shot.start) * fps / shot.speed)
  return `split[ui][game];[ui]trim=end_frame=${cut},${stack(toolbar, body)}[plan];[game]${game}[play];[play][plan]overlay=eof_action=pass:repeatlast=0`
}

export function camera(shot, layout) {
  if (layout !== 'vertical') return punches(shot)
  const { id, clip } = shot
  const { rect, lower } = clip.vertical
  if (!clip.take) return lower ? stack(pane(rect, 1152, shot), pane(lower, 768, shot)) : pane(rect, 1920, shot)
  // Assemble the original UI and game from the same frame. Tight panels
  // avoid showing a second copy of the road or clipping a row of text.
  if (id === 'full-talk' || id === 'control') return talk(shot)
  if (id === 'play') return stack(crop([0, 0, 466, 104], 242), pane(lower, 1678, shot, 750, 106))
  const track = berry[id]?.map(([t, x]) => ({ t, rect: [x - 300, 106, 600, 750] })) ?? rect
  if (id === 'styles') {
    // Preserve the original dropdown at the same scale and location
    // relative to the toolbar, without including a second game HUD.
    const panels = stack(crop([1232, 0, 688, 74], 116),
      pane(track, 1548, shot, 542, 190), crop([1024, 866, 896, 212], 256))
    const menu = 'crop=154:96:1634:74,scale=242:150:flags=bicubic,setsar=1'
    const frame = n => Math.round(n / shot.speed)
    const open = `between(n,${frame(42)},${frame(82)})+between(n,${frame(164)},${frame(206)})`
    return `split[main][popup];[main]${panels}[baseUI];[popup]${menu}[menu];[baseUI][menu]overlay=630:116:enable='${open}'`
  }
  if (id === 'stats') return stack(pane(track, 1548, shot, 542, 190), crop([1386, 866, 534, 184], 372))
  if (id === 'pitch') return stack(pane(track, 1538, shot, 542, 190), crop([1032, 868, 510, 180], 382))
  const tasks = lower || [1032, 868, 526, 210]
  return stack(pane(track, 1488, shot, 750, 106), pane(tasks, 432, shot, 210, 868))
}
