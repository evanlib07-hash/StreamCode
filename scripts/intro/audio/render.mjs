// node scripts/intro/audio/render.mjs [--check] from the repository root
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { browser } from '../../browser.mjs'
import { synthesize } from './synth.mjs'

const bpm = 124, rate = 48000, bar = 4 * 60 / bpm
const output = 'marketing/intro/audio', qa = '.tmp/intro-motion'
const ffmpeg = process.env.FFMPEG || (process.platform === 'win32'
 ? createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe') : 'ffmpeg')
const seconds = {
 'music-60': 31 * bar, 'music-15': 8 * bar,
 hit: 1.28, whoosh: .9, tick: .15, playable: .76, riser: bar
}
const file = id => id.startsWith('music-') ? id + '.wav' : 'sfx/' + id + '.wav'
function cues(short) {
 const play = (short ? 4 : 26) * bar, end = (short ? 6 : 29) * bar
 const result = []
 const cue = (id, time, gain) => result.push({ file: file(id), time: +time.toFixed(6), gain })
 cue('hit', 2 * bar, -3)
 // The sweep takes 330 ms to crest. Place the crest directly on each cut.
 for (const n of short ? [4] : [5, 12, 15, 19, 23, 26])
  cue('whoosh', n * bar - .33, short || n === 5 || n === 26 ? -8 : -12)
 // The stats count once per quarter. The teaser enters the play shot 1.69 s later.
 if (!short) for (let n = 1; n <= 11; n++)
  cue('tick', 12 * bar + n * bar / 4, n === 11 ? -9 : -12)
 cue('playable', play + (short ? .31 : 2), -10)
 cue('riser', end - bar, -7)
 return result.sort((a, b) => a.time - b.time)
}
const list = { bpm, cues: cues(false), teaser: cues(true) }

function wav(pcm) {
 const h = Buffer.alloc(44)
 h.write('RIFF')
 h.writeUInt32LE(36 + pcm.length, 4)
 h.write('WAVEfmt ', 8)
 h.writeUInt32LE(16, 16)
 h.writeUInt16LE(1, 20)
 h.writeUInt16LE(2, 22)
 h.writeUInt32LE(rate, 24)
 h.writeUInt32LE(rate * 4, 28)
 h.writeUInt16LE(4, 32)
 h.writeUInt16LE(16, 34)
 h.write('data', 36)
 h.writeUInt32LE(pcm.length, 40)
 return Buffer.concat([h, pcm])
}

async function render() {
 mkdirSync(join(output, 'sfx'), { recursive: true })
 const chrome = await browser()
 try {
  const page = await chrome.newPage()
  for (const [id, duration] of Object.entries(seconds)) {
   console.time(id)
   const encoded = await page.evaluate(synthesize, { id, length: Math.round(rate * duration), rate, bpm })
   writeFileSync(join(output, file(id)), wav(Buffer.from(encoded, 'base64')))
   console.timeEnd(id)
  }
  writeFileSync(join(output, 'cues.json'), JSON.stringify(list, null, 2) + '\n')
 } finally {
  await chrome.close()
 }
}

function check() {
 mkdirSync(qa, { recursive: true })
 assert.deepEqual(JSON.parse(readFileSync(join(output, 'cues.json'))), list)
 for (const [id, duration] of Object.entries(seconds)) {
  const path = join(output, file(id))
  const wav = readFileSync(path)
  const samples = (wav.length - 44) / 4
  assert.equal(wav.readUInt16LE(20), 1)
  assert.equal(wav.readUInt16LE(22), 2)
  assert.equal(wav.readUInt32LE(24), rate)
  assert.equal(wav.readUInt16LE(34), 16)
  assert.equal(wav.readUInt32LE(40), wav.length - 44)
  assert.equal(samples, Math.round(duration * rate))
  assert.equal(wav.readInt32LE(44), 0)
  assert.equal(wav.readInt32LE(wav.length - 4), 0)
  let peak = 0
  for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)))
  const db = 20 * Math.log10(peak / 32768)
  assert.ok(Number.isFinite(db) && db < -3)
  console.log(path, samples, 'stereo frames,', db.toFixed(2), 'dBFS,', wav.length, 'bytes')
  const width = id.startsWith('music-') ? 1488 : 472
  const filter = '[0:a]asplit[a][b];[a]showwavespic=s=' + width +
   'x200:split_channels=1:colors=0x74e8ff|0xff79c5:scale=sqrt,format=rgb24[w];' +
   '[b]showspectrumpic=s=' + width + 'x384:legend=0:color=magma:stop=16000,format=rgb24[s];' +
   '[w][s]vstack'
  execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', path, '-filter_complex', filter,
   '-frames:v', '1', join(qa, id + '.png')])
 }
}
if (!process.argv.includes('--check')) await render()
check()
