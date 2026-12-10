const fs=require('fs'),vm=require('vm'),assert=require('assert');
const root=__dirname+'/../parameter-extension/',model=require(root+'dynamic-layout-model'),exporter=require(root+'dynamic-layout-export');
class Node{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.events={};this.type='';this.classList={add(){}};}
 append(...nodes){nodes.forEach(node=>{node.parent=this;this.children.push(node);if(node.tagName==='SCRIPT'&&node.type!=='application/json'&&!node.src&&this.execute)this.execute(node.textContent);});}
 replaceChildren(){this.children=[];}setAttribute(name,value){if(name.startsWith('data-'))this.dataset[name.slice(5)]=value;else this[name]=value;}getAttribute(name){return this[name]||null;}
 addEventListener(name,callback){(this.events[name]||=[]).push(callback);}querySelectorAll(selector){return this.children.flatMap(child=>[child,...child.querySelectorAll(selector)]).filter(node=>selector==='video'?node.tagName==='VIDEO':selector==='[data-motion]'?node.dataset.motion!==undefined:selector==='[data-slide]'?node.dataset.slide!==undefined:false);}
 contains(node){return this.children.some(child=>child===node||child.contains(node));}closest(){return null;}play(){return Promise.resolve();}pause(){}
}
function setup(){
 const messages=[],windowEvents={},parent={postMessage:data=>messages.push(data)},head=new Node('head'),body=new Node('body'),handlers={};
 const find=(node,id)=>node.id===id?node:node.children.map(child=>find(child,id)).find(Boolean);
 const document={hidden:false,head,body,getElementById:id=>find(body,id),createElement:tag=>new Node(tag),importNode:node=>node,addEventListener:(name,fn)=>(handlers[name]||=[]).push(fn)};
 const window={location:{search:'?nonce=test&date=2026-11-30'},innerWidth:360,innerHeight:640,addEventListener:(name,fn)=>(windowEvents[name]||=[]).push(fn)};
 class Parser{parseFromString(html){const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(match=>{const node=new Node('script');node.src=match[1].match(/src="([^"]+)"/)?.[1]||'';node.id=match[1].match(/id="([^"]+)"/)?.[1];node.type=match[1].match(/type="([^"]+)"/)?.[1]||'';node.textContent=match[2];return node;});const main=new Node('main');main.id='creative';const surface=new Node('div');surface.id='creative-surface';surface.append(main);const tap=new Node('button');tap.id='tap';return{body:{children:[surface,tap,...scripts]},getElementById:id=>scripts.find(script=>script.id===id),querySelectorAll:selector=>selector==='script'?scripts:selector==='style'?[...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match=>({textContent:match[1]})):[]};}}
 const context=vm.createContext({window,parent,document,URLSearchParams,Date,Intl,DOMParser:Parser,setInterval:()=>1,setTimeout:()=>1});
 body.execute=code=>{try{vm.runInContext(code,context);}catch(error){for(const callback of windowEvents.error||[])callback({message:error.message});}};
 vm.runInContext(fs.readFileSync(root+'dynamic-layout-preview.js','utf8'),context);
 return{messages,document,window,handlers,context,render:(html,source=parent,nonce='test')=>windowEvents.message.forEach(callback=>callback({source,data:{channel:'EC_DYNAMIC_SIP_PREVIEW_V1',nonce,kind:'render',html}}))};
}
const variant={width:360,height:640,background:'#ffffff',layers:[{...model.layer('text',''),kind:'text',text:'Offer {date:long}'}]};
const project={version:1,title:'Preview test',assets:[],layouts:[{id:'evergreen',isDefault:true,variants:{portrait:variant}},{id:'cyber',start:'2026-11-30',end:'2026-12-06',variants:{portrait:{...variant,background:'#123456'}}}]};
const html=exporter.html(project),test=setup();test.render(html,{});assert(!test.messages.some(message=>message.kind==='rendered'));test.render(html,undefined,'forged');assert(!test.messages.some(message=>message.kind==='rendered'));test.render(html);
assert(test.messages.some(message=>message.kind==='rendered'));assert.equal(test.document.getElementById('creative').style.background,'#123456');assert.equal(test.document.getElementById('creative').children[0].children[0].textContent,'Offer November 30, 2026');
test.document.getElementById('creative-surface').events.click[0]({type:'click',isTrusted:false,preventDefault(){}});assert(!test.messages.some(message=>message.kind==='tap'));
test.document.getElementById('creative-surface').events.click[0]({type:'click',isTrusted:true,preventDefault(){}});assert(test.messages.some(message=>message.kind==='tap'));assert.equal(vm.runInContext('typeof chrome',test.context),'undefined');
const remote=setup();remote.render(html.replace('</head>','<script src="https://remote.test/script.js"></script></head>'));assert(remote.messages.some(message=>message.kind==='error'&&message.text.includes('Unexpected external')));assert(!remote.messages.some(message=>message.kind==='rendered'));
const broken=setup();broken.render(html.replace('</body>','<script>throw Error("preview-test-error")</script></body>'));assert(broken.messages.some(message=>message.kind==='error'));assert(!broken.messages.some(message=>message.kind==='rendered'));
const manifest=JSON.parse(fs.readFileSync(root+'manifest.json'));assert(manifest.sandbox.pages.includes('dynamic-layout-preview.html'));assert(manifest.content_security_policy.sandbox.includes("connect-src 'none'"));assert(!manifest.content_security_policy.sandbox.includes('allow-same-origin'));assert(!manifest.content_security_policy.extension_pages.includes('unsafe-inline'));
console.log('Passed built-SIP preview host: generated runtime/date render, simulated clicks, no Chrome APIs, nonce/source validation, external-script rejection, error reporting and separate sandbox CSP.');
