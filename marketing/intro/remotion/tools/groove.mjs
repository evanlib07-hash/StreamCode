// Original nine-bar instrumental. The score uses MIDI pitches and sixteenth
// positions within each bar. The last four beats are the end card.
const chords = [
  [32, 56, 59, 63, 66, 70], [28, 52, 59, 63, 66, 68],
  [35, 54, 59, 63, 66, 73], [30, 54, 58, 61, 63, 68],
  [32, 56, 59, 63, 66, 70], [28, 52, 59, 63, 66, 68],
  [25, 52, 56, 59, 63, 68], [30, 54, 58, 61, 63, 68],
  [32, 56, 59, 63, 68, 75],
]
const call = [[0,75], [3,78], [5,80], [8,75], [11,71], [14,73]]
const answer = [[0,75], [3,78], [5,80], [8,83], [10,82], [11,78], [14,75]]
const melody = [
  call, answer, [[0,71], [3,73], [4,75], [7,78], [10,75], [12,71]],
  [[0,70], [3,73], [5,75], [8,78], [11,73], [12,75], [14,78]],
  call.slice(0, 4), [[0,68], [3,71], [6,75], [9,78], [12,80], [14,78]],
  [[0,75], [3,76], [5,75], [8,73], [11,68], [14,71]],
  [[0,73], [3,78], [5,82], [8,80], [10,78], [11,75], [14,73]],
  [[0,80], [3,75], [5,71], [8,68]],
]
// Bass follows the kick. A second value transposes the bass for that hit.
const rhythm = [
  [[0],[6],[8],[11,7]], [[0],[3],[6],[8],[12],[14,12]],
  [[0],[4],[7],[10],[12]], [[0],[6],[8],[11,7],[12],[14,12]],
  [[0],[3],[6],[8]], [[0],[6],[12],[14,12]],
  [[0],[3],[6],[8],[11,7],[14,12]], [[0],[4],[6],[8],[11],[14,12]],
  [[0]],
]

const tau = 2 * Math.PI
const pitch = key => 440 * 2 ** ((key - 69) / 12)
const {sin, exp, tanh} = Math

export function groove({bpm, bars, rate, length}) {
  const beat = 60 / bpm
  const keys = new Float32Array(2 * length)
  const drums = new Float32Array(2 * length)
  const duck = new Float32Array(length).fill(1)
  let seed = 9136
  const noise = () => (seed = Math.imul(1664525, seed) + 1013904223 | 0) / 2147483648

  function play(bus, at, duration, level, pan, wave) {
    const start = Math.round(at * beat * rate)
    const end = Math.min(length, start + Math.floor(duration * rate))
    const left = level * Math.sqrt(1 - pan), right = level * Math.sqrt(1 + pan)
    for (let i = start; i < end; i++) {
      const t = (i - start) / rate
      const v = wave(t, i) * Math.min(1, 4000 * t, (end - i) / (.008 * rate))
      bus[2*i] += left * v
      bus[2*i+1] += right * v
    }
  }

  // A glassy mallet and a quieter string an octave below. Let the high
  // partials decay first to leave room for the next attack.
  function pluck(at, key, gain, pan, tail) {
    const w = tau * pitch(key)
    play(keys, at, tail * 6, gain, pan, t => {
      const p = w*t + .07 * sin(tau * 5.3 * t)
      const strike = exp(-25*t)
      return (1 - exp(-680*t)) * exp(-t / tail) * (
        sin(p + 1.5 * strike * sin(2.003*p)) + .48 * sin(.501*p) +
        .41 * sin(2.008*p) * exp(-9*t) + .15 * sin(4.52*p) * strike)
    })
  }

  function chord(at, notes, duration) {
    notes.forEach((key, k) => {
      for (const side of [-1, 1]) {
        const w = tau * pitch(key + side * .11)
        const offset = side > 0 ? .018 : 0
        play(keys, at + k * .012 + offset, duration, .043, side * .92, t => {
          const p = w*t + .13 * sin(12*t + k)
          return (sin(p) + .3*sin(2*p) + .16*sin(3*p)) *
            (1 - exp(-30*t)) * exp(-t*1.24) * Math.min(1, (duration-t)*9)
        })
      }
    })
  }

  function kick(at, gain) {
    play(drums, at, .27, gain, 0, (t, i) => {
      duck[i] = Math.min(duck[i], 1 - .42 * exp(-19*t))
      const body = sin(tau * (48*t + 2.5 * (1-exp(-47*t)) + .85 * (1-exp(-360*t))))
      return tanh(2.1*body) * exp(-14*t) + .29*noise()*exp(-580*t)
    })
  }

  function sub(at, key, duration, slide) {
    const w = tau * pitch(key)
    play(drums, at, duration, .31, 0, t => {
      const glide = Math.max(0, t - duration + .09)
      const p = w * (t + .004*(1-exp(-65*t)) + slide*glide*glide/.18)
      return tanh(1.7*sin(p) + .34*sin(2*p) + .21*sin(3*p)) * (1-exp(-27*t)) *
        exp(-2*t) * Math.min(1, (duration-t)*48)
    })
  }

  function clap(at, gain) {
    for (const side of [-1, 1]) {
      let low = 0, mid = 0
      play(drums, at + side*.004, .26, gain, side*.56, t => {
        mid += .57 * (noise() - mid)
        low += .16 * (mid - low)
        const env = t < .024 ? exp(-340*(t%.008)) : .62*exp(-22*(t-.024))
        return (mid-low) * env + .27 * sin(tau*192*t)*exp(-47*t)
      })
    }
  }

  function hat(at, gain, tail) {
    let previous = 0
    play(drums, at, 6*tail, gain, .45*noise(), t => {
      const n = noise()
      const air = n - previous + .24 * sin(tau*8477*t) * sin(tau*3319*t)
      previous = n
      return air * exp(-t/tail)
    })
  }

  function swell(at) {
    for (const side of [-1, 1]) {
      let low = 0, mid = 0
      play(keys, at-1, beat, .096, side*.9, t => {
        mid += (.08 + t) * (noise() - mid)
        low += .13 * (mid - low)
        return (mid-low) * (t/beat)**2
      })
    }
  }

  for (let bar = 0; bar < bars; bar++) {
    const b = bar === bars-1 ? 8 : bar % 8
    const at = bar*4
    const [root, ...notes] = chords[b]
    chord(at, notes, beat * 4)
    if (b < 8 && b !== 4) chord(at+2.75, notes.slice(1), .49)
    melody[b].forEach(([step, key], j) => {
      const strong = step % 4 === 0
      pluck(at + step/4, key, strong ? .193 : .134, j % 2 ? .35 : -.22, b === 8 ? .42 : strong ? .19 : .132)
      if (strong && b >= 4) pluck(at + step/4 + .012, key-12, .065, -.42, .23)
    })
    // A quiet, panned octave answer behind the denser edits.
    if ([2, 3, 6, 7].includes(b)) {
      for (const [j, k] of [3, 4, 2, 1, 3, 4].entries()) {
        pluck(at + .125 + j * .625, notes[k] + 12, .045, j % 2 ? .81 : -.81, .078)
      }
    }
    rhythm[b].forEach(([step, shift = 0], j, pattern) => {
      const start = at + step/4
      const gap = (pattern[j+1]?.[0] ?? 16) - step
      kick(start, step%4 ? .52 : .67)
      sub(start, root + shift, Math.min(gap*beat/4, 1.32), step === 11 ? .85 : 0)
    })
    if (b === 8) continue
    clap(at+1, b === 5 ? .28 : .36)
    clap(at+3, b === 4 ? .27 : .41)
    for (let step = 0; step < 16; step += 2) {
      if (b === 4 && step > 8 || b === 5 && step < 10) continue
      const open = step === 6 || step === 14
      hat(at + step/4, open ? .105 : step%4 ? .084 : .051, open ? .073 : .023)
      if (step === 8 || (step === 2 && b%2)) hat(at + step/4 + .27, .044, .012)
    }
    if (b % 2) {
      const fill = at + (b === 5 ? 2.5 : 3.5)
      for (let j = 0; j < 5; j++) hat(fill + j/12, .045 + .014*j, .014)
    }
  }
  for (const cue of [4, 15, 23, 28, 32]) swell(cue)

  // Low-passed dotted-eighth echoes and asymmetric early reflections.
  for (const [delayL, delayR, gain] of [[.037, .049, .23], [.079, .065, .19], [beat*.75, beat*.75, .27]]) {
    const dl = Math.round(delayL*rate)*2, dr = Math.round(delayR*rate)*2
    let l = 0, r = 0
    for (let i = Math.min(dl, dr); i < keys.length; i += 2) {
      if (i >= dl) l += .39*(keys[i-dl+1]-l)
      if (i >= dr) r += .39*(keys[i-dr]-r)
      keys[i] += l*gain
      keys[i+1] += r*gain
    }
  }
  let peak = 0
  for (let i = 0; i < drums.length; i++) {
    const fade = Math.min(1, (drums.length-i-1)/(.5*rate))
    drums[i] = fade * tanh(1.17 * (drums[i] + keys[i]*duck[i>>1]))
    peak = Math.max(peak, Math.abs(drums[i]))
  }
  for (let i = 0; i < drums.length; i++) drums[i] *= .75 / peak
  return drums
}
