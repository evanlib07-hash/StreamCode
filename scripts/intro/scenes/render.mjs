// From the checkout root: node scripts/intro/scenes/render.mjs
import {once} from 'node:events'
import {spawn, spawnSync} from 'node:child_process'
import {mkdirSync, readFileSync, writeFileSync, existsSync, statSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {browser} from '../../browser.mjs'

const src = import.meta.dirname
const read = file => readFileSync(join(src, file), 'utf8')
const out = resolve('marketing/intro/scenes'), qa = resolve('.tmp/intro-motion')
const bundled = resolve('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe')
const ffmpeg = process.env.FFMPEG || (existsSync(bundled) ? bundled : 'ffmpeg')
const check = process.argv.includes('--check')
const proof = process.argv.includes('--proof')
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7)
const format = process.argv.find(arg => arg.startsWith('--format='))?.slice(9)
const variants = ['main', 'vertical'].filter(id => !format || format === id)
if (!variants.length) throw Error('Expected --format=main or --format=vertical')
mkdirSync(out, {recursive:true})
mkdirSync(qa, {recursive:true})

const {captions, ...card} = JSON.parse(read('copy.json'))
const fps = 60, quarter = 60 / 124
const at = {pitch:2, stats:12, control:15, 'full-talk':19, end:29}
const scenes = {}, queue = []
function add(id, beat, from, frames, copy) {
  const start = (4 * at[beat] + from) * quarter
  const file = id + '.webm', alpha = beat !== 'end'
  const scene = scenes[id] = {
    file, beat, offset:from * quarter, start, frames, duration:frames / fps, alpha,
    main:{file, x:0, y:0}, vertical:{file:id + '-vertical.webm', x:0, y:0}
  }
  if (!only || id.startsWith(only)) queue.push({id, scene, copy})
}
add('wordmark', 'pitch', 0, 72, card)
for (const [beat, items] of Object.entries(captions)) {
  items.forEach(({from, to, ...copy}, i) => {
    const frame = n => Math.round((4 * at[beat] + n) * quarter * fps)
    add('caption-' + beat + '-' + (i + 1), beat, from, frame(to) - frame(from), copy)
  })
}
add('end', 'end', 0, Math.ceil(8 * quarter * fps), card)
add('end-nourl', 'end', 0, Math.ceil(8 * quarter * fps), {...card, url:''})
if (!queue.length) throw Error('Unknown scene prefix: ' + only)

function encoder(file, alpha) {
  const proc = spawn(ffmpeg, [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(fps), '-vcodec', 'png', '-i', 'pipe:0',
    '-an', '-c:v', 'libvpx-vp9', '-threads', '4', '-row-mt', '1', '-tile-columns', '1',
    '-auto-alt-ref', '0', '-lag-in-frames', '0', '-speed', '5', '-b:v', '0', '-crf', '13',
    '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p', join(out, file)
  ], {windowsHide:true, stdio:['pipe', 'ignore', 'inherit']})
  const done = once(proc, 'close')
  return {proc, done}
}

function sheet(file, alpha, frames, vertical) {
  const points = file.startsWith('caption-') ? [1, 5, 10, 22, frames - 8, frames - 1] :
    file.startsWith('wordmark') ? [0, 5, 15, 33, 58, frames - 1] : [0, 12, 25, 51, 129, 232]
  const size = vertical ? '252:448' : '480:270'
  const filter = "showinfo,select='" + points.map(f => 'eq(n,' + f + ')').join('+') + "'"
  const base = alpha ? '[0:v]' + filter + ',settb=1/60,setpts=N[fg];' +
    'color=0x465272:s=' + (vertical ? '1080x1920' : '1920x1080') +
    ':r=60[bg];[bg][fg]overlay' : '[0:v]' + filter
  const result = spawnSync(ffmpeg, [
    '-nostdin', '-hide_banner', '-nostats', '-y',
    '-c:v', 'libvpx-vp9', '-i', join(out, file),
    '-filter_complex', base + ',scale=' + size + ':flags=lanczos,tile=' + (vertical ? '6x1' : '3x2'),
    '-frames:v', '1', join(qa, file.replace('.webm', '-sheet.png'))
  ], {windowsHide:true, encoding:'utf8'})
  if (result.status !== 0) throw result.error || Error(result.stderr)
  const info = [...result.stderr.matchAll(/n:\s*(\d+) pts:\s*(\d+) pts_time:.*?fmt:(\w+).*? s:(\d+x\d+)/g)]
  if (info.length !== frames) throw Error(file + ' decoded ' + info.length + ' of ' + frames + ' frames')
  for (const [i, [, n, pts, format, dimensions]] of info.entries()) {
    // WebM timestamps are rounded to milliseconds.
    if (+n !== i || +pts !== Math.round(i * 1000 / fps) ||
        format !== (alpha ? 'yuva420p' : 'yuv420p') ||
        dimensions !== (vertical ? '1080x1920' : '1920x1080')) {
      throw Error(file + ' invalid frame ' + info[i][0])
    }
  }
  console.log(file, frames, 'frames,', statSync(join(out, file)).size, 'bytes')
}

async function render(page, capture, variant, {id, scene, copy}) {
  const file = scene[variant].file, {frames, alpha} = scene
  const html = id.startsWith('caption-') ? 'caption' : alpha ? 'wordmark' : 'end'
  await page.goto(pathToFileURL(join(src, html + '.html')).href)
  // Import the actual $ top artwork without changing the app's public exports.
  for (const [path, name] of [['public/studio/crew.js', 'faces'], ['shared/stream-stats.js', 'palette']]) {
    await page.addScriptTag({type:'module', content:readFileSync(path, 'utf8') + '\nwindow.' + name + ' = ' + name})
  }
  await page.evaluate(data => window.prepare(data), {id, copy, frames})
  if (proof) {
    await page.evaluate(() => window.paint(62))
    writeFileSync(join(qa, file.replace('.webm', '-proof.png')), await capture())
    return
  }
  const {proc, done} = encoder(file, alpha)
  try {
    let last, png
    for (let frame = 0; frame < frames; frame++) {
      const key = await page.evaluate(f => window.paint(f), frame)
      if (key !== last) png = await capture()
      if (!proc.stdin.write(png)) await once(proc.stdin, 'drain')
      last = key
    }
  } finally { proc.stdin.end() }
  const [status] = await done
  if (status) throw Error('FFmpeg exited with ' + status + ' encoding ' + file)
  sheet(file, alpha, frames, variant === 'vertical')
}

if (check) {
  for (const {scene} of queue) {
    for (const id of variants) sheet(scene[id].file, scene.alpha, scene.frames, id === 'vertical')
  }
  process.exit(0)
}

const chrome = await browser(['--mute-audio'])
try {
  for (const variant of variants) {
    const viewport = variant === 'main' ? {width:1920, height:1080} : {width:1080, height:1920}
    const page = await chrome.newPage({viewport})
    const session = await page.context().newCDPSession(page)
    await session.send('Emulation.setDefaultBackgroundColorOverride', {color:{r:0,g:0,b:0,a:0}})
    const capture = async () => {
      const shot = await session.send('Page.captureScreenshot', {format:'png', optimizeForSpeed:true})
      return Buffer.from(shot.data, 'base64')
    }
    for (const item of queue) await render(page, capture, variant, item)
    await page.close()
  }
} finally { await chrome.close() }
if (!proof) writeFileSync(join(out, 'scenes.json'), JSON.stringify({fps, scenes}, null, 2) + '\n')
