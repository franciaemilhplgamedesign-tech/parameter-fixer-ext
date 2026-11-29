(() => {
  const element = id => document.getElementById('assets-' + id);
  const state = { files: [], session: null, tabId: null, receiving: null, busy: false, until: 0 };
  globalThis.ECFigmaAssets = { selectedFiles: () => state.files.filter(file => file.selected).map(file => ({ name: file.name, mime: file.mime, bytes: file.bytes })) };
  function status(text) { element('status').textContent = text; }
  function controls() {
    element('collect').disabled = state.busy || !element('figma').value || !!state.session;
    element('stop').disabled = !state.session;
    element('detect').disabled = state.busy || !!state.session;
    element('figma').disabled = state.busy || !!state.session;
    element('zip').disabled = state.busy || !state.files.some(file => file.selected);
    element('import').disabled = state.busy;
    for (const id of ['all', 'none', 'clear']) element(id).disabled = state.busy || !state.files.length;
    element('count').textContent = state.files.length ? state.files.filter(file => file.selected).length + ' of ' + state.files.length + ' assets selected' : 'No exports collected yet.';
  }
  function render() {
    element('previews').replaceChildren();
    state.files.forEach(file => {
      const figure = document.createElement('figure'), label = document.createElement('label'), input = document.createElement('input'), caption = document.createElement('span');
      input.type = 'checkbox'; input.checked = file.selected; input.disabled = state.busy;
      input.addEventListener('change', () => { file.selected = input.checked; controls(); });
      caption.textContent = file.name + ' · ' + (file.bytes.length / 1048576).toFixed(2) + ' MB'; label.className = 'assets-node'; label.append(input, caption); figure.append(label);
      if (file.mime.startsWith('image/') || file.mime.startsWith('video/')) {
        const media = document.createElement(file.mime.startsWith('video/') ? 'video' : 'img');
        media.src = file.url;
        if (file.mime.startsWith('video/')) { media.controls = true; media.preload = 'metadata'; } else { media.alt = file.name; media.loading = 'lazy'; }
        media.addEventListener('error', () => { caption.textContent = file.name + ' · preview unavailable; original file is preserved'; });
        figure.append(media);
      } else { const note = document.createElement('p'); note.textContent = 'PDF · included in ZIP; preview in your PDF viewer.'; figure.append(note); }
      element('previews').append(figure);
    }); controls();
  }
  async function addExport(name, bytes) {
    const files = await readAssetExport(name, bytes);
    const total = state.files.reduce((sum, file) => sum + file.bytes.length, 0) + files.reduce((sum, file) => sum + file.bytes.length, 0);
    if (total > ASSET_BATCH_LIMIT || state.files.length + files.length > 2000) throw new Error('Collection limit: 1 GB or 2,000 assets. Clear the collection or import a smaller batch.');
    for (const file of files) { file.url = URL.createObjectURL(new Blob([file.bytes], { type: file.mime })); state.files.push(file); }
    render(); status(files.length + ' asset(s) added. Select the files you want, then Download ZIP.');
  }
  async function detect() {
    const tabs = await chrome.tabs.query({ url: ['https://www.figma.com/*', 'https://figma.com/*'] });
    const previous = element('figma').value; element('figma').replaceChildren();
    for (const tab of tabs.filter(tab => /\/(design|file|proto)\//.test(tab.url || ''))) {
      const option = document.createElement('option'); option.value = tab.id; option.textContent = tab.title || tab.url; element('figma').append(option);
    }
    if ([...element('figma').options].some(option => option.value === previous)) element('figma').value = previous;
    status(element('figma').options.length ? 'Figma found. Start collecting, then select layers and click Export in Figma. No desktop app or plugin needed.' : 'Open a Figma file in this browser, or import files you already exported below.'); controls();
  }
  async function stop() {
    const tabId = state.tabId, id = state.session;
    state.session = null;
    if (state.receiving) { state.receiving = null; state.busy = false; }
    if (tabId && id) await chrome.tabs.sendMessage(tabId, { type: 'ec-assets-browser-command', command: 'stop', id }).catch(() => {});
    controls();
  }
  async function collect() {
    state.busy = true; controls();
    try {
      const tabId = Number(element('figma').value);
      await chrome.scripting.executeScript({ target: { tabId }, files: ['figma-browser-bridge.js'] });
      await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', files: ['figma-browser-capture.js'] });
      state.tabId = tabId; state.session = crypto.randomUUID(); state.until = Date.now() + 15 * 60000;
      const response = await chrome.tabs.sendMessage(tabId, { type: 'ec-assets-browser-command', command: 'arm', id: state.session });
      if (!response?.ok) throw new Error('Could not connect to this Figma tab. Reload it and try again.');
      await chrome.tabs.update(tabId, { active: true });
      status('Collecting for up to 15 minutes. Select frames/layers and click Export in Figma. Keep Assets (BETA) open. If a download stays in Downloads, import that file or ZIP below.');
    } catch (error) { await stop(); status(error.message); }
    finally { state.busy = false; controls(); }
  }
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'ec-assets-browser-event' || sender.id !== chrome.runtime.id || sender.tab?.id !== state.tabId || sender.frameId !== 0 || !state.session || message.payload?.id !== state.session) return;
    const data = message.payload;
    (async () => {
      if (data.kind === 'armed') return;
      if (data.kind === 'fallback') { status('The export was left in your browser Downloads. Import that file or ZIP below.'); return; }
      if (data.kind === 'start') {
        if (state.receiving || !Number.isSafeInteger(data.size) || data.size < 1 || data.size > 512 * 1024 * 1024) throw new Error('Invalid or oversized export. Import a smaller file below.');
        state.receiving = { name: String(data.name), bytes: new Uint8Array(data.size), offset: 0 };
        state.busy = true; controls(); status('Collecting ' + data.name + '…');
      } else if (data.kind === 'chunk') {
        const file = state.receiving;
        if (!file || data.offset !== file.offset || typeof data.data !== 'string' || data.data.length > 262144) throw new Error('Export transfer interrupted. Import the browser download below.');
        const binary = atob(data.data);
        if (file.offset + binary.length > file.bytes.length) throw new Error('Export size mismatch.');
        for (let i = 0; i < binary.length; i++) file.bytes[file.offset++] = binary.charCodeAt(i);
      } else if (data.kind === 'end') {
        const file = state.receiving;
        if (!file || file.offset !== file.bytes.length) throw new Error('Export incomplete.');
        await addExport(file.name, file.bytes); state.receiving = null; state.busy = false; controls();
      } else throw new Error('Unknown export message.');
    })().then(() => respond({ ok: true })).catch(error => {
      state.receiving = null; state.busy = false; controls(); status(error.message); respond({ error: error.message });
    }); return true;
  });
  async function importFiles(files) {
    if (state.busy) return;
    await stop(); state.busy = true; controls();
    let imported = 0;
    try {
      for (const file of files) { status('Reading ' + file.name + '…'); if (file.size > 512 * 1024 * 1024) throw new Error('Choose files smaller than 512 MB.'); await addExport(file.name, new Uint8Array(await file.arrayBuffer())); imported++; }
      status(imported + ' export(s) imported. Choose assets and download the ZIP.');
    } catch (error) { status(error.message + (imported ? ' Earlier imports are still available.' : '')); }
    finally { state.busy = false; element('import').value = ''; render(); }
  }
  function download() {
    const zip = makeZip(figmaAssetZipEntries(state.files.filter(file => file.selected)));
    const url = URL.createObjectURL(zip), anchor = document.createElement('a'); anchor.href = url; anchor.download = 'EC-FIX-IT-assets.zip'; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function action(callback) { return () => Promise.resolve().then(callback).catch(error => status(error.message)); }
  element('detect').addEventListener('click', action(detect)); element('collect').addEventListener('click', action(collect));
  element('stop').addEventListener('click', action(async () => { await stop(); status('Collection stopped. Your collected assets remain available.'); }));
  element('import').addEventListener('change', event => importFiles(Array.from(event.target.files)));
  element('zip').addEventListener('click', action(download));
  for (const [id, selected] of [['all', true], ['none', false]]) element(id).addEventListener('click', () => { state.files.forEach(file => file.selected = selected); render(); });
  element('clear').addEventListener('click', () => { state.files.forEach(file => URL.revokeObjectURL(file.url)); state.files = []; render(); status('Collection cleared.'); });
  element('drop').addEventListener('dragover', event => event.preventDefault());
  element('drop').addEventListener('drop', event => { event.preventDefault(); importFiles(Array.from(event.dataTransfer.files)); });
  window.addEventListener('pagehide', () => { stop(); state.files.forEach(file => URL.revokeObjectURL(file.url)); });
  setInterval(() => {
    if (state.session && !state.busy) {
      if (Date.now() > state.until) { stop(); status('Collection timed out after 15 minutes. Your assets remain available. Start collecting again if needed.'); }
      else chrome.tabs.get(state.tabId).catch(async () => { await stop(); status('Figma tab closed. Collected assets are still available.'); });
    }
  }, 10000);
  action(detect)();
})();
