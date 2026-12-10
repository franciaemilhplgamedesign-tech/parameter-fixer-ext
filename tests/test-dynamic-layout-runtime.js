const assert=require('assert'),vm=require('vm'),model=require('../parameter-extension/dynamic-layout-model'),renderer=require('../parameter-extension/dynamic-layout-render'),{runtime}=require('../parameter-extension/dynamic-layout-export');
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.style={};this.dataset={};this.classList={add(){}};this.hidden=false;}
 setAttribute(name,value){if(name.startsWith('data-'))this.dataset[name.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;else this[name]=value;}
 append(node){node.parent=this;this.children.push(node);}replaceChildren(){this.children=[];}
 addEventListener(name,fn){this.events[name]=fn;}querySelectorAll(selector){const all=this.children.flatMap(child=>[child,...child.querySelectorAll(selector)]);return all.filter(node=>selector==='video'?node.tag==='video':selector==='[data-slide]'?node.dataset.slide!==undefined:node.dataset.motion!==undefined);}
 contains(node){return this.children.some(child=>child===node||child.contains(node));}closest(){return this.hidden?this:this.parent?.closest()||null;}play(){this.played=(this.played||0)+1;return Promise.resolve();}pause(){this.paused=(this.paused||0)+1;}
}
function launch(project,search='?date=2026-11-29',loading=false){
 const stage=new Element('main'),tap=new Element('button'),handlers={},events={},intervals=[],timeouts=[],bridgeEvents={},calls=[];
 const document={hidden:false,body:{style:{}},getElementById:id=>id==='dynamic-layout-project'?{textContent:JSON.stringify(project)}:id==='creative'?stage:tap,createElement:tag=>new Element(tag),addEventListener:(name,fn)=>handlers[name]=fn};
 const window={innerWidth:360,innerHeight:780,location:{search},addEventListener:(name,fn)=>events[name]=fn,mraid:{getState:()=>loading?'loading':'default',isViewable:()=>true,open:target=>calls.push(target),addEventListener:(name,fn)=>bridgeEvents[name]=fn},clickTag:'platform-only'};
 const context=vm.createContext({document,window,Date,URLSearchParams,Intl,setInterval:fn=>intervals.push(fn),setTimeout:fn=>timeouts.push(fn)});
 vm.runInContext('('+runtime.toString()+')('+[model.select,model.variant,model.motion,model.dateText,renderer.render].map(fn=>fn.toString()).join(',')+')',context);
 return{stage,tap,document,window,handlers,events,intervals,timeouts,bridgeEvents,calls};
}
const v=(width,height)=>({width,height,background:'#abcdef',layers:[{...model.layer('v','video'),kind:'asset'}]});
const project={version:1,title:'Runtime',assets:[{id:'video',mime:'video/mp4',data:'data:video/mp4;base64,AQID'}],layouts:[{id:'default',isDefault:true,variants:{portrait:v(360,640),landscape:v(640,360)}},{id:'cyber',isDefault:false,start:'2026-11-30',end:'2026-12-06',variants:{portrait:{...v(360,640),background:'#ff0000'}}}]};
const t=launch(project);assert.equal(t.stage.style.background,'#abcdef');const video=t.stage.querySelectorAll('video')[0];assert(video.played);
t.document.hidden=true;t.handlers.visibilitychange();assert(video.paused);t.document.hidden=false;t.handlers.visibilitychange();assert(video.played>1);
t.bridgeEvents.viewableChange(false);assert(video.paused>1);t.bridgeEvents.viewableChange(true);assert(video.played>2);
t.tap.events.click();t.tap.events.click({type:'click',isTrusted:false,preventDefault(){}});assert.equal(t.calls.length,0,'missing and synthetic clicks are rejected');
t.tap.events.click({type:'click',isTrusted:true,preventDefault(){}});assert.deepEqual(t.calls,['platform-only']);
t.window.location.search='?date=2026-11-30';t.intervals[0]();assert.equal(t.stage.style.background,'#ff0000');assert(video.paused>2);
t.window.innerWidth=1280;t.window.innerHeight=720;t.window.location.search='?date=2026-12-07';t.events.resize();assert.equal(t.stage.style.width,'640px');assert(t.stage.style.transform.includes('scale(2)'));
const noDefault=structuredClone(project);noDefault.layouts.shift();const blank=launch(noDefault);assert.equal(blank.stage.hidden,true);assert.equal(blank.stage.children.length,0);blank.tap.events.click({type:'click',isTrusted:true,preventDefault(){}});assert.equal(blank.calls.length,0);
const loading=launch(project,'?date=2026-11-29',true);assert.equal(loading.stage.children.length,0);loading.bridgeEvents.ready();assert(loading.stage.children.length>0);
console.log('Passed Dynamic Layout runtime: inclusive schedules, true empty off-date state without evergreen, orientation switching, video pause/resume, live click target, full-screen tap and SDK readiness.');
