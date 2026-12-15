import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { fps, input, root, standins, timeline, tmp } from './lib/common.mjs'
import { makeStandins } from './lib/standins.mjs'
import { soundtrack } from './lib/audio.mjs'
import { extras, sheets } from './lib/qa.mjs'
import { videoRenderer } from './lib/video.mjs'

process.chdir(root)
const files = { clips: 'clips.json', scenes: 'scenes/scenes.json', audio: 'audio/cues.json' }
const missing = Object.keys(files).filter(key => !existsSync(`${input}/${files[key]}`))
await makeStandins(missing.filter(key => !existsSync(`${standins}/${files[key]}`)))
const base = key => missing.includes(key) ? standins : input
const manifest = key => JSON.parse(readFileSync(`${base(key)}/${files[key]}`, 'utf8'))
const preview = missing.length > 0
if (preview) console.warn(`Stand-ins for ${missing.join(', ')}. All results are local previews.`)
const dir = preview ? standins : `${tmp}/legacy`
const out = `${dir}/out/larp-code-intro`
for (const target of [tmp, `${dir}/out`, `${dir}/qa`]) mkdirSync(target, { recursive: true })

const clips = manifest('clips'), scenes = manifest('scenes'), cues = manifest('audio')
if (clips.fps !== fps || scenes.fps !== fps || cues.bpm !== 124) throw new Error('Check frame rate and tempo')
const render = videoRenderer({
  clipsDir: base('clips'), scenesDir: `${base('scenes')}/scenes`, scenes: scenes.scenes, preview
})
const audio = teaser => soundtrack(`${base('audio')}/audio`, cues, teaser)
const teaser = timeline(clips.beats, true)
await render(teaser, 'main', await audio(true), `${out}-15s.mp4`, { teaser: true })

const main = timeline(clips.beats)
const track = await audio(false)
for (const layout of ['main', 'vertical']) {
  const name = out + (layout === 'main' ? '' : '-vertical')
  await render(main, layout, track, `${name}.mp4`, { withUrl: true })
  await render(main, layout, track, `${name}-nourl.mp4`)
}

await extras(dir)
await sheets(dir)
