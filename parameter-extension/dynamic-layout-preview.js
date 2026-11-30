// Manifest sandbox page: no Chrome APIs, no network, no navigation to a store.
(() => {
  const channel='EC_DYNAMIC_SIP_PREVIEW_V1',nonce=new URLSearchParams(window.location.search).get('nonce');
  let rendered=false,failed=false;
  const send=(kind,text='')=>parent.postMessage({channel,nonce,kind,text},'*');
  window.addEventListener('error',event=>{failed=true;send('error',String(event.message).slice(0,300));});
  window.addEventListener('unhandledrejection',event=>send('error',String(event.reason?.message||event.reason).slice(0,300)));
  window.addEventListener('message',event=>{
    const data=event.data;
    if(event.source!==parent||data?.channel!==channel||data.nonce!==nonce||data.kind!=='render'||rendered)return;
    if(typeof data.html!=='string'||data.html.length>40000000){send('error','Preview HTML is too large.');return;}
    try{
      const parsed=new DOMParser().parseFromString(data.html,'text/html');
      const scripts=[...parsed.querySelectorAll('script')];
      if(scripts.some(script=>script.src&&!/^mraid\.js$/.test(script.getAttribute('src'))))throw Error('Unexpected external script in preview.');
      const json=parsed.getElementById('dynamic-layout-project');if(!json)throw Error('Generated layout data is missing.');
      const listeners={};
      window.clickTag='PREVIEW_ONLY';
      window.mraid={getState:()=> 'default',isViewable:()=>!document.hidden,addEventListener:(name,callback)=>{(listeners[name]||=[]).push(callback);},open:()=>send('tap','Full-screen click received. No store was opened.')};
      document.addEventListener('visibilitychange',()=>{for(const callback of listeners.viewableChange||[])callback(!document.hidden);});
      for(const style of parsed.querySelectorAll('style')){const copy=document.createElement('style');copy.textContent=style.textContent;document.head.append(copy);}
      document.body.replaceChildren();
      for(const node of [...parsed.body.children])if(node.tagName!=='SCRIPT')document.body.append(document.importNode(node,true));
      const project=document.createElement('script');project.id='dynamic-layout-project';project.type='application/json';project.textContent=json.textContent;document.body.append(project);
      rendered=true;
      for(const script of scripts)if(!script.src&&script.type!=='application/json'){const executable=document.createElement('script');executable.textContent=script.textContent;document.body.append(executable);}
      if(!failed)send('rendered',document.getElementById('creative')?.hidden?'No layout is scheduled for this date. Add an evergreen default or choose a scheduled date.':'');
    }catch(error){send('error',error.message);}
  });
  send('ready');
})();
