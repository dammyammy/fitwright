let key = '';
let grant = '';
let retry = null;
let wired = false;

function el(id) {
  return document.getElementById(id);
}

function wire() {
  if (wired) return;
  const dlg = el('byokDialog');
  const form = el('byokForm');
  if (!dlg || !form) return;
  wired = true;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = el('byokKey');
    const status = el('byokStatus');
    const value = input ? input.value.trim() : '';
    if (!value) {
      if (status) {
        status.textContent = 'Paste a Fireworks API key first, or choose "Try later".';
        status.hidden = false;
      }
      return;
    }
    key = value;
    if (input) input.value = '';
    if (status) status.hidden = true;
    if (typeof dlg.close === 'function') {
      if (dlg.open) dlg.close();
    } else dlg.removeAttribute('open');
    const cb = retry;
    retry = null;
    if (typeof cb === 'function') cb();
  });
  const later = el('byokLater');
  if (later)
    later.addEventListener('click', () => {
      retry = null;
      if (typeof dlg.close === 'function') {
        if (dlg.open) dlg.close();
      } else dlg.removeAttribute('open');
    });
  const close = el('byokClose');
  if (close)
    close.addEventListener('click', () => {
      retry = null;
      if (typeof dlg.close === 'function') {
        if (dlg.open) dlg.close();
      } else dlg.removeAttribute('open');
    });
}

export function byokHeaders() {
  if (!key || !grant) return {};
  return {
    'X-Fitwright-Byok-Key': key,
    'X-Fitwright-Byok-Grant': grant,
  };
}

export function clearByok() {
  key = '';
  grant = '';
  retry = null;
}

export function offerByok(nextGrant, onRetry) {
  if (!nextGrant) return;
  grant = nextGrant;
  retry = typeof onRetry === 'function' ? onRetry : null;
  wire();
  const dlg = el('byokDialog');
  const status = el('byokStatus');
  if (status) status.hidden = true;
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else dlg.setAttribute('open', '');
  const input = el('byokKey');
  if (input) input.focus();
}
