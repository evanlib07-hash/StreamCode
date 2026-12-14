const rate=16000
const tooLarge=100*1024*1024

// decodeAudioData resamples to the context rate. An offline context neither
// opens an audio output nor asks the user for microphone access.
export async function clipAudio(blob,{signal,duration=60}={}){
 signal?.throwIfAborted()
 if(!blob?.size)throw Error('This recording is empty. Record a new clip.')
 if(blob.size>tooLarge)throw Error('Choose a smaller clip. Audio extraction supports files up to 100 MB.')
 if(!(duration>0))throw Error('Select a clip with a positive duration.')
 const Decoder=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext
 if(!Decoder)throw Error('This browser cannot extract audio. Try a recent version of Chrome or Edge.')

 let track
 try{
  const bytes=await blob.arrayBuffer()
  signal?.throwIfAborted()
  track=await new Decoder(1,1,rate).decodeAudioData(bytes)
 }catch{
  signal?.throwIfAborted()
  throw Error('No readable audio track found. Try a clip with sound or record your microphone.')
 }
 signal?.throwIfAborted()
 const frames=Math.min(track.length,Math.floor(Math.min(60,duration)*rate))
 if(!frames||!track.numberOfChannels)throw Error('No audio found in this clip. Choose a recording with sound.')
 const channels=Array.from({length:track.numberOfChannels},(_,i)=>track.getChannelData(i))
 const wav=new Uint8Array(44+frames*2)
 const view=new DataView(wav.buffer)
 function tag(offset,text){for(let i=0;i<text.length;i++)wav[offset+i]=text.charCodeAt(i)}
 tag(0,'RIFF')
 view.setUint32(4,wav.length-8,true)
 tag(8,'WAVEfmt ')
 view.setUint32(16,16,true)
 view.setUint16(20,1,true) // PCM
 view.setUint16(22,1,true) // mono
 view.setUint32(24,rate,true)
 view.setUint32(28,rate*2,true)
 view.setUint16(32,2,true)
 view.setUint16(34,16,true)
 tag(36,'data')
 view.setUint32(40,frames*2,true)
 for(let i=0;i<frames;i++){
  let sample=0
  for(const channel of channels)sample+=channel[i]
  sample=Math.max(-1,Math.min(1,sample/channels.length))
  view.setInt16(44+i*2,Math.round(sample*(sample<0?32768:32767)),true)
 }
 // Each non-final block is a multiple of three bytes, so only the final
 // block can produce base64 padding. Keep the argument count bounded.
 const blocks=[]
 for(let i=0;i<wav.length;i+=24576)blocks.push(btoa(String.fromCharCode(...wav.subarray(i,i+24576))))
 return 'data:audio/wav;base64,'+blocks.join('')
}
