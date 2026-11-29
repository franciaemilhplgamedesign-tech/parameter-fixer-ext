// Keep export collection in place while viewing the upcoming SIP builder.
(() => {
  const tabs = [...document.querySelectorAll('[data-assets-tab]')];
  function select(name) {
    for (const tab of tabs) {
      const active = tab.dataset.assetsTab === name;
      tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
    }
    for (const panel of document.querySelectorAll('[data-assets-panel]')) panel.hidden = panel.dataset.assetsPanel !== name;
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => select(tab.dataset.assetsTab));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 :
        (tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      select(tabs[index].dataset.assetsTab); tabs[index].focus();
    });
  }
  select('export');
})();
