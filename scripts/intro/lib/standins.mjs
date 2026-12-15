import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bar, beats, ffmpeg, fps, root, standins } from './common.mjs'

const font = process.platform === 'win32' ? "fontfile='C\\:/Windows/Fonts/segoeui.ttf':" : ''
const label = (text, y = 0.46, size = 84) =>
  `drawtext=${font}text='${text}':fontcolor=white:fontsize=${size}:x=(w-tw)/2:y=h*${y}:box=1:boxcolor=0x10131d:boxborderw=20`

function save(name, data) {
  writeFileSync(`${standins}/${name}.json`, JSON.stringify(data, null, 2))
}

async function slates() {
  mkdirSync(`${standins}/clips`, { recursive: true })
  const colors = ['094862','284260','543b79','156051','713358','464782','8e482b','16576b']
  const clips = { fps, size: [1920, 1080], beats: {} }
  for (const [id, bars] of Object.entries(beats)) {
    if (id === 'end') continue
    const frames = Math.ceil(bars * bar * fps) + 2 * fps
    const file = `clips/${id}.mp4`
    const filters = [
      `color=c=0x${colors.shift()}:s=1920x1080:r=${fps}`, 'drawgrid=w=120:h=120:t=2:c=white@0.14',
      label(id, .37), label('%{pts}', .55, 50)
    ]
    await ffmpeg(['-f', 'lavfi', '-i', filters.join(','), '-frames:v', frames, '-an',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', 14, '-threads', 6, `${standins}/${file}`])
    clips.beats[id] = {
      file, duration: frames / fps, in: 1, source: 'replay',
      focus: [{ t: 2.6, rect: [750, 400, 420, 260], note: 'Timer' }],
      vertical: { rect: [{ t: 1, rect: [580, 0, 600, 1080] }, { t: 3.8, rect: [730, 0, 600, 1080] }],
        ...(id === 'crew' ? { lower: [720, 490, 480, 340] } : {}) }
    }
  }
  save('clips', clips)
}

async function graphics() {
  const directory = `${standins}/scenes`
  mkdirSync(directory, { recursive: true })
  const scenes = {}
  async function scene(id, beat, offset, duration, text) {
    const alpha = beat !== 'end'
    const frames = Math.ceil(duration * fps)
    const start = Object.entries(beats).slice(0, Object.keys(beats).indexOf(beat))
      .reduce((t, [, bars]) => t + bars * bar, offset)
    const item = { beat, offset, start, duration, frames, alpha, file: `${id}.webm` }
    for (const layout of ['main', 'vertical']) {
      const vertical = layout === 'vertical'
      const file = vertical ? `${id}-vertical.webm` : item.file
      const color = alpha ? 'black@0' : '0x10131d'
      const size = vertical ? '1080x1920' : '1920x1080'
      const title = id.startsWith('caption-') ? label(text, .72, 54) : label(text, .46)
      await ffmpeg(['-f', 'lavfi', '-i', `color=c=${color}:s=${size}:r=${fps},format=${alpha ? 'yuva420p' : 'yuv420p'},${title}`,
        '-frames:v', frames, '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-speed', 8, '-auto-alt-ref', 0,
        '-threads', 6, '-b:v', '1M', `${directory}/${file}`])
      item[layout] = { file, x: 0, y: 0 }
    }
    scenes[id] = item
  }
  await scene('wordmark', 'pitch', 0, 1.2, 'Larp Code')
  for (const beat of ['pitch', 'stats', 'control', 'full-talk']) {
    await scene(`caption-${beat}-1`, beat, beat === 'pitch' ? 1.35 : .25, 1.7, `Caption / ${beat}`)
  }
  await scene('end', 'end', 0, bar * 2, 'Larp Code   {{URL}}')
  await scene('end-nourl', 'end', 0, bar * 2, 'Larp Code')
  save('scenes/scenes', { fps, scenes })
}

async function clicks() {
  mkdirSync(`${standins}/audio`, { recursive: true })
  for (const [suffix, bars] of [[60, 31], [15, 8]]) {
    const tick = 'mod(t,60/124)'
    const wave = `0.42*sin(2*PI*if(lt(mod(t,240/124),60/124),1200,780)*${tick})*exp(-17.5*${tick})`
    await ffmpeg(['-f', 'lavfi', '-i', `aevalsrc='${wave}':s=48000`, '-af', `atrim=end_sample=${Math.round(bars * bar * 48000)}`,
      '-ac', 2, '-c:a', 'pcm_s16le', `${standins}/audio/music-${suffix}.wav`])
  }
  save('audio/cues', { bpm: 124, cues: [], teaser: [] })
}

export async function makeStandins(missing = ['clips', 'scenes', 'audio']) {
  for (const key of missing) {
    console.log(`Generating stand-ins for ${key} in ${standins}`)
    await { clips: slates, scenes: graphics, audio: clicks }[key]()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.chdir(root)
  await makeStandins()
}
