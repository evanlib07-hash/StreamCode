import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {transcribe,isClipAudio,maxWavBytes} from '../adapters/dictation.mjs'

function wav(samples){
 const b=Buffer.alloc(44+samples.length)
 b.write('RIFF',0)
 b.writeUInt32LE(b.length-8,4)
 b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20)
 b.writeUInt16LE(1,22)
 b.writeUInt32LE(16000,24)
 b.writeUInt32LE(32000,28)
 b.writeUInt16LE(2,32)
 b.writeUInt16LE(16,34)
 b.write('data',36)
 b.writeUInt32LE(samples.length,40)
 samples.copy(b,44)
 return b
}
const url=b=>'data:audio/wav;base64,'+b.toString('base64')

test('dictation accepts only a canonical inline PCM16 mono WAV',async()=>{
 const audio=wav(Buffer.alloc(16))
 assert(isClipAudio(audio))
 for(const value of [null,{},Buffer.alloc(1),'https://example.invalid','data:audio/webm;base64,AAA=']){
  await assert.rejects(transcribe(value),/inline WAV/)
 }
 for(const index of [0,4,8,12,16,20,22,24,28,32,34,36,40]){
  const wrong=Buffer.from(audio)
  wrong[index]^=1
  await assert.rejects(transcribe(url(wrong)),/PCM16/)
 }
 for(const data of [url(audio)+'\n',url(audio)+'=',url(wav(Buffer.alloc(1))),url(wav(Buffer.alloc(0))),url(Buffer.alloc(2))]){
  await assert.rejects(transcribe(data),/PCM16/)
 }
})

test('dictation stops at 60 seconds and reports digital silence',async()=>{
 const minute=wav(Buffer.alloc(60*32000))
 assert.equal(minute.length,maxWavBytes)
 assert(isClipAudio(minute))
 await assert.rejects(transcribe(url(minute)),/No speech/)
 await assert.rejects(transcribe(url(wav(Buffer.alloc(60*32000+2)))),/60 seconds/)
})

// Run the real local recognizer when Windows has English speech installed.
// Generate PCM into a memory stream, without opening a speaker or microphone.
const synthesize=String.raw`
$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Speech
  $installed = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
  if (!$installed.Count) { exit 2 }
  $language = $installed[0].Culture.Name
  foreach ($item in $installed) {
    if ($item.Culture.Name -eq [System.Globalization.CultureInfo]::CurrentUICulture.Name) {
      $language = $item.Culture.Name
      break
    }
  }
  if ($language -ne 'en-US') { exit 2 }
  $voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
  $english = $voice.GetInstalledVoices([System.Globalization.CultureInfo]::new('en-US'))
  if (!$english.Count) { exit 2 }
  $voice.SelectVoice($english[0].VoiceInfo.Name)
} catch { exit 2 }
$pcm = [System.IO.MemoryStream]::new()
try {
  $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,16,1)
  $voice.SetOutputToAudioStream($pcm,$format)
  $voice.Speak('Hello world. Please open the window.')
  $voice.SetOutputToNull()
  $pcm.WriteTo([Console]::OpenStandardOutput())
} finally {
  $voice.Dispose()
  $pcm.Dispose()
}
`
test('Windows transcribes multiple spoken phrases and bounds concurrent requests',{skip:process.platform!=='win32'},async t=>{
 const exe=join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
 const sample=spawnSync(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',synthesize],{windowsHide:true,timeout:15000})
 if(sample.status===2||sample.error?.code==='ENOENT')return t.skip('Windows English speech engine unavailable')
 assert.equal(sample.status,0,String(sample.stderr))
 assert(sample.stdout.length>32000)
 const pause=Buffer.alloc(32000)
 let end=sample.stdout.length
 while(end>0&&Math.abs(sample.stdout.readInt16LE(end-2))<16)end-=2
 const speech=sample.stdout.subarray(0,end)
 const recording=url(wav(Buffer.concat([speech,pause,speech])))
 const first=transcribe(recording)
 await assert.rejects(transcribe(recording),/already in progress/)
 const result=await first
 t.diagnostic('Synthetic speech transcript: '+result)
 assert.match(result,/\b(hello|world|open|window)\b.*\b\1\b/i)
 // Nonzero floor passes the all-zero check and exercises native no-speech.
 pause[0]=1
 await assert.rejects(transcribe(url(wav(pause))),/No speech/)
})
