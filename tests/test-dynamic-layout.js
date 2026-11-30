const assert=require('assert'),fs=require('fs'),vm=require('vm');
const root=__dirname+'/../parameter-extension/',model=require(root+'dynamic-layout-model'),exporter=require(root+'dynamic-layout-export');
const {checkMraidHtml}=require(root+'mraid-checks');
const {compressCreativeHtml}=require(root+'compressor');
const renderer=require(root+'dynamic-layout-render');
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
const files=['bundle/evergreen/portrait.png','bundle/evergreen/landscape.png','bundle/cyber-monday/portrait/a.png','bundle/christmas/landscape.png'].map(name=>({name,mime:'image/png',bytes:new Uint8Array([1])}));
assert.deepEqual(model.groupFiles(files).map(group=>[group.name,group.isDefault,group.files.length]),[['evergreen',true,2],['cyber-monday',false,1],['christmas',false,1]]);
assert.equal(model.groupFiles([{...files[0],name:'cyber/portrait/a.png'}])[0].name,'cyber');
assert.throws(()=>model.groupFiles([{...files[0],name:'portrait.png'}]),/folder/);
assert.throws(()=>model.groupFiles([{...files[0],name:'evergreen/../secret.png'}]),/unsafe/);
assert.equal(model.orientation('portrait/frame.png',900,500),'portrait');
assert.equal(model.orientation('frame.png',900,500),'landscape');
const makeVariant=(width,height)=>({width,height,background:'#ffffff',carousel:false,layers:[model.layer('image','a')]});
const project={version:1,title:'Test SIP',assets:[{id:'a',name:'Figma frame.png',mime:'image/png',data:png}],layouts:[
 {id:'evergreen',folder:'evergreen',name:'Evergreen',source:'zip',isDefault:true,start:'',end:'',variants:{portrait:makeVariant(360,640),landscape:makeVariant(640,360)}},
 {id:'cyber',folder:'cyber-monday',name:'Cyber Monday',source:'zip',isDefault:false,start:'2026-11-30',end:'2026-12-06',variants:{portrait:makeVariant(360,640)}},
 {id:'christmas',folder:'christmas',name:'Christmas',source:'zip',isDefault:false,start:'2026-12-25',end:'2026-12-25',variants:{landscape:makeVariant(640,360)}}]};
assert.equal(model.select(project,'2026-11-29').id,'evergreen');assert.equal(model.select(project,'2026-11-30').id,'cyber');assert.equal(model.select(project,'2026-12-06').id,'cyber');assert.equal(model.select(project,'2026-12-07').id,'evergreen');assert.equal(model.select(project,'2026-12-25').id,'christmas');
assert.equal(model.variant(project.layouts[0],'landscape').width,640);assert.equal(model.variant(project.layouts[1],'landscape').height,640);
const allDated=structuredClone(project);allDated.layouts.shift();assert.equal(model.validate(allDated).layouts.length,2);assert.equal(model.select(allDated,'2026-11-29'),null);
const pending=structuredClone(project);pending.layouts[2].end='';assert.throws(()=>model.validate(pending),/Christmas/);assert.equal(model.validate(pending,false).layouts.length,3);
const wrongDefault=structuredClone(project);wrongDefault.layouts[1].isDefault=true;assert.throws(()=>model.validate(wrongDefault),/evergreen/);
assert.equal(model.validDay('2026-02-29'),false);assert.equal(model.validDay('2028-02-29'),true);
const injection=structuredClone(project);injection.title='</title><script>alert(1)</script>';const text=model.layer('text','');Object.assign(text,{kind:'text',text:'</script><img src=x onerror=alert(1)> {date:long}'});injection.layouts[0].variants.portrait.layers.push(text);
assert(!exporter.html(injection).includes('</script><img src=x'));
assert.equal(model.dateText('{date} / {date:long}','2026-11-30'),'November 30 / November 30, 2026');
const html=exporter.html(project),report=checkMraidHtml(html,'dynamic_sip.html','sip');assert.equal(report.errors,0,JSON.stringify(report.findings.filter(f=>f.status!=='pass')));assert.equal(report.warnings,0);
const huge=structuredClone(project);huge.assets[0].data='data:image/png;base64,'+'A'.repeat(3600000);assert(checkMraidHtml(exporter.html(huge),'dynamic_sip.html','sip').errors>0);
const unsafe=structuredClone(project);unsafe.assets[0].mime='image/svg+xml';unsafe.assets[0].data='data:image/svg+xml;base64,'+Buffer.from('<svg><image href="https://remote.test/a.png"/></svg>').toString('base64');assert.throws(()=>model.validate(unsafe),/SVG/);
const context={setTimeout,clearTimeout,URL,TextEncoder,TextDecoder,Blob,Response,AbortSignal,location:{host:'localhost'},XMLHttpRequest:class{open(){}overrideMimeType(){}},fetch};context.self=context;vm.createContext(context);vm.runInContext(fs.readFileSync(root+'vendor/html-minifier-terser.min.js','utf8'),context);global.HTMLMinifier=context.HTMLMinifier;
(async()=>{const result=await compressCreativeHtml(html);const compressed=checkMraidHtml(result.html,'dynamic_sip.html','sip');assert.equal(compressed.errors,0);assert.equal(compressed.warnings,0);assert(result.afterBytes<=report.bytes);const page=fs.readFileSync(root+'popup.html','utf8');assert(page.includes('data-suite-tab="assets">Dynamic Layout (BETA)</button>'));assert(!page.includes('id="assets-tab-export"'));assert(!page.includes('id="builder-stage"'));assert(page.includes('id="dynamic-zip"'));assert(page.includes('dynamic-layout-export.js'));console.log('Passed Dynamic Layout: ZIP folders/wrappers/path safety, evergreen + all-dated projects, inclusive dates, orientation fallback, HTML injection/SVG guards, all Checker rules, compression and 3.4 MB blocking.');})().catch(error=>{console.error(error);process.exitCode=1});
