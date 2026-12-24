import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {codexRPC} from '../adapters/studio-rpc.mjs'

async function connected(t,callbacks={}){
  const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough()})
  const sent=[], errors=[]
  const send=message=>child.stdout.write(JSON.stringify(message)+'\r\n')
  child.stdin.on('data',bytes=>sent.push(JSON.parse(bytes.toString())))
  const rpc=codexRPC({
    ...callbacks,onDisconnect:error=>errors.push(error),
    isolation:()=>({args:[],env:{}}),program:()=>'codex',
    spawnImpl:(_exe,args,options)=>{
      assert.deepEqual(args,['app-server','--stdio'])
      assert.equal(options.shell,false)
      assert.equal(options.stdio[2],'ignore')
      return child
    }
  })
  t.after(()=>rpc.close())
  const startup=rpc.start()
  assert.equal(sent[0].method,'initialize')
  send({id:sent[0].id,result:{userAgent:'test'}})
  await startup
  assert.deepEqual(sent[1],{method:'initialized'})
  return {rpc,child,send,sent,errors}
}

test('worker subscription rejoins without changing settings and reads only the latest turn',async t=>{
  const {rpc,send,sent}=await connected(t)
  const pending=rpc.followWorker('child')
  const resume=sent.at(-1)
  assert.equal(resume.method,'thread/resume')
  assert.deepEqual(resume.params,{threadId:'child',excludeTurns:true})
  send({id:resume.id,result:{thread:{id:'child'}}})
  await new Promise(resolve=>setImmediate(resolve))
  const list=sent.at(-1)
  assert.equal(list.method,'thread/turns/list')
  assert.deepEqual(list.params,{threadId:'child',limit:1,sortDirection:'desc',itemsView:'full'})
  const turn={id:'latest',items:[{type:'fileChange',id:'patch'}]}
  send({id:list.id,result:{data:[turn]}})
  assert.deepEqual(await pending,turn)
  assert(!sent.some(m=>m.method==='turn/start'))
})

test('Codex stdio routes interleaved replies, server requests and stream events',async t=>{
  const messages=[]
  const {rpc,send,sent,errors}=await connected(t,{
    onNotification:(...args)=>messages.push(args),
    onRequest:(id,method,params)=>rpc.reply(id,{decision:'decline'})
  })
  const a=rpc.call('account/read'), b=rpc.call('model/list')
  send({id:sent[3].id,result:{data:[]}})
  send({id:0,method:'item/commandExecution/requestApproval',params:{}})
  send({method:'item/agentMessage/delta',params:{delta:'hey'}})
  send({id:sent[2].id,result:{account:null}})
  assert.deepEqual(await a,{account:null})
  assert.deepEqual(await b,{data:[]})
  assert.deepEqual(sent.at(-1),{id:0,result:{decision:'decline'}})
  assert.deepEqual(messages,[['item/agentMessage/delta',{delta:'hey'}]])
  rpc.close()
  assert.deepEqual(errors,[])
})

test('Codex stdio rejects unknown requests, times out calls, and closes pending calls once',async t=>{
  const {rpc,child,send,sent,errors}=await connected(t)
  send({id:'unknown',method:'missing'})
  assert.equal(sent.at(-1).error.code,-32601)
  const late=rpc.call('model/list',{},15)
  await assert.rejects(late,/timed out/)
  send({id:sent.at(-1).id,result:{data:[]}})
  const denied=rpc.call('test')
  send({id:sent.at(-1).id,error:{code:42,message:'API_KEY=sk-testdummytest'}})
  await assert.rejects(denied,e=>e.code===42 && e.message.includes('[REDACTED]'))
  const pending=rpc.call('account/read')
  child.emit('exit',1)
  child.stdout.end()
  await assert.rejects(pending,/Lost connection/)
  await assert.rejects(rpc.call('test'),/not connected/)
  assert.equal(errors.length,1)
})

test('Codex runs without Orca session variables or Orca skills',async t=>{
  const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {codexIsolation}=await import('../adapters/studio-rpc.mjs')
  const home=mkdtempSync(join(tmpdir(),'streamcode-home-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  for(const name of ['orca-cli','orchestration','imagegen']){
    mkdirSync(join(home,'.agents','skills',name),{recursive:true})
    writeFileSync(join(home,'.agents','skills',name,'SKILL.md'),'---\nname: '+name+'\n---\n')
  }
  const {args,env}=codexIsolation({PATH:'/bin',ORCA_AGENT_SESSION_ID:'x',orca_pairing_code:'y'},home)
  assert.deepEqual(env,{PATH:'/bin'})
  assert.equal(args[0],'-c')
  assert.match(args[1],/^skills\.config=\[/)
  assert.ok(args[1].includes(JSON.stringify(join(home,'.agents','skills','orca-cli','SKILL.md'))))
  assert.ok(args[1].includes('orchestration'))
  assert.ok(!args[1].includes('imagegen'))
  const preview=codexIsolation({},join(home,'missing')).args
  assert.deepEqual(preview.filter((_,i)=>i%2===0),['-c','-c','-c'])
  const [command,list,approval]=preview.filter((_,i)=>i%2===1)
  assert.match(command,/^mcp_servers\.larp_preview\.command=/)
  assert.match(list,/^mcp_servers\.larp_preview\.args=/)
  assert.ok(list.includes('preview-mcp.mjs'))
  assert.equal(approval,'mcp_servers.larp_preview.default_tools_approval_mode="approve"')
})
