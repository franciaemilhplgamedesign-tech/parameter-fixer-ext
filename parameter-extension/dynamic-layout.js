(() => {
  const get=name=>document.getElementById('dynamic-'+name),model=DynamicLayoutModel;
  let project=model.create(),layoutId=null,orientation='portrait',layerId=null,drag=null,busy=false,slidesTimer=null,revision=0,previewHtml='',previewNonce='',previewRevision=0,previewTimer=null;
  const current=()=>project.layouts.find(layout=>layout.id===layoutId)||null;
  const variant=()=>model.variant(current(),orientation);
  const selectedLayer=()=>variant()?.layers.find(layer=>layer.id===layerId);
  const id=()=>crypto.randomUUID();
  const status=text=>get('status').textContent=text;
  const act=fn=>async()=>{try{await fn();}catch(error){status(error.message);}};
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  function option(select,value,text){const node=document.createElement('option');node.value=value;node.textContent=text;select.append(node);}
  function invalidate(){revision++;get('results').replaceChildren();get('bytes').textContent='Run Check & compress to measure the final HTML.';if(previewHtml)get('built-status').textContent='The layout changed. Click Preview built SIP to rebuild this preview.';}
  function loadBuiltPreview(){
    if(!previewHtml)return;previewNonce=id();const date=get('built-date').value;if(!model.validDay(date))throw Error('Choose a valid built-preview date.');
    const landscape=get('built-orientation').value==='landscape';get('built-frame-wrap').style.aspectRatio=landscape?'640/360':'360/640';get('built-frame-wrap').style.maxWidth=landscape?'640px':'360px';
    clearTimeout(previewTimer);get('built-status').textContent='Loading generated HTML with simulated MRAID…';get('built-frame').src=chrome.runtime.getURL('dynamic-layout-preview.html')+'?date='+encodeURIComponent(date)+'&nonce='+previewNonce;
    previewTimer=setTimeout(()=>get('built-status').textContent='The built preview did not start. Reload EC-FIX-IT after updating, then try again.',10000);
  }
  function showBuiltPreview(html){previewHtml=html;previewRevision=revision;get('built-preview').hidden=false;get('built-date').value=model.validDay(get('preview-date').value)?get('preview-date').value:today();get('built-orientation').value=orientation;loadBuiltPreview();get('built-preview').scrollIntoView({behavior:'smooth',block:'start'});}
  window.addEventListener('message',event=>{const data=event.data;if(event.source!==get('built-frame').contentWindow||data?.channel!=='EC_DYNAMIC_SIP_PREVIEW_V1'||data.nonce!==previewNonce)return;if(data.kind==='ready')event.source.postMessage({channel:data.channel,nonce:previewNonce,kind:'render',html:previewHtml},'*');else if(data.kind==='rendered'){clearTimeout(previewTimer);get('built-status').textContent=previewRevision===revision?String(data.text||'Built HTML is running. Click anywhere in the creative to test the simulated MRAID target.').slice(0,300):'This is an earlier build. Click Preview built SIP to rebuild it.';}else if(data.kind==='tap'||data.kind==='error'){clearTimeout(previewTimer);get('built-status').textContent=String(data.text).slice(0,300);}});
  function fit(){const v=variant();if(v)get('stage').style.transform='scale('+get('canvas').clientWidth/v.width+')';}
  function preview(){
    clearInterval(slidesTimer);const v=variant(),date=model.validDay(get('preview-date').value)?get('preview-date').value:today();
    get('stage').hidden=!v;get('empty').hidden=!!v;
    if(!v){get('stage').querySelectorAll('video').forEach(video=>video.pause());get('stage').replaceChildren();return;}
    get('canvas').style.aspectRatio=v.width+'/'+v.height;
    DynamicLayoutRender.render(document,get('stage'),project,v,date,model.motion,model.dateText);
    get('stage').querySelectorAll('.dl-layer').forEach(box=>{
      box.classList.toggle('selected',box.dataset.layer===layerId);
      box.addEventListener('pointerdown',event=>{
        event.preventDefault();layerId=box.dataset.layer;fields();get('stage').querySelectorAll('.dl-layer').forEach(node=>node.classList.toggle('selected',node.dataset.layer===layerId));
        const layer=selectedLayer(),rect=get('stage').getBoundingClientRect();drag={layer,box,x:event.clientX,y:event.clientY,left:layer.x,top:layer.y,width:rect.width,height:rect.height,pointerId:event.pointerId};get('stage').setPointerCapture(event.pointerId);
      });
    });
    get('stage').querySelectorAll('video').forEach(video=>{const result=video.play();if(result?.catch)result.catch(()=>{});});
    let index=0;slidesTimer=setInterval(()=>{if(document.hidden||document.getElementById('panel-assets').hidden)return;const slides=get('stage').querySelectorAll('[data-slide]');if(slides.length<2)return;index=(index+1)%slides.length;slides.forEach((node,i)=>node.hidden=i!==index);},3000);fit();
  }
  function fields(){
    const item=current(),v=variant(),layer=selectedLayer();
    get('layout-settings').hidden=!item;get('layer-fields').disabled=!layer;get('remove-layer').disabled=!layer;
    if(item){get('layout-name').value=item.name;get('layout-type').value=item.layoutType||'card';get('type-help').textContent=DynamicLayoutPresets.definitions[item.layoutType||'card'];get('default').checked=item.isDefault;get('schedule').hidden=item.isDefault;get('start').value=item.start;get('end').value=item.end;get('date-mode').value=item.dateMode||'range';get('end-label').hidden=get('end').hidden=item.dateMode==='single';get('default').disabled=item.source==='zip';}
    if(v){get('background').value=v.background;get('carousel').checked=v.carousel;}
    get('layers').replaceChildren();if(v)v.layers.forEach((entry,index)=>option(get('layers'),entry.id,(index+1)+' · '+(entry.kind==='text'?entry.text.slice(0,45):project.assets.find(asset=>asset.id===entry.assetId)?.name||'Asset')));get('layers').value=layerId||'';
    get('text-fields').hidden=layer?.kind!=='text';get('asset-fields').hidden=layer?.kind!=='asset';
    if(layer){for(const key of ['x','y','w','h','opacity','rotation','fit','role','animation','duration','delay','text','fontSize','color'])get(key).value=layer[key];get('loop').checked=layer.loop;}
  }
  function refresh(){
    get('title').value=project.title;get('export-filename').value=project.exportFilename||'';get('layout').replaceChildren();
    project.layouts.forEach(item=>option(get('layout'),item.id,item.name+(item.isDefault?' · default':'')));get('layout').value=layoutId||'';
    fields();preview();get('warnings').textContent=model.warnings(project).join('\n');
    get('project-tools').hidden=!project.layouts.length;get('check').disabled=get('export').disabled=get('built-open').disabled=busy||!project.layouts.length;get('zip').disabled=busy;invalidate();
  }
  function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  async function dimensions(file,data){
    const node=document.createElement(file.mime.startsWith('video/')?'video':'img');
    return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{node.removeAttribute('src');reject(Error('Could not read dimensions for '+file.name+'. Export PNG/JPG or a supported video from Figma.'));},15000);
      const finish=()=>{clearTimeout(timer);resolve({width:node.videoWidth||node.naturalWidth,height:node.videoHeight||node.naturalHeight});node.removeAttribute('src');};node.addEventListener('error',()=>{clearTimeout(timer);reject(Error('Invalid image/video: '+file.name));},{once:true});node.addEventListener(file.mime.startsWith('video/')?'loadedmetadata':'load',finish,{once:true});node.preload='metadata';node.src=data;});
  }
  async function importZip(file){
    if(!file||busy)return;if(!/\.zip$/i.test(file.name))throw Error('Upload a ZIP containing one folder per layout.');if(file.size>64000000)throw Error('ZIP exceeds 64 MB. Use smaller exports; final SIP HTML must be at most 3.4 MB.');
    busy=true;get('zip').disabled=true;get('check').disabled=get('export').disabled=get('built-open').disabled=true;status('Reading ZIP and grouping layouts…');
    try{
      const files=await readAssetExport(file.name,new Uint8Array(await file.arrayBuffer())),groups=model.groupFiles(files),candidate=model.create(),assetsByData=new Map();let total=0;
      candidate.title=file.name.replace(/\.zip$/i,'');
      for(const group of groups){
        const detectedType=DynamicLayoutPresets.types.find(type=>new RegExp('(?:^|[ _-])'+type+'(?:[ _-]|$)','i').test(group.name))||'card';
        const item={id:id(),name:group.name,folder:group.name,source:'zip',layoutType:detectedType,isDefault:group.isDefault,start:'',end:'',dateMode:'range',variants:{}};
        for(const source of group.files){
          total+=source.bytes.length;if(total>24000000)throw Error('Unpacked assets exceed 24 MB. Export smaller images from Figma.');
          let binary='';for(let offset=0;offset<source.bytes.length;offset+=8192)binary+=String.fromCharCode.apply(null,source.bytes.subarray(offset,offset+8192));const data='data:'+source.mime+';base64,'+btoa(binary);
          const probeAsset={id:'probe',name:source.name,mime:source.mime,data};
          model.validate({version:1,title:'Asset validation',assets:[probeAsset],layouts:[{id:'probe',name:'Asset validation',isDefault:true,variants:{portrait:{width:360,height:640,background:'#ffffff',layers:[model.layer('probe','probe')]}}}]},false);
          const size=await dimensions(source,data),orient=model.orientation(source.relativeName,size.width,size.height);let asset=assetsByData.get(data);
          if(!asset){asset={id:id(),name:source.name,mime:source.mime,data};assetsByData.set(data,asset);candidate.assets.push(asset);}
          if(!item.variants[orient]){const ratio=size.width/size.height,scale=Math.min(1,4096/Math.max(size.width,size.height));let width=Math.max(160,Math.round(size.width*scale)),height=Math.max(160,Math.round(width/ratio));if(height>8192){height=8192;width=Math.max(160,Math.round(height*ratio));}item.variants[orient]={width,height,background:'#ffffff',carousel:false,layers:[]};}
          const layer=model.layer(id(),asset.id);layer.role=/(?:^|[ /_.-])(?:background|bg)(?:[ /_.-]|$)/i.test(source.relativeName)?'background':/product|hero|bottle|packshot/i.test(source.relativeName)?'product':/card|panel|slide/i.test(source.relativeName)?'panel':'frame';item.variants[orient].layers.push(layer);
        }candidate.layouts.push(item);
      }
      project=model.validate(candidate,false);project.layouts.forEach(item=>item.dateMode='range');layoutId=project.layouts[0].id;orientation='portrait';layerId=null;
      status(project.layouts.length+' layout(s) imported. Evergreen is the default; set dates for every other folder. Full-frame exports preserve the Figma design. If you imported separate layers, position them in the preview; ZIP files do not contain Figma coordinates.');
    }finally{busy=false;get('zip').value='';refresh();}
  }
  async function inspectFigma(){
    try{
      const tabs=await chrome.tabs.query({active:true,lastFocusedWindow:true}),tab=tabs[0];
      if(!tab)throw Error('Focus the Figma browser tab, then check again.');const win=await chrome.windows.get(tab.windowId);
      if(!win.focused||!/^https:\/\/(?:www\.)?figma\.com\/(?:design|file|proto)\//.test(tab.url||''))throw Error('Focus the Figma design/preview tab in your browser, then click Check focused Figma.');
      const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>({title:document.title,labels:[...document.querySelectorAll('[role="treeitem"][aria-selected="true"]')].map(node=>node.textContent.trim().slice(0,100)).filter(Boolean).slice(0,20)})});
      const nodeId=new URL(tab.url).searchParams.get('node-id');get('figma-status').textContent='Focused: '+(result[0]?.result?.title||tab.title||'Figma')+(nodeId?' · linked node '+nodeId:'')+(result[0]?.result?.labels.length?' · visible selection labels: '+result[0].result.labels.join(', '):'')+'. Browser selection labels/links do not include exportable frame geometry. Export the selected layouts in Figma and upload their folder-organized ZIP below.';
    }catch(error){get('figma-status').textContent=error.message;}
  }
  function updateLayer(key,value){const layer=selectedLayer();if(!layer)return;const previous=layer[key];layer[key]=value;try{model.validate(project,false);}catch(error){layer[key]=previous;fields();throw error;}preview();fields();invalidate();}
  async function generate(downloadFile,builtPreview=false){
    if(busy)return;busy=true;get('check').disabled=get('export').disabled=get('built-open').disabled=get('zip').disabled=true;get('results').replaceChildren();
    try{
      const checkingRevision=revision,draft=DynamicLayoutExport.html(project);status('Compressing generated HTML and running the Checker…');
      const compressed=await compressCreativeHtml(draft,{images:get('optimize').checked,quality:.84},text=>status(text)),html=compressed.html,report=checkMraidHtml(html,'dynamic_layout_sip.html','sip');
      if(checkingRevision!==revision)throw Error('The layout changed while checking. Run the check again to export the latest version.');
      get('bytes').textContent=formatCreativeSize(report.bytes)+' · '+report.bytes.toLocaleString()+' / '+model.limit.toLocaleString()+' bytes · '+report.errors+' errors · '+report.warnings+' warnings';
      for(const finding of report.findings){const row=document.createElement('div'),title=document.createElement('strong'),description=document.createElement('p');row.className='check-result check-'+finding.status;title.textContent=finding.status.toUpperCase()+' · '+finding.title;description.textContent=finding.description;row.append(title,description);get('results').append(row);}
      if(builtPreview){showBuiltPreview(html);status(report.errors||report.bytes>model.limit?'Preview opened, but export remains blocked by the errors/size limit below.':'Built SIP preview opened. Export still runs the Checker again.');return;}
      if(report.errors||report.bytes>model.limit)throw Error('Download blocked. Fix the errors below or reduce asset dimensions/quality to meet the 3.4 MB SIP limit.');
      status('Generated SIP passes the Checker. Test orientation, schedules and clicks in the target ad container before submission.');
      if(downloadFile)download(new Blob([html],{type:'text/html;charset=utf-8'}),model.filename(get('export-filename').value));
    }finally{busy=false;get('zip').disabled=false;get('check').disabled=get('export').disabled=get('built-open').disabled=!project.layouts.length;}
  }
  get('figma-check').addEventListener('click',inspectFigma);
  get('zip').addEventListener('change',act(()=>importZip(get('zip').files[0])));
  get('drop').addEventListener('dragover',event=>event.preventDefault());get('drop').addEventListener('drop',event=>{event.preventDefault();act(()=>importZip(event.dataTransfer.files[0]))();});
  get('layout').addEventListener('change',()=>{layoutId=get('layout').value;layerId=null;refresh();});
  get('orientation').addEventListener('change',()=>{orientation=get('orientation').value;layerId=null;fields();preview();});
  get('layers').addEventListener('change',()=>{layerId=get('layers').value;fields();preview();});
  get('title').addEventListener('input',()=>{project.title=get('title').value;invalidate();});
  get('export-filename').addEventListener('input',()=>{project.exportFilename=get('export-filename').value;});
  get('layout-name').addEventListener('change',()=>{current().name=get('layout-name').value;refresh();});
  get('layout-type').addEventListener('change',()=>{current().layoutType=get('layout-type').value;Object.values(current().variants).forEach(v=>{v.layoutType=current().layoutType;v.preset=false;});refresh();status('Layout type selected. Apply the ready-made preset or keep editing your custom layer animations.');});
  get('apply-preset').addEventListener('click',act(()=>{const item=current(),key=item.variants[orientation]?orientation:item.variants.portrait?'portrait':'landscape',candidate=DynamicLayoutPresets.apply(item.variants[key],item.layoutType,project.assets);const draft={...project,layouts:project.layouts.map(layout=>layout===item?{...item,variants:{...item.variants,[key]:candidate}}:layout)};model.validate(draft,false);item.variants[key]=candidate;layerId=null;refresh();status('Applied '+item.layoutType+' preset to '+key+'. Mark separate product/panel assets in the layer roles for product motion; whole-frame images cannot expose individual products.');}));
  get('date-mode').addEventListener('change',()=>{current().dateMode=get('date-mode').value;if(current().dateMode==='single')current().end=current().start;fields();invalidate();});
  for(const key of ['start','end'])get(key).addEventListener('change',()=>{current()[key]=get(key).value;if(current().dateMode==='single')current().end=current().start;fields();get('warnings').textContent=model.warnings(project).join('\n');invalidate();});
  get('default').addEventListener('change',()=>{if(current().source==='zip')return;current().isDefault=get('default').checked;refresh();});
  for(const [name,delta]of[['earlier',-1],['later',1]])get(name).addEventListener('click',()=>{const index=project.layouts.findIndex(layout=>layout.id===layoutId),next=index+delta;if(next<0||next>=project.layouts.length)return;[project.layouts[index],project.layouts[next]]=[project.layouts[next],project.layouts[index]];refresh();});
  get('background').addEventListener('change',()=>{variant().background=get('background').value;preview();invalidate();});get('carousel').addEventListener('change',()=>{variant().carousel=get('carousel').checked;preview();invalidate();});
  for(const key of ['x','y','w','h','rotation','opacity','duration','delay','fontSize'])get(key).addEventListener('change',act(()=>updateLayer(key,Number(get(key).value))));
  for(const key of ['fit','role','animation','color'])get(key).addEventListener('change',act(()=>updateLayer(key,get(key).value)));get('loop').addEventListener('change',act(()=>updateLayer('loop',get('loop').checked)));
  get('text').addEventListener('input',()=>{const layer=selectedLayer();if(layer){layer.text=get('text').value;preview();invalidate();}});
  get('add-date').addEventListener('click',()=>{const v=variant();if(!v)return;const layer=model.layer(id(),'');Object.assign(layer,{kind:'text',text:'Offer available until {date:long}',x:10,y:80,w:80,h:10,fontSize:Math.max(12,Math.round(v.width*.04))});v.layers.push(layer);layerId=layer.id;fields();preview();invalidate();});
  get('remove-layer').addEventListener('click',()=>{const v=variant();if(v.layers.length===1){status('A variant needs at least one asset or text layer.');return;}v.layers=v.layers.filter(layer=>layer.id!==layerId);layerId=null;fields();preview();invalidate();});
  for(const [name,delta]of[['back',-1],['front',1]])get(name).addEventListener('click',()=>{const layers=variant().layers,index=layers.findIndex(layer=>layer.id===layerId),next=index+delta;if(index<0||next<0||next>=layers.length)return;[layers[index],layers[next]]=[layers[next],layers[index]];fields();preview();invalidate();});
  get('stage').addEventListener('pointermove',event=>{if(!drag||drag.pointerId!==event.pointerId||!drag.width||!drag.height)return;drag.layer.x=Math.round(Math.max(-100,Math.min(200,drag.left+(event.clientX-drag.x)*100/drag.width))*100)/100;drag.layer.y=Math.round(Math.max(-100,Math.min(200,drag.top+(event.clientY-drag.y)*100/drag.height))*100)/100;drag.box.style.left=drag.layer.x+'%';drag.box.style.top=drag.layer.y+'%';get('x').value=drag.layer.x;get('y').value=drag.layer.y;invalidate();});for(const event of ['pointerup','pointercancel','lostpointercapture'])get('stage').addEventListener(event,()=>drag=null);
  get('test-date').addEventListener('click',act(()=>{model.validate(project);if(!model.validDay(get('preview-date').value))throw Error('Choose a valid preview date.');const selected=model.select(project,get('preview-date').value);if(!selected){get('stage').querySelectorAll('video').forEach(video=>video.pause());get('stage').hidden=true;get('empty').hidden=false;get('empty').textContent='No layout is scheduled for this date. Add evergreen/ for a non-holiday default.';status('No layout scheduled for '+get('preview-date').value);return;}layoutId=selected.id;layerId=null;refresh();status('On '+get('preview-date').value+': '+selected.name+(selected.isDefault?' (evergreen default)':''));}));
  get('restart').addEventListener('click',preview);get('check').addEventListener('click',act(()=>generate(false)));get('export').addEventListener('click',act(()=>generate(true)));
  get('built-open').addEventListener('click',act(()=>generate(false,true)));for(const key of ['built-date','built-orientation'])get(key).addEventListener('change',act(loadBuiltPreview));get('built-reload').addEventListener('click',act(loadBuiltPreview));get('built-close').addEventListener('click',()=>{clearTimeout(previewTimer);get('built-preview').hidden=true;get('built-frame').src='about:blank';previewHtml='';previewNonce='';});
  get('optimize').addEventListener('change',invalidate);
  get('save').addEventListener('click',act(()=>download(new Blob([JSON.stringify(model.validate(project,false))],{type:'application/json'}),'EC-FIX-IT-dynamic-layout-project.json')));
  get('load').addEventListener('change',act(async()=>{const file=get('load').files[0];if(!file)return;if(file.size>34000000)throw Error('Project exceeds 34 MB.');project=model.validate(JSON.parse(await file.text()),false);layoutId=project.layouts[0].id;layerId=null;refresh();status('Project loaded.');get('load').value='';}));
  get('preview-date').value=today();get('export-filename').placeholder=model.filename('');new ResizeObserver(fit).observe(get('canvas'));refresh();
})();
