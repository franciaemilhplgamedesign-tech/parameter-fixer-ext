const fs = require('fs'), vm = require('vm'), assert = require('assert');
const root = __dirname + '/../parameter-extension/';
const nodes = new Map(), downloads = [], urls = new Map();
let receiver, serial = 0, commandId;
class Element {
  constructor(tag = 'div') { this.tag = tag; this.children = []; this.events = {}; this.value = ''; }
  get options() { return this.children; }
  addEventListener(type, fn) { this.events[type] = fn; }
  append(...children) { this.children.push(...children); if (this.tag === 'select' && !this.value) this.value = String(children[0].value); }
  replaceChildren(...children) { this.children = children; if (this.tag === 'select') this.value = ''; }
  click() { downloads.push(this); }
}
const page = fs.readFileSync(root + 'popup.html', 'utf8');
for (const [, id] of page.matchAll(/id="(assets-[^"]+)"/g)) nodes.set(id, new Element(id === 'assets-figma' ? 'select' : 'div'));
const context = vm.createContext({ Blob, Uint8Array, Uint32Array, DataView, TextDecoder, TextEncoder, DecompressionStream, Response, atob, Date,
  URL: { createObjectURL(blob) { const url = 'blob:test/' + (++serial); urls.set(url, blob); return url; }, revokeObjectURL(url) { urls.delete(url); } },
  crypto: { randomUUID: () => 'session-' + (++serial) },
  document: { getElementById(id) { const node = nodes.get(id); assert(node, 'missing UI ID ' + id); return node; }, createElement: tag => new Element(tag) },
  window: { addEventListener() {} }, setTimeout: fn => 1, setInterval: fn => 1,
  chrome: { runtime: { id: 'extension', onMessage: { addListener: fn => receiver = fn } },
    scripting: { executeScript: async () => [] }, tabs: {
      query: async () => [{ id: 9, url: 'https://www.figma.com/design/key/Test', title: 'Test Figma' }],
      sendMessage: async (tabId, command) => { commandId = command.id; return { ok: true }; }, update: async () => {}, get: async () => ({ id: 9 })
    } }
});
for (const file of ['review-zip.js', 'figma-assets-model.js', 'figma-assets-import.js', 'figma-assets.js']) vm.runInContext(fs.readFileSync(root + file, 'utf8'), context);
const element = id => nodes.get('assets-' + id);
function receive(payload) {
  return new Promise(resolve => {
    const accepted = receiver({ type: 'ec-assets-browser-event', payload: { id: commandId, ...payload } }, { id: 'extension', tab: { id: 9 }, frameId: 0 }, resolve);
    assert.equal(accepted, true);
  });
}
(async () => {
  await new Promise(setImmediate);
  assert.equal(element('collect').disabled, false);
  const bytes = new Uint8Array([1, 2, 3]);
  await element('import').events.change({ target: { files: [{ name: 'logo.png', size: 3, arrayBuffer: async () => bytes.buffer }] } });
  assert.equal(element('zip').disabled, false); assert.equal(element('previews').children.length, 1);
  element('none').events.click(); assert.equal(element('zip').disabled, true);
  element('all').events.click(); assert.equal(element('zip').disabled, false);
  await element('zip').events.click();
  assert.equal(downloads[0].download, 'EC-FIX-IT-assets.zip');
  const exported = new Uint8Array(await urls.get(downloads[0].href).arrayBuffer()); context.exported = exported;
  const entries = await vm.runInContext('readAssetExport("assets.zip", exported)', context);
  assert.equal(entries[0].name, 'assets/logo.png');
  await element('collect').events.click(); assert.equal(element('collect').disabled, true);
  await receive({ kind: 'start', name: 'video.mp4', size: 3 });
  await receive({ kind: 'chunk', offset: 0, data: Buffer.from(bytes).toString('base64') });
  await receive({ kind: 'end' });
  assert.equal(element('previews').children.length, 2); assert(element('count').textContent.startsWith('2 of 2'));
  await receive({ kind: 'start', name: 'interrupted.png', size: 3 });
  assert.equal(element('import').disabled, true);
  await element('stop').events.click(); assert.equal(element('import').disabled, false, 'stop unlocks interrupted transfer');
  element('clear').events.click(); assert.equal(element('zip').disabled, true);
  console.log('Passed Assets panel: browser detection, local import, previews, selection, asset-folder ZIP, native capture reassembly and stop recovery.');
})().catch(error => { console.error(error); process.exitCode = 1; });
