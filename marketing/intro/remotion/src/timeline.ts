import edit from '../public/edit.json'
export const fps = 60
export const {bpm, bars, frames} = edit
// prepare aligns the first downbeat to drop minus four beats, then trims audio
// and picture to the same integral number of frames. Never sum rounded bars.
export const at = (beat:number) => Math.round(beat * 60 * fps / bpm)
export const beats = (frame:number) => frame * bpm / (60 * fps)
export const end = bars * 4 - 4
export const meters = end - 8
export const protect = meters - 8
// Change only the length of the agents section when the bar count changes.
// A slower track gets shorter intros, leaving room for the actual build.
const work = protect - 4
const prompt = 4 + Math.max(1,Math.round(work / 8))
const spawn = 4 + Math.max(2,Math.round(work * 5 / 16))
const race = 4 + work / 2
export const cuts = [0, 4, prompt, spawn, race, protect, protect+4, meters, end, end+4]
export const speed = {send:3/(spawn-prompt), spawn:3/(race-spawn), race:8/(protect-race)}
export const caption = {
  opening:'Build games live.',
  prompt:'Send one prompt.',
  crew:'Watch the agents build.',
  action:'Every agent, live.',
  private:'Your keys stay off stream.',
  meters:'Numbers chat loves.',
}
export const defaults = {showUrl:true, url:'{{URL}}'}
export type Props = typeof defaults
export const stats = [
  [1.18, 0, 1547350, 12.63], [1.74, 0, 1577637, 12.87],
  [2.24, 1, 1608139, 13.12], [3.20, 2, 1638799, 13.37],
  [3.68, 2, 1670212, 13.62], [4.68, 2, 1701736, 13.88],
  [5.60, 3, 1732535, 14.13], [6.60, 3, 1764101, 14.38],
]
export const crew = edit.crew
export const vertical = edit.vertical
export const takes:Record<string,number> = edit.durations
