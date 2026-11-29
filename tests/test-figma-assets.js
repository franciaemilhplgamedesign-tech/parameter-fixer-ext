const fs = require('fs'), vm = require('vm'), assert = require('assert');
const root = __dirname + '/../parameter-extension/';
const { figmaAssetZipEntries } = require(root + 'figma-assets-model.js');
const entries = figmaAssetZipEntries([
  { name: '../hero', mime: 'image/png', bytes: new Uint8Array([1]) },
  { name: '../HERO', mime: 'image/png', bytes: new Uint8Array([2]) },
  { name: 'CON', mime: 'video/mp4', bytes: new Uint8Array([3]) }
]);
assert.deepEqual(entries.map(e => e.name), ['assets/.._hero.png', 'assets/.._HERO-2.png', 'assets/_CON.mp4']);
assert.throws(() => figmaAssetZipEntries([]), /Prepare/);
const exportsMade = [], removed = [], posted = [];
let fail = false, sequence = 0;
const page = { type: 'PAGE', selection: [], appendChild(node) { node.parent = this; } };
function node(id, type = 'RECTANGLE', options = {}) {
  const result = { id, type, name: id, visible: true, width: 20, height: 10,
    absoluteTransform: [[1, 0, 10], [0, 1, 20]], parent: page, ...options };
  if (result.children) result.children.forEach(child => child.parent = result); else delete result.children;
  result.clone = () => {
    const clone = node(id + '-copy', type, { ...result, id: id + '-copy', children: result.children?.map(child => child.clone()) });
    clone.clone = result.clone; return clone;
  };
  result.remove = () => { result.removed = true; removed.push(result); };
  result.exportAsync = async settings => {
    exportsMade.push({ node: result, settings }); if (fail) throw new Error('encoder failed'); return new Uint8Array([1, 2, 3]);
  };
  return result;
}
const hidden = node('hidden', 'RECTANGLE', { visible: false });
const leaf = node('picture');
const frame = node('frame', 'FRAME', { children: [hidden, leaf] });
const gif = node('gif', 'RECTANGLE', { fills: [{ type: 'IMAGE', imageHash: 'gif' }] });
const video = node('video', 'RECTANGLE', { fills: [{ type: 'VIDEO' }] });
const motion = node('motion', 'FRAME', { children: [video, gif] });
const all = [frame, hidden, leaf, motion, video, gif];
const figma = { currentPage: page, root: { name: 'Test file' }, showUI() {},
  getNodeByIdAsync: async id => all.find(n => n.id === id),
  getImageByHash: () => ({ getBytesAsync: async () => new Uint8Array([71, 73, 70, 56, 57, 97]) }),
  createFrame() { const n = node('temporary-' + (++sequence), 'FRAME', { children: [] }); n.resize = () => {}; n.appendChild = child => { child.parent = n; n.children.push(child); }; return n; },
  ui: { postMessage(message) { posted.push(message); if (message.kind === 'file') queueMicrotask(() => figma.ui.onmessage({ kind: 'file-accepted', id: message.id })); } }
};
const context = vm.createContext({ figma, __html__: '', setTimeout, clearTimeout, Uint8Array });
vm.runInContext(fs.readFileSync(root + 'figma-assets-plugin/code.js', 'utf8'), context);
async function command(command, options) {
  const start = posted.length;
  await figma.ui.onmessage({ kind: 'command', id: 'test-' + (++sequence), command, options });
  return posted.slice(start);
}
(async () => {
  page.selection = [frame];
  let messages = await command('selection');
  assert.equal(figma.skipInvisibleInstanceChildren, false);
  assert(messages.find(m => m.kind === 'selection').nodes.find(n => n.id === 'hidden').hidden);
  messages = await command('export', { ids: ['hidden'], mode: 'individual', hidden: true });
  assert.equal(exportsMade.at(-1).node.visible, true);
  assert.equal(exportsMade.at(-1).settings.format, 'PNG');
  assert(exportsMade.at(-1).node.removed);
  page.selection = [motion];
  await command('export', { ids: ['video', 'gif'], mode: 'individual', animation: 'animated' });
  assert.equal(exportsMade.at(-1).node.name, 'motion');
  assert.equal(exportsMade.at(-1).settings.format, 'MP4');
  assert.equal(exportsMade.at(-1).settings.fps, 30);
  assert.equal(posted.filter(m => m.kind === 'file' && m.mime === 'video/mp4').length, 1, 'animated descendants share one complete frame');
  await command('export', { ids: ['video'], mode: 'individual', animation: 'static' });
  assert.equal(exportsMade.at(-1).settings.format, 'PNG');
  assert.equal(exportsMade.at(-1).node.name, 'motion');
  page.selection = [frame];
  await command('export', { ids: ['hidden', 'picture'], mode: 'whole', hidden: true });
  assert.equal(exportsMade.at(-1).node.children.length, 2);
  assert(exportsMade.at(-1).node.children.every(n => n.visible));
  fail = true;
  messages = await command('export', { ids: ['picture'], mode: 'individual' });
  assert(messages.some(m => m.kind === 'error' && /encoder failed/.test(m.text)));
  assert(exportsMade.at(-1).node.removed, 'cleanup after native export failure');
  messages = await command('export', { ids: ['video'], mode: 'individual' });
  assert(messages.some(m => m.kind === 'error' && /Selection changed/.test(m.text)));
  const html = fs.readFileSync(root + 'popup.html', 'utf8');
  assert(html.includes('data-suite-tab="assets">Assets (BETA)</button>'));
  assert(html.indexOf('id="panel-assets"') < html.indexOf('<h2>Updates</h2>'));
  const manifest = JSON.parse(fs.readFileSync(root + 'manifest.json'));
  assert(manifest.host_permissions.includes('https://www.figma.com/*'));
  assert(manifest.content_scripts.find(s => s.js.includes('figma-assets-bridge.js')).match_origin_as_fallback);
  console.log('Passed Assets (BETA): hidden layers, selection validation, whole static export, whole-frame MP4/static, deduplication, cleanup, safe ZIP paths and integration.');
})().catch(error => { console.error(error); process.exitCode = 1; });


