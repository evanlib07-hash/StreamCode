import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ideaQueue,ircMessage} from '../public/studio/ideas.js'

test('only channel PRIVMSG is eligible for a Twitch idea',()=>{
 const chat=line=>ircMessage(line,'studio')
 for(const line of [':other!other@example PRIVMSG #wrong :!idea one',':admin NOTICE #studio :!idea two','PING :!idea three',':guest!guest@test PRIVMSG #studio :!idea two\r\nJOIN #other'])assert.equal(chat(line),undefined)
 assert.deepEqual(chat('@tags=1 :view!view@example PRIVMSG #studio :!idea gold coins'),{id:'view',name:'view',owner:false,text:'!idea gold coins'})
 assert(chat(':studio!studio@example PRIVMSG #studio :!idea test').owner)
})

test('viewer limits, stable numbering, no duplicate or self votes, and queue cap',()=>{
 const q=ideaQueue(),send=(id,text,at=0)=>q.accept({id,name:id,text},at)
 assert(send('first','!idea green'))
 assert(!send('first','!idea repeated',14999))
 assert(send('first','!idea gold',15000))
 assert(!send('first','!vote 1',15001))
 assert(send('other','!vote 1'))
 assert(!send('other','!vote 2',1999))
 assert(send('other','!vote 2',2000))
 assert(!send('other','!vote 2',5000))
 assert.equal(q.entries.get(2).votes.size,1)
 q.entries.delete(1)
 assert(!send('third','!vote 1'))
 assert(!send('third','!vote -2'))
 for(let i=0;i<29;i++)assert(send('user'+i,'!idea color'+i))
 assert(!send('last','!idea one too many'))
 assert.equal(q.entries.size,30)
 assert.equal(q.entries.get(31).idea,'color28')
})

test('ideas filter common profanity, links, control characters, paths and secrets',()=>{
 const q=ideaQueue()
 for(const value of ['','\n!idea nope','fUck this','sh1t','wWw.example.com','click here https://x.co/a','example [.] com','x\u200by','http：//a.test','C:\\Users\\person','/home/name','sk-proj-MOCKMOCKTOKEN','127.0.0.1','abc '.repeat(44)+'green']){
  assert.equal(q.accept({id:'a',name:'viewer',text:'!idea '+value}),false,value)
 }
 assert(q.accept({id:'a',name:'person.example','text':'!idea '+'abc '.repeat(44)+'blue'}))
 assert.equal(q.entries.get(1).author,'Viewer')
 assert(q.accept({id:'b',owner:true,name:'private',text:'!idea Try this. Raise speed by 1.5'}))
 assert.equal(q.entries.get(2).author,'Host')
})
