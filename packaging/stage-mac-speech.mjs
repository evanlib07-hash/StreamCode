import {createHash} from 'node:crypto'
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const root=fileURLToPath(new URL('../',import.meta.url))
const destination=resolve(process.argv[2])
const lock=JSON.parse(readFileSync(join(root,'package-lock.json'),'utf8'))
const packages=[
 ['transcribe-cpp',['package.json','LICENSE','dist']],
 ['koffi',['package.json','LICENSE.txt','index.js','index.cjs',
  'src/koffi/index.js','src/koffi/index.cjs','src/koffi/src/static.js','src/koffi/src/static.cjs']],
 ['@transcribe-cpp/darwin-arm64-metal'],
 ['@transcribe-cpp/darwin-x64-cpu'],
 ['@koromix/koffi-darwin-arm64'],
 ['@koromix/koffi-darwin-x64']
]
const temporary=mkdtempSync(join(tmpdir(),'streamcode-speech-package-'))
try{
 for(const [name,entries] of packages){
  const pinned=lock.packages['node_modules/'+name]
  if(!pinned?.version)throw Error('Missing locked speech dependency '+name+'. Run npm ci.')
  let source=join(root,'node_modules',name)
  if(!existsSync(join(source,'package.json'))){
   // npm omits prebuilds for the other CPU. Fetch its locked archive so the
   // universal app has both architectures without modifying this checkout.
   if(!name.startsWith('@'))throw Error('Missing '+name+'. Run npm ci with optional dependencies.')
   if(!pinned.integrity?.startsWith('sha512-')||!pinned.resolved?.startsWith('https://registry.npmjs.org/'))
    throw Error('Missing pinned npm archive for '+name)
   const response=await fetch(pinned.resolved,{signal:AbortSignal.timeout(120000)})
   if(!response.ok)throw Error('Could not download '+name+' (HTTP '+response.status+')')
   const archive=Buffer.from(await response.arrayBuffer())
   const integrity='sha512-'+createHash('sha512').update(archive).digest('base64')
   if(integrity!==pinned.integrity)throw Error('Package integrity mismatch for '+name)
   const tarball=join(temporary,'package.tgz')
   writeFileSync(tarball,archive)
   source=join(temporary,name)
   mkdirSync(source,{recursive:true})
   execFileSync('/usr/bin/tar',['-xzf',tarball,'--strip-components=1','-C',source])
  }
  const metadata=JSON.parse(readFileSync(join(source,'package.json'),'utf8'))
  if(metadata.name!==name||metadata.version!==pinned.version)
   throw Error('Installed '+name+' differs from package-lock.json. Run npm ci.')
  const target=join(destination,name)
  if(entries){
   for(const entry of entries){
    mkdirSync(dirname(join(target,entry)),{recursive:true})
    cpSync(join(source,entry),join(target,entry),{recursive:true})
   }
  }else{
   mkdirSync(dirname(target),{recursive:true})
   cpSync(source,target,{recursive:true})
  }
 }
}finally{rmSync(temporary,{recursive:true,force:true})}
console.log('Packaged local speech runtime for Apple silicon and Intel.')
