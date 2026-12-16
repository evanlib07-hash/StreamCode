// UTF-16 offsets match DOM text nodes and field values. Only the display uses
// these ranges. Never apply them to saved chats or the prompt being sent.
const placeholder=/^(?:process\.env\b|import\.meta\.env\b|os\.environ\b|env\.|\$\{|\$[A-Z_]\w*$|<[^>]*>?$|\{\{|%[A-Z_]\w*%$|(?:\*{3,}|x{4,}|\.{3}|your[_-][\w-]+|example|placeholder|redacted|changeme|null|undefined|none|true|false|string|number)$)/i

function card(value){
 const digits=value.replace(/\D/g,'')
 if(/^(\d)\1+$/.test(digits))return false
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

// A space between digit groups is ambiguous when the card is followed
// immediately by the CVV, or an IBAN by another word. Keep a validated
// prefix covered as the next characters arrive.
function billing(text,found){
 for(const m of text.matchAll(/\b\d(?:[ -]?\d){12,18}\b/g)){
  let value=m[0]
  if(!card(value)){
   const tail=/[ -](\d{1,4})$/.exec(value)
   if(!tail)continue
   value=value.slice(0,tail.index)
   if(value.replace(/\D/g,'').length<13||!card(value))continue
   if(tail[1].length>=3)found.push({start:m.index+tail.index+1,end:m.index+m[0].length,kind:'security code'})
  }
  found.push({start:m.index,end:m.index+value.length,kind:'card number'})
 }
 for(const m of text.matchAll(/\b[a-z]{2}\d{2}(?: ?[a-z\d]{4}){2,7}(?: ?[a-z\d]{1,4})?\b/gi)){
  let value=m[0]
  while(value.length>=15){
   if(iban(value)){
    found.push({start:m.index,end:m.index+value.length,kind:'bank account'})
    break
   }
   const space=value.lastIndexOf(' ')
   if(space<0)break
   value=value.slice(0,space)
  }
 }
}

// UUIDs, CSS hex colors and commit hashes are routine in diffs. An explicit
// secret assignment still hides these. Avoid swallowing a whole file path.
function random(value){
 if(/^[\da-f]+$/i.test(value)||/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value))return false
 if(value.includes('/')&&/^[\w-]+(?:\/[\w-]+)+$/.test(value))return false
 return /[a-z]/.test(value)&&/[A-Z]/.test(value)&&/\d/.test(value)
}

function ipv4(value,text,start){
 if(/^(?:127\.|0\.0\.0\.0$)/.test(value))return false
 // Prefer explicit network context over the common dotted version example.
 // Keep ambiguous public addresses like 8.8.8.8 covered by default.
 const before=text.slice(Math.max(0,start-32),start)
 if(/\b(?:version|release|build|ver|v)[\s:=.-]*v?$/i.test(before))return false
 if(before.endsWith('@'))return /:\/\/[^\s/]+@$/.test(before)||/^[:/]/.test(text.slice(start+value.length))
 if(value==='1.2.3.4'&&!/(?:\/\/|\b(?:ip|host|address|server)[\s:=]+)$/i.test(before)&&!/^[:/]/.test(text.slice(start+value.length)))return false
 return true
}

// Validate compressed, mapped and fully expanded IPv6 locally. The URL
// parser normalizes all spellings of the unspecified and loopback hosts.
function ipv6(value){
 if(!value.includes('::')&&value.split(':').length<7)return false
 try{
  const host=new URL('http://['+value+']/').hostname
  return host!=='[::]'&&host!=='[::1]'&&!/^\[::ffff:7f[\da-f]{2}:/.test(host)
 }catch{return false}
}

// Require a prefix or a label before treating short, structured values as
// secrets. An open quote may end at the current stream boundary.
const assignment=/(?:\b|_)(api[_ -]?key|secret(?:[_ -]?key)?|client[_ -]?secret|access[_ -]?(?:key|token)|auth[_ -]?token|refresh[_ -]?token|token|password|passwd|pwd|passphrase|private[_ -]?key|authorization|bearer)\b["']?\s*(?:=>|[:=]|\bis\b)\s*(?:bearer\s+)?(["'\x60]?)/gi
const bareValue=/[^\s"'\x60,;)}\]&]+/y
function assignments(text,found){
 for(const m of text.matchAll(assignment)){
  const [,name,quote]=m,start=m.index+m[0].length
  let end=start
  if(quote){
   while(end<text.length&&text[end]!==quote&&!/[\r\n]/.test(text[end])){
    if(text[end]==='\\'&&end+1<text.length)end++
    end++
   }
  }else{
   bareValue.lastIndex=start
   if(!bareValue.test(text))continue
   end=bareValue.lastIndex
  }
  if(start===end||placeholder.test(text.slice(start,end)))continue
  const kind=/^api/i.test(name)?'API key':/^(?:password|passwd|pwd|passphrase)$/i.test(name)?'password':'secret'
  found.push({start,end,kind})
 }
}

// One provider rule for both complete and growing keys. Start covering a
// recognized prefix immediately in streaming mode, e.g. sk- → sk-proj-.
const provider=/\b(sk-|(?:sk|rk|pk)_(?:live|test)_|whsec_|gh[pousr]_|github_pat_|glpat-|xox[abprse]-|xapp-|AKIA|ASIA|AIza|hf_|npm_(?!(?:config|package|lifecycle)_)|pypi-|dop_v1_|SG\.|shpat_|r8_)[\w.-]*/g
// Locate a whole address, including in mailto: and URL paths. Encoded @
// and + are common in query strings. Numeric package versions lack a TLD.
// Guard the left edge to keep a long @-free token linear to scan.
const email=/(?<![\w.+%-])(?:[\w.+-]|%2b)+(?:@|%40)[a-z\d_-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi
const emailTail=/(?<![\w.+%-])(?:[\w.+-]|%2b)+(?:@|%40)(?!\d)[\w.-]*$/gi

// [kind, pattern, capture group, optional validator]
const rules=[
 ['private key',/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g],
 ['token',/\beyJ[\w-]{4,}\.eyJ[\w-]{3,}\.[\w-]+/g],
 ['password',/\b[a-z][\w+.-]{0,25}:\/\/[^\s:/@]+:([^\s@/]+)(?=@)/gdi,1],
 ['security code',/\b(?:cvv2?|cvc2?|csc|security code)\b["']?(?:\s*(?:[:=]|\bis\b))?\s*["']?(\d{3,4})\b/gdi,1],
 ['token',/\bbearer\s+([\w.~+/-]+=*)/gdi,1,v=>!placeholder.test(v)],
 ['bank account',/\b(?:(?:bank[_ -]?)?account|acct|routing|aba|sort code)(?:[_ -]?(?:number|num|no\.?|#))?["']?(?:\s*(?:[:=]|\bis\b))?\s*["']?(\d(?:[ -]?\d){4,19})\b/gdi,1],
 ['SSN',/\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b/g],
 ['phone number',/(?:\+\d{1,3}[ .-]?)?(?:\(\d{3}\)[ .-]?|\b\d{3}[ .-])\d{3}[ .-]\d{4}\b|\+\d{1,3}[ .-]\d{2,4}[ .-]\d{3,4}[ .-]\d{3,4}\b|\+\d{10,15}\b/g],
 ['IP address',/\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g,0,ipv4],
 ['IP address',/(?<![\w:])(?:[\da-f]{0,4}:){2,8}(?:[\da-f]{1,4}|(?:\d{1,3}\.){3}\d{1,3})?(?![\w:]|\.\d)/gi,0,ipv6],
 ['username',/[\\/](?:users|home)[\\/]{1,2}([^\s/\\"'\x60<>|?#]+(?: [^\s/\\"'\x60<>|?#]+){1,5}(?=[\\/"'\x60]|$)|[^\s/\\"'\x60<>|?#]+)/gdi,1,v=>!/^(?:shared|public|default|username|\$USER|%USERNAME%)$/i.test(v)],
 ['key',/[A-Za-z\d_+/-]{32,}={0,2}/g,0,random],
]

export function findPrivate(value,{partial=false}={}){
 const text=String(value??'')
 if(text.length<2)return []
 const found=[]
 for(const m of text.matchAll(provider)){
  let end=m.index+m[0].length
  while(end>m.index+m[1].length&&text[end-1]==='.')end--
  if(partial||end>=m.index+m[1].length+6)found.push({start:m.index,end,kind:'API key'})
 }
 for(const pattern of partial?[email,emailTail]:[email]){
  for(const m of text.matchAll(pattern)){
   // In user:password@host, the URL rule already covered the password.
   if(/:\/\/[^:/@\s]+:$/.test(text.slice(Math.max(0,m.index-256),m.index)))continue
   // Keep punctuation after a completed address. The unfinished address
   // "demo@example." is covered through the final dot while a TLD arrives.
   if(pattern===emailTail&&/\.[a-z]{2,}\.+$/i.test(m[0]))continue
   found.push({start:m.index,end:m.index+m[0].length,kind:'email'})
  }
 }
 billing(text,found)
 for(const [kind,pattern,group,check] of rules){
  for(const m of text.matchAll(pattern)){
   const part=m[group||0]
   const start=group?m.indices[group][0]:m.index
   if(part&&(!check||check(part,text,start)))found.push({start,end:start+part.length,kind})
  }
 }
 assignments(text,found)
 found.sort((a,b)=>a.start-b.start)
 const ranges=[]
 for(const r of found){
  const last=ranges.at(-1)
  if(last&&r.start<last.end){last.end=Math.max(last.end,r.end);continue}
  ranges.push(r)
 }
 return ranges
}

export function hasPrivate(value,options){return findPrivate(value,options).length>0}

// Replace each private value with a short label, for titles and other plain text.
export function hidePrivate(value,label=kind=>'['+kind+' hidden]',options){
 const text=String(value??'')
 const ranges=findPrivate(text,options)
 if(!ranges.length)return text
 let out='',at=0
 for(const r of ranges){out+=text.slice(at,r.start)+label(r.kind);at=r.end}
 return out+text.slice(at)
}
