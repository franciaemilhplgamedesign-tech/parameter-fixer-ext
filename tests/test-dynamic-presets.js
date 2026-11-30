const assert=require('assert'),model=require('../parameter-extension/dynamic-layout-model'),presets=require('../parameter-extension/dynamic-layout-presets'),exporter=require('../parameter-extension/dynamic-layout-export'),renderer=require('../parameter-extension/dynamic-layout-render'),{checkMraidHtml}=require('../parameter-extension/mraid-checks');
assert.equal(presets.types.length,21);assert(!presets.types.includes('dynamicdate'));
const assets=[{id:'bg',name:'background.png',mime:'image/png',data:'data:image/png;base64,AQID'},{id:'a',name:'product-red.png',mime:'image/png',data:'data:image/png;base64,AQID'},{id:'b',name:'product-blue.png',mime:'image/png',data:'data:image/png;base64,AQID'},{id:'v',name:'video.mp4',mime:'video/mp4',data:'data:video/mp4;base64,AQID'}];
const layer=(id,assetId,role)=>({...model.layer(id,assetId),role});
const variant={width:360,height:640,background:'#ffffff',layers:[layer('bg','bg','background'),layer('a','a','product'),layer('b','b','product'),{...model.layer('text',''),kind:'text',text:'Offer {date:long}'}]};
class Element{constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.classList={add(){}};}append(...nodes){nodes.forEach(node=>{node.parent=this;this.children.push(node);});}replaceChildren(){this.children=[];}setAttribute(name,value){if(name.startsWith('data-'))this.dataset[name.slice(5)]=value;}querySelectorAll(name){return this.children.flatMap(child=>[child,...child.querySelectorAll(name)]).filter(node=>name==='video'?node.tag==='video':false);}pause(){} }
const descendants=node=>node.children.flatMap(child=>[child,...descendants(child)]);
for(const type of presets.types){
 const input=structuredClone(variant);if(type==='video')input.layers.push(layer('v','v','product'));
 const prepared=presets.apply(input,type,assets);
 assert.equal(prepared.layers[0].animation,'none',type+' preserves the background');assert.equal(prepared.layers[0].x,0);
 const project={version:1,title:type,assets,layouts:[{id:'test',name:type,layoutType:type,isDefault:true,variants:{portrait:prepared}}]};
 const normalized=model.validate(project),html=exporter.html(normalized),report=checkMraidHtml(html,type+'_sip.html','sip');
 assert.equal(report.errors,0,type+': '+JSON.stringify(report.findings.filter(f=>f.status==='error')));assert.equal(report.warnings,0,type+' warnings');
 const stage=new Element('main');renderer.render({createElement:tag=>new Element(tag)},stage,normalized,normalized.layouts[0].variants.portrait,'2026-11-30',model.motion,model.dateText);
 const nodes=descendants(stage);
 if(type==='rotate')assert(nodes.some(node=>node.className==='dl-orbit'));
 if(type==='landing'){assert(nodes.some(node=>node.className==='dl-scroll'));assert.equal(nodes.filter(node=>node.tag==='section').length,2);}
 if(type==='carousel')assert(nodes.some(node=>String(node.style.animation).includes('dl-carousel-motion')));
 if(type==='pop')assert.equal(nodes.filter(node=>String(node.style.animation).includes('dl-pop-switch')).length,2);
}
assert.throws(()=>presets.apply(variant,'video',assets),/video layout/);
assert.throws(()=>presets.apply({...variant,layers:[variant.layers[1]]},'beforeafter',assets),/exactly two/);
const large=presets.apply({...variant,layers:Array.from({length:100},(_,index)=>layer('p'+index,'a','product'))},'grid',assets);assert(large.layers.every(layer=>layer.h>=.1));
const now=new Date(2026,10,30,10,3);assert.equal(model.filename('',now),'SIP_DynamicLayout_113020261003.html');assert.equal(model.filename('  ',now),'SIP_DynamicLayout_113020261003.html');assert.equal(model.filename('Campaign.html',now),'Campaign.html');assert.equal(model.filename('Campaign',now),'Campaign.html');assert.equal(model.filename('folder/name?.htm',now),'folder_name_.html');assert.equal(model.filename('NUL',now),'_NUL.html');
console.log('Passed all 21 SIP type presets: safe background roles, real carousel/orbit/pop/scroll structures, Checker rules, required inputs and optional MMDDYYYYHHmm filename.');
