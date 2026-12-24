import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');
function bridge(extra={}){
 const lib={},calls=[],marks=[],errors=[],listeners={};
 const window={addEventListener:(n,f)=>listeners[n]=f,dispatchEvent:e=>errors.push(e.message),streamcode:{visible:true,pixelRatio:1.5,mark:(...x)=>marks.push(x)},...extra};
 const context={mergeInto:(a,b)=>Object.assign(a,b),LibraryManager:{library:lib},UTF8ToString:x=>x,location:{search:extra.search||''},URLSearchParams,window,
  ErrorEvent:class{constructor(type,init){Object.assign(this,init)}},document:{getElementById:()=>({width:800,height:600})},Module:{SendMessage:(...a)=>calls.push(a.slice(1))}};
 vm.runInNewContext(read('../Runtime/Plugins/WebGL/StreamCode.jslib'),context);
 return {lib,calls,marks,errors,listeners,window,Module:context.Module};
}
test('jslib converts bottom-left screen coordinates to backing canvas top-left',()=>{
 const {lib,marks}=bridge();
 lib.SC_Mark('hero',10,20,30,40,'ellipse'); assert.deepStrictEqual({...marks[0][1]},{x:10,y:540,w:30,h:40});
});
test('demo starts and stops through the page hook',()=>{
 const {lib,calls,window}=bridge(); lib.SC_Init('StreamCodeBridge');
 assert.deepEqual(calls,[['Viewport','1|1.5']]);
 const stop=window.streamcodeDemo(); stop();
 assert.deepEqual(calls.slice(1),[['Demo','1'],['Input','1']]);
});
test('a demo requested while Unity loads reaches the game once it is ready',()=>{
 let ready=0;
 const page={demo:true,send:null,ready:()=>ready++},{lib,calls}=bridge({streamcodeUnity:page});
 lib.SC_Init('StreamCodeBridge');
 assert.deepEqual(calls.at(-1),['Demo','1']); assert.equal(ready,1); assert.equal(typeof page.send,'function');
 const direct=bridge({search:'?demo=1'}); direct.lib.SC_Init('StreamCodeBridge');
 assert.deepEqual(direct.calls.at(-1),['Demo','1']);
});
test('viewport changes reach Unity once and update its pixel ratio',()=>{
 const {lib,calls,listeners,window,Module}=bridge(); lib.SC_Init('StreamCodeBridge');
 window.streamcode.visible=false; window.streamcode.pixelRatio=1;
 listeners['streamcode:viewport'](); listeners['streamcode:viewport']();
 assert.deepEqual(calls,[['Viewport','1|1.5'],['Viewport','0|1']]); assert.equal(Module.devicePixelRatio,1);
});
test('errors and exceptions are reported once, warnings are not',()=>{
 const {lib,errors}=bridge();
 for(const type of [0,0,2,3])lib.SC_Log('boom','at A',type);
 lib.SC_Log('null ref','at B',4);
 assert.deepEqual(errors,['boom\nat A','null ref\nat B']);
});
test('every packaged file has a unique Unity GUID',()=>{
 // Unity ignores files without a .meta in packages installed from Git.
 const root=new URL('..',import.meta.url),seen=new Set();
 for(const entry of fs.readdirSync(root,{recursive:true})){
  if(entry.endsWith('.meta')||entry.includes('.DS_Store'))continue;
  const guid=/^guid: ([0-9a-f]{32})$/m.exec(fs.readFileSync(new URL(entry.replaceAll('\\','/')+'.meta',root),'utf8'))?.[1];
  assert(guid&&!seen.has(guid),entry); seen.add(guid);
 }
});
