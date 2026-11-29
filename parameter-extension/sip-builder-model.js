(function (root) {
  const animations = ['none', 'fade', 'slide-up', 'slide-left', 'zoom', 'pulse'];
  const types = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif', 'video/mp4', 'video/webm'];
  function day(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
    const date = new Date(value + 'T00:00:00Z'); return !isNaN(date) && date.toISOString().slice(0, 10) === value;
  }
  function number(value, min, max, label) {
    const result = Number(value); if (!Number.isFinite(result) || result < min || result > max) throw new Error(label + ' must be between ' + min + ' and ' + max + '.'); return result;
  }
  function color(value) { if (!/^#[0-9a-f]{6}$/i.test(value || '')) throw new Error('Choose a six-digit hex color.'); return value; }
  function text(value, limit = 300) { return String(value ?? '').slice(0, limit); }
  function create() { return { version: 1, title: 'Dynamic SIP', width: 360, height: 640, assets: [], scenes: [{ id: 'default', name: 'Default layout', start: '', end: '', background: '#ffffff', layers: [] }] }; }
  function validate(input, exporting = false) {
    if (!input || input.version !== 1 || !Array.isArray(input.scenes) || !input.scenes.length || input.scenes.length > 50 || !Array.isArray(input.assets) || input.assets.length > 300) throw new Error('Invalid SIP project or too many layouts/assets.');
    const project = { version: 1, title: text(input.title || 'Dynamic SIP', 150), width: number(input.width, 160, 4096, 'Canvas width'), height: number(input.height, 160, 4096, 'Canvas height'), assets: [], scenes: [] };
    const assets = new Set(), scenes = new Set(); let assetBytes = 0;
    for (const asset of input.assets) {
      if (!asset.id || assets.has(asset.id) || !types.includes(asset.mime) || typeof asset.data !== 'string' || !asset.data.startsWith('data:' + asset.mime + ';base64,') || !/^[A-Za-z0-9+/]*={0,2}$/.test(asset.data.split(',')[1]) || asset.data.length > 24000000) throw new Error('Invalid embedded asset. Import an image or video exported from Figma.');
      assetBytes += asset.data.length; if (assetBytes > 24000000) throw new Error('Project asset library exceeds 24 MB. Use smaller Figma exports.');
      if (asset.mime === 'image/svg+xml') {
        const svg = atob(asset.data.split(',')[1]);
        if (svg.includes('\0') || /<script|<foreignObject|<!DOCTYPE|<!ENTITY|\son\w+\s*=|@import/i.test(svg) || [...svg.matchAll(/(?:href|src)\s*=\s*["']([^"']*)["']/gi)].some(match => !/^(?:#|data:image\/)/i.test(match[1])) || [...svg.matchAll(/url\(\s*["']?([^)'"\s]+)/gi)].some(match => !/^(?:#|data:image\/)/i.test(match[1]))) throw new Error('SVG contains active content, unsupported encoding or external references. Export it as PNG from Figma.');
      }
      assets.add(asset.id); project.assets.push({ id: text(asset.id), name: text(asset.name), mime: asset.mime, data: asset.data });
    }
    for (let index = 0; index < input.scenes.length; index++) {
      const scene = input.scenes[index];
      if (!scene.id || scenes.has(scene.id) || !Array.isArray(scene.layers) || scene.layers.length > 100) throw new Error('Invalid layout or too many layers.');
      scenes.add(scene.id);
      if (index && (!day(scene.start) || !day(scene.end) || scene.start > scene.end)) throw new Error('Set valid start/end dates for ' + (scene.name || 'every scheduled layout') + '.');
      if (exporting && !scene.layers.length) throw new Error('Add content to ' + (scene.name || 'each layout') + ' before exporting.');
      const out = { id: text(scene.id), name: text(scene.name), start: index ? scene.start : '', end: index ? scene.end : '', background: color(scene.background), layers: [] }, ids = new Set();
      for (const layer of scene.layers) {
        if (!layer.id || ids.has(layer.id) || !['asset', 'text'].includes(layer.kind) || (layer.kind === 'asset' && !assets.has(layer.assetId))) throw new Error('A layer is invalid or its Figma asset is missing.');
        ids.add(layer.id);
        out.layers.push({ id: text(layer.id), kind: layer.kind, assetId: layer.kind === 'asset' ? layer.assetId : '', text: text(layer.text, 2000),
          x: number(layer.x, -100, 200, 'X'), y: number(layer.y, -100, 200, 'Y'), w: number(layer.w, .5, 200, 'Width'), h: number(layer.h, .5, 200, 'Height'),
          rotation: number(layer.rotation, -360, 360, 'Rotation'), opacity: number(layer.opacity, 0, 1, 'Opacity'),
          fit: layer.fit === 'cover' ? 'cover' : 'contain', color: color(layer.color || '#111111'), fontSize: number(layer.fontSize || 28, 6, 200, 'Font size'),
          animation: animations.includes(layer.animation) ? layer.animation : 'none', duration: number(layer.duration, .1, 30, 'Duration'), delay: number(layer.delay, 0, 60, 'Delay'), loop: !!layer.loop });
      }
      project.scenes.push(out);
    }
    return project;
  }
  function activeScene(project, date) { if (!day(date)) throw new Error('Choose a valid preview date.'); return project.scenes.slice(1).find(scene => scene.start <= date && scene.end >= date) || project.scenes[0]; }
  function usedProject(input) { const project = validate(input, true), used = new Set(project.scenes.flatMap(scene => scene.layers.filter(layer => layer.kind === 'asset').map(layer => layer.assetId))); project.assets = project.assets.filter(asset => used.has(asset.id)); return project; }
  function animationCss(layer) { return layer.animation === 'none' ? 'none' : 'sip-' + layer.animation + ' ' + layer.duration + 's ease-in-out ' + layer.delay + 's ' + (layer.loop ? 'infinite alternate' : '1') + ' both'; }
  const css = '@keyframes sip-fade{from{opacity:0}to{opacity:1}}@keyframes sip-slide-up{from{opacity:0;transform:translateY(24%)}to{opacity:1;transform:none}}@keyframes sip-slide-left{from{opacity:0;transform:translateX(24%)}to{opacity:1;transform:none}}@keyframes sip-zoom{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:scale(1)}}@keyframes sip-pulse{from{transform:scale(1)}to{transform:scale(1.05)}}';
  const api = { create, validate, usedProject, activeScene, day, animations, types, animationCss, css };
  root.SipBuilder = api; if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
