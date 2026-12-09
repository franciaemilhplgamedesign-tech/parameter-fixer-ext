function inspectCreativeHtml(html,depth=0,previewYear=new Date().getFullYear()) {
  if(!Number.isInteger(previewYear)||previewYear<1900||previewYear>9998)previewYear=new Date().getFullYear();
  const ranges=[],seen=new Set();
  const sprt=typeof SprtTools!=='undefined'?SprtTools:typeof require==='function'?require('./sprt-tools'):null;
  if(sprt)ranges.push(...sprt.ranges(html,previewYear));
  // The Comfrt overlay runtime explicitly supports annual New Year windows.
  // Read its JSON configuration without executing creative JavaScript.
  for(const match of html.matchAll(/<script\b[^>]*\bid=["']sip-overlay-settings["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{
      const content=JSON.parse(match[1]).content;
      if(content?.recurrence!=='annual')continue;
      for(const campaign of content.campaigns||[]){
        if(!/^\d{2}-\d{2}$/.test(campaign.start||'')||!/^\d{2}-\d{2}$/.test(campaign.end||'')||campaign.start<=campaign.end)continue;
        const start=previewYear+'-'+campaign.start,end=(previewYear+1)+'-'+campaign.end;
        const valid=s=>{const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
        if(valid(start)&&valid(end))ranges.push({start,end,label:campaign.copy||campaign.id||'Holiday',recurring:true});
      }
    }catch(_){}
  }
  // Read literal data only; never evaluate uploaded JavaScript.
  // Image-based promos store large base64 assets in the same object as dates.
  // Strip only data-URL payloads from the inspection copy; keep the source intact.
  const inspectionSource=html.replace(/data:[\w.+/-]+(?:;[\w=.+-]+)*;base64,[A-Za-z0-9+/=\r\n]+/g,'data:asset;base64,');
  for(const match of inspectionSource.matchAll(/\{[^{}]*\}/g)){
    const item=match[0],get=key=>{const m=item.match(new RegExp('["\']?'+key+'["\']?\\s*:\\s*(["\'])(.*?)\\1'));return m?.[2];};
    const start=get('startDate')||get('start'),end=get('endDate')||get('end');
    const label=get('text')||get('name')||get('promo')||get('label')||get('id')||'Holiday';
    const recurring=/^\d{2}-\d{2}$/.test(start||'')&&/^\d{2}-\d{2}$/.test(end||'');
    if(!recurring&&(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||!/^\d{4}-\d{2}-\d{2}$/.test(end||'')))continue;
    for(const year of recurring?[previewYear]:[null]){
     const first=recurring?year+'-'+start:start,last=recurring?year+'-'+end:end;
     const valid=s=>{const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
     // Do not invent a New Year wrap: these creatives compare bounds directly.
     if(!valid(first)||!valid(last)||first>last)continue;
     const key=[first,last,label].join('|');if(!seen.has(key)){seen.add(key);ranges.push({start:first,end:last,label,...(recurring?{recurring:true}:{})});}
    }
  }
  // Positional schedule rows: [start ISO date, end ISO date, promo label].
  // Match literal values only; never evaluate a creative's JavaScript.
  for(const match of inspectionSource.matchAll(/\[\s*(["'])(\d{4}-\d{2}-\d{2})\1\s*,\s*(["'])(\d{4}-\d{2}-\d{2})\3\s*,\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*,?\s*\]/g)){
    const start=match[2],end=match[4];
    const valid=value=>{const date=new Date(value+'T12:00:00Z');return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;};
    if(!valid(start)||!valid(end)||start>end)continue;
    let label;try{label=match[5][0]==='"'?JSON.parse(match[5]):match[5].slice(1,-1).replace(/\\(?:u[0-9a-f]{4}|x[0-9a-f]{2}|[\\'"nrtbfv])/gi,escape=>{
      const value=escape.slice(1);return value[0]==='u'||value[0]==='x'?String.fromCharCode(parseInt(value.slice(1),16)):({'n':'\n','r':'\r','t':'\t','b':'\b','f':'\f','v':'\v'}[value]??value);
    });}catch(_){continue;}
    const key=[start,end,label].join('|');if(!seen.has(key)){seen.add(key);ranges.push({start,end,label});}
  }
  for(const range of inspectBannerCalendars(inspectionSource)){
    const key=[range.start,range.end,range.label].join('|');
    if(!seen.has(key)){seen.add(key);ranges.push(range);}
  }
  // Date keys calculated as YYYYMMDD (including calendars inside end cards).
  if(/getFullYear\(\)/.test(inspectionSource)&&/getMonth\(\)/.test(inspectionSource)&&/getDate\(\)/.test(inspectionSource)){
   for(const m of inspectionSource.matchAll(/\b([\w$]+)\s*>=\s*(\d{8})\s*&&\s*\1\s*<=\s*(\d{8})/g)){
    const iso=s=>s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6),start=iso(m[2]),end=iso(m[3]);
    const valid=s=>{const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
    if(valid(start)&&valid(end)&&start<=end)ranges.push({start,end,label:'Calendar promo'});
   }
  }
  if(depth<2){
   const analyzer=typeof CreativeSource!=='undefined'?CreativeSource:typeof require==='function'?require('./creative-source'):null;
   if(analyzer){
    const analysis=analyzer.analyze(html);
    ranges.push(...inspectPromoTupleCalendar(analysis),...inspectNestedAnnualCalendar(analysis,previewYear),...inspectGuardedAnnualCalendar(analysis,previewYear),...inspectFixedMonthCalendar(analysis),...inspectHolidayModeCalendar(analysis,previewYear),...inspectAnnualObjectPromos(analysis,previewYear),...inspectBooleanDateCalendar(analysis,previewYear),...inspectAnnualReturnCalendar(analysis,previewYear));
    for(const node of analysis.nodes){
     const text=node.type==='Literal'&&typeof node.value==='string'?node.value:node.type==='TemplateLiteral'&&!node.expressions.length?node.quasis[0].value.cooked:null;
     if(text&&/^Year,Start Date,End Date,Promo(?:,|\r?$)/m.test(text))ranges.push(...inspectCsvCalendar(text));
    }
    let budget=16000000;for(const doc of analysis.documents){if(doc===html||doc.length>budget)continue;budget-=doc.length;ranges.push(...inspectCreativeHtml(doc,depth+1,previewYear).ranges);}
   }
  }
  // Direct annual month/day windows. JavaScript getMonth() is zero-based.
  for(const m of inspectionSource.matchAll(/\b([\w$]+)\.getMonth\(\)\s*===\s*(\d{1,2})\s*&&\s*\1\.getDate\(\)\s*>=\s*(\d{1,2})\s*&&\s*\1\.getDate\(\)\s*<=\s*(\d{1,2})/g)){
   const month=Number(m[2])+1,start=Number(m[3]),end=Number(m[4]);if(month<1||month>12||start<1||start>end)continue;
   for(const year of [previewYear]){
    const iso=day=>year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
    const last=new Date(Date.UTC(year,month,0)).getUTCDate();if(end<=last)ranges.push({start:iso(start),end:iso(end),label:'Annual promo',recurring:true});
   }
  }
  const unique=new Map();for(const r of ranges)unique.set(r.start+'|'+r.end,r);ranges.splice(0,ranges.length,...unique.values());
  ranges.sort((a,b)=>a.start.localeCompare(b.start));
  ranges.push(...inspectCalendarBranches(inspectionSource));
  ranges.sort((a,b)=>a.start.localeCompare(b.start));
  const overlaps=[];
  for(let i=0;i<ranges.length;i++)for(let j=i+1;j<ranges.length;j++){
    const a=ranges[i],b=ranges[j];
    if(a.start===b.start && a.end===b.end)continue;
    if(a.start<=b.end && b.start<=a.end)overlaps.push(a.start+' → '+a.end+' overlaps '+b.start+' → '+b.end);
  }
  const dateSupport=/\.get\(\s*["']date["']\s*\)|sip-preview-date-override-v1|creative-mip-date-override-v1/.test(html);
  const languageSupport=/\.get\(\s*["']language["']\s*\)/.test(html);
  return {ranges,overlaps,dateSupport,languageSupport,message:[
    'Date parameter: '+(dateSupport?'reader detected':'no reader detected in inspected HTML'),
    'Language parameter (?language=en): '+(languageSupport?'reader detected; translations require runtime verification':'no reader detected; adding the parameter will not translate this creative'),
    'Holiday ranges detected: '+ranges.length,
    ...ranges.map(r=>r.start+' → '+r.end+' | '+r.label),
    ...overlaps.map(text=>'Warning: '+text+'. Creative-specific precedence determines the displayed promo.'),
    'Static inspection only. Compressed, encoded, externally loaded, or computed content may not be visible.'
  ].join('\n')};
}
if(typeof module!=='undefined')module.exports={inspectCreativeHtml};

function inspectCsvCalendar(text){
 const rows=[];let fields=[],field='',quoted=false;
 for(let i=0;i<=text.length;i++){
  const ch=text[i]??'\n';
  if(ch==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
  else if(!quoted&&(ch===','||ch==='\n')){fields.push(field.replace(/\r$/,''));field='';if(ch==='\n'){rows.push(fields);fields=[];}}
  else field+=ch;
 }
 if(quoted||rows[0]?.slice(0,4).join(',')!=='Year,Start Date,End Date,Promo')return [];
 const valid=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return false;const d=new Date(s+'T12:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;};
 return rows.slice(1).filter(([year,start,end,label])=>valid(start)&&valid(end)&&start<=end&&start.slice(0,4)===year&&end.slice(0,4)===year&&label).map(([,start,end,label])=>({start,end,label}));
}

function inspectBannerCalendars(source){
 const ranges=[];
 const valid=value=>{const date=new Date(value+'T12:00:00Z');return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;};
 const add=(start,end,label)=>{if(valid(start)&&valid(end)&&start<=end)ranges.push({start,end,label});};
 // Literal ISO schedule rows whose third column is an artwork ID, not copy.
 for(const row of source.matchAll(/\[\s*(["'`])(\d{4}-\d{2}-\d{2})\1\s*,\s*(["'`])(\d{4}-\d{2}-\d{2})\3\s*,\s*(\d+)\s*,?\s*\]/g)){
  add(row[2],row[4],'Banner '+row[5]);
 }
 // Bundled calendars: {2026:[[1026,1031,`art-key`,`Offer`],...]}.
 // Require the complete year value to consist of literal four-column rows.
 // No eval, function calls, interpolated templates, or computed expressions.
 const literal='(?:"(?:\\\\.|[^"\\\\])*"|\'(?:\\\\.|[^\'\\\\])*\'|`(?:\\\\.|[^`\\\\])*`)';
 const rowPattern='\\[\\s*(\\d{3,4})\\s*,\\s*(\\d{3,4})\\s*,\\s*('+literal+')\\s*,\\s*('+literal+')\\s*,?\\s*\\]';
 const tables=new RegExp('(?:[,{])\\s*["\'`]?(\\d{4})["\'`]?\\s*:\\s*\\[\\s*((?:'+rowPattern+'\\s*,?\\s*)+)\\]','g');
 for(const table of source.matchAll(tables)){
  const year=Number(table[1]);if(year<1900||year>2200)continue;
  for(const row of table[2].matchAll(new RegExp(rowPattern,'g'))){
   if(row[3].includes('${')||row[4].includes('${'))continue;
   const iso=n=>year+'-'+String(Math.floor(Number(n)/100)).padStart(2,'0')+'-'+String(Number(n)%100).padStart(2,'0');
   const label=row[4].slice(1,-1).replace(/\\([\\'"`])/g,'$1');
   add(iso(row[1]),iso(row[2]),label);
  }
 }
 return ranges;
}

function inspectCalendarBranches(source){
 const ranges=[];
 // A constrained static parser: never execute uploaded expressions or functions.
 for(const match of source.matchAll(/function\s+[\w$]+\([^)]*\)\{[^{}]{0,5000}\}/g)){
  const fn=match[0];if(!fn.includes('getMonth()')||!fn.includes('getDate()'))continue;
  const year=fn.match(/getFullYear\(\)\s*!==\s*(\d{4})/);
  const month=fn.match(/([\w$]+)\s*=\s*[\w$]+\.getMonth\(\)\s*\+\s*1/);
  const day=fn.match(/([\w$]+)\s*=\s*[\w$]+\.getDate\(\)/);
  const iso=fn.match(/(?:const|let|var)\s+([\w$]+)\s*=\s*\[[\s\S]*?\.join\(["']-["']\)/);
  for(const branch of fn.slice(fn.lastIndexOf('return')+6).matchAll(/([^?:]+)\?\s*(\[[^\]]+\])/g)){
   let labels;try{labels=JSON.parse(branch[2]);}catch(_){continue;}
   if(!Array.isArray(labels)||labels.some(x=>typeof x!=='string'))continue;
   let rest=branch[1];const tests=[];
   for(const test of branch[1].matchAll(/([\w$]+)\s*(===|>=|<=|>|<)\s*(?:["'](\d{4}-\d{2}-\d{2})["']|(\d+))/g)){
    const [,variable,op,date,num]=test;
    const field=date&&variable===iso?.[1]?'iso':!date&&variable===month?.[1]?'month':!date&&variable===day?.[1]?'day':null;
    if(!field)break;
    tests.push({field,op,value:date||Number(num)});rest=rest.replace(test[0],'');
   }
   if(!tests.length||rest.replace(/\s|&&/g,''))continue;
   const years=new Set(tests.filter(t=>t.field==='iso').map(t=>Number(t.value.slice(0,4))));if(year)years.add(Number(year[1]));
   const hits=[];
   for(const y of years){if(y<1900||y>2200)continue;
    for(let d=new Date(y,0,1,12);d.getFullYear()===y;d.setDate(d.getDate()+1)){
     const key=[y,String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
     if(tests.every(t=>{const a=t.field==='iso'?key:t.field==='month'?d.getMonth()+1:d.getDate(),b=t.value;return t.op==='==='?a===b:t.op==='>='?a>=b:t.op==='<='?a<=b:t.op==='>'?a>b:a<b;}))hits.push(key);
    }
   }
   if(hits.length)ranges.push({start:hits[0],end:hits.at(-1),label:labels.join(' + '),computed:true});
  }
 }
 return ranges;
}

// Recognize literal month/day branches without running creative code.
function inspectNestedAnnualCalendar(analysis,previewYear){
 const ranges=[];
 for(const fn of analysis.nodes){
  if(!['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(fn.type)||fn.body?.type!=='BlockStatement')continue;
  const fields=new Map();let receiver=null,invalid=false;
  for(const statement of fn.body.body){
   if(statement.type!=='VariableDeclaration')continue;
   for(const declaration of statement.declarations){
    const call=declaration.init,member=call?.callee;
    if(declaration.id.type!=='Identifier'||call?.type!=='CallExpression'||call.arguments.length||member?.type!=='MemberExpression'||member.computed||member.object.type!=='Identifier')continue;
    const field=member.property.name==='getMonth'?'month':member.property.name==='getDate'?'day':null;
    if(!field)continue;
    if(receiver&&receiver!==member.object.name)invalid=true;
    receiver=member.object.name;fields.set(declaration.id.name,field);
   }
  }
  if(invalid||!Array.from(fields.values()).includes('month')||!Array.from(fields.values()).includes('day'))continue;
  const condition=node=>{
   if(node.type==='LogicalExpression'&&node.operator==='&&'){const a=condition(node.left),b=condition(node.right);return a&&b?value=>a(value)&&b(value):null;}
   if(node.type!=='BinaryExpression'||!['===','==','>=','<=','>','<'].includes(node.operator)||node.left.type!=='Identifier'||!fields.has(node.left.name)||node.right.type!=='Literal'||!Number.isInteger(node.right.value))return null;
   const field=fields.get(node.left.name),b=node.right.value,op=node.operator;
   return value=>{const a=value[field];return op==='==='||op==='=='?a===b:op==='>='?a>=b:op==='<='?a<=b:op==='>'?a>b:a<b;};
  };
  const branches=[];
  function visit(statements,tests=[]){
   for(const statement of statements){
    if(statement.type==='VariableDeclaration'){if(tests.length)invalid=true;continue;}
    if(statement.type==='ReturnStatement'){
     const result=statement.argument;
     if(result?.type==='Identifier'||result?.type==='Literal'&&typeof result.value==='string')branches.push({tests,label:result.name||result.value});
     else if(result?.type!=='Literal'||result.value!==null)invalid=true;
     return;
    }
    if(statement.type!=='IfStatement'){invalid=true;continue;}
    const test=condition(statement.test);if(!test){invalid=true;continue;}
    const list=node=>node.type==='BlockStatement'?node.body:[node];
    visit(list(statement.consequent),[...tests,test]);
    if(statement.alternate)visit(list(statement.alternate),[...tests,value=>!test(value)]);
   }
  }
  visit(fn.body.body);if(invalid||!branches.length)continue;
  for(const year of [previewYear]){
   let active=null;
   for(let date=new Date(Date.UTC(year,0,1));date.getUTCFullYear()===year;date.setUTCDate(date.getUTCDate()+1)){
    const value={month:date.getUTCMonth(),day:date.getUTCDate()},branch=branches.find(b=>b.tests.every(test=>test(value))),iso=date.toISOString().slice(0,10);
    if(branch&&branch.tests.length){
     if(active?.branch===branch)active.range.end=iso;
     else{const range={start:iso,end:iso,label:'Annual promo',recurring:true};ranges.push(range);active={branch,range};}
    }else active=null;
   }
  }
 }
 return ranges;
}

// A month guard followed by a day-based ternary promo selector.
function inspectGuardedAnnualCalendar(analysis,year){
 const ranges=[];
 const text=node=>node?.type==='Literal'&&typeof node.value==='string'?node.value:node?.type==='TemplateLiteral'&&!node.expressions.length?node.quasis[0].value.cooked:null;
 const method=(node,name)=>node?.type==='CallExpression'&&!node.arguments.length&&node.callee.type==='MemberExpression'&&!node.callee.computed&&node.callee.property.name===name&&node.callee.object.type==='Identifier'?node.callee.object.name:null;
 for(const fn of analysis.nodes){
  if(!['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(fn.type)||fn.body?.type!=='BlockStatement'||fn.body.body.length!==3)continue;
  const [guard,declaration,returned]=fn.body.body,test=guard.test;
  if(guard.type!=='IfStatement'||guard.alternate||!['!==','!='].includes(test?.operator)||test.right?.type!=='Literal'||!Number.isInteger(test.right.value)||test.right.value<0||test.right.value>11)continue;
  const receiver=method(test.left,'getMonth'),exit=guard.consequent.type==='BlockStatement'?guard.consequent.body: [guard.consequent];
  if(!receiver||exit.length!==1||exit[0].type!=='ReturnStatement')continue;
  const fallback=text(exit[0].argument);
  if(fallback===null||declaration.type!=='VariableDeclaration'||declaration.declarations.length!==1||returned.type!=='ReturnStatement')continue;
  const binding=declaration.declarations[0];if(binding.id.type!=='Identifier'||method(binding.init,'getDate')!==receiver)continue;
  const predicate=node=>{
   if(node?.type==='LogicalExpression'&&node.operator==='&&'){const a=predicate(node.left),b=predicate(node.right);return a&&b?day=>a(day)&&b(day):null;}
   if(node?.type!=='BinaryExpression'||node.left.type!=='Identifier'||node.left.name!==binding.id.name||node.right.type!=='Literal'||!Number.isInteger(node.right.value)||!['===','==','>=','<=','>','<'].includes(node.operator))return null;
   const b=node.right.value,op=node.operator;return a=>op==='==='||op==='=='?a===b:op==='>='?a>=b:op==='<='?a<=b:op==='>'?a>b:a<b;
  };
  const branches=[];let expression=returned.argument,valid=true;
  while(expression?.type==='ConditionalExpression'){
   const test=predicate(expression.test),label=text(expression.consequent);
   if(!test||label===null){valid=false;break;}
   branches.push({test,label});expression=expression.alternate;
  }
  if(!valid||text(expression)!==fallback||!branches.length)continue;
  const month=test.right.value,last=new Date(Date.UTC(year,month+1,0)).getUTCDate();let active=null;
  for(let day=1;day<=last;day++){
   const branch=branches.find(b=>b.test(day)),iso=year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');
   if(branch&&branch.label!==fallback){
    if(active?.branch===branch)active.range.end=iso;
    else{const range={start:iso,end:iso,label:branch.label,recurring:true};ranges.push(range);active={branch,range};}
   }else active=null;
  }
 }
 return ranges;
}

// Fixed-year promo selectors can reject all other months before checking the day.
function inspectFixedMonthCalendar(analysis){
 const ranges=[];
 const dateReceiver=(node,method)=>{
  const member=node?.callee;
  return node?.type==='CallExpression'&&!node.arguments.length&&member?.type==='MemberExpression'&&
   !member.computed&&member.property.name===method&&member.object.type==='Identifier'?member.object.name:null;
 };
 for(const fn of analysis.nodes){
  if(!['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(fn.type)||fn.body?.type!=='BlockStatement')continue;
  const [guard,declaration,...body]=fn.body.body;
  const test=guard?.test;
  if(guard?.type!=='IfStatement'||guard.alternate||test?.type!=='LogicalExpression'||test.operator!=='||'||
     guard.consequent.type!=='ReturnStatement'||guard.consequent.argument?.type!=='Literal'||guard.consequent.argument.value!==null)continue;
  const bounds=[test.left,test.right];
  if(!bounds.every(n=>n.type==='BinaryExpression'&&n.operator==='!=='&&n.right.type==='Literal'&&Number.isInteger(n.right.value)))continue;
  const yearBound=bounds.find(n=>dateReceiver(n.left,'getFullYear'));
  const monthBound=bounds.find(n=>dateReceiver(n.left,'getMonth'));
  if(!yearBound||!monthBound)continue;
  const receiver=dateReceiver(yearBound.left,'getFullYear');
  const year=yearBound.right.value,month=monthBound.right.value;
  if(dateReceiver(monthBound.left,'getMonth')!==receiver||year<1900||year>9999||month<0||month>11)continue;
  if(declaration?.type!=='VariableDeclaration'||declaration.kind!=='const'||declaration.declarations.length!==1)continue;
  const day=declaration.declarations[0];
  if(day.id.type!=='Identifier'||dateReceiver(day.init,'getDate')!==receiver)continue;
  const fallback=body.pop();
  if(fallback?.type!=='ReturnStatement'||fallback.argument?.type!=='Literal'||fallback.argument.value!==null||!body.length)continue;
  ranges.push(...inspectDayPromoBranches(analysis,body,day.id.name,year,month));
 }
 return ranges;
}


// Read the default calendar in holiday-mode selectors with optional URL overrides.
function inspectHolidayModeCalendar(analysis,year){
 const ranges=[];
 const labels={BF:'BLACK FRIDAY',CM:'CYBER MONDAY'};
 for(const fn of analysis.nodes){
  if(fn.type!=='FunctionDeclaration'||fn.id?.name!=='getHolidayMode')continue;
  const statements=fn.body.body;
  const fallback=statements.at(-1);
  if(fallback?.type!=='ReturnStatement'||fallback.argument?.type!=='Literal'||fallback.argument.value!==null)continue;
  const firstBranch=statements.findIndex((node,index)=>node.type==='IfStatement'&&
   index>=2&&statements[index-1].type==='VariableDeclaration'&&statements[index-2].type==='VariableDeclaration'&&
   statements[index-1].declarations[0]?.init?.callee?.property?.name==='getDate'&&
   node.consequent.type==='ReturnStatement'&&Object.hasOwn(labels,node.consequent.argument?.value));
  if(firstBranch<2)continue;
  const [month,day]=statements.slice(firstBranch-2,firstBranch).map(node=>
   node.kind==='const'&&node.declarations.length===1?node.declarations[0]:null);
  if(month?.id.type!=='Identifier'||day?.id.type!=='Identifier')continue;
  const offset=month.init;
  if(offset?.type!=='BinaryExpression'||offset.operator!=='+'||offset.right.type!=='Literal'||offset.right.value!==1)continue;
  const dateReceiver=(call,method)=>{
   const member=call?.callee;
   if(call?.type==='CallExpression'&&!call.arguments.length&&member?.type==='MemberExpression'&&
      !member.computed&&member.property.name===method&&member.object.type==='Identifier')return member.object.name;
  };
  const receiver=dateReceiver(offset.left,'getMonth');
  if(!receiver||dateReceiver(day.init,'getDate')!==receiver)continue;
  function predicate(node){
   if(node.type==='LogicalExpression'&&node.operator==='&&'){
    const left=predicate(node.left),right=predicate(node.right);
    return left&&right?(m,d)=>left(m,d)&&right(m,d):null;
   }
   if(node.type!=='BinaryExpression'||node.left.type!=='Identifier'||
      node.right.type!=='Literal'||!Number.isInteger(node.right.value))return null;
   const name=node.left.name,bound=node.right.value;
   if(name===month.id.name&&node.operator==='===')return m=>m===bound;
   if(name!==day.id.name)return null;
   switch(node.operator){
    case '===': return (_,d)=>d===bound;
    case '>=': return (_,d)=>d>=bound;
    case '<=': return (_,d)=>d<=bound;
    default: return null;
   }
  }
  const branches=statements.slice(firstBranch,-1).map(node=>{
   const mode=node.consequent?.argument;
   if(node.type!=='IfStatement'||node.alternate||node.consequent.type!=='ReturnStatement'||
      mode?.type!=='Literal'||!Object.hasOwn(labels,mode.value))return null;
   const matches=predicate(node.test);
   return matches?{matches,label:labels[mode.value]}:null;
  });
  if(branches.some(branch=>!branch))continue;
  let previous,range;
  for(let date=new Date(Date.UTC(year,0,1));date.getUTCFullYear()===year;date.setUTCDate(date.getUTCDate()+1)){
   const branch=branches.find(item=>item.matches(date.getUTCMonth()+1,date.getUTCDate()));
   if(branch){
    const iso=date.toISOString().slice(0,10);
    if(branch===previous)range.end=iso;
    else{range={start:iso,end:iso,label:branch.label,recurring:true};ranges.push(range);}
   }
   previous=branch;
  }
 }
 return ranges;
}

function inspectDayPromoBranches(analysis,body,dayName,year,month,recurring=false){
 const ranges=[];
  function dayTest(node){
   if(node.type==='LogicalExpression'&&node.operator==='&&'){
    const left=dayTest(node.left),right=dayTest(node.right);
    return left&&right?value=>left(value)&&right(value):null;
   }
   if(node.type!=='BinaryExpression'||node.left.type!=='Identifier'||node.left.name!==dayName||
      node.right.type!=='Literal'||!Number.isInteger(node.right.value))return null;
   const bound=node.right.value;
   switch(node.operator){
    case '===': return value=>value===bound;
    case '>=': return value=>value>=bound;
    case '<=': return value=>value<=bound;
    default: return null;
   }
  }
  const branches=[];
  for(const branch of body){
   if(branch.type!=='IfStatement'||branch.alternate||branch.consequent.type!=='ReturnStatement'||
      branch.consequent.argument?.type!=='ObjectExpression')break;
   const matches=dayTest(branch.test),promo=analysis.resolve(branch.consequent.argument)?.value;
   const label=promo?.name||promo?.label||promo?.id;
   if(!matches||typeof label!=='string'||!label.trim())break;
   branches.push({matches,label});
  }
  if(branches.length!==body.length)return [];
  let previous,range;
  const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  for(let day=1;day<=last;day++){
   const branch=branches.find(item=>item.matches(day));
   if(branch){
    const date=new Date(Date.UTC(year,month,day)).toISOString().slice(0,10);
    if(branch===previous)range.end=date;
    else{range={start:date,end:date,label:branch.label,...(recurring?{recurring:true}:{})};ranges.push(range);}
   }
   previous=branch;
  }
 return ranges;
}

// Revised promo selectors return a default offer outside the annual month block.
function inspectAnnualObjectPromos(analysis,year){
 const ranges=[];
 for(const fn of analysis.nodes){
  if(fn.type!=='FunctionDeclaration'||fn.id?.name!=='getPromo'||fn.body.type!=='BlockStatement')continue;
  const fallback=fn.body.body.at(-1);
  if(fallback?.type!=='ReturnStatement'||fallback.argument?.type!=='ObjectExpression')continue;
  const defaultPromo=analysis.resolve(fallback.argument)?.value;
  if(defaultPromo?.isDefault!==true)continue;
  const monthBlock=fn.body.body.at(-2),test=monthBlock?.test;
  if(monthBlock?.type!=='IfStatement'||monthBlock.alternate||test?.type!=='BinaryExpression'||
     test.operator!=='==='||test.right.type!=='Literal'||!Number.isInteger(test.right.value)||
     test.right.value<0||test.right.value>11||monthBlock.consequent.type!=='BlockStatement')continue;
  const call=test.left;
  if(call.type!=='CallExpression'||call.arguments.length||call.callee.type!=='MemberExpression'||
     call.callee.computed||call.callee.property.name!=='getMonth'||call.callee.object.type!=='Identifier')continue;
  const [declaration,...body]=monthBlock.consequent.body;
  if(declaration?.type!=='VariableDeclaration'||declaration.kind!=='const'||declaration.declarations.length!==1)continue;
  const day=declaration.declarations[0],dateCall=day.init;
  if(day.id.type!=='Identifier'||dateCall?.type!=='CallExpression'||dateCall.arguments.length||
     dateCall.callee.type!=='MemberExpression'||dateCall.callee.computed||
     dateCall.callee.property.name!=='getDate'||dateCall.callee.object.name!==call.callee.object.name)continue;
  if(!body.length)continue;
  ranges.push(...inspectDayPromoBranches(analysis,body,day.id.name,year,test.right.value,true));
 }
 return ranges;
}


// Boolean holiday selectors often alias getMonth/getDate in a single declaration.
function inspectBooleanDateCalendar(analysis,year){
 const ranges=[];
 for(const fn of analysis.nodes){
  if(!['ArrowFunctionExpression','FunctionDeclaration','FunctionExpression'].includes(fn.type)||fn.body?.type!=='BlockStatement')continue;
  const statements=fn.body.body;
  if(statements.length<2||statements.length>3)continue;
  if(statements.length===3){
   const override=statements[0];
   if(override.type!=='IfStatement'||override.alternate||override.consequent.type!=='BlockStatement')continue;
   const [declaration,...branches]=override.consequent.body;
   const parameter=declaration?.declarations?.[0];
   if(declaration?.type!=='VariableDeclaration'||declaration.declarations.length!==1||
      parameter.id.type!=='Identifier'||parameter.init?.type!=='NewExpression'||parameter.init.callee.name!=='URLSearchParams')continue;
   if(!branches.length||!branches.every(branch=>{
    const call=branch.test?.left;
    return branch.type==='IfStatement'&&!branch.alternate&&branch.test?.type==='BinaryExpression'&&
     branch.test.operator==='==='&&['true','false'].includes(branch.test.right?.value)&&
     call?.type==='CallExpression'&&call.callee.type==='MemberExpression'&&!call.callee.computed&&
     call.callee.object.name===parameter.id.name&&call.callee.property.name==='get'&&
     call.arguments.length===1&&call.arguments[0].type==='Literal'&&
     branch.consequent.type==='ReturnStatement'&&branch.consequent.argument?.type==='UnaryExpression'&&
     branch.consequent.argument.operator==='!'&&[0,1].includes(branch.consequent.argument.argument?.value);
   }))continue;
  }
  const [declaration,returned]=statements.slice(-2);
  if(declaration.type!=='VariableDeclaration'||declaration.kind!=='const'||declaration.declarations.length!==3||
     returned.type!=='ReturnStatement')continue;
  const [date,month,day]=declaration.declarations;
  if([date,month,day].some(item=>item.id.type!=='Identifier')||
     date.init?.type!=='NewExpression'||date.init.callee.name!=='Date'||date.init.arguments.length)continue;
  function getter(item,method){
   const call=item.init;
   return call?.type==='CallExpression'&&!call.arguments.length&&call.callee.type==='MemberExpression'&&
    !call.callee.computed&&call.callee.object.name===date.id.name&&call.callee.property.name===method;
  }
  if(!getter(month,'getMonth')||!getter(day,'getDate'))continue;
  const tests=[];
  function collect(node){
   if(node?.type==='LogicalExpression'&&node.operator==='&&')return collect(node.left)&&collect(node.right);
   if(node?.type!=='BinaryExpression'||node.left.type!=='Identifier'||node.right.type!=='Literal'||
      !Number.isInteger(node.right.value)||!['===','>=','<='].includes(node.operator))return false;
   tests.push({name:node.left.name,operator:node.operator,value:node.right.value});
   return true;
  }
  if(!collect(returned.argument))continue;
  const months=tests.filter(test=>test.name===month.id.name);
  if(months.length!==1||months[0].operator!=='==='||months[0].value<0||months[0].value>11)continue;
  const days=tests.filter(test=>test.name===day.id.name);
  if(!days.length||days.length+1!==tests.length)continue;
  const calendarMonth=months[0].value,last=new Date(Date.UTC(year,calendarMonth+1,0)).getUTCDate();
  const matches=d=>days.every(test=>test.operator==='==='?d===test.value:test.operator==='>='?d>=test.value:d<=test.value);
  const hits=Array.from({length:last},(_,index)=>index+1).filter(matches);
  if(!hits.length)continue;
  const iso=d=>new Date(Date.UTC(year,calendarMonth,d)).toISOString().slice(0,10);
  ranges.push({start:iso(hits[0]),end:iso(hits.at(-1)),label:'Annual promo',recurring:true});
 }
 return ranges;
}

// Month/day aliases with literal return keys, including OR windows crossing New Year.
// Interpret only this constrained AST grammar; never execute a creative or its date hook.
function inspectAnnualReturnCalendar(analysis,year){
 const ranges=[];
 const dateCall=node=>node?.type==='NewExpression'&&node.callee?.name==='Date'&&!node.arguments.length;
 const previewMember=node=>node?.type==='MemberExpression'&&!node.computed&&node.object?.name==='window'&&node.property?.name==='__sipPreviewNow';
 function dateSource(node){
  if(dateCall(node))return true;
  if(node?.type!=='ConditionalExpression'||!dateCall(node.alternate)||node.consequent?.type!=='CallExpression'||node.consequent.arguments.length||!previewMember(node.consequent.callee))return false;
  const test=node.test;
  return test?.type==='BinaryExpression'&&['===','=='].includes(test.operator)&&test.left?.type==='UnaryExpression'&&test.left.operator==='typeof'&&previewMember(test.left.argument)&&test.right?.type==='Literal'&&test.right.value==='function';
 }
 for(const fn of analysis.nodes){
  if(!['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(fn.type)||fn.params.length||fn.body?.type!=='BlockStatement')continue;
  const statements=fn.body.body,fallback=statements.at(-1);
  if(fallback?.type!=='ReturnStatement'||fallback.argument?.type!=='Literal'||typeof fallback.argument.value!=='string')continue;
  const fields=new Map(),names=new Set(),branches=[];let receiver=null,invalid=false,inBranches=false;
  function getter(node){
   let offset=0,call=node;
   if(node?.type==='BinaryExpression'&&node.operator==='+'&&node.right?.type==='Literal'&&node.right.value===1){call=node.left;offset=1;}
   const member=call?.callee;
   if(call?.type!=='CallExpression'||call.arguments.length||member?.type!=='MemberExpression'||member.computed||member.object?.name!==receiver)return null;
   if(member.property.name==='getMonth')return {field:'month',offset};
   if(member.property.name==='getDate'&&!offset)return {field:'day',offset:0};
   return null;
  }
  function predicate(node,depth=0){
   if(depth>12)return null;
   if(node?.type==='LogicalExpression'&&['&&','||'].includes(node.operator)){
    const a=predicate(node.left,depth+1),b=predicate(node.right,depth+1);
    return a&&b?(node.operator==='&&'?value=>a(value)&&b(value):value=>a(value)||b(value)):null;
   }
   if(node?.type!=='BinaryExpression'||!['===','==','>=','<=','>','<'].includes(node.operator))return null;
   const operand=side=>side?.type==='Identifier'&&fields.has(side.name)?value=>{const field=fields.get(side.name);return value[field.field]+field.offset;}:side?.type==='Literal'&&Number.isInteger(side.value)?()=>side.value:null;
   const a=operand(node.left),b=operand(node.right);
   if(!a||!b||node.left.type==='Literal'&&node.right.type==='Literal')return null;
   const op=node.operator;
   return value=>op==='==='||op==='=='?a(value)===b(value):op==='>='?a(value)>=b(value):op==='<='?a(value)<=b(value):op==='>'?a(value)>b(value):a(value)<b(value);
  }
  for(const statement of statements.slice(0,-1)){
   if(statement.type==='VariableDeclaration'&&!inBranches){
    for(const entry of statement.declarations){
     if(entry.id.type!=='Identifier'||names.has(entry.id.name)){invalid=true;break;}
     names.add(entry.id.name);
     if(dateSource(entry.init)){if(receiver)invalid=true;receiver=entry.id.name;}
     else{const field=getter(entry.init);if(!receiver||!field){invalid=true;break;}fields.set(entry.id.name,field);}
    }
   }else{
    inBranches=true;
    const body=statement.consequent?.type==='BlockStatement'?statement.consequent.body:[statement.consequent];
    const result=body[0]?.argument,test=statement.type==='IfStatement'?predicate(statement.test):null;
    if(!test||statement.alternate||body.length!==1||body[0]?.type!=='ReturnStatement'||result?.type!=='Literal'||typeof result.value!=='string'){invalid=true;break;}
    branches.push({test,label:result.value});
   }
   if(invalid)break;
  }
  if(invalid||!branches.length||!Array.from(fields.values()).some(field=>field.field==='month')||!Array.from(fields.values()).some(field=>field.field==='day'))continue;
  const match=date=>branches.find(branch=>branch.test({month:date.getUTCMonth(),day:date.getUTCDate()}));
  const runs=[];let previous=null;
  for(let date=new Date(Date.UTC(year,0,1));date.getUTCFullYear()===year;date.setUTCDate(date.getUTCDate()+1)){
   const branch=match(date),key=date.toISOString().slice(0,10);
   if(branch&&branch.label!==fallback.argument.value){
    if(previous===branch)runs.at(-1).end=key;
    else runs.push({start:key,end:key,label:branch.label,recurring:true,branch});
   }
   previous=branch;
  }
  const first=runs[0],last=runs.at(-1);
  if(runs.length>1&&first.start===year+'-01-01'&&last.end===year+'-12-31'&&first.branch===last.branch){
   // Re-evaluate actual next-year days, so a leap-year February tail stays valid.
   let end=last.end;
   for(let date=new Date(Date.UTC(year+1,0,1));date.getUTCFullYear()===year+1&&match(date)===last.branch;date.setUTCDate(date.getUTCDate()+1))end=date.toISOString().slice(0,10);
   last.end=end;runs.shift();
  }
  ranges.push(...runs.map(({branch,...range})=>range));
 }
 return ranges;
}


// Four-column schedules store start, end, category, and display text.
function inspectPromoTupleCalendar(analysis){
 const ranges=[];
 const valid=value=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(value+'T12:00:00Z');
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;
 };
 for(const node of analysis.nodes){
  if(node.type!=='ArrayExpression'||node.elements.length!==4||
     !node.elements.every(item=>item?.type==='Literal'&&typeof item.value==='string'))continue;
  const [start,end,category,label]=node.elements.map(item=>item.value);
  if(!valid(start)||!valid(end)||start>end||!category.trim()||!label.trim())continue;
  ranges.push({start,end,label});
 }
 return ranges;
}
