import {loadFont} from '@remotion/fonts'
import {Easing, interpolate, spring, staticFile} from 'remotion'
import {fps} from './timeline'
export const colors = {
  lime:'#beff48', cyan:'#52e6f6', violet:'#c2a2ff', green:'#45ff97',
  ink:'#08090e', panel:'#14151c', hair:'#ffffff30', white:'#f6f8ff',
}
export const type = {mono:'JetBrains', face:'Geist', title:94, vertical:74}
void loadFont({family:type.face, url:staticFile('geist.woff2'), weight:'100 900'})
void loadFont({family:type.mono, url:staticFile('jetbrains-mono-400.woff2')})
export const ease = Easing.bezier(.18,.87,.26,1)
const smooth = {extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const
export const ramp = (f:number, a:number, b:number, x=0, y=1) =>
  interpolate(f,[a,b],[x,y],smooth)
export const sweep = (f:number,a:number,b:number) => ease(ramp(f,a,b))
const snap = {mass:.8, damping:16, stiffness:225}
export function pop(frame:number, duration=22) {
  return spring({fps, frame:Math.max(0,frame), config:snap, durationInFrames:duration})
}
