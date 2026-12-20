// Camera views, the smooth camera move between them, and the hint line over the 3D view.
import { T } from './mesh-util.js';
import { $ } from './dom.js';
import { room, S } from './state.js';
import { insidePoint } from './room-geo.js';
import { activeCam, controls, planCam, framePlan, grid } from './stage.js';
import { wrightView } from './wright.js';

/* ---------- camera views ---------- */
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function tweenTo(pos, tgt, ms) {
  const cam = activeCam();
  if (reduceMotion || !ms) {
    cam.position.copy(pos);
    controls.target.copy(tgt);
    controls.update();
    return;
  }
  S.tw = {
    p0: cam.position.clone(),
    t0: controls.target.clone(),
    p1: pos,
    t1: tgt,
    s: performance.now(),
    ms,
  };
}
export function goView(v, ms) {
  S.view = v;
  const r = room(),
    size = Math.max(r.w, r.l);
  let pos, tgt;
  // The floor plan uses its own camera, so the controls follow whichever camera the view uses.
  if (controls.object !== activeCam()) controls.object = activeCam();
  if (v === 'plan') {
    pos = new T.Vector3(0, Math.max(r.h, 2.2) + 1.6, 0);
    tgt = new T.Vector3(0, 0, 0);
    planCam.zoom = 1;
    framePlan();
    controls.enableRotate = false;
    controls.mouseButtons.LEFT = T.MOUSE.PAN;
    controls.touches.ONE = T.TOUCH.PAN;
  } else {
    controls.enableRotate = true;
    controls.mouseButtons.LEFT = T.MOUSE.ROTATE;
    controls.touches.ONE = T.TOUCH.ROTATE;
    if (v === 'eye') {
      const [ex, ez, cx, cz] = insidePoint(r, 0.5);
      pos = new T.Vector3(ex, 1.6, ez);
      tgt = new T.Vector3(cx + (cx - ex) * 0.35, 1.05, cz + (cz - ez) * 0.35);
    } else {
      pos = new T.Vector3(r.w * 0.4, size * 0.95 + 1.3, r.l * 0.95 + size * 0.35 + 1.6);
      tgt = new T.Vector3(0, 0.3, 0);
    }
  }
  if (grid) grid.visible = v === 'plan';
  wrightView();
  tweenTo(pos, tgt, ms == null ? 650 : ms);
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
  showHint(
    v === 'plan'
      ? 'Drag furniture to move it · Drag empty floor to slide the view · Scroll or pinch to zoom'
      : v === 'eye'
        ? 'You are standing in the corner at eye height (1.6 m) · Drag empty space to look around'
        : 'Drag furniture to move it · Drag empty space to orbit · Right-drag to pan · Scroll or pinch to zoom',
  );
}
let hintT;
export function showHint(t) {
  const h = $('#hint');
  h.textContent = t;
  h.classList.remove('faded');
  clearTimeout(hintT);
  hintT = setTimeout(() => h.classList.add('faded'), 6000);
}
