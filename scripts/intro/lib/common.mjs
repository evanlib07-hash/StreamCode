import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../../', import.meta.url))
export const input = 'marketing/intro'
export const tmp = '.tmp/intro'
export const standins = '.tmp/intro-standins'
export const fps = 60
export const bar = 4 * 60 / 124
export const beats = { 'cold-open': 2, pitch: 3, crew: 7, stats: 3, control: 4, 'full-talk': 4, styles: 3, play: 3, end: 2 }

const local = fileURLToPath(new URL('../../../node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', import.meta.url))
const exe = process.env.FFMPEG || (process.platform === 'win32' && existsSync(local) ? local : 'ffmpeg')

export function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(exe, ['-hide_banner', '-nostdin', '-nostats', '-y', ...args], {
      cwd: root, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe']
    })
    let log = ''
    proc.stderr.setEncoding('utf8').on('data', chunk => { log = (log + chunk).slice(-16000) })
    proc.on('error', reject)
    proc.on('close', code => code === 0 ? resolve(log) : reject(new Error(log)))
  })
}

// Cut at rounded absolute frame boundaries. Rounding each shot independently loses frames.
export function timeline(clips, teaser = false) {
  const plan = teaser ? { 'cold-open': 2, crew: 2, play: 2, end: 2 } : beats
  const shots = Object.entries(plan).map(([id, bars]) => ({ id, bars, clip: clips[id] }))
    .filter(({ clip }) => !clip?.cut)
  const footage = shots.filter(shot => shot.id !== 'end')
  if (!footage.length) throw new Error('No usable footage for this cut')
  // Share missing bars across surviving clips, favoring the smallest slowdown.
  let remaining = (teaser ? 8 : 31) - shots.reduce((sum, s) => sum + s.bars, 0)
  while (remaining-- > 0) {
    const ratio = shot => (shot.bars + 1) / beats[shot.id]
    const target = footage.reduce((a, b) => ratio(a) <= ratio(b) ? a : b)
    target.bars++
  }
  let cursor = 0
  return shots.map(({ id, bars, clip }) => {
    const time = cursor * bar
    const frame = Math.round(time * fps)
    cursor += bars
    const frames = Math.round(cursor * bar * fps) - frame
    const shot = { id, time, frame, frames }
    if (id === 'end') return shot
    if (!clip?.file) throw new Error(`Missing clip ${id}. Flag intentional cuts with "cut": true.`)
    const start = (teaser && clip.teaserIn != null) ? clip.teaserIn : clip.in
    const speed = Math.min(1, beats[id] / bars)
    if (!(start >= 0 && start + frames * speed / fps <= clip.duration + 1 / fps)) {
      throw new Error(`Insufficient source frames for ${id}`)
    }
    return { ...shot, clip, start, speed }
  })
}
