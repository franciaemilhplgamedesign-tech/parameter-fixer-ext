(() => {
  const element = id => document.getElementById('assets-' + id);
  const state = { nodes: [], files: [], tabId: null, frameId: null, request: null, timer: null, receiving: null, busy: false };
  function status(text) { element('status').textContent = text; }
  function controls() {
    element('read').disabled = state.busy || !element('figma').value;
    element('detect').disabled = state.busy;
    element('prepare').disabled = state.busy || !element('list').querySelector('input:checked');
    element('zip').disabled = state.busy || !state.files.length;
    for (const input of document.querySelectorAll('#assets-options input,#assets-options select,#assets-list input,#assets-figma,#assets-all,#assets-none')) input.disabled = state.busy;
  }
  function clearFiles() {
    state.files.forEach(file => URL.revokeObjectURL(file.url)); state.files = []; state.receiving = null;
    element('previews').replaceChildren(); controls();
  }
  function finish(error) {
    clearTimeout(state.timer); state.request = null; state.busy = false; state.receiving = null;
    if (error) { clearFiles(); status(error); }
    controls();
  }
  function heartbeat() {
    clearTimeout(state.timer);
    state.timer = setTimeout(() => finish('Figma did not respond. Keep the companion plugin and Assets (BETA) open, then read the selection again.'), 180000);
  }
  async function detect() {
    clearFiles(); state.nodes = []; element('list').replaceChildren();
    const tabs = await chrome.tabs.query({ url: ['https://www.figma.com/*', 'https://figma.com/*'] });
    const selected = element('figma').value;
    element('figma').replaceChildren();
    for (const tab of tabs.filter(tab => /\/(design|file|proto)\//.test(tab.url || ''))) {
      const option = document.createElement('option'); option.value = tab.id; option.textContent = tab.title || tab.url; element('figma').append(option);
    }
    if ([...element('figma').options].some(option => option.value === selected)) element('figma').value = selected;
    status(element('figma').options.length ? 'Figma found. Run the companion plugin in that browser file, select layers, then read the selection.' : 'Open a Figma design file in this browser. The desktop app cannot connect to this extension.');
    controls();
  }
  async function connect() {
    const tabId = Number(element('figma').value);
    if (!tabId) throw new Error('Open a Figma design file first.');
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['figma-assets-bridge.js'] });
    const frames = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => Boolean(globalThis.__ecFigmaAssetsBridge?.ready) });
    const ready = frames.find(frame => frame.result);
    if (!ready) throw new Error('Run the EC-FIX-IT Assets companion plugin in this browser Figma file. Download the plugin and follow its README for one-time setup.');
    state.tabId = tabId; state.frameId = ready.frameId;
  }
  async function command(command, options = {}) {
    if (state.busy) return;
    clearFiles(); state.busy = true; controls(); status(command === 'selection' ? 'Reading Figma selection…' : 'Preparing actual export previews…');
    try {
      await connect();
      state.request = crypto.randomUUID(); heartbeat();
      const response = await chrome.tabs.sendMessage(state.tabId, { type: 'ec-assets-command', id: state.request, command, options }, { frameId: state.frameId });
      if (!response?.ok) throw new Error(response?.error || 'Could not connect to the Figma companion plugin.');
    } catch (error) { finish(error.message); }
  }
  function renderNodes() {
    element('list').replaceChildren();
    for (const node of state.nodes) {
      const label = document.createElement('label'); label.className = 'assets-node';
      const input = document.createElement('input'); input.type = 'checkbox'; input.value = node.id;
      input.checked = element('mode').value === 'whole' ? node.root : node.leaf;
      const text = document.createElement('span');
      text.textContent = node.name + ' · ' + node.type + (node.hidden ? ' · hidden' : '') + (node.animated ? ' · animated, full frame' : '');
      label.style.paddingInlineStart = Math.min(node.depth, 5) * 8 + 'px'; label.append(input, text); element('list').append(label);
    }
    controls();
  }
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message?.type !== 'ec-assets-event' || sender.id !== chrome.runtime.id || sender.tab?.id !== state.tabId || sender.frameId !== state.frameId || message.payload?.id !== state.request) return;
    const data = message.payload;
    try {
      heartbeat();
      if (data.kind === 'selection') {
        state.nodes = data.nodes; renderNodes(); finish();
        status(state.nodes.length ? `${state.nodes.length} layers available in ${data.file}. Choose assets and prepare previews.` : 'Nothing selected. Select frames or layers in Figma, then read the selection again.');
      } else if (data.kind === 'progress') status(data.text);
      else if (data.kind === 'file-start') {
        if (state.receiving || !['image/png', 'video/mp4'].includes(data.mime) || !Number.isSafeInteger(data.size) || data.size < 1 || data.size > 512 * 1024 * 1024 || state.files.reduce((sum, file) => sum + file.bytes.length, 0) + data.size > 1024 * 1024 * 1024) throw new Error('Export exceeds the beta limit (512 MB per asset, 1 GB per batch) or has an unsupported format.');
        state.receiving = { name: String(data.name), mime: data.mime, bytes: new Uint8Array(data.size), offset: 0 };
      } else if (data.kind === 'file-chunk') {
        const file = state.receiving;
        if (!file || data.offset !== file.offset || typeof data.data !== 'string' || data.data.length > 262144) throw new Error('Export chunk is out of order. Prepare again.');
        const binary = atob(data.data);
        if (file.offset + binary.length > file.bytes.length) throw new Error('Invalid export length.');
        for (let i = 0; i < binary.length; i++) file.bytes[file.offset++] = binary.charCodeAt(i);
      } else if (data.kind === 'file-end') {
        const file = state.receiving;
        if (!file || file.offset !== file.bytes.length) throw new Error('Incomplete export. Prepare again.');
        file.url = URL.createObjectURL(new Blob([file.bytes], { type: file.mime })); state.files.push(file); state.receiving = null;
        const figure = document.createElement('figure'), media = document.createElement(file.mime === 'video/mp4' ? 'video' : 'img'), caption = document.createElement('figcaption');
        media.src = file.url; if (file.mime === 'video/mp4') media.controls = true; else media.alt = file.name;
        caption.textContent = file.name + ' · ' + (file.bytes.length / 1048576).toFixed(2) + ' MB'; figure.append(media, caption); element('previews').append(figure);
      } else if (data.kind === 'done') {
        if (state.receiving) throw new Error('Incomplete export. Prepare again.');
        finish(); status(`${state.files.length} export(s) ready. Check the previews, then download the ZIP.`);
      } else if (data.kind === 'error') throw new Error(data.text);
      else throw new Error('Unrecognized export message. Update the companion plugin.');
      respond({ ok: true });
    } catch (error) { respond({ error: error.message }); finish(error.message); }
  });
  function download(blob, name) {
    const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function action(callback) { return () => Promise.resolve().then(callback).catch(error => status(error.message)); }
  element('detect').addEventListener('click', action(detect));
  element('read').addEventListener('click', () => command('selection'));
  element('prepare').addEventListener('click', () => command('export', { ids: [...element('list').querySelectorAll('input:checked')].map(input => input.value), mode: element('mode').value, animation: element('animation').value, hidden: element('hidden').checked, scale: Number(element('scale').value) }));
  element('zip').addEventListener('click', action(() => download(makeZip(figmaAssetZipEntries(state.files)), 'EC-FIX-IT-assets.zip')));
  element('plugin').addEventListener('click', action(async () => {
    const entries = await Promise.all(['manifest.json', 'code.js', 'ui.html', 'README.md'].map(async name => {
      const response = await fetch(chrome.runtime.getURL('figma-assets-plugin/' + name)); if (!response.ok) throw new Error('Companion plugin file missing: ' + name);
      return { name: 'EC-FIX-IT-Assets-plugin/' + name, text: await response.text() };
    }));
    download(makeZip(entries), 'EC-FIX-IT-Assets-plugin.zip');
  }));
  element('list').addEventListener('change', () => { clearFiles(); controls(); });
  element('options').addEventListener('change', () => { clearFiles(); controls(); });
  element('mode').addEventListener('change', renderNodes);
  element('figma').addEventListener('change', () => { state.nodes = []; element('list').replaceChildren(); clearFiles(); controls(); });
  for (const [id, checked] of [['all', true], ['none', false]]) element(id).addEventListener('click', () => { for (const input of element('list').querySelectorAll('input')) input.checked = checked; clearFiles(); controls(); });
  window.addEventListener('pagehide', () => { clearTimeout(state.timer); clearFiles(); });
  action(detect)();
})();
