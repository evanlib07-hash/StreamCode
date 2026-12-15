// Pilot times are absolute seconds. Cut times exclude the handles.
export const shots={
 crew:{bars:7,game:'racer',edits:[
  // Match cuts across working builds. Restoring a different immutable
  // snapshot for each cut avoids showing a navigation between edits.
  {from:-75,snapshot:132.1,start:164,roll:1.7,events:[[.36,169.65],[1.65,175.45],[2.32,175.65]]},
  {from:232,snapshot:180,start:169,roll:1.5,events:[[-1.3,175.6],[0,179.61],[.56,181.34],[1.22,182.22],[2.25,183.71],[3.28,185.36]]},
  {from:465,snapshot:194,start:179.6,roll:1.9,events:[[-1.4,182.33],[-.95,183.7],[-.4,189.7],[0,193.1],[.67,195.63],[1.79,200.88],[2.43,201.38]]},
  {from:639,snapshot:361,start:336,roll:4.6,events:[[-2.5,343.8],[-1.6,347.52],[-1,350.23],[-.5,353.31],[0,360.68],[.62,362.51],[1.32,363.58],[2.35,366.77]]}
 ]},
 pitch:{bars:3,game:'berry',edits:[
  {from:-75,snapshot:212.1,start:196.4,roll:2.56,events:[[-1.5,202.4],[.16,203.6],[1.67,209.1],[2.5,212.12]]},
  {from:183,snapshot:473.5,start:473.5,roll:.06,events:[[.94,479.4],[2.26,489.14],[3.62,495.2]]}
 ]},
 stats:{bars:3,game:'berry',snapshot:298,start:323,roll:2.15,
  events:[[-1.65,324.9],[.48,325.6],[.97,331.6],[1.94,336.2],[2.42,336.7],[3.39,338.3],[4.35,340.4],[5.32,341.9]]},
 styles:{bars:3,game:'berry',snapshot:212.2,start:192,roll:.55,
  events:[[-1.45,193.4],[-.6,196.4],[.1,202.5],[.65,203.55],[1.9,207.45],[3.2,209.1],[4.33,212.25],[5.4,213.6]]},
 'full-talk':{bars:4,game:'racer',snapshot:132.1,start:161,mode:'Full talk',voice:true,roll:.35,
  events:[[2.25,163.4],[3.02,169.6],[4.02,175.45],[4.93,175.65],[6.75,178.95]]},
 control:{bars:4,game:'berry',snapshot:144.4,start:2.75,mode:'Full talk',roll:.3,
  events:[[1.23,4.95],[1.64,8.3],[2.1,11.31],[2.74,17.9],[3.54,22.1],[4.39,26.91],[5.12,34.5],[5.86,144.4],[6.95,147.9],[7.75,164.3]]},
 'cold-open':{bars:2,game:'racer',snapshot:183,start:169,roll:1.3,
  events:[[-1.9,175.68],[-1.7,179.62],[-1.1,182.04],[.35,183.66],[1.55,184.75],[2.87,185.34],[4.3,189.4]]},
 play:{bars:3,game:'racer',snapshot:407,start:390,roll:3.25,
  events:[[-1.6,392],[.45,400],[1.6,406.8],[2,407.5]]}
}

export async function interact(tape,id,frame,take){
 const {p}=tape
 if(id==='full-talk'){
  if(frame===42)await p.keyboard.press('F8')
  if(frame===96)await p.locator('.ft-private').filter({hasText:'Listening'}).waitFor()
  if(frame===134)await p.keyboard.press('Escape')
 }
 if(id==='styles'){
  if(frame===42||frame===164)await p.locator('.lc-style').click()
  if(frame===83||frame===207)await p.getByRole('menuitemradio',{name:frame===83?'Arcade':'Broadcast'}).click()
  if(frame===290)await p.locator('.lc-safe').hover()
 }
 if(id==='control'){
  // The only added graphic is a pointer. All hit areas come from Studio.
  if(frame===-70){
   const box=await p.locator('#swarmHard').boundingBox()
   if(!box)throw Error('Swarm hard hidden')
   tape.target=[box.x+box.width*.73,box.y+box.height*.64]
   await p.evaluate(()=>{
    const pointer=document.createElement('div')
    pointer.id='capture-pointer'
    pointer.style.cssText='position:fixed;top:0;left:0;z-index:9999;pointer-events:none;filter:drop-shadow(0 1px 3px #000a);transform-origin:top left'
    pointer.innerHTML='<svg width="22" height="27" viewBox="0 0 22 27"><path d="M2 2L3 22L8 17L12 25L16 23L12 15L20 14Z" fill="white" stroke="#141618" stroke-linejoin="round" stroke-width="1.5"/></svg>'
    document.body.append(pointer)
   })
  }
  if(frame>=-70&&frame<=97){
   const r=Math.max(0,Math.min(1,(frame+12)/55))
   const amount=1-r*r*(3-2*r)
   const [x,y]=tape.target
   const left=x-260*amount,top=y+134*amount
   await p.mouse.move(left,top)
   await p.evaluate(([left,top,frame])=>{
    const cursor=document.getElementById('capture-pointer')
    cursor.style.transform='translate('+(left-2)+'px,'+(top-2)+'px) scale('+(frame>=55&&frame<=61 ? .82 : 1)+')'
    cursor.style.opacity=String(Math.min(1,(97-frame)/22))
   },[left,top,frame])
  }
  if(frame===55)await p.mouse.down()
  if(frame===61)await p.mouse.up()
  if(frame===407)await p.locator('.ft-main').click()
 }
 if(id==='play'){
  if(frame===112){
   await p.mouse.click(970,475)
   await p.keyboard.down(take===1?'KeyW':'KeyS')
  }
  if(frame===127&&take!==1){
   await p.keyboard.up('KeyS')
   await p.keyboard.down('KeyW')
  }
  if(frame>=118){
   if((frame-118)%49===0)await p.keyboard.down('KeyA')
   if((frame-118)%49===7)await p.keyboard.up('KeyA')
  }
 }
}
