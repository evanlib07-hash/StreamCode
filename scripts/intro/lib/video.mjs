import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { bar, ffmpeg, fps, tmp } from './common.mjs'
import { camera } from './camera.mjs'

function picture(shot, scenes, teaser, withUrl) {
  if (shot.id === 'end') return [scenes[withUrl ? 'end' : 'end-nourl']]
  const layers = []
  for (const [key, scene] of Object.entries(scenes)) {
    if (key === 'wordmark') {
      if (shot.frame === Math.round(2 * bar * fps)) layers.push(scene)
    } else if (!teaser && key.startsWith('caption-') && scene.beat === shot.id) {
      layers.push(scene)
    }
  }
  return layers
}

// FFmpeg 4.1's MP4 muxer includes the AAC encoder priming sample block in
// the movie and audio track durations even though the edit lists omit it.
// Only repair that exact case. Never alter samples, timestamps or edits.
function trimPreroll(file, milliseconds) {
  const data = readFileSync(file)
  const movie = data.indexOf('mvhd')
  const video = data.indexOf('tkhd')
  const audio = data.indexOf('tkhd', video + 4)
  const edit = data.indexOf('elst', audio + 4)
  const media = data.indexOf('mdhd', edit + 4)
  const content = data.indexOf('mdat')
  const headers = [movie, video, audio, edit, media]
  if (!headers.every((n, i) => n > (headers[i - 1] ?? 0) && n < content && data[n + 4] === 0)) return
  const u32 = offset => data.readUInt32BE(offset)
  if (u32(movie + 16) !== 1000 || u32(media + 16) !== 48000 || u32(edit + 16) !== 1024) return
  if (u32(video + 24) !== milliseconds || u32(edit + 8) !== 1 || u32(edit + 12) !== milliseconds) return
  const duration = u32(movie + 20)
  if (u32(audio + 24) !== duration || ![21, 22].includes(duration - milliseconds)) return
  data.writeUInt32BE(milliseconds, movie + 20)
  data.writeUInt32BE(milliseconds, audio + 24)
  writeFileSync(file, data)
}

// Encode each shot once per framing, then splice the appropriate end card
// by stream copy. Keep the track timebase and H.264 settings identical.
export function videoRenderer({ clipsDir, scenesDir, scenes, preview }) {
  const cache = new Map()
  async function encode(shot, layout, teaser, withUrl) {
    const { id, clip, start, frames, speed } = shot
    const layers = picture(shot, scenes, teaser, withUrl)
    const names = layers.map(scene => scene[layout].file)
    const key = JSON.stringify([id, layout, start, frames, speed, names])
    if (cache.has(key)) return cache.get(key)
    const name = `${tmp}/${layout}-${id}-${cache.size}.mp4`
    const args = ['-filter_complex_threads', 4]
    const filters = []
    let output = 'base'
    if (clip) {
      args.push('-threads', 3, '-ss', start, '-i', `${clipsDir}/${clip.file}`)
      const retime = speed === 1 ? '' : `setpts=(PTS-STARTPTS)/${speed},fps=${fps},`
      filters.push(`[0:v]${retime}trim=end_frame=${frames},settb=1/${fps},setpts=N,${camera(shot, layout)}[base]`)
    }
    for (let i = 0; i < layers.length; i++) {
      const scene = layers[i]
      const { file, x, y } = scene[layout]
      const stats = id === 'stats' && layout === 'main'
      if (scene.alpha && file.endsWith('.webm')) args.push('-c:v', 'libvpx-vp9')
      args.push('-threads', 3, '-i', `${scenesDir}/${file}`)
      if (clip) {
        const offset = Math.round(scene.offset * fps)
        filters.push(`[${i + 1}:v]settb=1/${fps},setpts=N+${offset}[art${i}]`,
          `[${output}][art${i}]overlay=x=${stats ? x - 180 : x}:y=${stats ? y - 190 : y}:eof_action=pass:repeatlast=0[next${i}]`)
        output = `next${i}`
      } else {
        filters.push(`[0:v]settb=1/${fps},setpts=N[base]`)
      }
    }
    const graph = name + '.txt'
    writeFileSync(graph, filters.join(';\n') + `;\n[${output}]setsar=1,format=yuv420p[v]`)
    const result = ffmpeg([...args, '-filter_complex_script', graph, '-map', '[v]', '-frames:v', frames,
      '-r', fps, '-an', '-c:v', 'libx264', '-threads', 5, '-profile:v', 'high', '-level:v', '4.2',
      '-preset', preview ? 'veryfast' : 'fast', '-crf', 17, '-maxrate', '2700k', '-bufsize', '2200k',
      '-video_track_timescale', 60000, name]).then(log => {
      if (+log.match(/frame=\s*(\d+)/)?.[1] !== frames) throw new Error(`Short segment: ${name}\n${log}`)
      console.log(`${layout.padEnd(8)} ${id.padEnd(11)} ${frames} frames`)
      return name
    })
    cache.set(key, result)
    return result
  }

  return async function render(shots, layout, sound, destination, { teaser = false, withUrl = false } = {}) {
    const entries = []
    // Limit concurrent decoders and encoder threads on large workstations.
    let cursor = 0
    async function worker() {
      while (cursor < shots.length) {
        const i = cursor++
        const segment = await encode(shots[i], layout, teaser, withUrl)
        entries[i] = `file '${basename(segment)}'\nduration ${(shots[i].frames / fps).toFixed(9)}\n`
      }
    }
    await Promise.all([worker(), worker(), worker()])
    const list = `${tmp}/${basename(destination)}.txt`
    writeFileSync(list, entries.join(''))
    const log = await ffmpeg(['-f', 'concat', '-safe', 0, '-i', list, '-i', sound,
      '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', destination])
    const frames = shots.reduce((sum, shot) => sum + shot.frames, 0)
    if (+log.match(/frame=\s*(\d+)/)?.[1] !== frames || /non.monoton/i.test(log)) throw new Error(log)
    trimPreroll(destination, Math.ceil(frames * 1000 / fps))
    const bytes = statSync(destination).size
    if (bytes >= 25e6) throw new Error(`${destination} is over budget at ${bytes} bytes`)
    console.log(`${destination}   ${frames} frames, ${bytes} bytes`)
  }
}
