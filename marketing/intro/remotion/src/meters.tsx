import React from 'react'
import {caption} from './timeline'
import capture from '../../clips/harbor.json'
import {colors as c, sweep, type} from './theme'
import {Backdrop, Brand, Pane, Shot, useShot, Words} from './frame'

// The six cards come from the same instant of the offline Arcade replay.
// Reflow them from three columns to two on a phone. The tight portrait crop
// keeps the avatar and file description and leaves the token column outside.
const palette=[c.cyan,c.lime,c.violet,'#ffb858','#ff71ad','#6dffdb']
function Cards({time,top,wide=false}:{time:number;top:number;wide?:boolean}) {
  const {b,v,w}=useShot()
  const cols=wide?(v?1:2):(v?2:3)
  const width=wide?(v?797:1640):(v?970:1710)
  const gap=wide?21:14
  const card=(width-(cols-1)*gap)/cols
  const span=v&&!wide?458:620
  const h=card*96/span
  return <div style={{position:'absolute',top,left:(w-width)/2,width,display:'grid',
    gap,gridTemplateColumns:'repeat('+cols+',1fr)'}}>
    {palette.map((color,i)=>{
      const focus=wide?Math.floor(b*3)%6===i:Math.floor(b*2)%3===i%3
      return <div key={i} style={{width:card,height:h,borderRadius:10,overflow:'hidden',
        boxShadow:focus?'0 0 0 3px '+color+',0 0 36px '+color+'53':'0 9px 28px #0007'}}>
        <Shot name="harbor" time={time} cx={21+(i%3)*629+span/2} cy={910+Math.floor(i/3)*105}
          span={span} w={card} h={h}/>
      </div>
    })}
  </div>
}

export function Harbor({mode,poster=false}:{poster?:boolean;mode:'start'|'team'|'boost'|'stats'}) {
  const {b,v,w,f}=useShot()
  const team=mode==='team', stats=mode==='stats', boost=mode==='boost'
  const time=poster?2.35:mode==='start'?b*.39:team?.78+b*.18:boost?1.14+b*.215:2+Math.min(1.9,b*.5)
  const drive=boost?1+b*.69:time
  const push=sweep(b,0,.46)*.58+sweep(b,1,1.36)*.42
  const width=v?970:1710,height=v?664:542
  const span=(v?1070:1920)-(v?170:136)*push-(boost?Math.sin(Math.PI*b/2)*60:0)
  const wide=team||stats
  const label=team?'All six, working.':stats?caption.meters:boost?'Watch the build.':caption.crew
  return <>
    <Backdrop tone={boost?'#fc629d':c.cyan}/>
    {!wide&&<Pane width={width} height={height} y={v?548:poster?480:315} scale={.98+.02*push} accent={boost?'#ef70c5':c.cyan}>
      <Shot name="harbor" time={drive} cx={v?971+Math.sin(b*2)*25:1920-span/2} cy={v?426:782-height*span/(width*2)} span={span} w={width} h={height}/>
    </Pane>}
    {team&&<div style={{position:'absolute',top:v?191:137,left:0,width:w,textAlign:'center',
      fontFamily:type.mono,fontSize:v?46:50,letterSpacing:'-.05em',color:c.lime}}>
      <span style={{opacity:.72}}> $ top </span> / 6 active
    </div>}
    <Cards time={time} wide={wide} top={team?(v?335:293):stats?(v?122:66):(v?935:poster?807:625)}/>
    {stats&&<Numbers index={Math.min(3,Math.floor(b))}/>}
    {poster?<div style={{position:'absolute',left:402,top:41}}><Brand width={1116}/></div>:<Words line={label}/>}
    {boost&&f<6&&<div style={{position:'absolute',inset:0,background:c.cyan,opacity:.22*(1-f/6)}}/>}
  </>
}

// Readings at frames 120, 150, 180 and 210 in harbor.mp4. Swap complete
// values on the beats instead of animating digits through intermediate states.
const readings=[120,150,180,210].map(frame=>{
  const sample=capture.beats.harbor.metrics.filter(m=>m.frame<=frame).at(-1)!
  return [String(sample.agents),sample.tokens.toLocaleString('en-US'),'≈$'+sample.estimatedUsd.toFixed(2)]
})
function Numbers({index}:{index:number}) {
  const {v,w}=useShot()
  const width=v?964:1640
  return <div style={{position:'absolute',top:v?1010:584,width,left:(w-width)/2,display:'flex',
    flexDirection:v?'column':'row',justifyContent:'space-between',gap:v?8:26}}>
    {['Subagents','Tokens used','Cost'].map((label,i)=>{
      const color=[c.violet,c.cyan,c.lime][i]
      return <div key={label} style={{display:'flex',flexDirection:v?'row':'column',
        flex:1,justifyContent:'space-between',alignItems:v?'center':'flex-start',
        background:'#14161df5',borderRadius:15,padding:v?'0 30px':'20px 36px',border:'2px solid '+color+'55'}}>
        <span style={{fontFamily:type.face,fontWeight:540,letterSpacing:'-.04em',fontSize:v?49:42,color:'#dee1eb'}}>{label}</span>
        <span style={{fontFamily:type.mono,fontSize:v?69:87,color,letterSpacing:'-.05em'}}>{readings[index][i]}</span>
      </div>
    })}
  </div>
}
