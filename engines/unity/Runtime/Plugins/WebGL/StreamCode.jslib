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
    // Module.SendMessage is Unity's supported page-to-player bridge in WebGL jslib scope.
    var send=function(method,value){ Module.SendMessage(receiver,method,value); };
    window.streamcodeDemo=function(){ send('Demo','1'); return function(){ send('Input','1'); }; };
    if(new URLSearchParams(location.search).get('demo')==='1') send('Demo','1');
    window.addEventListener('streamcode:viewport',function(event){var d=event.detail||{};send('Viewport',(d.visible===false?'0':'1')+'|'+(d.pixelRatio||1));});
    setInterval(function(){if(!window.streamcode)return;var v=window.streamcode.visible,r=window.streamcode.pixelRatio;if(v!==lastVisible||r!==lastRatio){lastVisible=v;lastRatio=r;send('Viewport',(v?'1':'0')+'|'+r);}},250);
  },
  SC_Log: function(messagePtr,stackPtr,type) {
    if(type===0||type===1||type===4){
      var message=UTF8ToString(messagePtr), stack=UTF8ToString(stackPtr), key=message+'\n'+stack, now=Date.now();
      if(!window.__streamcodeLogTimes) window.__streamcodeLogTimes={};
      if(!window.__streamcodeLogTimes[key]||now-window.__streamcodeLogTimes[key]>1000){
        window.__streamcodeLogTimes[key]=now;
        console.error(message+'\n'+stack);
        window.dispatchEvent(new ErrorEvent('error',{message:message+'\n'+stack}));
      }
    }
  }
});
