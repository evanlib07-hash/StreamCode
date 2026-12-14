// Run before serialization, including replay. Never send the raw logs to a page.
export function redact(value) {
  return String(value)
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,'[REDACTED]')
    .replace(/\b(?:sk-(?:ant-|proj-)?|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|AIza)[\w.-]{6,}/gi,'[REDACTED]')
    .replace(/(https?:\/\/)[^/\s@]+@/gi,'$1[REDACTED]@')
    .replace(/(\b(?:bearer|(?:[\w-]*[_-])?(?:api[_ -]?key|token|secret|password|authorization))\b["']?\s*(?:[:=]\s*)?["']?)(?:bearer\s+)?[^\s"'&,;]{4,}/gi,'$1[REDACTED]')
    .replace(/(?:[A-Za-z0-9_+=/-]{38,})/g,'[REDACTED]')
}
export function safe(obj) {
  return JSON.parse(JSON.stringify(obj, (k,v)=> typeof v==='string' ? redact(v) : v))
}
export function makeMeter() {
  const all={input:0,output:0,cost:0}, units=new Map(), ids=new Map()
  return raw=>{
    const e=safe(raw)
    if(e.kind==='spawn') ids.set(e.id,{id:e.id,name:e.name,parent:e.parent,role:e.role,color:e.color})
    if(['finish','crash','handoff'].includes(e.kind)) Object.assign(e,ids.get(e.id))
    if(e.kind==='usage'){
      if(!units.has(e.id)) units.set(e.id,{input:0,output:0,cost:0})
      const a=units.get(e.id)
      for(const k in all) {a[k]+=e[k];all[k]+=e[k]}
      e.total={...all};e.agent={...a}
    }
    return e
  }
}
export const meter=events=>events.map(makeMeter())
