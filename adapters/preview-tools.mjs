import {previewStart,previewScreenshot,previewErrors,previewReload,previewShip} from './preview.mjs'
import {videoLook,maxLooks} from './video-look.mjs'
import {engineHint} from './engines.mjs'
import {focusTarget,previewText,wholePage} from './preview-shapes.mjs'

const object=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const number={type:'number'},size={type:'number',exclusiveMinimum:0}
const url={type:'string',description:'Local HTTP URL. Defaults to the running preview.'}
const note={type:'string',minLength:1,maxLength:80,description:'A short visible change, such as “Twin moons rise”.'}
const step={...note,maxLength:40,description:'Start with a verb and name the feature, e.g. “Animating coin spin”. No file paths.'}
const target={
  selector:{type:'string',minLength:1,maxLength:500,description:'CSS selector, 2d:coin for a sprite, or 3d:player for a projected mark or mesh. Names use 1–64 letters, digits, underscores, hyphens or dots (no leading dot).'},
  style:{type:'string',enum:['auto','box','outline'],default:'auto',description:'Let the preview choose a tight box or silhouette, or force a style.'},
  rect:{...object({x:number,y:number,w:size,h:size},['x','y','w','h']),description:'Canvas area in page CSS pixels.'}
}
const focus={...object(target),oneOf:[{required:['selector']},{required:['rect']}]}
const tools=[
  {name:'preview_start',description:'Call before writing features. Serve the exact absolute project folder on 127.0.0.1 and show it in Main. Use a fresh named subfolder for a new project. For a Unity, Godot or Unreal project pass its root: the preview serves its web build and the result names the engine and build command. Ship the first visible part within two minutes.',
   inputSchema:object({dir:{type:'string'},port:{type:'integer',minimum:1024,maximum:65535}},['dir'])},
  {name:'preview_focus',description:'Before each small edit, name the step and point your avatar at that specific object. Never target the whole canvas, body or html. Use 2d:coin for window.streamcode.outline, 3d:player for window.streamcode.three.outline or window.streamcode.mark.',
   inputSchema:{...object({note:step,...target},['note']),oneOf:focus.oneOf}},
  {name:'preview_ship',description:'Publish one small visible change to the Main timeline with a note, screenshot, 3–5 second demo clip and errors. Extend the demo for each change. Each worker ships its own parts every 1–2 minutes. Fix reported errors before continuing.',
   inputSchema:object({note,focus},['note'])},
  {name:'preview_test',description:'Mark your own test pass. Start with a short step like “Testing the double jump”, then stop as soon as the player can take over.',
   inputSchema:object({action:{type:'string',enum:['start','stop']},note:step},['action'])},
  {name:'preview_screenshot',description:'Inspect the page between ships. This check updates your thumbnail without adding a version.',
   inputSchema:object({note,url,width:size,height:size,waitMs:{type:'number',minimum:0}})},
  {name:'preview_errors',description:'Inspect errors and console output. Run before the lead’s final integration ship.',
   inputSchema:object({url})},
  {name:'preview_reload',description:'Explicitly refresh the preview if needed. File edits already update live.',
   inputSchema:object({})},
  {name:'video_look',description:'Watch a video the user attached. Returns still images from any part of the original recording. Scan the whole clip first, then look again with a narrow from/to range to follow motion or read detail. Up to 4 moments return at higher resolution.',
   inputSchema:object({clip:{type:'string',description:'Video ID from the prompt.'},from:{type:'number',minimum:0,description:'Start in seconds. Defaults to the beginning.'},
    to:{type:'number',minimum:0,description:'End in seconds. Defaults to the end.'},count:{type:'integer',minimum:1,maximum:maxLooks,default:6,description:'Evenly spaced moments between from and to.'}},['clip'])}
]

function result(value,description=value,data){
  const content=[{type:'text',text:JSON.stringify(description)}]
  if(data)content.push({type:'image',data,mimeType:'image/png'})
  return {structuredContent:value,content}
}
// One set of tools per client. Codex launches them over stdio and Claude Code
// calls them in this process, so each keeps its own current preview.
export function previewTools(){
  let last
  function runningURL(){
    if(!last?.server.listening)throw Error('Call preview_start first.')
    return last.url
  }
  async function call(name,args={}){
    if(name==='preview_start'){
      last=await previewStart(args.dir,args.port)
      const {url,dir,stopKey,engine}=last
      const info={url,dir,engine:engine.engine,...(engine.engine!=='web'&&{build:engine.player||engine.build,hint:engineHint(engine)})}
      // The stop key travels only in the structured result for Studio.
      return result({...info,stopKey},info)
    }
    if(name==='video_look'){
      const {duration,looks}=await videoLook(args)
      return {structuredContent:{duration,times:looks.map(look=>look.time)},content:[
        {type:'text',text:'Video length: '+duration+' seconds'},
        ...looks.flatMap(({time,data})=>[{type:'text',text:'At '+time+' seconds'},{type:'image',data,mimeType:'image/jpeg'}])
      ]}
    }
    const note=previewText(args.note)
    if(name==='preview_test'){
      if(!['start','stop'].includes(args.action))throw Error('Choose start or stop.')
      if((args.action==='start'&&!note)||(args.note!==undefined&&(!note||Array.from(args.note).length>40)))
        throw Error('Start with a short testing note of up to 40 characters.')
      return result({action:args.action,note})
    }
    if(name==='preview_focus'&&(!note||Array.from(args.note).length>40||!/\p{L}/u.test(note)||/^(?:working|joining)[\s.…]*$/i.test(note)))
      throw Error('Name the step in a verb phrase of up to 40 characters, e.g. “Tuning the jump”.')
    if(name==='preview_focus'||name==='preview_ship'){
      if(!note)throw Error('A short note is required.')
      const target=focusTarget(name==='preview_focus'?args:args.focus)
      if(!target&&(name==='preview_focus'||args.focus!==undefined))throw Error('Supply one selector or positive rect. Optional style must be auto, box or outline.')
      if(wholePage(target))throw Error('That selector outlines the whole page. Point at the specific part you are changing with a selector, a named mark such as "3d:player", or a rect {x,y,w,h} in page CSS pixels around that object.')
      if(name==='preview_focus')return result({note,...target})
      const {data,...version}=await previewShip(runningURL())
      const info={...version,note,...(target&&{focus:target})}
      return result(info,info,data)
    }
    if(name==='preview_screenshot'){
      const {data,...shot}=await previewScreenshot(args.url||runningURL(),args)
      const info={...shot,note}
      return result(info,info,data)
    }
    if(name==='preview_errors')return result(await previewErrors(args.url||runningURL()))
    if(name==='preview_reload')return result(previewReload(runningURL()))
    throw Error('Unknown tool: '+name)
  }
  return async function answer(request){
    if(request?.id==null)return
    const reply={jsonrpc:'2.0',id:request.id}
    if(request.method==='initialize'){
      reply.result={protocolVersion:'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'larp_preview',version:'1.1.0'}}
    }else if(request.method==='tools/list')reply.result={tools}
    else if(request.method==='tools/call'){
      try{reply.result=await call(request.params.name,request.params.arguments)}
      catch(error){reply.result={isError:true,content:[{type:'text',text:error.message}]}}
    }else reply.error={code:-32601,message:'Unsupported request'}
    return reply
  }
}
