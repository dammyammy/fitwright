// three.js stage: renderer, cameras, lights, walls, floor and the ambient-occlusion map.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { T, lin, ENV_I, mat, shade, B, corners, mulberry, hashStr } from './mesh-util.js';
import {
  DEG,
  clamp,
  along,
  wallsOf,
  wallByKey,
  outline,
  parts,
  sideOf,
  sectOutline,
  isPerson,
  isWall,
  clampToRoom,
} from '../../src/plan-core.js';
import { FLOORS, floorPattern } from './palettes.js';
import { $, cssVar } from './dom.js';
import { room, S, hooks, isIn } from './state.js';
import { grownOutline, outlineSlab, paintOf, paintSplit } from './room-geo.js';

/* ---------- three setup ---------- */
export let controls = null;
// OrbitControls is created after pointerdown is registered, so a drag on furniture can switch the camera off.
export function initControls(onDown) {
  canvas.addEventListener('pointerdown', onDown);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 0.4;
  controls.maxDistance = 40;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  // Zooming changes the projection without moving either camera, so the loop's own controls.update() has nothing left to
  // report and would skip the frame. The controls' change signal asks for the frame that shows it.
  controls.addEventListener('change', () => invalidate());
  return controls;
}

export const canvasHost = $('#canvasHost'),
  overlay = $('#overlay');
export const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap; // soft edges come from shadow.radius
// Shadows are only recomputed when something in the room changes, not when the camera moves.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
// Neutral tone mapping leaves colours below about 76% brightness unchanged (so swatches read true) and rolls off highlights.
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1;
canvasHost.appendChild(renderer.domElement);
export const canvas = renderer.domElement;
export const scene = new T.Scene();
export const camera = new T.PerspectiveCamera(42, 1, 0.1, 60);
// The floor plan gets its own orthographic camera: with no perspective, a wall's top lines up with the floor under it
// and a piece's top sits over its footprint. The perspective camera stays for the 3D view and standing inside.
export const planCam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
export const activeCam = () => (S.view === 'plan' ? planCam : camera);
// The plan camera looks straight down with -z as its up, which puts the back of the room at the top of the screen and
// keeps the view exactly flat. OrbitControls is built on the perspective camera, whose up is +y, so its internal up
// basis stays right for both: the offset it works in is (0, height, 0) for the plan, where +y is up anyway.
planCam.up.set(0, 0, -1);
planCam.position.set(0, 5, 0); // a real starting point, so the first frame into the plan is never a degenerate lookAt
const hemi = new T.HemisphereLight(lin('#ffffff'), lin('#8d8578'), 0.65);
scene.add(hemi);
export const sun = new T.DirectionalLight(lin('#fff4e6'), 2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0006;
sun.shadow.radius = 3;
scene.add(sun);
scene.add(sun.target);
{
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environmentIntensity = ENV_I;
}
// Render on demand: the loop only draws when something changed. invalidate(true) also refreshes the shadows.
// invalidate(true, {shadows:false}) moves geometry without rebuilding the shadow map; call flushShadows() once the motion ends.
export function invalidate(sceneChanged, opts) {
  S.dirty = true;
  if (sceneChanged) {
    if (!opts || opts.shadows !== false) renderer.shadowMap.needsUpdate = true;
    if (typeof hooks.onSceneChange === 'function') hooks.onSceneChange();
  }
}
export function flushShadows() {
  renderer.shadowMap.needsUpdate = true;
  S.dirty = true;
}
// Floor contact shading: one canvas, drawn top-down in room space, used as the floor's (and rugs') ambient-occlusion
// map. AO only dims indirect light, so it never doubles up with the sun's shadows.
export const AO = { cv: document.createElement('canvas') };
AO.cv.width = AO.cv.height = 8;
AO.tex = new T.CanvasTexture(AO.cv);
AO.tex.shared = true;
// The floor reads the map through its own uv (channel 0); rugs read the same canvas through a floor-space uv1.
AO.rug = AO.tex.clone();
AO.rug.channel = 1;
AO.rug.shared = true;
const SKIRTED = new Set([
  'sofa',
  'loveseat',
  'armchair',
  'recliner',
  'ottoman',
  'endtable',
  'fireplace',
  'bed1',
  'bed2',
  'nightstand',
  'dresser',
  'wardrobe',
  'shelf',
  'console',
  'desk',
  'tv',
  'counter',
  'sink',
  'range',
  'fridge',
  'dishwasher',
  'island',
]);
export function softShape(x, cx, cy, w, h, rot, spread, strength, round) {
  const n = 7;
  x.save();
  x.translate(cx, cy);
  x.rotate(rot);
  for (let k = n; k >= 1; k--) {
    const e = (spread * k) / n;
    x.fillStyle = `rgba(0,0,0,${strength / n})`;
    x.beginPath();
    if (round) x.ellipse(0, 0, w / 2 + e, h / 2 + e, 0, 0, Math.PI * 2);
    else {
      const rw = w / 2 + e,
        rh = h / 2 + e,
        rr = Math.min(e + 0.02, rw, rh);
      x.moveTo(-rw + rr, -rh);
      x.arcTo(rw, -rh, rw, rh, rr);
      x.arcTo(rw, rh, -rw, rh, rr);
      x.arcTo(-rw, rh, -rw, -rh, rr);
      x.arcTo(-rw, -rh, rw, -rh, rr);
      x.closePath();
    }
    x.fill();
  }
  x.restore();
}
export function drawAO() {
  const r = room(),
    W = r.w,
    L = r.l,
    ppm = Math.min(110, 1024 / Math.max(W, L)),
    cw = Math.max(8, Math.round(W * ppm)),
    ch = Math.max(8, Math.round(L * ppm));
  // A new size needs fresh textures on the GPU: three.js allocates texture storage once, so a resized canvas would
  // otherwise only overwrite part of the old one, leaving the previous room's shading on the floor.
  if (AO.cv.width !== cw || AO.cv.height !== ch) {
    AO.cv.width = cw;
    AO.cv.height = ch;
    AO.tex.dispose();
    AO.rug.dispose();
  }
  const x = AO.cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, cw, ch);
  x.setTransform(ppm, 0, 0, ppm, cw / 2, ch / 2);
  const band = 0.4,
    edge = (x0, y0, x1, y1, w, h) => {
      const g = x.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(0,0,0,.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.fillRect(Math.min(x0, x1) - (w ? 0 : W), Math.min(y0, y1) - (h ? 0 : L), w || 2 * W, h || 2 * L);
    };
  wallsOf(r).forEach((w) => {
    const g = x.createLinearGradient(w.cx, w.cz, w.cx + w.nx * band, w.cz + w.nz * band);
    g.addColorStop(0, 'rgba(0,0,0,.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(w.a[0], w.a[1]);
    x.lineTo(w.b[0], w.b[1]);
    x.lineTo(w.b[0] + w.nx * band, w.b[1] + w.nz * band);
    x.lineTo(w.a[0] + w.nx * band, w.a[1] + w.nz * band);
    x.closePath();
    x.fill();
  });
  r.items.forEach((it) => {
    if (it.opaque || isWall(it) || it.type === 'rug' || isPerson(it) || (it.elev || 0) > 0.05) return;
    const rot = -it.rot * DEG;
    if (it.type === 'sectional' && it.style === 'angled') {
      const pts = sectOutline(it);
      x.save();
      x.translate(it.x, it.z);
      x.rotate(rot);
      x.lineJoin = 'round';
      for (let k = 7; k >= 1; k--) {
        x.fillStyle = x.strokeStyle = `rgba(0,0,0,${0.6 / 7})`;
        x.lineWidth = (0.32 * k) / 7;
        x.beginPath();
        pts.forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
        x.closePath();
        x.stroke();
        x.fill();
      }
      x.restore();
    } else if (it.type === 'sectional')
      parts(it).forEach((q) =>
        softShape(x, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.z1 - q.z0, 0, 0.16, 0.6),
      );
    else if (SKIRTED.has(it.type)) softShape(x, it.x, it.z, it.w, it.d, rot, 0.16, 0.6);
    else if (
      it.type === 'coffee' ||
      it.type === 'dining' ||
      it.type === 'chair' ||
      it.type === 'sofatable' ||
      it.type === 'stool'
    ) {
      const ins = it.type === 'chair' || it.type === 'sofatable' || it.type === 'stool' ? 0.04 : 0.09;
      softShape(x, it.x, it.z, it.w, it.d, rot, 0.3, 0.16);
      const c = Math.cos(it.rot * DEG),
        sn = Math.sin(it.rot * DEG);
      corners(it.w, it.d, ins).forEach(([lx, lz]) =>
        softShape(x, it.x + lx * c + lz * sn, it.z - lx * sn + lz * c, 0.04, 0.04, 0, 0.06, 0.5, true),
      );
    } else if (it.type === 'side') softShape(x, it.x, it.z, it.w * 0.55, it.d * 0.55, 0, 0.1, 0.5, true);
    else softShape(x, it.x, it.z, it.w * 0.8, it.d * 0.8, 0, 0.1, 0.55, true);
  });
  AO.tex.needsUpdate = true;
  AO.rug.needsUpdate = true;
  invalidate();
}
// Rugs sample the same contact map, so each rug's uv1 is its position on the floor.
export function rugUV(o) {
  const r = room();
  o.g.updateMatrixWorld(true);
  const v = new T.Vector3();
  o.g.traverse((n) => {
    if (!n.isMesh || !n.userData.floorAO) return;
    const pos = n.geometry.attributes.position,
      uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld);
      uv[i * 2] = (v.x + r.w / 2) / r.w;
      uv[i * 2 + 1] = 1 - (v.z + r.l / 2) / r.l;
    }
    n.geometry.setAttribute('uv1', new T.BufferAttribute(uv, 2));
  });
}
export const itemsGroup = new T.Group();
scene.add(itemsGroup);
export const meshes = new Map();
/* Real lights are the expensive part of the room: every one adds work to every shaded pixel, and changing how many
   there are recompiles every material. So the scene owns a fixed budget of four point lights and lends them to the
   glowing pieces nearest the view (by camera and by what the view is centred on); the rest of the glow comes from the
   emissive shades, flames and LED strips on the pieces themselves. Adding a lamp past the budget adds no light. */
const LIGHT_BUDGET = 4;
const budgetLights = Array.from({ length: LIGHT_BUDGET }, () => {
  const L = new T.PointLight(0xffffff, 0, 0, 2);
  scene.add(L);
  return L;
});
const glowPool = []; // reused entries, one per glowing piece, so ranking the budget allocates nothing per frame
const byScore = (a, b) => a.score - b.score;
function glowCount() {
  let n = 0;
  meshes.forEach((o) => {
    if (o.g.userData.glow) n++;
  });
  return n;
}
// Hands the budget to the glowing pieces nearest the camera and nearest what the view is centred on; the rest keep
// their own emissive glow. Only positions, colours and intensities change, never the number of lights.
export function updateLightBudget() {
  let n = 0;
  const cam = activeCam().position,
    tgt = controls.target;
  meshes.forEach((o) => {
    const gl = o.g.userData.glow;
    if (!gl) return;
    const e = glowPool[n] || (glowPool[n] = { x: 0, y: 0, z: 0, glow: null, score: 0 }),
      p = o.g.position,
      a = o.g.rotation.y,
      dz = gl.z || 0;
    e.x = p.x + Math.sin(a) * dz;
    e.y = p.y + gl.y;
    e.z = p.z + Math.cos(a) * dz;
    e.glow = gl;
    e.score =
      Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z) + Math.hypot(e.x - tgt.x, e.y - tgt.y, e.z - tgt.z);
    n++;
  });
  glowPool.length = n;
  glowPool.sort(byScore);
  for (let i = 0; i < budgetLights.length; i++) {
    const L = budgetLights[i],
      s = glowPool[i];
    if (s) {
      L.position.set(s.x, s.y, s.z);
      L.color.copy(s.glow.color);
      L.intensity = s.glow.intensity;
    } else L.intensity = 0;
  }
}
export let roomGroup = null,
  wallsGroup = null,
  walls = [],
  grid = null,
  slabMat = null;
// Walls are rebuilt when the room or anything on a wall changes: openings cut gaps, and the trim (baseboard,
// chair rail, panels, crown) is laid out in the stretches of wall that doors, windows and openings leave free.
let beadTex = null;
function beadTexture() {
  if (beadTex) return beadTex;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 32;
  const x = cv.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 256, 32);
  for (let i = 0; i < 8; i++) {
    const gx = i * 32;
    x.fillStyle = 'rgba(0,0,0,.30)';
    x.fillRect(gx, 0, 2, 32);
    x.fillStyle = 'rgba(0,0,0,.08)';
    x.fillRect(gx + 2, 0, 2, 32);
    x.fillStyle = 'rgba(0,0,0,.05)';
    x.fillRect(gx + 16, 0, 1, 32);
  }
  beadTex = new T.CanvasTexture(cv);
  beadTex.colorSpace = T.SRGBColorSpace;
  beadTex.wrapS = beadTex.wrapT = T.RepeatWrapping;
  beadTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return beadTex;
}
// The shell: an invisible copy of the walls (slightly thinner, so it never coincides with a visible face) plus a
// ceiling when the room has windows. It draws nothing but casts shadows, so sunlight only enters through windows
// and openings, even when the cutaway hides the walls nearest the camera.
const GHOST = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
GHOST.userData.shared = true;
export let shellGroup = null;
function ghostBox(w, h, d, x, y, z, into) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), GHOST);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = false;
  m.raycast = () => {};
  (into || shellGroup).add(m);
}
export function sunDir(r) {
  const area = {};
  r.items.forEach((i) => {
    if (i.opaque || i.type !== 'window') return;
    const k = sideOf(i, r);
    area[k] = (area[k] || 0) + i.w * i.h;
  });
  if (!Object.keys(area).length) area.none = 0;
  const [side, a] = Object.entries(area).sort((p, q) => q[1] - p[1])[0];
  if (!a) return new T.Vector3(r.w * 0.55, 7, r.l * 0.85).normalize();
  const sw = wallByKey(r, side),
    o = sw ? [-sw.nx, -sw.nz] : [0, -1],
    az = 0.45,
    el = 0.62,
    hx = o[0] * Math.cos(az) - o[1] * Math.sin(az),
    hz = o[0] * Math.sin(az) + o[1] * Math.cos(az);
  return new T.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
}
export function buildWalls() {
  if (wallsGroup) {
    scene.remove(wallsGroup);
    dispose(wallsGroup);
  }
  wallsGroup = new T.Group();
  scene.add(wallsGroup);
  walls = [];
  if (shellGroup) {
    scene.remove(shellGroup);
    dispose(shellGroup);
  }
  shellGroup = new T.Group();
  scene.add(shellGroup);
  const r = room(),
    W = r.w,
    L = r.l,
    H = r.h,
    t = 0.12,
    decor = r.decor || 'none',
    rail = clamp(r.rail || 0.9, 0.3, H - 0.3);
  const trim = mat(r.trim || '#f4f4f1', { roughness: 0.5 }),
    split = paintSplit(r),
    paintMats = {},
    paintMat = (c) => paintMats[c] || (paintMats[c] = mat(c, { roughness: 0.92 }));
  const onWalls = r.items.filter((i) => !i.opaque && isWall(i));
  onWalls.forEach((it) => clampToRoom(room(), it));
  const daylit = r.items.some((i) => i.type === 'window'),
    top = daylit ? H + 0.08 : H;
  if (daylit) ghostBox(W + 2 * t, 0.06, L + 2 * t, 0, H + 0.02, 0);
  hemi.intensity = daylit ? 0.9 : 0.65;
  scene.environmentIntensity = daylit ? ENV_I * 1.5 : ENV_I; // a ceiling keeps the sun out, so lift the fill a little
  // Each wall is built in its own frame: x along the wall (0 at its middle), z into the room, with the wall's centre
  // line at z = 0 and its inner face at z = t/2. Convex corners are closed by running each wall on by a mitre.
  const ws = wallsOf(r),
    nW = ws.length,
    mitre = (u, v) => {
      const cr = u.ux * v.uz - u.uz * v.ux,
        dt = clamp(u.ux * v.ux + u.uz * v.uz, -1, 1);
      return cr > 1e-6 ? t * Math.tan(Math.acos(dt) / 2) : 0;
    };
  ws.forEach((w, wi) => {
    const d = {
      side: w.key,
      len: w.len,
      e0: mitre(ws[(wi - 1 + nW) % nW], w),
      e1: mitre(w, ws[(wi + 1) % nW]),
    };
    const g = new T.Group(),
      tg = new T.Group(),
      gg = new T.Group();
    g.rotation.y = gg.rotation.y = Math.atan2(-w.uz, w.ux);
    g.position.set(w.cx - (w.nx * t) / 2, 0, w.cz - (w.nz * t) / 2);
    gg.position.copy(g.position);
    g.add(tg);
    shellGroup.add(gg);
    const sgn = 1,
      along0 = (o) => along(w, o.x, o.z) - w.len / 2;
    const pc = paintOf(r, d.side),
      wm = paintMat(pc.wall),
      lm = pc.lower ? paintMat(pc.lower) : null;
    const seg = (a, b, y, h, m, thick, o, into) => {
      if (b - a < 0.002 || h < 0.002) return null;
      return B(into || g, b - a, h, thick, m, (a + b) / 2, y, o, false);
    };
    const strip = (a, b, y, h, proud, m, into) =>
      seg(a, b, y, h, m, proud, sgn * (t / 2 + proud / 2), into === undefined ? tg : into);
    const blocks = onWalls
      .filter((o) => o.side === d.side)
      .map((o) => {
        const c = along0(o),
          e = o.elev || 0;
        if (o.type === 'opening')
          return { a: c - o.w / 2, b: c + o.w / 2, y0: 0, y1: Math.min(o.h, H), gap: true };
        if (o.type === 'door') return { a: c - o.w / 2 - 0.06, b: c + o.w / 2 + 0.06, y0: 0, y1: o.h + 0.06 };
        if (o.type === 'window')
          return { a: c - o.w / 2 - 0.03, b: c + o.w / 2 + 0.03, y0: e - 0.06, y1: e + o.h + 0.03 };
        return null;
      })
      .filter(Boolean);
    // the wall itself, with a hole through it for every opening, door and window
    const holes = onWalls
      .filter((o) => o.side === d.side && (o.type === 'opening' || o.type === 'door' || o.type === 'window'))
      .map((o) => {
        const c = along0(o),
          e = o.type === 'window' ? o.elev || 0 : 0;
        return { a: c - o.w / 2, b: c + o.w / 2, y0: e, y1: Math.min(e + o.h, H) };
      });
    const s0 = -d.len / 2 - d.e0,
      s1 = d.len / 2 + d.e1,
      cuts = [...new Set([s0, s1, ...holes.flatMap((o) => [o.a, o.b])])]
        .filter((v) => v >= s0 && v <= s1)
        .sort((p, q) => p - q);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i],
        b = cuts[i + 1];
      if (b - a < 0.002) continue;
      const mid = (a + b) / 2;
      let spans = [[0, H]];
      holes.forEach((o) => {
        if (mid < o.a || mid > o.b) return;
        spans = spans.flatMap(([p, q]) =>
          o.y1 <= p || o.y0 >= q
            ? [[p, q]]
            : [
                [p, o.y0],
                [o.y1, q],
              ].filter(([u, v]) => v - u > 0.002),
        );
      });
      spans.forEach(([p, q]) => {
        if (lm && p < split) {
          seg(a, b, p, Math.min(q, split) - p, lm, t, 0);
          if (q > split) seg(a, b, split, q - split, wm, t, 0);
        } else seg(a, b, p, q - p, wm, t, 0);
        const hh = (q >= H - 0.001 ? top : q) - p;
        ghostBox(b - a, hh, t - 0.04, (a + b) / 2, p, 0, gg);
      });
      // the top edge is lit as paint, never shaded by the invisible ceiling resting on it
      if (spans.length && spans[spans.length - 1][1] >= H - 0.001) {
        const cap = seg(a, b, H - 0.002, 0.004, wm, t + 0.002, 0);
        if (cap) cap.receiveShadow = false;
      }
    }
    onWalls
      .filter(
        (o) =>
          o.side === d.side &&
          (o.type === 'window' || o.type === 'door') &&
          (o.curtain === 'open' || o.curtain === 'closed'),
      )
      .forEach((o) => {
        const c = along0(o),
          e = o.elev || 0,
          cw = o.w + 0.3,
          top = e + o.h + 0.12;
        const pane = (a, b) => ghostBox(b - a, top, 0.03, (a + b) / 2, 0, t / 2 + 0.2, gg);
        if (o.curtain === 'closed') pane(c - cw / 2, c + cw / 2);
        else {
          const pw = Math.min(0.45, cw * 0.22);
          pane(c - cw / 2, c - cw / 2 + pw);
          pane(c + cw / 2 - pw, c + cw / 2);
        }
      });
    // stretches of the inner face left free between heights y0 and y1
    const free = (y0, y1) => {
      let sp = [[-d.len / 2, d.len / 2]];
      blocks.forEach((o) => {
        if (o.y1 <= y0 || o.y0 >= y1) return;
        sp = sp.flatMap(([a, b]) =>
          o.b <= a || o.a >= b
            ? [[a, b]]
            : [
                [a, o.a],
                [o.b, b],
              ].filter(([p, q]) => q - p > 0.01),
        );
      });
      return sp;
    };
    const frames = (y0, y1) => {
      if (y1 - y0 < 0.15) return;
      free(y0, y1).forEach(([a, b]) => {
        a += 0.1;
        b -= 0.1;
        const len = b - a;
        if (len < 0.2) return;
        const n = Math.max(1, Math.round(len / 1.1)),
          gap = 0.1,
          pw = (len - gap * (n - 1)) / n,
          m = 0.035,
          pr = 0.016;
        for (let i = 0; i < n; i++) {
          const x0 = a + i * (pw + gap),
            x1 = x0 + pw;
          strip(x0, x1, y0, m, pr, trim);
          strip(x0, x1, y1 - m, m, pr, trim);
          strip(x0, x0 + m, y0 + m, y1 - y0 - 2 * m, pr, trim);
          strip(x1 - m, x1, y0 + m, y1 - y0 - 2 * m, pr, trim);
        }
      });
    };
    free(0, 0.1).forEach(([a, b]) => strip(a, b, 0, 0.1, 0.016, trim, g));
    if (r.crown)
      free(H - 0.1, H).forEach(([a, b]) => {
        strip(a, b, H - 0.09, 0.09, 0.018, trim);
        strip(a, b, H - 0.045, 0.045, 0.04, trim);
      });
    if (decor !== 'none') {
      const bb = decor === 'board-batten',
        railLow = bb ? rail - 0.09 : rail - 0.03;
      free(railLow, rail + 0.035).forEach(([a, b]) => {
        if (bb) {
          strip(a, b, rail - 0.09, 0.09, 0.015, trim);
          strip(a, b, rail, 0.022, 0.035, trim);
        } else {
          strip(a, b, rail - 0.03, 0.06, 0.018, trim);
          strip(a, b, rail + 0.01, 0.025, 0.03, trim);
        }
      });
      if (decor === 'picture-frame' || decor === 'full-panel') frames(0.22, railLow - 0.1);
      if (decor === 'full-panel') frames(rail + 0.13, H - (r.crown ? 0.28 : 0.2));
      if (bb)
        free(0.1, railLow).forEach(([a, b]) => {
          const len = b - a,
            n = Math.max(1, Math.round(len / 0.45));
          for (let i = 0; i <= n; i++) {
            const c = clamp(a + (len * i) / n, a + 0.035, b - 0.035);
            strip(c - 0.035, c + 0.035, 0.1, railLow - 0.1, 0.015, trim);
          }
        });
      if (decor === 'beadboard')
        free(0.1, railLow).forEach(([a, b]) => {
          const tx = beadTexture().clone();
          tx.needsUpdate = true;
          tx.repeat.set(Math.max(0.2, (b - a) / 0.6), 1);
          strip(a, b, 0.1, railLow - 0.1, 0.008, mat(r.trim || '#f4f4f1', { map: tx, roughness: 0.6 }));
        });
    }
    wallsGroup.add(g);
    walls.push({ g, trim: tg, side: d.side, cx: w.cx, cz: w.cz, nx: w.nx, nz: w.nz });
  });
  invalidate(true);
}
// Zooming changes the projection without moving either camera, so the loop's own controls.update() has nothing left to
// report and would skip the frame. The controls' change signal asks for the frame that shows it.

export function resize() {
  const w = canvasHost.clientWidth,
    h = canvasHost.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  framePlan();
  invalidate();
}
// The plan camera frames the room's footprint plus a margin, widened to the shape of the viewport, so the whole room
// fits at any window shape. Zooming and panning then work on top of that frame; resizing the room reframes it.
export function framePlan() {
  const r = room(),
    m = Math.max(0.3, Math.max(r.w, r.l) * 0.06),
    hw = r.w / 2 + m,
    hh = r.l / 2 + m,
    a = (canvasHost.clientWidth || 1) / (canvasHost.clientHeight || 1),
    half = Math.max(hh, hw / a);
  Object.assign(planCam, { left: -half * a, right: half * a, top: half, bottom: -half });
  planCam.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvasHost);

export function dispose(o) {
  o.traverse((n) => {
    if (n.geometry) n.geometry.dispose();
    if (n.material) {
      if (n.material.map && !n.material.map.shared) n.material.map.dispose();
      if (!n.material.userData.shared) n.material.dispose();
    }
  });
}

function floorTexture(kind, pattern) {
  const F = FLOORS[kind] || FLOORS.oak;
  pattern = floorPattern(kind, pattern);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const x = cv.getContext('2d');
  x.scale(2, 2);
  const rnd = mulberry(hashStr(kind + (pattern || '')));
  const jit = (a) => '#' + shade(F.base, (rnd() - 0.5) * a).getHexString();
  x.fillStyle = F.base;
  x.fillRect(0, 0, 512, 512);
  // The texture covers 2 × 2 m (512 units), so every pattern repeats a whole number of times across it and tiles seamlessly.
  const plank = (pts) => {
    x.fillStyle = jit(0.08);
    x.beginPath();
    pts.forEach(([px, py], k) => (k ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.closePath();
    x.fill();
    x.strokeStyle = F.seam;
    x.lineWidth = 1.2;
    x.stroke();
  };
  if (F.style === 'plank' && (pattern === 'herringbone' || pattern === 'chevron')) {
    if (pattern === 'herringbone') {
      // Blocks about 9 × 35 cm at 45° to the walls: each block and its partner repeat every 32 units down and 128 across.
      const Wd = 32 / Math.SQRT2,
        Ln = 128 / Math.SQRT2,
        rot = ([u, v]) => [(u - v) / Math.SQRT2, (u + v) / Math.SQRT2];
      for (let i = -24; i <= 24; i++)
        for (let j = -6; j <= 10; j++) {
          const ox = i * Wd + j * Ln,
            oy = i * Wd - j * Ln;
          [
            [
              [ox, oy],
              [ox + Ln, oy],
              [ox + Ln, oy + Wd],
              [ox, oy + Wd],
            ],
            [
              [ox + Ln, oy + Wd - Ln],
              [ox + Ln + Wd, oy + Wd - Ln],
              [ox + Ln + Wd, oy + Wd],
              [ox + Ln, oy + Wd],
            ],
          ].forEach((r) => {
            const q = r.map(rot);
            if (
              q.every(([a]) => a < -40) ||
              q.every(([a]) => a > 552) ||
              q.every(([, b]) => b < -40) ||
              q.every(([, b]) => b > 552)
            )
              return;
            plank(q);
          });
        }
    } else {
      // Chevron: planks cut at 45° meeting in straight seams, in columns 25 cm wide.
      const cw = 64,
        sp = 32;
      for (let c = 0; c < 512 / cw; c++) {
        const x0 = c * cw,
          x1 = x0 + cw,
          up = c % 2 === 0;
        for (let k = -4; k < 512 / sp + 4; k++) {
          const y = k * sp;
          plank(
            up
              ? [
                  [x0, y],
                  [x1, y - cw],
                  [x1, y - cw + sp],
                  [x0, y + sp],
                ]
              : [
                  [x0, y - cw],
                  [x1, y],
                  [x1, y + sp],
                  [x0, y - cw + sp],
                ],
          );
        }
      }
    }
  } else if (F.style === 'plank') {
    if (pattern === 'across') x.setTransform(0, 2, 2, 0, 0, 0);
    const rows = pattern === 'wide' ? 6 : F.rows || 10,
      ph = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * ph;
      let s = -rnd() * 256;
      while (s < 512) {
        x.fillStyle = jit(0.07);
        x.fillRect(s, y, 256, ph);
        x.strokeStyle = `rgba(0,0,0,${F.grain || 0.06})`;
        x.lineWidth = 1;
        for (let k = 0; k < 4; k++) {
          const gy = y + 4 + rnd() * (ph - 8);
          x.beginPath();
          x.moveTo(s, gy);
          x.bezierCurveTo(s + 80, gy + (rnd() - 0.5) * 6, s + 170, gy + (rnd() - 0.5) * 6, s + 256, gy);
          x.stroke();
        }
        x.fillStyle = F.seam;
        x.fillRect(s, y, 1.5, ph);
        s += 256;
      }
      x.fillStyle = F.seam;
      x.fillRect(0, y, 512, 1.5);
    }
  } else if (F.style === 'tile' && pattern === 'diagonal') {
    // Square tiles turned 45°, about 35 cm a side.
    const d = 128;
    for (let i = -1; i <= 512 / d + 1; i++)
      for (let j = -1; j <= 512 / d + 1; j++)
        for (const [cx, cy] of [
          [i * d, j * d],
          [i * d + d / 2, j * d + d / 2],
        ]) {
          x.fillStyle = jit(0.04);
          x.beginPath();
          x.moveTo(cx, cy - d / 2);
          x.lineTo(cx + d / 2, cy);
          x.lineTo(cx, cy + d / 2);
          x.lineTo(cx - d / 2, cy);
          x.closePath();
          x.fill();
          x.strokeStyle = F.seam;
          x.lineWidth = 3;
          x.stroke();
        }
  } else if (F.style === 'tile' && pattern === 'offset') {
    // Rows of 50 cm tiles, each row shifted by half a tile.
    const ts = 128;
    for (let j = 0; j < 512 / ts; j++)
      for (let i = -1; i <= 512 / ts; i++) {
        const ox = i * ts + (j % 2 ? ts / 2 : 0);
        x.fillStyle = jit(0.04);
        x.fillRect(ox, j * ts, ts, ts);
        x.fillStyle = F.seam;
        x.fillRect(ox - 1.5, j * ts, 3, ts);
      }
    x.fillStyle = F.seam;
    for (let j = 0; j <= 512 / ts; j++) x.fillRect(0, j * ts - 1.5, 512, 3);
  } else if (F.style === 'tile') {
    const n = 4,
      ts = 512 / n,
      checker = pattern === 'checker';
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        x.fillStyle = checker && (i + j) % 2 ? '#' + shade(F.base, -0.22).getHexString() : jit(0.04);
        x.fillRect(i * ts, j * ts, ts, ts);
      }
    x.fillStyle = F.seam;
    for (let i = 0; i <= n; i++) {
      x.fillRect(i * ts - 1.5, 0, 3, 512);
      x.fillRect(0, i * ts - 1.5, 512, 3);
    }
  } else {
    for (let i = 0; i < 9000; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.07)';
      x.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
  }
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

export function buildRoom() {
  if (roomGroup) {
    scene.remove(roomGroup);
    dispose(roomGroup);
  }
  roomGroup = new T.Group();
  scene.add(roomGroup);
  const r = room(),
    W = r.w,
    L = r.l,
    H = r.h,
    t = 0.12;
  const tex = floorTexture(r.floor, r.floorPattern);
  tex.repeat.set(W / 2, L / 2);
  const FL = FLOORS[r.floor] || FLOORS.oak,
    fg = new T.ShapeGeometry(new T.Shape(outline(r).map(([x, z]) => new T.Vector2(x, -z)))),
    fp0 = fg.attributes.position,
    fuv = fg.attributes.uv;
  for (let i = 0; i < fp0.count; i++) fuv.setXY(i, (fp0.getX(i) + W / 2) / W, (fp0.getY(i) + L / 2) / L);
  fuv.needsUpdate = true;
  const floor = new T.Mesh(
    fg,
    mat('#ffffff', {
      map: tex,
      roughness: FL.rough || 0.6,
      aoMap: AO.tex,
      clearcoat: FL.style === 'plank' ? 0.3 : 0,
      clearcoatRoughness: 0.35,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);
  slabMat = mat(cssVar('--slab'), { roughness: 1 });
  roomGroup.add(outlineSlab(grownOutline(r, t + 0.15), 0.14, slabMat, -0.142));
  buildWalls();
  // grid lines clipped to the room: each line keeps the stretches between its crossings with the outline
  const pts = [],
    step = isIn() ? 0.3048 : 0.5,
    poly = outline(r),
    cross = (fixed, isX) => {
      const u = isX ? 0 : 1,
        v = isX ? 1 : 0,
        hit = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        if (a[u] < fixed !== b[u] < fixed) hit.push(a[v] + ((fixed - a[u]) / (b[u] - a[u])) * (b[v] - a[v]));
      });
      return hit.sort((p, q) => p - q);
    };
  for (let x = -W / 2 + step; x < W / 2 - 0.001; x += step) {
    const h = cross(x, true);
    for (let i = 0; i + 1 < h.length; i += 2) pts.push(x, 0.009, h[i], x, 0.009, h[i + 1]);
  }
  for (let z = -L / 2 + step; z < L / 2 - 0.001; z += step) {
    const h = cross(z, false);
    for (let i = 0; i + 1 < h.length; i += 2) pts.push(h[i], 0.009, z, h[i + 1], 0.009, z);
  }
  const gg = new T.BufferGeometry();
  gg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  grid = new T.LineSegments(
    gg,
    new T.LineBasicMaterial({ color: lin(cssVar('--accent')), transparent: true, opacity: 0.22 }),
  );
  grid.visible = S.view === 'plan';
  roomGroup.add(grid);
  const D = 14,
    R = Math.hypot(W, L, H) / 2 + 0.5;
  sun.position.copy(sunDir(r).multiplyScalar(D));
  sun.target.position.set(0, 0, 0);
  Object.assign(sun.shadow.camera, {
    left: -R,
    right: R,
    top: R,
    bottom: -R,
    near: Math.max(0.5, D - R - 1),
    far: D + R + 1,
  });
  sun.shadow.camera.updateProjectionMatrix();
  drawAO();
}
