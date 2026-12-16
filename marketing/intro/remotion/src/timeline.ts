import edit from '../public/edit.json'
export const fps = 60
export const {bpm, bars, frames} = edit
export const at = (beat:number) => Math.round(beat * 60 * fps / bpm)
export const beats = (frame:number) => frame * bpm / (60 * fps)
// Nine bars. Round the absolute beat positions once to prevent timing drift.
export const cuts = [0, 4, 6, 9, 15, 18, 20.5, 23, 28, 32, 36]
export const rates:Record<string,number> = edit.rates
export const caption = {
  opening:'Watch agents work.',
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
