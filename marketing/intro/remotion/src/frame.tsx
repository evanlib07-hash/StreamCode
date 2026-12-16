import React from 'react'
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion'
import {CameraMotionBlur} from '@remotion/motion-blur'
import {at, beats, rates, takes} from './timeline'
import {colors as c, pop, ramp, sweep, type} from './theme'

export const useShot = () => {
  const f=useCurrentFrame(), {width:w,height:h}=useVideoConfig()
  return {w,h,f,b:beats(f),v:h>w}
}
export function Backdrop({tone=c.violet}:{tone?:string}) {
  const {f,w,h,b}=useShot()
  const phase=b%1
  return <AbsoluteFill style={{background:c.ink,overflow:'hidden',fontFamily:type.face,color:c.white}}>
    <AbsoluteFill style={{
      background:'radial-gradient(ellipse at '+(22+10*Math.sin(f/50))+'% 28%, '+tone+'28,transparent 54%),radial-gradient(ellipse at 81% 77%,#4431a73b,transparent 58%)',
    }}/>
    <AbsoluteFill style={{
      backgroundImage:'radial-gradient(#c8caf438 1.2px,transparent 1.5px)',
      backgroundSize:'42px 42px',backgroundPosition: (-f*.35)+'px '+(f*.3)+'px',
      maskImage:'linear-gradient(160deg,black,transparent 60%,#0008)',
    }}/>
    <svg width={w} height={h} style={{position:'absolute'}}>
      {Array.from({length:15},(_,i)=>{
        const x=(i*431-f*1.9+w*3)%(w+h*.52)
        const y=((f*6+i*163)%(h+760))-680
        return <g key={i} transform={'translate('+x+' 0) skewX(-26)'}>
          <path d={'M0 0V'+h} stroke={tone} opacity=".09" />
          <path d={'M0 '+y+'v'+(100+i*27)} stroke={i%2?c.lime:tone} strokeWidth={i%3?2:7} opacity={.11+.13*(1-phase)}/>
        </g>
      })}
    </svg>
  </AbsoluteFill>
}

export function Pane({width,height,y,children,scale=1,angle=0,accent=c.violet}:{
  width:number;height:number;y:number;children:React.ReactNode;scale?:number;angle?:number;accent?:string
}) {
  const {f,w}=useShot()
  return <div style={{position:'absolute',top:y-height/2,left:(w-width)/2,width,height,
    borderRadius:32,background:c.panel,overflow:'hidden',
    transform:'translateY('+Math.sin(f/28)*6+'px) scale('+scale+') rotate('+angle+'deg)',
    boxShadow:'0 0 0 2px '+c.hair+',0 0 0 9px #161621,0 0 0 11px '+accent+'55,0 '+(40+12*Math.sin(f/24))+'px 96px #000a,0 0 90px '+accent+'15'}}>
    {children}
  </div>
}

type Crop = {name:string;time:number;cx:number;cy:number;span:number;w:number;h:number}
export function Shot({name,time,cx,cy,span,w,h}:Crop) {
  const [sw,sh] = ({send:[658,1080],private:[658,1080],harbor:[1920,1080]} as Record<string,number[]>)[name]??[1920,736]
  const z=Math.max(w/span,w/sw,h/sh)
  const fit=(center:number,length:number,size:number)=>Math.min(0,Math.max(length-size*z,length/2-center*z))
  const frame=Math.max(0,Math.min(takes[name]-1,Math.round(time*rates[name])))
  return <div style={{width:w,height:h,position:'relative',overflow:'hidden'}}>
    <Img src={staticFile('hd/'+name+'/'+String(frame).padStart(4,'0')+'.jpg')}
      style={{position:'absolute',width:sw*z,height:sh*z,left:fit(cx,w,sw),top:fit(cy,h,sh)}}/>
  </div>
}

// Set the full line on the cut. Only the accent bar changes width.
export function Words({line,accent=c.lime}:{line:string;accent?:string}) {
  const {v,w,f}=useShot()
  const split=line.lastIndexOf(' ')+1
  return <div style={{position:'absolute',top:v?1364:869,left:0,width:w,textAlign:'center',fontWeight:800,
    fontFamily:type.face,fontSize:v?type.vertical:type.title,lineHeight:1.12,letterSpacing:'-.054em',color:c.white}}>
    {line.slice(0,split)}<span style={{color:accent}}>{line.slice(split)}</span>
    <div style={{background:accent,margin:'24px auto 0',height:5,width:130*sweep(f,0,6)}}/>
  </div>
}

export function Brand({width,slam=false}:{width:number;slam?:boolean}) {
  const {f}=useShot()
  const j=slam?1-pop(f,19):0
  return <div style={{width,position:'relative',transform:'scale('+(1+j*.13)+') rotate('+j*-2+'deg)'}}>
    <Img src={staticFile('mark.svg')} style={{display:'block',width}}/>
    {slam&&f<12&&[0,1,2].map(i=><Img key={i} src={staticFile('mark.svg')}
      style={{position:'absolute',width,left:Math.cos(i*3+f*2)*j*135,top:0,
        filter:'hue-rotate('+(120+i*110)+'deg)',clipPath:'inset('+i*32+'% 0 '+(75-32*i)+'% 0)'}}/>)}
  </div>
}
export function Blur({children,times}:{children:React.ReactNode;times:number[]}) {
  const {f}=useShot()
  return times.some(b=>f>=at(b)&&f<at(b)+13)
    ? <CameraMotionBlur shutterAngle={104} samples={3}>{children}</CameraMotionBlur>
    : <>{children}</>
}
export const pulse = (b:number) => ramp(b%1,0,.7,1,0)
