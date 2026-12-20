// Shared three.js material, mesh and canvas-texture helpers for the planner. Everything here is created once and
// reused across furniture builders; canvas textures marked shared are never disposed with an item.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp } from '../../src/plan-core.js';

export const T = THREE;
export function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------- geometry helpers ---------- */
// Colours are authored in sRGB (what the swatches show). three's colour management converts them to linear light
// when a Color is created, and the renderer converts back to sRGB on output, so no manual conversion is needed.
export const lin = (c) => (c && c.isColor ? c.clone() : new T.Color(c));
export const ENV_I = 0.3; // how much the soft room-environment light (indirect light and reflections) contributes (scene.environmentIntensity)
export const WOOD = { roughness: 0.5 },
  FABRIC = { roughness: 0.95, sheen: 1, sheenRoughness: 0.6 },
  PAINTED = { roughness: 0.6 },
  METAL = { metalness: 0.6, roughness: 0.3 }; // maps added once the textures exist
export const mat = (c, o) => {
  o = Object.assign({ roughness: 0.78, metalness: 0 }, o || {});
  if (o.emissive) o.emissive = lin(o.emissive);
  o.color = lin(c);
  if (o.sheen && !o.sheenColor) o.sheenColor = lin(c).lerp(new T.Color(1, 1, 1), 0.35); // fabric catches light at grazing angles
  return new (o.sheen || o.clearcoat ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(o);
};
export const shade = (hex, l) => {
  const c = new T.Color(hex),
    h = {};
  c.getHSL(h, T.SRGBColorSpace);
  c.setHSL(h.h, h.s, clamp(h.l + l, 0, 1), T.SRGBColorSpace);
  return c;
}; // lighten/darken as the eye sees it
export function B(g, w, h, d, m, x, y, z, sh) {
  const me = new T.Mesh(new T.BoxGeometry(Math.max(w, 0.001), Math.max(h, 0.001), Math.max(d, 0.001)), m);
  me.position.set(x || 0, (y || 0) + h / 2, z || 0);
  me.castShadow = sh !== false;
  me.receiveShadow = true;
  g.add(me);
  return me;
}
export function RB(g, w, h, d, m, x, y, z, r, sh) {
  w = Math.max(w, 0.002);
  h = Math.max(h, 0.002);
  d = Math.max(d, 0.002);
  r = Math.min(r || 0.02, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  if (r < 0.003) return B(g, w, h, d, m, x, y, z, sh);
  const me = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
  me.position.set(x || 0, (y || 0) + h / 2, z || 0);
  me.castShadow = sh !== false;
  me.receiveShadow = true;
  g.add(me);
  return me;
}
export const noBounds = (m) => {
  m.userData.noBounds = true;
  m.userData.photoHide = true;
  return m;
}; // left out of the selection box and photos
export const noPick = (m) => {
  m.raycast = () => {};
  return noBounds(m);
}; // and can't be clicked
export function C(g, rt, rb, h, m, x, y, z, seg, open) {
  const me = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 20, 1, !!open), m);
  me.position.set(x || 0, (y || 0) + h / 2, z || 0);
  me.castShadow = true;
  me.receiveShadow = true;
  g.add(me);
  return me;
}
export const corners = (w, d, i) => [
  [-w / 2 + i, -d / 2 + i],
  [w / 2 - i, -d / 2 + i],
  [-w / 2 + i, d / 2 - i],
  [w / 2 - i, d / 2 - i],
];
export const BOOKS = [
  '#8c3b2f',
  '#2f4d6b',
  '#c9a45c',
  '#3f5b45',
  '#d8d2c4',
  '#5a4a6b',
  '#b86b4b',
  '#1f2a33',
].map((c) => {
  const m = mat(c, { roughness: 0.85 });
  m.userData.shared = true;
  return m;
});
// Shared canvas textures (never disposed with an item): a rug's border and pile, and soft fades used beyond openings.
export function sharedTex(w, h, draw, srgb) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new T.CanvasTexture(cv);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  t.shared = true;
  return t;
}
export const RUG_TEX = sharedTex(
  512,
  512,
  (x, w, h) => {
    const rnd = mulberry(7);
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.05)';
      x.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    x.strokeStyle = 'rgba(0,0,0,.16)';
    x.lineWidth = 26;
    x.strokeRect(13, 13, w - 26, h - 26);
    x.strokeStyle = 'rgba(255,255,255,.35)';
    x.lineWidth = 3;
    x.strokeRect(34, 34, w - 68, h - 68);
  },
  true,
);
// Fine fabric weave and wood grain, near-white so they only modulate the chosen colour.
export const WEAVE_TEX = sharedTex(
  256,
  256,
  (x, w, h) => {
    const rnd = mulberry(11);
    x.fillStyle = '#f4f4f4';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 4) {
      x.fillStyle = 'rgba(0,0,0,.07)';
      x.fillRect(i, 0, 1.5, h);
      x.fillStyle = 'rgba(0,0,0,.05)';
      x.fillRect(0, i, w, 1.5);
    }
    for (let i = 0; i < 5000; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.08)';
      x.fillRect(rnd() * w, rnd() * h, 1, 1);
    }
  },
  true,
);
WEAVE_TEX.wrapS = WEAVE_TEX.wrapT = T.RepeatWrapping;
WEAVE_TEX.repeat.set(5, 5);
export const GRAIN_TEX = sharedTex(
  512,
  512,
  (x, w, h) => {
    const rnd = mulberry(5);
    x.fillStyle = '#f6f6f6';
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = rnd() * h,
        a = 0.03 + rnd() * 0.07,
        amp = 2 + rnd() * 6,
        ph = rnd() * 6;
      x.strokeStyle = `rgba(60,40,20,${a})`;
      x.lineWidth = 0.6 + rnd() * 1.6;
      x.beginPath();
      for (let px = 0; px <= w; px += 8) {
        const yy = y + Math.sin((px / w) * Math.PI * 2 * (1 + rnd() * 0.02) + ph) * amp;
        px ? x.lineTo(px, yy) : x.moveTo(px, yy);
      }
      x.stroke();
    }
  },
  true,
);
WOOD.map = GRAIN_TEX;
FABRIC.map = WEAVE_TEX;
export const SOFT_TEX = sharedTex(128, 128, (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.5);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, '#000');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
});
export const FADE_TEX = sharedTex(4, 128, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#000');
  g.addColorStop(1, '#fff');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
});
export const GLOW_TEX = sharedTex(128, 128, (x, w, h) => {
  const g = x.createRadialGradient(w / 2, h * 0.85, 4, w / 2, h * 0.75, w * 0.62);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.55, '#777');
  g.addColorStop(1, '#000');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
});
