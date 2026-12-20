// Injected into preview HTML only. No access to Studio or to the host filesystem.
;(()=>{
  const errors=[],targets=new Map()
  const waiting=document.documentElement.hasAttribute('data-larp-waiting')
  let host,connected=false,loaded=false,demo=false,stop
  const queryDemo=()=>new URL(location.href).searchParams.get('demo')==='1'
  function send(larp,fields){
    if(host)parent.postMessage({larp,...fields},host)
  }
  function pathOf(value){
    try{
      const url=new URL(value,document.baseURI)
      if(url.origin===location.origin)return decodeURIComponent(url.pathname.slice(1))
    }catch{}
  }
  function report(message,source='',line=0){
    if(errors.length>=50)return
    errors.push({message:String(message).slice(0,500),source:source?pathOf(source)||'external resource':'',line})
    send('errors',{errors})
  }
  addEventListener('error',event=>{
    if(event.target===window)report(event.message,event.filename,event.lineno)
    else{
      const url=event.target?.currentSrc||event.target?.src||event.target?.href
      if(url)report('Failed to load '+(pathOf(url)||'external resource'),url)
    }
  },true)
  addEventListener('unhandledrejection',event=>report('Unhandled rejection: '+String(event.reason)))

  // Include imported modules and stylesheets as well as explicit script and link tags.
  const styles='link[rel~="stylesheet"][href]'
  function ready(){
    if(!host)return
    const files=new Set()
    function include(value){
      const path=pathOf(value)
      if(path&&!path.startsWith('__larp/'))files.add(path)
    }
    for(const el of document.querySelectorAll('script[src],'+styles))include(el.src||el.href)
    for(const entry of performance.getEntriesByType('resource')){
      if(entry.initiatorType==='script'||/\.(?:m?js|css)(?:\?|$)/i.test(entry.name))include(entry.name)
    }
    send('ready',{connected,files:[...files],demo,waiting})
  }
  if(window.PerformanceObserver){
    new PerformanceObserver(list=>{
      if(list.getEntries().some(e=>['script','css','link'].includes(e.initiatorType)))ready()
    }).observe({entryTypes:['resource']})
  }

  // Keep the current sheet active until its replacement is ready. For @imports,
  // refresh the containing sheets, without disturbing game state or the frame.
  function replaceCSS(path){
    const links=[...document.querySelectorAll(styles)].filter(el=>pathOf(el.href))
    const direct=links.filter(el=>pathOf(el.href)===path)
    for(const link of direct.length?direct:links){
      const next=link.cloneNode(),url=new URL(link.href)
      url.searchParams.set('__larp',Date.now())
      next.href=url.href
      next.onload=()=>{link.remove();ready();measure()}
      next.onerror=()=>next.remove()
      link.after(next)
    }
  }
  // Sidecar embeds this page. A standalone capture should neither change
  // halfway through a clip nor block Chromium's virtual clock with open SSE.
  if(window!==parent){
    const feed=new EventSource('/__larp/events')
    // Check after subscribing as well as on writes. The entry page may
    // have appeared while the browser was opening the event stream.
    function checkEntry(){
      fetch('/index.html',{method:'HEAD'}).then(r=>{if(r.ok)location.reload()}).catch(()=>{})
    }
    feed.onopen=()=>{connected=true;ready();if(waiting)checkEntry()}
    feed.onerror=()=>{connected=false;ready()}
    feed.onmessage=({data})=>{
      if(waiting)return checkEntry()
      const change=JSON.parse(data)
      if(change.type==='css')replaceCSS(change.path)
      else if(change.type==='reload')location.reload()
    }
    addEventListener('pagehide',()=>feed.close())
  }

  // Return viewport coordinates. Studio owns all labels and box geometry.
  // Elements can change size on their own (a score gaining digits, a font
  // loading), so watch the matched elements and the DOM as well as the window.
  const sizes=window.ResizeObserver?new ResizeObserver(()=>measure()):null
  let watched=new Set(),pending=0
  function watch(elements){
    if(!sizes)return
    for(const el of watched)if(!elements.has(el))sizes.unobserve(el)
    for(const el of elements)if(!watched.has(el))sizes.observe(el)
    watched=elements
  }
  function later(){
    if(!pending&&(host||targets.size))pending=requestAnimationFrame(()=>{pending=0;measure()})
  }
  // Game code reports backing-store pixels. No DOM, engine objects or game
  // strings cross into Studio. Keep early marks so late focus requests work.
  const marks=new Map()
  function mark(name,area,canvas,shape){
    if(typeof name!=='string'||!/^[\w-][\w.-]{0,63}$/.test(name))return false
    const key='3d:'+name
    if(area===null)marks.delete(key)
    else{
      if(!marks.has(key)&&marks.size>=256)return false
      if(canvas!=null&&!(canvas instanceof HTMLCanvasElement||canvas instanceof HTMLVideoElement))return false
      const {x,y,w,h}=area||{}
      if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return false
      marks.set(key,{x,y,w,h,canvas,shape})
    }
    // Coalesce multiple marks and skip layout entirely for untracked objects.
    for(const target of targets.values())if(target.selector===key){later();break}
    return true
  }
  // A renderer can pause while a clip is covering the game and avoid
  // drawing high-DPI frames at the unscaled size of a fitted iframe.
  let scale=1,visible=true,ratio=Math.min(devicePixelRatio,2)
  window.streamcode={mark,outline,get visible(){return visible},get scale(){return scale},get pixelRatio(){return ratio}}
  // Old games share the same marks, live getters and Three.js extension.
  window.larp=window.streamcode
  function gameEvent(name,detail){
    dispatchEvent(new CustomEvent('streamcode:'+name,{detail}))
    dispatchEvent(new CustomEvent('larp:'+name,{detail}))
  }
  function viewport(data){
    const nextScale=Number.isFinite(data.scale)&&data.scale>0&&data.scale<=1?data.scale:1
    const nextRatio=Math.max(.5,Math.min(2,devicePixelRatio)*nextScale)
    const nextVisible=data.visible!==false
    if(nextScale===scale&&nextRatio===ratio&&nextVisible===visible)return
    scale=nextScale;ratio=nextRatio;visible=nextVisible
    if(!visible&&document.pointerLockElement)document.exitPointerLock()
    gameEvent('viewport',{scale,visible,pixelRatio:ratio})
    if(visible)later()
  }
  function markRect(area,elements){
    if(!area)return
    const {x,y,w,h}=area,canvas=area.canvas||document.querySelector('canvas')
    if(!canvas?.isConnected)return
    elements.add(canvas)
    // A streamed engine (Unreal) marks in the video's frame pixels.
    const video=canvas instanceof HTMLVideoElement,width=video?canvas.videoWidth:canvas.width,height=video?canvas.videoHeight:canvas.height
    const left=Math.max(0,x),top=Math.max(0,y)
    const right=Math.min(width,x+w),bottom=Math.min(height,y+h)
    const box=canvas.getBoundingClientRect()
    if(!box.width||!box.height||!width||!height)return
    const sx=box.width/width,sy=box.height/height
    canvasFit.set(canvas,{sx,sy})
    if(right<=left||bottom<=top){
      // The canvas itself may be inset from the corresponding viewport edge.
      return {x:right<=0?-1:left>=width?innerWidth:box.left+left*sx,
        y:bottom<=0?-1:top>=height?innerHeight:box.top+top*sy,w:0,h:0}
    }
    if(!left&&!top&&right===width&&bottom===height)return
    return {x:box.left+left*sx,y:box.top+top*sy,w:(right-left)*sx,h:(bottom-top)*sy}
  }
  const alphaImages=new WeakMap()
  function transparent(image){
    if(!image.complete||!image.naturalWidth)return true
    const prior=alphaImages.get(image)
    if(prior?.src===image.currentSrc)return prior.alpha
    // One bounded sample per source. A cross-origin image can still be
    // outlined safely without inspecting its pixels.
    let alpha=true
    try{
      const sample=document.createElement('canvas')
      sample.width=sample.height=64
      const ctx=sample.getContext('2d')
      ctx.drawImage(image,0,0,64,64)
      alpha=ctx.getImageData(0,0,64,64).data.some((v,i)=>i%4===3&&v<255)
    }catch{}
    alphaImages.set(image,{src:image.currentSrc,alpha})
    return alpha
  }
  function irregular(el,css){
    if(el instanceof SVGElement||css.clipPath!=='none'||el instanceof HTMLImageElement&&transparent(el))return true
    const corners=[css.borderTopLeftRadius,css.borderTopRightRadius,css.borderBottomLeftRadius,css.borderBottomRightRadius]
    if(corners.some(r=>r.endsWith('%')?parseFloat(r)>=50:parseFloat(r)>0&&parseFloat(r)>=Math.min(el.offsetWidth,el.offsetHeight)/2))return true
    for(let node=el;node;node=node.parentElement){
      const style=node===el?css:getComputedStyle(node)
      if(style.rotate&&style.rotate!=='none'&&style.rotate!=='0deg')return true
      if(style.transform!=='none'){
        const matrix=new DOMMatrixReadOnly(style.transform)
        if(!matrix.is2D||matrix.b||matrix.c)return true
      }
    }
    return false
  }
  function edge(r){
    if(!r)return {x:1,y:.5}
    const x=Math.max(0,Math.min(1,(r.x+r.w/2)/innerWidth))
    const y=Math.max(0,Math.min(1,(r.y+r.h/2)/innerHeight))
    return Math.min(x,1-x)<Math.min(y,1-y)?{x:Math.round(x),y}:{x,y:Math.round(y)}
  }
  function highlight(target,r,el,css,shape){
    if(!r||r.w<=0||r.h<=0||r.x>=innerWidth||r.y>=innerHeight||r.x+r.w<=0||r.y+r.h<=0||
       css?.visibility==='hidden'||css?.display==='none')return 'edge'
    const now=performance.now(),prev=target.last
    if(prev&&Math.max(r.w,r.h)<28&&Math.hypot(prev.x-r.x,prev.y-r.y)>Math.max(3,(now-target.at)*.25))target.fastUntil=now+350
    target.last=r
    target.at=now
    if(target.style==='box')return 'box'
    if(shape==='outline')return 'outline'
    if(target.style==='outline'||shape==='ellipse'||r.w*r.h>innerWidth*innerHeight*.4||
       target.fastUntil>now||el&&irregular(el,css))return el?'outline':'ellipse'
    return 'box'
  }

  // Keep the stroke in Studio pixels, independent of iframe and backing scale.
  const stroke=t=>({terminal:1.5,arcade:3,broadcast:2.25})[t.visualization]/scale
  const sprites=new Map(),canvasFit=new WeakMap()
  let mask
  // Mirror the three drawImage overloads. Call immediately before drawImage.
  // No context reads, mask allocation or layout for an unfocused sprite.
  function outline(name,ctx,image,a,b,c,d,e,f,g,h){
    const agents=sprites.get(name)
    if(!agents||!visible)return false
    const crop=arguments.length===11
    const x=crop?e:a,y=crop?f:b,w=crop?g:c??(image.naturalWidth||image.videoWidth||image.width)
    const height=crop?h:d??(image.naturalHeight||image.videoHeight||image.height)
    const m=ctx.getTransform(),canvas=ctx.canvas
    const left=m.a*x+m.c*y+m.e+Math.min(m.a*w,0)+Math.min(m.c*height,0)
    const top=m.b*x+m.d*y+m.f+Math.min(m.b*w,0)+Math.min(m.d*height,0)
    const width=Math.abs(m.a*w)+Math.abs(m.c*height),tall=Math.abs(m.b*w)+Math.abs(m.d*height)
    const now=performance.now()
    marks.set('2d:'+name,{x:left,y:top,w:width,h:tall,canvas,shape:'outline',drawn:now})
    later()
    if(!width||!tall||!agents.some(t=>t.style!=='box'))return false

    // Tint a scratch copy, never the game canvas. Shift in backing-store
    // coordinates so rotated and mirrored sprites get an even silhouette.
    mask??=document.createElement('canvas')
    const mw=Math.min(2048,Math.ceil(Math.abs(w)*Math.hypot(m.a,m.b)))
    const mh=Math.min(2048,Math.ceil(Math.abs(height)*Math.hypot(m.c,m.d)))
    if(!mw||!mh)return false
    if(mask.width!==mw)mask.width=mw
    if(mask.height!==mh)mask.height=mh
    const brush=mask.getContext('2d')
    brush.globalCompositeOperation='source-over'
    brush.clearRect(0,0,mw,mh)
    brush.imageSmoothingEnabled=ctx.imageSmoothingEnabled
    if(crop)brush.drawImage(image,a,b,c,d,0,0,mw,mh)
    else brush.drawImage(image,0,0,mw,mh)
    const {sx,sy}=canvasFit.get(canvas)||{sx:1,sy:1}
    const rings=[]
    let rx=0,ry=0,dx=0,dy=0
    for(const t of agents)if(t.style!=='box'){
      const elapsed=now-t.since
      const size=stroke(t)*(t.reduced?1:Math.min(1,elapsed/150)*(.95+.08*Math.sin(elapsed/450)))
      // A magnified pixel-art game rounds fractional offsets away. Give
      // each owner at least one backing pixel, even along the diagonals.
      rx+=Math.max(1,size/sx)
      ry+=Math.max(1,size/sy)
      dx+=Math.max(1,Math.SQRT1_2*size/sx)
      dy+=Math.max(1,Math.SQRT1_2*size/sy)
      rings.push({rx,ry,dx,dy,t})
    }
    ctx.save()
    try{
      ctx.globalCompositeOperation='source-over'
      ctx.globalAlpha=1
      ctx.filter='none'
      for(const {rx,ry,dx,dy,t} of rings.reverse()){
        brush.globalCompositeOperation='source-in'
        brush.fillStyle=t.color
        brush.fillRect(0,0,mw,mh)
        ctx.shadowBlur=t.visualization==='terminal'?0:stroke(t)/2
        ctx.shadowColor=t.color
        ctx.shadowOffsetX=ctx.shadowOffsetY=0
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          if(!i&&!j)continue
          ctx.setTransform(m.a,m.b,m.c,m.d,m.e+i*(j?dx:rx),m.f+j*(i?dy:ry))
          ctx.drawImage(mask,x,y,w,height)
        }
      }
    }finally{ctx.restore()}
    return true
  }

  // One reversible decoration per element, even if selectors differ. Animate
  // a private property so the game's transform/animation and inline CSS survive.
  const painted=new Map()
  let serial=0
  // A CSS clip also clips an element's own outline and drop shadows. Stamp
  // just the clip on a transparent layer and subtract its interior. The page
  // keeps the real element, its event handlers and its stacking order.
  function clipped(agents){
    const layer=document.createElement('span')
    layer.setAttribute('aria-hidden','true')
    layer.setAttribute('data-larp-clip','')
    const root=layer.attachShadow({mode:'closed'})
    let width=0,filter='',merge=''
    agents.forEach((agent,i)=>{
      width+=stroke(agent)
      filter+='<feMorphology in="SourceAlpha" operator="dilate" radius="'+Math.round(width)+'" result="mask"/>'+
       '<feFlood flood-color="'+agent.color+'"/><feComposite in2="mask" operator="in" result="ring'+i+'"/>'
      merge='<feMergeNode in="ring'+i+'"/>'+merge
    })
    root.innerHTML='<style>:host{all:initial!important;pointer-events:none!important;position:fixed!important;z-index:2147483647!important}'+
      'i{display:block;position:fixed;filter:url(#rim)}b{display:block;background:white;width:100%;height:100%}</style>'+
      '<svg width="0" height="0"><filter id="rim" color-interpolation-filters="sRGB" x="-50%" y="-50%" width="200%" height="200%">'+
      filter+'<feMerge>'+merge+'</feMerge><feComposite in2="SourceAlpha" operator="out"/></filter></svg><i><b></b></i>'
    document.documentElement.append(layer)
    const rules=root.querySelector('style').sheet.cssRules
    let last
    return {layer,ink:root.querySelector('i'),sync({rect:r,clipPath}){
      const next=[r.x,r.y,r.w,r.h,clipPath].join()
      if(last===next)return
      last=next
      Object.assign(rules[1].style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'})
      rules[2].style.clipPath=clipPath
    }}
  }
  function decorate(groups){
    for(const [el,d] of painted){
      if(groups.get(el)?.key===d.key)continue
      for(const animation of d.animations)animation.cancel()
      d.clip?.layer.remove()
      d.sheet?.remove()
      if(d.original===null)el.removeAttribute('data-larp-outline')
      else el.setAttribute('data-larp-outline',d.original)
      painted.delete(el)
    }
    for(const [el,{key,agents}] of groups){
      if(painted.has(el)){
        painted.get(el).clip?.sync(groups.get(el))
        continue
      }
      const id=String(++serial),original=el.getAttribute('data-larp-outline')
      if(groups.get(el).clipPath!=='none'){
        const clip=clipped(agents)
        clip.sync(groups.get(el))
        el.setAttribute('data-larp-outline',id)
        const animations=agents[0].reduced?[]:[
          clip.ink.animate({opacity:[0,1]},{duration:150}),
          clip.ink.animate({opacity:[1,.8]},{delay:150,duration:1250,direction:'alternate',iterations:Infinity})
        ]
        painted.set(el,{key,original,clip,animations})
        continue
      }
      const sheet=document.createElement('style')
      sheet.setAttribute('data-larp-outline-sheet','')
      const rule='[data-larp-outline="'+id+'"]'
      const prop='--larp-stroke'
      sheet.textContent='@property '+prop+'{syntax:"<number>";inherits:true;initial-value:1}'+rule+'{}'
      const css=getComputedStyle(el)
      const shape=el instanceof SVGElement||el instanceof HTMLImageElement
      const base=shape?css.filter:css.boxShadow
      el.setAttribute('data-larp-outline',id)
      document.head.append(sheet)
      const style=sheet.sheet.cssRules[sheet.sheet.cssRules.length-1].style
      const px=n=>'calc('+n+'px * var('+prop+',1))'
      const layers=[]
      let width=0
      for(const agent of agents){
        const size=stroke(agent),color=agent.color
        width+=size
        if(shape){
          for(const [x,y] of [[size,0],[-size,0],[0,size],[0,-size]]){
            layers.push('drop-shadow('+px(x)+' '+px(y)+' 0 '+color+')')
          }
          if(agent===agents.at(-1)&&agent.visualization!=='terminal')layers.push('drop-shadow(0 0 '+size/2+'px '+color+')')
        }else if(agent===agents.at(-1)){
          style.setProperty('outline',px(size)+' solid '+color,'important')
          style.setProperty('outline-offset',px(width-size+1/scale),'important')
        }else layers.push('0 0 0 '+px(width+1/scale)+' '+color)
      }
      if(base!=='none')layers.unshift(base)
      if(layers.length)style.setProperty(shape?'filter':'box-shadow',layers.join(shape?' ':','),'important')
      const animations=agents[0].reduced?[]:[
        el.animate({[prop]:[0,1]},{duration:150,easing:'ease-out'}),
        el.animate({[prop]:[1,1.15]},{delay:150,duration:1250,direction:'alternate',iterations:Infinity})
      ]
      painted.set(el,{key,original,sheet,animations})
    }
  }
  if(window.MutationObserver)new MutationObserver(later).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden'],characterData:true})
  // Only embedded Studio previews opt into fitting. Standalone games and
  // capture sessions retain their own viewport and scrolling behavior.
  let lastSize=''
  function fitPreview(){
    const root=document.documentElement
    root.style.setProperty('overflow','hidden','important')
    // The window already reports viewport changes. Only observe the
    // content box separately when a page needs to grow beyond it.
    if(root.scrollHeight>innerHeight||root.scrollWidth>innerWidth){
      new ResizeObserver(later).observe(document.body)
    }
    addEventListener('load',later,true)
    later()
  }
  function measure(){
    if(host&&document.body){
      const root=document.documentElement,body=document.body
      const width=root.scrollWidth
      // scrollHeight floors at the viewport height. Let a shorter body
      // release space when the game replaces a tall screen.
      const height=root.scrollHeight>innerHeight?root.scrollHeight:
        Math.ceil(body.getBoundingClientRect().top+body.scrollHeight+(parseFloat(getComputedStyle(body).marginBottom)||0))
      const key=[width,height,innerWidth,innerHeight].join()
      if(lastSize!==key){
        lastSize=key
        send('size',{width,height,viewportWidth:innerWidth,viewportHeight:innerHeight})
      }
    }
    const elements=new Set(),groups=new Map()
    let follow=false
    for(const [id,target] of targets){
      let rect,el,css,shape
      if(target.mark){
        let area=marks.get(target.selector)
        // A collected pickup stops calling outline(). Keep tracking long
        // enough for slow frames, then pin its chip until the sprite returns.
        if(area?.drawn!==undefined&&visible){
          if(performance.now()-area.drawn>600){
            marks.delete(target.selector)
            area=null
          }else follow=true
        }
        rect=markRect(area,elements)
        shape=area?.shape
      }else if(target.selector){
        try{el=document.querySelector(target.selector)}catch{}
        if(el){
          elements.add(el)
          const {left,top,width,height}=el.getBoundingClientRect()
          rect={x:left,y:top,w:width,h:height}
          css=getComputedStyle(el)
          follow=true // CSS animations do not notify ResizeObserver.
        }
      }else if(target.rect){
        const {x,y,w,h}=target.rect
        rect={x:x-scrollX,y:y-scrollY,w,h}
      }
      const style=highlight(target,rect,el,css,shape)
      if(el&&style==='outline'&&!target.collapsed){
        if(!groups.has(el))groups.set(el,{agents:[],rect,clipPath:css.clipPath,key:scale+'|'+(css.clipPath!=='none')})
        const group=groups.get(el)
        group.agents.push(target)
        group.key+='|'+target.color+target.visualization+target.reduced
      }
      if(target.fastUntil>performance.now())follow=true
      const hidden=style==='edge'
      const pin=hidden?edge(rect?.w||rect?.h||rect?.x||rect?.y?rect:target.last):null
      // Skip unchanged geometry so DOM churn in a game loop stays quiet.
      const key=hidden?[style,pin.x,pin.y].join():[style,rect.x,rect.y,rect.w,rect.h,innerWidth,innerHeight].join()
      if(target.sent===key)continue
      target.sent=key
      send('rect',{id,style,mark:target.mark,...(hidden?{hidden,edge:pin}:{rect,width:innerWidth,height:innerHeight})})
    }
    decorate(groups)
    watch(elements)
    if(follow&&visible)later()
  }
  addEventListener('resize',measure)
  addEventListener('scroll',measure,true)

  // Synthetic input stays inside this document. Never click unknown DOM controls.
  function fallback(){
    const keys=['ArrowLeft','ArrowRight','ArrowDown','ArrowUp']
    let key,canvas,hovered,direction=1,phase=Math.random()*6,step=0
    function keyboard(type){
      if(canvas&&key)canvas.dispatchEvent(new KeyboardEvent(type,{key,code:key,bubbles:true}))
    }
    function hover(next){
      if(hovered===next)return
      hovered?.dispatchEvent(new MouseEvent('mouseout',{bubbles:true}))
      next?.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))
      hovered=next
    }
    const timer=setInterval(()=>{
      if(!visible||document.hidden)return
      step++
      const next=document.querySelector('canvas')
      if(canvas!==next){keyboard('keyup');key=null;canvas=next}
      if(canvas){
        if(!key||step%20===0){
          keyboard('keyup')
          key=keys[Math.floor(Math.random()*keys.length)]
          keyboard('keydown')
        }
        const box=canvas.getBoundingClientRect()
        phase+=0.045
        const point={bubbles:true,clientX:box.left+box.width*(.5+.35*Math.sin(phase)),clientY:box.top+box.height*(.5+.32*Math.cos(phase*1.4))}
        canvas.dispatchEvent(new PointerEvent('pointermove',point))
        canvas.dispatchEvent(new MouseEvent('mousemove',point))
      }else{
        const bottom=document.documentElement.scrollHeight-innerHeight
        if(bottom>1){
          if(scrollY>=bottom-1)direction=-1
          if(scrollY<=0)direction=1
          scrollBy({top:direction*2,behavior:'instant'})
        }
        if(step%32===1){
          const controls=[...document.querySelectorAll('a[href],button,input,[role=button]')].filter(el=>{
            const box=el.getBoundingClientRect()
            return box.bottom>0&&box.top<innerHeight&&box.width
          })
          hover(controls[Math.floor(step/32)%controls.length])
        }
      }
    },50)
    return ()=>{clearInterval(timer);keyboard('keyup');hover(null)}
  }

  function setMode(enabled){
    if(waiting||!loaded||demo===enabled)return
    if(enabled&&document.pointerLockElement)document.exitPointerLock()
    demo=enabled
    send('mode',{demo})
    if(typeof stop==='function')stop()
    stop=null
    gameEvent('demo',{demo})
    // A project with only ?demo=1 may sample the query exactly once at boot.
    // Hook-based projects stay live so the first user input reaches the game.
    const hook=window.streamcodeDemo??window.larpDemo
    if(typeof hook!=='function'&&demo!==queryDemo()){
      const url=new URL(location.href)
      if(demo)url.searchParams.set('demo','1')
      else url.searchParams.delete('demo')
      location.replace(url)
    }else if(demo&&hook!==true){
      // Query-driven apps opt out of synthetic input with window.streamcodeDemo=true.
      stop=typeof hook==='function'?hook.call(window):fallback()
    }
  }
  function takeover(event){
    if(!event.isTrusted)return
    if(!event.repeat)send('input',{})
    if(event.key==='Escape'&&document.pointerLockElement){
      document.exitPointerLock()
      return
    }
    if(demo)setMode(false)
    if(event.type==='pointerdown'&&event.target instanceof HTMLCanvasElement){
      if(!event.target.hasAttribute('tabindex'))event.target.tabIndex=0
      event.target.focus({preventScroll:true})
    }
  }
  document.addEventListener('pointerlockchange',()=>send('pointer',{locked:!!document.pointerLockElement}))
  addEventListener('pointerdown',takeover,true)
  addEventListener('keydown',takeover,true)
  addEventListener('load',()=>{
    loaded=true
    setMode(queryDemo())
    ready()
  })
  addEventListener('message',({source,origin,data})=>{
    if(parent===window||source!==parent||!data||typeof data!=='object')return
    if(!host&&data.larp==='hello'&&/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)&&origin!==location.origin){host=origin;fitPreview()}
    if(origin!==host)return
    if(data.larp==='hello'||data.larp==='viewport')viewport(data)
    if(data.larp==='hello'||data.larp==='demo'){
      if(typeof data.demo==='boolean')setMode(data.demo)
      if(data.larp==='hello'){ready();send('errors',{errors})}
    }else if(data.larp==='focus'&&typeof data.id==='string'){
      if(data.clear)targets.delete(data.id)
      else{
        const {selector,rect,collapsed}=data
        const mark=typeof selector==='string'&&/^[23]d:/.test(selector)?selector.slice(3):undefined
        const color=typeof data.color==='string'&&/^#[0-9a-f]{6}$/i.test(data.color)?data.color:'#68c9ff'
        const style=['box','outline'].includes(data.style)?data.style:'auto'
        const visualization=['arcade','broadcast'].includes(data.visualization)?data.visualization:'terminal'
        const reduced=data.reduced===true||matchMedia('(prefers-reduced-motion:reduce)').matches
        targets.set(data.id,{selector,rect,mark,style,visualization,color,reduced,collapsed,since:performance.now()})
      }
      const meshes=[]
      sprites.clear()
      for(const t of targets.values())if(!t.collapsed&&t.mark){
        if(t.selector.startsWith('3d:')){
          meshes.push({name:t.mark,style:t.style,color:t.color,visualization:t.visualization,reduced:t.reduced})
        }else{
          if(!sprites.has(t.mark))sprites.set(t.mark,[])
          sprites.get(t.mark).push(t)
        }
      }
      for(const key of marks.keys())if(key.startsWith('2d:')&&!sprites.has(key.slice(3)))marks.delete(key)
      if(!sprites.size)mask=null
      window.streamcode.three?.focus(meshes)
      measure()
    }
  })
})()
