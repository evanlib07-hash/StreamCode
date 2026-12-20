import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('jslib converts bottom-left screen coordinates to backing canvas top-left',()=>{
 let lib={}; let marks=[]; let context={mergeInto:(a,b)=>Object.assign(a,b),LibraryManager:{library:lib},UTF8ToString:x=>x,document:{getElementById:()=>({width:800,height:600,getBoundingClientRect:()=>({width:400,height:300})})},Module:{},window:{streamcode:{mark:(...x)=>marks.push(x)}}};
 vm.runInNewContext(fs.readFileSync(new URL('../Runtime/Plugins/WebGL/StreamCode.jslib',import.meta.url),'utf8'),context);
 lib.SC_Mark('hero',10,20,30,40,'ellipse'); assert.deepStrictEqual({...marks[0][1]},{x:10,y:540,w:30,h:40});
});
test('jslib registers a callable demo hook',()=>{
 let lib={}; let calls=[]; let listeners={}; let context={mergeInto:(a,b)=>Object.assign(a,b),LibraryManager:{library:lib},UTF8ToString:x=>x,location:{search:''},URLSearchParams,window:{addEventListener:(n,f)=>listeners[n]=f},Module:{SendMessage:(...a)=>calls.push(a)},setInterval:()=>{}};
 vm.runInNewContext(fs.readFileSync(new URL('../Runtime/Plugins/WebGL/StreamCode.jslib',import.meta.url),'utf8'),context); lib.SC_Init('StreamCodeBridge'); let stop=context.window.streamcodeDemo(); stop(); assert.equal(calls.length,2);
});
