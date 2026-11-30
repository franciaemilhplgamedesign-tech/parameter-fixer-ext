(function(root){
  const definitions={
    infographic:'Text-led features, benefits or customer stats; no product imagery as the hero.',
    carousel:'Scroll through a sequence of product cards or content panels.',
    grid:'Animated product panels arranged in a 2×2 or 3×3-style grid.',
    stream:'Products aligned in rows with a sequential streaming animation.',
    rotate:'Products arranged in a circle with a continuous 360° rotation.',
    text:'Copy-focused headline, value proposition and CTA; no product images.',
    card:'Convert an existing static design into HTML with light animation.',
    landing:'Scrollable mini landing page with multiple content sections.',
    reviews:'Ratings, testimonials or UGC panels supplied in your assets.',
    beforeafter:'Compare before/after images side by side; first image is before.',
    pop:'Product variants stay fixed while designs/colors switch with a pop.',
    video:'Embedded video as the primary showcase element.',
    billboard:'A large product display, suitable for a supplied billboard background.',
    localize:'Use already-localized assets and copy; this preset does not translate.',
    receipt:'Reveal existing receipt rows, discounts, free items and savings sequentially.',
    stickynote:'Present the key message as an animated sticky note.',
    notes:'Text-heavy layout inspired by phone notes.',
    checkoutcart:'Reveal existing cart items, discounts and savings sequentially.',
    falling:'Products aligned in columns with a staggered falling animation.',
    whiteboard:'Whiteboard-style copy and supporting product images.',
    float:'A product hero with a tagline/price and a gentle floating animation.'
  };
  const types=Object.keys(definitions);
  function targets(variant){return variant.layers.filter(layer=>layer.kind==='asset'&&['product','panel'].includes(layer.role));}
  function apply(input,type,assets){
    if(!types.includes(type))throw Error('Choose a supported SIP layout type.');
    const v=JSON.parse(JSON.stringify(input));v.layoutType=type;v.preset=true;v.carousel=false;
    const products=targets(v),copy=v.layers.filter(layer=>layer.kind==='text'),frames=v.layers.filter(layer=>layer.kind==='asset'&&layer.role==='frame');
    const panels=products.length?products:frames;
    const animate=(layer,name,index=0,loop=false,duration=.6)=>Object.assign(layer,{animation:name,delay:Math.round(index*.18*100)/100,loop,duration});
    v.layers.forEach(layer=>{if(layer.role!=='background')Object.assign(layer,{animation:'none',delay:0,loop:false});});
    if(type==='video'){
      const video=v.layers.find(layer=>layer.kind==='asset'&&assets.find(asset=>asset.id===layer.assetId)?.mime.startsWith('video/'));
      if(!video)throw Error('The video layout needs an exported MP4 or WebM asset.');
      Object.assign(video,{x:0,y:0,w:100,h:100,fit:'contain'});
    }else if(type==='carousel'||type==='reviews'){
      v.carousel=panels.filter(layer=>assets.find(asset=>asset.id===layer.assetId)?.mime.startsWith('image/')).length>1;
      panels.forEach((layer,index)=>{Object.assign(layer,{x:5,y:8,w:90,h:80,fit:'contain'});if(!v.carousel)animate(layer,'fade',index);});
    }else if(type==='grid'){
      const columns=products.length>4?3:2,rows=Math.max(1,Math.ceil(products.length/columns));
      products.forEach((layer,index)=>{Object.assign(layer,{x:5+(index%columns)*90/columns,y:8+Math.floor(index/columns)*80/rows,w:90/columns-3,h:Math.max(1,80/rows-3),fit:'contain'});animate(layer,'zoom',index);});
    }else if(type==='rotate'){
      products.forEach((layer,index)=>{const angle=(index/Math.max(1,products.length))*Math.PI*2;Object.assign(layer,{x:40+30*Math.sin(angle),y:40-30*Math.cos(angle),w:20,h:20,fit:'contain'});});
    }else if(type==='stream'||type==='falling'){
      const columns=type==='falling'?Math.min(3,Math.max(1,products.length)):1;
      products.forEach((layer,index)=>{Object.assign(layer,{x:type==='stream'?35:5+(index%columns)*90/columns,y:type==='stream'?8+(index%3)*27:10,w:type==='stream'?30:90/columns-3,h:25,fit:'contain'});animate(layer,type,index,true,type==='stream'?7:5);layer.delay=index*.6;});
    }else if(type==='beforeafter'){
      if(panels.length!==2)throw Error('Before/after needs exactly two product/panel images, ordered before then after. Mark other images as background.');
      panels.forEach((layer,index)=>{Object.assign(layer,{x:(index%2)*50,y:8,w:50,h:84,fit:'contain'});animate(layer,'fade',index);});
    }else if(type==='pop'){
      if(panels.length<2)throw Error('Pop needs at least two product/color/design images.');
      panels.forEach(layer=>Object.assign(layer,{x:10,y:10,w:80,h:75,animation:'none'}));
    }else if(type==='landing'){
      if(!panels.length)throw Error('Landing needs section/panel images.');
      panels.forEach(layer=>Object.assign(layer,{x:5,y:5,w:90,h:90,fit:'contain'}));
    }else if(type==='billboard'){
      products.forEach((layer,index)=>{Object.assign(layer,{x:5,y:12,w:90,h:70,fit:'contain'});animate(layer,'zoom',index);});
    }else if(type==='float'){
      products.forEach((layer,index)=>{if(products.length===1)Object.assign(layer,{x:10,y:12,w:80,h:65});animate(layer,'float',index,true,3);});
    }else if(['receipt','checkoutcart','infographic','whiteboard','notes','text','stickynote'].includes(type)){
      const elements=[...copy,...products];
      elements.forEach((layer,index)=>animate(layer,type==='stickynote'?'pop':type==='notes'||type==='whiteboard'?'write':type==='receipt'||type==='checkoutcart'?'reveal':'slide-up',index,false,type==='stickynote'?.7:.6));
      if(!elements.length)frames.forEach((layer,index)=>animate(layer,'fade',index));
      if(type==='stickynote')copy.forEach(layer=>layer.rotation=-3);
    }else{[...panels,...copy].forEach((layer,index)=>animate(layer,'fade',index));}
    return v;
  }
  const css='@keyframes dl-float{from{transform:translateY(0)}to{transform:translateY(-4%)}}@keyframes dl-rotate{to{transform:rotate(360deg)}}@keyframes dl-stream{from{transform:translateX(240%);opacity:0}10%,90%{opacity:1}to{transform:translateX(-240%);opacity:0}}@keyframes dl-falling{from{transform:translateY(-180%);opacity:0}15%,85%{opacity:1}to{transform:translateY(300%);opacity:0}}@keyframes dl-reveal{from{clip-path:inset(0 0 100% 0);opacity:0}to{clip-path:inset(0);opacity:1}}@keyframes dl-write{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}@keyframes dl-pop{0%{transform:scale(.65);opacity:0}75%{transform:scale(1.05);opacity:1}100%{transform:scale(1);opacity:1}}.dl-note{background:#fff3a1;padding:12px;box-sizing:border-box;box-shadow:0 5px 12px #0002;transform:rotate(-3deg)}.dl-notes{font-family:-apple-system,BlinkMacSystemFont,Arial,sans-serif!important}.dl-orbit{position:absolute;inset:0;animation:dl-rotate 18s linear infinite}.dl-scroll{position:absolute;inset:0;overflow-x:hidden;overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain}.dl-scroll-section{position:relative;width:100%;scroll-snap-align:start}';
  root.DynamicLayoutPresets={types,definitions,apply,css};if(typeof module!=='undefined')module.exports=root.DynamicLayoutPresets;
})(globalThis);
