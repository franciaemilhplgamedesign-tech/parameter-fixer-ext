const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root=__dirname+'/../parameter-extension/',nodes=new Map(),downloads=[],urls=new Map(),windowEvents={};let serial=0;
class Element{
 constructor(tag='div'){this.tag=tag;this.children=[];this.events={};this.dataset={};this.style={};this.value='';this.hidden=false;this.checked=false;this.disabled=false;this.contentWindow={messages:[],postMessage(message){this.messages.push(message);}};this.classList={add:(...names)=>{this.className=[this.className||'',...names].join(' ');},toggle:(name,on)=>{const names=new Set((this.className||'').split(' '));on?names.add(name):names.delete(name);this.className=[...names].join(' ');}};}
 get options(){return this.children;}get firstElementChild(){return this.children[0];}get clientWidth(){return 360;}
 append(...children){children.forEach(child=>{child.parent=this;this.children.push(child);});if(this.tag==='select'&&!this.value&&children[0])this.value=children[0].value;}
 replaceChildren(...children){this.children=[];if(this.tag==='select')this.value='';this.append(...children);}
 addEventListener(name,callback){this.events[name]=callback;}
 setAttribute(name,value){if(name.startsWith('data-'))this.dataset[name.slice(5)]=value;else this[name]=value;}
 removeAttribute(){}setPointerCapture(){}scrollIntoView(){this.scrolled=true;}
 querySelectorAll(selector){const all=this.children.flatMap(child=>[child,...child.querySelectorAll(selector)]);return all.filter(node=>selector==='video'?node.tag==='video':selector==='[data-motion]'?node.dataset.motion!==undefined:selector==='[data-slide]'?node.dataset.slide!==undefined:selector==='.dl-layer'?(node.className||'').split(' ').includes('dl-layer'):false);}
 getBoundingClientRect(){return{width:360,height:parseFloat(this.style.height)||640,left:0,top:0};}
 play(){return Promise.resolve();}pause(){}click(){downloads.push(this);}
 set src(value){this._src=value;if((this.tag==='img'||this.tag==='video')&&value?.startsWith('data:'))queueMicrotask(()=>{let w=360,h=640;if(value.startsWith('data:image/svg+xml;')){const svg=Buffer.from(value.split(',')[1],'base64').toString();w=Number(svg.match(/width="(\d+)"/)?.[1])||w;h=Number(svg.match(/height="(\d+)"/)?.[1])||h;}this.naturalWidth=this.videoWidth=w;this.naturalHeight=this.videoHeight=h;(this.events.load||this.events.loadedmetadata)?.();});}
 get src(){return this._src;}
}
const html=fs.readFileSync(root+'popup.html','utf8');
for(const match of html.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"[^>]*>/gi))nodes.set(match[2],new Element(match[1]));
const get=name=>nodes.get('dynamic-'+name);
const document={hidden:false,getElementById(id){const node=nodes.get(id);assert(node,'Missing UI ID '+id);return node;},createElement:tag=>new Element(tag)};
const chrome={runtime:{getURL:name=>'chrome-extension://test/'+name},tabs:{query:async()=>[]},windows:{get:async()=>({focused:true})},scripting:{executeScript:async()=>[{result:{title:'Figma fixture',labels:['Portrait','Landscape']}}]}};
const c={console,document,window:{addEventListener:(name,fn)=>windowEvents[name]=fn},chrome,Blob,Response,AbortSignal,TextEncoder,TextDecoder,Uint8Array,Uint32Array,DataView,ArrayBuffer,URL:class extends URL{static createObjectURL(blob){const url='blob:test/'+(++serial);urls.set(url,blob);return url;}static revokeObjectURL(url){urls.delete(url);}},Date,Intl,btoa,atob,fetch,DecompressionStream,CompressionStream,ResizeObserver:class{constructor(callback){this.callback=callback;}observe(){this.callback();}},crypto:{randomUUID:()=>String(++serial)},setInterval:()=>1,setTimeout:(fn,ms)=>{const timer=setTimeout(fn,ms);timer.unref();return timer;},clearTimeout,XMLHttpRequest:class{open(){}overrideMimeType(){}},location:{host:'localhost'}};c.self=c;
c.clearInterval=()=>{};
vm.createContext(c);for(const name of ['vendor/acorn.js','creative-source.js','sprt-tools.js','mraid-checks.js','vendor/html-minifier-terser.min.js','compressor.js','review-zip.js','figma-assets-import.js','dynamic-layout-presets.js','dynamic-layout-model.js','dynamic-layout-render.js','dynamic-layout-export.js','dynamic-layout.js'])vm.runInContext(fs.readFileSync(root+name,'utf8'),c,{filename:name});
async function change(name,value){get(name).value=value;await get(name).events.change?.();}
(async()=>{
 assert.equal(get('project-tools').hidden,true);assert.equal(get('built-open').disabled,true);
 await get('figma-check').events.click();assert(get('figma-status').textContent.includes('Focus'));
 chrome.tabs.query=async()=>[{id:7,windowId:1,url:'https://www.figma.com/design/ExampleDesignFileKey/Reference?node-id=12-34'}];
 await get('figma-check').events.click();assert(get('figma-status').textContent.includes('linked node 12-34'));assert(get('figma-status').textContent.includes('do not include exportable'));
 c.entries=['evergreen/portrait.svg','evergreen/landscape.svg','cyber/portrait.svg','third/portrait.svg'].map(name=>({name,text:'<svg xmlns="http://www.w3.org/2000/svg" width="'+(name.includes('landscape')?640:360)+'" height="'+(name.includes('landscape')?360:640)+'"><rect width="100%" height="100%" fill="blue"/></svg>'}));
 const zip=vm.runInContext('makeZip(entries)',c);get('zip').files=[{name:'layouts.zip',size:zip.size,arrayBuffer:()=>zip.arrayBuffer()}];await get('zip').events.change();
 assert.equal(get('project-tools').hidden,false);assert.equal(get('layout').options.length,3);assert.equal(get('default').checked,true);assert.equal(get('start').disabled,false);assert.equal(get('schedule').hidden,true);assert.equal(get('built-open').disabled,false);
 await get('export').events.click();assert(get('status').textContent.includes('Set a valid date'));assert.equal(downloads.length,0);
 const values=get('layout').options.map(option=>option.value);
 for(const [index,start,end] of [[1,'2026-11-30','2026-12-06'],[2,'2026-12-25','2026-12-25']]){await change('layout',values[index]);await change('start',start);await change('end',end);}
 await change('layout',values[0]);await change('orientation','landscape');assert.equal(get('stage').style.width,'640px');await change('orientation','portrait');
 await change('layers',get('layers').options[0].value);await change('role','product');await change('layout-type','float');await get('apply-preset').events.click();
 assert(get('status').textContent.includes('Applied float'));get('preview-date').value='2026-11-30';await get('test-date').events.click();assert(get('status').textContent.includes('cyber'));
 await get('built-open').events.click();assert.equal(get('built-preview').hidden,false);assert(get('bytes').textContent.includes('0 errors'));assert.equal(get('built-preview').scrolled,true);
 const frame=get('built-frame'),nonce=new URL(frame.src).searchParams.get('nonce');assert(frame.src.includes('date=2026-11-30'));
 windowEvents.message({source:frame.contentWindow,data:{channel:'EC_DYNAMIC_SIP_PREVIEW_V1',nonce,kind:'ready'}});assert(frame.contentWindow.messages[0].html.includes('dynamic-layout-project'));
 windowEvents.message({source:frame.contentWindow,data:{channel:'EC_DYNAMIC_SIP_PREVIEW_V1',nonce,kind:'rendered'}});assert(get('built-status').textContent.includes('Built HTML is running'));
 windowEvents.message({source:{},data:{channel:'EC_DYNAMIC_SIP_PREVIEW_V1',nonce,kind:'error',text:'forged'}});assert(!get('built-status').textContent.includes('forged'));
 await change('built-orientation','landscape');assert.equal(get('built-frame-wrap').style.aspectRatio,'640/360');
 get('export-filename').value='My_Campaign.html';get('export-filename').events.input();await get('export').events.click();assert.equal(downloads.at(-1).download,'My_Campaign.html');
 get('export-filename').value='';get('export-filename').events.input();await get('export').events.click();assert(/^SIP_DynamicLayout_\d{12}\.html$/.test(downloads.at(-1).download));
 get('built-close').events.click();assert.equal(frame.src,'about:blank');assert.equal(get('built-preview').hidden,true);
 await get('save').events.click();const saved=JSON.parse(await urls.get(downloads.at(-1).href).text());assert.equal(saved.layouts.length,3);assert.equal(saved.layouts[0].layoutType,'float');
 console.log('Passed rebuilt panel: focused-Figma checks, ZIP import/dimensions, 3-layout schedule blocking, evergreen, orientations, product preset, actual HTML payload preview, nonce/source isolation, custom/timestamp filenames, save and preview cleanup.');
})().catch(error=>{console.error(error);process.exitCode=1});
