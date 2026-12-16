// Three.js comes from the game. This helper never imports an engine into the preview.
;(()=>{
 const api=window.streamcode
 const refs=new Map(),active=new Map(),scenes=new WeakMap()
 let targets=[]
 function outline(object,name){
  if(!object?.isObject3D||object.isScene||typeof name!=='string'||!/^[\w-][\w.-]{0,63}$/.test(name))return false
  if(refs.size>=256){
   for(const [key,ref] of refs)if(!ref.deref())refs.delete(key)
   if(refs.size>=256&&!refs.has(name))return false
  }
  const ref=new WeakRef(object)
  refs.set(name,ref)
  refresh(name)
  return ()=>{
   if(refs.get(name)!==ref)return
   refs.delete(name)
   refresh(name)
  }
 }
 function focus(next){
  const changed=new Set([...targets,...next].map(t=>t.name))
  targets=next
  for(const name of changed)refresh(name)
 }

 // Scene.onBeforeRender runs after camera and object matrices update, before
 // Three builds the draw list. Preserve the game's hook, including its receiver.
 function listen(scene,draw){
  let hooks=scenes.get(scene)
  if(!hooks){
   const own=Object.hasOwn(scene,'onBeforeRender'),prior=scene.onBeforeRender
   function before(renderer,world,camera){
    prior.apply(this,arguments)
    for(const render of hooks)render(renderer,camera)
   }
   hooks=new Set()
   scenes.set(scene,hooks)
   scene.onBeforeRender=before
   hooks.restore=()=>{
    if(scene.onBeforeRender===before){
     if(own)scene.onBeforeRender=prior
     else delete scene.onBeforeRender
    }
    scenes.delete(scene)
   }
  }
  hooks.add(draw)
  return ()=>{
   hooks.delete(draw)
   if(!hooks.size)hooks.restore()
  }
 }

 function refresh(name,force=false){
  const object=refs.get(name)?.deref(),crew=targets.filter(t=>t.name===name)
  const key=JSON.stringify(crew),old=active.get(name)
  if(old){
   if(!force&&old.ref===refs.get(name)&&key===old.key)return
   old.stop()
   active.delete(name)
   api.mark(name,null)
  }
  if(!object||!crew.length)return
  // A game may register a mesh before adding it to a group or a scene.
  const path=[]
  for(let node=object;node;node=node.parent)path.push(node)
  const scene=path.at(-1)
  const change=()=>refresh(name,true)
  const listeners=path.map(node=>{
   const event=node===scene?'added':'removed'
   node.addEventListener(event,change)
   return [new WeakRef(node),event]
  })
  const release=scene.isScene?track(scene,object,name,crew.filter(t=>t.style!=='box')):null
  active.set(name,{ref:refs.get(name),key,stop(){
   release?.()
   for(const [ref,event] of listeners)ref.deref()?.removeEventListener(event,change)
  }})
 }

 // An inverted hull uses the original geometry, morphs and skeleton. Expand
 // projected back faces about the mesh center, keeping line width independent
 // of camera distance. Depth testing lets foreground scenery hide the ink.
 function hull(scene,mesh,source,target,order,glow=false){
  // Don't clone userData or game callbacks. Either can contain circular
  // references, and the outline must not participate in picking or shadows.
  const material=new source.constructor()
  const shell=new mesh.constructor(mesh.geometry,material)
  if(mesh.isSkinnedMesh){
   shell.skeleton=mesh.skeleton
   shell.bindMode=mesh.bindMode
   shell.bindMatrix.copy(mesh.bindMatrix)
  }
  const bounds=new Float32Array(4)
  const ink=target.color.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
  ink.push(glow ? 0.2 : 1)
  Object.assign(material,{side:1,transparent:true,depthWrite:false,depthTest:true,
   toneMapped:false,clippingPlanes:source.clippingPlanes})
  material.customProgramCacheKey=()=>'streamcode-inverted-hull'
  material.onBeforeCompile=shader=>{
   shader.uniforms.streamcodeBounds={value:bounds}
   shader.uniforms.streamcodeInk={value:ink}
   shader.vertexShader='uniform vec4 streamcodeBounds;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    gl_Position.xy+=(gl_Position.xy-streamcodeBounds.xy*gl_Position.w)*streamcodeBounds.zw;
   `)
   shader.fragmentShader=`
    uniform vec4 streamcodeInk;
    #include <logdepthbuf_pars_fragment>
    #include <clipping_planes_pars_fragment>
    void main(){
     #include <clipping_planes_fragment>
     #include <logdepthbuf_fragment>
     gl_FragColor=streamcodeInk;
    }`
  }
  Object.assign(shell,{name:'Stream Code outline',matrixAutoUpdate:false,matrixWorldAutoUpdate:false,
   renderOrder:10000-order,castShadow:false,receiveShadow:false,frustumCulled:false,raycast(){}})
  scene.add(shell)
  const size=target.visualization==='arcade'?4:target.visualization==='broadcast'?3:2
  return {shell,bounds,target,size:glow?size/2:size,dispose(){scene.remove(shell);material.dispose()}}
 }

 function project(mesh,camera,point){
  let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity
  function include(){
   point.applyMatrix4(mesh.matrixWorld).project(camera)
   if(point.z>1||point.z< -1)return
   x=Math.min(x,point.x);y=Math.min(y,point.y)
   r=Math.max(r,point.x);b=Math.max(b,point.y)
  }
  const geometry=mesh.geometry
  if(!geometry?.attributes.position)return
  if(mesh.isSkinnedMesh||mesh.morphTargetInfluences?.length){
   // Bound CPU work on high-poly characters. Only the label is approximate.
   const count=geometry.attributes.position.count,step=Math.max(1,Math.ceil(count/2048))
   for(let i=0;i<count;i+=step){mesh.getVertexPosition(i,point);include()}
  }else{
   if(!geometry.boundingBox)geometry.computeBoundingBox()
   const {min,max}=geometry.boundingBox
   for(let i=0;i<8;i++){
    point.set(i&1?min.x:max.x,i&2?min.y:max.y,i&4?min.z:max.z)
    include()
   }
  }
  if(r>x&&b>y)return {x,y,r,b}
 }

 function track(scene,object,name,crew){
  const shells=new Map(),point=object.position.clone(),start=performance.now()
  const clear=mesh=>{
   for(const copy of shells.get(mesh))copy.dispose()
   shells.delete(mesh)
  }
  const off=listen(scene,(renderer,camera)=>{
   const canvas=renderer.domElement
   const now=performance.now()-start,visible=new Set()
   let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity
   let shown=true,outlined=false
   for(let parent=object.parent;parent;parent=parent.parent)if(!parent.visible)shown=false
   if(shown)object.traverseVisible(mesh=>{
    if(!mesh.isMesh||!mesh.layers.test(camera.layers)||mesh.material?.visible===false)return
    const rect=project(mesh,camera,point)
    if(!rect)return
    x=Math.min(x,rect.x);y=Math.min(y,rect.y)
    r=Math.max(r,rect.r);b=Math.max(b,rect.b)
    const source=Array.isArray(mesh.material)?mesh.material[0]:mesh.material
    if(!crew.length||!source||mesh.isInstancedMesh||mesh.isBatchedMesh||source.isShaderMaterial)return
    visible.add(mesh)
    if(!shells.has(mesh)){
     const copies=[]
     try{
      for(const target of crew)copies.push(hull(scene,mesh,source,target,copies.length))
      const outer=crew.at(-1)
      if(outer.visualization!=='terminal')copies.push(hull(scene,mesh,source,outer,copies.length,true))
     }catch{
      // Nonstandard game subclasses may need extra constructor arguments.
      for(const copy of copies)copy.dispose()
      copies.length=0
     }
     shells.set(mesh,copies)
    }
    let width=0
    for(const {shell,bounds,target,size} of shells.get(mesh)){
     outlined=true
     width+=size*(target.reduced?1:Math.min(1,now/160)*(1+.09*Math.sin(now/380)))
     shell.matrixWorld.copy(mesh.matrixWorld)
     shell.layers.mask=mesh.layers.mask
     shell.morphTargetInfluences=mesh.morphTargetInfluences
     if(mesh.isSkinnedMesh)shell.bindMatrixInverse.copy(mesh.bindMatrixInverse)
     bounds[0]=(rect.x+rect.r)/2;bounds[1]=(rect.y+rect.b)/2
     bounds[2]=4*width/Math.max(1,(rect.r-rect.x)*canvas.clientWidth*api.scale)
     bounds[3]=4*width/Math.max(1,(rect.b-rect.y)*canvas.clientHeight*api.scale)
    }
   })
   for(const mesh of shells.keys())if(!visible.has(mesh))clear(mesh)
   const area=r>x&&b>y?{x:(x+1)*canvas.width/2,y:(1-b)*canvas.height/2,
    w:(r-x)*canvas.width/2,h:(b-y)*canvas.height/2}:null
   api.mark(name,area,canvas,outlined?'outline':'ellipse')
  })
  return ()=>{off();for(const mesh of shells.keys())clear(mesh)}
 }
 api.three={outline,focus}
})()
