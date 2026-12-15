import test from 'node:test'
import assert from 'node:assert/strict'
import {findPrivate,hasPrivate,hidePrivate} from '../shared/private.js'

// Only synthetic examples. Mark the expected range with brackets here so a
// near miss (part of a secret or the surrounding code) fails the test.
const hidden=[
 ['API key','🔑 «sk-proj-StageOnly88A1b2c3D4».'],
 ['API key','key: «sk-ant-demo123456789»'],
 ['API key','Use «ghp_unitTest_Fake0123» please'],
 ['API key','api_key="«sk-test_ABC123»"'],
 ['API key','"apiKey": "«fake only»"'],
 ['API key','OPENAI_API_KEY=«fakeValue»'],
 ['API key','«sk_test_1234567890»'],
 ['token','Authorization: Bearer «fakeShortToken»'],
 ['token','«eyJhbGciOiJub25lIn0.eyJzdWIiOiJ0ZXN0In0.notASignature»'],
 ['key','generated «ABCdefGhI12jKl34mNo56789PqrstUvWXYz»'],
 ['private key','start «-----BEGIN EC PRIVATE KEY-----\ntest only\n-----END EC PRIVATE KEY-----» end'],
 ['private key','start «-----BEGIN OPENSSH PRIVATE KEY-----\ntest only»'],
 ['password','https://demo:«fake%20value!»@example.org/download'],
 ['password','POSTGRES_PASSWORD=«only-for-testing»'],
 ['password','"password": "«these are fake words»"'],
 ['password','password="«escaped \\"quote\\" here»"'],
 ['password','pwd=«aa»'],
 ['password','passphrase is "«test phrase»"'],
 ['secret','client_secret: «exampleFakeOnly»'],
 ['secret','?token=«fake1234»&q=1'],
 ['secret','token=«9fd0702c-a65a-4cca-9DD0-8801AA525a25»'],
 ['email','Send it to «test+tag@pilot.example.test».'],
 ['email','mailto:«demo@example.test»'],
 ['email','https://example.test/users/«demo@example.test»?ref=123'],
 ['email','https://example.test/address/«demo%40example.test»'],
 ['email','https://example.test/?q=«demo%2Btest%40example.test»&b=2'],
 ['email','📬 «demo@123.example.test»'],
 ['card number','card «4242 4242 4242 4242»'],
 ['card number','number: «4111-1111-1111-1111».'],
 ['card number','«378282246310005»'],
 ['security code','"CVV": "«123»"'],
 ['security code','cvc2=«0212»'],
 ['security code','security code is «909»'],
 ['bank account','«GB82 WEST 1234 5698 7654 32» and currency'],
 ['bank account','«gb82west12345698765432»'],
 ['bank account','«DE89 3704 0044 0532 0130 00»'],
 ['bank account','bank account # «123456789»'],
 ['bank account','"account_number": "«1234 5678 91»"'],
 ['bank account','routing number: «123456789»'],
 ['bank account','acct no. «0987654321»'],
 ['SSN','«123-45-6789»'],
 ['phone number','Reach «(202) 555-0147».'],
 ['phone number','Call «+1 202-555-0147»'],
 ['phone number','Call «+442079460000»'],
 ['IP address','http://«203.0.113.42»:8080/'],
 ['IP address','ssh://test@«192.0.2.1»'],
 ['IP address','«10.0.0.1»'],
 ['IP address','ip=«1.2.3.4»'],
 ['IP address','«8.8.8.8»'],
 ['IP address','http://[«2001:db8::42»]:443'],
 ['IP address','«fe80::1234:4567»%en0'],
 ['IP address','«2001:0db8:0000:0000:0000:0000:0000:1234»'],
 ['IP address','«2001:db8::»'],
 ['IP address','«::ffff:192.0.2.12»'],
 ['username','/home/«pilot»/some/file.js'],
 ['username','/Users/«Pilot Example»/Projects'],
 ['username','C:\\Users\\«Pilot Example»\\file.js'],
 ['username','"C:\\Users\\«Pilot Example»"'],
 ['username','C:\\\\Users\\\\«pilot»\\\\file.js'],
 ['username','C:/users/«demo»/src/main.js'],
]
test('private values return exact UTF-16 ranges without eating adjacent code',()=>{
 for(const [kind,marked] of hidden){
  const start=marked.indexOf('«'),end=marked.indexOf('»')-1
  const text=marked.replace(/[«»]/g,'')
  for(const partial of [false,true]){
   assert.deepEqual(findPrivate(text,{partial}),[{start,end,kind}],text)
   assert.equal(hidePrivate(text,undefined,{partial}),text.slice(0,start)+'['+kind+' hidden]'+text.slice(end),text)
  }
  assert.equal(hasPrivate(text),true)
 }
})

const visible=[
 '',null,undefined,'ordinary prose','1.2.3.4','version 12.11.123.4','release: 2.10.20.30',
 'v2.3.4.5','pkg@1.2.3','@scope/pkg@1.2.3','pkg@10.20.30.40','npm_config_cache',
 'http://localhost:5173','http://127.0.0.1:4174/','127.0.0.25','http://[::1]/',
 'http://[0:0:0:0:0:0:0:1]:7000/','::ffff:127.0.0.1','0.0.0.0','::',
 'not 300.300.1.1','12:34:56','a:hover','::before','2026-12-15',
 '#aaa','#ff3366aa','0123456789abcdef0123456789abcdef01234567',
 '9fd0702c-a65a-4cca-9DD0-8801AA525a25','ABCDEF01-FABC-1234-5678-ABCDEF012345',
 'password = process.env.PASSWORD','API_KEY=<your-key>','apiKey: import.meta.env.VITE_API_KEY',
 'token = os.environ["TOKEN"]','secret = $MY_SECRET','password = "YOUR_PASSWORD"',
 'Authorization: Bearer <your-key>','API key hidden','email hidden',
 '/Users/Shared/file.txt','C:\\Users\\Public\\file.txt','C:\\Users\\%USERNAME%\\AppData',
 '4111 1111 1111 1112','0000-0000-0000-0000','GB82 WEST 1234 5698 7654 33','cvv: 12345',
]
test('ordinary code, placeholders, loopback, invalid numbers and version strings stay visible',()=>{
 for(const text of visible)for(const partial of [false,true]){
  assert.deepEqual(findPrivate(text,{partial}),[],String(text))
  assert.equal(hidePrivate(text,undefined,{partial}),String(text??''))
 }
})

test('growing keys and email tails remain covered as each token arrives',()=>{
 for(const [value,at,kind] of [
  ['sk-proj-StageOnly88A1b2c3D4',3,'API key'],
  ['demo@example.test',5,'email'],
  ['demo@sub.example.test',5,'email'],
  ['demo%40example.test',7,'email'],
 ]){
  for(let end=at;end<=value.length;end++){
   const text='🌟 '+value.slice(0,end)
   // A period after an already complete TLD is sentence punctuation.
   const stop=text.endsWith('.example.')?text.length-1:text.length
   assert.deepEqual(findPrivate(text,{partial:true}),[{start:3,end:stop,kind}],text)
   assert.equal(hasPrivate(text,{partial:true}),true)
  }
 }
 assert.deepEqual(findPrivate('demo@'),[])
 assert.equal(hidePrivate('password: "two words',undefined,{partial:true}),'password: "[password hidden]')
})

test('overlaps merge, independent values remain separate, custom labels work',()=>{
 const text='To: a@example.test, api_key=sk-proj-OnlyADemoA1b2C3d4E5f6G7h8I9j0K, IP 192.0.2.13.'
 assert.equal(hidePrivate(text,kind=>'<'+kind+'>'),'To: <email>, api_key=<API key>, IP <IP address>.')
 assert.equal(hidePrivate('4242 4242 4242 4242 123'),'[card number hidden] [security code hidden]')
})

test('large tokens and ordinary long chats scan without quadratic tail searches',()=>{
 const long='x'.repeat(100_000)+'\n'+'const x = colors.red\n'.repeat(5000)
 const start=performance.now()
 assert.deepEqual(findPrivate(long,{partial:true}),[])
 assert.ok(performance.now()-start<2000,'long scan exceeded the regression budget')
})
