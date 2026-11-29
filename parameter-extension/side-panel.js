// A global panel survives clicks on the preview. Rebind when its browser tab changes.
(function(){
 if(!new URLSearchParams(window.location.search).has('panel'))return;
 let panelWindowId=null;
 const assetsActive=()=>document.getElementById('tab-assets')?.getAttribute('aria-selected')==='true';
 chrome.windows.getCurrent().then(win=>{panelWindowId=win.id;}).catch(()=>{});
 chrome.tabs.onActivated.addListener(info=>{
  if(assetsActive())return;
  if(info.windowId===panelWindowId&&info.tabId!==currentTab?.id)window.location.reload();
 });
 chrome.tabs.onUpdated.addListener((tabId,change)=>{
  if(assetsActive())return;
  if(tabId!==currentTab?.id||!change.url)return;
  try{
   const before=new URL(currentTab.url),after=new URL(change.url);
   if(before.origin!==after.origin||before.pathname!==after.pathname)window.location.reload();
  }catch(_){}
 });
 // Keep collection alive while switching to Figma; rebind other tools on exit.
 document.addEventListener('click',event=>{
  const tab=event.target.closest?.('[data-suite-tab]');
  if(!tab||tab.dataset.suiteTab==='assets')return;
  chrome.tabs.query({active:true,currentWindow:true}).then(tabs=>{
   if(tabs[0]?.id===currentTab?.id)return;
   const url=new URL(window.location.href);url.searchParams.set('tool',tab.dataset.suiteTab);window.location.replace(url.href);
  }).catch(()=>{});
 });
})();
