import {
  DEG,
  clamp,
  isWall,
  itemLabel,
  groupMembers,
  groupLocked,
  measureGaps,
  sectOutline,
} from '../../src/plan-core.js';
import { uid } from './bridge.js';
import { $, cssVar } from './dom.js';
import { T, lin } from './mesh-util.js';
import { room, S, hooks, getItem, checkpoint, fmt, UNDO } from './state.js';
import { meshes, scene, overlay, canvasHost, activeCam, invalidate } from './stage.js';
import { wrightSelected } from './wright.js';

export let selHelper = null,
  selFoot = null;
const groupFeet = [];
const selBox = new T.Box3(),
  tmpBox = new T.Box3();
export const selColor = () => lin(cssVar((S.warnings[S.selectedId] || []).length ? '--warn' : '--accent'));
export function updateSelHelper() {
  groupFeet.forEach((o) => {
    o.visible = false;
  });
  if (selHelper) selHelper.visible = false;
  if (selFoot) selFoot.visible = false;
  meshes.forEach((o, id) =>
    o.g.traverse((n) => {
      if (n.userData.sectionalRecline) n.visible = id === S.selectedId;
    }),
  );
  invalidate();
  const o = S.selectedId && meshes.get(S.selectedId),
    it = S.selectedId && getItem(S.selectedId);
  if (!o || !it) return;
  const c = selColor();

  if (!selHelper) {
    selHelper = new T.Box3Helper(selBox, c.clone());
    selHelper.material.transparent = true;
    selHelper.material.opacity = 0.6;
    scene.add(selHelper);
  } else {
    selHelper.visible = true;
    selHelper.material.color.copy(c);
  }
  if (!isWall(it)) {
    if (!selFoot) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3));
      selFoot = new T.LineLoop(g, new T.LineBasicMaterial({ color: c.clone() }));
      scene.add(selFoot);
    } else {
      selFoot.visible = true;
      selFoot.material.color.copy(c);
    }
  }
  const gm = groupMembers(room(), it).filter((m) => m !== it);
  while (groupFeet.length > gm.length) {
    const extra = groupFeet.pop();
    scene.remove(extra);
    extra.geometry.dispose();
    extra.material.dispose();
  }
  while (groupFeet.length < gm.length) {
    const foot = new T.LineLoop(
      new T.BufferGeometry().setFromPoints([
        new T.Vector3(),
        new T.Vector3(),
        new T.Vector3(),
        new T.Vector3(),
      ]),
      new T.LineBasicMaterial({ color: c.clone(), transparent: true, opacity: 0.65 }),
    );
    groupFeet.push(foot);
    scene.add(foot);
  }
  groupFeet.forEach((foot, i) => {
    const m = gm[i];
    foot.visible = !!m;
    if (m) {
      foot.userData.id = m.id;
      foot.material.color.copy(c);
    }
  });
  updateSelGeometry();
  invalidate();
}
export function updateSelGeometry() {
  const o = S.selectedId && meshes.get(S.selectedId),
    it = S.selectedId && getItem(S.selectedId);
  if (!o || !it || !selHelper || !selHelper.visible) return;
  selBox.makeEmpty();
  groupMembers(room(), it).forEach((m) => {
    const obj = meshes.get(m.id);
    if (!obj) return;
    obj.g.updateMatrixWorld(true);
    obj.g.traverse((n) => {
      if (n.isMesh && !n.userData.noBounds) {
        if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
        tmpBox.copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld);
        selBox.union(tmpBox);
      }
    });
  });
  groupFeet.concat(selFoot ? [selFoot] : []).forEach((foot) => {
    if (!foot.visible) return;
    const it = foot === selFoot ? getItem(S.selectedId) : getItem(foot.userData.id);
    if (!it) return;
    const a = it.rot * DEG,
      c = Math.cos(a),
      sn = Math.sin(a),
      hw = it.w / 2,
      hd = it.d / 2,
      pts =
        it.type === 'sectional' && it.style === 'angled'
          ? sectOutline(it)
          : [
              [-hw, -hd],
              [hw, -hd],
              [hw, hd],
              [-hw, hd],
            ];
    if (foot.geometry.attributes.position.count !== pts.length)
      foot.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(pts.length * 3), 3));
    const p = foot.geometry.attributes.position;
    pts.forEach(([lx, lz], i) => p.setXYZ(i, it.x + lx * c + lz * sn, 0.012, it.z - lx * sn + lz * c));
    p.needsUpdate = true;
    foot.geometry.computeBoundingSphere();
  });
}
export const dimLines = [],
  dimLabels = [];
export let dims = [];
for (let i = 0; i < 4; i++) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
  const l = new T.Line(
    g,
    new T.LineBasicMaterial({ color: lin('#2f5bd0'), depthTest: false, transparent: true }),
  );
  l.renderOrder = 999;
  l.visible = false;
  scene.add(l);
  dimLines.push(l);
  const d = document.createElement('div');
  d.className = 'dim';
  d.hidden = true;
  overlay.appendChild(d);
  dimLabels.push(d);
}
export function computeDims() {
  const it = S.selectedId && getItem(S.selectedId);
  dims = it ? measureGaps(room(), it) : [];
  const drawn = dims.filter((d) => !d.textOnly);
  for (let i = 0; i < 4; i++) {
    const d = drawn[i],
      l = dimLines[i];
    if (!d) {
      l.visible = false;
      dimLabels[i].hidden = true;
      continue;
    }
    const p = l.geometry.attributes.position;
    p.setXYZ(0, ...d.a);
    p.setXYZ(1, ...d.b);
    p.needsUpdate = true;
    l.geometry.computeBoundingSphere();
    l.visible = true;
    dimLabels[i].textContent = fmt(d.gap);
    dimLabels[i].hidden = false;
    d.mid = new T.Vector3((d.a[0] + d.b[0]) / 2, (d.a[1] + d.b[1]) / 2, (d.a[2] + d.b[2]) / 2);
  }
  dims._drawn = drawn;
  invalidate();
}
const pv = new T.Vector3();

const sbv = new T.Vector3();
export function updateSelBar() {
  const bar = $('#selbar'),
    it = S.selectedId && getItem(S.selectedId);
  if (!it || S.photo || !selHelper) {
    bar.hidden = true;
    return;
  }
  $('#sbName').textContent = itemLabel(it);
  const lock = bar.querySelector('[data-sb="lock"]');
  lock.setAttribute('aria-pressed', String(!!it.locked));
  lock.title = lock.ariaLabel = it.locked ? 'Unlock piece' : 'Lock piece';
  bar.querySelector('[data-sb="turn"]').hidden = isWall(it);
  sbv
    .set((selBox.min.x + selBox.max.x) / 2, selBox.max.y, (selBox.min.z + selBox.max.z) / 2)
    .project(activeCam());
  if (sbv.z > 1 || sbv.z < -1) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  const w = canvasHost.clientWidth,
    h = canvasHost.clientHeight,
    bw = bar.offsetWidth || 200;
  const x = clamp(((sbv.x + 1) / 2) * w, bw / 2 + 8, w - bw / 2 - 8),
    y = clamp(((1 - sbv.y) / 2) * h - 46, 56, h - 90);
  bar.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`;
}
$('#selbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sb]');
  if (!b) return;
  const a = b.dataset.sb,
    it = getItem(S.selectedId);
  if (!it) return;
  if (a === 'turn') hooks.rotate(90);
  else if (a === 'lock') toggleLock(it);
  else if (a === 'dup') hooks.duplicate();
  else if (a === 'del') hooks.removeSel();
});
export function refreshSelColor() {
  const c = selColor();
  [selHelper, selFoot].forEach((o) => {
    if (o) o.material.color.copy(c);
  });
  invalidate();
}
export function updateDimLabels() {
  updateSelBar();
  const drawn = dims._drawn || [],
    w = canvasHost.clientWidth,
    h = canvasHost.clientHeight;
  for (let i = 0; i < 4; i++) {
    const d = drawn[i];
    if (!d) continue;
    pv.copy(d.mid).project(activeCam());
    const lab = dimLabels[i];
    if (pv.z > 1 || pv.z < -1) {
      lab.style.visibility = 'hidden';
      continue;
    }
    lab.style.visibility = '';
    lab.style.transform = `translate(${(((pv.x + 1) / 2) * w).toFixed(1)}px,${(((1 - pv.y) / 2) * h).toFixed(1)}px) translate(-50%,-50%)`;
  }
}

export const LOCK_ICON =
  '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 016 0v2"/></svg>';
const lockedHints = new Set();
export const members = (it) => groupMembers(room(), it),
  isLocked = (it) => groupLocked(room(), it);
export function lockedHint(it) {
  if (!lockedHints.has(it.id)) {
    lockedHints.add(it.id);
    hooks.toast('Locked. Unlock it to move it');
  }
}
export function toggleLock(it) {
  checkpoint();
  if (it.locked) delete it.locked;
  else it.locked = true;
  hooks.afterItemChange();
  hooks.renderInspector();
  hooks.toast(`${it.locked ? 'Locked' : 'Unlocked'} “${itemLabel(it)}”`, UNDO);
}
export function cancelGroup(message) {
  S.groupPick = null;
  hooks.showHint(message || 'Grouping cancelled');
  if (message) hooks.toast(message);
  hooks.renderInspector();
}
function joinGroup(a, b) {
  if (!a || !b || a === b) {
    cancelGroup('Pick a different piece to group it with');
    return;
  }
  if (isWall(a) || isWall(b)) {
    cancelGroup('Wall pieces cannot be grouped');
    return;
  }
  const all = [...new Set([...members(a), ...members(b)])];
  checkpoint();
  const id = a.group || b.group || uid();
  all.forEach((o) => (o.group = id));
  S.groupPick = null;
  hooks.afterItemChange();
  hooks.renderInspector();
  if (phone.matches) setSheet('piece', 'peek');
  hooks.showHint('Drag any grouped piece to move them together');
  hooks.toast(`Grouped ${all.length} pieces. They move, turn and remove together.`, UNDO);
}
export function pickSelection(id, shift) {
  const it = id && getItem(id),
    from = S.groupPick && getItem(S.groupPick);
  if (S.groupPick) {
    if (it) joinGroup(from, it);
    else cancelGroup('No piece picked. Grouping cancelled.');
    return true;
  }
  if (shift && it && S.selectedId && S.selectedId !== id) {
    joinGroup(getItem(S.selectedId), it);
    return true;
  }
  select(id);
  return false;
}
export function select(id) {
  S.selectedId = id;
  computeDims();
  updateSelHelper();
  wrightSelected();
  hooks.renderInspector();
  hooks.renderItemList();
  if (phone.matches) {
    if (id) setSheet('piece', 'peek');
    else if (document.body.dataset.sheet === 'piece') setSheet('');
  }
}

export const phone = matchMedia('(max-width: 700px), (orientation: landscape) and (max-height: 500px)');
export function setSheet(name, detent) {
  const prev = document.body.dataset.sheet || '';
  const active = document.activeElement;
  document.body.dataset.sheet = name || '';
  document.body.dataset.detent = detent || 'peek';
  const msg = document.getElementById('messenger');
  if (name && msg && !msg.hidden) window.dispatchEvent(new CustomEvent('wright:close'));
  if (phone.matches) {
    if (name && name !== prev) {
      const sheet =
        name === 'add' || name === 'list' ? document.querySelector('.left') : document.querySelector('.right');
      const close = sheet && sheet.querySelector('[data-sheet-close]');
      if (close) close.focus({ preventScroll: true });
    } else if (!name && prev && active && active.closest('.left,.right')) {
      const tab = document.querySelector(`#tabbar [data-tab="${prev === 'piece' ? 'room' : prev}"]`);
      if (tab) tab.focus({ preventScroll: true });
    }
  }
  document
    .querySelectorAll('#tabbar [data-tab]')
    .forEach((b) =>
      b.setAttribute(
        'aria-pressed',
        String(
          b.dataset.tab === 'chat'
            ? !!(msg && !msg.hidden)
            : !!name && (b.dataset.tab === name || (name === 'piece' && b.dataset.tab === 'room')),
        ),
      ),
    );
}
