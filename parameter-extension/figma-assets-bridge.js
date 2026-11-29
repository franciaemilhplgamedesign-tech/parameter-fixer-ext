// Runs in matching Figma frames, including the companion plugin's sandbox UI.
(function () {
  if (globalThis.__ecFigmaAssetsBridge) return;
  globalThis.__ecFigmaAssetsBridge = { ready: false };
  const channel = 'EC_FIX_IT_FIGMA_ASSETS_V1';
  const pending = new Set();

  window.addEventListener('message', event => {
    const message = event.data;
    if (event.source !== window || message?.channel !== channel || message.from !== 'plugin') return;
    if (message.kind === 'ready') {
      globalThis.__ecFigmaAssetsBridge.ready = true;
      return;
    }
    if (!pending.has(message.id)) return;
    chrome.runtime.sendMessage({ type: 'ec-assets-event', payload: message }).then(response => {
      window.postMessage({ channel, from: 'extension', kind: 'ack', id: message.id,
        sequence: message.sequence, error: response?.error || (!response?.ok ? 'Assets window is closed. Reopen it and prepare again.' : '') }, '*');
    }).catch(error => {
      window.postMessage({ channel, from: 'extension', kind: 'ack', id: message.id,
        sequence: message.sequence, error: error.message }, '*');
    });
    if (['done', 'error', 'selection'].includes(message.kind)) pending.delete(message.id);
  });

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'ec-assets-command') return;
    if (!globalThis.__ecFigmaAssetsBridge.ready) {
      respond({ error: 'Run the EC-FIX-IT Assets companion plugin in this Figma file.' });
      return;
    }
    pending.add(message.id);
    window.postMessage({ channel, from: 'extension', kind: 'command', id: message.id,
      command: message.command, options: message.options || {} }, '*');
    respond({ ok: true });
  });
  window.postMessage({ channel, from: 'extension', kind: 'hello' }, '*');
})();
