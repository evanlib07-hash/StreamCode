import {redact} from '../shared/safe.js'

// Both the tool server and the event adapter receive untrusted strings.
export function previewText(value,limit=80){
 if(typeof value!=='string')return ''
 return redact(value.replace(/[\s\p{Cc}\p{Cf}]+/gu,' ').trim()).slice(0,limit).trimEnd()
}

// Selectors that outline the entire game rather than the part being changed.
const WHOLE_PAGE=/^(?:html|body|:root|\*|main|canvas(?:[#.][\w-]+)*)$/i
export function wholePage(target){
 return !!target?.selector&&WHOLE_PAGE.test(target.selector.trim())
}

export function focusTarget(input){
 if(!input||typeof input!=='object'||('selector' in input)===('rect' in input))return null
 if('selector' in input){
  const selector=typeof input.selector==='string'&&input.selector.trim()
  return selector&&selector.length<=500&&!/[\p{Cc}]/u.test(selector)?{selector}:null
 }
 const {x,y,w,h}=input.rect||{}
 return [x,y,w,h].every(Number.isFinite)&&w>0&&h>0?{rect:{x,y,w,h}}:null
}
