import test from 'node:test';
import assert from 'node:assert/strict';
import {scaleMark,handleMessage,parseMessage,videoRect} from '../player/relay.mjs';

const vid={videoWidth:100,videoHeight:50};
const bounds={left:0,top:0,width:200,height:200};
const canvas={width:400,height:400};

test('contains the video inside its bounds',()=>{
  assert.deepEqual(videoRect(vid,{left:10,top:20,width:200,height:200}),{left:10,top:70,width:200,height:100});
});
test('scales a full-viewport mark to the letterboxed video area in backing pixels',()=>{
  // 2:1 video in a square 200px box -> 200x100 CSS at top 50; backing is 2x the CSS box.
  assert.deepEqual(scaleMark({x:0,y:0,w:100,h:50,vw:100,vh:50},vid,bounds,400,400),{x:0,y:100,w:400,h:200});
});
test('uses the Unreal viewport size, not the video size',()=>{
  assert.deepEqual(scaleMark({x:640,y:360,w:320,h:180,vw:1280,vh:720},{videoWidth:1280,videoHeight:720},{left:0,top:0,width:640,height:360},1280,720),{x:640,y:360,w:320,h:180});
});
test('parses strings and rejects junk',()=>{
  assert.deepEqual(parseMessage('{"type":"unmark","name":"a"}'),{type:'unmark',name:'a'});
  assert.equal(parseMessage('not json'),null);
  assert.equal(parseMessage('3'),null);
  assert.equal(handleMessage('nope',{},canvas,vid,bounds),null);
});
test('mark and unmark call streamcode.mark',()=>{
  const calls=[];const api={mark:(...a)=>calls.push(a)};
  assert.equal(handleMessage(JSON.stringify({type:'mark',name:'player',x:0,y:0,w:100,h:50,vw:100,vh:50,shape:'outline'}),api,canvas,vid,bounds),'mark');
  assert.equal(handleMessage({type:'unmark',name:'player'},api,canvas,vid,bounds),'unmark');
  assert.deepEqual(calls,[['player',{x:0,y:100,w:400,h:200},canvas,'outline'],['player',null]]);
});
test('marks are skipped until video, layout and message are usable',()=>{
  const calls=[];const api={mark:(...a)=>calls.push(a)};
  const m={type:'mark',name:'a',x:0,y:0,w:1,h:1,vw:100,vh:50};
  assert.equal(handleMessage(m,api,canvas,{videoWidth:0,videoHeight:0},bounds),null);
  assert.equal(handleMessage(m,api,canvas,vid,{left:0,top:0,width:0,height:0}),null);
  assert.equal(handleMessage({...m,vw:0},api,canvas,vid,bounds),null);
  assert.equal(handleMessage({...m,x:'1'},api,canvas,vid,bounds),null);
  assert.equal(handleMessage({type:'unmark'},api,canvas,vid,bounds),null);
  assert.deepEqual(calls,[]);
});
test('error and demo messages are handled',()=>{
  const logs=[],events=[];globalThis.ErrorEvent??=class extends Event{constructor(type,init){super(type);this.message=init.message}};
  globalThis.window=new EventTarget();window.addEventListener('streamcode:unreal-demo',e=>events.push(e.detail));window.addEventListener('error',e=>logs.push(e.message));
  assert.equal(handleMessage({type:'error',message:'bad'},{},canvas,vid,bounds),'error');
  assert.equal(handleMessage({type:'demo',on:false},{},canvas,vid,bounds),'demo');
  assert.deepEqual(logs,['bad']);
  assert.deepEqual(events,[{demo:false}]);
});
