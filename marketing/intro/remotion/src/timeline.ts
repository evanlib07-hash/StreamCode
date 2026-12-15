import edit from '../public/edit.json'
export const fps = 60
export const {bpm, bars, frames} = edit
// prepare aligns the first downbeat to drop minus four beats, then trims audio
// and picture to the same integral number of frames. Never sum rounded bars.
export const at = (beat:number) => Math.round(beat * 60 * fps / bpm)
export const beats = (frame:number) => frame * bpm / (60 * fps)
// Eight bars. The cut points are absolute so fractional frames never accumulate.
export const cuts = [0, 2, 3, 5, 8, 14, 16, 18, 20, 24, 28, 32]
export const caption = {
  opening:'Watch them work.',
  prompt:'One prompt.',
  crew:'Six agents. One game.',
  action:'Every agent, live.',
  private:'Keys stay off stream.',
  meters:'Live stats for chat.',
}
export const defaults = {showUrl:true, url:'{{URL}}'}
export type Props = typeof defaults
export const crew = edit.crew
export const vertical = edit.vertical
export const takes:Record<string,number> = edit.durations
