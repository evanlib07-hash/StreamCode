import React from 'react'
import {interpolate} from 'remotion'
import {caption, stats} from './timeline'
import {colors as c, sweep, type} from './theme'
import {Backdrop, Pane, pulse, Shot, useShot, Words} from './frame'

function Roll({value,before,amount}:{value:string;before:string;amount:number}) {
  return <div style={{display:'flex',overflow:'hidden',height:'1.22em',lineHeight:'1.22em'}}>
    {Array.from(value).map((char,i)=><div key={i} style={{transform:'translateY(-'+(char!==before[i]?amount*100:0)+'%)'}}>
      <div>{before[i]}</div><div>{char}</div>
    </div>)}
  </div>
}
export function Meters(){
  const {v,b}=useShot()
  const i=Math.min(7,Math.floor(b))
  const next=stats[i], prev=stats[Math.max(0,i-1)]
  // Play the pilot's uninterrupted six-coin run. The close-up meters below
  // sample the same pilot over a wider interval, one reading per beat.
  const time=2.7+b*.355
  const playerX=428+375*(time-2.69)
  const playerY=interpolate(time,[2.7,2.92,3.23,3.4,3.7,4,4.42,4.77,5.07,5.75],
    [474,413,439,417,285,315,310,165,211,213])
  const span=v?701:1240
  const cx=Math.max(300+span/2,Math.min(1620-span/2,playerX+53))
  const cy=Math.max(v?219:193,playerY)
  const labels=['Subagents','Tokens used','Cost']
  const w=v?930:1560,h=v?395:312
  return <>
    <Backdrop tone={c.cyan}/>
    <Pane width={w} height={h} y={v?525:275} angle={-.8+.2*b}>
      <Shot name="stats" time={time} cx={cx} cy={cy} span={span} w={w} h={h}/>
    </Pane>
    <Pane width={w} height={v?485:236} y={v?1025:620} accent={c.cyan}>
      <div style={{display:'flex',flexDirection:v?'column':'row',height:'100%',
        opacity:sweep(b,.36,.65),justifyContent:'space-evenly',alignItems:'center'}}>
        {labels.map((label,j)=>{
          const color=[c.violet,c.cyan,c.lime][j]
          const value=(row:number[])=>j===2?'≈$'+row[3].toFixed(2):row[j+1].toLocaleString('en-US')
          return <div key={label} style={{display:'flex',width:v?'91%':'auto',flexDirection:v?'row':'column',
            alignItems:v?'center':'flex-start',justifyContent:'space-between',gap:10}}>
            <span style={{fontFamily:type.face,fontWeight:560,letterSpacing:'-.035em',fontSize:v?50:42,color:'#d5d7e2'}}>{label}</span>
            <div style={{fontFamily:type.mono,color,fontSize:v?79:86,letterSpacing:'-.06em',transform:'scale('+(1+.03*pulse(b))+')'}}>
              <Roll value={value(next)} before={value(prev)} amount={sweep(b%1,0,.35)}/>
            </div>
          </div>
        })}
      </div>
      {b<.72&&<div style={{position:'absolute',inset:0,background:c.panel,display:'flex',alignItems:'center',opacity:1-sweep(b,.32,.51)}}>
        <Shot name="strip" time={next[0]} cx={240} cy={20} span={480} w={w} h={w/12}/>
      </div>}
    </Pane>
    <Words line={caption.meters}/>
  </>
}
