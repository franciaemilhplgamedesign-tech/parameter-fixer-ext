function formatCreativeSize(bytes){return (bytes/1048576).toFixed(2)+' MB';}
function isLocalCreativeUrl(input){
 try{const u=new URL(input);return u.protocol==='file:'?/\.html?$/i.test(u.pathname):['http:','https:'].includes(u.protocol)&&(['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.hostname.endsWith('.localhost'));}catch(_){return false;}
}
function creativeSizeProfile(html,sourceUrl='',mode='auto'){
 let type=mode==='mip'||mode==='sip'?mode:null,reason=type?'manual selection':'';
 let filename=sourceUrl;try{filename=decodeURIComponent(new URL(sourceUrl).pathname);}catch(_){}
 if(!type&&/(?:^|[_/.-])mip(?:[_/.-]|$)/i.test(filename)){type='mip';reason='filename';}
 if(!type&&/(?:^|[_/.-])sip(?:[_/.-]|$)/i.test(filename)){type='sip';reason='filename';}
 if(!type&&/title\s*:\s*["']End Scene["']|kind["']?\s*:\s*["'](?:endscene|game|scratch|spinwheel|quiz)["']|__eccFrameDocument\(\w+,/i.test(html)){type='mip';reason='interactive/end-scene structure';}
 return {type:type||'unknown',mode,reason:reason||'type not resolved; conservative SIP cap',limitBytes:type==='mip'?5*1048576:Math.floor(3.4*1048576),label:type==='mip'?'MIP · 5 MB':type==='sip'?'SIP · 3.4 MB':'Unknown type · conservative 3.4 MB'};
}
function checkMraidHtml(html,sourceUrl='',creativeType='auto'){
 const findings=[];
 const analysis=typeof CreativeSource!=='undefined'?CreativeSource.analyze(html):typeof require==='function'?require('./creative-source').analyze(html):null;
 function add(id,title,status,description,evidence=''){
  const index=evidence?html.indexOf(evidence):-1;
  findings.push({id,title,status,description,evidence:evidence.slice(0,220),line:index>=0?html.slice(0,index).split('\n').length:null});
 }
 const bytes=new TextEncoder().encode(html).length;
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
 const code=scripts.filter(m=>!(/\btype\s*=\s*["']application\/(?:json|ld\+json)["']/i.test(m[1]))).map(m=>m[2]).join('\n').replace(/data:[\w.+/-]+(?:;[\w=.+-]+)*;base64,[A-Za-z0-9+/=]+/g,'data:asset;base64,');
 const bridge=scripts.filter(m=>/\bsrc\s*=\s*["'][^"']*\bmraid(?:\.min)?\.js(?:[?#][^"']*)?["']/i.test(m[1]));
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||'';
 const validBridge=bridge.length===1&&/\bsrc\s*=\s*["']mraid\.js["']/i.test(bridge[0][1])&&head.includes(bridge[0][0]);
 add('bridge','MRAID bridge',validBridge?'pass':'error',validBridge?'One relative mraid.js declaration in head.':'Declare exactly one <script src="mraid.js"></script> in head.',bridge[0]?.[0]||'');
 const state=/(?:\bgetState\s*\(\s*\)\s*={2,3}\s*["']loading["']|["']loading["']\s*={2,3}\s*[\w.]+\.getState\s*\(\s*\))/.test(code);
 const ready=/addEventListener\s*\(\s*["']ready["']/.test(code);
 add('ready','Bridge readiness gate',state&&ready?'pass':'warning',state&&ready?'Loading-state comparison and ready listener detected. Initialization order still needs runtime QA.':'Loading-state comparison and/or ready listener missing. Ensure initialization waits for the bridge.');
 const opens=/\.open\s*\(/.test(code)&&/\bmraid\b/.test(code);
 add('click','MRAID clickthrough',/\bmraid\.open\s*\(/.test(code)?'pass':opens?'warning':'error',/\bmraid\.open\s*\(/.test(code)?'Direct mraid.open call detected; exercise the CTA in a real container.':opens?'Possible aliased bridge.open call. Verify the alias and CTA wiring manually.':'No identifiable MRAID clickthrough found.');
 const windowOpen=code.match(/\bwindow\.open\s*\([^\n;]{0,150}/);
 add('window-open','Browser window.open fallback',windowOpen?'warning':'pass',windowOpen?'Browser fallback found. Verify it cannot run instead of mraid.open inside the ad container.':'No direct window.open call found.',windowOpen?.[0]||'');
 const redirect=code.match(/(?:\b(?:window\.)?location\.(?:href\s*=(?!=|>)|assign\s*\(|replace\s*\())[^\n;]{0,140}/);
 add('navigation','Direct page redirects',redirect?'warning':'pass',redirect?'Potential direct navigation found; inspect whether this is a CTA redirect or legitimate internal state handling.':'No direct location navigation detected.',redirect?.[0]||'');
 const media=/<(?:video|audio)\b|new\s+(?:Audio|AudioContext)|createElement\s*\(\s*["'](?:video|audio)["']|data:(?:video|audio)\//i.test(html);
 const visibility=/isViewable\s*\(/.test(code)&&/["']viewableChange["']/.test(code);
 add('viewability','Media viewability',!media||visibility?'pass':'warning',!media?'No media detected.':visibility?'Viewability signals detected; verify media pauses/resumes correctly.':'Media found without both isViewable() and viewableChange.');
 const reserved=new Set();
 const clickAnalyses=[analysis];
 if(analysis){const pending=analysis.documents.map(html=>({html,depth:1})),seen=new Set([html]);let budget=16000000;while(pending.length){const item=pending.shift();if(seen.has(item.html)||item.html.length>budget)continue;seen.add(item.html);budget-=item.html.length;const nested=typeof CreativeSource!=="undefined"?CreativeSource.analyze(item.html):require("./creative-source").analyze(item.html);clickAnalyses.push(nested);if(item.depth<2)pending.push(...nested.documents.map(html=>({html,depth:item.depth+1})));}}
 const cachedBridge=new Set();
 for(const inspected of clickAnalyses)if(inspected)for(const node of inspected.nodes){
  const live=n=>n?.type==="MemberExpression"&&n.object.name==="window"&&inspected.property(n)==="mraid";
  if(node.type==="VariableDeclarator"&&node.id.type==="Identifier"&&(live(node.init)||node.init?.type==="LogicalExpression"&&["||","??"].includes(node.init.operator)&&live(node.init.left)))cachedBridge.add(node.id.name);
 }
 add("mraid-cache","Live MRAID bridge reference",cachedBridge.size?"warning":"pass",cachedBridge.size?"Cached window.mraid reference(s): "+[...cachedBridge].join(", ")+". Read window.mraid live for each CTA open; a cached bridge may be stale or captured before injection. Includes supported decoded end scenes. Review before changing readiness or fallback behavior.":"No cached window.mraid variable detected in inspected source or supported decoded end scenes.");
 if(analysis)for(const inspected of clickAnalyses)for(const n of inspected.nodes){
  const parent=inspected.parents.get(n);
  if(n.type==='Identifier'&&['clickTag1','clickthrough','clickThrough','openClickThrough'].includes(n.name))reserved.add(n.name);
  if(n.type==='Identifier'&&n.name==='clickTag'&&!(parent?.type==='MemberExpression'&&parent.object.name==='window'&&parent.property===n&&!parent.computed))reserved.add('bare/local clickTag');
  if(n.type==='MemberExpression'&&n.object.name==='window'){
   const name=inspected.property(n);
   if(['clickTag1','clickthrough','clickThrough','openClickThrough'].includes(name))reserved.add(name);
   if(name==='clickTag'&&((parent?.type==='AssignmentExpression'&&parent.left===n)||(parent?.type==='UpdateExpression')))reserved.add('assignment to window.clickTag');
  }
 }else for(const name of ['clickTag1','clickthrough','clickThrough','openClickThrough'])if(new RegExp('\\b'+name+'\\b').test(code))reserved.add(name);
 add('clicktag','Click tracking (reserved names)',reserved.size?'error':'pass',reserved.size?'Reserved click identifier(s): '+[...reserved].join(', ')+'. Only the platform-injected window.clickTag may be read. Rename local aliases and preserve the injected target; reserved names can prevent tap redirects.':'No reserved click aliases or local clickTag overrides detected. Use only the platform-injected window.clickTag for tracking.');
 const touch=/["']touchend["']/.test(code)&&/["'](?:click|pointerup)["']/.test(code);
 add('tap','Touch/click duplication',touch&&!/(?:lastTap|debounc|preventDefault|timeStamp)/i.test(code)?'warning':'pass',touch?'Multiple input types detected; verify one CTA per tap.':'No overlapping touchend/click handling detected.');
 const automaticClicks=clickAnalyses.filter(Boolean).map(item=>checkAutomaticClickThrough(item));
 const clickRisks=automaticClicks.filter(item=>item.status!=='pass');
 add('auto-click','No automatic click-through',clickRisks.some(item=>item.status==='error')?'error':clickRisks.length?'warning':'pass',clickRisks.length?[...new Set(clickRisks.map(item=>item.description))].join(' '):'No automatic click-through path detected in inspected JavaScript. Static inspection is not proof of runtime behavior.',clickRisks[0]?.evidence||'');
 const remotes=[],dynamicAssets=[];
 // Inspect actual markup separately from JavaScript template source.
 const markup=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,tag=>tag.slice(0,tag.indexOf('>')+1)+'</script>');
 for(const m of markup.matchAll(/<(?:script|link|img|video|audio|source)\b[^>]*?\b(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi)){
  if(/(?:^|\/)mraid(?:\.min)?\.js(?:[?#].*)?$/i.test(m[1]))continue;
  if(!/^(?:data:|blob:|#)/i.test(m[1]))remotes.push(m[1]);
 }
 function cssAssets(text){text=text.replace(/&amp;/gi,'&').replace(/&amp;/gi,'&').replace(/&quot;|&#34;/gi,'"').replace(/&apos;|&#39;/gi,"'");for(const m of text.matchAll(/url\(\s*["']?([^\s)'"\n]+)["']?\s*\)/gi))if(!/^(?:data:|blob:|#)/i.test(m[1]))remotes.push(m[1]);}
 cssAssets(markup);
 if(analysis)for(const node of analysis.nodes){
  if(node.type==='Literal'&&typeof node.value==='string'&&/url\(/i.test(node.value))cssAssets(node.value);
  if(node.type==='TemplateLiteral'&&node.quasis.some(q=>/url\(/i.test(q.value.cooked||''))){
   const value=analysis.resolve(node);if(typeof value?.value==='string')cssAssets(value.value);else dynamicAssets.push('Dynamic CSS asset expression');
  }
  if(node.type==='Property'&&['src','poster','lineImage'].includes(node.key.name??node.key.value)){
   const value=analysis.resolve(node.value)?.value;if(typeof value==='string'&&value&&!/^(?:data:|blob:|#)|(?:^|\/)mraid\.js$/i.test(value))remotes.push(value);
  }
 }
 if(analysis?.failures.length)add('source-parser','JavaScript inspection coverage','warning',analysis.failures.length+' script block(s) could not be parsed. Dynamic asset/end-scene inspection is incomplete; review these blocks manually.');
 add('assets','Self-contained assets',remotes.length?'error':dynamicAssets.length?'warning':'pass',remotes.length?remotes.length+' external or unbundled asset references found (excluding mraid.js). Inline creative dependencies.':dynamicAssets.length?'No literal external asset found; '+dynamicAssets.length+' dynamic CSS expression(s) require runtime verification. Interpolated expressions are not external filenames.':'No external/local asset references found in supported HTML/CSS patterns.',remotes[0]||'');
 const apiPatterns={fetch:/\bfetch\s*\(/,XMLHttpRequest:/\bXMLHttpRequest\b/,WebSocket:/\bWebSocket\b/,EventSource:/\bEventSource\b/,sendBeacon:/\bsendBeacon\b/};
 const apis=Object.keys(apiPatterns).filter(name=>apiPatterns[name].test(code));
 const remote=code.match(/(?:\bfetch|new\s+(?:window\.)?(?:WebSocket|EventSource))\s*\(\s*["'](?:https?:|wss?:|\/\/)[^"']+["']/);
 const blocked=/id=["']ec-offline-network-guard-v1["']/.test(html);
 add('network','No external network calls',remote&&!blocked?'error':apis.length?'warning':'pass',apis.length?'Networking API(s) present ('+apis.join(', ')+'). '+(blocked?'A runtime remote-network blocker is installed. Source-level API presence remains; verify offline behavior.':remote?'A remote endpoint is visible. Remove the dependency or explicitly apply an offline blocker and verify functionality.':'Verify none target a remote host. API presence alone does not prove a connection is made.'):'No supported networking API patterns detected.',remote?.[0]||'');
 const usesWebgl=/getContext\s*\(\s*["'](?:webgl2?|experimental-webgl)["']|\bWebGL(?:2)?RenderingContext\b|\bWebGLRenderer\b|\bOffscreenCanvas\b/.test(code);
 const loss=/["']webglcontextlost["']/.test(code),guarded=/id=["']ec-webgl-fallback-v1["']/.test(html);
 const nativeFallback=loss&&/webgl[^\n]{0,100}(?:not supported|unavailable|failed)|(?:show|display|render)[\w$]*Fallback/i.test(code)&&/if\s*\(\s*![\w$]+\s*\)/.test(code);
 add('webgl','WebGL fallback (if WebGL used)',!usesWebgl||(guarded&&!/\bOffscreenCanvas\b/.test(code))||nativeFallback?'pass':'warning',!usesWebgl?'No supported WebGL usage patterns detected.':guarded&&/\bOffscreenCanvas\b/.test(code)?'HTML canvas safeguard installed; OffscreenCanvas/worker fallback still requires manual source handling.':guarded?'Visible initialization-failure/context-loss safeguard installed for HTML canvas WebGL. Test it in the target container.':nativeFallback?'Context-loss handling and fallback signals detected; manually verify init-failure and visible fallback behavior.':loss?'WebGL context-loss listener detected, but visible fallback/init-failure handling could not be verified.':'WebGL used with no context-loss handling. Add a visible fallback for initialization failure and context loss.');
 const profile=creativeSizeProfile(html,sourceUrl,creativeType);
 add('size','HTML size ('+profile.label+')',bytes>profile.limitBytes?'error':'pass',formatCreativeSize(bytes)+' / '+formatCreativeSize(profile.limitBytes)+' ('+bytes.toLocaleString('en-US')+' / '+profile.limitBytes.toLocaleString('en-US')+' bytes). Windows sizing: 1 MB = 1,048,576 bytes; detected by '+profile.reason+'.');
 if(profile.type==='unknown')add('creative-type','Creative type','warning','Could not determine MIP or SIP confidently. Select the correct type in Checker; until then the stricter 3.4 MB cap is used.');
 const encoded=/data:text\/html|DecompressionStream|srcDoc\s*:|\.srcdoc\s*=/i.test(html);
 add('embedded','Embedded document coverage',encoded?'warning':'pass',encoded?'Embedded/encoded HTML detected. This report covers the outer source; inspect each decoded end card separately.':'No supported embedded-document patterns detected.');
 const endScene=checkMipEndScenes(html,sourceUrl,analysis,profile.type==='mip');
 if(endScene)add('end-scene', 'MIP end-scene Base64 packaging (project policy)',endScene.status,endScene.description,endScene.evidence);
 const languageDeclaration=checkSupportedLanguageDeclaration(html,analysis);
 add('acs-languages','Supported language declaration (client rule)',languageDeclaration.status,languageDeclaration.description,languageDeclaration.evidence);
 const errors=findings.filter(f=>f.status==='error').length,warnings=findings.filter(f=>f.status==='warning').length;
 return {sourceUrl,bytes,profile,checkedAt:Date.now(),findings,errors,warnings,issues:errors+warnings,scope:'Static source inspection, not MRAID certification. Minified aliases, comments and dynamically constructed code require manual review.'};
}
if(typeof module!=='undefined')module.exports={isLocalCreativeUrl,checkMraidHtml,creativeSizeProfile,formatCreativeSize,checkSupportedLanguageDeclaration};

// Static call-graph inspection: source and decoded creatives are never executed.
function checkAutomaticClickThrough(analysis,depth=0){
 const nodes=analysis.nodes,parents=analysis.parents,functions=nodes.filter(node=>['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(node.type));
 const taps=new Set(['click','pointerup','pointerdown','touchend','touchstart','mouseup','mousedown','keydown','keyup']);
 const automaticEvents=new Set(['load','DOMContentLoaded','readystatechange','ready','viewableChange','exposureChange','visibilitychange','resize','orientationchange','loadeddata','canplay','play','playing','ended','timeupdate','error','pageshow']);
 const globalTargets=new Set(['window','document','body','html']),owners=new WeakMap(),edges=new Map(),listeners=[],schedules=[],stringSchedules=[],synthetic=[],sinks=[];
 const unwrap=node=>node?.type==='ChainExpression'?node.expression:node;
 const property=node=>node?.computed?analysis.resolve(node.property)?.value:node?.property?.name;
 const ancestors=node=>{const result=[];for(let parent=parents.get(node);parent;parent=parents.get(parent))result.push(parent);return result;};
 function owner(node){if(owners.has(node))return owners.get(node);const result=ancestors(node).find(parent=>functions.includes(parent))||null;owners.set(node,result);return result;}
 function resolveFunction(input,reference=input,seen=new Set()){
  const node=unwrap(input);if(!node||seen.has(node)||seen.size>12)return null;seen=new Set(seen);seen.add(node);
  if(functions.includes(node))return node;
  if(node.type==='Identifier'){
   const bound=analysis.binding(node,node.name);if(bound)return resolveFunction(bound,reference,seen);
   const path=ancestors(reference);
   if(path.some(parent=>functions.includes(parent)&&parent.params.some(param=>param.type==='Identifier'&&param.name===node.name)))return null;
   const candidates=functions.filter(fn=>fn.type==='FunctionDeclaration'&&fn.id?.name===node.name).map(fn=>({fn,parent:parents.get(fn)})).filter(item=>path.includes(item.parent)||item.parent?.type==='Program');
   candidates.sort((a,b)=>(path.includes(a.parent)?path.indexOf(a.parent):9999)-(path.includes(b.parent)?path.indexOf(b.parent):9999));
   if(candidates.length>1&&candidates[0].parent===candidates[1].parent)return null;
   return candidates[0]?.fn||null;
  }
  if(node.type==='MemberExpression'){
   const key=property(node);
   if(['window','self','globalThis'].includes(node.object.name)){
    const bound=analysis.binding(node,'window.'+key);if(bound)return resolveFunction(bound,reference,seen);
    return functions.find(fn=>fn.type==='FunctionDeclaration'&&fn.id?.name===key&&parents.get(fn)?.type==='Program')||null;
   }
   const object=node.object.type==='Identifier'?analysis.binding(node.object,node.object.name):node.object;
   const entry=object?.type==='ObjectExpression'?object.properties.find(item=>item.type==='Property'&&(item.key.name??item.key.value)===key):null;
   if(entry)return resolveFunction(entry.value,reference,seen);
  }
  return null;
 }
 function target(input,seen=new Set()){
  const node=unwrap(input);if(!node||seen.has(node)||seen.size>10)return null;seen=new Set(seen);seen.add(node);
  if(node.type==='Identifier'){
   if(['window','self','globalThis'].includes(node.name))return 'window';if(node.name==='document')return 'document';
   const bound=analysis.binding(node,node.name);return bound?target(bound,seen):null;
  }
  if(node.type==='MemberExpression'){
   if(target(node.object,seen)==='document')return property(node)==='body'?'body':property(node)==='documentElement'?'html':null;
  }
  if(node.type==='CallExpression'&&node.callee.type==='MemberExpression'&&target(node.callee.object,seen)==='document'){
   const value=analysis.resolve(node.arguments[0])?.value;if(typeof value!=='string')return null;
   return property(node.callee)==='getElementById'?'#'+value:property(node.callee)==='querySelector'?value.trim():null;
  }
  return null;
 }
 function mraid(input,seen=new Set()){
  const node=unwrap(input);if(!node||seen.has(node)||seen.size>10)return false;seen=new Set(seen);seen.add(node);
  if(node.type==='Identifier')return node.name==='mraid'||mraid(analysis.binding(node,node.name),seen);
  if(node.type==='MemberExpression')return property(node)==='mraid'&&['window','self','globalThis'].includes(node.object.name);
  if(node.type==='LogicalExpression')return mraid(node.left,seen)||mraid(node.right,seen);
  return false;
 }
 function eventNames(node){
  const value=analysis.resolve(node)?.value;if(typeof value==='string')return [value];
  if(node?.type==='Identifier')for(const fn of ancestors(node).filter(parent=>functions.includes(parent))){
   const call=parents.get(fn);if(fn.params[0]?.name===node.name&&call?.type==='CallExpression'&&property(call.callee)==='forEach'){
    const values=analysis.resolve(call.callee.object)?.value;if(Array.isArray(values)&&values.length<=30&&values.every(item=>typeof item==='string'))return values;
   }
  }
  return [];
 }
 const edge=(from,to)=>{if(!edges.has(from))edges.set(from,new Set());edges.get(from).add(to);};
 function unreachable(node){
  for(let child=node,parent=parents.get(child);parent;child=parent,parent=parents.get(parent)){
   if(parent.type==='IfStatement'||parent.type==='ConditionalExpression'){
    const value=analysis.resolve(parent.test)?.value;
    if(value===false&&child===parent.consequent||value===true&&child===parent.alternate)return true;
   }
   if(parent.type==='LogicalExpression'&&child===parent.right){const value=analysis.resolve(parent.left)?.value;if(value===false&&parent.operator==='&&'||value===true&&parent.operator==='||')return true;}
  }return false;
 }
 for(const node of nodes){
  if(unreachable(node))continue;
  if(node.type==='CallExpression'){
   const callee=unwrap(node.callee),from=owner(node),resolved=resolveFunction(callee,node);
   if(resolved)edge(from,resolved);
   if(callee?.type==='MemberExpression'){
    const method=property(callee),receiver=target(callee.object);
    if(method==='open'&&(mraid(callee.object)||receiver==='window'))sinks.push({owner:from,label:mraid(callee.object)?'mraid.open()':'window.open()'});
    if(method==='addEventListener')for(const event of eventNames(node.arguments[0])){const fn=resolveFunction(node.arguments[1],node);if(fn)listeners.push({event,target:receiver,fn});}
    if(['click','dispatchEvent'].includes(method)){
     const event=method==='click'?'click':node.arguments[0]?.type==='NewExpression'?analysis.resolve(node.arguments[0].arguments[0])?.value:null;
     const options=node.arguments[0]?.arguments?.[1],bubbles=method==='click'||options?.type==='ObjectExpression'&&options.properties.some(p=>(p.key.name??p.key.value)==='bubbles'&&p.value.value===true);
     if(taps.has(event))synthetic.push({owner:from,event,target:receiver,bubbles});
    }
    if(['forEach','map','filter','find','some','every'].includes(method)&&Array.isArray(analysis.resolve(callee.object)?.value)){const fn=resolveFunction(node.arguments[0],node);if(fn)edge(from,fn);}
    if(['then','catch','finally'].includes(method))for(const callback of node.arguments){const fn=resolveFunction(callback,node);if(fn)schedules.push({owner:from,fn,label:'Promise continuation'});}
   }
   const timer=callee?.type==='Identifier'?callee.name:callee?.type==='MemberExpression'&&target(callee.object)==='window'?property(callee):null;
   if(['setTimeout','setInterval','requestAnimationFrame','queueMicrotask'].includes(timer)){
    const fn=resolveFunction(node.arguments[0],node);if(fn)schedules.push({owner:from,fn,label:timer});
    else if(['setTimeout','setInterval'].includes(timer)){
     const text=analysis.resolve(node.arguments[0])?.value;
     if(typeof text==='string'){
      if(depth>=2||text.length>200000)stringSchedules.push({owner:from,status:'warning'});
      else{const parser=typeof CreativeSource!=='undefined'?CreativeSource:require('./creative-source'),result=checkAutomaticClickThrough(parser.analyze('<script>'+text+'</script>'),depth+1);if(result.status!=='pass')stringSchedules.push({owner:from,status:result.status});}
     }
    }
   }
  }
  if(node.type==='AssignmentExpression'&&node.left.type==='MemberExpression'){
   const name=property(node.left),fn=resolveFunction(node.right,node);if(typeof name==='string'&&name.startsWith('on')&&fn)listeners.push({event:name.slice(2),target:target(node.left.object),fn});
  }
 }
 const reaches=new Set(sinks.map(sink=>sink.owner));let changed=true;
 while(changed){changed=false;for(const [from,targets]of edges)if(!reaches.has(from)&&[...targets].some(fn=>reaches.has(fn))){reaches.add(from);changed=true;}}
 function eventGuard(fn){
  if(!fn?.params[0]||fn.params[0].type!=='Identifier'||fn.body.type!=='BlockStatement')return false;
  const event=fn.params[0].name;
  function rejects(node){
   if(node?.type==='LogicalExpression'&&node.operator==='||')return rejects(node.left)||rejects(node.right);
   const member=expression=>expression?.type==='MemberExpression'&&expression.object.name===event&&property(expression)==='isTrusted';
   return node?.type==='UnaryExpression'&&node.operator==='!'&&member(node.argument)||node?.type==='BinaryExpression'&&((['!==','!='].includes(node.operator)&&member(node.left)&&node.right.value===true)||(['===','=='].includes(node.operator)&&member(node.left)&&node.right.value===false));
  }
  const statement=fn.body.body.find(item=>!item.directive);
  const returns=statement?.consequent?.type==='BlockStatement'?statement.consequent.body[0]:statement?.consequent;
  return statement?.type==='IfStatement'&&rejects(statement.test)&&returns?.type==='ReturnStatement'&&(!returns.argument||returns.argument.type==='Literal');
 }
 const contexts=new Map([[null,new Set(['auto'])]]);
 function mark(fn,kind){if(kind==='auto'&&eventGuard(fn))kind='guarded';if(!contexts.has(fn))contexts.set(fn,new Set());if(contexts.get(fn).has(kind))return false;contexts.get(fn).add(kind);return true;}
 for(const listener of listeners){if(taps.has(listener.event))mark(listener.fn,'user');else if(automaticEvents.has(listener.event))mark(listener.fn,'auto');}
 function propagate(){let change=true;while(change){change=false;for(const [from,targets]of edges)for(const kind of contexts.get(from)||[])for(const fn of targets)change=mark(fn,kind)||change;}}
 propagate();
 for(const schedule of schedules){const kinds=contexts.get(schedule.owner);mark(schedule.fn,kinds?.has('auto')?'auto':kinds?.has('user')?'deferred':kinds?.has('guarded')?'guarded':'unknown');}
 propagate();
 const errors=[],warnings=[],broad=listeners.filter(listener=>taps.has(listener.event)&&globalTargets.has(listener.target)&&reaches.has(listener.fn));
 for(const schedule of stringSchedules){if(schedule.status==='error'&&contexts.get(schedule.owner)?.has('auto'))errors.push('A string-based timer contains an automatic click-through path.');else warnings.push('A string-based timer may reach click-through code; review its user-activation context.');}
 for(const sink of sinks){const kinds=contexts.get(sink.owner)||new Set();if(kinds.has('auto'))errors.push('An initialization, timer, media/lifecycle event or Promise path can reach '+sink.label+' without a user-tap callback.');else if(kinds.has('guarded')||kinds.has('deferred')||kinds.has('unknown'))warnings.push('A delayed/automatic callback reaches an event-guarded or unresolved click handler; verify that only genuine user activation can open the destination.');}
 for(const item of synthetic){const matching=listeners.filter(listener=>listener.event===item.event&&reaches.has(listener.fn)&&(item.target&&listener.target===item.target||item.bubbles&&globalTargets.has(listener.target)));if(!matching.length)continue;const guarded=matching.every(listener=>eventGuard(listener.fn)),kinds=contexts.get(item.owner);if(kinds?.has('auto')&&!guarded)errors.push('A script-generated '+item.event+' event can reach the click-through without a user tap.');else warnings.push('Programmatic click/event dispatch reaches a click-through handler; review user delegation and trusted-event guards.');}
 if(broad.length)warnings.push('Window/document-level tap listeners reach the click-through ('+[...new Set(broad.map(item=>item.target+': '+item.event))].join(', ')+'). This is a broad hit area, not proof of automatic clicks. Scope taps to the creative/CTA and reject missing or untrusted events.');
 if(analysis.failures.length)warnings.push('Some JavaScript could not be parsed; automatic-click coverage is incomplete.');
 const broadTarget=broad[0]?({body:'document.body',html:'document.documentElement'}[broad[0].target]||broad[0].target):null;
 return{status:errors.length?'error':warnings.length?'warning':'pass',description:[...new Set([...errors,...warnings])].join(' '),evidence:broad[0]?broadTarget+'.addEventListener('+JSON.stringify(broad[0].event):errors[0]||warnings[0]||''};
}

function compressedEndSceneWrapper(value){
 if(typeof value!=='string')return false;
 const script=value.match(/<script>([\s\S]*?)<\/script>/i);if(!script)return false;
 // Only the known decompression scaffold is allowed, with no rendered HTML.
 const outside=value.replace(script[0],'').replace(/<!doctype\s+html>/ig,'').replace(/<meta\s+charset=["']utf-8["']\s*\/?\s*>/ig,'').replace(/<meta\s+name=["']ecc-compressed-end-card["']\s+content=["']base64-gzip["']\s*\/?\s*>/ig,'').trim();
 if(outside)return false;
 const payload=script[1].match(/atob\("([A-Za-z0-9+/]+={0,2})"\)/);if(!payload||payload[1].length%4)return false;
 const expected='(async function(){try{var bytes=Uint8Array.from(atob(""),function(c){return c.charCodeAt(0)});var stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));var html=await new Response(stream).text();document.open();document.write(html);document.close()}catch(error){var target=document.body||document.documentElement;target.textContent="Unable to load the compressed End Card.";console.error(error)}})();';
 if(script[1].replace(payload[0],'atob("")').replace(/\s+/g,'')!==expected.replace(/\s+/g,''))return false;
 try{const raw=atob(payload[1]);return raw.length>=20&&raw.charCodeAt(0)===31&&raw.charCodeAt(1)===139&&raw.charCodeAt(2)===8;}catch(_){return false;}
}
function checkMipEndScenes(html,sourceUrl='',analysis=null,selectedMip=false){
 const explicitEnd=/title\s*:\s*["']End Scene["']|class(?:Name)?\s*[:=]\s*["'][^"']*(?:endscene|end-scene|endcard|end-card)|kind["']?\s*:\s*["']endscene["']|\b(?:endscene|endScene|endCard)["']?\s*:\s*\{|__eccFrameDocument\(\w+,/i.test(html);
 const isMip=selectedMip||/_mip_/i.test(sourceUrl)||explicitEnd;
 if(!isMip)return null;
 const candidates=[];
 if(analysis){
  for(const node of analysis.nodes){
   if(node.type==='ObjectExpression'){
    const props=new Map(node.properties.filter(p=>p.type==='Property').map(p=>[p.key.name??p.key.value,p.value]));
    const title=analysis.resolve(props.get('title'))?.value;
    if(typeof title==='string'&&/end[- ]?(?:scene|card)|offer/i.test(title)&&props.has('srcDoc')){
     for(const result of analysis.origins(props.get('srcDoc')))candidates.push({label:'end-scene srcDoc',index:0,value:result?.value||null,packaged:result?.packaged});
    }
    // Exported React end-card renderers receive HTML through a named prop.
    if(explicitEnd&&props.has('endSceneHtml'))for(const result of analysis.origins(props.get('endSceneHtml')))candidates.push({label:'end-scene HTML prop',index:0,value:result?.value??null,packaged:result?.packaged});
    const id=analysis.resolve(props.get('htmlId'))?.value;
    if(typeof id==='string'){
     const asset=analysis.nodes.find(n=>n.type==='Property'&&(n.key.name??n.key.value)===id);
     const source=asset?.value?.type==='ObjectExpression'?asset.value.properties.find(p=>p.type==='Property'&&['src','html','htmlSrc'].includes(p.key.name??p.key.value)):null;
     let result=source?analysis.origin(source.value):asset&&analysis.resolve(asset.value);
     if(result?.value&&typeof result.value==='object')result={value:result.value.src??result.value.html,packaged:false};
     candidates.push({label:'end-scene HTML asset '+id,index:0,value:result?.value||null,packaged:result?.packaged});
    }
   }
  }
 }
 function literalAt(index){
  const quote=html[index];if(!['"',"'",'`'].includes(quote))return null;
  let end=index+1;for(;end<html.length;end++){if(html[end]==='\\'){end++;continue;}if(html[end]===quote)break;}
  return {value:html.slice(index+1,end),index};
 }
 function resolve(name){
  const safe=name.replace(/[$]/g,'\\$');
  const match=new RegExp('(?:\\b(?:const|let|var)\\s+|[,;])\\s*'+safe+'\\s*=\\s*(["\x27\x60])').exec(html);
  return match?literalAt(match.index+match[0].length-1):null;
 }
 function take(expression,index,label){
  const first=expression.trim()[0];
  let item=['"',"'",'`'].includes(first)?literalAt(index+expression.indexOf(first)):null;
  if(!item){const identifier=/^\s*([\w$]+)\s*(?=[,;})]|$)/.exec(expression);if(identifier)item=resolve(identifier[1]);}
  if(!item){const wrapped=/^\s*window\.__creativePatchEndcard\(\s*([\w$]+)\s*\)/.exec(expression);if(wrapped)item=resolve(wrapped[1]);}
  candidates.push({label,index,...item,value:item?.value||null});
 }
 for(const m of html.matchAll(/\bsrcDoc\s*:\s*/g)){
  if(candidates.some(c=>(c.label==='end-scene srcDoc'||c.label==='end-scene HTML prop')))continue;
  // Restrict React srcDoc to end-scene renderers, not arbitrary game iframes.
  const tail=html.slice(m.index,m.index+700);
  if(!/title\s*:\s*["']End Scene["']|end[- ]?(?:scene|card)/i.test(tail))continue;
  take(html.slice(m.index+m[0].length,m.index+m[0].length+400),m.index+m[0].length,'end-scene srcDoc');
 }
 for(const m of html.matchAll(/\bsrcdoc\s*=\s*(["'])/gi)){
  // DOM attributes inside an end-scene container or a known MIP export.
  if(!explicitEnd||candidates.some(c=>(c.label==='end-scene srcDoc'||c.label==='end-scene HTML prop')))continue;
  const item=literalAt(m.index+m[0].length-1);candidates.push({label:'end-scene srcdoc attribute',...item});
 }
 if(explicitEnd&&!candidates.some(c=>(c.label==='end-scene srcDoc'||c.label==='end-scene HTML prop')||c.label.startsWith('end-scene HTML asset')))for(const m of html.matchAll(/\.srcdoc\s*=\s*/g))take(html.slice(m.index+m[0].length,m.index+m[0].length+400),m.index+m[0].length,'end-scene srcdoc assignment');
 for(const block of html.matchAll(/(?:endscene|endScene|endCard)["']?\s*:\s*\{[^{}]*\}/g)){
  for(const field of block[0].matchAll(/\b(?:html|src|url|htmlSrc|videoSrc)["']?\s*:\s*/g)){
   const index=block.index+field.index+field[0].length;take(html.slice(index,index+400),index,'configured end-scene source');
  }
 }
 for(const m of html.matchAll(/srcPortrait\s*:\s*([\w$]+)\s*,\s*srcLandscape\s*:\s*([\w$]+)/g)){
  if(!/["']end["']|end[- ]?(?:scene|card)/i.test(html.slice(Math.max(0,m.index-120),m.index+1500)))continue;
  for(const name of [m[1],m[2]])candidates.push({label:'end-scene media '+name,index:m.index,...resolve(name)});
 }
 // Explicit end-scene video/image tags with literal sources.
 for(const block of html.matchAll(/<(?:div|section)[^>]*(?:id|class)=["'][^"']*end(?:[-_ ]?(?:scene|card))[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section)>/gi)){
  for(const asset of block[1].matchAll(/<(?:video|source|img)\b[^>]*\bsrc=["']([^"']+)["']/gi))candidates.push({label:'end-scene media',value:asset[1],index:block.index});
 }
 if(!candidates.length){
  if(!explicitEnd)return null;
  return {status:'warning',description:'MIP end-scene loader detected, but its source cannot be resolved statically. Verify the end-scene file is Base64 packaged; a decoder/helper name alone is not proof.',evidence:''};
 }
 const problems=[],unknown=[],passed=[];
 const uniqueCandidates=[...new Map(candidates.map(item=>[item.index+'|'+item.packaged+'|'+(typeof item.value==='string'?item.value:item.label),item])).values()];
 for(const item of uniqueCandidates){
  const value=item.value;
  if(typeof value!=='string'||!value){unknown.push(item);continue;}
  if(item.packaged){passed.push(item);continue;}
  if(compressedEndSceneWrapper(value)){passed.push({...item,compressed:true});continue;}
  if(/^data:(?:text\/html|video\/[\w.+-]+|image\/[\w.+-]+|audio\/[\w.+-]+)(?:;charset=[\w-]+)?;base64,[A-Za-z0-9+/]+={0,2}$/i.test(value)&&value.slice(value.indexOf(',')+1).length%4===0){passed.push(item);continue;}
  if(/<\s*(?:!doctype\s+html|html|head|body|script|div|video|iframe)\b/i.test(value))problems.push({...item,reason:'raw HTML source'});
  else if(/^data:/i.test(value))problems.push({...item,reason:'not a valid Base64 media/HTML data URL'});
  else if(/^blob:/i.test(value))unknown.push(item);
  else problems.push({...item,reason:'external/local or unencoded source'});
 }
 if(problems.length)return {status:'error',description:problems.length+' MIP end-scene source(s) violate the Base64-only project policy: '+problems.map(p=>p.label+' ('+p.reason+')').join('; ')+'. Encode the end-scene file as Base64; Base64 assets inside raw HTML do not make the HTML container compliant.',evidence:html.slice(problems[0].index,problems[0].index+180)};
 if(unknown.length)return {status:'warning',description:passed.length+' Base64 source(s) verified; '+unknown.length+' dynamic/blob source(s) cannot be verified. Resolve their payloads before approval.',evidence:''};
 return {status:'pass',description:passed.length+' MIP end-scene source(s) verified as Base64 packaged'+(passed.some(item=>item.compressed)?', including a recognized Base64-gzip decompression wrapper':'')+'. Decoded content and successful decompression still require runtime/MRAID checks.',evidence:''};
}


function checkSupportedLanguageDeclaration(html,analysis){
 const analyzer=typeof CreativeSource!=='undefined'?CreativeSource:typeof require==='function'?require('./creative-source'):null;
 analysis=analysis||analyzer?.analyze(html);
 const codes=new Set(['en']);
 let uncertain=!analysis,hasLanguageReader=false,foundTranslationTable=false;
 let remainingBudget=16000000;
 for(const script of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi))if(!/(?:^|\/)mraid(?:\.min)?\.js(?:[?#].*)?$/i.test(script[1]))uncertain=true;
 const inspected=new Set();
 function inspectSource(current,depth){
  if(!current)return;
  if(current.failures.length)uncertain=true;
  function languageInput(node,seen=new Set()){
   if(!node||seen.has(node))return false;
   seen=new Set(seen);seen.add(node);
   if(node.type==='Identifier')return languageInput(current.binding?.(node,node.name),seen);
   if(node.type==='MemberExpression'){
    if(['language','languages'].includes(current.property(node))&&
       (node.object.name==='navigator'||node.object.type==='MemberExpression'&&current.property(node.object)==='navigator'))return true;
    return languageInput(node.object,seen);
   }
   if(node.type==='CallExpression'){
    if(node.callee.type==='MemberExpression'&&current.property(node.callee)==='get'&&node.arguments[0]?.value==='language')return true;
    if(node.callee.type==='MemberExpression')return languageInput(node.callee.object,seen);
   }
   if(node.type==='LogicalExpression')return languageInput(node.left,seen)||languageInput(node.right,seen);
   if(node.type==='ConditionalExpression')return languageInput(node.consequent,seen)||languageInput(node.alternate,seen);
   return false;
  }
  for(const node of current.nodes){
   if(languageInput(node))hasLanguageReader=true;
   if(node.type!=='MemberExpression'||!node.computed||!languageInput(node.property))continue;
   const table=current.resolve(node.object)?.value;
   if(!table||Array.isArray(table)||typeof table!=='object'){uncertain=true;continue;}
   const hasCopy=(value,depth=0)=>typeof value==='string'?!!value.trim():!!value&&typeof value==='object'&&depth<4&&Object.values(value).some(item=>hasCopy(item,depth+1));
   const keys=Object.keys(table).filter(key=>/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(key)&&hasCopy(table[key]));
   if(!keys.length){uncertain=true;continue;}
   foundTranslationTable=true;
   for(const key of keys)codes.add(key.toLowerCase());
  }
  if(depth>=2){if(current.documents.length)uncertain=true;return;}
  for(const document of current.documents){
   if(inspected.has(document))continue;
   if(document.length>remainingBudget){uncertain=true;continue;}
   remainingBudget-=document.length;
   inspected.add(document);
   inspectSource(analyzer?.analyze(document),depth+1);
  }
 }
 inspectSource(analysis,0);
 if(hasLanguageReader&&!foundTranslationTable)uncertain=true;
 const markup=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'');
 const attributes=tag=>{
  const result={};
  for(const match of tag.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))result[match[1].toLowerCase()]=match[2]??match[3]??match[4];
  return result;
 };
 const declarations=[...markup.matchAll(/<meta\b[^>]*>/gi)].filter(match=>attributes(match[0]).name==='acs-languages');
 const expected=uncertain?null:[...codes].sort((a,b)=>a==='en'?-1:b==='en'?1:a.localeCompare(b));
 const result=(status,description)=>({status,description,expected,evidence:declarations[0]?.[0]||''});
 if(declarations.length!==1)return result('error','Declare exactly one <meta name="acs-languages" content="en"> using the actual supported codes. English-only creatives use en.');
 const content=attributes(declarations[0][0]).content||'';
 const declared=content.split(',');
 if(!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*(?:,[a-z]{2,3}(?:-[a-z0-9]{2,8})*)*$/.test(content)||
    !declared.includes('en')||new Set(declared).size!==declared.length)return result('error','Language codes must be lowercase and comma-separated, include en, and have no spaces or duplicates.');
 if(uncertain)return result('warning','Declaration format passes. Actual language support could not be fully resolved from the language reader, runtime data or embedded source. Verify device-language and ?language switching against the declared codes.');
 const missing=expected.filter(code=>!declared.includes(code)),extra=declared.filter(code=>!expected.includes(code));
 if(missing.length||extra.length)return result('error','Language declaration does not match inspected support. Expected '+expected.join(',')+'.'+(missing.length?' Missing '+missing.join(',')+'.':'')+(extra.length?' Extra '+extra.join(',')+'.':''));
 return result('pass','Declared codes match inspected language support: '+expected.join(',')+'.');
}
