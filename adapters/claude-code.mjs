import {execFile} from 'node:child_process'
import {accessSync,constants,mkdtempSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {homedir,tmpdir} from 'node:os'
import {delimiter,isAbsolute,join} from 'node:path'
import {promisify} from 'node:util'

const run=promisify(execFile)
const quote=value=>"'"+value.replaceAll("'","'\"'\"'")+"'"

export function claudeBinary(env=process.env,userHome=homedir()){
 const folders=[join(userHome,'.local','bin'),...(env.PATH||'').split(delimiter)]
 const binary=folders.filter(isAbsolute).map(folder=>join(folder,'claude')).find(file=>{
  try{
   accessSync(file,constants.X_OK)
   return statSync(file).isFile()
  }catch{return false}
 })
 if(!binary)throw Error('Install the Claude Code CLI from Anthropic, then try again.')
 return binary
}

export async function openClaudeCode(project,{env=process.env,userHome=homedir(),open=script=>
 run('/usr/bin/open',['-b','com.apple.Terminal',script],{timeout:10000})}={}){
 const binary=claudeBinary(env,userHome)
 const directory=mkdtempSync(join(tmpdir(),'stream-code-claude-'))
 const script=join(directory,'Claude Code.command')
 try{
  // Terminal provides the TTY and runs the published CLI with its own sign-in.
  writeFileSync(script,[
   '#!/bin/sh',
   '/bin/rm -f "$0"',
   '/bin/rmdir "${0%/*}"',
   'cd '+quote(project)+' || exit 1',
   'exec '+quote(binary),
   ''
  ].join('\n'),{mode:0o700})
  await open(script)
 }catch{
  rmSync(directory,{recursive:true,force:true})
  throw Error('Could not open Claude Code in Terminal.')
 }
}

// Claude owns account credentials. Check the CLI's resolved billing method
// before a turn so a configured API key cannot silently bill the user.
export async function claudeSubscription(binary){
 let status
 try{
  const {stdout}=await run(binary,['auth','status','--json'],{timeout:6000})
  status=JSON.parse(stdout)
 }catch{}
 if(!status?.loggedIn||status.authMethod!=='claude.ai')
  throw Error('Sign in to Claude Code with your Claude subscription, then try again.')
}
