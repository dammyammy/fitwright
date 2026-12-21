import { esc } from './dom.js';
import { S, store, hooks, checkpoint, applyPlan, addRoom, MAX_ROOMS, UNDO } from './state.js';
import { ROOM_TEMPLATES, templateById } from '/src/templates.js';
import { goView } from './views.js';
import { loadConfig } from './config.js';
import { byokHeaders, byokConfig, offerByok } from './settings.js';

let mode = 'new';
let source = 'template';
let selected = 'living';
let busy = false;
let spaceController = null;
let configured = true;

function el(id) {
  return document.getElementById(id);
}

function templateLabel(id) {
  const tpl = templateById(id);
  return tpl ? tpl.label : 'Room';
}

function renderTemplates() {
  const grid = el('tplGrid');
  if (!grid) return;
  grid.innerHTML = ROOM_TEMPLATES.map(
    (t) =>
      `<button class="tpl-card" type="button" role="radio" aria-checked="${t.id === selected}" data-tpl="${t.id}"><b>${esc(t.label)}</b><small>${esc(t.blurb)}</small><em class="mono">${t.room.width} × ${t.room.depth} cm</em></button>`,
  ).join('');
}

function syncPanes() {
  const isAdd = mode === 'add';
  const describe = !isAdd && source === 'describe';
  el('wizardKicker').textContent = isAdd ? 'Add a room' : 'New space';
  el('wizardTitle').textContent = isAdd ? 'Add a room' : 'Plan your space';
  el('wizardLede').textContent = isAdd
    ? 'Each room in the space starts from a template. Pick one, name it, and refine it in the planner.'
    : 'Pick a template for the first room, or describe the space and Wright will lay out the rooms. A space can hold several rooms; add more from the room menu at any time.';
  el('wizardMode').hidden = isAdd;
  el('wizardTemplatePane').hidden = describe;
  el('wizardDescribePane').hidden = !describe;
  el('wizardSpaceNameField').hidden = isAdd;
  el('wizardRoomNameLabel').textContent = isAdd ? 'Room name' : 'First room name';
  el('wizardGo').textContent = busy
    ? describe
      ? 'Planning…'
      : 'Building…'
    : isAdd
      ? 'Add room'
      : 'Start planning';
  el('wizardGo').disabled = busy;
  el('wizardRoomName').placeholder = templateLabel(selected);
  el('wizardRoomName').disabled = describe;
  const offline = el('wizardOffline');
  if (offline) offline.hidden = !(describe && !configured);
  if (describe && !configured) el('wizardGo').disabled = true;
  document.querySelectorAll('#wizardMode [data-wmode]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.wmode === source));
  });
}

function showError(message) {
  const e = el('wizardError');
  e.textContent = message || '';
  e.hidden = !message;
}

export function openWizard(nextMode = 'new') {
  const dlg = el('wizard');
  if (!dlg) return;
  if (nextMode === 'add' && store.rooms.length >= MAX_ROOMS) {
    hooks.toast(`A space holds up to ${MAX_ROOMS} rooms`);
    return;
  }
  mode = nextMode;
  source = 'template';
  selected = 'living';
  busy = false;
  showError('');
  el('wizardSpaceName').value = mode === 'new' ? '' : store.spaceName;
  el('wizardRoomName').value = '';
  el('wizardDesc').value = '';
  renderTemplates();
  syncPanes();
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else dlg.setAttribute('open', '');
  const card = document.querySelector(`#tplGrid [data-tpl="${selected}"]`);
  if (card) card.focus();
}

export function closeWizard() {
  if (spaceController) {
    spaceController.abort();
    spaceController = null;
  }
  const dlg = el('wizard');
  if (!dlg) return;
  if (typeof dlg.close === 'function') {
    if (dlg.open) dlg.close();
  } else dlg.removeAttribute('open');
}

async function describeSpace() {
  const description = el('wizardDesc').value.trim();
  if (!description) {
    showError('Describe the space first — for example the rooms you want.');
    el('wizardDesc').focus();
    return;
  }
  const typedName = el('wizardSpaceName').value.trim();
  if (!configured) {
    showError('Space planning needs Wright powered up. Open Settings to add a key, or pick a template instead.');
    return;
  }
  busy = true;
  showError('');
  syncPanes();
  const ctl = new AbortController();
  spaceController = ctl;
  try {
    const providerConfig = byokConfig();
    const res = await fetch('/api/space', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...byokHeaders() },
      body: JSON.stringify({ description, ...(providerConfig ? { byok: providerConfig } : {}) }),
      signal: ctl.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const error = new Error((data && data.error) || `Request failed (HTTP ${res.status}).`);
      error.payload = data;
      throw error;
    }
    if (!data || !Array.isArray(data.rooms) || !data.rooms.length)
      throw new Error('Wright did not return any rooms. Pick a template instead.');
    if (typedName) data.name = typedName;
    checkpoint();
    applyPlan(data);
    hooks.rebuildAll();
    goView(S.view, 0);
    busy = false;
    if (spaceController === ctl) spaceController = null;
    closeWizard();
    hooks.toast(`Built the space with ${store.rooms.length} room${store.rooms.length === 1 ? '' : 's'}`, UNDO);
  } catch (err) {
    busy = false;
    if (spaceController === ctl) spaceController = null;
    if (err && err.name === 'AbortError') {
      syncPanes();
      return;
    }
    showError(err && err.message ? err.message : 'Something went wrong.');
    syncPanes();
    const payload = err && err.payload;
    if (payload && payload.code === 'provider_quota' && payload.byok && payload.byok.grant)
      offerByok(payload.byok.grant, describeSpace);
  }
}

function submit() {
  if (busy) return;
  if (mode === 'new' && source === 'describe') {
    describeSpace();
    return;
  }
  const roomName = el('wizardRoomName').value.trim();
  if (mode === 'add') {
    const idx = addRoom(selected, roomName || templateLabel(selected));
    if (idx < 0) {
      showError(`A space holds up to ${MAX_ROOMS} rooms.`);
      return;
    }
    goView(S.view, 0);
    closeWizard();
    hooks.toast(`Added ${store.rooms[store.current].name}`, UNDO);
    return;
  }
  const spaceName = el('wizardSpaceName').value.trim();
  const plan = {
    name: spaceName || 'My space',
    rooms: [{ template: selected, name: roomName || templateLabel(selected) }],
  };
  checkpoint();
  applyPlan(plan);
  hooks.rebuildAll();
  goView(S.view, 0);
  closeWizard();
  hooks.toast(`Started ${store.spaceName} with ${store.rooms[0].name}`, UNDO);
}

function initWizard() {
  const dlg = el('wizard');
  if (!dlg) return;
  el('tplGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tpl]');
    if (!b) return;
    selected = b.dataset.tpl;
    renderTemplates();
    syncPanes();
    const card = document.querySelector(`#tplGrid [data-tpl="${selected}"]`);
    if (card) card.focus();
  });
  el('wizardMode').addEventListener('click', (e) => {
    const b = e.target.closest('[data-wmode]');
    if (!b || busy) return;
    source = b.dataset.wmode;
    showError('');
    syncPanes();
  });
  el('wizardGo').addEventListener('click', submit);
  el('wizardCancel').addEventListener('click', closeWizard);
  el('wizardClose').addEventListener('click', closeWizard);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) closeWizard();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !busy) {
      e.preventDefault();
      closeWizard();
      return;
    }
    if (e.key === 'Enter' && e.target && e.target.id === 'wizardDesc' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  });
  renderTemplates();
  syncPanes();
  window.addEventListener('fitwright:config', (e) => {
    const cfg = (e && e.detail) || {};
    configured = Boolean(cfg.configured);
    if (dlg.open) syncPanes();
  });
  loadConfig().then((cfg) => {
    configured = cfg.configured;
    if (dlg.open) syncPanes();
  });
}

initWizard();
