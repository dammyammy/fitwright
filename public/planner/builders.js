// Furniture builders: one three.js builder per catalogue type, plus people rigs, poses and catalog icons.
// Builders draw at the floor origin with the front facing +z; placement and fit rules stay in plan-core.js.
import {
  T,
  lin,
  ENV_I,
  WOOD,
  FABRIC,
  PAINTED,
  METAL,
  mat,
  shade,
  B,
  RB,
  noBounds,
  noPick,
  C,
  corners,
  BOOKS,
  sharedTex,
  RUG_TEX,
  WEAVE_TEX,
  GRAIN_TEX,
  SOFT_TEX,
  FADE_TEX,
  GLOW_TEX,
  mulberry,
  hashStr,
} from './mesh-util.js';
import {
  CATALOG_SPECS,
  TREE_SHAPE,
  TREE_PALETTES,
  isPerson,
  bifoldLeaves,
  doorReach,
  sectMain,
  sectChaise,
  sectSide,
  sectAngled,
  sectOutline,
  sectRecline,
  sectReclineZones,
  clamp,
} from '../../src/plan-core.js';
import { outlineSlab } from './room-geo.js';

// The rug builder samples the floor contact map, created by stage.js after this module loads.
let rugAO = null;
export function setRugAO(tex) {
  rugAO = tex;
}

/* ---------- furniture builders (origin = floor centre, front faces +z) ---------- */
function bSofa(g, it, seats) {
  const { w, d, h } = it;
  const m = mat(it.color, FABRIC),
    soft = mat(shade(it.color, 0.04), FABRIC),
    leg = mat('#3b3029', WOOD);
  const lh = 0.08,
    a = Math.min(0.2, w * 0.14),
    baseH = Math.min(0.28, h * 0.34),
    top = lh + baseH;
  corners(w, d, 0.07).forEach(([x, z]) => C(g, 0.02, 0.013, lh, leg, x, 0, z, 10));
  RB(g, w - 0.02, baseH, d - 0.03, m, 0, lh, 0.005, 0.03);
  RB(g, w - 2 * a + 0.04, h - lh, 0.18, m, 0, lh, -d / 2 + 0.095, 0.04);
  const ah = Math.max(baseH + 0.1, h * 0.68 - lh);
  [-1, 1].forEach((s) => RB(g, a, ah, d, m, s * (w / 2 - a / 2), lh, 0, 0.05));
  const iw = w - 2 * a,
    n = seats || Math.max(1, Math.round(iw / 0.62)),
    cw = iw / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + a + cw * (i + 0.5);
    RB(g, cw - 0.012, 0.13, d - 0.34, soft, x, top, 0.15, 0.05);
    const bc = RB(
      g,
      cw - 0.03,
      Math.max(0.12, h - top - 0.14),
      0.15,
      soft,
      x,
      top + 0.1,
      -d / 2 + 0.27,
      0.06,
    );
    bc.rotation.x = -0.14;
  }
}
function bChair(g, it) {
  const m = mat(it.color, WOOD),
    leg = mat(shade(it.color, -0.15), WOOD);
  corners(it.w, it.d, 0.04).forEach(([x, z]) => C(g, 0.017, 0.012, 0.41, leg, x, 0, z, 10));
  RB(g, it.w, 0.045, it.d, m, 0, 0.41, 0, 0.012);
  const bk = RB(g, it.w - 0.02, it.h - 0.46, 0.035, m, 0, 0.455, -it.d / 2 + 0.025, 0.012);
  bk.rotation.x = -0.08;
}
function bTable(g, it, round) {
  const top = mat(it.color, WOOD),
    leg = mat(shade(it.color, -0.12), WOOD),
    t = 0.035;
  if (round) {
    const tp = C(g, 0.5, 0.5, t, top, 0, it.h - t, 0, 40);
    tp.scale.set(it.w, 1, it.d);
    C(g, 0.025, 0.025, it.h - t, leg, 0, 0, 0, 12);
    const bs = C(g, 0.5, 0.5, 0.02, leg, 0, 0, 0, 28);
    bs.scale.set(it.w * 0.55, 1, it.d * 0.55);
    return;
  }
  RB(g, it.w, t, it.d, top, 0, it.h - t, 0, 0.01);
  corners(it.w, it.d, 0.09).forEach(([x, z]) => C(g, 0.024, 0.017, it.h - t, leg, x, 0, z, 10));
  if (it.h < 0.5) RB(g, it.w - 0.2, 0.02, it.d - 0.2, top, 0, 0.1, 0, 0.006);
}
function bDesk(g, it) {
  bTable(g, it);
  const pw = Math.min(0.42, it.w * 0.35),
    dark = mat(shade(it.color, -0.2));
  B(g, pw, it.h - 0.035, it.d - 0.04, mat(shade(it.color, -0.04)), it.w / 2 - pw / 2 - 0.02, 0, 0);
  [1, 2].forEach((r) =>
    B(
      g,
      pw - 0.03,
      0.006,
      0.004,
      dark,
      it.w / 2 - pw / 2 - 0.02,
      ((it.h - 0.035) * r) / 3,
      it.d / 2 - 0.018,
      false,
    ),
  );
}
function bBed(g, it) {
  const { w, d, h } = it;
  const wood = mat('#8a6a4c', WOOD),
    white = mat('#f4f2ee', FABRIC),
    c = mat(it.color, FABRIC),
    pil = mat('#e9e6df', FABRIC);
  corners(w, d, 0.06).forEach(([x, z]) => B(g, 0.06, 0.06, 0.06, wood, x, 0, z));
  RB(g, w - 0.004, 0.25, d - 0.09, wood, 0, 0.06, 0.045, 0.015);
  RB(g, w - 0.06, 0.22, d - 0.12, white, 0, 0.31, 0.04, 0.06);
  RB(g, w, h, 0.08, c, 0, 0, -d / 2 + 0.04, 0.03);
  const np = w > 1.2 ? 2 : 1,
    pw = (w - 0.2) / np;
  for (let i = 0; i < np; i++) {
    const pl = RB(g, pw - 0.08, 0.13, 0.4, pil, -w / 2 + 0.1 + pw * (i + 0.5), 0.51, -d / 2 + 0.32, 0.06);
    pl.rotation.x = -0.25;
  }
  RB(g, w - 0.02, 0.06, d * 0.62, c, 0, 0.5, d / 2 - d * 0.31 - 0.03, 0.03);
}
function bDrawers(g, it, rows, cols) {
  const m = mat(it.color, PAINTED),
    dark = mat(shade(it.color, -0.22)),
    knob = mat('#a9a196', { metalness: 0.5, roughness: 0.35 });
  const lh = 0.07,
    bh = it.h - lh,
    fz = it.d / 2 + 0.002;
  corners(it.w, it.d, 0.04).forEach(([x, z]) => B(g, 0.04, lh, 0.04, dark, x, 0, z));
  B(g, it.w, bh, it.d, m, 0, lh, 0);
  for (let r = 1; r < rows; r++)
    B(g, it.w - 0.03, 0.006, 0.004, dark, 0, lh + (bh * r) / rows - 0.003, fz, false);
  for (let c = 1; c < cols; c++)
    B(g, 0.006, bh - 0.03, 0.004, dark, -it.w / 2 + (it.w * c) / cols, lh + 0.015, fz, false);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      B(
        g,
        0.07,
        0.012,
        0.02,
        knob,
        -it.w / 2 + (it.w * (c + 0.5)) / cols,
        lh + bh * (rows === 1 ? 0.72 : (r + 0.5) / rows),
        fz + 0.01,
      );
}
function bWardrobe(g, it) {
  const m = mat(it.color, PAINTED),
    dark = mat(shade(it.color, -0.22)),
    knob = mat('#a9a196', { metalness: 0.5, roughness: 0.35 });
  const fz = it.d / 2 + 0.002;
  B(g, it.w, 0.06, it.d - 0.04, dark, 0, 0, 0);
  B(g, it.w, it.h - 0.06, it.d, m, 0, 0.06, 0);
  const n = Math.max(2, Math.round(it.w / 0.5));
  for (let i = 1; i < n; i++)
    B(g, 0.006, it.h - 0.12, 0.004, dark, -it.w / 2 + (it.w * i) / n, 0.09, fz, false);
  for (let i = 0; i < n; i++)
    B(
      g,
      0.016,
      0.22,
      0.02,
      knob,
      -it.w / 2 + (it.w * (i + (i % 2 ? 0.12 : 0.88))) / n,
      it.h * 0.48,
      fz + 0.01,
    );
}
// Kitchen fronts face +z. Dimensions include handles and worktop overhang; adjoining tops meet without overlapping.
function bKitchen(g, it, top = true) {
  const { w, d, h } = it,
    island = it.type === 'island',
    front = d / 2 - (island ? 0.23 : 0.04),
    back = -d / 2 + 0.015,
    bd = front - back,
    m = mat(it.color, island ? WOOD : PAINTED),
    dark = mat(shade(it.color, -0.23)),
    steel = mat('#8e9699', { metalness: 0.7, roughness: 0.3 });
  B(g, w - 0.04, 0.1, bd - 0.06, dark, 0, 0, (front + back) / 2 - 0.02);
  B(g, w - 0.02, h - (it.type === 'sink' ? 0.22 : 0.14), bd, m, 0, 0.1, (front + back) / 2);
  const n = Math.max(1, Math.round(w / 0.6)),
    cw = (w - 0.03) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.015 + cw * (i + 0.5);
    B(g, cw - 0.008, h - 0.155, 0.018, m, x, 0.105, front + 0.009);
    B(g, Math.min(0.14, cw * 0.5), 0.012, 0.018, steel, x, h - 0.15, front + 0.025);
  }
  if (top) B(g, w, 0.04, d, mat('#dedbd3', { roughness: 0.35 }), 0, h - 0.04, 0);
}
function bSink(g, it) {
  bKitchen(g, it, false);
  const { w, d, h } = it,
    bw = w * 0.68,
    bd = d * 0.55,
    cz = 0.025,
    top = mat('#dedbd3', { roughness: 0.35 }),
    steel = mat('#aab3b6', { metalness: 0.8, roughness: 0.23 }),
    inside = mat('#65777e', { metalness: 0.6, roughness: 0.25 });
  [-1, 1].forEach((s) => B(g, (w - bw) / 2, 0.04, d, top, (s * (w + bw)) / 4, h - 0.04, 0));
  B(g, bw, 0.04, d / 2 + cz - bd / 2, top, 0, h - 0.04, (-d / 2 + cz - bd / 2) / 2);
  B(g, bw, 0.04, d / 2 - cz - bd / 2, top, 0, h - 0.04, (d / 2 + cz + bd / 2) / 2);
  B(g, bw, 0.018, bd, inside, 0, h - 0.09, cz);
  [-1, 1].forEach((s) => {
    B(g, 0.016, 0.085, bd, steel, s * (bw / 2 - 0.008), h - 0.08, cz);
    B(g, bw, 0.085, 0.016, steel, 0, h - 0.08, cz + s * (bd / 2 - 0.008));
  });
  C(g, 0.025, 0.025, 0.004, steel, 0, h - 0.07, cz);
  const tz = -d * 0.36;
  C(g, 0.016, 0.016, 0.18, steel, 0, h, tz);
  B(g, 0.032, 0.025, 0.13, steel, 0, h + 0.155, tz + 0.05);
  C(g, 0.022, 0.022, 0.035, steel, 0.075, h, tz);
}
function bRange(g, it) {
  const { w, d, h } = it,
    steel = mat(it.color, { metalness: 0.65, roughness: 0.3 }),
    black = mat('#171d21', { roughness: 0.25 }),
    glass = mat('#26363e', { metalness: 0.35, roughness: 0.15 });
  B(g, w - 0.02, 0.08, d - 0.04, black, 0, 0, -0.01);
  B(g, w, h - 0.1, d - 0.035, steel, 0, 0.08, -0.0175);
  B(g, w, 0.025, d, black, 0, h - 0.025, 0);
  [-1, 1].forEach((x) =>
    [-1, 1].forEach((z) => {
      const r = Math.min(w, d) * (x === z ? 0.145 : 0.115);
      C(g, r, r, 0.006, steel, x * w * 0.24, h, z * d * 0.24, 32);
      C(g, r * 0.75, r * 0.75, 0.007, black, x * w * 0.24, h + 0.002, z * d * 0.24, 32);
    }),
  );
  B(g, w - 0.05, h * 0.64, 0.015, black, 0, 0.12, d / 2 - 0.025);
  B(g, w - 0.13, h * 0.4, 0.016, glass, 0, 0.21, d / 2 - 0.016);
  B(g, w - 0.13, 0.025, 0.027, steel, 0, h * 0.73, d / 2 - 0.014);
  [-0.3, -0.1, 0.1, 0.3].forEach((x) => {
    const k = C(g, 0.019, 0.019, 0.02, black, x * w, h - 0.085, d / 2 - 0.015, 16);
    k.rotation.x = Math.PI / 2;
  });
}
function bFridge(g, it) {
  const { w, d, h } = it,
    m = mat(it.color, { metalness: 0.55, roughness: 0.32 }),
    dark = mat('#394044'),
    handle = mat('#d1d5d6', { metalness: 0.8, roughness: 0.23 }),
    fz = d / 2 - 0.04;
  B(g, w - 0.025, 0.06, d - 0.05, dark, 0, 0, -0.015);
  B(g, w, h - 0.06, d - 0.06, m, 0, 0.06, -0.03);
  B(g, w - 0.012, h * 0.36 - 0.065, 0.02, m, 0, 0.06, fz - 0.01);
  B(g, w - 0.012, h * 0.64 - 0.01, 0.02, m, 0, h * 0.36 + 0.005, fz - 0.01);
  B(g, w - 0.012, 0.008, 0.012, dark, 0, h * 0.36 - 0.004, fz + 0.003);
  [
    [h * 0.16, h * 0.16],
    [h * 0.53, h * 0.22],
  ].forEach(([y, hh]) => B(g, 0.025, hh, 0.035, handle, -w * 0.35, y, fz + 0.022));
}
function bDishwasher(g, it) {
  const { w, d, h } = it,
    m = mat(it.color, { metalness: 0.55, roughness: 0.32 }),
    dark = mat('#252d32'),
    fz = d / 2 - 0.025;
  B(g, w, 0.06, d - 0.04, dark, 0, 0, -0.01);
  B(g, w, h - 0.06, d - 0.04, m, 0, 0.06, -0.02);
  B(g, w - 0.03, 0.055, 0.015, dark, 0, h - 0.085, fz);
  B(g, w * 0.58, 0.022, 0.03, m, 0, h - 0.14, fz + 0.008);
  B(g, 0.05, 0.012, 0.018, mat('#8aafbe'), w * 0.32, h - 0.063, fz + 0.01);
}
function bWallCab(g, it) {
  const { w, d, h } = it,
    m = mat(it.color, PAINTED),
    dark = mat(shade(it.color, -0.22)),
    steel = mat('#8e9699', { metalness: 0.7, roughness: 0.3 }),
    n = Math.max(1, Math.round(w / 0.6));
  B(g, w, h, d - 0.025, m, 0, 0, (d - 0.025) / 2);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / n;
    B(g, w / n - 0.008, h - 0.01, 0.018, m, x, 0.005, d - 0.016);
    B(g, Math.min(0.12, (w / n) * 0.5), 0.012, 0.018, steel, x, 0.075, d - 0.009);
  }
  B(g, w - 0.015, 0.008, 0.006, dark, 0, 0.005, d - 0.005);
}
function bStool(g, it) {
  const { w, d, h } = it,
    m = mat(it.color, WOOD),
    leg = mat('#343a3b', { metalness: 0.5, roughness: 0.4 });
  corners(w, d, 0.055).forEach(([x, z]) => B(g, 0.025, h - 0.045, 0.025, leg, x, 0, z));
  [-1, 1].forEach((s) => {
    B(g, w - 0.09, 0.018, 0.018, leg, 0, h * 0.34, s * (d / 2 - 0.055));
    B(g, 0.018, 0.018, d - 0.09, leg, s * (w / 2 - 0.055), h * 0.34, 0);
  });
  const seat = C(g, 0.5, 0.5, 0.045, m, 0, h - 0.045, 0, 32);
  seat.scale.set(w, 1, d);
}
function bShelf(g, it) {
  const m = mat(it.color, WOOD),
    t = 0.025,
    { w, d, h } = it;
  B(g, t, h, d, m, -w / 2 + t / 2, 0, 0);
  B(g, t, h, d, m, w / 2 - t / 2, 0, 0);
  B(g, w - 2 * t, h, 0.01, mat(shade(it.color, -0.08), WOOD), 0, 0, -d / 2 + 0.005);
  const n = Math.max(2, Math.round(h / 0.36)),
    step = (h - t) / n,
    rnd = mulberry(hashStr(it.id));
  for (let i = 0; i <= n; i++) B(g, w - 2 * t, t, d - 0.01, m, 0, i * step, 0.005);
  for (let i = 0; i < n; i++) {
    let x = -w / 2 + t + 0.01;
    while (x < w / 2 - t - 0.05) {
      const bw = 0.02 + rnd() * 0.035,
        bh = Math.min(step - t - 0.03, 0.17 + rnd() * 0.12);
      if (rnd() < 0.13) {
        x += 0.07;
        continue;
      }
      B(g, bw, bh, d * 0.72, BOOKS[Math.floor(rnd() * BOOKS.length)], x + bw / 2, i * step + t, 0, false);
      x += bw + 0.003;
    }
  }
}
// L-shaped sofa: a main run along the back plus a chaise at one end (left or right as you sit on it).
// md = depth of the main section, cw = width of the chaise; both optional, with typical proportions otherwise (sectMain,
// sectChaise and sectSide are in plan-core.js).
function bSectionalRecline(g, it) {
  const marks = noBounds(new T.Group());
  marks.userData.sectionalRecline = true;
  marks.visible = false;
  g.add(marks);
  sectReclineZones(it).forEach(({ foot: f }) => {
    const zone = noPick(
      new T.Mesh(
        new T.PlaneGeometry(f.w, f.d),
        new T.MeshBasicMaterial({
          color: lin('#2f5bd0'),
          transparent: true,
          opacity: 0.07,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
    zone.rotation.x = -Math.PI / 2;
    zone.position.set(f.x, 0.013, f.z);
    marks.add(zone);
    const ln = noPick(
      new T.LineSegments(
        new T.EdgesGeometry(new T.PlaneGeometry(f.w, f.d)),
        new T.LineDashedMaterial({
          color: lin('#2f5bd0'),
          dashSize: 0.06,
          gapSize: 0.05,
          transparent: true,
          opacity: 0.65,
        }),
      ),
    );
    ln.computeLineDistances();
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(f.x, 0.015, f.z);
    marks.add(ln);
  });
}
function bSectional(g, it) {
  if (it.style === 'angled') {
    bAngledSectional(g, it);
    return;
  }
  const { w, d, h } = it;
  const m = mat(it.color, FABRIC),
    soft = mat(shade(it.color, 0.04), FABRIC),
    leg = mat('#3b3029', WOOD);
  const lh = 0.08,
    a = 0.2,
    baseH = Math.min(0.28, h * 0.34),
    top = lh + baseH,
    md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it),
    zb = -d / 2;
  if (it.style === 'corner') {
    const bk = 0.18,
      ll = d - md,
      ah = h < 0.75 ? h - lh : Math.max(baseH + 0.1, h * 0.68 - lh);
    [
      [-w / 2 + 0.07, zb + 0.07],
      [w / 2 - 0.07, zb + 0.07],
      [-sg * (w / 2 - 0.07), zb + md - 0.07],
      [sg * (w / 2 - 0.07), d / 2 - 0.07],
      [sg * (w / 2 - cw + 0.07), d / 2 - 0.07],
      [sg * (w / 2 - cw + 0.07), zb + md + 0.07],
    ].forEach(([x, z]) => C(g, 0.02, 0.013, lh, leg, x, 0, z, 10));
    RB(g, w - 0.02, baseH, md - 0.02, m, 0, lh, zb + md / 2, 0.03);
    RB(g, cw - 0.02, baseH, ll + 0.02, m, sg * (w / 2 - cw / 2), lh, zb + md + ll / 2 - 0.01, 0.03);
    RB(g, w - a - 0.02, h - lh, bk, m, (sg * a) / 2, lh, zb + bk / 2, 0.04);
    RB(g, bk, h - lh, d - a - 0.02, m, sg * (w / 2 - bk / 2), lh, zb + (d - a) / 2, 0.04);
    RB(g, a, ah, md, m, -sg * (w / 2 - a / 2), lh, zb + md / 2, 0.05);
    RB(g, cw, ah, a, m, sg * (w / 2 - cw / 2), lh, d / 2 - a / 2, 0.05);
    const x0 = -sg * (w / 2 - a),
      x1 = sg * (w / 2 - bk),
      lo = Math.min(x0, x1),
      hi = Math.max(x0, x1),
      n = Math.max(1, Math.round((hi - lo) / 0.72)),
      sw = (hi - lo) / n,
      sd = md - bk - 0.04;
    for (let i = 0; i < n; i++) {
      const x = lo + sw * (i + 0.5);
      RB(g, sw - 0.012, 0.13, sd, soft, x, top, zb + bk + 0.02 + sd / 2, 0.05);
      const c = RB(
        g,
        sw - 0.03,
        Math.max(0.12, h - top - 0.12),
        0.15,
        soft,
        x,
        top + 0.1,
        zb + bk + 0.08,
        0.06,
      );
      c.rotation.x = -0.14;
    }
    const z0 = zb + md,
      z1 = d / 2 - a,
      k = Math.max(1, Math.round((z1 - z0) / 0.72)),
      sl = (z1 - z0) / k,
      cx = sg * (w / 2 - bk - (cw - bk) / 2),
      cwid = cw - bk - 0.04;
    for (let i = 0; i < k; i++) {
      const z = z0 + sl * (i + 0.5);
      RB(g, cwid, 0.13, sl - 0.012, soft, cx, top, z, 0.05);
      const c = RB(
        g,
        0.15,
        Math.max(0.12, h - top - 0.12),
        sl - 0.03,
        soft,
        sg * (w / 2 - bk - 0.08),
        top + 0.1,
        z,
        0.06,
      );
      c.rotation.z = -sg * 0.14;
    }
    return;
  }
  [
    [-w / 2 + 0.07, zb + 0.07],
    [w / 2 - 0.07, zb + 0.07],
    [-sg * (w / 2 - 0.07), zb + md - 0.07],
    [sg * (w / 2 - 0.07), d / 2 - 0.07],
    [sg * (w / 2 - cw + 0.07), d / 2 - 0.07],
  ].forEach(([x, z]) => C(g, 0.02, 0.013, lh, leg, x, 0, z, 10));
  RB(g, w - 0.02, baseH, md - 0.03, m, 0, lh, zb + md / 2 + 0.005, 0.03);
  RB(g, cw - 0.02, baseH, d - md + 0.02, m, sg * (w / 2 - cw / 2), lh, zb + md + (d - md) / 2 - 0.01, 0.03);
  RB(g, w - 2 * a + 0.04, h - lh, 0.18, m, 0, lh, zb + 0.095, 0.04);
  const ah = h < 0.75 ? h - lh : Math.max(baseH + 0.1, h * 0.68 - lh);
  RB(g, a, ah, md, m, -sg * (w / 2 - a / 2), lh, zb + md / 2, 0.05);
  RB(g, a, ah, md, m, sg * (w / 2 - a / 2), lh, zb + md / 2, 0.05);
  const ra = -sg * (w / 2 - a),
    rb = sg * (w / 2 - cw),
    lo = Math.min(ra, rb),
    hi = Math.max(ra, rb),
    n = 2,
    sw = (hi - lo) / n,
    xs = [];
  for (let i = 0; i < n; i++) {
    const x = lo + sw * (i + 0.5);
    xs.push([x, sw]);
    RB(g, sw - 0.012, 0.13, md - 0.34, soft, x, top, zb + 0.32 + (md - 0.34) / 2, 0.05);
  }
  const chx = sg * (w / 2 - (cw + a) / 2),
    chw = cw - a;
  xs.push([chx, chw]);
  RB(g, chw - 0.012, 0.13, d - 0.36, soft, chx, top, (zb + 0.32 + d / 2 - 0.04) / 2, 0.05);
  RB(g, a - 0.012, 0.13, d - md - 0.04, soft, sg * (w / 2 - a / 2), top, (zb + md + d / 2 - 0.04) / 2, 0.05); // the chaise is open in front of its arm
  xs.forEach(([x, ww]) => {
    const bc = RB(g, ww - 0.03, Math.max(0.12, h - top - 0.14), 0.15, soft, x, top + 0.1, zb + 0.27, 0.06);
    bc.rotation.x = -0.14;
  });
}
// Angled corner: work in distances from the cut-off back corner, then mirror the whole assembly for the other side.
// The corner seat is a trapezoid; its seams meet tapered end cushions, with no arms at those joins.
function bAngledSectional(g, it) {
  const { w, d, h } = it,
    md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it),
    { cut: k, front: t } = sectAngled(it);
  if (k < 0.02) {
    bSectional(g, { ...it, style: 'corner' });
    return;
  }
  const q = new T.Group();
  q.position.set((sg * w) / 2, 0, -d / 2);
  q.scale.x = -sg;
  g.add(q);
  const m = mat(it.color, FABRIC),
    soft = mat(shade(it.color, 0.04), FABRIC),
    leg = mat('#3b3029', WOOD),
    lh = 0.08,
    bh = Math.min(0.28, h * 0.34),
    top = lh + bh,
    bk = 0.18,
    a = 0.2,
    ah = h < 0.75 ? h - lh : Math.max(bh + 0.1, h * 0.68 - lh),
    ch = Math.max(0.12, h - top - 0.12),
    rt = Math.SQRT2;
  const pad = (pts, ht, ma, y, r = 0.012) => {
    const me = outlineSlab(pts, ht - 2 * r, ma, y + r, r);
    me.castShadow = true;
    q.add(me);
    return me;
  };
  pad(
    [
      [k, 0],
      [w, 0],
      [w, md],
      [cw + t, md],
      [cw, md + t],
      [cw, d],
      [0, d],
      [0, k],
    ],
    bh,
    m,
    lh,
    0,
  );
  [
    [k + 0.08, 0.08],
    [0.08, k + 0.08],
    [w - 0.07, 0.07],
    [w - 0.07, md - 0.07],
    [0.07, d - 0.07],
    [cw - 0.07, d - 0.07],
    [cw - 0.07, md + t - 0.07],
  ].forEach(([u, v]) => C(q, 0.02, 0.013, lh, leg, u, 0, v, 10));
  RB(q, w - k, h - lh, bk, m, (w + k) / 2, lh, bk / 2, 0.04);
  RB(q, bk, h - lh, d - k, m, bk / 2, lh, (d + k) / 2, 0.04);
  const back = RB(q, k * rt, h - lh, bk, m, k / 2 + bk / (2 * rt), lh, k / 2 + bk / (2 * rt), 0.04);
  back.rotation.y = Math.PI / 4;
  RB(q, a, ah, md, m, w - a / 2, lh, md / 2, 0.05);
  RB(q, cw, ah, a, m, cw / 2, lh, d - a / 2, 0.05);
  const gap = 0.014,
    vb = bk + 0.035,
    ub = k + vb * (rt - 1),
    uf = cw + t - 0.025,
    vf = md - 0.025,
    vs = md + t - 0.025,
    us = cw - 0.025;
  pad(
    [
      [ub + gap, vb],
      [vb, ub + gap],
      [us, vs - gap],
      [uf - gap, vf],
    ],
    0.13,
    soft,
    top,
  );
  const mainEnd = w - a - 0.008,
    n = Math.max(1, Math.round((mainEnd - ub) / 0.72));
  for (let i = 0; i < n; i++) {
    const f = i / n,
      f1 = (i + 1) / n,
      u0 = ub + (mainEnd - ub) * f,
      u1 = ub + (mainEnd - ub) * f1,
      x0 = uf + (mainEnd - uf) * f,
      x1 = uf + (mainEnd - uf) * f1;
    pad(
      [
        [u0 + gap, vb],
        [u1 - gap, vb],
        [x1 - gap, vf],
        [x0 + gap, vf],
      ],
      0.13,
      soft,
      top,
    );
    const c = RB(q, u1 - u0 - 0.025, ch, 0.15, soft, (u0 + u1) / 2, top + 0.1, bk + 0.08, 0.06);
    c.rotation.x = -0.14;
  }
  const sideEnd = d - a - 0.008,
    n2 = Math.max(1, Math.round((sideEnd - ub) / 0.72));
  for (let i = 0; i < n2; i++) {
    const f = i / n2,
      f1 = (i + 1) / n2,
      v0 = ub + (sideEnd - ub) * f,
      v1 = ub + (sideEnd - ub) * f1,
      z0 = vs + (sideEnd - vs) * f,
      z1 = vs + (sideEnd - vs) * f1;
    pad(
      [
        [vb, v0 + gap],
        [us, z0 + gap],
        [us, z1 - gap],
        [vb, v1 - gap],
      ],
      0.13,
      soft,
      top,
    );
    const c = RB(q, 0.15, ch, v1 - v0 - 0.025, soft, bk + 0.08, top + 0.1, (v0 + v1) / 2, 0.06);
    c.rotation.z = 0.14;
  }
  const cg = new T.Group();
  cg.position.set(k / 2 + (bk + 0.08) / rt, 0, k / 2 + (bk + 0.08) / rt);
  cg.rotation.y = Math.PI / 4;
  q.add(cg);
  const bc = RB(cg, Math.max(0.08, (k - 0.15) * rt), ch, 0.15, soft, 0, top + 0.1, 0, 0.06);
  bc.rotation.x = -0.14;
}
// Recliner: chunky arms, pillow-top back, footrest panel; the dashed area in front is where the footrest swings out.
function bRecliner(g, it, seats) {
  const { w, d, h } = it;
  const m = mat(it.color, { roughness: 0.45 }),
    dark = mat(shade(it.color, -0.1), { roughness: 0.5 }),
    leg = mat('#2a2a2a', METAL);
  const a = Math.min(0.24, w * 0.16),
    lh = 0.05,
    baseH = 0.3,
    top = lh + baseH,
    n = seats || Math.max(1, Math.round((w - 2 * a) / 0.62)),
    iw = w - 2 * a,
    cw = iw / n,
    bh = h - top;
  corners(w, d, 0.06).forEach(([x, z]) => B(g, 0.05, lh, 0.05, leg, x, 0, z));
  RB(g, w - 0.02, baseH, d - 0.03, m, 0, lh, 0.005, 0.04);
  RB(g, w - 0.02, h - lh, 0.22, m, 0, lh, -d / 2 + 0.11, 0.05);
  const ah = Math.max(baseH + 0.14, h * 0.62 - lh);
  [-1, 1].forEach((sd) => RB(g, a, ah, d - 0.04, m, sd * (w / 2 - a / 2), lh, 0.02, 0.07));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + a + cw * (i + 0.5);
    RB(g, cw - 0.02, 0.14, d - 0.38, m, x, top, 0.13, 0.06);
    RB(g, cw - 0.04, 0.2, 0.025, dark, x, lh + 0.04, d / 2 - 0.005, 0.008);
    const lb = RB(g, cw - 0.05, bh * 0.58, 0.17, m, x, top + 0.1, -d / 2 + 0.3, 0.07);
    lb.rotation.x = -0.12;
    const hr = RB(g, cw - 0.06, bh * 0.3, 0.15, m, x, top + 0.1 + bh * 0.58, -d / 2 + 0.26, 0.07);
    hr.rotation.x = -0.12;
  }
  const zone = noBounds(
    new T.Mesh(
      new T.PlaneGeometry(w, 0.5),
      new T.MeshBasicMaterial({
        color: lin('#2f5bd0'),
        transparent: true,
        opacity: 0.07,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.set(0, 0.013, d / 2 + 0.25);
  g.add(zone);
  const e = new T.EdgesGeometry(new T.PlaneGeometry(w, 0.5)),
    ln = new T.LineSegments(
      e,
      new T.LineDashedMaterial({
        color: lin('#2f5bd0'),
        dashSize: 0.06,
        gapSize: 0.05,
        transparent: true,
        opacity: 0.5,
      }),
    );
  ln.computeLineDistances();
  ln.rotation.x = -Math.PI / 2;
  ln.position.set(0, 0.015, d / 2 + 0.25);
  g.add(ln);
}
function bTV(g, it) {
  const black = mat('#111317', { roughness: 0.35 }),
    screen = mat('#1c2834', { roughness: 0.15, metalness: 0.25 });
  if (it.mount === 'wall') {
    B(g, Math.min(0.4, it.w * 0.3), Math.min(0.3, it.h * 0.4), 0.03, black, 0, it.h * 0.3, 0.015);
    B(g, it.w, it.h, 0.035, black, 0, 0, 0.048);
    B(g, it.w - 0.03, it.h - 0.03, 0.004, screen, 0, 0.015, 0.067, false);
    return;
  }
  const sh = it.h - 0.07;
  B(g, Math.max(0.28, it.w * 0.25), 0.015, Math.min(it.d, 0.35), black, 0, 0, 0);
  B(g, 0.05, 0.06, 0.03, black, 0, 0.015, -0.02);
  B(g, it.w, sh, 0.04, black, 0, 0.07, 0);
  B(g, it.w - 0.03, sh - 0.03, 0.004, screen, 0, 0.085, 0.021, false);
}
function bRug(g, it) {
  const r = B(
    g,
    it.w,
    0.006,
    it.d,
    mat(it.color, { roughness: 1, map: RUG_TEX, aoMap: rugAO }),
    0,
    0,
    0,
    false,
  );
  r.userData.floorAO = true;
}
// Flames for the fireplace insert: glowing crystals along the bottom, violet-pink flames rising into the dark.
const FLAME_TEX = sharedTex(
  512,
  128,
  (x, w, h) => {
    const rnd = mulberry(21);
    x.fillStyle = '#050308';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const fx = 8 + rnd() * (w - 16),
        fw = 6 + rnd() * 14,
        fh = 30 + rnd() * 70,
        g = x.createLinearGradient(0, h - 14, 0, h - 14 - fh);
      g.addColorStop(0, 'rgba(255,230,255,.95)');
      g.addColorStop(0.25, 'rgba(255,120,220,.85)');
      g.addColorStop(0.6, 'rgba(150,70,255,.55)');
      g.addColorStop(1, 'rgba(60,40,200,0)');
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(fx - fw, h - 14);
      x.quadraticCurveTo(fx - fw * 0.3, h - 14 - fh * 0.6, fx + (rnd() - 0.5) * 8, h - 14 - fh);
      x.quadraticCurveTo(fx + fw * 0.3, h - 14 - fh * 0.6, fx + fw, h - 14);
      x.fill();
    }
    for (let i = 0; i < 220; i++) {
      x.fillStyle = `rgba(255,${(200 + rnd() * 55) | 0},255,${0.5 + rnd() * 0.5})`;
      x.beginPath();
      x.arc(rnd() * w, h - 4 - rnd() * 12, 1 + rnd() * 2.5, 0, 7);
      x.fill();
    }
  },
  true,
);
// Gloss black TV stand: recessed plinth, cabinet with side doors and a centre electric fireplace, a raised top on chrome posts, LED strips.
function bFireplaceStand(g, it) {
  const { w, d, h } = it;
  const gloss = mat(it.color, { roughness: 0.18, clearcoat: 0.9, clearcoatRoughness: 0.08 }),
    chrome = mat('#d9d9dc', { metalness: 1, roughness: 0.15 }),
    led = mat('#000000', { emissive: '#9b5cff', emissiveIntensity: 2 }),
    seam = mat('#000000', { roughness: 0.4 });
  const pl = 0.06,
    gap = 0.09,
    tt = 0.03,
    ch = Math.max(0.2, h - pl - gap - tt),
    ty = pl + ch,
    fz = d / 2 + 0.002;
  B(g, w - 0.08, pl, d - 0.06, gloss, 0, 0, -0.01);
  B(g, w, ch, d, gloss, 0, pl, 0);
  RB(g, w * 0.97, tt, d * 0.92, gloss, -w * 0.015, ty + gap, 0, 0.008);
  [-1, 1].forEach((a) =>
    [-1, 1].forEach((b) => C(g, 0.015, 0.015, gap, chrome, a * w * 0.33, ty, b * d * 0.25, 12)),
  );
  B(g, w * 0.94, 0.006, 0.01, led, 0, ty + gap - 0.006, d / 2 - 0.05, false);
  B(g, w * 0.98, 0.006, 0.01, led, 0, ty, d / 2 - 0.012, false);
  [-1, 1].forEach((a) => B(g, 0.004, ch - 0.04, 0.004, seam, a * w * 0.26, pl + 0.02, fz, false));
  const fw = w * 0.46,
    fh = ch * 0.45,
    fy = pl + ch * 0.18;
  B(g, fw + 0.03, fh + 0.03, 0.004, seam, 0, fy - 0.015, fz, false);
  const fire = new T.Mesh(
    new T.PlaneGeometry(fw, fh),
    mat('#000000', { emissive: '#ffffff', emissiveMap: FLAME_TEX, emissiveIntensity: 1.3, roughness: 0.1 }),
  );
  fire.position.set(0, fy + fh / 2, fz + 0.003);
  g.add(fire);
  g.userData.glow = { color: lin('#c27bff'), intensity: 0.5, y: fy + fh / 2, z: d / 2 + 0.3 };
}
function bSoundbar(g, it) {
  const m = mat(it.color, { roughness: 0.9, map: WEAVE_TEX }),
    cap = mat(shade(it.color, -0.08), { roughness: 0.4 });
  RB(g, it.w - 0.02, it.h, it.d, m, 0, 0, 0, Math.min(it.h, it.d) / 2 - 0.002);
  [-1, 1].forEach((a) => RB(g, 0.012, it.h, it.d, cap, a * (it.w / 2 - 0.006), 0, 0, 0.004));
}
function bSpeaker(g, it) {
  const m = mat(it.color, { roughness: 0.9, map: WEAVE_TEX }),
    top = mat(shade(it.color, -0.06), { roughness: 0.35 });
  C(g, it.w / 2, it.w / 2, it.h - 0.012, m, 0, 0, 0, 32);
  C(g, it.w / 2 - 0.004, it.w / 2 - 0.004, 0.012, top, 0, it.h - 0.012, 0, 32);
}
// Cabinet speakers face +z. Drivers sit inside the front plane; the small feet count towards the overall height.
function bCabinetSpeaker(g, it) {
  const { w, d, h } = it,
    tower = it.type === 'tower',
    sub = it.type === 'subwoofer',
    foot = tower ? 0.025 : 0,
    body = mat(it.color, { roughness: 0.45 }),
    grille = mat('#202326', { roughness: 0.95, map: WEAVE_TEX }),
    rim = mat('#101315', { roughness: 0.65 }),
    cone = mat('#454b50', { roughness: 0.85 }),
    dome = mat('#171b1e', { roughness: 0.45 });
  if (tower) corners(w, d, 0.03).forEach(([x, z]) => B(g, 0.035, foot, 0.035, rim, x, 0, z));
  RB(g, w, h - foot, d - 0.008, body, 0, foot, -0.004, Math.min(0.008, w * 0.03));
  B(g, w * 0.91, (h - foot) * 0.94, 0.006, grille, 0, foot + (h - foot) * 0.03, d / 2 - 0.011, false);
  const driver = (y, r) => {
    [
      [r, 0.006, rim, d / 2 - 0.006],
      [r * 0.82, 0.004, cone, d / 2 - 0.002],
      [r * 0.32, 0.003, dome, d / 2 - 0.0005],
    ].forEach(([rr, depth, m, z]) => {
      const q = C(g, rr, rr, depth, m, 0, y, z, 32);
      q.rotation.x = Math.PI / 2;
      q.position.y = y;
    });
  };
  if (sub) driver(h * 0.5, w * 0.35);
  else {
    driver(h * 0.78, w * 0.13);
    (tower ? [0.27, 0.49] : [0.37]).forEach((y) => driver(h * y, w * 0.34));
  }
}
function bSofaTable(g, it) {
  const m = mat(it.color, WOOD),
    t = 0.03;
  RB(g, it.w, t, it.d, m, 0, it.h - t, 0, 0.006);
  corners(it.w, it.d, 0.03).forEach(([x, z]) => B(g, 0.03, it.h - t, 0.03, m, x, 0, z));
  RB(g, it.w - 0.08, 0.02, it.d - 0.06, m, 0, 0.18, 0, 0.004);
}
function bOttoman(g, it) {
  const m = mat(it.color, FABRIC),
    leg = mat('#2a2522', WOOD);
  corners(it.w, it.d, 0.06).forEach(([x, z]) => B(g, 0.05, 0.05, 0.05, leg, x, 0, z));
  RB(g, it.w, Math.max(0.05, it.h - 0.17), it.d, m, 0, 0.05, 0, 0.04);
  RB(g, it.w - 0.01, 0.13, it.d - 0.01, mat(shade(it.color, 0.03), FABRIC), 0, it.h - 0.13, 0, 0.05);
}
// End table with a crossed (X) base between a plinth and the top.
function bEndTable(g, it) {
  const m = mat(it.color, WOOD),
    t = 0.04,
    { w, d, h } = it;
  RB(g, w, t, d, m, 0, h - t, 0, 0.006);
  RB(g, w * 0.9, t, d * 0.9, m, 0, 0, 0, 0.006);
  const ph = h - 2 * t,
    ang = Math.atan2(ph, w * 0.62),
    len = Math.hypot(ph, w * 0.62);
  [-1, 1].forEach((sd) => {
    const b = new T.Mesh(new T.BoxGeometry(len, 0.06, d * 0.55), m);
    b.position.set(0, t + ph / 2, 0);
    b.rotation.z = sd * ang;
    b.castShadow = b.receiveShadow = true;
    g.add(b);
  });
}
// Table lamp: a ribbed metal body, a linen drum shade and a warm light. Its elevation is the height of what it stands on.
function bTableLamp(g, it) {
  const metal = mat('#c9c7c2', { metalness: 0.9, roughness: 0.25 }),
    r = it.w * 0.3,
    top = 0.02 + r * 2.5;
  C(g, it.w * 0.12, it.w * 0.16, 0.02, metal, 0, 0, 0, 24);
  const body = new T.Mesh(new T.SphereGeometry(r, 24, 16), metal);
  body.scale.set(1, 1.25, 1);
  body.position.y = 0.02 + r * 1.25;
  body.castShadow = true;
  g.add(body);
  C(g, 0.008, 0.008, Math.max(0.01, it.h * 0.58 - top), metal, 0, top, 0, 8);
  const sh = C(
    g,
    it.w * 0.36,
    it.w * 0.5,
    it.h * 0.42,
    mat(it.color, { emissive: new T.Color('#ffd9a0'), emissiveIntensity: 0.35, side: T.DoubleSide }),
    0,
    it.h * 0.58,
    0,
    32,
    true,
  );
  sh.castShadow = false;
  g.userData.glow = { color: lin('#ffd29a'), intensity: 0.8, y: it.h * 0.75 };
}
function bLamp(g, it) {
  const metal = mat('#2a2a2a', METAL);
  C(g, it.w * 0.38, it.w * 0.42, 0.03, metal, 0, 0, 0, 24);
  C(g, 0.012, 0.012, it.h - 0.3, metal, 0, 0.03, 0, 8);
  const s = C(
    g,
    it.w * 0.3,
    it.w * 0.48,
    0.32,
    mat(it.color, { emissive: new T.Color('#ffcf8a'), emissiveIntensity: 0.45, side: T.DoubleSide }),
    0,
    it.h - 0.32,
    0,
    28,
    true,
  );
  s.castShadow = false;
  g.userData.glow = { color: lin('#ffd29a'), intensity: 1.4, y: it.h - 0.22 };
}
/* People: a simple figure in proportion to its height, built from capsules on a skeleton of pivots (hips, knees,
   shoulders, elbows) so it can stand, sit or walk. Proportions follow average adult ones; a woman has narrower
   shoulders, wider hips and longer hair. The figure faces the front of its spot (+z). */
function bPerson(g, it) {
  const H = it.h,
    fem = it.type === 'woman',
    skin = mat(it.skin || '#d39a72', { roughness: 0.7 }),
    top = mat(it.color, FABRIC),
    legs = mat(fem ? '#3a3446' : '#2e3846', FABRIC),
    shoe = mat('#24221f', { roughness: 0.6 }),
    hair = mat('#2a211c', { roughness: 0.85 });
  const cap = (m, r, len, parent, y) => {
    const me = new T.Mesh(new T.CapsuleGeometry(r, Math.max(0.001, len), 4, 12), m);
    me.position.y = y;
    me.castShadow = true;
    me.receiveShadow = true;
    parent.add(me);
    return me;
  };
  const pivot = (parent, x, y, z) => {
    const p = new T.Group();
    p.position.set(x, y, z || 0);
    parent.add(p);
    return p;
  };
  const hipY = 0.53 * H,
    shY = 0.815 * H,
    sw = (fem ? 0.102 : 0.118) * H,
    hw = (fem ? 0.062 : 0.055) * H,
    thigh = 0.245 * H,
    shin = 0.24 * H,
    upper = 0.17 * H,
    fore = 0.15 * H;
  const fig = pivot(g, 0, 0, 0),
    torso = pivot(fig, 0, hipY, 0);
  // pelvis and trunk
  const pel = cap(legs, (fem ? 0.075 : 0.068) * H, 0.05 * H, fig, hipY + 0.01 * H);
  pel.rotation.z = Math.PI / 2;
  pel.scale.set(1, 1, 0.8);
  const tr = cap(top, 0.07 * H, shY - hipY - 0.12 * H, torso, (shY - hipY) / 2);
  tr.scale.set((sw + 0.012 * H) / (0.07 * H), 1, 0.62);
  if (fem) cap(top, 0.074 * H, 0.03 * H, torso, 0.08 * H).scale.set(1.05, 1, 0.62);
  cap(skin, 0.024 * H, 0.03 * H, torso, shY - hipY + 0.035 * H);
  const head = pivot(torso, 0, shY - hipY + 0.105 * H, 0),
    hd = new T.Mesh(new T.SphereGeometry(0.058 * H, 20, 16), skin);
  hd.scale.set(0.86, 1, 0.95);
  hd.castShadow = true;
  head.add(hd);
  const hr = new T.Mesh(new T.SphereGeometry(0.062 * H, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hr.scale.set(0.9, 1, 1);
  hr.position.set(0, 0.006 * H, -0.004 * H);
  hr.castShadow = true;
  head.add(hr);
  if (fem) {
    const back = cap(hair, 0.05 * H, 0.07 * H, head, -0.045 * H);
    back.position.z = -0.03 * H;
    back.scale.set(1.05, 1, 0.6);
  }
  // arms: shoulder pivot, upper arm, elbow pivot, forearm and hand
  const arm = (side) => {
    const sh = pivot(torso, side * sw, shY - hipY - 0.015 * H, 0);
    cap(top, 0.029 * H, upper - 0.058 * H, sh, -upper / 2);
    const el = pivot(sh, 0, -upper, 0);
    cap(skin, 0.024 * H, fore - 0.048 * H, el, -fore / 2);
    const hand = new T.Mesh(new T.SphereGeometry(0.026 * H, 12, 10), skin);
    hand.position.y = -fore - 0.02 * H;
    hand.scale.set(0.8, 1.15, 0.6);
    hand.castShadow = true;
    el.add(hand);
    return { sh, el };
  };
  const L = arm(1),
    R = arm(-1);
  // legs: hip pivot, thigh, knee pivot, shin and shoe
  const leg = (side) => {
    const hp = pivot(fig, side * hw, hipY, 0);
    cap(legs, 0.043 * H, thigh - 0.086 * H, hp, -thigh / 2);
    const kn = pivot(hp, 0, -thigh, 0);
    cap(legs, 0.034 * H, shin - 0.068 * H, kn, -shin / 2);
    const ft = new T.Mesh(new T.BoxGeometry(0.055 * H, 0.035 * H, 0.15 * H), shoe);
    ft.position.set(0, -shin - 0.01 * H, 0.035 * H);
    ft.castShadow = true;
    kn.add(ft);
    return { hp, kn };
  };
  const LL = leg(1),
    RL = leg(-1);
  g.userData.rig = {
    fig,
    torso,
    head,
    shL: L.sh,
    elL: L.el,
    shR: R.sh,
    elR: R.el,
    hipL: LL.hp,
    kneeL: LL.kn,
    hipR: RL.hp,
    kneeR: RL.kn,
    H,
    hipY,
  };
  posePerson(g.userData.rig, it.pose || 'stand', 0, it.walk);
}
// Sets the figure's joints for a pose at time t (seconds). Walking goes forward `walk` metres and back again.
export function posePerson(r, pose, t, walk) {
  const s = Math.sin,
    H = r.H;
  r.fig.position.set(0, 0, 0);
  r.fig.rotation.set(0, 0, 0);
  r.torso.rotation.set(0, 0, 0);
  r.head.rotation.set(0, 0, 0);
  [r.shL, r.shR, r.elL, r.elR, r.hipL, r.hipR, r.kneeL, r.kneeR].forEach((j) => j.rotation.set(0, 0, 0));
  if (pose === 'walk') {
    const len = Math.max(0.3, walk || 1.5),
      v = 1.05,
      ph = (2 * Math.PI * t) / 1.05,
      p = (t * v) % (2 * len),
      back = p > len,
      a = s(ph);
    r.fig.position.z = back ? 2 * len - p : p;
    r.fig.rotation.y = back ? Math.PI : 0;
    r.fig.position.y = 0.012 * H * Math.abs(Math.cos(ph));
    r.hipL.rotation.x = -0.42 * a;
    r.hipR.rotation.x = 0.42 * a;
    r.kneeL.rotation.x = 0.08 + 0.6 * Math.max(0, Math.cos(ph));
    r.kneeR.rotation.x = 0.08 + 0.6 * Math.max(0, -Math.cos(ph));
    r.shL.rotation.x = 0.34 * a;
    r.shR.rotation.x = -0.34 * a;
    r.elL.rotation.x = r.elR.rotation.x = -0.3;
    r.shL.rotation.z = 0.05;
    r.shR.rotation.z = -0.05;
    r.torso.rotation.y = 0.06 * a;
    r.torso.rotation.x = 0.03;
  } else if (pose === 'sit') {
    r.fig.position.y = SEAT_H - r.hipY;
    r.hipL.rotation.x = r.hipR.rotation.x = -Math.PI / 2 + 0.06;
    r.kneeL.rotation.x = r.kneeR.rotation.x = Math.PI / 2 - 0.06;
    r.hipL.rotation.y = 0.05;
    r.hipR.rotation.y = -0.05;
    r.torso.rotation.x = -0.08 + 0.008 * s(t * 1.4);
    r.shL.rotation.x = r.shR.rotation.x = -0.32;
    r.elL.rotation.x = r.elR.rotation.x = -1.05;
    r.shL.rotation.z = -0.1;
    r.shR.rotation.z = 0.1;
    r.head.rotation.x = 0.05;
  } else {
    r.torso.rotation.x = 0.008 * s(t * 1.6);
    r.shL.rotation.z = 0.07 + 0.01 * s(t * 1.6);
    r.shR.rotation.z = -0.07 - 0.01 * s(t * 1.6);
    r.shL.rotation.x = r.shR.rotation.x = 0.04;
    r.elL.rotation.x = r.elR.rotation.x = -0.12;
    r.fig.rotation.z = 0.006 * s(t * 0.5);
    r.head.rotation.y = 0.12 * s(t * 0.23);
  }
}
// Moves every person in the room for this frame. Returns true when something moved, so the frame is drawn.
export function animatePeople(now, items, meshes) {
  let any = false;
  for (const it of items) {
    if (it.opaque || !isPerson(it)) continue;
    const o = meshes.get(it.id),
      rig = o && o.g.userData.rig;
    if (!rig) continue;
    posePerson(rig, it.pose || 'stand', now / 1000, it.walk);
    any = true;
  }
  return any;
}
function bPlant(g, it) {
  const pot = mat(it.color),
    l1 = mat('#4d7743', { roughness: 0.95 }),
    l2 = mat('#3d6236', { roughness: 0.95 });
  const ph = Math.min(0.42, it.h * 0.32),
    fh = it.h - ph;
  C(g, it.w * 0.36, it.w * 0.28, ph, pot, 0, 0, 0, 24);
  [
    [0, 0.5, 0, 1, l1],
    [0.18, 0.68, 0.08, 0.7, l2],
    [-0.16, 0.74, -0.06, 0.62, l1],
  ].forEach(([x, y, z, s, m]) => {
    const sp = new T.Mesh(new T.SphereGeometry(0.5, 18, 14), m);
    sp.scale.set(it.w * s, fh * 0.62 * s, it.d * s);
    sp.position.set(x * it.w, ph + fh * y, z * it.d);
    sp.castShadow = true;
    g.add(sp);
  });
}
// Seasonal pieces use their full measured bounds; the tree's five scalloped tiers leave a clear evergreen silhouette.
function bXmasTree(g, it) {
  const q = new T.Group();
  q.scale.set(it.w, it.h, it.d);
  g.add(q);
  const bark = mat('#654332', WOOD),
    skirt = mat('#e7dac2', FABRIC),
    green = [mat(it.color, { roughness: 0.95 }), mat(shade(it.color, 0.08), { roughness: 0.95 })],
    gold = mat('#d5aa45', { metalness: 0.55, roughness: 0.32 });
  C(q, 0.22, 0.25, 0.014, skirt, 0, 0, 0, 48);
  B(q, TREE_SHAPE.stand, 0.018, 0.06, mat('#353c35'), 0, 0.014, 0);
  B(q, 0.06, 0.018, TREE_SHAPE.stand, mat('#353c35'), 0, 0.014, 0);
  C(q, 0.027, 0.037, 0.17, bark, 0, 0.025, 0, 12);
  for (const [k, { r, y, h, tip }] of TREE_SHAPE.tiers.entries()) {
    const geo = new T.CylinderGeometry(r * tip, r, h, 40, 1),
      pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      if (pos.getY(j) < 0) {
        const a = Math.atan2(pos.getZ(j), pos.getX(j)),
          f = 0.94 + 0.06 * Math.cos(a * 10);
        pos.setX(j, pos.getX(j) * f);
        pos.setZ(j, pos.getZ(j) * f);
        pos.setY(j, pos.getY(j) - (TREE_SHAPE.scallop / 2) * (1 + Math.cos(a * 10)));
      }
    }
    geo.computeVertexNormals();
    const b = new T.Mesh(geo, green[k % 2]);
    b.position.y = y + h / 2;
    b.rotation.y = k * 0.32;
    b.castShadow = b.receiveShadow = true;
    q.add(b);
    if (it.lights !== false) {
      const light = mat('#ffe2a0', { emissive: '#ffd18a', emissiveIntensity: 3, roughness: 0.3 });
      for (let j = 0; j < 18 - k * 3; j++) {
        const a = (j / (18 - k * 3)) * Math.PI * 2 + k * 0.8,
          rr = r * 0.91,
          bulb = new T.Mesh(new T.SphereGeometry(0.009, 8, 6), light);
        bulb.scale.y = 0.5;
        bulb.position.set(Math.cos(a) * rr, y + 0.02 + Math.sin(a * 2) * 0.012, Math.sin(a) * rr);
        q.add(bulb);
      }
    }
  }
  if (it.decor === 'baubles' || it.decor === 'garland') {
    const palette = TREE_PALETTES.find(([k]) => k === it.baubleColors) || TREE_PALETTES[0],
      ornaments = palette[2].map((c) => mat(c, { metalness: 0.62, roughness: 0.22 })),
      sr = Math.min(it.h * 0.014, it.w * 0.025, it.d * 0.025),
      geo = new T.SphereGeometry(sr, 16, 12),
      cap = mat('#d6b35f', { metalness: 0.65, roughness: 0.3 });
    // Fixed golden-angle spacing: sixty baubles, round even on a narrow tree, just outside each scalloped tier.
    for (const [k, tier] of TREE_SHAPE.tiers.entries())
      for (let j = 0; j < 16 - k * 2; j++) {
        const a = j * 2.399963 + k * 1.7,
          y = tier.y + 0.026 + ((j * 0.618034 + k * 0.17) % 1) * 0.1,
          { r, h, tip } = tier,
          f = 0.94 + 0.06 * Math.cos((a + k * 0.32) * 10),
          bottom = tier.y - (TREE_SHAPE.scallop / 2) * (1 + Math.cos((a + k * 0.32) * 10)),
          t = (y - bottom) / (tier.y + h - bottom),
          edge = r * f * (1 - t) + r * tip * t,
          rr = Math.min(0.5 - sr / Math.min(it.w, it.d), edge + (sr * 0.7) / Math.min(it.w, it.d) + 0.004),
          ball = new T.Mesh(geo, ornaments[(j + k) % ornaments.length]);
        ball.name = 'tree-bauble';
        ball.position.set(Math.cos(a) * rr * it.w, y * it.h, Math.sin(a) * rr * it.d);
        ball.castShadow = ball.receiveShadow = true;
        g.add(ball);
        const c = C(
          g,
          sr * 0.22,
          sr * 0.22,
          sr * 0.28,
          cap,
          ball.position.x,
          ball.position.y + sr * 0.93,
          ball.position.z,
          8,
        );
        c.name = 'tree-bauble-cap';
      }
    if (it.decor === 'garland') {
      const silver = palette[0] === 'silver-blue' || palette[0] === 'white-silver',
        strand = mat(silver ? '#c9d4df' : '#dfb54f', { metalness: 0.7, roughness: 0.26 }),
        radius = Math.min(it.h * 0.0024, it.w * 0.006, it.d * 0.006),
        path = new T.Curve();
      // Follow the tier envelope, easing out under each overhang rather than cutting through the boughs.
      path.getPoint = (t, p = new T.Vector3()) => {
        const tiers = TREE_SHAPE.tiers,
          top = tiers[4].y + tiers[4].h - 0.06,
          y = top - t * (top - tiers[0].y - 0.05),
          a = t * Math.PI * 7 + 0.4;
        let r = 0;
        for (const { y: b, h, r: base, tip } of tiers) {
          const rise = clamp((y - b + 0.08) / 0.056, 0, 1),
            fall = clamp(1 - ((y - b) / h) * (1 - tip), 0, 1);
          r = Math.max(r, base * rise * fall);
        }
        r += radius / Math.min(it.w, it.d) + 0.004;
        return p.set(Math.cos(a) * r * it.w, y * it.h, Math.sin(a) * r * it.d);
      };
      const mesh = new T.Mesh(new T.TubeGeometry(path, 420, radius, 6, false), strand);
      mesh.name = 'tree-garland';
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
  }
  const star = new T.Shape();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k * Math.PI) / 5,
      r = k % 2 ? 0.019 : 0.043,
      x = Math.cos(a) * r,
      y = Math.sin(a) * r;
    k ? star.lineTo(x, y) : star.moveTo(x, y);
  }
  star.closePath();
  const top = new T.Mesh(new T.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: false }), gold);
  top.scale.x = it.h / it.w;
  top.position.set(0, 0.957, -0.006);
  top.castShadow = true;
  q.add(top);
}
function bWreath(g, it) {
  const q = new T.Group();
  q.scale.set(it.w, it.h, it.d);
  g.add(q);
  const green = mat(it.color, { roughness: 0.95 }),
    leaf = mat(shade(it.color, 0.12), { roughness: 0.95 }),
    red = mat('#a8322d', FABRIC),
    gold = mat('#d5aa45', { metalness: 0.4, roughness: 0.4 });
  const ring = new T.Mesh(new T.TorusGeometry(0.355, 0.12, 8, 40), green);
  ring.position.set(0, 0.5, 0.5);
  ring.castShadow = ring.receiveShadow = true;
  q.add(ring);
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2,
      r = 0.35,
      b = new T.Mesh(new T.SphereGeometry(0.095, 8, 6), k % 2 ? leaf : green);
    b.scale.set(0.7, 1.25, 1.8);
    b.rotation.z = -a;
    b.position.set(Math.cos(a) * r, 0.5 + Math.sin(a) * r, 0.56);
    b.castShadow = true;
    q.add(b);
    if (k % 4 === 0) {
      const berry = new T.Mesh(new T.SphereGeometry(0.026, 8, 6), red);
      berry.position.set(Math.cos(a) * r, 0.5 + Math.sin(a) * r, 0.84);
      q.add(berry);
    }
  }
  [-1, 1].forEach((sd) => {
    const sh = new T.Shape();
    sh.moveTo(0, 0.17);
    sh.quadraticCurveTo(sd * 0.28, 0.36, sd * 0.24, 0.15);
    sh.quadraticCurveTo(sd * 0.23, 0.02, 0, 0.17);
    const bow = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), red);
    bow.position.z = 0.88;
    bow.castShadow = true;
    q.add(bow);
    const tail = B(q, 0.08, 0.17, 0.04, red, sd * 0.065, 0.015, 0.91);
    tail.rotation.z = sd * -0.2;
  });
  B(q, 0.07, 0.075, 0.07, gold, 0, 0.125, 0.94);
}
function bGifts(g, it) {
  const q = new T.Group();
  q.scale.set(it.w, it.h, it.d);
  g.add(q);
  const paper = [
      mat(it.color, { roughness: 0.7 }),
      mat(shade(it.color, 0.18), { roughness: 0.7 }),
      mat(shade(it.color, -0.12), { roughness: 0.65 }),
    ],
    ribbon = mat('#ecd39a', { roughness: 0.4, metalness: 0.18 });
  [
    [0.5, 0.5, 0.48, -0.25, 0, 0.26],
    [0.43, 0.72, 0.46, 0.285, 0, -0.27],
    [0.42, 0.38, 0.44, -0.27, 0, -0.28],
    [0.32, 0.28, 0.34, 0.28, 0.72, -0.27],
  ].forEach(([w, h, d, x, y, z], k) => {
    B(q, w, h, d, paper[k % 3], x, y, z);
    B(q, w + 0.015, 0.045, d + 0.015, paper[k % 3], x, y + h - 0.045, z);
    B(q, w * 0.13, h + 0.006, d + 0.02, ribbon, x, y, z);
    B(q, w + 0.02, h + 0.008, d * 0.12, ribbon, x, y, z);
    [-1, 1].forEach((sd) => {
      const loop = new T.Mesh(new T.TorusGeometry(w * 0.14, w * 0.025, 6, 16), ribbon);
      loop.scale.set(1, 0.5, 1);
      loop.rotation.x = Math.PI / 2;
      loop.rotation.y = sd * 0.4;
      loop.position.set(x + sd * w * 0.12, y + h + 0.035, z);
      loop.castShadow = true;
      q.add(loop);
    });
  });
}
function bArt(g, it) {
  B(g, it.w, it.h, 0.035, mat('#2a2622'), 0, 0, 0.018);
  B(g, it.w - 0.07, it.h - 0.07, 0.004, mat(shade(it.color, 0.25)), 0, 0.035, 0.037, false);
  B(
    g,
    (it.w - 0.07) * 0.55,
    (it.h - 0.07) * 0.45,
    0.004,
    mat(it.color),
    -it.w * 0.06,
    it.h * 0.15,
    0.04,
    false,
  );
  B(
    g,
    (it.w - 0.07) * 0.3,
    (it.h - 0.07) * 0.3,
    0.004,
    mat(shade(it.color, -0.25)),
    it.w * 0.16,
    it.h * 0.5,
    0.043,
    false,
  );
}
// Doors share real framed glazing with windows, and curtains with the same floor-length cloth and shadow stand-in.
function glazing() {
  return mat('#d8e6ee', { roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false });
}
function doorLeaf(g, it, w, x, z) {
  const leaf = mat(it.color),
    f = Math.min(0.07, w * 0.16),
    h = it.h;
  if (it.glass !== 'panel' && it.glass !== 'full') {
    B(g, w, h, 0.045, leaf, x, 0, z);
    return;
  }
  const y = it.glass === 'panel' ? h * 0.48 : f,
    gh = h - y - f;
  B(g, w, y, 0.045, leaf, x, 0, z);
  B(g, w, f, 0.045, leaf, x, h - f, z);
  B(g, f, gh, 0.045, leaf, x - w / 2 + f / 2, y, z);
  B(g, f, gh, 0.045, leaf, x + w / 2 - f / 2, y, z);
  B(g, w - 2 * f, gh, 0.012, glazing(), x, y, z, false);
}
function doorArc(g, w, x, hx, sw) {
  const arc = new T.Group();
  arc.position.x = x;
  arc.scale.set(hx, 1, sw);
  g.add(arc);
  const ring = noBounds(
    new T.Mesh(
      new T.RingGeometry(0, w, 32, 1, 0, Math.PI / 2),
      new T.MeshBasicMaterial({
        color: lin('#2f5bd0'),
        transparent: true,
        opacity: 0.1,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.013;
  arc.add(ring);
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = ((i / 24) * Math.PI) / 2;
    pts.push(new T.Vector3(Math.cos(a) * w, 0.015, Math.sin(a) * w));
  }
  pts.push(new T.Vector3(0, 0.015, 0));
  arc.add(
    new T.Line(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({ color: lin('#2f5bd0'), transparent: true, opacity: 0.55 }),
    ),
  );
}
function bDoor(g, it) {
  bCurtains(g, it);
  if (it.style === 'bifold') return bBifold(g, it);
  const frame = mat('#f3f1ec'),
    metal = mat('#9a958c', METAL),
    f = 0.06,
    dp = 0.15;
  B(g, f, it.h + f, dp, frame, -it.w / 2 - f / 2, 0, 0);
  B(g, f, it.h + f, dp, frame, it.w / 2 + f / 2, 0, 0);
  B(g, it.w + 2 * f, f, dp, frame, 0, it.h, 0);
  if (it.style === 'sliding') {
    const w = it.w / 2 + 0.015;
    doorLeaf(g, it, w, -it.w / 4, -0.025);
    doorLeaf(g, it, w, it.w / 4, 0.035);
    B(g, it.w, 0.025, 0.14, metal, 0, 0.002, 0);
    B(g, it.w, 0.025, 0.14, metal, 0, it.h - 0.025, 0);
    B(g, 0.025, 0.22, 0.06, metal, 0.07, it.h * 0.43, 0.075);
    return;
  }
  if (it.style === 'double') {
    const w = it.w / 2;
    [-1, 1].forEach((sg) => {
      doorLeaf(g, it, w - 0.006, (sg * w) / 2, 0);
      B(g, 0.02, 0.02, 0.07, metal, sg * 0.08, 1, 0.03);
      doorArc(g, w, sg * w, -sg, it.swing === 'out' ? -1 : 1);
    });
    return;
  }
  const hx = it.hinge === 'right' ? -1 : 1;
  doorLeaf(g, it, it.w, 0, 0);
  B(g, 0.02, 0.02, 0.07, metal, hx * (it.w / 2 - 0.08), 1, 0.03);
  doorArc(g, it.w, (-hx * it.w) / 2, hx, it.swing === 'out' ? -1 : 1);
}
function bBifold(g, it) {
  const frame = mat('#f3f1ec'),
    leaf = mat(it.color),
    metal = mat('#e9e6df', { roughness: 0.4 }),
    f = 0.06,
    dp = 0.15,
    n = bifoldLeaves(it),
    lw = it.w / n,
    reach = doorReach(it);
  B(g, f, it.h + f, dp, frame, -it.w / 2 - f / 2, 0, 0);
  B(g, f, it.h + f, dp, frame, it.w / 2 + f / 2, 0, 0);
  B(g, it.w + 2 * f, f, dp, frame, 0, it.h, 0);
  for (let i = 0; i < n; i++) {
    const x = -it.w / 2 + lw * (i + 0.5);
    B(g, lw - 0.008, it.h - 0.01, 0.035, leaf, x, 0, 0);
    // raised panels, as on the room's six-panel closet doors
    [
      [0.18, 0.42],
      [0.8, 0.9],
      [1.78, 0.34],
    ].forEach(([y, h]) => {
      if (y + h < it.h - 0.05) B(g, lw * 0.62, h, 0.008, leaf, x, y, 0.02);
    });
  }
  for (let i = 0; i < n / 2; i++) B(g, 0.035, 0.035, 0.05, metal, -it.w / 2 + lw * (2 * i + 1), 1, 0.035); // one knob where each pair of leaves meets
  const pad = noBounds(
    new T.Mesh(
      new T.PlaneGeometry(it.w, reach),
      new T.MeshBasicMaterial({
        color: lin('#2f5bd0'),
        transparent: true,
        opacity: 0.1,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.013, reach / 2);
  g.add(pad);
}
function bWindow(g, it) {
  const fr = mat(it.color, PAINTED),
    glass = glazing(),
    f = 0.05,
    dp = 0.15;
  B(g, it.w, f, dp, fr, 0, 0, 0);
  B(g, it.w, f, dp, fr, 0, it.h - f, 0);
  B(g, f, it.h, dp, fr, -it.w / 2 + f / 2, 0, 0);
  B(g, f, it.h, dp, fr, it.w / 2 - f / 2, 0, 0);
  B(g, 0.035, it.h - 2 * f, 0.05, fr, 0, f, 0.01);
  B(g, it.w - 2 * f, it.h - 2 * f, 0.012, glass, 0, f, 0, false);
  B(g, it.w + 0.12, 0.03, 0.2, mat('#f3f1ec'), 0, -0.03, 0.05);
  const sky = noPick(
    new T.Mesh(
      new T.PlaneGeometry(it.w + 0.6, it.h + 0.6),
      new T.MeshBasicMaterial({
        color: lin('#eef4f8'),
        alphaMap: SOFT_TEX,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  sky.position.set(0, it.h / 2, -0.5);
  g.add(sky);
  bCurtains(g, it);
}
function bCurtains(g, it) {
  // Floor-length curtains: a rail 12 cm above the window, 15 cm past each side, panels pleated by a gentle wave.
  // They don't cast shadows themselves; the wall shell carries a stand-in so they still block sun when the wall is cut away.
  if (it.curtain === 'open' || it.curtain === 'closed') {
    const e = it.elev || 0,
      top = it.h + 0.12,
      cw = it.w + 0.3,
      ch = e + top - 0.01,
      zc = 0.2,
      cloth = mat(it.curtainColor || '#55585b', Object.assign({}, FABRIC, { side: T.DoubleSide }));
    B(g, cw + 0.12, 0.022, 0.022, mat('#2b2b2c', METAL), 0, top + 0.005, zc, false);
    const panel = (w, x, folds) => {
      const geo = new T.PlaneGeometry(w, ch, Math.max(8, Math.round(w / 0.015)), 1),
        pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(i, Math.sin((pos.getX(i) / w + 0.5) * Math.PI * 2 * folds) * 0.028);
      geo.computeVertexNormals();
      const m = new T.Mesh(geo, cloth);
      m.position.set(x, -e + 0.01 + ch / 2, zc);
      m.receiveShadow = true;
      g.add(m);
    };
    if (it.curtain === 'closed') {
      const pw = cw / 2 + 0.02;
      panel(pw, -cw / 4, Math.max(2, Math.round(pw / 0.13)));
      panel(pw, cw / 4, Math.max(2, Math.round(pw / 0.13)));
    } else {
      const pw = Math.min(0.45, cw * 0.22);
      panel(pw, -cw / 2 + pw / 2, Math.max(2, Math.round(pw / 0.06)));
      panel(pw, cw / 2 - pw / 2, Math.max(2, Math.round(pw / 0.06)));
    }
  }
}

// An opening: a threshold in the wall, the floor carrying on beyond it and fading out, and a soft glow card further
// back so the view through it reads as "another room" without inventing that room's size.
function bOpening(g, it) {
  B(g, it.w, 0.008, 0.16, mat('#cfc8bb', { roughness: 0.9 }), 0, 0, 0, false);
  const beyond = noPick(
    new T.Mesh(
      new T.PlaneGeometry(it.w + 0.3, 1.2),
      mat('#b9ad9c', { roughness: 0.8, alphaMap: FADE_TEX, transparent: true, depthWrite: false }),
    ),
  );
  beyond.rotation.x = -Math.PI / 2;
  beyond.position.set(0, 0.002, -0.08 - 0.6);
  beyond.receiveShadow = true;
  g.add(beyond);
  const glow = noPick(
    new T.Mesh(
      new T.PlaneGeometry(it.w + 0.8, Math.min(it.h + 0.4, 3)),
      new T.MeshBasicMaterial({
        color: lin('#e8e2d8'),
        alphaMap: GLOW_TEX,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    ),
  );
  glow.position.set(0, Math.min(it.h + 0.4, 3) / 2, -1.1);
  g.add(glow);
  const pick = noBounds(
    B(g, it.w, it.h, 0.2, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0, 0, 0, false),
  );
  pick.castShadow = false;
  const zone = noBounds(
    new T.Mesh(
      new T.PlaneGeometry(it.w, 0.6),
      new T.MeshBasicMaterial({
        color: lin('#2f5bd0'),
        transparent: true,
        opacity: 0.08,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    ),
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.set(0, 0.013, 0.3);
  g.add(zone);
  const e = new T.EdgesGeometry(new T.PlaneGeometry(it.w, 0.6));
  const ln = new T.LineSegments(
    e,
    new T.LineDashedMaterial({
      color: lin('#2f5bd0'),
      dashSize: 0.06,
      gapSize: 0.05,
      transparent: true,
      opacity: 0.6,
    }),
  );
  ln.computeLineDistances();
  ln.rotation.x = -Math.PI / 2;
  ln.position.set(0, 0.015, 0.3);
  g.add(ln);
}
// How each catalogue type is drawn. Its label, group, usual size and kind (wall piece, person, and so on) are in
// plan-core.js as CATALOG_SPECS; CATALOG joins the two, in the same order.
const BUILDERS = {
  sofa: (g, it) => bSofa(g, it),
  loveseat: (g, it) => bSofa(g, it),
  armchair: (g, it) => bSofa(g, it, 1),
  sectional: (g, it) => {
    bSectional(g, it);
    bSectionalRecline(g, it);
  },
  recliner: (g, it) => bRecliner(g, it, 2),
  chair: bChair,
  coffee: (g, it) => bTable(g, it),
  side: (g, it) => bTable(g, it, true),
  dining: (g, it) => bTable(g, it),
  desk: bDesk,
  ottoman: bOttoman,
  endtable: bEndTable,
  sofatable: bSofaTable,
  bed2: bBed,
  bed1: bBed,
  nightstand: (g, it) => bDrawers(g, it, 2, 1),
  dresser: (g, it) => bDrawers(g, it, 3, 2),
  wardrobe: bWardrobe,
  counter: bKitchen,
  sink: bSink,
  range: bRange,
  fridge: bFridge,
  dishwasher: bDishwasher,
  wallcab: bWallCab,
  island: bKitchen,
  stool: bStool,
  shelf: bShelf,
  console: (g, it) => bDrawers(g, it, 1, 3),
  fireplace: bFireplaceStand,
  soundbar: bSoundbar,
  speaker: bSpeaker,
  subwoofer: bCabinetSpeaker,
  tower: bCabinetSpeaker,
  bookshelf: bCabinetSpeaker,
  tv: bTV,
  rug: bRug,
  lamp: bLamp,
  tablelamp: bTableLamp,
  plant: bPlant,
  art: bArt,
  xmastree: bXmasTree,
  wreath: bWreath,
  gifts: bGifts,
  door: bDoor,
  window: bWindow,
  opening: bOpening,
  // People, for scale. Width and depth follow the height (see personSize). They walk, sit or stand, and are left out
  // of every fit check, the list of things to fix and Find similar.
  man: bPerson,
  woman: bPerson,
};
export const CATALOG = Object.fromEntries(
  Object.entries(CATALOG_SPECS).map(([k, c]) => [k, Object.assign({}, c, { build: BUILDERS[k] })]),
);
export const SKINS = [
  ['Light', '#f1c9a5'],
  ['Medium', '#d39a72'],
  ['Tan', '#b27a52'],
  ['Brown', '#875636'],
  ['Deep', '#5a3824'],
];
const SEAT_H = 0.45; // seat height a sitting person sits at: most sofas and chairs are 42–48 cm
export const TV_SIZES = [50, 55, 75, 85, 100];
export const tvRange = (size) => [size * 0.0254 * 1.5, size * 0.0254 * 2.5];
export const ICONS = {
  sofa: '<rect x="3" y="9" width="22" height="12" rx="2"/><path d="M3 13h22M7 9v12M21 9v12"/>',
  loveseat: '<rect x="6" y="9" width="16" height="12" rx="2"/><path d="M6 13h16M9.5 9v12M18.5 9v12"/>',
  armchair: '<rect x="7" y="8" width="14" height="13" rx="2"/><path d="M7 12h14M10.5 8v13M17.5 8v13"/>',
  sectional: '<path d="M3 7h22v7h-8v8H3z"/><path d="M3 10.5h22M6 7v15M17 14h8"/>',
  recliner:
    '<rect x="6" y="6" width="16" height="12" rx="2.5"/><path d="M6 10h16M14 6v12"/><path d="M7 21.5h14" stroke-dasharray="2 1.6"/>',
  chair: '<rect x="9" y="10" width="10" height="10" rx="1"/><path d="M9 11.8h10"/>',
  coffee: '<rect x="5" y="9" width="18" height="10" rx="1.5"/>',
  side: '<circle cx="14" cy="14" r="6"/>',
  dining: '<rect x="6" y="9" width="16" height="10" rx="1"/><path d="M9 6.5h3M16 6.5h3M9 21.5h3M16 21.5h3"/>',
  desk: '<rect x="4" y="8" width="20" height="9" rx="1"/><rect x="11" y="19" width="6" height="4" rx="1"/>',
  ottoman:
    '<rect x="7" y="7" width="14" height="14" rx="3"/><rect x="9.5" y="9.5" width="9" height="9" rx="2"/>',
  endtable: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M8 8l12 12M20 8L8 20"/>',
  bed2: '<rect x="5" y="3" width="18" height="22" rx="1.5"/><rect x="7" y="5" width="6" height="3.5" rx="1"/><rect x="15" y="5" width="6" height="3.5" rx="1"/><path d="M5 12h18"/>',
  bed1: '<rect x="8" y="3" width="12" height="22" rx="1.5"/><rect x="10" y="5" width="8" height="3.5" rx="1"/><path d="M8 12h12"/>',
  nightstand: '<rect x="9" y="9" width="10" height="10" rx="1"/><path d="M12 14h4"/>',
  dresser: '<rect x="4" y="10" width="20" height="8" rx="1"/><path d="M14 10v8"/>',
  wardrobe:
    '<rect x="4" y="9" width="20" height="10"/><path d="M4 14h20M8 11.5l2 5M13 11.5l2 5M18 11.5l2 5"/>',
  counter: '<rect x="3" y="8" width="22" height="13" rx="1"/><path d="M2 8h24M14 10v11M7 12h3M18 12h3"/>',
  sink: '<rect x="3" y="8" width="22" height="13" rx="1"/><rect x="8" y="10" width="12" height="7" rx="2"/><path d="M14 12V5q0-3 3-2"/>',
  range:
    '<rect x="5" y="4" width="18" height="21" rx="1"/><rect x="8" y="15" width="12" height="7"/><circle cx="10" cy="8" r="2"/><circle cx="18" cy="8" r="2"/><path d="M8 12h12"/>',
  fridge: '<rect x="7" y="3" width="14" height="23" rx="1"/><path d="M7 17h14M10 8v5M10 20v3"/>',
  dishwasher: '<rect x="5" y="5" width="18" height="20" rx="1"/><path d="M5 10h18M10 13h8M17 7.5h3"/>',
  wallcab:
    '<rect x="3" y="6" width="22" height="15" rx="1"/><path d="M14 6v15M7 18h3M18 18h3M3 24h22" stroke-dasharray="2 1"/>',
  island: '<rect x="2" y="6" width="24" height="15" rx="1"/><path d="M4 8h20v9H4zM3 24h22"/>',
  stool: '<circle cx="14" cy="12" r="7"/><path d="M9 17l-2 8M19 17l2 8M9 22h10"/>',
  shelf: '<rect x="3" y="11" width="22" height="6"/><path d="M8.5 11v6M14 11v6M19.5 11v6"/>',
  console: '<rect x="4" y="13" width="20" height="6" rx="1"/><path d="M8 10.5h12" stroke-width="2"/>',
  fireplace:
    '<rect x="3" y="12" width="22" height="8" rx="1"/><path d="M4 10h20"/><path d="M11 18c0-2 1.5-2.5 1.5-4 1 1 1 2 1.5 2.5.5-1 1-1.5 1-2.5 1 1.5 1.5 2.5 1.5 4"/>',
  soundbar:
    '<rect x="3" y="12" width="22" height="4" rx="2"/><path d="M7 14h.01M21 14h.01" stroke-width="2"/>',
  speaker: '<circle cx="14" cy="14" r="6"/><circle cx="14" cy="14" r="2.5"/>',
  subwoofer:
    '<rect x="4" y="4" width="20" height="20" rx="1.5"/><circle cx="14" cy="14" r="7"/><circle cx="14" cy="14" r="2.5"/>',
  tower:
    '<rect x="9" y="2" width="10" height="23" rx="1"/><circle cx="14" cy="7" r="1.5"/><circle cx="14" cy="13" r="3"/><circle cx="14" cy="20" r="3"/><path d="M8 26h12"/>',
  bookshelf:
    '<rect x="6" y="3" width="16" height="22" rx="1"/><circle cx="14" cy="8" r="2"/><circle cx="14" cy="18" r="5"/><circle cx="14" cy="18" r="1.8"/>',
  sofatable:
    '<rect x="3" y="11" width="22" height="6" rx="1"/><path d="M5 13h.01M23 13h.01M5 15h.01M23 15h.01" stroke-width="2"/>',
  tv: '<path d="M5 12h18" stroke-width="2.4"/><path d="M11 16h6"/>',
  rug: '<rect x="4" y="7" width="20" height="14" rx="1" stroke-dasharray="2 1.6"/><rect x="7" y="10" width="14" height="8"/>',
  lamp: '<circle cx="14" cy="14" r="7"/><circle cx="14" cy="14" r="2"/><path d="M14 7v4M14 17v4M7 14h4M17 14h4"/>',
  tablelamp:
    '<circle cx="14" cy="14" r="5"/><circle cx="14" cy="14" r="1.5"/><rect x="6" y="6" width="16" height="16" rx="1" stroke-dasharray="2 1.6"/>',
  xmastree: '<path d="M14 2l4 6h-2l5 7h-3l6 7H4l6-7H7l5-7h-2zM12 22v4h4v-4"/>',
  wreath:
    '<circle cx="14" cy="13" r="9"/><circle cx="14" cy="13" r="5"/><path d="M14 20l-6-3v7l6-3 6 3v-7zM12 22l-2 4M16 22l2 4"/>',
  gifts:
    '<rect x="2" y="12" width="12" height="13"/><rect x="15" y="7" width="11" height="18"/><path d="M8 12v13M2 16h12M20.5 7v18M15 12h11M8 12C0 7 6 5 8 12c3-9 8-3 0 0M20 7c-8-5-2-8 0 0 3-9 8-3 0 0"/>',
  plant:
    '<circle cx="14" cy="14" r="4"/><path d="M14 4c2 3 2 5 0 6M24 14c-3 2-5 2-6 0M14 24c-2-3-2-5 0-6M4 14c3-2 5-2 6 0"/>',
  art: '<rect x="6" y="6" width="16" height="16"/><path d="M9 19l4-5 3 3 2-2 3 4"/>',
  door: '<path d="M2 22h6M20 22h6" stroke-width="2.6"/><path d="M8 22V10"/><path d="M8 10a12 12 0 0 1 12 12" stroke-dasharray="2 1.6"/>',
  window: '<path d="M1 14h3M24 14h3" stroke-width="4"/><path d="M4 12h20M4 16h20M4 12v4M24 12v4M14 12v4"/>',
  opening:
    '<path d="M1 14h6M21 14h6" stroke-width="4"/><path d="M7 18h14" stroke-dasharray="2 1.6"/><path d="M14 21v-5M12 18l2-2 2 2"/>',
  man: '<circle cx="14" cy="6" r="2.6"/><path d="M9.5 11.5h9l-1 7h-7z"/><path d="M11.5 18.5v6.5M16.5 18.5v6.5M9.5 11.5l-1.5 6M18.5 11.5l1.5 6"/>',
  woman:
    '<circle cx="14" cy="6" r="2.6"/><path d="M11.4 5.2c-.4 2.4.2 4 1 4.6M16.6 5.2c.4 2.4-.2 4-1 4.6"/><path d="M10.5 11.5h7l2 7.5h-11z"/><path d="M12 19v6M16 19v6M10.5 11.5l-1.8 5.5M17.5 11.5l1.8 5.5"/>',
};
