// Injected into preview HTML only. No access to Studio or to the host filesystem.
;(()=>{
  const errors=[],targets=new Map()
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
    send('ready',{connected,files:[...files],demo})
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
    feed.onopen=()=>{connected=true;ready()}
    feed.onerror=()=>{connected=false;ready()}
    feed.onmessage=({data})=>{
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
      if(canvas!=null&&!(canvas instanceof HTMLCanvasElement))return false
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
  window.larp={mark,get visible(){return visible},get scale(){return scale},get pixelRatio(){return ratio}}
  function viewport(data){
    const nextScale=Number.isFinite(data.scale)&&data.scale>0&&data.scale<=1?data.scale:1
    const nextRatio=Math.max(.5,Math.min(2,devicePixelRatio)*nextScale)
    const nextVisible=data.visible!==false
    if(nextScale===scale&&nextRatio===ratio&&nextVisible===visible)return
    scale=nextScale;ratio=nextRatio;visible=nextVisible
    if(!visible&&document.pointerLockElement)document.exitPointerLock()
    dispatchEvent(new CustomEvent('larp:viewport',{detail:{scale,visible,pixelRatio:ratio}}))
    if(visible)later()
  }
  function markRect(area,elements){
    if(!area)return
    const {x,y,w,h}=area,canvas=area.canvas||document.querySelector('canvas')
    if(!canvas?.isConnected)return
    elements.add(canvas)
    const left=Math.max(0,x),top=Math.max(0,y)
    const right=Math.min(canvas.width,x+w),bottom=Math.min(canvas.height,y+h)
    const box=canvas.getBoundingClientRect()
    if(!box.width||!box.height||!canvas.width||!canvas.height)return
    const sx=box.width/canvas.width,sy=box.height/canvas.height
    if(right<=left||bottom<=top){
      // The canvas itself may be inset from the corresponding viewport edge.
      return {x:right<=0?-1:left>=canvas.width?innerWidth:box.left+left*sx,
        y:bottom<=0?-1:top>=canvas.height?innerHeight:box.top+top*sy,w:0,h:0}
    }
    if(!left&&!top&&right===canvas.width&&bottom===canvas.height)return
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
    const radius=css.borderTopLeftRadius
    if(radius.endsWith('%')?parseFloat(radius)>=50:parseFloat(radius)>=Math.min(el.offsetWidth,el.offsetHeight)/2)return true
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
    const elements=new Set()
    let follow=false
    for(const [id,target] of targets){
      let rect,el,css,shape
      if(target.mark){
        const area=marks.get(target.selector)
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
      if(target.fastUntil>performance.now())follow=true
      const hidden=style==='edge'
      const pin=hidden?edge(rect?.w||rect?.h||rect?.x||rect?.y?rect:target.last):null
      // Skip unchanged geometry so DOM churn in a game loop stays quiet.
      const key=hidden?[style,pin.x,pin.y].join():[style,rect.x,rect.y,rect.w,rect.h,innerWidth,innerHeight].join()
      if(target.sent===key)continue
      target.sent=key
      send('rect',{id,style,mark:target.mark,...(hidden?{hidden,edge:pin}:{rect,width:innerWidth,height:innerHeight})})
    }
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
    if(!loaded||demo===enabled)return
    if(enabled&&document.pointerLockElement)document.exitPointerLock()
    demo=enabled
    send('mode',{demo})
    if(typeof stop==='function')stop()
    stop=null
    dispatchEvent(new CustomEvent('larp:demo',{detail:{demo}}))
    // A project with only ?demo=1 may sample the query exactly once at boot.
    // Hook-based projects stay live so the first user input reaches the game.
    if(typeof window.larpDemo!=='function'&&demo!==queryDemo()){
      const url=new URL(location.href)
      if(demo)url.searchParams.set('demo','1')
      else url.searchParams.delete('demo')
      location.replace(url)
    }else if(demo&&window.larpDemo!==true){
      // Query-driven apps opt out of synthetic input with window.larpDemo=true.
      stop=typeof window.larpDemo==='function'?window.larpDemo():fallback()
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
        const color=/^#[0-9a-f]{6}$/i.test(data.color)?data.color:'#68c9ff'
        const style=['box','outline'].includes(data.style)?data.style:'auto'
        const visualization=['arcade','broadcast'].includes(data.visualization)?data.visualization:'terminal'
        const reduced=data.reduced===true||matchMedia('(prefers-reduced-motion:reduce)').matches
        targets.set(data.id,{selector,rect,mark,style,visualization,color,reduced,collapsed})
      }
      const meshes=[]
      for(const t of targets.values())if(!t.collapsed&&t.mark&&t.selector.startsWith('3d:')){
        meshes.push({name:t.mark,style:t.style,color:t.color,visualization:t.visualization,reduced:t.reduced})
      }
      window.larp.three?.focus(meshes)
      measure()
    }
  })
})()
