import {spawnSync} from 'node:child_process'
import {groove} from './groove.mjs'

// Render the score from its notes for every build. No external music or samples.
export function sound({ffmpeg, out, bpm, bars, frames, source}) {
  const rate = 48000
  const length = frames * rate / 60
  const pcm = groove({bpm, bars, rate, length})
  const gainDb = -0.6
  const result = spawnSync(ffmpeg, [
    '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '2',
    '-i', 'pipe:0', '-af', 'volume=' + gainDb + 'dB', '-c:a', 'pcm_s24le', out,
  ], {input: Buffer.from(pcm.buffer), windowsHide: true})
  if (result.status !== 0) throw result.error || Error(result.stderr.toString())
  return {source, gainDb, rate, samplesPerChannel: length}
}
