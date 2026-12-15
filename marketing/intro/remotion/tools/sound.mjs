import {spawnSync} from 'node:child_process'
import {existsSync, mkdirSync} from 'node:fs'
import {dirname, join} from 'node:path'

const rate = 48000
const db = value => 10 ** (value / 20)
const pcm = ['-f', 'f32le', '-ar', rate, '-ac', 2]

// Source music stays outside Git. Only the selected excerpt is mixed.
// No track means a metronome made from the same short tick as the counters.
export async function sound({ffmpeg, audioDir, out, bpm, offset, drop, frames, bars}) {
  const beat = 60 / bpm
  const length = frames * (rate / 60)
  const seconds = frames / 60
  const mix = new Float32Array(2 * length)
  const path = name => ['mp3', 'wav'].map(ext => join(audioDir, name + '.' + ext)).find(existsSync)
  const track = path('track')

  function run(args, input) {
    const result = spawnSync(ffmpeg, ['-hide_banner', '-nostats', ...args], {
      input, windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    })
    if (result.error) throw result.error
    if (result.status !== 0) throw new Error(result.stderr.toString())
    return result
  }
  function decode(file, start, duration, filter = 'anull') {
    const {stdout} = run(['-ss', start, '-i', file, '-t', duration, '-vn', '-af', filter, ...pcm, '-'])
    return new Float32Array(stdout.buffer, stdout.byteOffset, stdout.length / 4)
  }
  function measure(input) {
    const {stderr} = run([...pcm, '-i', '-', '-af', 'loudnorm=I=-14:TP=-1.8:print_format=json', '-f', 'null', '-'], input)
    const report = stderr.toString()
    const m = JSON.parse(report.slice(report.lastIndexOf('{'), report.lastIndexOf('}') + 1))
    if (!Number.isFinite(+m.input_i)) throw new Error('The intro audio is silent')
    return {lufs: +m.input_i, truePeak: +m.input_tp}
  }

  let start = 0
  if (track) {
    if (!existsSync(join(audioDir, 'track.json')) || ![bpm, offset, drop].every(Number.isFinite) ||
        bpm <= 0 || offset < 0 || drop < offset + 3.5 * beat) {
      throw new Error('Supply track.json with BPM, offset and at least one bar before the drop')
    }
    // Snap to the downbeat grid, even when drop was entered to two decimals.
    start = offset + Math.round((drop - offset) / beat - 4) * beat
    const music = decode(track, start, seconds)
    if (music.length < mix.length - 2 * rate / 60) throw new Error('Track ends before the last bar')
    const gain = db(-16 - measure(music).lufs)
    for (let i = 0; i < music.length; i++) mix[i] = music[i] * gain
  }

  // Take the tonal sweeps out of the bundled effects, leaving just air
  // under the transitions. Keep the low thump of the logo impact.
  const filters = {
    whoosh: 'highpass=f=850,highpass=f=850,lowpass=f=4200',
    riser: 'highpass=f=1800,highpass=f=1800,lowpass=f=5200',
    hit: 'lowpass=f=1300',
    tick: 'highpass=f=1300,lowpass=f=3700',
  }
  // Peak-match replacement effects so an unusually loud source cannot swamp the mix.
  const effects = {}
  for (const name of ['tick', 'hit', 'whoosh', 'riser']) {
    const file = path('sfx/' + name)
    if (!file) throw new Error('Missing intro sound effect: ' + name)
    effects[name] = decode(file, 0, 4, filters[name])
    if (!track && name === 'tick') effects.click = decode(file, 0, .12,
      'highpass=f=1900,aresample=48000,asetrate=34000,aresample=48000,lowpass=f=1800,afade=t=out:st=0.018:d=0.075')
  }
  for (const samples of Object.values(effects)) {
    let peak = 0
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
    if (!peak) throw new Error('Empty intro sound effect')
    for (let i = 0; i < samples.length; i++) samples[i] /= peak
  }

  function cue(name, at, level, lead = 0) {
    const samples = effects[name]
    const from = Math.round((at * beat - lead * samples.length / (2 * rate)) * rate)
    const gain = db(level - (track ? 7 : 0))
    for (let i = 0; i < samples.length; i++) {
      const n = 2 * from + i
      if (n >= 0 && n < mix.length) mix[n] += samples[i] * gain
    }
  }

  const end = 4 * (bars - 1), stats = end - 4, privacy = stats - 8
  for (let i = 0; i < 4 * bars; i++) {
    if (i >= stats && i < end) cue('tick', i, i % 4 ? -16 : -14)
    else if (!track) cue('click', i, i % 4 ? -20 : -16)
  }
  cue('hit', 0, -8)
  cue('hit', 2, -6)
  cue('hit', 8, -10)
  cue('hit', 20, -9)
  for (let i = 4; i <= stats; i += 4) {
    // The whoosh crests about one third of the way into the recording.
    cue('whoosh', i, i === 8 || i === privacy || i === stats ? -10 : -17, .35)
  }
  cue('hit', privacy, -11)
  cue('hit', stats, -9)
  cue('riser', end, -11, .96)
  cue('hit', end, -5)

  // Keep the first transient and fade the tail.
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, i / 96, (length - i - 1) / (rate * (track ? .34 : .15)))
    mix[2 * i] *= fade
    mix[2 * i + 1] *= fade
  }
  // Keep gain constant across quiet beats. Trim the limiter's 3 ms lookahead
  // (144 samples including the current sample) so slide and tick cues stay put.
  // Leave additional headroom for the bass transients after AAC encoding.
  let gain = track ? 2 : 7.2
  let master, levels
  for (let pass = 0; pass < 3; pass++) {
    const filter = 'volume=' + gain + 'dB,alimiter=limit=' + (track ? .67 : .8) + ':attack=3:release=45:level=0,' +
      'apad,atrim=start_sample=143:end_sample=' + (143 + length)
    master = run([...pcm, '-i', '-', '-af', filter, ...pcm, '-'], mix).stdout
    levels = measure(master)
    if (Math.abs(levels.lufs + 14) < .4) break
    gain += -14 - levels.lufs
  }
  if (levels.truePeak > -1) throw new Error('Intro mix exceeds the true peak limit')
  mkdirSync(dirname(out), {recursive: true})
  run([...pcm, '-i', '-', '-c:a', 'pcm_s16le', '-y', out], master)
  console.log(track ? 'Supplied music' : 'CLICK TRACK ONLY', bpm + ' BPM', levels.lufs + ' LUFS', levels.truePeak + ' dBTP')
  return {...levels, track: Boolean(track), start}
}
