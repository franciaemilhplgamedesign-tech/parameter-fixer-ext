(function (root) {
  // This function is embedded as ordinary JavaScript in the exported creative.
  function runtime() {
    'use strict';
    var project = JSON.parse(document.getElementById('sip-project').textContent);
    var stage = document.getElementById('creative'), active = null, bridgeBound = false, started = false;
    function previewDay() {
      var value = new URLSearchParams(window.location.search).get('date');
      if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
        var candidate = new Date(value + 'T00:00:00Z');
        if (!isNaN(candidate) && candidate.toISOString().slice(0, 10) === value) return value;
      }
      var now = new Date(); return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }
    function fit() { var scale = Math.min(window.innerWidth / project.width, window.innerHeight / project.height); stage.style.transform = 'translate(-50%,-50%) scale(' + scale + ')'; }
    function viewable() { try { return !document.hidden && (!window.mraid || !window.mraid.isViewable || window.mraid.isViewable()); } catch (_) { return !document.hidden; } }
    function media() {
      var visible = viewable(); stage.style.animationPlayState = visible ? 'running' : 'paused';
      stage.querySelectorAll('[data-motion]').forEach(function (node) { node.style.animationPlayState = visible ? 'running' : 'paused'; });
      stage.querySelectorAll('video').forEach(function (video) {
        if (!visible) { video.pause(); return; }
        var attempt = video.play(); if (attempt && attempt.catch) attempt.catch(function () { /* loadeddata or next viewability event retries */ });
      });
    }
    function bindBridge() {
      if (bridgeBound || !window.mraid || !window.mraid.addEventListener) return;
      bridgeBound = true;
      window.mraid.addEventListener('viewableChange', media);
      window.mraid.addEventListener('ready', media);
    }
    function render() {
      var date = previewDay(), scene = project.scenes.slice(1).find(function (item) { return item.start <= date && item.end >= date; }) || project.scenes[0];
      bindBridge();
      if (active === scene.id) { media(); return; }
      stage.querySelectorAll('video').forEach(function (video) { video.pause(); });
      stage.replaceChildren(); active = scene.id; stage.style.background = scene.background; document.body.style.background = scene.background;
      scene.layers.forEach(function (layer) {
        var box = document.createElement('div'), motion = document.createElement('div');
        box.className = 'layer'; box.style.left = layer.x + '%'; box.style.top = layer.y + '%'; box.style.width = layer.w + '%'; box.style.height = layer.h + '%'; box.style.opacity = layer.opacity; box.style.transform = 'rotate(' + layer.rotation + 'deg)';
        motion.className = 'motion'; motion.setAttribute('data-motion', '');
        motion.style.animation = layer.animation === 'none' ? 'none' : 'sip-' + layer.animation + ' ' + layer.duration + 's ease-in-out ' + layer.delay + 's ' + (layer.loop ? 'infinite alternate' : '1') + ' both';
        if (layer.kind === 'text') { motion.textContent = layer.text; motion.style.color = layer.color; motion.style.fontSize = layer.fontSize + 'px'; motion.classList.add('text'); }
        else {
          var asset = project.assets.find(function (item) { return item.id === layer.assetId; });
          var node;
          if (asset.mime.indexOf('video/') === 0) { node = document.createElement('video'); node.muted = true; node.loop = true; node.autoplay = true; node.playsInline = true; node.setAttribute('playsinline', ''); node.addEventListener('loadeddata', media); node.addEventListener('canplay', media); }
          else { node = document.createElement('img'); node.alt = ''; node.draggable = false; }
          node.style.objectFit = layer.fit; node.src = asset.data; motion.append(node);
        }
        box.append(motion); stage.append(box);
      }); fit(); media();
    }
    function openStore(event) {
      event.preventDefault();
      if (window.mraid && typeof window.mraid.open === 'function') window.mraid.open(typeof window.clickTag === 'string' ? window.clickTag : '');
    }
    function start() {
      if (started) return; started = true;
      document.getElementById('tap').addEventListener('click', openStore);
      document.addEventListener('visibilitychange', media); window.addEventListener('pageshow', media);
      window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit);
      render(); setInterval(render, 30000);
    }
    if (window.mraid && window.mraid.getState && window.mraid.getState() === 'loading') window.mraid.addEventListener('ready', start);
    else start();
  }
  function html(input) {
    const model = root.SipBuilder || require('./sip-builder-model'), project = model.usedProject(input);
    const escape = value => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
    const json = JSON.stringify(project).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="acs-languages" content="en"><title>' + escape(project.title) + '</title><script src="mraid.js"></script><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}#creative{position:absolute;left:50%;top:50%;width:' + project.width + 'px;height:' + project.height + 'px;overflow:hidden;transform-origin:center}.layer{position:absolute}.motion{width:100%;height:100%}.motion img,.motion video{display:block;width:100%;height:100%;pointer-events:none}.text{display:flex;align-items:center;justify-content:center;text-align:center;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Arial,sans-serif;font-weight:700}#tap{position:fixed;inset:0;width:100%;height:100%;border:0;padding:0;background:transparent;cursor:pointer;z-index:2147483647;touch-action:manipulation}#tap:focus-visible{outline:3px solid #777;outline-offset:-3px}' + model.css + '@media(prefers-reduced-motion:reduce){.motion{animation:none!important}}</style></head><body><main id="creative" aria-label="' + escape(project.title) + '"></main><button id="tap" type="button" aria-label="Open offer"></button><script id="sip-project" type="application/json">' + json + '</script><script>(' + runtime.toString() + ')();</script></body></html>';
  }
  const api = { html, runtime }; root.SipBuilderExport = api; if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
