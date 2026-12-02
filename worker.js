const prefix = 'draft:';
const pending = new Map();
function serialize(key, job) {
  const previous = pending.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(job);
  pending.set(key, next);
  return next.finally(() => { if (pending.get(key) === next) pending.delete(key); });
}
function tabPrefix(id) { return prefix + id + ':'; }

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.tab?.id == null || sender.frameId !== 0 || !sender.url) return false;
  const url = new URL(sender.url);
  if (!['https:', 'http:'].includes(url.protocol)) return false;
  const key = tabPrefix(sender.tab.id) + url.origin + message.path;
  if (typeof message.path !== 'string' || !message.path.startsWith('/') || message.path.length > 1500) return false;
  (async () => {
    const { enabled = {} } = await chrome.storage.session.get('enabled');
    if (!enabled[url.origin] || !await chrome.permissions.contains({origins:[enabled[url.origin]]})) return {enabled:false};
    if (message.type === 'check') return {enabled:true};
    return serialize(key, async () => {
      const stored = (await chrome.storage.session.get(key))[key] || {};
      if (message.type === 'read') return {enabled:true, fields:stored};
      if (message.type === 'clear') {
        await chrome.storage.session.remove(key);
        return {enabled:true};
      }
      if (message.type === 'edit' && typeof message.field === 'string' && message.field.length <= 500 &&
          typeof message.value === 'string' && message.value.length <= 20000) {
        if (message.value.trim()) {
          if (Object.keys(stored).length >= 80 && !Object.hasOwn(stored,message.field)) return {enabled:true};
          stored[message.field] = message.value;
        } else delete stored[message.field];
        await chrome.storage.session.set({[key]:stored});
      }
      return {enabled:true};
    });
  })().then(reply, () => reply({error:'Draft storage is unavailable.'}));
  return true;
});

chrome.tabs.onRemoved.addListener(async id => {
  const keys = (await chrome.storage.session.getKeys()).filter(key => key.startsWith(tabPrefix(id)));
  await Promise.all(keys.map(key => serialize(key, () => chrome.storage.session.remove(key))));
});
