// Describe and sign the installers in install/ so the app can update itself.
// Usage: node packaging/sign-release.mjs [version]
import {createHash,sign} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {installers,signedRelease} from '../adapters/updates.mjs'

const root=fileURLToPath(new URL('..',import.meta.url))
const key=readFileSync(process.env.STREAMCODE_UPDATE_KEY||join(homedir(),'.config','stream-code','update-signing-key.pem'))
const version=process.argv[2]||JSON.parse(readFileSync(join(root,'package.json'),'utf8')).version
const files={},versions={}
for(const {key:name,path} of Object.values(installers)){
 const data=readFileSync(join(root,decodeURIComponent(path)))
 versions[name]=version
 files[name]={version,sha256:createHash('sha256').update(data).digest('hex'),size:data.length}
}
const signed=JSON.stringify(files)
const releases={...versions,signed,signature:sign(null,Buffer.from(signed),key).toString('base64')}
for(const name of Object.keys(files))signedRelease(releases,name)
writeFileSync(join(root,'landing','releases.json'),JSON.stringify(releases,null,2)+'\n')
console.log('Signed Stream Code '+version+' for '+Object.keys(files).join(' and ')+'.')
