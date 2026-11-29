(() => {
  const get = id => document.getElementById('builder-' + id);
  let project = SipBuilder.create(), sceneId = 'default', layerId = null, assetSerial = 0, drag = null;
  const scene = () => project.scenes.find(item => item.id === sceneId) || project.scenes[0];
  const layer = () => scene().layers.find(item => item.id === layerId);
  const id = () => crypto.randomUUID();
  function status(text) { get('status').textContent = text; }
  function attempt(callback) { return async () => { try { await callback(); } catch (error) { status(error.message); } }; }
  function option(select, value, name) { const out = document.createElement('option'); out.value = value; out.textContent = name; select.append(out); }
  function refreshSelects() {
    const selectedAsset = get('asset').value;
    get('scene').replaceChildren(); project.scenes.forEach((item, index) => option(get('scene'), item.id, (index ? '' : 'Default · ') + item.name)); get('scene').value = scene().id;
    get('asset').replaceChildren(); project.assets.forEach(item => option(get('asset'), item.id, item.name));
    if (project.assets.some(asset => asset.id === selectedAsset)) get('asset').value = selectedAsset;
    get('layers').replaceChildren(); scene().layers.forEach((item, index) => option(get('layers'), item.id, (index + 1) + ' · ' + (item.kind === 'text' ? item.text.slice(0, 45) : project.assets.find(asset => asset.id === item.assetId)?.name || 'Asset')));
    get('layers').value = layerId || ''; get('library-status').textContent = project.assets.length + ' Figma asset(s) available';
    get('add-asset').disabled = !project.assets.length;
  }
  function fillForm() {
    const current = scene(), item = layer();
    get('title').value = project.title; get('width').value = project.width; get('height').value = project.height;
    get('scene-name').value = current.name; get('start').value = current.start; get('end').value = current.end; get('background').value = current.background;
    get('start').disabled = get('end').disabled = current === project.scenes[0]; get('remove-scene').disabled = current === project.scenes[0];
    get('layer-fields').disabled = !item;
    for (const property of ['x', 'y', 'w', 'h', 'rotation', 'opacity', 'fit', 'animation', 'duration', 'delay', 'text', 'fontSize', 'color']) if (item) get(property).value = item[property];
    if (item) get('loop').checked = item.loop;
    get('text-options').hidden = item?.kind !== 'text';
    get('asset-options').hidden = item?.kind !== 'asset';
    get('layers').value = item?.id || '';
  }
  function paint() {
    const stage = get('stage'), current = scene();
    stage.querySelectorAll('video').forEach(video => video.pause()); stage.replaceChildren();
    stage.style.width = project.width + 'px'; stage.style.height = project.height + 'px'; stage.style.background = current.background;
    get('canvas').style.aspectRatio = project.width + '/' + project.height;
    for (const item of current.layers) {
      const box = document.createElement('div'), motion = document.createElement('div');
      box.className = 'builder-layer' + (item.id === layerId ? ' selected' : ''); box.dataset.layer = item.id;
      Object.assign(box.style, { left: item.x + '%', top: item.y + '%', width: item.w + '%', height: item.h + '%', opacity: item.opacity, transform: 'rotate(' + item.rotation + 'deg)' });
      motion.className = 'builder-motion'; motion.style.animation = SipBuilder.animationCss(item);
      if (item.kind === 'text') { motion.textContent = item.text; motion.classList.add('builder-text'); motion.style.fontSize = item.fontSize + 'px'; motion.style.color = item.color; }
      else {
        const asset = project.assets.find(asset => asset.id === item.assetId), node = document.createElement(asset.mime.startsWith('video/') ? 'video' : 'img');
        node.src = asset.data; node.style.objectFit = item.fit;
        if (asset.mime.startsWith('video/')) { node.muted = true; node.loop = true; node.autoplay = true; node.playsInline = true; }
        else { node.alt = asset.name; node.draggable = false; }
        motion.append(node);
      }
      box.append(motion); stage.append(box);
      box.addEventListener('pointerdown', event => {
        event.preventDefault(); layerId = item.id; fillForm();
        stage.querySelectorAll('.builder-layer').forEach(node => node.classList.toggle('selected', node.dataset.layer === layerId));
        const bounds = stage.getBoundingClientRect(); drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: item.x, top: item.y, width: bounds.width, height: bounds.height, item, box };
        stage.setPointerCapture(event.pointerId);
      });
    }
    resize();
  }
  function resize() { get('stage').style.transform = 'scale(' + (get('canvas').clientWidth / project.width) + ')'; }
  function refresh() { refreshSelects(); fillForm(); paint(); get('check-results').replaceChildren(); }
  function newLayer(kind, assetId = '') { return { id: id(), kind, assetId, text: 'Your offer', x: 10, y: 10, w: 80, h: kind === 'text' ? 15 : 40, rotation: 0, opacity: 1, fit: 'contain', color: '#111111', fontSize: 28, animation: 'none', duration: 1, delay: 0, loop: false }; }
  async function addAssets(files) {
    const added = [];
    for (const file of files) {
      if (!SipBuilder.types.includes(file.mime)) continue;
      let binary = ''; for (let start = 0; start < file.bytes.length; start += 8192) binary += String.fromCharCode.apply(null, file.bytes.subarray(start, start + 8192));
      const data = 'data:' + file.mime + ';base64,' + btoa(binary);
      if (project.assets.some(asset => asset.data === data)) continue;
      added.push({ id: 'figma-' + (++assetSerial) + '-' + id(), name: file.name, mime: file.mime, data });
    }
    const candidate = { ...project, assets: [...project.assets, ...added] };
    // New scheduled scenes may not have dates yet; validate the library in isolation.
    SipBuilder.validate({ ...SipBuilder.create(), assets: candidate.assets });
    project.assets = candidate.assets; refresh(); status(added.length + ' image/video asset(s) added. Choose one and add it to the layout. PDF files are not layout assets.');
  }
  function download(blob, name) { const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
  function report(html) {
    const result = checkMraidHtml(html, 'dynamic_sip.html', 'sip');
    get('check-results').replaceChildren();
    for (const finding of result.findings) { const row = document.createElement('div'); row.className = 'check-result check-' + finding.status; const title = document.createElement('strong'), description = document.createElement('p'); title.textContent = finding.status.toUpperCase() + ' · ' + finding.title; description.textContent = finding.description; row.append(title, description); get('check-results').append(row); }
    return result;
  }
  function output() { const html = SipBuilderExport.html(project), result = report(html); status(formatCreativeSize(result.bytes) + ' · ' + result.errors + ' errors · ' + result.warnings + ' warnings. Test the HTML in the target ad container before submission.'); return { html, result }; }
  get('use-assets').addEventListener('click', attempt(() => addAssets(globalThis.ECFigmaAssets?.selectedFiles() || [])));
  get('import').addEventListener('change', attempt(async () => {
    const files = Array.from(get('import').files); let assets = [];
    for (const file of files) { if (file.size > 18000000) throw new Error('Import a smaller Figma export (under 18 MB).'); assets.push(...await readAssetExport(file.name, new Uint8Array(await file.arrayBuffer()))); }
    await addAssets(assets); get('import').value = '';
  }));
  get('add-asset').addEventListener('click', () => { if (!get('asset').value) return; const item = newLayer('asset', get('asset').value); scene().layers.push(item); layerId = item.id; refresh(); });
  get('add-text').addEventListener('click', () => { const item = newLayer('text'); scene().layers.push(item); layerId = item.id; refresh(); });
  get('scene').addEventListener('change', () => { sceneId = get('scene').value; layerId = null; refresh(); });
  get('layers').addEventListener('change', () => { layerId = get('layers').value; fillForm(); paint(); });
  // Commit copy as it is typed, before another control refreshes the form.
  get('text').addEventListener('input', () => {
    const item = layer(); if (!item || item.kind !== 'text') return;
    item.text = get('text').value.slice(0, 2000);
    const box = Array.from(get('stage').querySelectorAll('.builder-layer')).find(node => node.dataset.layer === item.id);
    if (box) box.firstElementChild.textContent = item.text;
    const entry = Array.from(get('layers').options).find(option => option.value === item.id);
    if (entry) entry.textContent = (scene().layers.indexOf(item) + 1) + ' · ' + item.text.slice(0, 45);
    get('check-results').replaceChildren();
  });
  get('title').addEventListener('input', () => { project.title = get('title').value.slice(0, 150); });
  get('scene-name').addEventListener('input', () => { scene().name = get('scene-name').value.slice(0, 300); });
  get('add-scene').addEventListener('click', () => { const current = JSON.parse(JSON.stringify(scene())); current.id = id(); current.name = 'Scheduled layout ' + project.scenes.length; current.start = current.end = get('preview-date').value; current.layers.forEach(item => item.id = id()); project.scenes.push(current); sceneId = current.id; layerId = null; refresh(); });
  get('remove-scene').addEventListener('click', () => { if (scene() === project.scenes[0]) return; project.scenes = project.scenes.filter(item => item.id !== sceneId); sceneId = project.scenes[0].id; layerId = null; refresh(); });
  for (const property of ['scene-name', 'start', 'end', 'background']) get(property).addEventListener('change', () => { scene()[property === 'scene-name' ? 'name' : property] = get(property).value; refresh(); });
  for (const property of ['title', 'width', 'height']) get(property).addEventListener('change', attempt(() => { const value = property === 'title' ? get(property).value : Number(get(property).value); if (property !== 'title' && (!Number.isFinite(value) || value < 160 || value > 4096)) throw new Error('Canvas dimensions must be 160–4096 pixels.'); project[property] = value; refresh(); }));
  for (const property of ['x', 'y', 'w', 'h', 'rotation', 'opacity', 'fit', 'animation', 'duration', 'delay', 'text', 'fontSize', 'color', 'loop']) get(property).addEventListener('change', attempt(() => {
    const item = layer(); if (!item) return;
    const previous = item[property]; item[property] = property === 'loop' ? get(property).checked : ['fit', 'animation', 'text', 'color'].includes(property) ? get(property).value : Number(get(property).value);
    try { SipBuilder.validate({ ...SipBuilder.create(), assets: project.assets, scenes: [{ ...scene(), start: '', end: '' }] }); } catch (error) { item[property] = previous; fillForm(); throw error; }
    refresh();
  }));
  get('full-frame').addEventListener('click', () => { const item = layer(); if (item) { Object.assign(item, { x: 0, y: 0, w: 100, h: 100, rotation: 0 }); refresh(); } });
  get('remove-layer').addEventListener('click', () => { scene().layers = scene().layers.filter(item => item.id !== layerId); layerId = null; refresh(); });
  for (const [name, offset] of [['backward', -1], ['forward', 1]]) get(name).addEventListener('click', () => { const layers = scene().layers, index = layers.findIndex(item => item.id === layerId), target = index + offset; if (index < 0 || target < 0 || target >= layers.length) return; [layers[index], layers[target]] = [layers[target], layers[index]]; refresh(); });
  get('stage').addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId || !drag.width || !drag.height) return;
    drag.item.x = Math.round(Math.max(-100, Math.min(200, drag.left + (event.clientX - drag.x) * 100 / drag.width)) * 100) / 100;
    drag.item.y = Math.round(Math.max(-100, Math.min(200, drag.top + (event.clientY - drag.y) * 100 / drag.height)) * 100) / 100;
    drag.box.style.left = drag.item.x + '%'; drag.box.style.top = drag.item.y + '%'; get('x').value = drag.item.x; get('y').value = drag.item.y;
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) get('stage').addEventListener(event, () => { if (drag) get('check-results').replaceChildren(); drag = null; });
  get('preview').addEventListener('click', attempt(() => { const validated = SipBuilder.validate(project), selected = SipBuilder.activeScene(validated, get('preview-date').value); sceneId = selected.id; layerId = null; refresh(); status('On ' + get('preview-date').value + ': ' + selected.name + '. First matching scheduled layout wins; otherwise the default appears.'); }));
  get('restart').addEventListener('click', paint);
  get('check').addEventListener('click', attempt(output));
  get('export').addEventListener('click', attempt(() => { const { html, result } = output(); if (result.errors) throw new Error('Download blocked: fix ' + result.errors + ' Checker error(s) below. Reduce asset sizes if the SIP exceeds 3.4 MB.'); const filename = (project.title.replace(/[^a-z0-9_-]+/gi, '_') || 'dynamic') + '_sip.html'; download(new Blob([html], { type: 'text/html;charset=utf-8' }), filename); }));
  get('save').addEventListener('click', attempt(() => download(new Blob([JSON.stringify(SipBuilder.validate(project))], { type: 'application/json' }), 'EC-FIX-IT-sip-project.json')));
  get('load').addEventListener('change', attempt(async () => { const file = get('load').files[0]; if (!file) return; if (file.size > 26000000) throw new Error('Project file exceeds 26 MB.'); const loaded = SipBuilder.validate(JSON.parse(await file.text())); project = loaded; sceneId = project.scenes[0].id; layerId = null; get('load').value = ''; refresh(); status('Project loaded.'); }));
  const today = new Date(); get('preview-date').value = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  new ResizeObserver(resize).observe(get('canvas'));
  refresh();
})();
