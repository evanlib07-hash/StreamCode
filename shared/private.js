// Find private values in text shown on screen. Display only: the saved chat
// and the text sent to Codex keep the original value.
// Returns sorted, non-overlapping {start,end,kind} ranges.

const placeholder=/^(?:process\.env\b|import\.meta\b|os\.environ\b|env\.|\$\{|\$[A-Z_]|<|\{\{|%[A-Z_]|\*{3,}|x{4,}|\.{3}|your[_-]|my[_-]|example|placeholder|redacted|changeme|null$|undefined$|none$|true$|false$|string$|number$)/i
const loopback=/^(?:127\.|0\.0\.0\.0$|255\.255\.255\.)/

function luhn(digits){
 let sum=0,flip=false
 for(let i=digits.length-1;i>=0;i--){
  let d=digits.charCodeAt(i)-48
  if(flip&&(d*=2)>9)d-=9
  sum+=d;flip=!flip
 }
 return sum%10===0
}
function iban(value){
 const s=value.replace(/ /g,'').toUpperCase()
 if(s.length<15||s.length>34)return false
 let rest=0
 for(const ch of s.slice(4)+s.slice(0,4)){
  const n=ch>='A'?String(ch.charCodeAt(0)-55):ch
  for(const d of n)rest=(rest*10+Number(d))%97
 }
 return rest===1
}
// Long random-looking strings: letters and digits mixed, not plain hex (commit
// hashes) and not words joined by separators.
function random(value){
 if(value.length<32||/^[0-9a-f]+$/i.test(value)||/^[a-z]+(?:[-_.][a-z]+)+$/i.test(value))return false
 return /[a-z]/.test(value)&&/[A-Z]/.test(value)&&/\d/.test(value)
}

// [kind, pattern, group to hide (default whole match), check]
const rules=[
 ['private key',/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g],
 ['API key',/\b(?:sk-(?:ant-|proj-|svcacct-)?|(?:sk|rk|pk)_(?:live|test)_|whsec_|gh[pousr]_|github_pat_|glpat-|xox[abprse]-|xapp-|AKIA|ASIA|AIza|hf_|npm_|pypi-|dop_v1_|SG\.|shpat_|r8_)[\w.-]{8,}/g],
 ['token',/\beyJ[\w-]{6,}\.eyJ[\w-]{6,}\.[\w-]{6,}/g],
 ['password',/(\b[a-z][\w-]*:\/\/[^\s:/@]+:)([^\s@/]+)(?=@)/gi,2],
 ['secret',/((?:\b|_)(?:api[_ -]?key|apikey|secret(?:[_ -]?key)?|client[_ -]?secret|access[_ -]?(?:key|token)|auth[_ -]?token|refresh[_ -]?token|token|password|passwd|pwd|passphrase|private[_ -]?key|authorization|bearer)\b["']?\s*(?:[:=]|=>|\bis\b)\s*["'`]?(?:bearer\s+)?)([^\s"'`,;)}\]]{3,})/gi,2,v=>!placeholder.test(v)],
 ['security code',/\b(?:cvv2?|cvc2?|csc|security code)\b\W{0,3}(\d{3,4})\b/gi,1],
 ['token',/(\bBearer\s+)([\w.~+/-]{12,}=*)/g,2],
 ['email',/(?<![\w.+:/-])[\w.+-]+@[a-z\d][\w-]*(?:\.[\w-]+)*\.[a-z]{2,}\b/gi],
 ['card number',/\b\d(?:[ -]?\d){12,18}\b/g,0,v=>{const d=v.replace(/\D/g,'');return d.length>=13&&d.length<=19&&!/^(\d)\1+$/.test(d)&&luhn(d)}],
 ['bank account',/\b[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,4})?\b/g,0,iban],
 ['SSN',/\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g],
 ['phone number',/(?:\+\d{1,3}[ .-]?)?\(\d{3}\)[ .-]?\d{3}[ .-]?\d{4}\b|\+\d{1,3}[ .-]\d{2,4}[ .-]\d{3,4}[ .-]\d{3,4}\b/g],
 ['IP address',/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g,0,v=>!loopback.test(v)],
 ['IP address',/\b(?:[\da-f]{1,4}:){7}[\da-f]{1,4}\b|\b(?:[\da-f]{1,4}:){1,6}:(?:[\da-f]{1,4}:){0,5}[\da-f]{1,4}\b/gi,0,v=>v.includes(':')&&!/^::1?$/.test(v)&&/\d/.test(v)&&v.length>=6],
 ['username',/(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\|[A-Za-z]:\/Users\/)([^\s/\\"'`<>|]+)/g,1,v=>!/^(?:shared|public|default|runner|me|user|username|you|\$USER|%USERNAME%)$/i.test(v)],
 ['key',/[A-Za-z\d_+/-]{32,}={0,2}/g,0,random],
]

for(const rule of rules)rule[1]=new RegExp(rule[1].source,rule[1].flags+'d')

export function findPrivate(value,{partial=false}={}){
 const text=String(value??'')
 if(text.length<3)return []
 const found=[]
 for(const [kind,pattern,group=0,check] of rules){
  for(const m of text.matchAll(pattern)){
   const part=m[group]
   if(!part||check&&!check(part))continue
   const [start,end]=m.indices[group]
   found.push({start,end,kind})
  }
 }
 // While text is still arriving, hide an email that has no domain ending yet.
 if(partial){
  const tail=/[\w.+-]+@[\w.-]*$/.exec(text)
  if(tail&&!/^\d/.test(tail[0].split('@')[1]))found.push({start:tail.index,end:text.length,kind:'email'})
 }
 found.sort((a,b)=>a.start-b.start||b.end-a.end)
 const ranges=[]
 for(const r of found){
  const last=ranges.at(-1)
  if(last&&r.start<last.end){if(r.end>last.end)last.end=r.end;continue}
  ranges.push({...r})
 }
 return ranges
}

export function hasPrivate(value){return findPrivate(value).length>0}

// Replace each private value with a short label, for titles and other plain text.
export function hidePrivate(value,label=kind=>'['+kind+' hidden]'){
 const text=String(value??'')
 const ranges=findPrivate(text)
 if(!ranges.length)return text
 let out='',at=0
 for(const r of ranges){out+=text.slice(at,r.start)+label(r.kind);at=r.end}
 return out+text.slice(at)
}
