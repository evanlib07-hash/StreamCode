// This function runs in a blank Playwright page. Times inside the synth are
// seconds. The score below is in bars and sixteenths, without accumulated rounding.
export async function synthesize({ id, length, rate, bpm }) {
 const ctx = new OfflineAudioContext(2, length, rate)
 const beat = 60 / bpm, bar = beat * 4, step = beat / 4
 const hz = note => 440 * 2 ** ((note - 69) / 12)
 let out = ctx.destination
 let seed = 0x1c17
 const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 31 - 1)
 const gain = (to, value) => {
  const g = ctx.createGain()
  g.gain.value = value
  g.connect(to)
  return g
 }
 function pan(to, value) {
  if (!value) return to
  const p = ctx.createStereoPanner()
  p.pan.value = value
  p.connect(to)
  return p
 }
 function filter(to, type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  f.connect(to)
  return f
 }

 // Two stereo sends. The room is a seeded, decaying noise impulse. The three
 // discrete dotted eighth-note echoes bounce left, right and back towards the center.
 const room = gain(filter(filter(out, 'lowpass', 4900), 'highpass', 330), 0.23)
 const reverb = ctx.createConvolver()
 reverb.normalize = false
 const impulse = ctx.createBuffer(2, rate, rate)
 for (let c = 0; c < 2; c++) {
  const ir = impulse.getChannelData(c)
  for (let i = 600; i < ir.length; i++) ir[i] = random() * 0.027 * Math.exp(-6 * i / rate)
 }
 reverb.buffer = impulse
 reverb.connect(room)
 let air = gain(out, 1)
 air.connect(reverb)
 let lead = gain(air, 1)
 for (const [n, volume, side] of [[3, .24, -.65], [6, .13, .63], [9, .064, -.3]]) {
  const d = ctx.createDelay(2)
  d.delayTime.value = step * n
  d.connect(gain(pan(air, side), volume))
  lead.connect(filter(d, 'lowpass', 2900))
 }

 // Shared envelope. Always return to zero before releasing a source.
 function env(to, t, duration, volume, attack, hold = 0) {
  const g = gain(to, 0)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(volume, t + attack)
  g.gain.setValueAtTime(volume, t + attack + hold)
  g.gain.exponentialRampToValueAtTime(volume * .001, t + duration - .002)
  g.gain.linearRampToValueAtTime(0, t + duration)
  return g
 }
 function tone(to, t, duration, wave, start, end = start) {
  const o = ctx.createOscillator()
  o.type = wave
  o.frequency.setValueAtTime(start, t)
  if (end !== start) o.frequency.exponentialRampToValueAtTime(end, t + duration)
  o.connect(to)
  o.start(t)
  o.stop(t + duration)
  return o
 }
 const hiss = ctx.createBuffer(1, 3 * rate, rate)
 const data = hiss.getChannelData(0)
 for (let i = 0; i < data.length; i++) data[i] = random()
 function noise(to, t, duration, volume, freq, sweep = freq, attack = .002, side = 0, q = .85) {
  const n = ctx.createBufferSource()
  n.buffer = hiss
  const f = filter(env(pan(to, side), t, duration, volume, attack), 'bandpass', freq, q)
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(sweep, t + duration)
  n.connect(f)
  n.start(t, .45 + .44 * random(), duration)
 }
 function kick(t, strength = 1) {
  const body = env(out, t, .42, .69 * strength, .002, .043)
  const k = tone(body, t, .42, 'sine', 195)
  k.frequency.exponentialRampToValueAtTime(79, t + .024)
  k.frequency.exponentialRampToValueAtTime(52, t + .074)
  k.frequency.exponentialRampToValueAtTime(44, t + .41)
  tone(env(out, t, .138, .17 * strength, .001), t, .138, 'triangle', 189, 85)
  noise(out, t, .031, .30 * strength, 5600, 1200, .0008)
 }
 function clap(t, strength = 1) {
  tone(env(air, t, .178, .19 * strength, .002), t, .178, 'sine', 210, 144)
  for (const i of [0, 1, 2])
   noise(air, t + i * .009, .038, .39 * strength, 2450, 1550, .001, (i - 1) * .24)
  noise(air, t + .021, .30, .41 * strength, 3900, 2200, .003)
 }
 function hat(t, open, v, side) {
  const d = open ? .235 : .074
  noise(out, t, d, v, 8250, 6800, .0013, side, 1.45)
  noise(out, t, d * .68, .48 * v, 4900, 5250, .001, -side)
 }
 function bass(t, note, d, v) {
  const f = hz(note)
  const g = env(out, t, d, v, .006, d * .54)
  tone(g, t, d, 'sine', f)
  const grit = filter(gain(g, .64), 'lowpass', 1550)
  grit.frequency.setValueAtTime(1550, t)
  grit.frequency.exponentialRampToValueAtTime(214, t + d * .74)
  tone(grit, t, d, 'sawtooth', f * 2)
  tone(gain(grit, .33), t, d, 'triangle', f * 3)
 }
 function pad(t, chord, d, v, cutoff, pump) {
  const g = env(air, t, d, v, .15, d * .54)
  const f = filter(g, 'lowpass', cutoff)
  f.frequency.setValueAtTime(cutoff, t)
  f.frequency.exponentialRampToValueAtTime(cutoff * .46, t + d)
  const pulse = gain(f, 1)
  if (pump) for (let j = 0; j < 4; j++) {
   const at = t + j * beat
   pulse.gain.setValueAtTime(.29, at)
   pulse.gain.linearRampToValueAtTime(1, at + .192)
   pulse.gain.setValueAtTime(1, at + beat - .035)
   pulse.gain.linearRampToValueAtTime(.29, at + beat)
  }
  for (const note of chord) {
   for (const side of [-1, 1]) {
    const freq = hz(note + side * .064)
    tone(pan(pulse, side * .73), t + (1 + random()) * .009, d, 'sawtooth', freq)
   }
  }
 }
 function pluck(t, note, v, d, side, bright = false) {
  const f = hz(note)
  const g = env(pan(lead, side), t, d, v, .005, d * .085)
  const lp = filter(g, 'lowpass', 3900, 1.6)
  lp.frequency.setValueAtTime(bright ? 5550 : 3600, t)
  lp.frequency.exponentialRampToValueAtTime(f * .98, t + d * .52)
  tone(lp, t, d, 'triangle', f)
  tone(gain(lp, .52), t, d, 'sawtooth', f * 1.004)
  tone(gain(lp, bright ? .49 : .23), t, d, 'square', f * 1.994)
  tone(env(air, t, d * .45, v * .58, .002), t, d * .45, 'sine', f * 3)
 }

 // Bass roots, open voicings and the notes for the gated arpeggio.
 const harmony = {
  F: [30, [49, 57, 64, 68], [61, 66, 69, 68]], // F#m9
  D: [26, [50, 57, 61, 64], [62, 66, 69, 73]], // Dmaj9
  A: [33, [49, 56, 59, 64], [61, 64, 69, 71]], // Amaj9
  E: [28, [52, 56, 61, 66], [59, 64, 68, 66]], // E6/9
  B: [35, [50, 54, 57, 61], [59, 62, 66, 69]]  // Bm9
 }
 // Each event is [sixteenth, MIDI pitch, articulation in sixteenths].
 const phrases = {
  call:   [[0,73,5],[3,69,3],[6,66,5],[10,68,3],[12,69,5]],
  answer: [[2,76,4],[5,73,4],[8,69,6],[14,66,2]],
  turn:   [[0,64,4],[3,69,4],[7,71,3],[10,73,5],[14,76,3]],
  up:     [[0,71,6],[6,68,5],[10,71,3],[12,73,3],[14,76,2]],
  high:   [[0,78,7],[6,76,4],[9,73,4],[12,69,5]],
  last:   [[0,71,5],[4,68,3],[6,71,3],[8,73,3],[10,76,3]]
 }
 const main = [
  ['F','cold'], ['D','cold'],
  ['F','logo'], ['D','pitch'], ['E','build'],
  ['F','run','call'], ['D','run','answer'], ['A','run','turn'], ['E','run','up'],
  ['F','run','call'], ['D','run','high'], ['E','fill','last'],
  ['B','stats'], ['D','stats'], ['E','break'],
  ['F','half'], ['A','run','turn'], ['D','run','answer'], ['E','fill','up'],
  ['B','half'], ['D','half'], ['A','run','turn'], ['E','run','up'],
  ['B','run','answer'], ['D','run','high'], ['E','build'],
  ['F','lift','call'], ['D','lift','high'], ['E','stop','last'],
  ['F','end'], ['F','tail']
 ]
 const teaser = [
  ['F','cold'], ['D','cold'], ['F','run','call'], ['D','fill','answer'],
  ['F','lift','high'], ['D','stop','last'], ['F','end'], ['F','tail']
 ]
 function score([key, section, phrase], i) {
  const [root, chord, notes] = harmony[key]
  const t = i * bar, at = n => t + n * step
  if (section === 'tail') return
  if (section === 'end') {
   kick(t, 1.1)
   pad(t, [49,54,57,64,68], bar * 1.82, .079, 2800, false)
   bass(t + .09, root, 1.52, .23)
   noise(air, t, 1.81, .24, 5400, 1200, .012)
   for (const [n,note] of [[0,73],[3,69],[6,66]]) pluck(at(n), note, .176, n === 6 ? 1.98 : .72, 0)
   return
  }
  const lift = ['lift','stop'].includes(section)
  const run = lift || ['run','fill'].includes(section)
  const full = run || section === 'stats'
  const stop = section === 'stop' || section === 'break'
  const hatEnd = stop ? 12 : 16
  const cold = section === 'cold', logo = section === 'logo', build = section === 'build'
  pad(t, chord, stop ? bar * .85 : bar * 1.10, lift ? .054 : full ? .047 : .033,
   cold || logo ? 590 : lift ? 3100 : 1750, full)

  // Leave air around the logo, then ratchet into the first four-on-the-floor bar.
  const kicks = cold ? [0,10] : logo ? [] : build ? [0,4,8] : stop ? [0,4,8]
   : full ? [0,4,8,12] : [0,7,10]
  for (const n of kicks) kick(at(n), cold ? .74 : n === 0 ? 1 : .91)
  for (const n of full ? [4,12] : cold || logo ? [] : [8]) {
   if (n < hatEnd) clap(at(n) + .007, full ? .93 : .72)
  }
  for (let n = 0; n < hatEnd; n += 2) {
   if ((cold || logo) && n % 4 === 0) continue
   const off = n % 4 === 2
   const vol = (off ? .18 : .081) * (run ? 1 : .64)
   hat(at(n) + (off ? .007 : 0), off && run, vol, off ? .18 : -.29)
   if ((run && (n % 4 || lift)) || build)
    hat(at(n + 1) + .013, false, .059 + .016 * random(), -.36)
  }
  if (section === 'fill' || build) {
   for (const n of [12,13,14,14.5,15,15.5]) clap(at(n), .22 + (n - 12) * .125)
   noise(air, at(6), step * 10, .16, 620, 8200, step * 9.4)
  } else if (section === 'break') {
   noise(air, t, bar, .29, 6600, 290, .12)
  }
  if (full || build) {
   for (let n = 0; n < hatEnd; n += 4) {
    const split = (n === 4 || n === 12) && run
    const oct = n === 12 && i % 2 ? 12 : 0
    bass(at(n + 1), root, step * .92, .20)
    bass(at(n + 2), root + oct, step * (split ? .90 : 1.78), .29)
    if (split) bass(at(n + 3), root + 12 - oct, step * .75, .21)
   }
  } else {
   bass(at(1), root, step * 5.4, logo ? .17 : .24)
   if (!cold && !logo) bass(at(11), root, step * 3.6, .225)
  }
  // A sparse preview of the hook, then syncopated lead against the arpeggio.
  if (cold || logo) {
   const hint = i === 0 ? [[2,73],[5,69],[8,66]] : [[3,66],[6,69],[10,73]]
   for (const [n,note] of hint) pluck(at(n), note, .108, .57, n % 2 ? -.24 : .25)
  } else {
   const stride = run || build ? 2 : 4
   for (let n = 0; n < hatEnd; n += stride) {
    const note = notes[(i + n / stride) % notes.length]
    pluck(at(n + 1), note, run ? .045 : .077, .25, n % 4 ? -.54 : .48)
   }
  }
  if (phrase) for (const [n,note,d] of phrases[phrase]) {
   pluck(at(n), note, lift ? .157 : .139, d * step, 0, lift)
   if (lift) pluck(at(n), note + 12, .042, d * step * .86, -.15, true)
  }
 }
 function effect() {
  if (id === 'hit') {
   tone(env(out, 0, .94, .66, .004), 0, .94, 'sine', 106, 29)
   for (const n of [42,49,54]) {
    const f = hz(n)
    tone(filter(env(air, 0, .56, .13, .002), 'lowpass', 1800), 0, .56, 'sawtooth', f * 1.01, f)
   }
   for (const n of [0, .06, .094]) noise(air, n, .12, .5, 4550, 820, .002, n * 6 - .32)
   noise(air, 0, .83, .34, 6600, 980, .01)
  } else if (id === 'whoosh') {
   for (const side of [-1,1])
    noise(air, side === 1 ? .086 : 0, .61, .68, 310, 7900, .29 - side * .031, side * .78, 1.16)
   tone(env(out, 0, .58, .093, .31), 0, .58, 'sine', 120, 530)
  } else if (id === 'tick') {
   for (const n of [1050,1660]) tone(env(air, 0, .055, .22, .001), 0, .055, 'sine', n, n * .68)
   noise(out, 0, .024, .31, 4800, 2170, .0008)
  } else if (id === 'playable') {
   for (const [at,n] of [[0,73],[.076,78]]) {
    tone(env(air, at, .38, .31, .005), at, .38, 'sine', hz(n))
    tone(env(air, at, .18, .065, .005), at, .18, 'sine', hz(n + 12))
   }
  } else if (id === 'riser') {
   for (const side of [-1,1]) {
    noise(pan(out, side * .74), 0, bar, .44, 240, 7850, bar - .16, 0, 1.6)
    for (const n of [42,54]) {
     const f = hz(n + side * .075)
     tone(env(pan(out, side * .57), 0, bar, .053, bar - .21), 0, bar, 'triangle', f, f * 8)
    }
   }
  }
 }
 // Schedule a bar at a time. Keeping thousands of future nodes off the audio
 // graph speeds up offline rendering. The preceding bar's tails still ring out.
 const arrangement = id === 'music-60' ? main : id === 'music-15' ? teaser : null
 const returns = [out, air, lead], live = []
 function schedule(i) {
  // Each source has finished after two bars. Disconnect its group without
  // interrupting the delay and reverb returns shared by every bar.
  if (live.length === 2) for (const node of live.shift()) node.disconnect()
  const group = returns.map(bus => gain(bus, 1))
  live.push(group)
  ;[out, air, lead] = group
  score(arrangement[i], i)
 }
 if (arrangement) schedule(0)
 else effect()
 const pauses = arrangement ? arrangement.slice(1).map((_, i) => ctx.suspend((i + 1) * bar - step)) : []
 const rendering = ctx.startRendering()
 for (const [i, pause] of pauses.entries()) {
  await pause
  schedule(i + 1)
  await ctx.resume()
 }
 const rendered = await rendering
 const l = rendered.getChannelData(0), r = rendered.getChannelData(1)
 // A short fade at file boundaries prevents truncation clicks. Only linear gain,
 // no mastering or limiter. Deliver interleaved stereo PCM16 with 5 dB headroom.
 let peak = 0
 for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
 if (!Number.isFinite(peak) || peak === 0) throw new Error('Invalid render of ' + id)
 const pcm = new Int16Array(length * 2)
 for (let i = 0; i < length; i++) {
  const k = Math.min(1, i / 24, (length - 1 - i) / 480) * (32767 * 10 ** (-5 / 20)) / peak
  pcm[2*i] = Math.round(l[i] * k)
  pcm[2*i+1] = Math.round(r[i] * k)
 }
 const bytes = new Uint8Array(pcm.buffer)
 let binary = ''
 for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
 return btoa(binary)
}
