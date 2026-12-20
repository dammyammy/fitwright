// Pointer picking and dragging, wall tapping, and the render loop.
import { T } from './mesh-util.js';
import { isWall, moveTogether } from '../../src/plan-core.js';
import { $ } from './dom.js';
import { room, S, hooks, getItem, checkpoint, save, snapStep } from './state.js';
import { wallName } from './room-geo.js';
import {
  activeCam,
  canvas,
  controls,
  buildWalls,
  drawAO,
  flushShadows,
  itemsGroup,
  meshes,
  walls,
  wallsGroup,
  renderer,
  scene,
  updateLightBudget,
} from './stage.js';
import {
  cancelGroup,
  computeDims,
  isLocked,
  lockedHint,
  members,
  pickSelection,
  refreshSelColor,
  select,
  updateDimLabels,
  updateSelGeometry,
} from './selection.js';
import { computeWarnings, placeMesh } from './items.js';
import { renderItemList, renderRoomPanel, updateChip, updateClearance, toast } from './ui.js';
import { reduceMotion, showHint } from './views.js';
import { busyEnd } from './busy.js';
import { animatePeople } from './builders.js';

/* ---------- pointer interaction ---------- */
const ray = new T.Raycaster(),
  ndc = new T.Vector2(),
  floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, activeCam());
}
function shown(o) {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}
function pickItem() {
  const hits = ray.intersectObjects(itemsGroup.children, true);
  for (const h of hits) {
    if (!shown(h.object)) continue;
    let o = h.object;
    while (o && !o.userData.id) o = o.parent;
    if (o) return o.userData.id;
  }
  return null;
}
function floorHit() {
  const v = new T.Vector3();
  return ray.ray.intersectPlane(floorPlane, v) ? v : null;
}
export function onDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  setNdc(e);
  const id = pickItem();
  S.down = { x: e.clientX, y: e.clientY, id };
  if (S.groupPick && !id) {
    cancelGroup('No piece picked. Grouping cancelled.');
    S.down = null;
    return;
  }
  if (id) {
    const it = getItem(id),
      p = floorHit();
    if ((S.groupPick || e.shiftKey || S.selectedId !== id) && pickSelection(id, e.shiftKey)) {
      S.down = null;
      return;
    }
    if (it && isLocked(it)) {
      lockedHint(it);
      controls.enabled = false;
      S.drag = { id, moved: false, locked: true };
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (_) {}
      return;
    }
    if (p && it) {
      S.drag = { id, ox: it.x - p.x, oz: it.z - p.z, moved: false };
      controls.enabled = false;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (_) {}
      canvas.style.cursor = 'grabbing';
    }
  }
}
canvas.addEventListener('pointermove', (e) => {
  setNdc(e);
  if (S.drag) {
    if (S.drag.locked) return;
    const it = getItem(S.drag.id),
      p = floorHit();
    if (!p || !it) return;
    if (!S.drag.moved) {
      if (Math.hypot(e.clientX - S.down.x, e.clientY - S.down.y) < 3) return;
      checkpoint();
      S.drag.moved = true;
    }
    let nx = p.x + S.drag.ox,
      nz = p.z + S.drag.oz;
    if (S.snapOn) {
      const s = snapStep();
      nx = Math.round(nx / s) * s;
      nz = Math.round(nz / s) * s;
    }
    moveTogether(room(), it, nx - it.x, nz - it.z);
    members(it).forEach((m) => placeMesh(m, { shadows: false }));
    if (it.type === 'door' || it.type === 'window' || it.type === 'opening') {
      buildWalls();
      room()
        .items.filter((i) => !i.opaque && isWall(i))
        .forEach((m) => placeMesh(m, { shadows: false }));
    } else if (!isWall(it)) drawAO();
    computeWarnings();
    computeDims();
    refreshSelColor();
    updateClearance();
  } else if (e.pointerType === 'mouse' && !e.buttons) {
    const id = pickItem();
    canvas.style.cursor = id ? (isLocked(getItem(id)) ? 'pointer' : 'grab') : '';
  }
});
// A tap on a wall (not on furniture) picks that wall in the paint controls.
function pickWall() {
  if (!wallsGroup) return null;
  const hits = ray.intersectObjects(wallsGroup.children, true);
  for (const h of hits) {
    if (!shown(h.object)) continue;
    let o = h.object;
    while (o && !walls.some((w) => w.g === o)) o = o.parent;
    if (o) return walls.find((w) => w.g === o).side;
  }
  return null;
}
function endDrag(e) {
  if (S.drag) {
    if (S.drag.moved) {
      flushShadows();
      renderItemList();
      updateChip();
      save();
    }
    S.drag = null;
    controls.enabled = true;
    canvas.style.cursor = '';
  } else if (S.down && !S.down.id && Math.hypot(e.clientX - S.down.x, e.clientY - S.down.y) < 4 && !S.photo) {
    setNdc(e);
    const side = pickWall();
    if (side) {
      if (S.selectedId) select(null);
      S.paintTarget = side;
      renderRoomPanel();
      const pt = $('#roomPanel .paint-target');
      if (pt) pt.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      toast(`Painting the ${wallName(side)} wall: pick a colour`);
      S.down = null;
      return;
    }
    if (S.selectedId) select(null);
    S.down = null;
    return;
  } else if (
    S.down &&
    !S.down.id &&
    Math.hypot(e.clientX - S.down.x, e.clientY - S.down.y) < 4 &&
    S.selectedId
  )
    select(null);
  S.down = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ---------- render loop ---------- */
export function updateWalls() {
  const cp = activeCam().position,
    vis = {},
    low = S.wallMode === 'low' ? Math.min(1, 0.9 / room().h) : 1;
  walls.forEach((w) => {
    const v = S.wallMode !== 'auto' || S.view === 'plan' || (cp.x - w.cx) * w.nx + (cp.z - w.cz) * w.nz > 0;
    w.g.visible = v;
    w.g.scale.y = low;
    w.trim.visible = S.wallMode !== 'low';
    vis[w.side] = v;
  });
  room().items.forEach((it) => {
    if (it.opaque || !isWall(it)) return;
    const o = meshes.get(it.id);
    if (o) o.g.visible = vis[it.side] !== false || it.id === S.selectedId;
  });
  const sig = S.wallMode + Object.values(vis).join();
  if (sig !== S.wallSig) {
    S.wallSig = sig;
    renderer.shadowMap.needsUpdate = true;
  }
}
export function loop(now) {
  requestAnimationFrame(loop);
  let moving = false;
  if (S.tw) {
    const k = Math.min(1, (now - S.tw.s) / S.tw.ms),
      e = 1 - Math.pow(1 - k, 3);
    activeCam().position.lerpVectors(S.tw.p0, S.tw.p1, e);
    controls.target.lerpVectors(S.tw.t0, S.tw.t1, e);
    if (k >= 1) S.tw = null;
    moving = true;
  }
  if (controls.update()) moving = true;
  if (typeof hooks.photoFrame === 'function' && hooks.photoFrame(moving)) return;
  if (!S.photo && !reduceMotion && animatePeople(now, room().items, meshes)) {
    moving = true;
    renderer.shadowMap.needsUpdate = true;
  }
  if (!S.dirty && !moving) return;
  S.dirty = false;
  updateWalls();
  updateSelGeometry();
  updateDimLabels();
  updateLightBudget();
  renderer.render(scene, activeCam());
  if (!S.firstFrame) {
    S.firstFrame = true;
    busyEnd('boot');
  }
}
