// Keep originals off the display tree. Reusing a row must compare its source
// with the next value, even if one of its text fragments is currently masked.
export const chipText=new WeakMap()
export function originalText(el){
 if(chipText.has(el))return chipText.get(el)
 if(!el.firstElementChild||!el.querySelector('.pv-mask'))return el.textContent
 let value=''
 for(const child of el.childNodes){
  if(child.nodeType===Node.TEXT_NODE)value+=child.data
  else if(child.nodeType===Node.ELEMENT_NODE)value+=originalText(child)
 }
 return value
}
