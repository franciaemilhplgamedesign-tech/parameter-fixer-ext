(() => {
  if (globalThis.__ecFigmaBrowserBridge) return;
  globalThis.__ecFigmaBrowserBridge = true;
  const channel = 'EC_FIX_IT_FIGMA_BROWSER_V1';
  let session = null;
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'ec-assets-browser-command') return;
    session = message.command === 'arm' ? message.id : null;
    window.postMessage({ channel, from: 'extension', kind: message.command, id: message.id }, location.origin);
    respond({ ok: true });
  });
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== window || data?.channel !== channel || data.from !== 'page' || data.id !== session) return;
    chrome.runtime.sendMessage({ type: 'ec-assets-browser-event', payload: data }).then(response => {
      window.postMessage({ channel, from: 'extension', kind: 'ack', sequence: data.sequence, error: response?.ok ? '' : response?.error || 'Assets panel closed.' }, location.origin);
    }).catch(() => window.postMessage({ channel, from: 'extension', kind: 'ack', sequence: data.sequence, error: 'Assets panel closed.' }, location.origin));
  });
})();
