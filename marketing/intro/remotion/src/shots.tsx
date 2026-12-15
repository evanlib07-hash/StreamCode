import React from 'react'
import {AbsoluteFill, Img, staticFile} from 'remotion'
import {at, caption, crew, Props, vertical} from './timeline'
import {colors as c, pop, ramp, sweep, type} from './theme'
import {Backdrop, Brand, Pane, Shot, useShot, Words} from './frame'

function Rows({time, y, width}:{time:number;y:number;width:number}) {
  const h=width*.42
  return <Pane y={y} width={width} height={h} accent={c.green}>
    <Shot name="rows" time={time} cx={158} cy={73} span={312} w={width} h={h}/>
  </Pane>
}

export function Opening() {
  const {b,v}=useShot()
  const u=b*4/3
  // Match cut between two positions of the bend. The wide swing in
  // between would push the green assignment beyond the phone crop.
  const close=sweep(u,1,1.4)-sweep(u,2.6,3.35)
  const width=v?956:1650, height=v?444:704
  const span=1060+60*Math.min(u,1)-166*close
  const source=u<1?60+u*16:112+(u-1)*19
  return <>
    <Backdrop/>
    <Pane width={width} height={height} y={v?635:453}
      scale={ .968+.012*u} angle={-1.3+u*.43}>
      <Shot name="opening" time={source/60} cx={908-62*close} cy={v?397:414} span={span} w={width} h={height}/>
    </Pane>
    {v&&<Rows time={1.07+u*.7} y={1085} width={882}/>}
    <Words line={caption.opening}/>
  </>
}

export function Logo({last=false,showUrl,url}:Props&{last?:boolean}){
  const {v,w,f,b,h}=useShot()
  const width=v?919:1470, size=v?172:144
  const k=sweep(f,0,15), drift=1+b*.013
  return <>
    <Backdrop tone={c.lime}/>
    {!last&&<AbsoluteFill style={{opacity:.26}}><Shot name="harbor" time={.9+b*.52} cx={962} cy={397} span={v?370:1360} w={w} h={h}/></AbsoluteFill>}
    <AbsoluteFill style={{justifyContent:'center',alignItems:'center',transform:'scale('+drift+')'}}>
      <Img src={staticFile('stream-code.svg')} style={{width:size,height:size,marginBottom:54,transform:'rotate('+((1-k)*40)+'deg)'}}/>
      <Brand width={width} slam/>
      {last&&<div style={{fontFamily:type.face,textAlign:'center',fontSize:v?62:59,fontWeight:580,
        letterSpacing:'-.045em',color:c.white,marginTop:62,opacity:sweep(f,1,6)}}>
        Build games live.{v?<br/>:' '}Let chat watch the agents work.
      </div>}
      {last&&showUrl&&<div style={{color:c.lime,marginTop:58,fontFamily:type.mono,
        fontSize:Math.min(v?53:46,(w*.82)/(Math.max(url.length,1)*.63)),opacity:sweep(f,6,13)}}>{url}</div>}
    </AbsoluteFill>
    {f<13&&<AbsoluteFill style={{opacity:ramp(f,0,12,.26,0),background:'repeating-linear-gradient(0deg,#cbff75 0px 3px,transparent 3px 10px)'}}/>}
    {[0,1,2].map(i=><div key={i} style={{position:'absolute',height:5,width:w*.29,top:h*(.28+i*.25),
      background:[c.cyan,c.lime,c.violet][i],left:(i%2?1-sweep(f,2,22):sweep(f,0,16))*w*1.5-w*.37}}/>)}
  </>
}

export function Prompt({privateInfo=false,reply=false}:{privateInfo?:boolean;reply?:boolean}) {
  const {b:elapsed,f,v}=useShot()
  const b=privateInfo?elapsed*1.78:elapsed*1.53
  const submit=!privateInfo&&b>=1.9
  const time=reply?3.28+b*.46:privateInfo?Math.min(2.85,1.05+b*.438):submit?2.1+(b-1.9)*.5:Math.min(125/60,1.13+b*.51)
  const width=v?930:1360, height=width*(reply?.394:privateInfo?.394:submit?.25:.355)
  const t=pop(f-at(.52))
  const span=reply?480-t*42:submit?397:privateInfo?649-12*t:650
  const click=sweep(b,1.49,1.9)
  const paste=ramp(b,1,1.12)-sweep(b,1.35,2.17)
  const center=reply?[224,669]:submit?[460,650]:privateInfo?[328,892]:[328,915]
  return <>
    <Backdrop tone={privateInfo?c.lime:c.cyan}/>
    {v&&<Pane width={886} height={427} y={558} angle={-1.4+b*.33}>
      <Shot name="kart" time={(privateInfo?11.68:1)+b*.6} w={886} h={427} cx={987} cy={448} span={785-19*b}/>
    </Pane>}
    <Pane width={width} height={height} y={v?1050:480} scale={.955+.013*b+.025*t} accent={privateInfo?c.lime:c.cyan}>
      <Shot name={privateInfo?'private':'send'} time={time} cx={center[0]} cy={center[1]} span={span} w={width} h={height}/>
      {!privateInfo&&!submit&&<div style={{position:'absolute',left:'90%',top:'71.7%',width:'9.5%',aspectRatio:'1',
        transform:'translate(-50%,-50%) scale('+(1.68-.73*click)+')',border:'4px solid '+c.lime,
        borderRadius:'50%',opacity:click,boxShadow:'0 0 30px '+c.lime+'55'}}/>}
      {privateInfo&&!reply&&paste>0&&[[158,840,382],[134,880,235]].map(([x,y,w])=>
        <div key={x} style={{position:'absolute',left:width*(.5+(x-center[0])/span),
          top:height*.5+width*(y-center[1])/span,width:w*width/span,height:35*width/span,
          boxSizing:'border-box',border:'3px solid '+c.lime,borderRadius:9,opacity:paste*.87}}/>)}
    </Pane>
    <Words line={reply?"Emails stay covered.":privateInfo?caption.private:caption.prompt}/>
  </>
}

// All three labels stay on screen. Color tracks the assignment in focus.
function Tasks({time}:{time:number}) {
  const {v,w}=useShot()
  const focus=Math.min(2,Math.floor(time/2))
  return <div style={{position:'absolute',width:w,top:v?984:736,display:'flex',
    flexDirection:v?'column':'row',alignItems:'center',justifyContent:'center',gap:v?12:23}}>
    {['car','track','Codex'].map((name,i)=>{
      const color=[c.cyan,c.green,c.white][i]
      const active=focus===i
      return <div key={name} style={{display:'flex',width:v?846:'auto',alignItems:'center',gap:20,
        padding:'12px 24px',borderRadius:14,fontFamily:type.mono,fontSize:v?40:32,letterSpacing:'-.05em',
        color:active?c.ink:c.white,background:active?color:'#131620',border:'2px solid '+color+'88'}}>
        <span style={{fontWeight:700,color:active?c.ink:color}}>{name}</span>
        <span>{['Adding magenta spoiler','Adding turn chevrons','Testing'][i]}</span>
      </div>
    })}
  </div>
}

export function Action() {
  const {v,b}=useShot()
  const u=b*4/3
  const time=3.33+1.39*u
  const turn=sweep(u,2,2.6), exit=sweep(u,4.98,5.58)
  const punch=sweep(u,.4,1.12)-turn+sweep(u,6,6.7)
  const center=(index:number)=>{
    const [x,,width]=vertical[index].rect
    return x+width/2
  }
  const target=center(0)*(1-turn)+center(2)*(turn-exit)+center(4)*exit
  const cx=1003+turn*15-exit*20+(v?(target-980)*.16:0)
  const cy=469-turn*85+exit*119
  const span=(v?735:915)+turn*(v?40:200)-exit*(v?40:155)-punch*(v?135:253)
  const w=v?943:1570,h=v?687:632
  return <>
    <Backdrop/>
    <Pane width={w} height={h} y={v?591:367} scale={.97+.038*punch}
      angle={-.8+turn*1.46-exit*1.07} accent={time>=crew[5].t?c.lime:c.cyan}>
      <Shot name="kart" time={time} cx={cx} cy={cy} span={span} w={w} h={h}/>
    </Pane>
    <Tasks time={b}/><Words line={caption.action}/>
  </>
}
