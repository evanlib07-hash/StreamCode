// Older Studio versions used a mix of branded and bare preference keys.
// Migrate on first read and leave the previous installation's values intact.
const branded=new Set(['stream-safe','full-talk','visualization-v1','hide-private'])
const key=name=>'streamcode-'+name

export function preferences(source){
 function setItem(name,value){
  try{source().setItem(key(name),value)}catch{} // Storage can be disabled or full.
 }
 function getItem(name){
  try{
   const store=source(),current=store.getItem(key(name))
   if(current!==null)return current
   const previous=store.getItem(branded.has(name)?'larp-'+name:name)
   if(previous!==null)setItem(name,previous)
   return previous
  }catch{return null}
 }
 return {key,getItem,setItem}
}

export const storage=preferences(()=>window.localStorage)
