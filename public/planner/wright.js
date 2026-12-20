import { $ } from './dom.js';
import { S, hooks } from './state.js';

const HOST = () => $('#wright'),
  TICKS = { saved: 900, comparing: 440 };
const busySet = new Set();
let ask = false,
  timer = null,
  flash = null,
  selected = false;
const LABELS = {
  ready: 'Ready',
  selected: 'Piece selected',
  drafting: 'Planning…',
  comparing: 'Looking around',
  ask: 'Needs a look',
  saved: 'Saved',
};

function render(state) {
  const h = HOST();
  if (h) h.dataset.wright = state;
  const m = $('#messenger'),
    c = $('#checks'),
    l = $('#wrightState');
  if (m) m.dataset.wright = state;
  if (l)
    l.textContent =
      state === 'ask'
        ? `${S.problems.length} ${S.problems.length === 1 ? 'thing' : 'things'} to fix`
        : LABELS[state] || 'Ready';
  const show = ask && !!m && !m.hidden;
  if (c) c.hidden = !show;
  if (show) hooks.renderChecks?.();
}
function refresh() {
  clearTimeout(timer);
  timer = null;
  if (flash) {
    render(flash.state);
    timer = setTimeout(() => {
      flash = null;
      refresh();
    }, TICKS[flash.state]);
    return;
  }
  if (ask) {
    render('ask');
    return;
  }
  render(busySet.size ? 'drafting' : selected ? 'selected' : 'ready');
}
function flap(state) {
  if (ask || busySet.size) return;
  flash = { state };
  render(state);
  refresh();
}

export function wrightBusy(key, on) {
  on ? busySet.add(key) : busySet.delete(key);
  refresh();
}
export function wrightSaved() {
  flap('saved');
}
export function wrightSelected() {
  selected = !!S.selectedId;
  refresh();
}
export function wrightView() {
  flap('comparing');
}
export function wrightRoom() {
  ask = !!(S.problems && S.problems.length);
  refresh();
}

export function openMessenger() {
  const m = $('#messenger');
  if (!m) return;
  m.hidden = false;
  window.dispatchEvent(new CustomEvent('wright:open'));
  const h = HOST();
  if (h) h.setAttribute('aria-expanded', 'true');
  const b = $('#checksBtn');
  if (b) b.setAttribute('aria-expanded', 'true');
  const t = $('#tabbar [data-tab="chat"]');
  if (t) t.setAttribute('aria-pressed', 'true');
  refresh();
  const p = $('#prompt');
  if (p && matchMedia('(min-width:701px)').matches) p.focus();
}
export function closeMessenger() {
  const m = $('#messenger');
  if (!m || m.hidden) return;
  const hadFocus = m.contains(document.activeElement);
  m.hidden = true;
  const h = HOST();
  if (h) {
    h.setAttribute('aria-expanded', 'false');
    if (hadFocus) h.focus();
  }
  const b = $('#checksBtn');
  if (b) b.setAttribute('aria-expanded', 'false');
  const t = $('#tabbar [data-tab="chat"]');
  if (t) t.setAttribute('aria-pressed', 'false');
}
export function toggleMessenger() {
  const m = $('#messenger');
  if (!m) return;
  m.hidden ? openMessenger() : closeMessenger();
}
function init() {
  const h = HOST();
  if (!h) return;
  h.addEventListener('click', toggleMessenger);
  h.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleMessenger();
    }
  });
  const x = $('#messengerClose');
  if (x) x.addEventListener('click', closeMessenger);
  window.addEventListener('wright:close', closeMessenger);
  wrightRoom();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
