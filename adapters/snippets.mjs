import {redact} from '../shared/safe.js'

// The latest short excerpt per worker is separate from the public event log.
const hiddenFile=/(?:^|[\\/])(?:\.env(?:\..*)?|\.npmrc|\.netrc|\.pypirc|\.git-credentials|id_(?:rsa|dsa|ecdsa|ed25519).*|(?:secrets?|credentials?|auth|tokens?)(?:\..*)?|.*\.(?:pem|pfx|key|p12|kdbx))$/i
function excerpt(path,raw,kind='update'){
 if(typeof path!=='string'||!path||typeof raw!=='string'||hiddenFile.test(path)||/PRIVATE KEY-----|\x00/.test(raw))return
 const name=redact(path.split(/[\\/]/).at(-1)).slice(0,72)
 const rows=[]
 for(const line of raw.slice(0,65000).split(/\r?\n/)){
  if(rows.length>=9)break
  const sign=kind==='add'?'+':kind==='delete'?'-':line[0]
  if(kind==='update'&&(!['+','-'].includes(sign)||/^(?:--- |\+\+\+ )/.test(line)))continue
  const text=(kind==='update'?line.slice(1):line).trimEnd().replace(/\t/g,'  ').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'')
  if(!text.trim())continue
  rows.push(sign+redact(text).slice(0,140))
 }
 if(!rows.length)return
 const minus=rows.filter(x=>x[0]==='-'),plus=rows.filter(x=>x[0]==='+')
 // Keep both sides of a replacement visible even in a short terminal.
 const keep=Math.min(minus.length,Math.max(2,5-plus.length))
 return {name,lines:[...minus.slice(0,keep),...plus.slice(0,5-keep)]}
}

export function trackSnippet(session,agent,method,p){
 if(!agent||!/^([a-zA-Z0-9_-]{1,80})$/.test(agent)||['__proto__','constructor','prototype'].includes(agent))return false
 const id=p.itemId??p.item?.id
 const patches=session.snippets??={}
 const prev=patches[agent]
 let snippet,proposed=false
 if(method==='turn/diff/updated'){
  // A turn-wide diff can include a subagent's work. Never attribute it to the lead.
  if((prev&&!prev.aggregate)||typeof p.diff!=='string')return false
  if((agent==='lead'&&Object.keys(patches).some(key=>key!==agent))||!p.diff){
   if(prev?.aggregate){delete patches[agent];return true}
   return false
  }
  const block=p.diff.slice(0,100000).split(/^diff --git /m).at(-1)
  const path=block.match(/^\+\+\+ (?!\/dev\/null)(?:b\/)?([^\r\n]+)/m)?.[1]||block.match(/^--- (?:a\/)?([^\r\n]+)/m)?.[1]
  snippet=excerpt(path,block)
 }else{
  const updating=method==='item/fileChange/patchUpdated'
  if(!updating&&(!['item/started','item/completed'].includes(method)||p.item?.type!=='fileChange'))return false
  proposed=method!=='item/completed'
  if(!proposed&&p.item.status!=='completed'){
   if(prev?.item===id&&prev.proposed){delete patches[agent];return true}
   return false
  }
  const changes=updating?p.changes:p.item.changes
  for(const change of (changes||[]).slice(-10).reverse()){
   snippet=excerpt(change.path,change.diff,change.kind?.type||'update')
   if(snippet)break
  }
  if(!snippet&&prev?.item===id&&prev.proposed&&!changes?.length&&!proposed){
   prev.proposed=false;return true
  }
 }
 if(!snippet){
  if(prev){delete patches[agent];return true}
  return false
 }
 if(!prev&&Object.keys(patches).length>=64)delete patches[Object.keys(patches)[0]]
 if(agent!=='lead'&&patches.lead?.aggregate)delete patches.lead
 patches[agent]={...snippet,proposed,item:id,...(method==='turn/diff/updated'?{aggregate:true}:{})}
 return true
}

// Explicitly exclude provider item IDs from the optional OBS payload.
export const displaySnippets=snippets=>Object.fromEntries(Object.entries(snippets||{}).map(([id,{name,lines,proposed}])=>[id,{name,lines,proposed}]))
