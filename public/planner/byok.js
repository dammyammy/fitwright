let key = '';
let grant = '';
let retry = null;
let mode = 'quota';
let busy = false;
let authRequest = 0;
let wired = false;

function el(id) {
  return document.getElementById(id);
}

function setStatus(message, kind = '') {
  const box = el('byokStatus');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
  box.className = `settings-status${kind ? ` ${kind}` : ''}`;
}

function setButtonsDisabled(disabled) {
  for (const id of ['byokSave', 'byokLater', 'byokForget']) {
    const button = el(id);
    if (button) button.disabled = disabled;
  }
}

function notify() {
  window.dispatchEvent(
    new CustomEvent('fitwright:byok', { detail: { source: key && grant ? 'personal' : 'shared' } }),
  );
}

function render() {
  const active = Boolean(key && grant);
  const source = el('byokSource');
  if (source) {
    source.textContent = active
      ? 'Key source: Your Fireworks key — active in this tab only'
      : 'Key source: Shared Fitwright key';
    source.className = `settings-state${active ? ' ok' : ''}`;
  }
  const input = el('byokKey');
  if (input) {
    input.placeholder = active
      ? 'Paste a new Fireworks key to replace the current one'
      : 'Paste your Fireworks API key';
  }
  const save = el('byokSave');
  if (save) save.textContent = active ? 'Replace key' : 'Use my key';
  const forget = el('byokForget');
  if (forget) forget.hidden = !active;
  const later = el('byokLater');
  if (later) later.textContent = mode === 'manual' ? 'Cancel' : 'Try later';
}

function closeDialog(cancel) {
  const dlg = el('byokDialog');
  const input = el('byokKey');
  authRequest += 1;
  busy = false;
  setButtonsDisabled(false);
  if (input) input.value = '';
  setStatus('');
  if (cancel) retry = null;
  if (!dlg) return;
  if (typeof dlg.close === 'function') {
    if (dlg.open) dlg.close();
  } else dlg.removeAttribute('open');
}

function showDialog() {
  wire();
  render();
  setStatus('');
  const dlg = el('byokDialog');
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else dlg.setAttribute('open', '');
  const input = el('byokKey');
  if (input) input.focus();
}

function wire() {
  if (wired) return;
  const dlg = el('byokDialog');
  const form = el('byokForm');
  if (!dlg || !form) return;
  wired = true;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const input = el('byokKey');
    const value = input ? input.value.trim() : '';
    if (!value) {
      setStatus('Paste a Fireworks API key first, or choose Cancel.', 'error');
      if (input) input.focus();
      return;
    }
    let nextGrant = mode === 'manual' ? '' : grant;
    if (!nextGrant) {
      busy = true;
      const request = ++authRequest;
      setButtonsDisabled(true);
      setStatus('Authorizing this session…');
      try {
        const res = await fetch('/api/byok/grant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok)
          throw new Error((data && data.error) || `Could not start your own-key session (HTTP ${res.status}).`);
        nextGrant = data && typeof data.grant === 'string' ? data.grant : '';
        if (!nextGrant) throw new Error('The server did not authorize this own-key session. Try again.');
      } catch (err) {
        if (request !== authRequest) return;
        busy = false;
        setButtonsDisabled(false);
        setStatus(err && err.message ? err.message : 'Could not start your own-key session.', 'error');
        return;
      }
      if (request !== authRequest) return;
      busy = false;
      setButtonsDisabled(false);
    }
    key = value;
    grant = nextGrant;
    if (input) input.value = '';
    render();
    notify();
    const cb = retry;
    retry = null;
    closeDialog(false);
    if (typeof cb === 'function') cb();
  });
  const later = el('byokLater');
  if (later) later.addEventListener('click', () => closeDialog(true));
  const close = el('byokClose');
  if (close) close.addEventListener('click', () => closeDialog(true));
  const forget = el('byokForget');
  if (forget)
    forget.addEventListener('click', () => {
      clearByok();
      setStatus('Key forgotten. Future messages use the shared Fitwright key.', 'ok');
    });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialog(true);
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) closeDialog(true);
  });
}

export function byokHeaders() {
  if (!key || !grant) return {};
  return {
    'X-Fitwright-Byok-Key': key,
    'X-Fitwright-Byok-Grant': grant,
  };
}

export function byokSource() {
  return key && grant ? 'personal' : 'shared';
}

export function clearByok() {
  key = '';
  grant = '';
  retry = null;
  const input = el('byokKey');
  if (input) input.value = '';
  if (wired) render();
  notify();
}

export function openByokSettings() {
  mode = 'manual';
  retry = null;
  showDialog();
}

export function offerByok(nextGrant, onRetry) {
  if (!nextGrant) return;
  grant = nextGrant;
  mode = 'quota';
  retry = typeof onRetry === 'function' ? onRetry : null;
  showDialog();
}
