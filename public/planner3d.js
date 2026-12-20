// Planner entry: wires the modules, installs the shell UI and boots the page.
// The room rules live in plan-core.js; furniture builders in planner/builders.js; rendering in planner/stage.js.
// Dependency direction: state.js (data + hooks) -> stage/items/selection -> ui/actions/wright -> this entry.
// Modules never import planner3d.js; callbacks that point upward go through hooks in state.js, wired here.
import { normalizeRoom } from '/src/geometry.js';
import { $ } from './planner/dom.js';
import { fromFit, toFit as toFitRoom } from './planner/bridge.js';
import { S, store, hooks, toFit, room, getItem, checkpoint, save, setRoomChange } from './planner/state.js';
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
} from './planner/ui.js';
import { addItem, closeMenus, rotate, duplicate, removeSel, afterItemChange } from './planner/actions.js';
import { onSceneChange, enterPhoto, exitPhoto, photoFrame, renderPhoto } from './planner/photo.js';
import { wrightSaved, openMessenger, closeMessenger, toggleMessenger } from './planner/wright.js';

// Wire the callbacks higher layers need, then create the camera controls (pointerdown before OrbitControls).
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
  renderChecks,
  showHint,
  exitPhoto,
  photoFrame,
  saved: wrightSaved,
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

// Phones: the grabber follows the finger. Let go above the middle for the tall sheet, below it for the short one, or
// near the bottom to close it. A tap (or Enter on the keyboard) switches between short and tall; × closes.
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
  } catch (_) {}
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
// Keyboard (and anything without pointer events) still switches heights with a click; a pointer tap was handled above.
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-sheet-close]');
  if (c) {
    closeSheet();
    return;
  }
  const g = e.target.closest('[data-grab]');
  if (!g) return;
  if (performance.now() - grabUp < 600) return; // the click that follows a handled tap or drag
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
/* ---------- boot ---------- */
renderCatalog();
renderWalls();
rebuildAll();
resize();
goView('overview', 0);
requestAnimationFrame(loop);
window.__fitwrightPlanner = {
  getRoom: () => toFit(),
  setRoom(fit) {
    checkpoint();
    store.rooms[0] = fromFit(normalizeRoom(fit));
    store.current = 0;
    S.selectedId = null;
    rebuildAll();
    goView(S.view, 0);
    save();
  },
  setDecRoom(r) {
    checkpoint();
    store.rooms[0] = r;
    store.current = 0;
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
