import test from 'node:test'; import assert from 'node:assert/strict';
import {scaleMark,handleMessage} from '../player/relay.mjs';
test('scales viewport marks to video backing pixels',()=>assert.deepEqual(scaleMark({x:10,y:20,w:30,h:40,vw:100,vh:100},{width:200,height:300}),{x:20,y:60,w:60,h:120}));
test('relays mark message',()=>{let got;handleMessage({type:'mark',name:'ship',x:1,y:2,w:3,h:4,vw:10,vh:10,shape:'box'},{mark:(...a)=>got=a},{width:20,height:30});assert.equal(got[0],'ship');assert.deepEqual(got[1],{x:2,y:6,w:6,h:12});});
