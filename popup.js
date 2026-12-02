const status = document.querySelector('#status');
const site = document.querySelector('#site');
const [enable, restore, clear, disable] = ['enable','restore','clear','disable'].map(id => document.getElementById(id));
let tab, url, pattern, scriptId;
const error = cause => { status.textContent = cause.message || 'Draft recovery could not be enabled.'; };
async function inject() {
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:['capture.js']});
}
async function refresh(message) {
  const {enabled = {}} = await chrome.storage.session.get('enabled');
  const active = enabled[url.origin] && await chrome.permissions.contains({origins:[pattern]});
  enable.hidden = Boolean(active);
  disable.hidden = !active;
  restore.hidden = clear.hidden = true;
  if (!active) { status.textContent = message || 'Enable before filling the form. Drafts stay in this browser session.'; return; }
  await inject();
  const current = await chrome.tabs.sendMessage(tab.id,{type:'status'});
  if (current.error) throw new Error(current.error);
  restore.hidden = clear.hidden = !current.count;
  restore.disabled = !current.available;
  status.textContent = message || (current.count
    ? current.count + ' saved field(s). ' + current.available + ' empty field(s) ready to restore.'
    : 'Saving supported fields as you type in this tab.');
}
enable.addEventListener('click', async () => {
  try {
    if (!await chrome.permissions.request({origins:[pattern]})) return;
    const scripts = await chrome.scripting.getRegisteredContentScripts({ids:[scriptId]});
    if (!scripts.length) await chrome.scripting.registerContentScripts([{
      id:scriptId,matches:[pattern],js:['capture.js'],runAt:'document_start',persistAcrossSessions:false
    }]);
    const {enabled = {}} = await chrome.storage.session.get('enabled');
    await chrome.storage.session.set({enabled:{...enabled,[url.origin]:pattern}});
    await refresh();
  } catch (cause) { error(cause); }
});
restore.addEventListener('click', async () => {
  try {
    const result = await chrome.tabs.sendMessage(tab.id,{type:'restore'});
    if (result.error) throw new Error(result.error);
    await refresh('Restored ' + result.restored + ' field(s). Review the form before submitting.');
  } catch (cause) { error(cause); }
});
clear.addEventListener('click', async () => {
  try {
    const result = await chrome.tabs.sendMessage(tab.id,{type:'clear'});
    if (result.error) throw new Error(result.error);
    await refresh('Draft cleared.');
  } catch (cause) { error(cause); }
});
disable.addEventListener('click', async () => {
  try {
    const {enabled = {}} = await chrome.storage.session.get('enabled');
    delete enabled[url.origin];
    await chrome.storage.session.set({enabled});
    const keys = (await chrome.storage.session.getKeys()).filter(key => key.startsWith('draft:') &&
      key.replace(/^draft:\d+:/,'').startsWith(url.origin + '/'));
    await chrome.storage.session.remove(keys);
    if (!Object.values(enabled).includes(pattern)) {
      await chrome.scripting.unregisterContentScripts({ids:[scriptId]});
      try {
        await chrome.permissions.remove({origins:[pattern]});
      } catch {
        await refresh('Drafts cleared and capture stopped. Review site access in Edge Extensions.');
        return;
      }
    }
    await refresh('Disabled and cleared drafts for this site.');
  } catch (cause) { error(cause); }
});
(async () => {
  [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  url = new URL(tab.url);
  if (!['http:','https:'].includes(url.protocol)) {
    status.textContent = 'Open a website with a form first.';
    return;
  }
  pattern = url.protocol + '//' + url.hostname + '/*';
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pattern));
  scriptId = 'draft-' + Array.from(new Uint8Array(hash),b => b.toString(16).padStart(2,'0')).join('');
  site.textContent = url.hostname;
  await refresh();
})().catch(error);
