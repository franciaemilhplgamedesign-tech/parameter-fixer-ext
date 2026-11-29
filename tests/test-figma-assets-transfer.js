const fs = require('fs'), vm = require('vm'), assert = require('assert');
const root = __dirname + '/../parameter-extension/';
const events = [], native = [], listeners = {}, blobs = new Map();
let urlSerial = 0, reject = false, pending = 0;
class Anchor { constructor() { this.href = ''; this.download = ''; } click() { native.push({ href: this.href, download: this.download }); } }
const URL = { createObjectURL(blob) { const url = 'blob:figma/' + (++urlSerial); blobs.set(url, blob); return url; }, revokeObjectURL(url) { blobs.delete(url); } };
const window = { addEventListener(type, callback) { listeners[type] = callback; }, postMessage(data) {
  events.push(data);
  if (!data.sequence) return;
  assert.equal(pending, 0, 'each chunk waits for acknowledgement'); pending++;
  queueMicrotask(() => { pending--; listeners.message({ source: window, data: { channel: data.channel, from: 'extension', kind: 'ack', sequence: data.sequence, error: reject ? 'closed' : '' } }); });
} };
const context = vm.createContext({ window, location: { origin: 'https://www.figma.com' }, HTMLAnchorElement: Anchor, URL,
  document: { createElement: () => new Anchor() }, Uint8Array, Blob, btoa, Date,
  fetch: async url => ({ ok: blobs.has(url), blob: async () => blobs.get(url) }),
  setTimeout: (fn, ms) => { const timer = setTimeout(fn, ms); timer.unref(); return timer; }, clearTimeout });
vm.runInContext(fs.readFileSync(root + 'figma-browser-capture.js', 'utf8'), context);
function arm(command = 'arm') { listeners.message({ source: window, data: { channel: 'EC_FIX_IT_FIGMA_BROWSER_V1', from: 'extension', kind: command, id: 'test' } }); }
async function settle(predicate) { for (let i = 0; i < 100; i++) { if (predicate()) return; await new Promise(resolve => setImmediate(resolve)); } throw new Error('Transfer did not complete'); }
(async () => {
  const bytes = Uint8Array.from({ length: 500000 }, (_, i) => i % 256), blob = new Blob([bytes]);
  let anchor = new Anchor(); anchor.href = URL.createObjectURL(blob); anchor.download = 'whole-frame.mp4';
  anchor.click(); assert.equal(native.length, 1, 'unarmed exports unchanged');
  arm(); anchor.click();
  await settle(() => events.some(e => e.kind === 'end'));
  const chunks = events.filter(e => e.kind === 'chunk');
  assert.deepEqual(chunks.map(e => e.offset), [0, 196608, 393216]);
  assert.deepEqual(Buffer.concat(chunks.map(e => Buffer.from(e.data, 'base64'))), Buffer.from(bytes));
  assert.equal(native.length, 1, 'collected exports do not duplicate original download');
  reject = true; anchor.click(); await settle(() => native.length === 2);
  assert.equal(native[1].download, 'whole-frame.mp4', 'failed collection preserves browser download');
  arm('stop'); anchor.click(); assert.equal(native.length, 3);
  const external = new Anchor(); external.href = 'https://example.org/image.png'; external.download = 'image.png'; arm(); external.click(); assert.equal(native.length, 4, 'nonblob downloads unchanged');
  console.log('Passed native capture: explicit arming, ordered chunks, video byte integrity, failed-transfer download fallback, stop and unrelated download isolation.');
})().catch(error => { console.error(error); process.exitCode = 1; });
