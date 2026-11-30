(function(root){
  // Shared by the editor preview and the self-contained exported HTML.
  function render(document,stage,project,variant,date,motion,dateText){
    stage.querySelectorAll('video').forEach(video=>video.pause());stage.replaceChildren();
    if(!variant)return;
    stage.style.width=variant.width+'px';stage.style.height=variant.height+'px';stage.style.background=variant.background;
    const type=variant.preset?variant.layoutType:'',products=variant.layers.filter(layer=>layer.kind==='asset'&&['product','panel'].includes(layer.role));
    const candidates=products.length?products:variant.layers.filter(layer=>layer.kind==='asset'&&layer.role!=='background');
    const targetIds=new Set((type==='rotate'?products:candidates).map(layer=>layer.id));
    const imageLayers=variant.layers.filter(layer=>layer.kind==='asset'&&layer.role!=='background'&&project.assets.find(asset=>asset.id===layer.assetId)?.mime.startsWith('image/'));
    let carouselBuilt=false,orbit=null,scroll=null,popStyle=false;
    variant.layers.forEach(layer=>{
      const asset=project.assets.find(asset=>asset.id===layer.assetId);
      const carousel=variant.carousel&&imageLayers.length>1&&layer.role!=='background'&&asset?.mime.startsWith('image/');
      if(carousel&&carouselBuilt)return;
      const box=document.createElement('div'),content=document.createElement('div');box.className='dl-layer';box.dataset.layer=layer.id;
      Object.assign(box.style,{position:'absolute',left:layer.x+'%',top:layer.y+'%',width:layer.w+'%',height:layer.h+'%',opacity:layer.opacity,transform:'rotate('+layer.rotation+'deg)'});
      content.className='dl-content';content.setAttribute('data-motion','');content.style.animation=motion(layer);
      if(layer.kind==='text'){content.textContent=dateText(layer.text,date);Object.assign(content.style,{color:layer.color,fontSize:layer.fontSize+'px',fontWeight:layer.fontWeight,textAlign:layer.align,justifyContent:({left:'flex-start',right:'flex-end'})[layer.align]||'center'});content.classList.add('dl-text');if(type==='stickynote')content.classList.add('dl-note');if(type==='notes')content.classList.add('dl-notes');}
      else if(carousel){
        carouselBuilt=true;const track=document.createElement('div'),style=document.createElement('style'),vertical=variant.width>variant.height,axis=vertical?'Y':'X',count=imageLayers.length;
        Object.assign(track.style,{display:'flex',flexDirection:vertical?'column':'row',width:'100%',height:'100%',animation:'dl-carousel-motion '+(count*3)+'s linear infinite'});track.setAttribute('data-motion','');
        const frames=imageLayers.map((_,i)=>(100*i/count)+'%,'+(100*(i+.78)/count)+'%{transform:translate'+axis+'('+(-100*i)+'%)}').join('');style.textContent='@keyframes dl-carousel-motion{'+frames+'100%{transform:translate'+axis+'('+(-100*count)+'%)}}';
        for(const slide of [...imageLayers,imageLayers[0]]){const img=document.createElement('img');img.src=project.assets.find(asset=>asset.id===slide.assetId).data;img.alt='';img.draggable=false;Object.assign(img.style,{flex:'0 0 100%',width:'100%',height:'100%',minWidth:0,minHeight:0,objectFit:layer.fit});track.append(img);}
        content.style.overflow='hidden';content.append(style,track);
      }else{
        const video=asset.mime.startsWith('video/'),node=document.createElement(video?'video':'img');node.src=asset.data;node.style.objectFit=layer.fit;
        if(video){node.muted=true;node.loop=true;node.autoplay=true;node.playsInline=true;node.setAttribute('playsinline','');}else{node.alt='';node.draggable=false;}
        content.append(node);
      }
      let parent=stage;
      if(type==='rotate'&&targetIds.has(layer.id)){if(!orbit){orbit=document.createElement('div');orbit.className='dl-orbit';orbit.setAttribute('data-motion','');stage.append(orbit);}parent=orbit;}
      if(type==='landing'&&targetIds.has(layer.id)){if(!scroll){scroll=document.createElement('div');scroll.className='dl-scroll';scroll.setAttribute('data-dl-scroll','');stage.append(scroll);}const section=document.createElement('section');section.className='dl-scroll-section';section.style.height=variant.height+'px';scroll.append(section);parent=section;}
      if(type==='pop'&&targetIds.has(layer.id)&&targetIds.size>1){const count=targetIds.size,index=[...targetIds].indexOf(layer.id);if(!popStyle){const style=document.createElement('style');style.textContent='@keyframes dl-pop-switch{0%,'+(100/count-.01)+'%{opacity:1;visibility:visible;transform:scale(1)}'+(100/count)+'%,100%{opacity:0;visibility:hidden;transform:scale(.94)}}';stage.append(style);popStyle=true;}box.style.animation='dl-pop-switch '+(count*.65)+'s linear '+(-((count-index)*.65))+'s infinite';box.setAttribute('data-motion','');}
      box.append(content);parent.append(box);
    });
  }
  const css='.dl-content{width:100%;height:100%}.dl-content img,.dl-content video{display:block;width:100%;height:100%;pointer-events:none}.dl-text{display:flex;align-items:center;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Arial,sans-serif;overflow:hidden}[hidden]{display:none!important}';
  root.DynamicLayoutRender={render,css};if(typeof module!=='undefined')module.exports={render,css};
})(globalThis);
