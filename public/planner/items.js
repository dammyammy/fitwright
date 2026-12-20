import { DEG, along, wallByKey, clampToRoom, checkRoom } from '../../src/plan-core.js';
import { roomIssues } from '../../src/geometry.js';
import { T } from './mesh-util.js';
import { CATALOG } from './builders.js';
import { room, S, hooks, store, toFit } from './state.js';
import { itemsGroup, meshes, buildWalls, drawAO, dispose, invalidate, rugUV } from './stage.js';

export function clampItem(it) {
  clampToRoom(room(), it);
}
export function placeMesh(it, opts) {
  const o = meshes.get(it.id);
  if (!o) return;
  let ox = 0,
    oz = 0;
  if (
    it.type === 'window' &&
    room().items.some(
      (d) =>
        d.type === 'door' &&
        d.side === it.side &&
        Math.abs(
          along(wallByKey(room(), it.side), d.x, d.z) - along(wallByKey(room(), it.side), it.x, it.z),
        ) <
          (d.w + it.w) / 2 &&
        (it.elev || 0) < d.h,
    )
  ) {
    const w = wallByKey(room(), it.side);
    ox = w.nx * 0.03;
    oz = w.nz * 0.03;
  }
  o.g.position.set(it.x + ox, it.elev || 0, it.z + oz);
  o.g.rotation.y = it.rot * DEG;
  if (it.type === 'rug') rugUV(o);
  invalidate(true, opts);
}
const sig = (it) =>
  [
    it.type,
    it.w,
    it.d,
    it.h,
    it.color,
    it.pose,
    it.skin,
    it.walk,
    it.mount,
    it.chaise,
    it.style,
    it.md,
    it.cw,
    it.recline,
    it.reclineDepth,
    it.wallGap,
    it.curtain,
    it.curtainColor,
    it.swing,
    it.hinge,
    it.glass,
    it.lights,
    it.decor,
    it.baubleColors,
  ].join('|');
export function syncItems() {
  const r = room(),
    ids = new Set(r.items.filter((i) => !i.opaque).map((i) => i.id));
  for (const [id, o] of meshes) {
    if (!ids.has(id)) {
      itemsGroup.remove(o.g);
      dispose(o.g);
      meshes.delete(id);
    }
  }
  r.items.forEach((it) => {
    if (it.opaque) return;
    let o = meshes.get(it.id);
    const s = sig(it);
    if (!o || o.sig !== s) {
      if (o) {
        itemsGroup.remove(o.g);
        dispose(o.g);
      }
      const g = new T.Group();
      g.userData.id = it.id;
      CATALOG[it.type].build(g, it);
      itemsGroup.add(g);
      o = { g, sig: s };
      meshes.set(it.id, o);
    }
    clampItem(it);
  });
  buildWalls();
  r.items.forEach(placeMesh);
  drawAO();
  computeWarnings();
  hooks.updateSelHelper();
  invalidate(true);
}

const PLANNER_ONLY = new Set([
  'wallcab_overlap',
  'tv_float',
  'tv_wide',
  'window_cover',
  'sliding_block',
  'opening_block',
  'curtain_press',
  'oversized',
  'outside_shape',
  'recliner_foot',
  'recliner_wall',
  'sectional_recline',
]);

export function computeWarnings() {
  const g = roomIssues(toFit()),
    warnings = {},
    levels = {},
    add = (id, text, lv) => {
      const list = (warnings[id] = warnings[id] || []);
      if (list.includes(text)) return;
      list.push(text);
      levels[id + '|' + text] = lv;
    };
  for (const i of g.issues) {
    const lv = i.level === 'error' ? 'no' : 'trade';
    for (const id of i.items) add(id, i.message, lv);
  }
  const c = checkRoom(room(), store.unit);
  for (const [id, list] of Object.entries(c.warnings))
    for (const text of list) {
      const code = c.codes[id + '|' + text];
      if (PLANNER_ONLY.has(code)) add(id, text, c.levels[id + '|' + text] || 'trade');
    }
  S.warnings = warnings;
  S.levels = levels;
  S.problems = g.issues.map((i) => ({ ids: i.items, text: i.message, level: i.level }));
}
