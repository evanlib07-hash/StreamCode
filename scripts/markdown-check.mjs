// Exercise only the message renderer with a synthetic document and no external requests.
import {browser} from './browser.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const b=await browser()
try{
 const page=await b.newPage({viewport:{width:740,height:1000}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>route.abort())
 const html='<main><section id="sample"></section><section id="other"></section></main>'
 await page.setContent(html)
 await page.addStyleTag({content:
  'body{--fg:#e5e7eb;--dim:#949ba7;--accent:#6193de;--code:#15171a;--line:#31363d;color:var(--fg);background:#202224;--mono:Consolas,monospace;font:15px/1.6 system-ui;margin:20px}*{box-sizing:border-box}'+
  readFileSync('public/studio/markdown.css','utf8')})
 await page.addScriptTag({type:'module',content:readFileSync('public/studio/markdown.js','utf8')+
  '\nwindow.renderMessage=renderMessage;window.protectLinks=protectLinks'})
 await page.waitForFunction(()=>window.renderMessage!=null)
 const input=[
  '### Preview is ready',
  '',
  'The **new layout** uses a single \x60config.ts\x60 file. See [documentation](https://example.org/pages_(web)) for details.',
  '',
  '1. Open the app.',
  '2. Choose a folder.',
  '   - [x] Save the selection',
  '   - [ ] Open a new thread',
  '',
  '> The last thread stays open after restart.',
  '',
  '| File | Added | Removed |',
  '|:--|--:|--:|',
  '| \x60app.ts\x60 | 8 | 1 |',
  '| \x60style.css\x60 | 30 | 4 |',
  '',
  '\x60\x60\x60typescript',
  'const connect = async (url: string) => {',
  '  // Open the selected workspace.',
  '  return await open(url, { attempts: 3 })',
  '}',
  '\x60\x60\x60',
 ].join('\n')
 const code=input.split('\x60\x60\x60typescript\n')[1].split('\n\x60\x60\x60')[0]
 await page.evaluate(text=>{
  window.update=(v,display=false)=>renderMessage(document.getElementById('sample'),{role:'assistant',text:v},{copy:window.copy,display})
  window.copy=t=>{window.copied=t}
  update(text)
  window.previous=document.querySelector('pre')
 },input)
 assert.equal(await page.locator('pre').innerText(),code)
 assert.equal(await page.locator('table td').count(),6)
 assert.equal(await page.locator('ol ul li').count(),2)
 assert.equal(await page.locator('li input:checked').count(),1)
 assert.equal(await page.locator('a').getAttribute('href'),'https://example.org/pages_(web)')
 await page.evaluate(()=>{
  const root=document.querySelector('#other')
  protectLinks(root,v=>v.includes('sam@example.org'))
  renderMessage(root,{role:'assistant',text:'[profile](https://example.org/sam%40example.org)'})
 })
 const link=page.locator('#other a')
 assert.equal(await link.getAttribute('href'),null,'hover cannot expose the destination')
 await page.evaluate(()=>protectLinks(document.querySelector('#other'),null))
 assert.equal(await link.getAttribute('href'),'https://example.org/sam%40example.org')
 assert(await page.locator('.md-keyword').count()>=3)
 await page.getByRole('button',{name:'Copy code'}).click()
 assert.equal(await page.evaluate(()=>window.copied),code)
 await page.evaluate(v=>update(v+'\nStreaming'),input)
 assert(await page.evaluate(()=>window.previous===document.querySelector('pre')))
 for(const width of [740,320]){
  await page.setViewportSize({width,height:1000})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 if(process.argv.includes('--preview')){
  await page.setViewportSize({width:740,height:960})
  await page.screenshot({path:'.tmp/markdown-preview.png',fullPage:true})
 }
 await page.evaluate(v=>update(v,true),input)
 assert.equal(await page.locator('button').count(),0)
 const hostile='<script>throw Error()</script> <img onerror=alert(0) src=x> [run](javascript:alert(1)) [no](data:text/html,1) ![photo](https://example.org/p.png)'
 await page.evaluate(v=>{update(v);renderMessage(document.getElementById('other'),{role:'user',text:v})},hostile)
 assert.equal(await page.locator('main img,main script,main iframe,main style,main a:not([href^="https://"])').count(),0)
 assert.equal(await page.locator('#other').innerText(),hostile)
 await page.evaluate(code=>update('\x60\x60\x60html\n'+code),hostile)
 assert.equal(await page.locator('pre').innerText(),hostile)
 await page.evaluate(()=>update('\x60\x60\x60py\ndef add(x, y):\n    return x+y\n\x60\x60\x60'))
 assert.equal(await page.locator('.md-keyword').count(),2)
 await page.evaluate(()=>update(''))
 assert.equal(await page.locator('#sample').innerText(),'')
 assert.deepEqual(errors,[])
 console.log('Passed Markdown, copy, streaming redraw, narrow screen, display mode and hostile markup checks.')
}finally{await b.close()}
