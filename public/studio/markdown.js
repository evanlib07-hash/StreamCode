// Render model output as DOM nodes. No HTML parsing, image fetches, plugins or shell links.
const blocks=new WeakMap()
function node(tag,text,cls){
 const el=document.createElement(tag)
 if(cls)el.className=cls
 if(text!=null)el.textContent=text
 return el
}

// Browser status bars show the full href on hover, regardless of the title.
// Keep sensitive destinations in memory while masked and open only on user input.
const destinations=new WeakMap()
let privateTarget
function protectLink(a){
 const href=destinations.get(a)??a.href
 let decoded=href
 try{decoded=decodeURIComponent(href)}catch{}
 const hide=privateTarget&&(privateTarget(href)||privateTarget(decoded))
 if(hide&&!destinations.has(a)){
  destinations.set(a,href)
  a.removeAttribute('href')
  a.setAttribute('role','link');a.tabIndex=0
  a.setAttribute('data-private-link','')
  a.onclick=()=>window.open(href,'_blank','noopener,noreferrer')
  a.onkeydown=e=>{if(e.key==='Enter')a.click()}
 }else if(!hide&&destinations.has(a)){
  destinations.delete(a)
  a.href=href;a.onclick=a.onkeydown=null
  for(const name of ['role','tabindex','data-private-link'])a.removeAttribute(name)
 }
}
export function protectLinks(root,detect){
 privateTarget=detect
 for(const a of root.querySelectorAll('a'))protectLink(a)
}

function webLink(label,target){
 let url
 try{url=new URL(target)}catch{return null}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null
 const a=node('a',label)
 a.href=url.href;a.title=url.href;a.target='_blank';a.rel='noopener noreferrer'
 if(privateTarget)protectLink(a)
 return a
}

// Balance parentheses in URLs such as documentation links ending in "(API)".
function markdownLink(text,start){
 const boundary=text.indexOf(']',start)
 if(boundary<0||boundary-start>512||text[boundary+1]!=='(')return null
 let depth=1
 for(let i=boundary+2;i<Math.min(text.length,boundary+4096);i++){
  if(text[i]==='(')depth++
  if(text[i]===')'&&--depth===0){
   const label=text.slice(start,boundary).replace(/^\x60(.*)\x60$/,'$1')
   const target=text.slice(boundary+2,i).trim().replace(/\s+"[^"]*"$/,'')
   // Local file references are labels only. Never pass model-supplied paths to the OS.
   const el=webLink(label||target,target)||node('code',label||target)
   return {el,end:i+1}
  }
 }
 return null
}

function inline(el,text,depth=0){
 if(depth>4||text.length>12000){el.append(text);return}
 const token=/\\[\\*_\x60~[\]()#!]|!?\[|\x60+|\*{1,3}|_{1,3}|~~|<?https?:\/\/[^\s<>"\x60]+/gi
 let m,from=0
 while((m=token.exec(text))){
  const mark=m[0],i=m.index
  let child
  if(mark[0]==='\\')child=mark[1]
  else if(mark.endsWith('[')){
   const link=markdownLink(text,token.lastIndex)
   if(!link)continue
   child=link.el;token.lastIndex=link.end
  }else if(mark.includes('://')){
   let target=mark.replace(/^</,'')
   if(!mark.startsWith('<')||text[i+mark.length]!=='>'){
    target=target.replace(/[.,:;!?]+$/,'')
    if(target.endsWith(')')&&!target.includes('('))target=target.slice(0,-1)
    token.lastIndex=i+target.length+Number(mark.startsWith('<'))
   }else if(mark.startsWith('<'))token.lastIndex++
   child=webLink(target,target)
   if(!child)continue
  }else{
   const code=mark[0]==='\x60'
   if(!code&&(/\s/.test(text[token.lastIndex])||(mark[0]==='_'&&/\w/.test(text[i-1]||''))))continue
   const end=text.indexOf(mark,token.lastIndex)
   if(end<=token.lastIndex)continue
   const inner=text.slice(token.lastIndex,end)
   if(code)child=node('code',inner)
   else{
    child=node(mark==='~~'?'s':mark.length===1?'em':'strong')
    const content=mark.length===3?child.appendChild(node('em')):child
    inline(content,inner,depth+1)
   }
   token.lastIndex=end+mark.length
  }
  el.append(text.slice(from,i),child)
  from=token.lastIndex
 }
 el.append(text.slice(from))
}

const aliases=new Map(Object.entries({
 js:'JavaScript',javascript:'JavaScript',jsx:'JSX',ts:'TypeScript',typescript:'TypeScript',tsx:'TSX',
 py:'Python',python:'Python',sh:'Shell',shell:'Shell',bash:'Bash',powershell:'PowerShell',
 html:'HTML',xml:'XML',css:'CSS',json:'JSON',diff:'Diff',patch:'Diff',sql:'SQL',md:'Markdown'
}))
const keywords=new Set(('as async await break case catch class const continue debugger default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of private protected public readonly return static super switch this throw true try type typeof undefined var void while with yield '+
 'and assert def del elif except False global is lambda None nonlocal not or pass raise True '+
 'any boolean never number string unknown object int float bool str list dict end done fi then echo '+
 'SELECT INSERT UPDATE DELETE FROM JOIN INTO LIMIT ORDER GROUP BY AND OR AS WHERE VALUES TABLE CREATE').split(' '))

function highlight(root,source,language){
 // Keep large pasted logs cheap to redraw while a turn is streaming.
 if(source.length>48000||!aliases.has(language)||language==='md'||source.split('\n').some(line=>line.length>4000)){
  root.textContent=source
  return
 }
 const label=aliases.get(language)
 const markup=label==='HTML'||label==='XML'
 const hashComment=/^(Python|Bash|Shell|PowerShell)$/.test(label)
 const comment=hashComment?'#[^\\n]*':label==='SQL'?'--[^\\n]*':'\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)'
 const patterns=/@"(?:\\.|[^"\\\n])*"?|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\x60(?:\\[\s\S]|[^\x60\\])*\x60?|0x[\da-fA-F]+|\b\d+(?:\.\d+)?\b|[\w$]+/.source
 const lexer=label==='Diff'?/^(?:[+@-].*)/gm
  :markup?/<!--[\s\S]*?(?:-->|$)|<\/?[\w:.-]+|[\w:.-]+(?=\s*=)|"[^"]*"|'[^']*'/g
  :new RegExp(comment+'|'+patterns,'g')
 let start=0
 for(const match of source.matchAll(lexer)){
  const word=match[0],at=match.index,end=at+word.length
  let type
  if(label==='Diff')type=word[0]==='+'?'string':word[0]==='-'?'delete':'call'
  else if(word.startsWith('<!--')||(!markup&&/^(?:\/|#|--)/.test(word)))type='comment'
  else if(/^@?["'\x60]/.test(word))type=label==='JSON'&&/^\s*:/.test(source.slice(end,end+24))?'call':'string'
  else if(markup)type=word.startsWith('<')?'keyword':'call'
  else if(/^\d/.test(word))type='value'
  else if(keywords.has(word))type='keyword'
  else if(/^\s*\(/.test(source.slice(end,end+24)))type='call'
  else if(/^[A-Z]/.test(word))type='value'
  if(!type)continue
  root.append(source.slice(start,at),node('span',word,'md-'+type));start=end
 }
 root.append(source.slice(start))
}

function snippet(source,language,{display,copy}){
 const box=node('div',null,'md-snippet'),bar=node('div',null,'md-caption')
 const pre=node('pre'),code=node('code')
 bar.append(node('span',aliases.get(language)||language||'Code'))
 if(!display&&copy){
  const control=node('button',null,'md-copy')
  const caption=node('span','Copy')
  control.type='button';control.setAttribute('aria-label','Copy code')
  control.append(caption)
  control.onclick=async()=>{
   if(control.disabled)return
   control.disabled=true
   try{caption.textContent=await copy(source)===false?'Copy failed':'Copied'}
   catch{caption.textContent='Copy failed'}
   setTimeout(()=>{caption.textContent='Copy';control.disabled=false},1600)
  }
  bar.append(control)
 }
 highlight(code,source,language)
 pre.append(code);box.append(bar,pre)
 return box
}

const fence=/^ {0,3}(\x60{3,}(?!\x60)(?!.*\x60)|~{3,})(.*)$/
const heading=/^ {0,3}(#{1,6})\s+(.+)$/
const quote=/^ {0,3}>\s?/
const rule=/^ {0,3}(?:-{3,}|_{3,}|\*{3,})\s*$/
const bullet=/^( {0,3})([-*+]|\d{1,9}[.)])\s+(.*)$/
function cells(line){
 return line.trim().replace(/^\||(?<!\\)\|$/g,'').split(/(?<!\\)\|/).map(cell=>cell.trim().replace(/\\\|/g,'|'))
}
function tableHead(lines,at){
 if(!lines[at].includes('|')||!lines[at+1]?.includes('|'))return null
 const row=cells(lines[at+1])
 if(row.length>32||!row.every(s=>/^:?-+:?$/.test(s))||cells(lines[at]).length!==row.length)return null
 return row.map(s=>s.endsWith(':')?s.startsWith(':')?'center':'right':'left')
}
function table(rows,align){
 const wrap=node('div',null,'md-table'),table=node('table'),head=node('thead'),body=node('tbody')
 for(let i=0;i<rows.length;i++){
  if(i===1)continue
  const row=node('tr'),fields=cells(rows[i])
  align.forEach((a,j)=>{
   const field=node(i===0?'th':'td')
   field.style.textAlign=a
   if(!i)field.scope='col'
   inline(field,fields[j]||'')
   row.append(field)
  })
  const section=i===0?head:body
  section.append(row)
 }
 table.append(head,body);wrap.append(table)
 return wrap
}

function listItems(lines,from,first){
 const ordered=/^\d/.test(first[2]),indent=first[1].length
 const items=[]
 let i=from
 while(i<lines.length){
  const line=lines[i].match(bullet)
  if(!line||line[1].length!==indent||ordered!==/^\d/.test(line[2])||rule.test(lines[i]))break
  const start=indent+line[2].length+1
  const parts=[line[3]]
  i++
  while(i<lines.length){
   if(!lines[i].trim()){parts.push('');i++;continue}
   const spaces=lines[i].search(/\S/)
   if(spaces<=indent)break
   parts.push(lines[i].slice(Math.min(start,spaces)))
   i++
  }
  items.push(parts)
 }
 return {items,end:i,ordered}
}

function list({items,ordered},first,opts,level){
 const group=node(ordered?'ol':'ul')
 if(ordered)group.start=Number.parseInt(first[2],10)
 for(const lines of items){
  const item=node('li'),check=lines[0].match(/^\[([ xX])\]\s+/)
  if(check){
   lines[0]=lines[0].slice(check[0].length)
   const box=node('input')
   box.type='checkbox';box.checked=check[1]!==' ';box.disabled=true
   item.className='md-task';item.append(box)
  }
  const content=node('div')
  renderBlocks(content,lines,opts,level+1)
  item.append(content);group.append(item)
 }
 return group
}

function renderBlocks(el,lines,opts,level=0){
 if(level>8){el.textContent=lines.join('\n');return}
 let i=0,index=0
 // Reuse completed blocks, including focused controls and horizontally scrolled code.
 function commit(start,build){
  const old=el.children[index++],oldState=blocks.get(old)
  const raw=lines.slice(start,i).join('\n')
  if(oldState?.raw===raw&&oldState.display===opts.display&&oldState.copy===opts.copy)return
  const child=build()
  blocks.set(child,{raw,...opts})
  const scroller=old?.querySelector('pre')
  const offset=scroller?.scrollLeft||0
  if(old)old.replaceWith(child)
  else el.append(child)
  const pre=child.querySelector('pre')
  if(pre&&offset)pre.scrollLeft=offset
 }
 while(i<lines.length){
  const start=i,line=lines[i]
  if(!line.trim()){i++;continue}
  const f=line.match(fence)
  if(f){
   const language=f[2].trim().split(/\s/,1)[0].toLowerCase().slice(0,40)
   const close=new RegExp('^ {0,3}'+f[1][0]+'{'+f[1].length+',}\\s*$')
   i++
   while(i<lines.length&&!close.test(lines[i]))i++
   const end=i
   if(i<lines.length)i++
   commit(start,()=>snippet(lines.slice(start+1,end).join('\n'),language,opts))
   continue
  }
  const h=line.match(heading)
  if(h){
   i++
   commit(start,()=>{const title=node('h'+h[1].length);inline(title,h[2].replace(/\s+#+\s*$/,''));return title})
   continue
  }
  if(rule.test(line)){i++;commit(start,()=>node('hr'));continue}
  if(quote.test(line)){
   while(i<lines.length&&quote.test(lines[i]))i++
   commit(start,()=>{
    const block=node('blockquote')
    renderBlocks(block,lines.slice(start,i).map(l=>l.replace(quote,'')),opts,level+1)
    return block
   })
   continue
  }
  const b=line.match(bullet)
  if(b){
   const group=listItems(lines,i,b)
   i=group.end
   commit(start,()=>list(group,b,opts,level))
   continue
  }
  const align=tableHead(lines,i)
  if(align){
   i+=2
   while(i<lines.length&&lines[i].includes('|'))i++
   commit(start,()=>table(lines.slice(start,i),align))
   continue
  }
  i++
  while(i<lines.length&&lines[i].trim()&&![heading,quote,rule,fence,bullet].some(re=>re.test(lines[i]))&&!tableHead(lines,i))i++
  commit(start,()=>{
   const p=node('p')
   for(let n=start;n<i;n++){
    if(n>start)p.append(node('br'))
    inline(p,lines[n])
   }
   return p
  })
 }
 while(el.children.length>index)el.lastElementChild.remove()
}

export function renderMessage(el,m,{display=false,copy}={}){
 const role=['assistant','user','notice'].includes(m.role)?m.role:'notice'
 const text=String(m.text??'')
 if(el.className!==role){el.replaceChildren();el.className=role}
 if(role!=='assistant'){el.textContent=text;return}
 renderBlocks(el,text.replace(/\r\n?/g,'\n').split('\n'),{display,copy})
}
