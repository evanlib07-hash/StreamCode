import React from 'react'
import {AbsoluteFill, Composition, registerRoot, staticFile, Still} from 'remotion'
import {Audio} from '@remotion/media'
import {getAudioData} from '@remotion/media-utils'
import {linearTiming, TransitionSeries} from '@remotion/transitions'
import {slide} from '@remotion/transitions/slide'
import {wipe} from '@remotion/transitions/wipe'
import {at, cuts, defaults, frames, fps, Props, speed} from './timeline'
import {Blur} from './frame'
import {Action, Logo, Opening, Prompt, Spawn} from './shots'
import {Meters} from './meters'

function Edit(props:Props) {
  const scenes=[
    <Blur times={[1,2.6]}><Opening/></Blur>, <Logo {...props}/>,
    <Blur times={[2/speed.send]}><Prompt/></Blur>, <Spawn/>,
    <Blur times={[.4,2,5,6].map(b=>b/speed.race)}><Action/></Blur>, <Prompt privateInfo/>,
    <Blur times={[1]}><Prompt privateInfo reply/></Blur>, <Meters/>, <Logo {...props} last/>,
  ]
  return <AbsoluteFill style={{backgroundColor:'#08090e'}}>
    <Audio src={staticFile('mix.wav')}/>
    <TransitionSeries>
      {scenes.flatMap((scene,i)=>{
        const len = [0,0,7,7,6,8,5,7,0]
        const d = at(cuts[i+1])-at(cuts[i])+(len[i+1]??0)
        const sequence = <TransitionSeries.Sequence key={'shot'+i} durationInFrames={d}>{scene}</TransitionSeries.Sequence>
        if(!len[i])return [sequence]
        const timing=linearTiming({durationInFrames:len[i]})
        const transition=i===5
          ? <TransitionSeries.Transition key={'cut'+i} timing={timing} presentation={wipe({direction:'from-top-right'})}/>
          : <TransitionSeries.Transition key={'cut'+i} timing={timing} presentation={slide({direction:i%2?'from-bottom':'from-right'})}/>
        return [transition,sequence]
      })}
    </TransitionSeries>
  </AbsoluteFill>
}
async function checkMix(){
  const mix=await getAudioData(staticFile('mix.wav'))
  if(Math.abs(mix.durationInSeconds-frames/fps)>1/fps)throw Error('Run npm run prepare-media to resync the beat grid')
  return {durationInFrames:frames}
}
const Poster = (_props:Props)=><Opening poster/>
const Root = ()=><>
  <Composition id="Main" component={Edit} calculateMetadata={checkMix} width={1920} height={1080} durationInFrames={frames} fps={fps} defaultProps={defaults}/>
  <Composition id="Vertical" component={Edit} calculateMetadata={checkMix} width={1080} height={1920} durationInFrames={frames} fps={fps} defaultProps={defaults}/>
  <Still id="Poster" component={Poster} width={1920} height={1080} defaultProps={defaults}/>
</>
registerRoot(Root)
