const vm = require('vm'), assert = require('assert');
const { runtime } = require('../parameter-extension/sip-builder-export');
const handlers = {}, globalHandlers = {}, timers = [];
class Node {
  constructor(tag) { this.tag = tag; this.style = {}; this.children = []; this.events = {}; this.classList = { add() {} }; }
  setAttribute(name, value) { this[name] = value; }
  append(node) { this.children.push(node); }
  replaceChildren() { this.children = []; }
  addEventListener(name, callback) { this.events[name] = callback; }
  querySelectorAll(selector) { const nodes = this.children.flatMap(child => [child, ...child.querySelectorAll(selector)]); return nodes.filter(node => selector === 'video' ? node.tag === 'video' : node['data-motion'] !== undefined); }
  play() { this.played = (this.played || 0) + 1; return Promise.resolve(); }
  pause() { this.paused = (this.paused || 0) + 1; }
}
const stage = new Node('main'), tap = new Node('button');
const layer = { kind: 'asset', assetId: 'video', x: 0, y: 0, w: 100, h: 100, rotation: 0, opacity: 1, animation: 'fade', duration: 1, delay: 0, loop: false, fit: 'contain' };
const project = { width: 360, height: 640, assets: [{ id: 'video', mime: 'video/mp4', data: 'data:video/mp4;base64,AQID' }], scenes: [{ id: 'default', background: '#ffffff', layers: [layer] }, { id: 'promo', start: '2026-12-01', end: '2026-12-01', background: '#ff0000', layers: [{ ...layer, kind: 'text', text: 'Promotion', fontSize: 28, color: '#111111' }] }] };
const document = { hidden: false, body: { style: {} }, getElementById: id => id === 'sip-project' ? { textContent: JSON.stringify(project) } : id === 'creative' ? stage : tap, createElement: tag => new Node(tag), addEventListener: (name, fn) => handlers[name] = fn };
const window = { location: { search: '?date=2026-11-30' }, innerWidth: 360, innerHeight: 780, addEventListener: (name, fn) => globalHandlers[name] = fn };
const context = vm.createContext({ document, window, URLSearchParams, Date, setInterval: fn => timers.push(fn) });
vm.runInContext('(' + runtime.toString() + ')()', context);
assert.equal(stage.style.background, '#ffffff'); assert.equal(stage.querySelectorAll('video').length, 1);
let video = stage.querySelectorAll('video')[0]; assert(video.played); assert(video.muted && video.loop && video.playsInline);
document.hidden = true; handlers.visibilitychange(); assert(video.paused);
document.hidden = false; handlers.visibilitychange(); assert(video.played > 1);
let first = [], second = [], viewable = true, bridgeEvents = {};
window.mraid = { open: target => first.push(target), isViewable: () => viewable, addEventListener: (name, fn) => bridgeEvents[name] = fn };
window.clickTag = 'injected'; tap.events.click({ preventDefault() {} }); assert.deepEqual(first, ['injected']);
window.mraid.open = target => second.push(target); tap.events.click({ preventDefault() {} }); assert.deepEqual(second, ['injected'], 'live bridge per click');
timers[0](); viewable = false; bridgeEvents.viewableChange(false); assert(video.paused > 1);
viewable = true; bridgeEvents.viewableChange(true); assert(video.played > 2);
window.location.search = '?date=2026-12-01'; timers[0](); assert.equal(stage.style.background, '#ff0000'); assert.equal(stage.querySelectorAll('video').length, 0); assert(video.paused > 2);
window.location.search = '?date=2026-12-02'; timers[0](); assert.equal(stage.style.background, '#ffffff');
window.innerWidth = 720; window.innerHeight = 1280; globalHandlers.resize(); assert(stage.style.transform.includes('scale(2)'));
console.log('Passed SIP runtime: query-date schedules, fallback, full-stage scaling, muted video playback, visibility/viewability pause-resume, scene cleanup and live injected click target.');
