import {readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
const url=(mime,data)=>'data:'+mime+';base64,'+Buffer.from(data).toString('base64')
function js(path){
 return read(path).replace(/((?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"])(\.\.?\/[^'"]+\.js)(['"])/g,(_,begin,relative,end)=>
  begin+url('text/javascript',js(resolve(dirname(path),relative)))+end)
}
function css(path){
 return read(path)
 .replace(/@import\s+(?:url\(\s*)?['"]([^'"]+\.css)['"]\s*\)?\s*;/g,(_,file)=>css(resolve(dirname(path),file)))
 .replace(/url\(\s*['"]?(?!data:)([^'")\s]+\.(woff2|ttf|svg))['"]?\s*\)/g,(_,file,kind)=>'url("'+url(kind==='svg'?'image/svg+xml':'font/'+kind,readFileSync(resolve(dirname(path),file)))+'")')
}
const legal=['studio/Geist.LICENSE','studio/Inter.LICENSE','studio/instrument.LICENSE','stream/fonts/jetbrains-mono.LICENSE','studio/Race.LICENSE'].map(f=>read('public/'+f).replace(/[ \t]+$/gm,'')).join('\n')
const page=read('public/studio/stream.html')
 .replace('href="/studio/stream-code.svg"',()=> 'href="'+url('image/svg+xml',read('public/studio/stream-code.svg'))+'"')
 .replace('</head>',()=>'<style>/*'+legal+'*/</style>\n</head>')
 .replace(/<link rel="stylesheet" href="\/studio\/([a-z0-9-]+\.css)">/g,(_,file)=>'<style>'+css('public/studio/'+file)+'</style>')
 .replace('<script type="module" src="/studio/preview.js"></script>',()=>'<script type="module">\n'+js('public/studio/preview.js')+'\n</script>')
if(/(?:src|href)="\//.test(page))throw Error('External resource in preview')
writeFileSync('Stream Code Replay.html',page)
console.log('Stream Code Replay.html',Buffer.byteLength(page),'bytes')
