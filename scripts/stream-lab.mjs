import {readFileSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
const read=path=>readFileSync(path,'utf8')
const url=(mime,data)=>'data:'+mime+';base64,'+Buffer.from(data).toString('base64')
function js(path){
 return read(path).replace(/(from\s*['"])(\.\.?\/[^'"]+\.js)(['"])/g,(_,begin,relative,end)=>
  begin+url('text/javascript',js(resolve(dirname(path),relative)))+end)
}
function css(path){
 return read(path)
 .replace(/@import url\(['"]([^'"]+)['"]\);/g,(_,file)=>css(resolve(dirname(path),file)))
 .replace(/url\(['"](?!data:)([^'"]+\.(woff2|svg))['"]\)/g,(_,file,kind)=>'url("'+url(kind==='svg'?'image/svg+xml':'font/woff2',readFileSync(resolve(dirname(path),file)))+'")')
}
const legal=['studio/Inter.LICENSE','stream/fonts/jetbrains-mono.LICENSE'].map(f=>read('public/'+f)).join('\n')
const page=read('public/studio/stream.html')
 .replace('href="/studio/larp.svg"',()=> 'href="'+url('image/svg+xml',read('public/studio/larp.svg'))+'"')
 .replace('<link rel="stylesheet" href="/studio/cast.css">',()=>'<style>/*'+legal+'*/\n'+css('public/studio/cast.css')+'</style>')
 .replace('<script type="module" src="/studio/preview.js"></script>',()=>'<script type="module">\n'+js('public/studio/preview.js')+'\n</script>')
if(/(?:src|href)="\//.test(page))throw Error('External resource in preview')
writeFileSync('Stack.html',page)
console.log('Stack.html',Buffer.byteLength(page),'bytes')
