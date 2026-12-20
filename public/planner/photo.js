// Photo mode: path-traced renders of the current view (three-gpu-pathtracer, loaded on first use).
import { mat } from './mesh-util.js';
import { insideRoom } from '../../src/plan-core.js';
import { $ } from './dom.js';
import { room, S, hooks } from './state.js';
import { grownOutline, outlineSlab } from './room-geo.js';
import { select } from './selection.js';
import { scene, renderer, canvas, activeCam, shellGroup, invalidate } from './stage.js';
import { busyStart, busyEnd } from './busy.js';
import { toast } from './ui.js';

/* ---------- photo mode ----------
   Renders the current view with a path tracer (three-gpu-pathtracer, loaded on first use): real bounced light, soft
   shadows and reflections. It refines with every pass; moving the camera restarts it, and editing the room ends it. */
export function onSceneChange() {
  if (S.photo && !S.photo.starting) exitPhoto();
}
export async function enterPhoto() {
  if (S.photo) {
    exitPhoto();
    return;
  }
  select(null);
  S.photo = { starting: true };
  $('#stage').classList.add('photo');
  $('#photoBtn').setAttribute('aria-pressed', 'true');
  $('#photoBar').hidden = false;
  $('#photoMsg').textContent = 'Preparing the photo…';
  $('#photoSave').disabled = true;
  busyStart('photo', ['Preparing the photo…', 'Tracing light…', 'Rendering…'], 0);
  let mod;
  try {
    mod = await import('three-gpu-pathtracer');
  } catch (e) {
    console.error(e);
    busyEnd('photo');
    exitPhoto();
    toast('Couldn’t load the photo renderer. Check the internet connection and try again.');
    return;
  }
  if (!S.photo) {
    busyEnd('photo');
    return;
  }
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  if (!S.photo) {
    busyEnd('photo');
    return;
  }
  const hidden = [];
  scene.traverse((o) => {
    if (o.visible && (o.userData.photoHide || o.isLine || o.isPoints || o.isSprite)) hidden.push(o);
  });
  if (shellGroup) hidden.push(shellGroup);
  hidden.forEach((o) => (o.visible = false));
  const r = room(),
    c = activeCam().position;
  let ceiling = null;
  if (c.y < r.h - 0.05 && insideRoom(r, c.x, c.z)) {
    ceiling = outlineSlab(grownOutline(r, 0.12), 0.05, mat('#f4f4f1', { roughness: 0.9 }), r.h);
    scene.add(ceiling);
  }
  const env = new mod.GradientEquirectTexture(128);
  env.topColor.set('#dfe7ee');
  env.bottomColor.set('#6d6559');
  env.exponent = 1.5;
  env.update();
  const saved = { environment: scene.environment, intensity: scene.environmentIntensity };
  scene.environment = env;
  scene.environmentIntensity = 1;
  Object.assign(S.photo, { hidden, ceiling, env, saved });
  try {
    const pt = new mod.WebGLPathTracer(renderer);
    pt.tiles.set(2, 2);
    pt.filterGlossyFactor = 0.5;
    pt.minSamples = 1;
    pt.renderDelay = 0;
    pt.fadeDuration = 300;
    // Photo mode traces whatever the view shows: the perspective camera, or the flat plan camera from the floor plan.
    pt.setScene(scene, activeCam());
    Object.assign(S.photo, { pt, starting: false });
    busyEnd('photo');
  } catch (e) {
    console.error(e);
    busyEnd('photo');
    S.photo.starting = false;
    exitPhoto();
    toast('This device can’t render photos. It needs WebGL 2 with float textures.');
  }
}
export function exitPhoto() {
  busyEnd('photo');
  const p = S.photo;
  S.photo = null;
  $('#stage').classList.remove('photo');
  $('#photoBtn').setAttribute('aria-pressed', 'false');
  $('#photoBar').hidden = true;
  if (p) {
    if (p.pt) p.pt.dispose();
    (p.hidden || []).forEach((o) => (o.visible = true));
    if (p.ceiling) {
      scene.remove(p.ceiling);
      p.ceiling.geometry.dispose();
      p.ceiling.material.dispose();
    }
    if (p.saved) {
      scene.environment = p.saved.environment;
      scene.environmentIntensity = p.saved.intensity;
    }
    if (p.env) p.env.dispose();
  }
  S.wallSig = '';
  invalidate(true);
}
export function photoFrame(moving) {
  if (!S.photo) return false;
  if (!S.photo.pt) return true;
  if (moving) S.photo.pt.updateCamera();
  S.photo.pt.renderSample();
  const raw = S.photo.pt.samples,
    n = Math.floor(raw),
    key = n < 1 ? 'p' + Math.floor(raw * 10) : n;
  if (key !== S.photo.n) {
    S.photo.n = key;
    $('#photoSave').disabled = n < 1;
    $('#photoMsg').textContent =
      n < 1
        ? `Rendering the first pass… ${Math.round(raw * 100)}%`
        : `Photo · ${n} pass${n === 1 ? '' : 'es'} so far. It gets cleaner the longer you wait; moving the camera starts again.`;
  }
  if (S.photo.save) {
    S.photo.save = false;
    canvas.toBlob((b) => {
      if (!b) {
        toast('Couldn’t capture the image. Try again.');
        return;
      }
      const url = URL.createObjectURL(b),
        a = document.createElement('a');
      a.href = url;
      a.download = `${
        room()
          .name.replace(/[^\w\- ]+/g, '')
          .trim() || 'Room'
      } photo.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('Image saved');
    }, 'image/png');
  }
  return true;
}
$('#photoBtn').addEventListener('click', enterPhoto);
$('#photoDone').addEventListener('click', exitPhoto);
$('#photoSave').addEventListener('click', () => {
  if (S.photo) S.photo.save = true;
});

/* Render a photo on request (from chat): enter photo mode, wait for the target samples, then save the PNG.
   Resolves { ok: true, samples } or { ok: false, error } — never throws. */
export async function renderPhoto({ samples = 64, timeoutMs = 120000 } = {}) {
  try {
    if (S.photo) exitPhoto();
    await enterPhoto();
    if (!S.photo || !S.photo.pt)
      return { ok: false, error: 'This device can’t render photos. It needs WebGL 2 with float textures.' };
    const target = Math.min(512, Math.max(1, Math.round(Number(samples) || 64)));
    const start = performance.now();
    while (S.photo && S.photo.pt && S.photo.pt.samples < target) {
      if (performance.now() - start > timeoutMs)
        return { ok: false, error: 'The photo render timed out before it finished.' };
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 16)));
    }
    if (!S.photo || !S.photo.pt) return { ok: false, error: 'Photo mode closed before the render finished.' };
    const got = Math.floor(S.photo.pt.samples);
    S.photo.save = true;
    for (let i = 0; i < 20 && S.photo && S.photo.save; i++)
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 16)));
    return { ok: true, samples: got };
  } catch (e) {
    console.error(e);
    if (S.photo) exitPhoto();
    return { ok: false, error: 'Could not render the photo.' };
  }
}
