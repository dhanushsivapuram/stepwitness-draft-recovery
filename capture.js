(() => {
  if (globalThis.stepWitnessActive) return;
  globalThis.stepWitnessActive = true;
  const pagePath = () => location.pathname + location.search +
    (location.hash.startsWith('#/') ? location.hash : '');
  const send = (type, data = {}) => chrome.runtime.sendMessage({type, path:pagePath(), ...data});
  const sensitive = /password|passcode|pin\b|\botp\b|one.time|credit|debit|card.number|cvv|cvc|security.code|aadhaar|aadhar|social.security|passport|bank|account.number|\bpan\b|secret|token|medical|health|diagnos/i;

  function fieldKey(element) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) return;
    if (element.disabled || element.readOnly) return;
    if (element instanceof HTMLInputElement && !['text','email','tel','url','number','date','search'].includes(element.type)) return;
    const label = [...(element.labels || [])].map(item => item.textContent.trim()).join(' ');
    const identity = element.name || element.id || element.getAttribute('aria-label') || label || element.placeholder;
    const metadata = [identity,label,element.id,element.getAttribute('aria-label'),element.placeholder,element.autocomplete].join(' ');
    if (!identity || sensitive.test(metadata) || /^(cc-|current-password|new-password|one-time-code)/i.test(element.autocomplete)) return;
    const section = element.form?.id || element.form?.name || (element.form ? [...document.forms].indexOf(element.form) : 'page');
    return JSON.stringify([section,element.type,identity]);
  }

  function fields() {
    const candidates = new Map();
    for (const element of document.querySelectorAll('input,textarea')) {
      const key = fieldKey(element);
      if (key) candidates.set(key, candidates.has(key) ? null : element);
    }
    return candidates;
  }

  document.addEventListener('input', event => {
    if (!event.isTrusted) return;
    const element = event.target;
    const field = fieldKey(element);
    if (field && fields().get(field) === element) send('edit',{field,value:element.value}).catch(() => {});
  }, true);

  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (sender.id !== chrome.runtime.id || !['status','restore','clear'].includes(request.type)) return false;
    (async () => {
      const result = await send(request.type === 'clear' ? 'clear' : 'read');
      if (!result?.enabled || result.error || request.type === 'clear') return result;
      const candidates = fields();
      let restored = 0;
      let available = 0;
      const count = Object.keys(result.fields).length;
      for (const [key, value] of Object.entries(result.fields)) {
        const element = candidates.get(key);
        if (!element || element.value.trim()) continue;
        available++;
        if (request.type !== 'restore') continue;
        const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(prototype,'value').set.call(element,value);
        if (element.value !== value) continue;
        element.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
        element.dispatchEvent(new Event('change',{bubbles:true}));
        restored++;
      }
      return {enabled:true, count, available, restored};
    })().then(reply, () => reply({error:'Could not access this page’s draft.'}));
    return true;
  });
})();
