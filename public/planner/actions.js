import { shade } from './mesh-util.js';
import {
  clamp,
  isWall,
  isBed,
  bedSpec,
  tvSpec,
  wallTvElev,
  itemLabel,
  roomRugSpec,
  sectRecline,
  personSize,
  shapeKind,
  isPerson,
  moveTogether,
  turnTogether,
  findFloorSpot,
  findWallSpot,
  fp,
  sentenceLabel as lbl,
} from '../../src/plan-core.js';
import { FIT_TO_DEC, uid, makeFitItem, mk } from './bridge.js';
import { normalizeSpace, isFitRoom, spaceFileSlug } from '../../src/space.js';
import { floorPattern } from './palettes.js';
import { CATALOG } from './builders.js';
import { FIT_CATALOGUE } from './bridge.js';
import { $ } from './dom.js';
import {
  room,
  S,
  store,
  hooks,
  getItem,
  checkpoint,
  save,
  undo,
  redo,
  isIn,
  fmt,
  toUnit,
  fromUnit,
  switchRoom,
  removeRoom,
  duplicateRoom,
  setSpace,
  spaceToFile,
  setSpaceName,
  UNDO,
} from './state.js';
import {
  members,
  isLocked,
  lockedHint,
  toggleLock,
  cancelGroup,
  select,
  pickSelection,
  phone,
  setSheet,
  computeDims,
  refreshSelColor,
} from './selection.js';
import { buildRoom, buildWalls, resize } from './stage.js';
import { placeMesh, syncItems, clampItem } from './items.js';
import {
  renderTabs,
  renderRoomPanel,
  paintNow,
  setPaint,
  filterCatalog,
  CAT_COLLAPSED_KEY,
  renderCatalogDims,
  renderItemList,
  updateChip,
  focusItem,
  renderInspector,
  renderUnits,
  renderWalls,
  rebuildAll,
  applyTheme,
  toast,
  updateClearance,
  fitSpotMessage,
} from './ui.js';
import { goView, showHint } from './views.js';
import { wrightSaved, openMessenger, closeMessenger } from './wright.js';
import { openWizard, closeWizard } from './wizard.js';

export function afterItemChange() {
  syncItems();
  computeDims();
  updateClearance();
  renderItemList();
  updateChip();
  refreshSelColor();
  save();
}
export function addItem(fitType, extra) {
  const type = FIT_TO_DEC[fitType],
    r = room(),
    c = CATALOG[type];
  if (!type || !c) return;
  checkpoint();
  const n = r.items.filter((i) => i.type === type).length,
    wall = !!(c.wall || (extra && extra.mount === 'wall'));
  let it;
  if (fitType === 'tv') {
    const size = (extra && extra.size) || FIT_CATALOGUE.tv.screen_inches,
      mount = (extra && extra.mount) || S.tvMountPref;
    it =
      makeFitItem('tv', (n % 4) * 0.25 - 0.35, (n % 3) * 0.2 - 0.2, 0, { size, mount }) ||
      mk('tv', (n % 4) * 0.25 - 0.35, (n % 3) * 0.2 - 0.2, 0, { size, mount });
  } else if (
    fitType === 'bed_double' ||
    fitType === 'bed_king' ||
    fitType === 'rug' ||
    fitType === 'sectional' ||
    fitType === 'tv_stand' ||
    fitType === 'bookshelf' ||
    fitType === 'crib'
  )
    it =
      makeFitItem(fitType, (n % 4) * 0.25 - 0.35, (n % 3) * 0.2 - 0.2, 0, extra || null) ||
      mk(type, 0, 0, 0, extra || null);
  else {
    it =
      makeFitItem(fitType, (n % 4) * 0.25 - 0.35, (n % 3) * 0.2 - 0.2, 0, extra || null) ||
      mk(type, 0, 0, 0, extra || null);
  }
  if (!it) return;
  it.fitType = fitType;
  let con = null;
  if (type === 'tv' && !wall) {
    con =
      r.items.find(
        (o) =>
          o.type === 'console' &&
          !r.items.some(
            (t) => t.type === 'tv' && t.mount !== 'wall' && Math.hypot(t.x - o.x, t.z - o.z) < 0.3,
          ),
      ) || null;
    if (con) {
      it.x = con.x;
      it.z = con.z;
      it.rot = con.rot;
      it.elev = (con.elev || 0) + con.h;
    } else it.elev = 0;
  }
  if (wall) wallSpot(it);
  else if (!con && type !== 'rug') freeSpot(it);
  clampItem(it);
  r.items.push(it);
  syncItems();
  select(it.id);
  updateChip();
  save();
  if (S.view !== 'plan') focusItem(it);
  toast(
    type === 'tv'
      ? `Added a ${it.size}″ TV ${wall ? 'on the back wall' : con ? 'on the TV console' : 'on the floor'}. Drag it into place.`
      : type === 'rug' && it.roomRug != null
        ? `Added a ${lbl(it)}: ${fmt(it.w)} × ${fmt(it.d)}${it.roomRug ? `, with ${fmt(it.roomRug)} of floor around it` : ''}. It follows the room if you resize it.`
        : `Added ${lbl(it)}. Drag it into place.`,
    UNDO,
  );
}

function freeSpot(it) {
  return findFloorSpot(room(), it);
}
function wallSpot(it) {
  findWallSpot(room(), it);
}

function changeType(it, fitType) {
  if (isLocked(it)) {
    lockedHint(it);
    return;
  }
  const type = FIT_TO_DEC[fitType];
  if (!type || !CATALOG[type] || type === it.type) return;
  checkpoint();
  const from = itemLabel(it);
  let next = makeFitItem(fitType, it.x, it.z, isWall(it) ? it.rot : it.rot, null);
  if (!next) next = mk(type, it.x, it.z, it.rot);
  next.id = it.id;
  if (it.group && !isWall(next)) next.group = it.group;
  if (fitType === 'tv') {
    next.size = it.size || 55;
    next.mount = it.mount || S.tvMountPref;
    next.elev = it.elev || 0;
  }
  const r = room(),
    i = r.items.indexOf(it);
  if (i < 0) return;
  r.items[i] = next;
  clampItem(next);
  afterItemChange();
  renderInspector();
  toast(
    `Changed the ${from.toLowerCase()} to ${/^[A-Z][a-z]/.test(itemLabel(next)) ? itemLabel(next).toLowerCase() : itemLabel(next)}`,
    UNDO,
  );
}
export function setTv(it, size, mount) {
  const was = it.mount || 'stand',
    centre = (it.elev || 0) + it.h / 2;
  Object.assign(it, { size, mount }, tvSpec(size, mount));
  if (mount === 'wall') {
    delete it.group;
    it.elev = was === 'wall' ? Math.max(0, Math.round((centre - it.h / 2) * 100) / 100) : wallTvElev(it.h);
  } else {
    clampItem(it);
    let top = 0;
    room().items.forEach((o) => {
      if (o.opaque || o === it || isWall(o) || o.type === 'rug' || o.type === 'tv') return;
      const f = fp(o);
      if (it.x > f.x0 && it.x < f.x1 && it.z > f.z0 && it.z < f.z1) top = Math.max(top, f.y1);
    });
    it.elev = top;
  }
  clampItem(it);
  afterItemChange();
  renderInspector();
}
export function rotate(deg) {
  const it = getItem(S.selectedId);
  if (!it || isWall(it)) return;
  if (isLocked(it)) {
    lockedHint(it);
    return;
  }
  checkpoint();
  if (!turnTogether(room(), it, deg)) {
    toast('Not enough room to turn the group here. Move it away from the wall first.');
    return;
  }
  afterItemChange();
}
export function duplicate() {
  const it = getItem(S.selectedId);
  if (!it) return;
  checkpoint();
  const all = members(it),
    gid = all.length > 1 ? uid() : null,
    copies = all.map((o) => {
      const c = Object.assign({}, o, { id: uid() });
      delete c.locked;
      delete c.group;
      if (gid) c.group = gid;
      return c;
    });
  room().items.push(...copies);
  moveTogether(room(), copies[0], 0.3, 0.3);
  syncItems();
  select(copies[all.indexOf(it)].id);
  updateChip();
  save();
  toast(
    gid
      ? `Duplicated the group (${copies.length} pieces). The copies are unlocked.`
      : 'Duplicated. The copy is unlocked.',
    UNDO,
  );
}
export function removeSel() {
  const it = getItem(S.selectedId);
  if (!it) return;
  if (isLocked(it)) {
    toast('Unlock it first to remove it');
    return;
  }
  const all = members(it);
  checkpoint();
  room().items = room().items.filter((i) => !all.includes(i));
  S.selectedId = null;
  syncItems();
  select(null);
  updateChip();
  save();
  toast(all.length > 1 ? `Removed the group (${all.length} pieces)` : `Removed the ${lbl(it)}`, UNDO);
}

$('#roomPanel').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const r = room();
  if (b.dataset.ptarget) {
    S.paintTarget = b.dataset.ptarget;
    renderRoomPanel();
  } else if (b.dataset.shape) {
    const k = b.dataset.shape;
    if (k === shapeKind(r)) return;
    checkpoint();
    r.shape =
      k === 'rect'
        ? null
        : Object.assign(
            { kind: k, corner: (r.shape && r.shape.corner) || 'fr' },
            k === 'cut'
              ? { size: 0.8 }
              : k === 'l'
                ? { w: Math.round((r.w / 2) * 10) / 10, d: Math.round((r.l / 2) * 10) / 10 }
                : {},
          );
    S.paintTarget = 'all';
    rebuildAll();
  } else if (b.dataset.scorner) {
    if (!r.shape || r.shape.corner === b.dataset.scorner) return;
    checkpoint();
    r.shape.corner = b.dataset.scorner;
    rebuildAll();
  } else if (b.dataset.wall) setPaint({ wall: b.dataset.wall });
  else if (b.dataset.lower) setPaint({ lower: b.dataset.lower });
  else if (b.dataset.tone) {
    const cur = paintNow(r);
    if ((b.dataset.tone === 'two') === !!cur.lower) return;
    setPaint({ lower: b.dataset.tone === 'two' ? '#' + shade(cur.wall, -0.18).getHexString() : null });
  } else if (b.dataset.act === 'paint-reset') {
    checkpoint();
    delete r.paints[S.paintTarget];
    buildRoom();
    renderRoomPanel();
    applyTheme();
    save();
  } else if (b.dataset.floor) {
    checkpoint();
    r.floor = b.dataset.floor;
    r.floorPattern = floorPattern(r.floor, r.floorPattern);
    buildRoom();
    renderRoomPanel();
    applyTheme();
    save();
  } else if (b.dataset.fpattern) {
    if (b.dataset.fpattern === r.floorPattern) return;
    checkpoint();
    r.floorPattern = floorPattern(r.floor, b.dataset.fpattern);
    buildRoom();
    renderRoomPanel();
    save();
  } else if (b.dataset.decor) {
    if (b.dataset.decor === r.decor) return;
    checkpoint();
    const k = b.dataset.decor;
    if (k === 'board-batten' && Math.abs(r.rail - 0.9) < 0.005) r.rail = 1.2;
    else if (r.decor === 'board-batten' && Math.abs(r.rail - 1.2) < 0.005) r.rail = 0.9;
    r.decor = k;
    buildWalls();
    renderRoomPanel();
    save();
  } else if (b.dataset.trim) {
    checkpoint();
    r.trim = b.dataset.trim;
    buildWalls();
    renderRoomPanel();
    save();
  }
});

$('#roomPanel').addEventListener('change', (e) => {
  const r = room(),
    t = e.target;
  if (t.id === 'r-name') {
    checkpoint();
    r.name = t.value.trim() || 'My room';
    renderTabs();
    save();
    return;
  }
  if (t.id === 'space-name') {
    setSpaceName(t.value);
    return;
  }
  if (t.id === 'paintSel') {
    S.paintTarget = t.value;
    renderRoomPanel();
    return;
  }
  if (t.id === 'r-wallc') {
    setPaint({ wall: t.value });
    return;
  }
  if (t.id === 'r-lowerc') {
    setPaint({ lower: t.value });
    return;
  }
  if (t.id === 'r-split') {
    const v = parseFloat(t.value);
    if (!isFinite(v)) {
      t.value = toUnit(r.split || 1);
      return;
    }
    checkpoint();
    r.split = clamp(fromUnit(v), 0.3, r.h - 0.3);
    t.value = toUnit(r.split);
    buildWalls();
    save();
    return;
  }
  if (t.id === 'r-trimc') {
    checkpoint();
    r.trim = t.value;
    buildWalls();
    renderRoomPanel();
    save();
    return;
  }
  if (t.id === 'r-crown') {
    checkpoint();
    r.crown = t.checked;
    buildWalls();
    save();
    return;
  }
  if ((t.id === 'r-cut' || t.id === 'r-nw' || t.id === 'r-nd') && r.shape) {
    const v = parseFloat(t.value);
    if (!isFinite(v) || v <= 0) {
      renderRoomPanel();
      return;
    }
    checkpoint();
    r.shape[{ 'r-cut': 'size', 'r-nw': 'w', 'r-nd': 'd' }[t.id]] = fromUnit(v);
    rebuildAll();
    return;
  }
  if (t.id === 'r-rail') {
    const v = parseFloat(t.value);
    if (!isFinite(v)) {
      t.value = toUnit(r.rail);
      return;
    }
    checkpoint();
    r.rail = clamp(fromUnit(v), 0.3, r.h - 0.3);
    t.value = toUnit(r.rail);
    buildWalls();
    save();
    return;
  }
  const map = { 'r-w': 'w', 'r-l': 'l', 'r-h': 'h' };
  if (map[t.id]) {
    const v = parseFloat(t.value);
    if (!isFinite(v)) {
      t.value = toUnit(r[map[t.id]]);
      return;
    }
    checkpoint();
    r[map[t.id]] = clamp(fromUnit(v), map[t.id] === 'h' ? 2 : 1, map[t.id] === 'h' ? 6 : 30);
    rebuildAll();
    goView(S.view, 400);
  }
});
$('#catSearch').addEventListener('input', filterCatalog);
$('#catalog').addEventListener('click', (e) => {
  const toggle = e.target.closest('.cat-toggle');
  if (toggle) {
    if ($('#catSearch').value.trim()) return;
    const g = toggle.closest('.cat-group').dataset.catgroup;
    S.catCollapsed.has(g) ? S.catCollapsed.delete(g) : S.catCollapsed.add(g);
    try {
      localStorage.setItem(CAT_COLLAPSED_KEY, JSON.stringify([...S.catCollapsed]));
    } catch {}
    filterCatalog();
    return;
  }
  const m = e.target.closest('[data-tvmount]');
  if (m) {
    S.tvMountPref = m.dataset.tvmount;
    document
      .querySelectorAll('[data-tvmount]')
      .forEach((x) => x.setAttribute('aria-pressed', String(x === m)));
    return;
  }
  const b = e.target.closest('[data-add]');
  if (!b) return;
  addItem(b.dataset.add, b.dataset.size ? { size: +b.dataset.size, mount: S.tvMountPref } : null);
});
$('#itemList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sel]');
  if (!b) return;
  if (pickSelection(b.dataset.sel, e.shiftKey)) return;
  const it = getItem(b.dataset.sel);
  if (it) focusItem(it);
});
$('#checksBtn').addEventListener('click', () => {
  if (!S.problems.length) return;
  $('#messenger').hidden ? openMessenger() : closeMessenger();
});
$('#checksList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-check]');
  if (!b) return;
  const it = getItem(b.dataset.check);
  if (!it) return;
  closeMessenger();
  select(it.id);
  focusItem(it);
});
$('#inspector').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const it = getItem(S.selectedId);
  if (!it) return;
  if (
    isLocked(it) &&
    b.matches(
      '[data-rot],[data-tvsize],[data-treeheight],[data-rugborder],[data-bedsize],[data-mount],[data-dstyle],[data-sstyle],[data-chaise],[data-act=fitspot]',
    )
  ) {
    lockedHint(it);
    return;
  }
  if (b.dataset.act === 'lock') {
    toggleLock(it);
    return;
  }
  if (b.dataset.act === 'group') {
    S.groupPick = it.id;
    const text = `Tap another piece to group it with “${itemLabel(it)}”. Esc to cancel`;
    showHint(text);
    renderInspector();
    if (phone.matches) setSheet('piece', 'peek');
    toast(text, null, 6000);
    return;
  }
  if (b.dataset.act === 'ungroup') {
    checkpoint();
    members(it).forEach((o) => delete o.group);
    afterItemChange();
    renderInspector();
    toast('Ungrouped. Each piece now moves on its own.', UNDO);
    return;
  }
  if (b.dataset.rot) rotate(+b.dataset.rot);
  else if (b.dataset.treeheight && it.type === 'xmastree') {
    checkpoint();
    it.h = +b.dataset.treeheight / 100;
    it.w = it.d = Math.round(it.h * 0.6 * 100) / 100;
    clampItem(it);
    afterItemChange();
    renderInspector();
    toast(`Tree height set to ${fmt(it.h)}`, UNDO);
  } else if (b.dataset.lights && it.type === 'xmastree') {
    checkpoint();
    it.lights = b.dataset.lights !== 'off';
    afterItemChange();
    renderInspector();
  } else if (b.dataset.treedecor && it.type === 'xmastree') {
    if ((it.decor || 'none') === b.dataset.treedecor) return;
    checkpoint();
    if (b.dataset.treedecor === 'none') delete it.decor;
    else it.decor = b.dataset.treedecor;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.baublecolors && it.type === 'xmastree') {
    if ((it.baubleColors || 'red-gold') === b.dataset.baublecolors) return;
    checkpoint();
    if (b.dataset.baublecolors === 'red-gold') delete it.baubleColors;
    else it.baubleColors = b.dataset.baublecolors;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.tvsize) {
    if (+b.dataset.tvsize === it.size) return;
    checkpoint();
    setTv(it, +b.dataset.tvsize, it.mount || 'stand');
  } else if (b.dataset.rugborder != null && it.type === 'rug') {
    const bd = +b.dataset.rugborder;
    checkpoint();
    Object.assign(it, roomRugSpec(room(), bd));
    it.roomRug = bd;
    clampItem(it);
    placeMesh(it);
    afterItemChange();
    renderInspector();
    toast(
      bd === 0
        ? `The rug now covers the whole floor: ${fmt(it.w)} × ${fmt(it.d)}`
        : `The rug now fills the room with a ${fmt(bd)} border: ${fmt(it.w)} × ${fmt(it.d)}`,
      UNDO,
    );
  } else if (b.dataset.bedsize) {
    const bs = bedSpec(b.dataset.bedsize);
    if (!bs || (it.bedSize === bs.key && it.type === bs.type)) return;
    checkpoint();
    if (it.type !== bs.type) {
      it.type = bs.type;
      it.h = CATALOG[bs.type].h;
    }
    Object.assign(it, { bedSize: bs.key, w: bs.w, d: bs.d });
    clampItem(it);
    afterItemChange();
    renderInspector();
    toast(`Now a ${bs.label} bed: the frame is ${fmt(bs.w)} × ${fmt(bs.d)}`, UNDO);
  } else if (b.dataset.mount) {
    if (b.dataset.mount === (it.mount || 'stand')) return;
    checkpoint();
    setTv(it, it.size || 55, b.dataset.mount);
    toast(b.dataset.mount === 'wall' ? 'Mounted on the nearest wall' : 'Standing on the furniture below it');
  } else if (b.dataset.act === 'fitspot') {
    if (members(it).length > 1) {
      toast('Ungroup these pieces before finding a spot for one piece');
      return;
    }
    checkpoint();
    const spot = freeSpot(it);
    clampItem(it);
    placeMesh(it);
    afterItemChange();
    computeDims();
    updateClearance();
    focusItem(it);
    toast(fitSpotMessage(it, spot.turned), UNDO);
  } else if (b.dataset.dswing) {
    const v = b.dataset.dswing === 'out' ? 'out' : undefined;
    if (v === it.swing) return;
    checkpoint();
    it.swing = v;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.dhinge) {
    const v = b.dataset.dhinge === 'right' ? 'right' : undefined;
    if (v === it.hinge) return;
    checkpoint();
    it.hinge = v;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.dstyle) {
    const v = b.dataset.dstyle === 'hinged' ? undefined : b.dataset.dstyle;
    if (v === it.style) return;
    checkpoint();
    if (Math.abs(it.w - 0.85) < 0.001 && (v === 'sliding' || v === 'double'))
      it.w = v === 'sliding' ? 1.8 : 1.5;
    it.style = v;
    if (v) delete it.hinge;
    if (v === 'sliding' || v === 'bifold') delete it.swing;
    afterItemChange();
    buildWalls();
    renderInspector();
  } else if (b.dataset.glass) {
    const v = b.dataset.glass === 'none' ? undefined : b.dataset.glass;
    if (v === it.glass) return;
    checkpoint();
    it.glass = v;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.curtain) {
    const v = b.dataset.curtain === 'none' ? undefined : b.dataset.curtain;
    if (v === it.curtain) return;
    checkpoint();
    it.curtain = v;
    if (v && !it.curtainColor) it.curtainColor = '#55585b';
    afterItemChange();
    renderInspector();
  } else if (b.dataset.ccolor) {
    checkpoint();
    it.curtainColor = b.dataset.ccolor;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.pose) {
    if (b.dataset.pose === (it.pose || 'stand')) return;
    checkpoint();
    it.pose = b.dataset.pose;
    if (it.pose === 'walk' && !it.walk) it.walk = 1.5;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.skin) {
    checkpoint();
    it.skin = b.dataset.skin;
    afterItemChange();
    document
      .querySelectorAll('#inspector [data-skin]')
      .forEach((s) => s.setAttribute('aria-pressed', String(s === b)));
  } else if (b.dataset.sstyle) {
    if (b.dataset.sstyle === (it.style || 'chaise')) return;
    checkpoint();
    it.style = b.dataset.sstyle;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.chaise) {
    if (b.dataset.chaise === (it.chaise || 'left')) return;
    checkpoint();
    it.chaise = b.dataset.chaise;
    afterItemChange();
    renderInspector();
  } else if (b.dataset.color) {
    checkpoint();
    it.color = b.dataset.color;
    afterItemChange();
    document
      .querySelectorAll('#inspector [data-color]')
      .forEach((s) => s.setAttribute('aria-pressed', String(s === b)));
  } else if (b.dataset.act === 'dup') duplicate();
  else if (b.dataset.act === 'del') removeSel();
});
$('#inspector').addEventListener('change', (e) => {
  const it = getItem(S.selectedId),
    t = e.target;
  if (!it) return;
  if (isLocked(it) && (t.type === 'number' || t.id === 'f-type' || t.id === 'f-recline')) {
    lockedHint(it);
    renderInspector();
    return;
  }
  if (t.id === 'f-type') {
    changeType(it, t.value);
    return;
  }
  if (t.id === 'f-recline') {
    const v = t.value === 'none' ? undefined : t.value;
    if (v === it.recline) return;
    checkpoint();
    if (v) it.recline = v;
    else delete it.recline;
    afterItemChange();
    renderInspector();
    return;
  }
  if (t.id === 'f-reclineDepth' || t.id === 'f-wallGap') {
    const k = t.id.slice(2),
      v = parseFloat(t.value),
      was = sectRecline(it)[k === 'wallGap' ? 'gap' : 'depth'];
    if (!isFinite(v)) {
      t.value = toUnit(was);
      return;
    }
    const next = clamp(fromUnit(v), k === 'wallGap' ? 0 : 0.3, k === 'wallGap' ? 0.8 : 1);
    if (Math.abs(next - was) < 1e-8) {
      t.value = toUnit(was);
      return;
    }
    checkpoint();
    it[k] = next;
    afterItemChange();
    renderInspector();
    return;
  }
  if (t.id === 'f-name') {
    const v = t.value.trim().slice(0, 60),
      was = it.name || '';
    if (v === was) return;
    checkpoint();
    if (v) it.name = v;
    else delete it.name;
    afterItemChange();
    renderInspector();
    return;
  }
  if (t.id === 'f-color') {
    checkpoint();
    it.color = t.value;
    afterItemChange();
    return;
  }
  if (t.id === 'f-ccolor') {
    checkpoint();
    it.curtainColor = t.value;
    afterItemChange();
    renderInspector();
    return;
  }
  if (t.id === 'f-walk') {
    const v = parseFloat(t.value);
    if (!isFinite(v) || v <= 0) {
      t.value = toUnit(it.walk || 1.5);
      return;
    }
    checkpoint();
    it.walk = clamp(fromUnit(v), 0.3, 12);
    afterItemChange();
    t.value = toUnit(it.walk);
    return;
  }
  if (t.id === 'f-h' && isPerson(it)) {
    const v = parseFloat(t.value);
    if (!isFinite(v) || v <= 0) {
      t.value = toUnit(it.h);
      return;
    }
    checkpoint();
    it.h = clamp(fromUnit(v), 0.5, 2.4);
    Object.assign(it, personSize(it.h));
    clampItem(it);
    afterItemChange();
    t.value = toUnit(it.h);
    return;
  }
  const map = { 'f-w': 'w', 'f-d': 'd', 'f-h': 'h', 'f-e': 'elev', 'f-md': 'md', 'f-cw': 'cw' },
    k = map[t.id];
  if (!k) return;
  const v = parseFloat(t.value);
  if (!isFinite(v) || v < 0 || (k !== 'elev' && v === 0)) {
    t.value = toUnit(it[k] || 0);
    return;
  }
  checkpoint();
  if (isBed(it) && (k === 'w' || k === 'd')) delete it.bedSize;
  if (it.type === 'rug' && (k === 'w' || k === 'd')) delete it.roomRug;
  it[k] = Math.min(fromUnit(v), k === 'elev' ? room().h : Math.max(room().w, room().l, room().h));
  clampItem(it);

  afterItemChange();
  t.value = toUnit(it[k] || 0);
});
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
document.querySelectorAll('[data-unit]').forEach((b) =>
  b.addEventListener('click', () => {
    store.unit = b.dataset.unit;
    buildRoom();
    applyTheme();
    computeDims();
    renderUnits();
    renderRoomPanel();
    renderCatalogDims();
    renderItemList();
    renderInspector();
    updateChip();
    save();
  }),
);
document
  .querySelectorAll('[data-view]')
  .forEach((b) => b.addEventListener('click', () => goView(b.dataset.view)));
document.querySelectorAll('[data-walls]').forEach((b) =>
  b.addEventListener('click', () => {
    S.wallMode = b.dataset.walls;
    renderWalls();
    closeMenus();
  }),
);
$('#snapBtn').addEventListener('click', () => {
  S.snapOn = !S.snapOn;
  renderWalls();
  closeMenus();
  toast(S.snapOn ? 'Snapping on' : 'Snapping off. Pieces move freely');
});

export function setPreview(on) {
  const active = !!on,
    btn = $('#previewBtn');
  document.body.classList.toggle('preview', active);
  if (btn) {
    btn.setAttribute('aria-pressed', String(active));
    const lbl = btn.querySelector('.lbl');
    if (lbl) lbl.textContent = active ? 'Exit preview' : 'Preview';
    btn.title = active ? 'Exit preview (Esc)' : 'Expand the room to fill the window';
  }
  document.querySelectorAll('header.top,.left,.right,#tabbar,#messenger').forEach((el) => {
    if (active) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  });
  if (active) closeMenus();
  resize();
}
const previewOn = () => document.body.classList.contains('preview');
$('#previewBtn').addEventListener('click', () => setPreview(!previewOn()));

document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;

  if (e.key === 'Escape' && S.groupPick) {
    cancelGroup();
    return;
  }
  if (e.key === 'Escape' && S.photo) {
    hooks.exitPhoto();
    return;
  }
  if (e.key === 'Escape' && !$('#messenger').hidden) {
    closeMessenger();
    return;
  }
  if (e.key === 'Escape' && anyMenuOpen()) {
    closeMenus();
    return;
  }
  if (e.key === 'Escape' && previewOn()) {
    setPreview(false);
    return;
  }
  if (anyMenuOpen()) return;
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;

  if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    redo();
    return;
  }
  if (mod && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
    return;
  }
  if (e.key === 'Escape' && phone.matches && document.body.dataset.sheet && !S.selectedId) {
    setSheet('');
    return;
  }
  const it = getItem(S.selectedId);
  if (!it) return;
  if (mod && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    duplicate();
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    removeSel();
    return;
  }
  if (e.key === 'Escape') {
    select(null);
    return;
  }
  if (e.key === 'r' || e.key === 'R') {
    rotate(e.shiftKey ? -90 : 90);
    return;
  }
  const st = (e.shiftKey ? 5 : 1) * (isIn() ? 0.0254 : 0.01),
    mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
  if (mv) {
    e.preventDefault();
    if (isLocked(it)) {
      lockedHint(it);
      return;
    }
    checkpoint();
    moveTogether(room(), it, ...mv);
    afterItemChange();
  }
});

$('#saveFileBtn').addEventListener('click', () => {
  closeMenus();
  const space = spaceToFile();
  const blob = new Blob([JSON.stringify(space, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `fitwright-${spaceFileSlug(space.name)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  wrightSaved();
  toast('Saved the space to a file');
});
$('#loadFileBtn').addEventListener('click', () => {
  closeMenus();
  $('#loadFileInput').click();
});
const wizardOpenFileBtn = $('#wizardOpenFileBtn');
if (wizardOpenFileBtn)
  wizardOpenFileBtn.addEventListener('click', () => {
    $('#loadFileInput').click();
  });
$('#loadFileInput').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (!raw || typeof raw !== 'object') throw new Error('That file is not a space or room');
    const space = isFitRoom(raw)
      ? normalizeSpace({
          name: file.name.replace(/\.json$/i, '') || 'My space',
          current: 0,
          rooms: [{ name: 'My room', fit: raw }],
        })
      : normalizeSpace(raw);
    checkpoint();
    S.selectedId = null;
    setSpace(space);
    hooks.rebuildAll();
    goView(S.view, 0);
    closeWizard();
    save();
    toast(`Opened ${store.spaceName} (${store.rooms.length} room${store.rooms.length === 1 ? '' : 's'})`, UNDO);
  } catch (err) {
    toast(`Could not open that file: ${err.message}`);
  }
});
$('#roomMenu').addEventListener('click', (e) => {
  const remove = e.target.closest('[data-room-remove]');
  if (remove) {
    e.stopPropagation();
    const i = Number(remove.dataset.roomRemove);
    const name = store.rooms[i] ? store.rooms[i].name : 'room';
    if (removeRoom(i)) {
      goView(S.view, 0);
      closeMenus();
      toast(`Removed ${name}`, UNDO);
    }
    return;
  }
  const dup = e.target.closest('[data-room-dup]');
  if (dup) {
    e.stopPropagation();
    const i = Number(dup.dataset.roomDup);
    const idx = duplicateRoom(i);
    if (idx >= 0) {
      goView(S.view, 0);
      closeMenus();
      toast(`Duplicated as ${store.rooms[idx].name}`, UNDO);
    }
    return;
  }
  const item = e.target.closest('[data-room-index]');
  if (item) {
    const i = Number(item.dataset.roomIndex);
    if (switchRoom(i)) goView(S.view, 0);
    closeMenus();
    return;
  }
  if (e.target.closest('#addRoomBtn')) {
    closeMenus();
    openWizard('add');
    return;
  }
  if (e.target.closest('#newSpaceBtn')) {
    closeMenus();
    openWizard('new');
  }
});

const MENUS = [
  ['#wallsBtn', '#wallsMenu'],
  ['#roomBtn', '#roomMenu'],
]
  .filter(([b, m]) => $(b) && $(m))
  .map(([b, m]) => ({ b: $(b), m: $(m) }));
export function closeMenus() {
  MENUS.forEach(({ b, m }) => {
    m.hidden = true;
    b.setAttribute('aria-expanded', 'false');
  });
}
function anyMenuOpen() {
  return MENUS.some(({ m }) => !m.hidden);
}
function menuItems(m) {
  return [...m.querySelectorAll('button:not([disabled]):not([hidden])')].filter((el) => !el.closest('[hidden]'));
}
MENUS.forEach(({ b, m }) => {
  b.addEventListener('click', () => {
    const open = m.hidden;
    closeMenus();
    if (open) {
      m.hidden = false;
      b.setAttribute('aria-expanded', 'true');
      const f = menuItems(m)[0];
      if (f) f.focus();
    }
  });
  b.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && m.hidden) {
      e.preventDefault();
      b.click();
    }
  });
  m.addEventListener('keydown', (e) => {
    const items = menuItems(m);
    const i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      if (items[next]) items[next].focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const t = e.key === 'Home' ? items[0] : items.at(-1);
      if (t) t.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeMenus();
      b.focus();
    } else if (e.key === 'Tab') {
      closeMenus();
    }
  });
});
document.addEventListener('pointerdown', (e) => {
  if (anyMenuOpen() && !e.target.closest('.menu-wrap')) closeMenus();
});
