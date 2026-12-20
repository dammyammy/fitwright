import { normalizeRoom } from '/src/geometry.js';
import { $ } from './planner/dom.js';
import { fromFit } from './planner/bridge.js';
import {
  S,
  store,
  hooks,
  toFit,
  room,
  getItem,
  checkpoint,
  save,
  setRoomChange,
  switchRoom,
  addRoom,
  removeRoom,
  applyPlan,
  spaceToFile,
  setSpace,
  roomCount,
} from './planner/state.js';
import { AO, initControls, resize } from './planner/stage.js';
import { setRugAO } from './planner/builders.js';
import { select, phone, setSheet, updateSelHelper } from './planner/selection.js';
import { loop, onDown } from './planner/interact.js';
import { goView, showHint } from './planner/views.js';
import {
  renderCatalog,
  renderWalls,
  rebuildAll,
  renderChecks,
  toast,
  renderInspector,
  renderItemList,
  renderRoomMenu,
} from './planner/ui.js';
import { addItem, closeMenus, rotate, duplicate, removeSel, afterItemChange } from './planner/actions.js';
import { onSceneChange, exitPhoto, photoFrame, renderPhoto } from './planner/photo.js';
import { wrightSaved, openMessenger, toggleMessenger } from './planner/wright.js';
import { openWizard } from './planner/wizard.js';

Object.assign(hooks, {
  rebuildAll,
  toast,
  onSceneChange,
  updateSelHelper,
  rotate,
  duplicate,
  removeSel,
  afterItemChange,
  renderInspector,
  renderItemList,
  renderRoomMenu,
  renderChecks,
  showHint,
  exitPhoto,
  photoFrame,
  saved: wrightSaved,
  roomContextChanged: () => window.dispatchEvent(new CustomEvent('fitwright:room-context')),
});
setRugAO(AO.rug);
initControls(onDown);

$('#tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  const t = b.dataset.tab,
    cur = document.body.dataset.sheet;
  closeMenus();
  if (t === 'add') setSheet(cur === 'add' ? '' : 'add');
  else if (t === 'room') {
    if (S.selectedId) select(null);
    setSheet(cur === 'room' ? '' : 'room');
  } else if (t === 'list') {
    if (S.selectedId) select(null);
    setSheet(cur === 'list' ? '' : 'list');
  } else if (t === 'checks') {
    if (cur) setSheet('');
    if (S.problems.length) openMessenger();
    else toast('All clear: nothing blocks a door, window or walkway');
  } else if (t === 'chat') {
    if (cur) setSheet('');
    toggleMessenger();
  }
});

window.addEventListener('wright:open', () => {
  if (document.body.dataset.sheet) setSheet('');
});

function closeSheet() {
  if (document.body.dataset.sheet === 'piece' && S.selectedId) select(null);
  else setSheet('');
}
let grab = null,
  grabUp = 0;
document.addEventListener('pointerdown', (e) => {
  const g = e.target.closest('[data-grab]');
  if (!g || !phone.matches) return;
  const sh = g.parentElement;
  grab = { sh, id: e.pointerId, y: e.clientY, h: sh.getBoundingClientRect().height, moved: false };
  try {
    g.setPointerCapture(e.pointerId);
  } catch {}
});
document.addEventListener(
  'pointermove',
  (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const dy = e.clientY - grab.y;
    if (!grab.moved && Math.abs(dy) < 6) return;
    grab.moved = true;
    grab.sh.classList.add('dragging');
    grab.sh.style.height = Math.max(40, grab.h - dy) + 'px';
    e.preventDefault();
  },
  { passive: false },
);
function endGrab(e) {
  if (!grab || e.pointerId !== grab.id) return;
  const g = grab;
  grab = null;
  g.sh.classList.remove('dragging');
  g.sh.style.height = '';
  if (e.type === 'pointerup') grabUp = performance.now();
  if (!g.moved) {
    if (e.type === 'pointerup')
      document.body.dataset.detent = document.body.dataset.detent === 'full' ? 'peek' : 'full';
    return;
  }
  const h = g.h - (e.clientY - g.y),
    vh = innerHeight;
  if (h < vh * 0.2) closeSheet();
  else document.body.dataset.detent = h > vh * 0.55 ? 'full' : 'peek';
}
document.addEventListener('pointerup', endGrab);
document.addEventListener('pointercancel', endGrab);

document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-sheet-close]');
  if (c) {
    closeSheet();
    return;
  }
  const g = e.target.closest('[data-grab]');
  if (!g) return;
  if (performance.now() - grabUp < 600) return;
  document.body.dataset.detent = document.body.dataset.detent === 'full' ? 'peek' : 'full';
});
document.addEventListener('focusin', (e) => {
  const t = e.target;
  if (!phone.matches || !t.matches('input,select,textarea') || !t.closest('aside')) return;
  if (document.body.dataset.detent !== 'full') document.body.dataset.detent = 'full';
  setTimeout(() => t.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
});
const topBar = document.querySelector('header.top');
new ResizeObserver(() =>
  document.documentElement.style.setProperty('--top-h', topBar.offsetHeight + 'px'),
).observe(topBar);

renderCatalog();
renderWalls();
rebuildAll();
resize();
goView('overview', 0);
requestAnimationFrame(loop);
if (store.fresh) openWizard('new');
window.__fitwrightPlanner = {
  getRoom: () => toFit(),
  getSpace: () => spaceToFile(),
  setSpace(space) {
    checkpoint();
    setSpace(space);
    rebuildAll();
    goView(S.view, 0);
  },
  applyPlan(plan) {
    checkpoint();
    applyPlan(plan);
    rebuildAll();
    goView(S.view, 0);
  },
  switchRoom(index) {
    const ok = switchRoom(index);
    if (ok) goView(S.view, 0);
    return ok;
  },
  addRoom(templateId, name, size) {
    const i = addRoom(templateId, name, size);
    if (i >= 0) goView(S.view, 0);
    return i;
  },
  removeRoom(index) {
    return removeRoom(index);
  },
  roomCount,
  setRoom(fit) {
    checkpoint();
    const name = room().name;
    const next = fromFit(normalizeRoom(fit));
    next.name = name || 'My room';
    store.rooms[store.current] = next;
    S.selectedId = null;
    rebuildAll();
    goView(S.view, 0);
    save();
  },
  setDecRoom(r) {
    checkpoint();
    const name = r && r.name ? r.name : room().name;
    store.rooms[store.current] = r;
    store.rooms[store.current].name = name;
    S.selectedId = null;
    rebuildAll();
    goView(S.view, 0);
    save();
  },
  onRoomChange(fn) {
    setRoomChange(fn);
  },
  select(id) {
    if (getItem(id)) select(id);
    else select(null);
  },
  rebuildAll() {
    rebuildAll();
  },
  addFitItem(type, extra) {
    addItem(type, extra);
  },
  toDec() {
    return room();
  },
  get selectedId() {
    return S.selectedId;
  },
  renderPhoto,
};
