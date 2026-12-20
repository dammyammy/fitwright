// Room-derived geometry and wall-paint helpers. Pure functions of a room plus three.js; no scene state.
import { T } from './mesh-util.js';
import { isHex, clamp, outline, wallsOf, wallByKey, insideRoom } from '../../src/plan-core.js';
import { room } from './state.js';

export function wallName(key, r) {
  const w = wallByKey(r || room(), key);
  return w ? w.name : '';
}
export function roomArea(r) {
  const p = outline(r);
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i],
      [x2, z2] = p[(i + 1) % p.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a) / 2;
}
// The outline grown outwards by d, with mitred corners: for the base slab and the ceiling.
export function grownOutline(r, d) {
  const p = outline(r),
    ws = wallsOf(r),
    n = p.length;
  return p.map((pt, i) => {
    const w1 = ws[(i - 1 + n) % n],
      w2 = ws[i],
      dot = w1.nx * w2.nx + w1.nz * w2.nz,
      k = d / Math.max(0.2, 1 + dot);
    return [pt[0] - (w1.nx + w2.nx) * k, pt[1] - (w1.nz + w2.nz) * k];
  });
}
// A flat horizontal slab in the shape of a list of points (x, z), from height y to y + depth.
export function outlineSlab(pts, depth, m, y, round = 0) {
  const sh = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
  const g = new T.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: round > 0,
    bevelThickness: round,
    bevelSize: round,
    bevelSegments: 3,
  });
  const me = new T.Mesh(g, m);
  me.rotation.x = -Math.PI / 2;
  me.position.y = y;
  me.receiveShadow = true;
  return me;
}
// A point inside the room near its front-left, for standing inside.
export function insidePoint(r, inset) {
  const p = outline(r),
    cx = p.reduce((a, q) => a + q[0], 0) / p.length,
    cz = p.reduce((a, q) => a + q[1], 0) / p.length,
    v = p.reduce((a, q) => (-q[0] + q[1] > -a[0] + a[1] ? q : a), p[0]);
  const dx = cx - v[0],
    dz = cz - v[1],
    d = Math.hypot(dx, dz) || 1,
    x = v[0] + (dx / d) * inset,
    z = v[1] + (dz / d) * inset;
  return insideRoom(r, x, z) ? [x, z, cx, cz] : [cx, cz, cx, cz];
}

/* Wall paint: one colour or two (top and bottom), for all walls or for one wall on its own.
   A wall's own paint lives in r.paints[side] = {wall, lower}; lower null means one colour. */
export const paintOf = (r, side) => {
  const o = r.paints && r.paints[side];
  return o && isHex(o.wall)
    ? { wall: o.wall, lower: o.lower || null }
    : { wall: r.wall, lower: r.lower || null };
};
export const paintSplit = (r) =>
  r.decor !== 'none' ? clamp(r.rail || 0.9, 0.3, r.h - 0.3) : clamp(r.split || 1, 0.3, r.h - 0.3);
