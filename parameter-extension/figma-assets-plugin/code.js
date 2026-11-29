// EC-FIX-IT Assets companion. No network access or account token required.
figma.skipInvisibleInstanceChildren = false;
figma.showUI(__html__, { width: 360, height: 290 });
let busy = false;
let accepted;
const animatedImages = new Map();
function children(node) { return 'children' in node ? Array.from(node.children) : []; }
async function inspectImages(node) {
  if (Array.isArray(node.fills)) for (const fill of node.fills) {
    if (fill.type !== 'IMAGE' || !fill.imageHash || animatedImages.has(fill.imageHash)) continue;
    const image = figma.getImageByHash(fill.imageHash);
    if (!image) continue;
    const bytes = await image.getBytesAsync();
    animatedImages.set(fill.imageHash, bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70);
  }
  for (const child of children(node)) await inspectImages(child);
}
function animated(node) {
  return Boolean(node.animations?.length || node.animationStyles?.length ||
    (Array.isArray(node.fills) && node.fills.some(fill => fill.type === 'VIDEO' || animatedImages.get(fill.imageHash))) || children(node).some(animated));
}
function frameFor(node) {
  let current = node;
  while (current.parent && current.parent.type !== 'PAGE') current = current.parent;
  return current.type === 'FRAME' ? current : null;
}
function collect() {
  const result = [], seen = new Set();
  function visit(node, depth, hidden) {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    const invisible = hidden || node.visible === false;
    if ('exportAsync' in node) result.push({ id: node.id, name: node.name, type: node.type,
      depth, hidden: invisible, animated: animated(node), root: depth === 0,
      leaf: !children(node).length, frame: frameFor(node)?.name || '' });
    children(node).forEach(child => visit(child, depth + 1, invisible));
  }
  figma.currentPage.selection.forEach(node => visit(node, 0, false));
  return result;
}
function reveal(node) {
  if ('visible' in node) node.visible = true;
  children(node).forEach(reveal);
}
function prune(nodes) {
  const ids = new Set(nodes.map(node => node.id));
  return nodes.filter(node => { let p = node.parent; while (p) { if (ids.has(p.id)) return false; p = p.parent; } return true; });
}
async function sendFile(id, name, bytes, mime) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { accepted = null; reject(new Error('Extension did not receive the export. Keep Assets (BETA) open.')); }, 120000);
    accepted = { id, finish(error) { clearTimeout(timer); accepted = null; error ? reject(new Error(error)) : resolve(); } };
    figma.ui.postMessage({ kind: 'file', id, name, bytes, mime });
  });
}
async function exportNodes(message) {
  const options = message.options || {}, available = new Set(collect().map(node => node.id));
  const nodes = [];
  for (const id of options.ids || []) {
    if (!available.has(id)) throw new Error('Selection changed. Read the selection again.');
    const node = await figma.getNodeByIdAsync(id);
    if (node && 'exportAsync' in node) nodes.push(node);
  }
  if (!nodes.length) throw new Error('Select at least one asset.');
  const jobs = [], frames = new Set(), ordinary = [];
  for (const node of options.mode === 'whole' ? prune(nodes) : nodes) {
    // An animated descendant always exports its complete top-level frame.
    const top = frameFor(node);
    if (animated(node)) {
      if (!top) throw new Error('Animated assets must be inside a top-level Figma frame.');
      if (!frames.has(top.id)) { frames.add(top.id); jobs.push({ nodes: [top], name: top.name, video: options.animation === 'animated' }); }
    } else ordinary.push(node);
  }
  if (options.mode === 'whole' && ordinary.length) jobs.push({ nodes: ordinary, name: 'selection', video: false });
  else ordinary.forEach(node => jobs.push({ nodes: [node], name: node.name, video: false }));
  for (let index = 0; index < jobs.length; index++) {
    const job = jobs[index];
    let temporary;
    try {
      figma.ui.postMessage({ kind: 'progress', id: message.id, text: `Exporting ${index + 1} of ${jobs.length}: ${job.name}` });
      if (job.nodes.length === 1) {
        temporary = job.nodes[0].clone();
        figma.currentPage.appendChild(temporary);
        temporary.visible = true;
      } else {
        temporary = figma.createFrame();
        temporary.name = 'EC-FIX-IT temporary export'; temporary.fills = []; temporary.clipsContent = false;
        const bounds = job.nodes.map(node => node.absoluteBoundingBox || { x: node.absoluteTransform[0][2], y: node.absoluteTransform[1][2], width: node.width, height: node.height });
        const x = Math.min(...bounds.map(b => b.x)), y = Math.min(...bounds.map(b => b.y));
        temporary.resize(Math.max(1, ...bounds.map(b => b.x + b.width - x)), Math.max(1, ...bounds.map(b => b.y + b.height - y)));
        job.nodes.forEach(node => {
          const clone = node.clone(), transform = node.absoluteTransform.map(row => [...row]);
          temporary.appendChild(clone); transform[0][2] -= x; transform[1][2] -= y;
          clone.relativeTransform = transform; clone.visible = true;
        });
      }
      if (options.hidden) reveal(temporary);
      const bytes = await temporary.exportAsync(job.video ? { format: 'MP4', fps: 30, quality: 'HIGH' } : { format: 'PNG', constraint: { type: 'SCALE', value: options.scale === 2 ? 2 : 1 } });
      await sendFile(message.id, job.name, bytes, job.video ? 'video/mp4' : 'image/png');
    } finally { if (temporary && !temporary.removed) temporary.remove(); }
  }
}
figma.ui.onmessage = async message => {
  if (message.kind === 'file-accepted') { if (accepted?.id === message.id) accepted.finish(message.error); return; }
  if (message.kind !== 'command') return;
  if (busy) { figma.ui.postMessage({ kind: 'error', id: message.id, text: 'Another export is running. Wait for it to finish.' }); return; }
  busy = true;
  try {
    const roots = new Map();
    figma.currentPage.selection.forEach(node => { const root = frameFor(node) || node; roots.set(root.id, root); });
    for (const root of roots.values()) await inspectImages(root);
    if (message.command === 'selection') figma.ui.postMessage({ kind: 'selection', id: message.id, nodes: collect(), file: figma.root.name });
    else if (message.command === 'export') { await exportNodes(message); figma.ui.postMessage({ kind: 'done', id: message.id }); }
  } catch (error) { figma.ui.postMessage({ kind: 'error', id: message.id, text: String(error.message || error) }); }
  finally { busy = false; }
};
