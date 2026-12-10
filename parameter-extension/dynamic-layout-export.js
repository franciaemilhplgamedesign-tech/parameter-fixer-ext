(function(root){
  function runtime(select,chooseVariant,motion,dateText,draw){
    'use strict';
    var project=JSON.parse(document.getElementById('dynamic-layout-project').textContent),stage=document.getElementById('creative');
    var activeKey=null,activeVariant=null,boundBridge=null,started=false,lastTap=-Infinity,slide=0,visibleInBridge=true;
    function day(){var value=new URLSearchParams(window.location.search).get('date');if(/^\d{4}-\d{2}-\d{2}$/.test(value||'')){var date=new Date(value+'T00:00:00Z');if(!isNaN(date)&&date.toISOString().slice(0,10)===value)return value;}var now=new Date();return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');}
    function orientation(){return window.innerWidth>window.innerHeight?'landscape':'portrait';}
    function isVisible(){try{return !document.hidden&&visibleInBridge&&(!window.mraid||!window.mraid.isViewable||window.mraid.isViewable());}catch(_){return !document.hidden;}}
    function play(video,retries){if(!isVisible()||!stage.contains(video)||video.closest('[hidden]'))return;try{var result=video.play();if(result&&result.catch)result.catch(function(){if(retries>0)setTimeout(function(){play(video,retries-1);},150);});}catch(_){}}
    function media(){var visible=isVisible();stage.querySelectorAll('[data-motion]').forEach(function(node){node.style.animationPlayState=visible?'running':'paused';});stage.querySelectorAll('video').forEach(function(video){if(visible)play(video,3);else video.pause();});}
    function bridge(){if(!window.mraid||boundBridge===window.mraid||!window.mraid.addEventListener)return;boundBridge=window.mraid;try{window.mraid.addEventListener('viewableChange',function(value){visibleInBridge=!!value;media();});window.mraid.addEventListener('ready',media);}catch(_){}}
    function fit(){if(!activeVariant)return;var scale=Math.min(window.innerWidth/activeVariant.width,window.innerHeight/activeVariant.height);stage.style.transform='translate(-50%,-50%) scale('+scale+')';}
    function update(){
      bridge();var date=day(),layout=select(project,date),orient=orientation(),variant=chooseVariant(layout,orient),key=layout?layout.id+':'+orient+':'+date:'empty';
      if(key!==activeKey){activeKey=key;activeVariant=variant;slide=0;draw(document,stage,project,variant,date,motion,dateText);stage.hidden=!variant;document.body.style.background=variant?variant.background:'#ffffff';
        stage.querySelectorAll('video').forEach(function(video){video.addEventListener('loadeddata',media);video.addEventListener('canplay',media);});
      }fit();media();
    }
    function tap(event){if(!event||event.isTrusted!==true||event.type!=='click')return;event.preventDefault();var now=Date.now();if(now-lastTap<500||!activeVariant)return;lastTap=now;try{if(window.mraid&&typeof window.mraid.open==='function'&&(!window.mraid.getState||window.mraid.getState()!=='loading'))window.mraid.open(typeof window.clickTag==='string'?window.clickTag:'');}catch(_){}}
    function start(){if(started)return;started=true;document.getElementById('creative-surface').addEventListener('click',tap);document.getElementById('tap').addEventListener('click',tap);document.addEventListener('visibilitychange',update);window.addEventListener('pageshow',update);window.addEventListener('resize',update);window.addEventListener('orientationchange',update);if(window.visualViewport)window.visualViewport.addEventListener('resize',update);update();
      setInterval(update,30000);setInterval(function(){if(!isVisible())return;var slides=stage.querySelectorAll('[data-slide]');if(slides.length<2)return;slide=(slide+1)%slides.length;slides.forEach(function(node,index){node.hidden=index!==slide;});},3000);
    }
    try{if(window.mraid&&window.mraid.getState&&window.mraid.getState()==='loading'){window.mraid.addEventListener('ready',start);setTimeout(start,2000);}else start();}catch(_){start();}
  }
  function html(input){
    const model=root.DynamicLayoutModel||require('./dynamic-layout-model'),renderer=root.DynamicLayoutRender||require('./dynamic-layout-render');
    const project=model.validate(input),used=new Set(project.layouts.flatMap(layout=>Object.values(layout.variants).flatMap(variant=>variant.layers.filter(layer=>layer.kind==='asset').map(layer=>layer.assetId))));project.assets=project.assets.filter(asset=>used.has(asset.id));
    delete project.exportFilename;
    const escape=value=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    const data=JSON.stringify(project).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="acs-languages" content="en"><title>'+escape(project.title)+'</title><script src="mraid.js"></script><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#creative-surface{position:fixed;inset:0}#creative{position:absolute;left:50%;top:50%;overflow:hidden;transform-origin:center}#tap{position:fixed;inset:0;width:100%;height:100%;border:0;padding:0;background:transparent;cursor:pointer;z-index:2147483647;pointer-events:none}#tap:focus-visible{outline:2px solid #888;outline-offset:-2px}'+renderer.css+model.css+'@media(prefers-reduced-motion:reduce){.dl-content,.dl-orbit,.dl-layer{animation:none!important}}</style></head><body><div id="creative-surface"><main id="creative" aria-label="'+escape(project.title)+'"></main></div><button id="tap" aria-label="Open offer" type="button"></button><script id="dynamic-layout-project" type="application/json">'+data+'</script><script>('+runtime.toString()+')('+[model.select,model.variant,model.motion,model.dateText,renderer.render].map(fn=>fn.toString()).join(',')+');</script></body></html>';
  }
  root.DynamicLayoutExport={html,runtime};if(typeof module!=='undefined')module.exports={html,runtime};
})(globalThis);
