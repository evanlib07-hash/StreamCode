mergeInto(LibraryManager.library, {
  SC_Mark: function(ptr,x,y,w,h,shapePtr) {
    var name=UTF8ToString(ptr), shape=UTF8ToString(shapePtr), canvas=document.getElementById('streamcode-canvas')||Module.canvas;
    if(!window.streamcode||!canvas) return;
    window.streamcode.mark(name,{x:x,y:(canvas.height-y-h),w:w,h:h},canvas,shape);
  },
  SC_Unmark: function(ptr) {
    if(window.streamcode) window.streamcode.mark(UTF8ToString(ptr), null);
  },
  SC_Init: function(receiverPtr) {
    var receiver=UTF8ToString(receiverPtr), lastVisible=null, lastRatio=null;
    var send=function(method,value){ Module.SendMessage(receiver,method,value); };
    // The Stream Code template creates this before Unity loads. Other templates get it here.
    var page=window.streamcodeUnity;
    if(!page){
      page=window.streamcodeUnity={demo:new URLSearchParams(location.search).get('demo')==='1'};
      window.streamcodeDemo=function(){
        page.demo=true; page.send('Demo','1');
        return function(){ page.demo=false; page.send('Input','1'); };
      };
    }
    page.send=send;
    var viewport=function(){
      if(!window.streamcode) return;
      var visible=window.streamcode.visible, ratio=window.streamcode.pixelRatio;
      if(visible===lastVisible&&ratio===lastRatio) return;
      lastVisible=visible; lastRatio=ratio;
      // Unity reads this each frame when it sizes the canvas.
      Module.devicePixelRatio=ratio;
      send('Viewport',(visible?'1':'0')+'|'+ratio);
    };
    window.addEventListener('streamcode:viewport',viewport);
    viewport();
    if(page.demo) send('Demo','1');
    if(page.ready) page.ready();
  },
  SC_Log: function(messagePtr,stackPtr,type) {
    // LogType: Error 0, Assert 1, Exception 4. Unity prints them to the console itself.
    if(type===0||type===1||type===4){
      var message=UTF8ToString(messagePtr), stack=UTF8ToString(stackPtr), key=message+'\n'+stack, now=Date.now();
      if(!window.__streamcodeLogTimes) window.__streamcodeLogTimes={};
      if(!window.__streamcodeLogTimes[key]||now-window.__streamcodeLogTimes[key]>1000){
        window.__streamcodeLogTimes[key]=now;
        window.dispatchEvent(new ErrorEvent('error',{message:key}));
      }
    }
  }
});
