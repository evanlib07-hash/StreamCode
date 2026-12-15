import { readFileSync, writeFileSync } from 'node:fs'
import { bar, ffmpeg, tmp } from './common.mjs'

const rate = 48000

// Decode the uncompressed mono or stereo 16-bit stems, skipping LIST metadata.
function pcm(path) {
  const data = readFileSync(path)
  let channels
  for (let i = 12; i + 8 <= data.length;) {
    const tag = data.toString('ascii', i, i + 4)
    const bytes = data.readUInt32LE(i + 4)
    i += 8
    if (tag === 'fmt ') {
      channels = data.readUInt16LE(i + 2)
      if (data.readUInt16LE(i) !== 1 || data.readUInt32LE(i + 4) !== rate ||
          data.readUInt16LE(i + 14) !== 16 || ![1, 2].includes(channels)) break
    }
    if (tag === 'data' && channels && i + bytes <= data.length) {
      const samples = new Float32Array(bytes / channels)
      for (let n = 0; n < samples.length; n += 2) {
        samples[n] = data.readInt16LE(i + n * channels) / 32768
        samples[n + 1] = channels === 1 ? samples[n] : data.readInt16LE(i + n * channels + 2) / 32768
      }
      return samples
    }
    i += bytes + bytes % 2
  }
  throw new Error(`Expected 48 kHz 16-bit PCM in ${path}`)
}

async function measure(source) {
  const report = await ffmpeg([...source, '-af', 'loudnorm=I=-14:TP=-2.8:print_format=json', '-f', 'null', '-'])
  return JSON.parse(report.slice(report.lastIndexOf('{'), report.lastIndexOf('}') + 1))
}

export async function soundtrack(directory, cues, teaser) {
  const suffix = teaser ? 15 : 60
  const music = pcm(`${directory}/music-${suffix}.wav`)
  const frames = Math.round((teaser ? 8 : 31) * bar * rate)
  if (music.length !== 2 * frames) throw new Error(`music-${suffix} has ${music.length / 2} samples, expected ${frames}`)
  const mix = new Float32Array(music.length)
  const duck = new Float32Array(frames)
  for (const cue of teaser ? cues.teaser : cues.cues) {
    const sound = pcm(`${directory}/${cue.file}`)
    const start = Math.round(cue.time * rate), end = start + sound.length / 2
    const gain = 10 ** (cue.gain / 20)
    if (!(start >= 0 && start < frames && Number.isFinite(gain))) throw new Error(JSON.stringify(cue))
    // Leave quiet ticks alone and duck up to 1.5 dB for accents. Anticipate attacks by 25ms and release over 150ms.
    const attack = rate * .025, release = rate * .15, depth = cue.file.endsWith('tick.wav') ? 0 : .16
    for (let i = Math.max(0, start - attack); i < Math.min(end + release, frames); i++) {
      duck[i] = Math.max(duck[i], depth * Math.min(1, 1 + (i - start) / attack, 1 + (end - i) / release))
    }
    for (let i = 0; i < sound.length && 2 * start + i < mix.length; i++) {
      mix[2 * start + i] += gain * sound[i]
    }
  }
  for (let i = 0; i < frames; i++) {
    const bed = 1 - duck[i]
    const fade = Math.min(1, i / 96, (frames - 1 - i) / 480)
    for (const n of [2 * i, 2 * i + 1]) mix[n] = (mix[n] + bed * music[n]) * fade
  }
  const stem = `${tmp}/mix-${suffix}.f32`
  const output = `${tmp}/sound-${suffix}.m4a`
  writeFileSync(stem, mix)
  const source = ['-f', 'f32le', '-ar', rate, '-ac', 2, '-i', stem]
  const m = await measure(source)
  const norm = `loudnorm=I=-14:TP=-2.8:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`
  await ffmpeg([...source, '-af', `${norm},aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=end_sample=${frames}`,
    '-c:a', 'aac', '-b:a', '192k', output])
  const final = await measure(['-i', output])
  console.log(`${suffix}s AAC    ${final.input_i} LUFS, ${final.input_tp} dBTP`)
  if (+final.input_tp > -1) throw new Error('AAC true peak exceeds the delivery limit')
  return output
}
