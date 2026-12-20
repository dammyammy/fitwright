// Placing items in the scene and keeping them in sync with the room: mesh rebuild, walls, AO and fit checks.
import { DEG, along, wallByKey, clampToRoom, checkRoom } from '../../src/plan-core.js';
import { T } from './mesh-util.js';
import { CATALOG } from './builders.js';
import { room, S, hooks, store } from './state.js';
import { itemsGroup, meshes, buildWalls, drawAO, dispose, invalidate, rugUV } from './stage.js';

/* ---------- item placement ----------
   The floor a piece covers (fp, localRect, parts) and keeping it in the room are in plan-core.js. */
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

/* ---------- checks ---------- */
// Each problem is recorded on every piece involved (warnings, for the inspector), and once in `problems` for the list of
// things to fix, with the piece to move first. Each message also has a level ('no' or 'trade', in levels). The checks
// themselves are checkRoom in plan-core.js.
export function computeWarnings() {
  const w = checkRoom(room(), store.unit);
  S.warnings = w.warnings;
  S.levels = w.levels;
  S.problems = w.problems;
}
