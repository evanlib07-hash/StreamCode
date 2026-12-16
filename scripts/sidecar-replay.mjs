// Real-time fixture replay for sidecar-check. Only the Codex transport is fake.
// node scripts/sidecar-check.mjs --record also refreshes the review artifacts.
import assert from 'node:assert/strict'
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {browserPath,closePreviews,previewStart,previewShip} from '../adapters/preview.mjs'

const fixture=resolve('tests/fixtures/preview-video')
const {title,agents,ships}=JSON.parse(readFileSync(join(fixture,'session.json'),'utf8'))
const docs=resolve('docs/refinement/video-preview')

// Observe what actually paints, independently of when an RPC item was sent.
// Sample cursor positions as well as each distinct title, edit and effect.
function observeReplay(){
 const start=performance.now(),log=[],positions=new Map()
 let previous=new Set()
 const elapsed=()=>Math.round(performance.now()-start)
 const sample=()=>{
  const visible=new Set()
  for(const node of document.querySelectorAll('.sc-avatar,.sc-focus,.sc-change,.sc-version.sc-fresh,.sc-edit,.sc-activity,.sc-clip-title,.sc-status-crew,.sc-mode,.sc-errors,.sc-wait span')){
   // A cursor is a zero-size anchor. Its visible tag is the named block.
   const box=(node.matches('.sc-avatar')?node.querySelector('.sc-cursor'):node).getBoundingClientRect()
   if(!box.width||!box.height||!node.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue
   const id=node.dataset.agent||''
   if(node.matches('.sc-avatar')){
    const x=Math.round(box.left+box.width/2),y=Math.round(box.top+box.height/2)
    const state=['returning','placing','flying'].find(s=>node.classList.contains('sc-'+s))||'working'
    const old=positions.get(id)
    if(!old||old.state!==state||Math.hypot(old.x-x,old.y-y)>20){
     const point={ms:elapsed(),event:'avatar',id,state,x,y}
     log.push(point);positions.set(id,point)
    }
   }else{
    const event=node.classList[0]||'waiting'
    const label=node.textContent.trim(),key=[id,event,label].join('|')
    if(!previous.has(key))log.push({ms:elapsed(),event,id,label})
    visible.add(key)
   }
  }
  previous=visible
 }
 const timer=setInterval(sample,40)
 window.stopReplayTrace=()=>{clearInterval(timer);sample();return {log,duration:elapsed()}}
}

function saveVideo(frames){
 const ffmpeg=process.env.FFMPEG||(process.platform==='win32'
  ?createRequire(import.meta.url).resolve('@ffmpeg-installer/win32-x64/ffmpeg.exe'):'ffmpeg')
 assert(frames.length>40,'Not enough browser frames to record')
 execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y','-f','mjpeg','-framerate','24',
  '-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-movflags','+faststart',join(docs,'star-run.mp4')],
  {windowsHide:true,input:Buffer.concat(frames)})
}

async function checkPlayback(p,clips,screenshot){
 const q=selector=>p.locator(selector)
 const playing=(selector,name)=>p.waitForFunction(([selector,name])=>{
  const video=document.querySelector(selector)
  return video?.currentSrc.endsWith('/'+name)&&!video.paused&&video.currentTime>.08&&video.videoWidth>0
 },[selector,name])
 // Hovering a log row only links its agent. Selecting it plays the clip.
 const row=n=>q('.sc-version[data-version="'+n+'"]')
 await row(1).hover()
 await q('.crew-card.sc-linked').filter({hasText:'Scout'}).waitFor()
 assert.equal(await q('.sc-version video').count(),0,'Hover must not play a clip')
 assert(await q('.sc-snapshot').isHidden())
 await row(1).click()
 await playing('.sc-snapshot video',clips[0])
 assert.equal(await row(1).getAttribute('aria-pressed'),'true')
 assert.match(await q('.sc-clip-title').textContent(),/^v1 [0-9a-f]{4} {2}scout · Skiff enters orbit$/)
 assert.equal(await q('.sc-clipbar b').textContent(),'▶ clip')
 await p.waitForFunction(()=>/^\d\d:\d\d \/ \d\d:\d\d$/.test(document.querySelector('.sc-clipbar time').textContent)
  &&parseFloat(document.querySelector('.sc-progress i').style.width)>0)
 assert(await q('.sc-presence').isHidden(),'Live boxes stay visible while reviewing')
 // Arrow keys step between versions. The second one outlines its change.
 await p.keyboard.press('ArrowRight')
 await playing('.sc-snapshot video',clips[1])
 assert.equal(await row(2).getAttribute('aria-pressed'),'true')
 assert.equal(await row(1).getAttribute('aria-pressed'),'false')
 await q('.sc-snapshot .sc-change span').filter({hasText:'changed · moons.css +2 -1'}).waitFor()
 await q('.sc-diffpane').filter({hasText:'diff v1..v2  moons.css'}).waitFor()
 assert(await q('.sc-crew').isHidden(),'Agent table should give way to the version diff')
 await p.mouse.move(0,0)
 await screenshot('review')
 await p.keyboard.press('ArrowLeft')
 await playing('.sc-snapshot video',clips[0])
 await p.keyboard.press('Escape')
 await q('.sc-snapshot').waitFor({state:'hidden'})
 assert(await q('.sc-crew').isVisible())
 assert(await q('.sc-presence').isVisible())
 await row(3).click()
 await playing('.sc-snapshot video',clips[2])
 await q('.sc-live').click()
 await q('.sc-snapshot').waitFor({state:'hidden'})
 await q('.sc-play-build').click()
 for(const [i,file] of clips.entries()){
  await playing('.sc-snapshot video',file)
  assert((await q('.sc-clip-title').textContent()).includes(ships[i].note))
  assert.equal(await q('.sc-clipbar b').textContent(),'▶ build '+(i+1)+'/'+clips.length)
 }
 await q('.sc-snapshot').waitFor({state:'hidden'})
}

export async function replayBuild(options){
 // Keep headless captures and pruning completely separate from the user's data.
 const local=process.env.LOCALAPPDATA,executable=process.env.STREAMCODE_PREVIEW_BROWSER
 process.env.STREAMCODE_PREVIEW_BROWSER=process.env.CHROME_PATH||browserPath()||''
 process.env.LOCALAPPDATA=options.root
 try{await run(options)}
 finally{
  closePreviews()
  if(local===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=local
  if(executable===undefined)delete process.env.STREAMCODE_PREVIEW_BROWSER;else process.env.STREAMCODE_PREVIEW_BROWSER=executable
 }
}

async function run(options){
 const {p,root,origins,studio,notify,errors,record}=options
 const q=selector=>p.locator(selector)
 const screenshot=name=>p.screenshot({path:join(record?docs:root,name+'.png')})
 const frames=[]
 if(record)mkdirSync(docs,{recursive:true})
 const nonce=await q('meta[name=studio]').getAttribute('content')
 const api=async(method,body={})=>{
  const response=await fetch(studio.url+'/api/'+method,{method:'POST',headers:{
   'content-type':'application/json',origin:studio.url,'x-studio':nonce},body:JSON.stringify(body)})
  const result=await response.json()
  assert(response.ok,result.error)
  return result
 }
 const project=(await api('state')).projects[0]
 const folder=join(project.path,'orbit'),sub=join(folder,'moonrise')
 cpSync(join(fixture,'orbit'),folder,{recursive:true})
 mkdirSync(sub)
 writeFileSync(join(sub,'index.html'),'<!doctype html><title>Moonrise</title><p>Secondary scene</p>')
 const server=await previewStart(folder)
 origins.add(new URL(server.url).origin)
 const {id}=await api('send',{project:project.id,text:title})
 let number=0
 const item=(threadId,fields)=>notify('item/completed',{threadId,item:{id:'r'+(++number),status:'completed',...fields}})
 const tool=(agent,tool,structuredContent)=>item(agent,{type:'mcpToolCall',server:'larp_preview',tool, result:{structuredContent}})
 const start=({url,dir,stopKey})=>tool('thread','preview_start',{url,dir,stopKey})
 const message=text=>item('thread',{type:'agentMessage',text})
 const edit=(agent,path,diff)=>item(agent,{type:'fileChange',changes:[{path,kind:{type:'update'},diff}]})
 for(const agent of agents){
  notify('thread/started',{thread:{id:agent.id,parentThreadId:'thread',agentNickname:agent.name,agentRole:agent.role}})
  notify('thread/tokenUsage/updated',{threadId:agent.id,tokenUsage:{total:{inputTokens:agent.tokens,outputTokens:420}}})
 }
 message('Scout is testing the orbit. Nova and Atlas are working on the moons and the score counter.')
 await p.setViewportSize({width:1600,height:1000})
 // Drop the existing query so this loads the fixture thread on a fresh page.
 // A change to the fragment alone would leave the old chat mounted.
 await p.goto(studio.url+'/#'+id)
 const card=agent=>q('.crew-card').filter({hasText:agents.find(a=>a.id===agent).name})
 await card('sky').waitFor()
 const identities={}
 for(const agent of agents)identities[agent.id]=await card(agent.id).getAttribute('data-agent')
 const by=(selector,agent)=>q(selector+'[data-agent="'+identities[agent]+'"]')
 const frame=p.frameLocator('.sc-media iframe'),canvas=frame.locator('#game')
 const clips=[]
 async function ship(n,capture){
  const {agent,note}=ships[n-1]
  const {url,file,clip,errors}=capture||await previewShip(server.url)
  assert.deepEqual(errors,[])
  clips.push(basename(clip))
  tool(agent,'preview_ship',{url,file,clip,errors,note})
  // The new row lands on top of the log and flashes once. The cursor clears.
  await by('.sc-version.sc-latest',agent).waitFor()
  assert.equal(await q('.sc-version').count(),n)
  const top=q('.sc-chips .sc-version').first()
  assert.equal(await top.getAttribute('data-version'),String(n))
  const name=agents.find(a=>a.id===agent).name
  assert.deepEqual(await top.evaluate(el=>[...el.children].slice(0,4).map(c=>c.textContent)),['v'+n,basename(file).slice(-10,-6),name,note])
  await by('.sc-version.sc-fresh',agent).waitFor({timeout:1200})
  await by('.sc-avatar',agent).waitFor({state:'detached'})
  if(n===2)await q('.sc-effects .sc-change').first().waitFor()
 }

 await p.evaluate(observeReplay)
 start(server)
 await q('.sc-game[data-source=starting] .sc-wait span').filter({hasText:'Starting preview…'}).waitFor()
 const first=await previewShip(server.url)
 tool('skiff','preview_screenshot',{url:first.url,file:first.file,note:'Flight check'})
 const thumbnail=card('skiff').locator('.crew-shot')
 await thumbnail.waitFor()
 assert.equal(await thumbnail.getAttribute('src'),'/preview-shots/'+basename(first.file))
 assert.equal(await q('.sc-version').count(),0)
 assert.equal(await q('.sc-media iframe').getAttribute('src'),null)
 assert(await q('.sc-game[data-source=starting] .sc-wait').isVisible())
 console.log('Preview held until the first ship. Replaying the Star Run crew in real time…')
 const started=performance.now()
 if(record)await p.screencast.start({size:p.viewportSize(),quality:90,onFrame:({data})=>{
  // Chromium can deliver variable frame rates. Preserve the wall-clock timing.
  const index=Math.floor((performance.now()-started)*24/1000)
  if(index<frames.length)return
  while(frames.length<index)frames.push(frames.at(-1)||data)
  frames.push(data)
 }})
 await p.waitForTimeout(500)
 await ship(1,first)
 await frame.locator('#game[data-demo=on]').waitFor()
 await q('.sc-mode').filter({hasText:'Demo playing'}).waitFor()
 assert.equal(await q('.sc-badge b').textContent(),'Agent preview')
 assert.equal(await q('.sc-badge span').textContent(),'orbit/')
 const initial=await canvas.getAttribute('data-ticks')
 const nav=[]
 p.on('framenavigated',f=>{if(f.parentFrame())nav.push(f.url())})
 const game=await canvas.boundingBox(),foot=await q('.sc-foot').boundingBox()
 const [x,y,w,h]=ships[1].rect
 const rect={x:x*game.width,y:y*game.height,w:w*game.width,h:h*game.height}
 tool('sky','preview_focus',{rect,note:ships[1].focus})
 await by('.sc-focus','sky').waitFor()
 tool('stars','preview_focus',{selector:ships[2].selector,note:ships[2].focus})
 await by('.sc-focus','stars').waitFor()
 assert.match(await by('.sc-focus','sky').locator('span').textContent(),/^nova: canvas \d+,\d+ \d+×\d+$/)
 assert.equal(await by('.sc-focus','stars').locator('span').textContent(),'atlas: #hud')
 async function verifySpot(agent,target){
  await by('.sc-avatar:not(.sc-flying):not(.sc-arriving)',agent).locator('.sc-cursor').waitFor()
  assert(await card(agent).evaluate(el=>el.classList.contains('crew-away')))
  const area=await by('.sc-focus',agent).boundingBox()
  for(const k of ['x','y','width','height'])assert(Math.abs(area[k]-target[k])<4,agent+' focus '+k+' off target ('+area[k].toFixed(1)+' vs '+target[k].toFixed(1)+')')
  // The named cursor hangs from the box's bottom-right corner.
  const tag=await by('.sc-avatar',agent).locator('.sc-cursor').boundingBox()
  assert(Math.hypot(tag.x+tag.width-area.x-area.width,tag.y-area.y-area.height)<30,agent+' missed target')
 }
 await verifySpot('sky',{x:game.x+rect.x,y:game.y+rect.y,width:rect.w,height:rect.h})
 await verifySpot('stars',await frame.locator('#hud').boundingBox())
 assert(Number(await canvas.getAttribute('data-ticks'))>Number(initial),'Demo stopped advancing')
 await screenshot('crew')
 for(const n of [2,3]){
  const {agent,path}=ships[n-1],css=join(folder,path)
  // Capture can outlast the other agent's 20-second idle lease. Follow
  // the live guide and refocus when starting each edit, even on a slow host.
  const target=n===2?{rect}:{selector:ships[n-1].selector}
  tool(agent,'preview_focus',{...target,note:ships[n-1].focus})
  await by('.sc-focus',agent).waitFor()
  const previous=readFileSync(css,'utf8').trim()
  const change='/* '+ships[n-1].note+' */\n:root { --build: '+n+'; }'
  writeFileSync(css,change)
  edit(agent,css,'@@\n-'+previous+'\n+'+change.replace('\n','\n+'))
  await by('.sc-avatar.sc-placing',agent).waitFor()
  // The cursor's diff keeps the last two changed lines, colored by sign.
  await by('.sc-avatar',agent).locator('.sc-bubble .sc-add').filter({hasText:'--build: '+n}).waitFor()
  const line=by('.sc-edit',agent)
  assert.match(await line.innerText(),/\.css\s*\+2\s*-1/)
  await canvas.evaluate((canvas,n)=>new Promise((resolve,reject)=>{
   const limit=performance.now()+4000
   function check(){
    if(Number(getComputedStyle(canvas).getPropertyValue('--build'))===n)return resolve()
    if(performance.now()>limit)return reject(Error('No CSS swap for stage '+n))
    requestAnimationFrame(check)
   }
   check()
  }),n)
  await card(agent).hover()
  await by('.sc-edit.sc-linked',agent).waitFor()
  await by('.sc-focus.sc-linked',agent).waitFor()
  await p.mouse.move(0,0)
  if(n===2)await screenshot('placing')
  if(n===2&&options.shots)await p.screenshot({path:join(options.shots,'building.png')})
  await ship(n)
  if(n===2)message('The skiff now circles the planet beneath two moons. Next up, collecting stars.')
  assert.deepEqual(nav,[],'A stylesheet edit reloaded the iframe')
 }
 await p.waitForTimeout(1000)
 await screenshot('shipped')
 if(record)await p.screencast.stop()
 assert.deepEqual(await q('.sc-version').evaluateAll(nodes=>nodes.map(el=>el.dataset.agent)),ships.map(s=>identities[s.agent]).reverse())

 // Leave one avatar working while checking the real idle timer. A long tool
 // call must produce an activity line before twenty seconds elapse.
 tool('stars','preview_focus',{selector:'#hud',note:'Checking the score'})
 item('stars',{type:'commandExecution',commandActions:[{type:'read',path:'main.js'}]})
 await by('.sc-focus','stars').waitFor()
 const quiet=performance.now()
 await canvas.click()
 await frame.locator('#game[data-demo=off]:focus').waitFor()
 assert(await q('.sc-media iframe').evaluate(el=>el===document.activeElement))
 const paused=await canvas.getAttribute('data-ticks')
 await q('.sc-mode').filter({hasText:'Your turn · playable'}).waitFor()
 // Playing collapses the overlay to a single status line. o brings it back.
 await q('.sc-status').waitFor()
 assert(await by('.sc-focus','stars').isHidden())
 assert(await by('.sc-avatar','stars').locator('.sc-cursor').isHidden())
 assert.match(await q('.sc-status-crew').textContent(),/Atlas/)
 assert.equal(await q('.sc-overlay-toggle').textContent(),'overlay hidden · o')
 await p.waitForTimeout(200)
 assert.equal(await canvas.getAttribute('data-ticks'),paused)
 await p.mouse.move(0,0)
 await screenshot('play')
 if(options.shots)await p.screenshot({path:join(options.shots,'play.png')})
 await q('.sc-overlay-toggle').click()
 await by('.sc-focus','stars').waitFor()
 assert.equal(await q('.sc-overlay-toggle').textContent(),'overlay on · o')
 if(options.shots)await p.screenshot({path:join(options.shots,'play-overlay.png')})
 await p.keyboard.press('o')
 await by('.sc-focus','stars').waitFor({state:'hidden'})
 await q('.sc-watch-demo').click()
 await frame.locator('#game[data-demo=on]').waitFor()
 await q('.sc-status').waitFor({state:'hidden'})
 await by('.sc-focus','stars').waitFor()
 await by('.sc-activity','stars').filter({hasText:'Checking the score'}).waitFor({timeout:14000})
 await by('.sc-avatar','stars').waitFor({state:'detached',timeout:14000})
 assert(performance.now()-quiet>19000,'Avatar returned before the idle threshold')
 assert(!(await card('stars').evaluate(el=>el.classList.contains('crew-away'))))
 await checkPlayback(p,clips,async name=>{
  await screenshot(name)
  if(options.shots)await p.screenshot({path:join(options.shots,name+'.png')})
 })

 // A reduced-motion user still gets the outlines. Verify the live selector
 // updates after resizing, without starting a flight or an animated bot.
 await p.emulateMedia({reducedMotion:'reduce'})
 tool('stars','preview_focus',{selector:'#hud',note:'Checking a narrow screen'})
 await by('.sc-focus','stars').waitFor()
 await p.setViewportSize({width:1000,height:900})
 await p.waitForFunction(()=>document.querySelector('.sc-focus').getBoundingClientRect().width<110)
 await verifySpot('stars',await frame.locator('#hud').boundingBox())
 assert.equal(await by('.sc-avatar','stars').evaluate(el=>el.getAnimations({subtree:true}).length),0)
 await p.setViewportSize({width:1600,height:1000})

 // Reject messages from the host, then surface a real iframe error once.
 await p.evaluate(()=>window.postMessage({larp:'errors',errors:[{message:'wrong source'}]},location.origin))
 await p.waitForTimeout(120)
 assert(await q('.sc-errors').isHidden())
 await canvas.evaluate(()=>setTimeout(()=>{throw Error('Star counter test')},0))
 await q('.sc-errors').filter({hasText:/^1 error$/}).click()
 await q('.sc-error-list').filter({hasText:'Star counter test'}).waitFor()
 assert.deepEqual(errors,['Star counter test'])
 const next=await previewStart(sub)
 origins.add(new URL(next.url).origin)
 start(next)
 await q('.sc-badge span').filter({hasText:'moonrise/'}).waitFor()
 edit('sky',join(folder,'moons.css'),'@@\n+/* outside */')
 await p.waitForTimeout(500)
 assert(await q('.sc-game[data-source=starting] .sc-wait').isVisible())
 edit('stars',join(sub,'index.html'),'@@\n+<p>Secondary scene</p>')
 await frame.getByText('Secondary scene').waitFor()
 assert.equal(new URL(await q('.sc-media iframe').getAttribute('src')).origin,new URL(next.url).origin)
 assert.equal(await q('.sc-version').count(),0)
 notify('turn/completed',{threadId:'thread',turn:{id:'fixture-turn',status:'completed'}})
 const {log,duration}=await p.evaluate(()=>window.stopReplayTrace())
 const stamps=[0,...log.map(e=>e.ms),duration]
 const longest=Math.max(...stamps.slice(1).map((t,i)=>t-stamps[i]))
 const trace='{"durationMs":'+duration+',"maxGapMs":'+longest+',"events":[\n'+log.map(e=>' '+JSON.stringify(e)).join(',\n')+'\n]}\n'
 writeFileSync(join(record?docs:root,'events.json'),trace)
 if(record)saveVideo(frames)
 for(const agent of ['sky','stars']){
  // Cursors appear in the preview, never fly in from the agent table.
  const path=log.filter(e=>e.event==='avatar'&&e.id===identities[agent])
  assert(path.length&&path[0].y<foot.y,agent+' cursor did not appear in the preview')
  assert(path.some(e=>e.state==='placing'),agent+' never edited')
  assert(!path.some(e=>e.state==='celebrating'))
  assert(log.some(e=>e.event==='sc-version'&&e.id===identities[agent]),agent+' log row did not flash')
 }
 assert(longest<15000,'Too long between visible changes: '+longest+' ms')
 await q('.sc-source').click()
 await q('.sc-sources [data-act=agent]').waitFor({state:'visible'})
 await p.setViewportSize({width:900,height:900})
 await p.screenshot({path:join(root,'agent-preview-900x900.png')})
 assert.deepEqual(errors,['Star counter test'])
 console.log('Passed live preview, 3 ships, clips, montage, demo controls, focus geometry, cursors, play mode, log review, CSS swap, errors and subfolder switch. Longest visible gap:',longest,'ms.')
}
