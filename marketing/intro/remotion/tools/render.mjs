import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {availableParallelism} from 'node:os'
import {bundle} from '@remotion/bundler'
import {openBrowser, renderFrames, renderStill, selectComposition} from '@remotion/renderer'
import {base, publicDir, prepare, ff} from './prepare.mjs'

process.chdir(base)
const option = key => process.argv.find(arg => arg.startsWith('--' + key + '='))?.slice(key.length + 3)
const draft = option('draft')
const standins = process.argv.includes('--standins')
const review = process.argv.includes('--review')
if (draft !== undefined && (!/^[a-z0-9_-]+$/i.test(draft) || /^review$/i.test(draft))) throw Error('Specify a draft name, e.g. --draft=first')
if (!draft && standins) throw Error('Stand-ins require --draft=name')
const fps = 60
const step = draft ? 10 : 1
const scale = draft ? 1/3 : 2
const concurrency = Math.min(9, Math.max(1, availableParallelism() - 2))
const cache = join(base, '.cache')
const destination = join(cache, draft || 'review')
const out = draft ? destination : join(destination, 'out')
const qa = draft ? destination : join(destination, 'qa')
const masters = join(destination, 'masters')
const audio = join(publicDir, 'mix.wav')
const edit = await prepare(standins)
const seconds = edit.frames / fps
const lastBar = Math.round((edit.bars - 1) * 4 * fps * 60 / edit.bpm)
const report = {fps, bpm: edit.bpm, bars: edit.bars, frames: edit.frames, mix: edit.levels, files: {}, masters: {}}
for (const dir of [out, qa, masters]) mkdirSync(dir, {recursive: true})
const scratch = mkdtempSync(join(cache, 'take-'))
const images = join(scratch, '%04d.jpg')
const jpg = n => String(n).padStart(4, '0') + '.jpg'
const size = file => statSync(file).size

async function draw(browser, id, showUrl, dir) {
  console.log('Selecting', id)
  const inputProps = {showUrl}
  if (option('url') !== undefined) inputProps.url = option('url')
  const opts = {...browser, inputProps}
  const composition = await selectComposition({...opts, id})
  if (id === 'Poster') {
    const output = join(out, 'poster.png')
    await renderStill({...opts, composition, output, scale, imageFormat: 'png', overwrite: true})
    report.files['poster.png'] = {bytes: size(output), width: composition.width * scale, height: composition.height * scale}
    return
  }
  const vertical = id === 'Vertical'
  if (composition.fps !== fps || composition.durationInFrames !== edit.frames ||
      composition.width !== (vertical ? 1080 : 1920) || composition.height !== (vertical ? 1920 : 1080)) {
    throw Error('Unexpected video settings in ' + id)
  }
  const frames = []
  for (let i = showUrl ? 0 : lastBar; i < edit.frames; i += step) frames.push(i)
  if (draft) {
    mkdirSync(dir, {recursive: true})
    if (frames.at(-1) !== edit.frames - 1) frames.push(edit.frames - 1)
  }
  const done = new Set()
  await renderFrames({
    ...opts, composition, frames, muted: true, concurrency, scale, outputDir: null,
    imageFormat: 'jpeg', jpegQuality: 97,
    onStart: () => console.log(id, showUrl ? 'full' : 'no URL end card', frames.length, 'frames'),
    onFrameBuffer: (buf, n) => {
      writeFileSync(join(scratch, jpg(Math.ceil(n / step))), buf)
      if (draft) writeFileSync(join(dir, jpg(n)), buf)
      done.add(n)
    },
    onFrameUpdate: n => { if (n % 100 === 0) console.log(id, n + '/' + frames.length) },
  })
  if (frames.some(n => !done.has(n))) throw Error('Missing frames in ' + id)
}

function sheet(file, name, vertical, rate, count) {
  const dims = vertical ? '180:320' : '320:180'
  const cols = vertical ? 8 : 5
  const last = count - 1
  const interval = rate / 2
  const rows = Math.ceil((Math.ceil(last / interval) + 1) / cols)
  const filter = "select='not(mod(n," + interval + '))+eq(n,' + last + ")',scale=" + dims +
    ':flags=lanczos,tile=' + cols + 'x' + rows + ':padding=3:color=0x242630'
  ff(['-i', file, '-vf', filter, '-frames:v', '1', '-q:v', '2', join(qa, name + '.jpg')])
}

function preview(id) {
  const file = join(out, id + '.mp4')
  ff(['-framerate', String(fps / step), '-i', images, '-i', audio, '-t', String(seconds),
    '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', file])
  sheet(images, id, id === 'Vertical', fps / step, Math.ceil((edit.frames - 1) / step) + 1)
  console.log('Preview:', file)
}

// Decode every frame of the exported file. Measure the AAC after encoding, since
// a limiter on the PCM input alone does not bound decoded intersample peaks.
function verify(file, rate, width, height) {
  const movie = rate === fps
  const log = ff(['-xerror', '-i', file, '-vf', 'blackdetect=d=0.01:pix_th=0.01:pic_th=0.995',
    ...(movie ? ['-af', 'loudnorm=I=-14:TP=-1:print_format=json'] : []),
    '-vsync', '0', '-stats', '-f', 'null', '-'])
  const frames = Number([...log.matchAll(/frame=\s*(\d+)/g)].at(-1)?.[1])
  const video = log.split('\n').find(line => line.includes('Video:')) || ''
  const duration = Number(log.match(/Duration: 00:00:(\d+\.\d+)/)?.[1])
  if (!video.includes(width + 'x' + height) || !Number.isFinite(duration) || duration > 20 ||
      Math.abs(duration - seconds) > 1 / rate + 0.05 || log.includes('black_start:') ||
      !Number.isFinite(frames) || Math.abs(frames - seconds * rate) > (movie ? 0.01 : 1)) {
    throw Error('Invalid duration, frame count, dimensions or blank frame in ' + file + '\n' + log.slice(-1500))
  }
  const result = {bytes: size(file), width, height, duration, frames, fps: rate}
  if (!movie) return result
  const data = readFileSync(file)
  const moov = data.indexOf('moov')
  if (!video.includes('h264 (High)') || !video.includes('yuv420p') || !video.includes('60 fps') ||
      !log.includes('Audio: aac') || moov < 0 || moov > data.indexOf('mdat')) {
    throw Error('Unexpected codec, frame rate or MP4 metadata in ' + file)
  }
  const lufs = Number(log.match(/"input_i"\s*:\s*"([^"]+)"/)?.[1])
  const truePeak = Number(log.match(/"input_tp"\s*:\s*"([^"]+)"/)?.[1])
  if (![lufs, truePeak].every(Number.isFinite) || Math.abs(lufs+14) > 1 || truePeak > -1) throw Error('AAC mix outside loudness or peak targets in ' + file)
  return {...result, video: 'H.264 High', faststart: true, audio: 'AAC', targetKbps: 192, lufs, truePeak}
}

// Rasterize at twice the layout dimensions. Save the URL-free end card
// at full resolution and use Lanczos for the two 1080p sharing copies.
function encode(name, vertical, master = false) {
  const width = (vertical ? 1080 : 1920) * (master ? scale : 1)
  const height = (vertical ? 1920 : 1080) * (master ? scale : 1)
  const file = join(master ? masters : out, name + '.mp4')
  for (const crf of master ? [15] : [16, 18, 20, 22, 24, 26]) {
    ff(['-framerate', String(fps), '-i', images, '-i', audio, '-t', String(seconds),
      '-vf', 'scale=' + width + ':' + height + ':flags=lanczos:out_color_matrix=bt709:out_range=tv',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', master ? 'veryfast' : 'fast', '-threads', '12',
      '-pix_fmt', 'yuv420p', '-crf', String(crf), '-c:a', 'aac', '-b:a', '192k',
      '-movflags', '+faststart', file])
    if (!master && size(file) >= 25e6) continue
    const meta = verify(file, fps, width, height)
    const catalog = master ? report.masters : report.files
    catalog[name + '.mp4'] = {...meta, crf}
    sheet(file, name, vertical, fps, meta.frames)
    console.log(name, meta)
    return
  }
  throw Error(name + ' exceeds the 25 MB budget')
}

function loop() {
  const name = 'stream-code-intro'
  const file = join(out, name + '.gif')
  // A single palette for the whole cut keeps the UI steady across frames.
  for (const width of [576, 512, 448, 384, 320]) {
    const graph = 'fps=10,scale=' + width + ':-2:flags=lanczos,split[a][b];' +
      '[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=4'
    ff(['-i', join(out, name + '-nourl.mp4'), '-filter_complex', graph, '-an', '-loop', '0', file])
    if (size(file) >= 8e6) continue
    const meta = verify(file, 10, width, width * 9 / 16)
    report.files[name + '.gif'] = meta
    sheet(file, name + '-gif', false, 10, meta.frames)
    console.log(name + '.gif', meta)
    return
  }
  throw Error('README GIF exceeds the 8 MB budget')
}

function finish() {
  loop()
  const samples = [42, 350, 468, 616, 855].map(n => 'eq(n,' + n + ')').join('+')
  ff(['-i', join(out, 'stream-code-intro-vertical-nourl.mp4'), '-vf',
    "select='" + samples + "',scale=360:640:flags=lanczos,tile=5x1:padding=3",
    '-frames:v', '1', '-q:v', '2', join(qa, 'phone.jpg')])
  writeFileSync(join(qa, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  if (review) return console.log('Review before publishing:', destination)
  // Copy only known outputs after every file has passed verification. Neither
  // partial runs nor other files left in the review directory can be published.
  for (const dir of ['out', 'qa', 'masters']) mkdirSync(join(base, '..', dir), {recursive: true})
  for (const file of Object.keys(report.masters)) {
    copyFileSync(join(masters, file), join(base, '../masters', file))
    const contact = file.replace(/\.mp4$/, '.jpg')
    copyFileSync(join(qa, contact), join(base, '../qa', contact))
  }
  for (const file of Object.keys(report.files)) {
    copyFileSync(join(out, file), join(base, '../out', file))
    if (file === 'poster.png') continue
    const contact = file.replace(/\.gif$/, '-gif.jpg').replace(/\.mp4$/, '.jpg')
    copyFileSync(join(qa, contact), join(base, '../qa', contact))
  }
  for (const file of ['report.json', 'phone.jpg']) copyFileSync(join(qa, file), join(base, '../qa', file))
}

async function render() {
  console.log('Bundling compositions')
  const serveUrl = await bundle({entryPoint: join(base, 'src/index.tsx'), outDir: join(scratch, 'bundle')})
  console.log('Opening headless browser')
  const puppeteerInstance = await openBrowser('chrome')
  const browser = {serveUrl, puppeteerInstance}
  try {
    for (const id of ['Main', 'Vertical']) {
      await draw(browser, id, true, join(destination, id))
      if (draft) {
        preview(id)
        continue
      }
      const name = 'stream-code-intro' + (id === 'Vertical' ? '-vertical' : '')
      encode(name, id === 'Vertical')
      // Only the final bar uses showUrl. Re-render it in the same sequence
      // after encoding the version with the URL, keeping every earlier frame.
      await draw(browser, id, false)
      encode(name + '-nourl', id === 'Vertical')
      encode(name + '-4k', id === 'Vertical', true)
    }
    await draw(browser, 'Poster', false)
  } finally {
    await puppeteerInstance.close({silent: true})
  }
  if (!draft) finish()
}

let complete=false
try {
  await render()
  complete=true
} finally {
  if(!complete) console.warn('Incomplete render preserved for diagnosis:',scratch)
  // Only remove this invocation's private, freshly allocated staging area.
  if (complete && dirname(realpathSync(scratch)) === realpathSync(cache)) rmSync(scratch, {recursive: true, force: true})
}
