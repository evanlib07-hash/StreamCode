import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {modelStore} from './speech-models.mjs'

const prefix='data:audio/wav;base64,'
export const maxWavBytes=44+60*16000*2
export function isClipAudio(b){
 // Canonical RIFF/WAVE, 16 kHz mono, signed 16-bit little-endian PCM.
 return Buffer.isBuffer(b)&&b.length>44&&b.length<=maxWavBytes&&b.length%2===0&&
  b.toString('latin1',0,4)==='RIFF'&&b.readUInt32LE(4)===b.length-8&&
  b.toString('latin1',8,16)==='WAVEfmt '&&b.readUInt32LE(16)===16&&
  b.readUInt16LE(20)===1&&b.readUInt16LE(22)===1&&
  b.readUInt32LE(24)===16000&&b.readUInt32LE(28)===32000&&
  b.readUInt16LE(32)===2&&b.readUInt16LE(34)===16&&
  b.toString('latin1',36,40)==='data'&&b.readUInt32LE(40)===b.length-44
}

// Only the fixed script is passed on the command line. The recognition
// engine receives a recording in memory and never opens an audio device.
const recognize=String.raw`
$ErrorActionPreference = 'Stop'
$stream = [System.IO.MemoryStream]::new()
$engine = $null
try {
  [Console]::OpenStandardInput().CopyTo($stream)
  $stream.Position = 0
  try {
    Add-Type -AssemblyName System.Speech
    $installed = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
    if (!$installed.Count) { exit 2 }
    $choice = $installed[0]
    foreach ($item in $installed) {
      if ($item.Culture.Name -eq [System.Globalization.CultureInfo]::CurrentUICulture.Name) {
        $choice = $item
        break
      }
    }
    $engine = [System.Speech.Recognition.SpeechRecognitionEngine]::new($choice)
    $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
  } catch { exit 2 }
  $engine.SetInputToWaveStream($stream)
  $phrases = [System.Collections.Generic.List[string]]::new()
  try {
    while ($null -ne ($result = $engine.Recognize([TimeSpan]::FromSeconds(61)))) {
      if ($result.Text) { $phrases.Add($result.Text) }
    }
  } catch [System.InvalidOperationException] {
    # If speech ends on the last sample, SAPI detaches its input after
    # returning that phrase. The next Recognize then throws instead of
    # returning null. Keep the transcript only on confirmed end of stream.
    if (!$phrases.Count -or $stream.Position -ne $stream.Length) { throw }
  }
  [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  [Console]::Write($phrases -join ' ')
} catch { exit 3 }
finally {
  if ($engine) { $engine.Dispose() }
  $stream.Dispose()
}
`

const silence='No speech detected. Check the microphone and try again.'
const unavailable='Windows speech recognition is unavailable. Install a speech language in Windows Settings and try again.'
const failed='Windows could not transcribe this recording. Try a shorter recording or type your prompt.'

function runRecognizer(wav){
 const exe=join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
 return new Promise((resolve,reject)=>{
  const child=execFile(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',recognize],
   {windowsHide:true,timeout:30000,maxBuffer:32768,encoding:'utf8'},(error,output)=>{
    if(error){
     if(error.killed)return reject(Error('Dictation timed out. Try a shorter recording.'))
     return reject(Error(error.code===2||error.code==='ENOENT'?unavailable:failed))
    }
    const text=output.trim()
    if(!text)return reject(Error(silence))
    resolve(text)
   })
  // An unavailable engine or a timeout can close the pipe early.
  child.stdin?.on('error',()=>child.kill())
  child.stdin?.end(wav)
 })
}

function decode(data){
 if(typeof data!=='string'||!data.startsWith(prefix))throw Error('Use an inline WAV recording for dictation.')
 if(data.length-prefix.length>4*Math.ceil(maxWavBytes/3))throw Error('Dictation supports up to 60 seconds of speech.')
 const encoded=data.slice(prefix.length)
 const wav=Buffer.from(encoded,'base64')
 if(!isClipAudio(wav)||wav.toString('base64')!==encoded)throw Error('Use up to 60 seconds of mono 16 kHz PCM16 WAV audio.')
 if(!wav.subarray(44).some(sample=>sample!==0))throw Error(silence)
 return wav
}

// Keep optional native code out of Studio startup. Also check it on an
// explicit download request so a blocked binary doesn't cost a 733 MB fetch.
async function loadEngine(){
 const engine=await import('transcribe-cpp')
 await engine.getAvailableBackendsAsync()
 return engine.TranscribeModel
}
let active=false
export function createSpeech(root,{engine=loadEngine,...options}={}){
 const store=modelStore(root,options),windows=process.platform==='win32'
 let runtime,asr,vad,timer,removing=false,closed=false
 async function prepare(){
  try{return runtime??=await engine()}
  catch(e){
   const why=/application control/i.test(e.message)?'Windows Application Control blocked the native speech library.':
    'Install transcribe-cpp 0.4.1 with optional native packages for this platform.'
   throw Error('Local dictation is unavailable. '+why+(windows?' You can use Windows speech instead.':''))
  }
 }
 function release(){
  clearTimeout(timer)
  asr?.dispose();vad?.dispose()
  asr=vad=null
 }
 async function recognize(wav){
  const model=await prepare()
  const pcm=new Float32Array((wav.length-44)/2)
  for(let i=0;i<pcm.length;i++)pcm[i]=wav.readInt16LE(44+i*2)/32768
  const [speechPath,vadPath]=store.paths
  try{
   vad??=await model.load(vadPath,{backend:'cpu'})
   const session=vad.createVadSession()
   try{
    if(!(await session.run(pcm)).segments.length)throw Error(silence)
   }finally{session.dispose()}
   asr??=await model.load(speechPath)
   const result=await asr.transcribe(pcm)
   const text=result.text.trim()
   if(!text)throw Error(silence)
   return text
  }catch(e){
   if(e.message===silence)throw e
   release()
   throw Error('The local engine could not transcribe this recording. Check the speech runtime and try again.')
  }
 }
 return {
  async action(action='status'){
   if(action!=='status'){
    if(active||removing||closed)throw Error('Wait for the current dictation operation to finish.')
    if(action==='download'){
     if(!store.busy){release();store.download(prepare)}
    }else if(action==='remove'){
     removing=true
     try{release();await store.remove()}finally{removing=false}
    }else throw Error('Unknown speech operation.')
   }
   return {...await store.status(),windows}
  },
  async transcribe(data,useWindows=false){
   if(active||removing||closed)throw Error('Dictation is already in progress. Wait for it to finish.')
   const wav=decode(data)
   active=true;clearTimeout(timer)
   try{
    const status=await store.status()
    if(status.state==='ready')return await recognize(wav)
    if(useWindows&&windows)return await runRecognizer(wav)
    throw Error('Download the local speech model before dictating.')
   }finally{
    active=false
    if(closed)release()
    else if(asr||vad)timer=setTimeout(release,180000).unref()
   }
  },
  close(){
   closed=true
   if(!active)release()
   return store.close()
  }
 }
}
