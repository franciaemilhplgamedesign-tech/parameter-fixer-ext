// MAIN world: capture only explicitly armed native Figma blob downloads.
(() => {
  if (globalThis.__ecFigmaBrowserCapture) return;
  globalThis.__ecFigmaBrowserCapture = true;
  const channel = 'EC_FIX_IT_FIGMA_BROWSER_V1', blobs = new Map(), acknowledgements = new Map();
  const originalClick = HTMLAnchorElement.prototype.click, originalCreate = URL.createObjectURL, originalRevoke = URL.revokeObjectURL;
  let session = null, serial = 0, queue = Promise.resolve();
  URL.createObjectURL = function (blob) { const url = originalCreate.call(this, blob); blobs.set(url, blob); return url; };
  URL.revokeObjectURL = function (url) { blobs.delete(url); return originalRevoke.call(this, url); };
  function emit(message) { window.postMessage({ channel, from: 'page', ...message }, location.origin); }
  function send(message) {
    return new Promise((resolve, reject) => {
      const sequence = ++serial;
      const timer = setTimeout(() => { acknowledgements.delete(sequence); reject(new Error('Assets panel closed.')); }, 20000);
      acknowledgements.set(sequence, error => { clearTimeout(timer); error ? reject(new Error(error)) : resolve(); });
      emit({ ...message, sequence });
    });
  }
  async function transfer(blobPromise, name, id, href) {
    let blob;
    try {
      blob = await blobPromise;
      if (!blob.size || blob.size > 512 * 1024 * 1024) throw new Error('Export too large to collect.');
      await send({ id, kind: 'start', name, size: blob.size });
      for (let offset = 0; offset < blob.size; offset += 196608) {
        const bytes = new Uint8Array(await blob.slice(offset, offset + 196608).arrayBuffer());
        let text = ''; for (let start = 0; start < bytes.length; start += 8192) text += String.fromCharCode.apply(null, bytes.subarray(start, start + 8192));
        await send({ id, kind: 'chunk', offset, data: btoa(text) });
      }
      await send({ id, kind: 'end' });
    } catch (_) {
      // Keep the original export usable if the panel closed or capture failed.
      const link = document.createElement('a'), url = blob ? originalCreate.call(URL, blob) : href;
      link.href = url; link.download = name; originalClick.call(link);
      if (blob) setTimeout(() => originalRevoke.call(URL, url), 60000);
      emit({ id, kind: 'fallback' });
    }
  }
  function capture(anchor) {
    if (!session || session.until < Date.now() || !anchor.download || !anchor.href.startsWith('blob:') || !/\.(zip|png|jpe?g|webp|gif|svg|avif|mp4|webm|pdf)$/i.test(anchor.download)) return false;
    const id = session.id, name = anchor.download;
    const blobPromise = blobs.has(anchor.href) ? Promise.resolve(blobs.get(anchor.href)) : fetch(anchor.href).then(response => { if (!response.ok) throw new Error('Export unavailable.'); return response.blob(); });
    // Queue native multi-file downloads in their original order.
    blobPromise.catch(() => {});
    queue = queue.then(() => transfer(blobPromise, name, id, anchor.href)); return true;
  }
  HTMLAnchorElement.prototype.click = function () { if (!capture(this)) return originalClick.call(this); };
  window.addEventListener('click', event => {
    const anchor = event.target?.closest?.('a[download]');
    if (anchor && capture(anchor)) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== window || data?.channel !== channel || data.from !== 'extension') return;
    if (data.kind === 'arm') { session = { id: data.id, until: Date.now() + 15 * 60000 }; emit({ id: data.id, kind: 'armed' }); }
    if (data.kind === 'stop') session = null;
    if (data.kind === 'ack') { const callback = acknowledgements.get(data.sequence); acknowledgements.delete(data.sequence); callback?.(data.error); }
  });
})();
