import React from 'react'
import {AbsoluteFill, Composition, registerRoot, staticFile, Still} from 'remotion'
import {Audio} from '@remotion/media'
import {getAudioData} from '@remotion/media-utils'
import {linearTiming, TransitionSeries} from '@remotion/transitions'
import {wipe} from '@remotion/transitions/wipe'
import {at, cuts, defaults, frames, fps, Props} from './timeline'
import {Blur} from './frame'
import {Action, Logo, Opening, Prompt} from './shots'
import {Harbor} from './meters'

function Edit(props:Props) {
  const scenes=[
    <Harbor mode="start"/>, <Logo {...props}/>, <Prompt/>,
    <Blur times={[.75,1.95]}><Opening/></Blur>,
    <Blur times={[.3,1.5,3.75,4.5]}><Action/></Blur>,
    <Harbor mode="team"/>, <Prompt privateInfo/>, <Prompt privateInfo reply/>,
    <Harbor mode="boost"/>, <Harbor mode="stats"/>, <Logo {...props} last/>,
  ]
  return <AbsoluteFill style={{backgroundColor:'#08090e'}}>
    <Audio src={staticFile('mix.wav')}/>
    <TransitionSeries>
      {scenes.flatMap((scene,i)=>{
        const len = [0,0,0,0,4,0,4,0,0,0,0]
        const d = at(cuts[i+1])-at(cuts[i])+(len[i+1]??0)
        const sequence = <TransitionSeries.Sequence key={'shot'+i} durationInFrames={d}>{scene}</TransitionSeries.Sequence>
        if(!len[i])return [sequence]
        const timing=linearTiming({durationInFrames:len[i]})
        return [<TransitionSeries.Transition key={'cut'+i} timing={timing}
          presentation={wipe({direction:'from-right'})}/>,sequence]
      })}
    </TransitionSeries>
  </AbsoluteFill>
}
async function checkMix(){
  const mix=await getAudioData(staticFile('mix.wav'))
  if(Math.abs(mix.durationInSeconds-frames/fps)>1/fps)throw Error('Run npm run prepare-media to resync the beat grid')
  return {durationInFrames:frames}
}
const Poster = (_props:Props)=><Harbor mode="start" poster/>
const Root = ()=><>
  <Composition id="Main" component={Edit} calculateMetadata={checkMix} width={1920} height={1080} durationInFrames={frames} fps={fps} defaultProps={defaults}/>
  <Composition id="Vertical" component={Edit} calculateMetadata={checkMix} width={1080} height={1920} durationInFrames={frames} fps={fps} defaultProps={defaults}/>
  <Still id="Poster" component={Poster} width={1920} height={1080} defaultProps={defaults}/>
</>
registerRoot(Root)
