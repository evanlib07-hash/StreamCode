import {redact} from '../shared/safe.js'

// Both the tool server and the event adapter receive untrusted strings.
export function previewText(value,limit=80){
 if(typeof value!=='string')return ''
 return redact(value.replace(/[\s\p{Cc}\p{Cf}]+/gu,' ').trim()).slice(0,limit).trimEnd()
}

// Selectors that outline the entire game rather than the part being changed.
const WHOLE_PAGE=/^(?:html|body|:root|\*|main|canvas(?:[#.][\w-]+)*)$/i
// Namespaced canvas marks are never interpreted as CSS selectors.
const MARK=/^[23]d:[\w-][\w.-]{0,63}$/
export function wholePage(target){
 return !!target?.selector&&WHOLE_PAGE.test(target.selector.trim())
}

export function focusTarget(input){
 if(!input||typeof input!=='object'||('selector' in input)===('rect' in input))return null
 if('style' in input&&!['auto','box','outline'].includes(input.style))return null
 const style='style' in input?{style:input.style}:{}
 if('selector' in input){
  const selector=typeof input.selector==='string'&&input.selector.trim()
  if(selector&&/^[23]d:/.test(selector)&&!MARK.test(selector))return null
  return selector&&selector.length<=500&&!/[\p{Cc}]/u.test(selector)?{selector,...style}:null
 }
 const {x,y,w,h}=input.rect||{}
 return [x,y,w,h].every(Number.isFinite)&&w>0&&h>0?{rect:{x,y,w,h},...style}:null
}
