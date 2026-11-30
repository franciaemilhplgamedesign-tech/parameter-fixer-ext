(function (root) {
  'use strict';
  const presets=root.DynamicLayoutPresets||(typeof require==='function'?require('./dynamic-layout-presets'):null);
  const types = ['image/png','image/jpeg','image/webp','image/gif','image/svg+xml','image/avif','video/mp4','video/webm'];
  const animations = ['none','fade','slide-up','zoom','pulse','float','pop','reveal','write','stream','falling'];
  const limit = Math.floor(3.4 * 1048576);
  function validDay(value) { if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false; const d = new Date(value + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0,10) === value; }
  function numeric(value, min, max, name) { const n = Number(value); if (!Number.isFinite(n) || n < min || n > max) throw Error(name + ' must be between ' + min + ' and ' + max + '.'); return n; }
  function color(value) { if (!/^#[a-f\d]{6}$/i.test(value || '')) throw Error('Choose a six-digit color.'); return value; }
  function create() { return { version: 1, title: 'Dynamic Layout SIP', exportFilename:'', assets: [], layouts: [] }; }
  function filename(value,now=new Date()){
    const pad=n=>String(n).padStart(2,'0'),stamp=pad(now.getMonth()+1)+pad(now.getDate())+now.getFullYear()+pad(now.getHours())+pad(now.getMinutes());
    let base=String(value||'').trim().replace(/\.html?$/i,'').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/g,'').slice(0,180);
    if(!base)base='SIP_DynamicLayout_'+stamp;
    if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base))base='_'+base;
    return base+'.html';
  }
  function groupFiles(files) {
    if (!files.length) throw Error('The ZIP contains no supported images or videos.');
    const rows = files.filter(file => types.includes(file.mime)).map(file => {
      const name = file.name.replace(/\\/g,'/');
      if (/^(?:\/|[a-z]:)/i.test(name) || name.split('/').some(part => part === '..' || part === '.' || !part)) throw Error('ZIP contains an unsafe asset path.');
      return { file, parts:name.split('/') };
    });
    if (!rows.length) throw Error('Export images or videos from Figma; PDFs are not layout assets.');
    // Accept one outer export folder, while keeping the actual layout folders.
    const first = new Set(rows.map(row => row.parts[0].toLowerCase()));
    if (first.size === 1 && !first.has('evergreen') && rows.every(row => row.parts.length >= 3)) {
      const second = new Set(rows.map(row => row.parts[1].toLowerCase()));
      if (![...second].some(name => ['portrait','landscape'].includes(name)) && (second.size > 1 || /^(?:assets|layouts|exports?|figma)$/i.test(rows[0].parts[0]))) rows.forEach(row => row.parts.shift());
    }
    const groups = new Map();
    for (const row of rows) {
      if (row.parts.length < 2) throw Error('Put every asset inside a layout folder, for example evergreen/portrait.png or cyber-monday/landscape.png.');
      const name = row.parts[0], key = name.toLowerCase();
      if (!groups.has(key)) groups.set(key,{name, isDefault:key === 'evergreen', files:[]});
      groups.get(key).files.push({ ...row.file, relativeName:row.parts.slice(1).join('/') });
    }
    if (groups.size > 30) throw Error('Import at most 30 layout folders.');
    return [...groups.values()];
  }
  function orientation(name, width, height) {
    if (/(?:^|[\s/_.-])landscape(?:[\s/_.-]|$)/i.test(name)) return 'landscape';
    if (/(?:^|[\s/_.-])portrait(?:[\s/_.-]|$)/i.test(name)) return 'portrait';
    return width > height ? 'landscape' : 'portrait';
  }
  function layer(id, assetId) { return { id, kind:'asset', role:'frame', assetId, text:'', x:0, y:0, w:100, h:100, fit:'contain', opacity:1, rotation:0, animation:'none', duration:.6, delay:0, loop:false, fontSize:24, fontWeight:700, color:'#111111', align:'center' }; }
  function validate(input, exporting = true) {
    if (!input || input.version !== 1 || !Array.isArray(input.assets) || !Array.isArray(input.layouts) || !input.layouts.length || input.layouts.length > 30 || input.assets.length > 300) throw Error('Import a layout ZIP first (up to 30 layouts and 300 assets).');
    const project = { version:1, title:String(input.title || 'Dynamic Layout SIP').slice(0,150), exportFilename:String(input.exportFilename||'').slice(0,180), assets:[], layouts:[] };
    const assetIds = new Set(), layoutIds = new Set(); let budget = 0;
    for (const asset of input.assets) {
      if (typeof asset.id !== 'string' || assetIds.has(asset.id) || !types.includes(asset.mime) || typeof asset.data !== 'string' || !asset.data.startsWith('data:' + asset.mime + ';base64,') || !/^[A-Za-z\d+/]+={0,2}$/.test(asset.data.split(',')[1])) throw Error('Invalid embedded image/video.');
      budget += asset.data.length; if (budget > 32000000) throw Error('Embedded assets exceed 32 MB. Export smaller images from Figma.');
      if (asset.mime === 'image/svg+xml') {
        const svg = atob(asset.data.split(',')[1]);
        if (svg.includes('\0') || /<script|<foreignObject|<!DOCTYPE|<!ENTITY|\son\w+\s*=|@import/i.test(svg) || [...svg.matchAll(/(?:href|src)\s*=\s*["']([^"']*)["']/gi)].some(m => !/^(?:#|data:image\/)/i.test(m[1])) || [...svg.matchAll(/url\(\s*["']?([^)'"\s]+)/gi)].some(m => !/^(?:#|data:image\/)/i.test(m[1]))) throw Error('SVG contains active content or external resources. Export that asset as PNG from Figma.');
      }
      assetIds.add(asset.id); project.assets.push({ id:asset.id, name:String(asset.name || 'Asset').slice(0,300), mime:asset.mime, data:asset.data });
    }
    for (const item of input.layouts) {
      if (typeof item.id !== 'string' || layoutIds.has(item.id)) throw Error('Invalid layout ID.'); layoutIds.add(item.id);
      const isDefault = !!item.isDefault;
      const layoutType=item.layoutType||'card';if(!presets.types.includes(layoutType))throw Error('Choose the actual SIP layout type; dynamicdate is not a layout type for new uploads.');
      if (item.source === 'zip' && (String(item.folder || '').toLowerCase() === 'evergreen') !== isDefault) throw Error('Only the evergreen folder is the ZIP default; every other folder needs dates.');
      if (!isDefault && (!validDay(item.start) || !validDay(item.end) || item.end < item.start) && exporting) throw Error('Set a valid date or inclusive date range for ' + item.name + '.');
      const out = { id:item.id, name:String(item.name || 'Layout').slice(0,150), layoutType, source:item.source === 'zip' ? 'zip' : 'project', folder:String(item.folder || '').slice(0,200), isDefault, start:isDefault ? '' : String(item.start || ''), end:isDefault ? '' : String(item.end || ''), variants:{} };
      for (const name of ['portrait','landscape']) {
        const variant = item.variants?.[name]; if (!variant) continue;
        if (!Array.isArray(variant.layers) || !variant.layers.length || variant.layers.length > 100) throw Error('Add 1–100 layers to ' + item.name + ' / ' + name + '.');
        const v = { width:numeric(variant.width,160,8192,'Layout width'), height:numeric(variant.height,160,8192,'Layout height'), background:color(variant.background || '#ffffff'), layoutType, preset:!!variant.preset, carousel:!!variant.carousel, layers:[] };
        const ids = new Set();
        for (const entry of variant.layers) {
          if (typeof entry.id !== 'string' || ids.has(entry.id) || !['asset','text'].includes(entry.kind) || (entry.kind === 'asset' && !assetIds.has(entry.assetId))) throw Error('Missing or invalid layer asset.'); ids.add(entry.id);
          v.layers.push({ id:entry.id, kind:entry.kind, role:['product','panel','background','frame'].includes(entry.role)?entry.role:'frame', assetId:entry.kind === 'asset' ? entry.assetId : '', text:String(entry.text || '').slice(0,2000),
            x:numeric(entry.x,-100,200,'X'), y:numeric(entry.y,-100,200,'Y'), w:numeric(entry.w,.1,200,'Width'), h:numeric(entry.h,.1,200,'Height'),
            opacity:numeric(entry.opacity,0,1,'Opacity'), rotation:numeric(entry.rotation,-360,360,'Rotation'), fit:entry.fit === 'cover' ? 'cover' : 'contain',
            animation:animations.includes(entry.animation) ? entry.animation : 'none', duration:numeric(entry.duration,.1,30,'Duration'), delay:numeric(entry.delay,0,60,'Delay'), loop:!!entry.loop,
            fontSize:numeric(entry.fontSize,6,400,'Font size'), fontWeight:numeric(entry.fontWeight || 700,100,900,'Font weight'), color:color(entry.color || '#111111'), align:['left','center','right'].includes(entry.align) ? entry.align : 'center' });
        }
        out.variants[name] = v;
      }
      if (!Object.keys(out.variants).length) throw Error('Layout ' + item.name + ' has no portrait or landscape assets.');
      project.layouts.push(out);
    }
    if (project.layouts.filter(item => item.isDefault).length > 1) throw Error('Choose one default layout; put its orientations inside the same evergreen folder.');
    return project;
  }
  function select(project, date) { return project.layouts.find(item => !item.isDefault && item.start && item.start <= date && item.end >= date) || project.layouts.find(item => item.isDefault) || null; }
  function variant(item, orientation) { return item?.variants[orientation] || item?.variants.portrait || item?.variants.landscape || null; }
  function warnings(project) {
    const result = [];
    if (!project.layouts.some(item => item.isDefault)) result.push('No evergreen layout: the exported creative is intentionally empty outside the scheduled dates.');
    for (let i=0;i<project.layouts.length;i++) for (let j=i+1;j<project.layouts.length;j++) { const a=project.layouts[i],b=project.layouts[j]; if (!a.isDefault && !b.isDefault && a.start && b.start && a.start<=b.end && b.start<=a.end) result.push(a.name + ' overlaps ' + b.name + '; the first layout in the list wins.'); }
    for (const item of project.layouts) if (!item.variants.portrait || !item.variants.landscape) result.push(item.name + ' has one orientation; the available variant will fit the other orientation without cropping.');
    for(const item of project.layouts){if(['text','infographic'].includes(item.layoutType)&&Object.values(item.variants).some(v=>v.layers.some(layer=>layer.role==='product'&&layer.kind==='asset')))result.push(item.name+': '+item.layoutType+' should be copy-led without a product hero. Review the asset roles/composition.');if(['grid','rotate','stream','falling','float'].includes(item.layoutType)&&Object.values(item.variants).some(v=>v.preset&&!v.layers.some(layer=>layer.role==='product'||layer.role==='panel')))result.push(item.name+': separate product/panel images are needed for product motion; a whole exported frame cannot reveal individual products.');}
    return result;
  }
  const css = '@keyframes dl-fade{from{opacity:0}to{opacity:1}}@keyframes dl-slide-up{from{opacity:0;transform:translateY(20%)}to{opacity:1;transform:none}}@keyframes dl-zoom{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}@keyframes dl-pulse{from{transform:scale(1)}to{transform:scale(1.04)}}'+presets.css;
  function motion(entry) { const flowing=['stream','falling'].includes(entry.animation);return entry.animation === 'none' ? 'none' : 'dl-' + entry.animation + ' ' + entry.duration + 's '+(flowing?'linear':'ease-in-out')+' ' + entry.delay + 's ' + (entry.loop ? flowing?'infinite':'infinite alternate' : '1') + ' both'; }
  function dateText(text, date) { const d=new Date(date+'T12:00:00Z'); return text.replace(/\{date(?::long)?\}/g,token=>new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',...(token==='{date:long}'?{year:'numeric'}:{}),timeZone:'UTC'}).format(d)); }
  const api = {types,animations,limit,validDay,create,filename,groupFiles,orientation,layer,validate,select,variant,warnings,css,motion,dateText};
  root.DynamicLayoutModel=api; if(typeof module!=='undefined')module.exports=api;
})(globalThis);
