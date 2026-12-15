import React from 'react'
import {AbsoluteFill, Img, staticFile} from 'remotion'
import {at, caption, crew, protect, Props, vertical} from './timeline'
import {colors as c, pop, ramp, sweep, type} from './theme'
import {Backdrop, Brand, Pane, Shot, useShot, Words} from './frame'

function Rows({time, y, width}:{time:number;y:number;width:number}) {
  const h=width*.42
  return <Pane y={y} width={width} height={h} accent={c.green}>
    <Shot name="rows" time={time} cx={158} cy={73} span={312} w={width} h={h}/>
  </Pane>
}

export function Opening({poster=false}:{poster?:boolean}) {
  const {f,b,v,w}=useShot()
  const u=poster?3.2:b
  const pull=sweep(u,.65,1)-sweep(u,1.78,2.35)
  const punch=pop(f-at(2))
  const width=v?944:1650, height=v?580:704
  const span=poster?1160:1165+pull*480-95*punch-12*u
  return <>
    <Backdrop/>
    {poster&&<div style={{position:'absolute',top:87,left:(w-1320)/2}}><Brand width={1320}/></div>}
    <Pane width={width} height={height} y={poster?662:v?701:453}
      scale={poster?1:.968+.012*u} angle={poster?-1:-1.3+u*.43}>
      <Shot name="opening" time={1+u*.478} cx={873+pull*209} cy={385} span={span} w={width} h={height}/>
    </Pane>
    {v&&<Rows time={1.05+u*.63} y={1178} width={820}/>}
    {!poster&&<Words line={caption.opening}/>}
  </>
}

export function Logo({last=false,showUrl,url}:Props&{last?:boolean}){
  const {v,w,f,b,h}=useShot()
  const width=v?928:1470, size=v?172:144
  const k=sweep(f,0,15), drift=1+b*.013
  return <>
    <Backdrop tone={c.lime}/>
    <AbsoluteFill style={{justifyContent:'center',alignItems:'center',transform:'scale('+drift+')'}}>
      <Img src={staticFile('stream-code.svg')} style={{width:size,height:size,marginBottom:54,transform:'rotate('+((1-k)*40)+'deg)'}}/>
      <Brand width={width} slam/>
      {last&&<div style={{fontFamily:type.face,textAlign:'center',fontSize:v?62:59,fontWeight:580,
        letterSpacing:'-.045em',color:c.white,marginTop:62,opacity:sweep(f,4,15),transform:'translateY('+(1-k)*50+'px)'}}>
        Build games live.{v?<br/>:' '}Let chat watch the agents work.
      </div>}
      {last&&showUrl&&<div style={{color:c.lime,marginTop:58,fontFamily:type.mono,
        fontSize:Math.min(v?53:46,(w*.82)/(Math.max(url.length,1)*.63)),opacity:sweep(f,18,30)}}>{url}</div>}
    </AbsoluteFill>
    {f<13&&<AbsoluteFill style={{opacity:ramp(f,0,12,.26,0),background:'repeating-linear-gradient(0deg,#cbff75 0px 3px,transparent 3px 10px)'}}/>}
    {[0,1,2].map(i=><div key={i} style={{position:'absolute',height:5,width:w*.29,top:h*(.28+i*.25),
      background:[c.cyan,c.lime,c.violet][i],left:(i%2?1-sweep(f,2,22):sweep(f,0,16))*w*1.5-w*.37}}/>)}
  </>
}

export function Prompt({privateInfo=false,reply=false}:{privateInfo?:boolean;reply?:boolean}) {
  const {b,f,v}=useShot()
  const submit=!privateInfo&&b>=2
  const time=reply?3.28+b*.46:privateInfo?1.05+b*.438:1+b*.55
  const width=v?930:1360, height=width*(reply?.49:privateInfo?.394:submit?.293:.355)
  const t=pop(f-at(1))
  const span=reply?480-t*42:submit?397:privateInfo?649-12*t:650
  const center=reply?[224,655]:submit?[460,650]:privateInfo?[328,892]:[328,915]
  return <>
    <Backdrop tone={privateInfo?c.lime:c.cyan}/>
    {v&&<Pane width={886} height={427} y={558} angle={-1.4+b*.33}>
      <Shot name="kart" time={(privateInfo?11.68:1)+b*.6} w={886} h={427} cx={987} cy={448} span={785-19*b}/>
    </Pane>}
    <Pane width={width} height={height} y={v?1050:480} scale={.955+.013*b+.025*t} accent={privateInfo?c.lime:c.cyan}>
      <Shot name={privateInfo?'private':'send'} time={time} cx={center[0]} cy={center[1]} span={span} w={width} h={height}/>
    </Pane>
    <Words line={privateInfo?caption.private:caption.prompt}/>
  </>
}

export function Spawn() {
  const {v,b,f}=useShot()
  const w=v?904:1364, h=v?490:314, t=1.02+.9*b
  return <>
    <Backdrop tone={c.green}/>
    <Pane width={w} height={h} y={v?568:270} angle={-.65}>
      <Shot name="kart" time={t} cx={985} cy={471} span={(v?930:1220)-175*pop(f-at(1))} w={w} h={h}/>
    </Pane>
    <Rows time={t} y={v?1074:634} width={v?902:935}/>
    <Words line={caption.crew}/>
  </>
}

export function Action() {
  const {v,b}=useShot()
  const u=b*8/(protect-12)
  const time=3.33+1.39*u
  const turn=sweep(u,2,2.6), exit=sweep(u,4.98,5.58)
  const punch=sweep(u,.4,1.12)-turn+sweep(u,6,6.7)
  const focus=vertical[exit>.5?4:turn>.5?2:0].rect
  const target=focus[0]+focus[2]/2
  const cx=1003+turn*15-exit*20+(v?(target-980)*.16:0)
  const cy=449-turn*65+exit*85
  const span=(v?735:915)+turn*(v?40:200)-exit*(v?40:155)-punch*(v?135:253)
  const w=v?943:1570,h=v?839:710
  return <>
    <Backdrop/>
    <Pane width={w} height={h} y={v?832:446} scale={.97+.038*punch}
      angle={-.8+turn*1.46-exit*1.07} accent={u>=crew[5].t-4?c.lime:c.cyan}>
      <Shot name="kart" time={time} cx={cx} cy={cy} span={span} w={w} h={h}/>
    </Pane>
    <Words line={caption.action}/>
  </>
}
