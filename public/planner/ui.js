import { T, lin } from './mesh-util.js';
import {
  clamp,
  isWall,
  itemLabel,
  wallByKey,
  wallsOf,
  shapeKind,
  isHex,
  isPerson,
  isBed,
  bedSpec,
  tvSpec,
  sectRecline,
  sectSide,
  sectMain,
  sectAngled,
  sectChaise,
  fp,
  sideOf,
  assessItem,
  fitSpotText,
  measureGaps,
  localRect,
  parts,
  refitRoomRugs,
  CORNERS,
  BED_SIZES,
  POSES,
  TREE_PALETTES,
  VERDICT,
  sentenceLabel as lbl,
  DEG,
} from '../../src/plan-core.js';
import { FIT_CATALOGUE, FIT_GROUPS, FIT_ICON, fitTypeOf } from './bridge.js';
import {
  WALL_PAINTS,
  FINISHES,
  FLOORS,
  floorPatterns,
  RUG_BORDERS,
  CURTAINS,
  TRIMS,
  DECORS,
  DECOR_ICONS,
} from './palettes.js';
import { CATALOG, ICONS, SKINS, TV_SIZES, tvRange } from './builders.js';
import { $, esc, cssVar } from './dom.js';
import {
  room,
  S,
  store,
  getItem,
  checkpoint,
  save,
  isIn,
  fmt,
  toUnit,
  unitLabel,
  updateUndo,
  roomIssueCounts,
  issueSummary,
  MAX_ROOMS,
} from './state.js';
import { wallName, roomArea, paintOf } from './room-geo.js';
import { dimLines, dims, LOCK_ICON, members, isLocked, computeDims, refreshSelColor } from './selection.js';
import {
  scene,
  slabMat,
  grid,
  planCam,
  activeCam,
  controls,
  buildRoom,
  invalidate,
  framePlan,
} from './stage.js';
import { tweenTo, goView } from './views.js';
import { syncItems } from './items.js';
import { wrightRoom } from './wright.js';

export function applyTheme() {
  scene.background = new T.Color(cssVar('--scene'));
  if (slabMat) slabMat.color.copy(lin(cssVar('--slab')));
  const ac = lin(cssVar('--accent'));
  dimLines.forEach((l) => l.material.color.copy(ac));
  if (grid) grid.material.color.copy(ac);
  refreshSelColor();
  invalidate();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
new MutationObserver(applyTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-theme'],
});

const THEME_KEY = 'fitwright.theme',
  darkQuery = matchMedia('(prefers-color-scheme: dark)');
function storedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null;
  }
}
function activeTheme() {
  return storedTheme() || (darkQuery.matches ? 'dark' : 'light');
}
function applyThemeChoice() {
  const theme = activeTheme();
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0b0d' : '#f5f5f7');
  const btn = $('#themeBtn');
  if (btn) {
    const next = theme === 'dark' ? 'light' : 'dark';
    btn.setAttribute('aria-label', `Switch to ${next} theme`);
    btn.title = `Switch to ${next} theme`;
  }
}
darkQuery.addEventListener('change', () => {
  if (!storedTheme()) applyThemeChoice();
});
const themeBtn = $('#themeBtn');
if (themeBtn)
  themeBtn.addEventListener('click', () => {
    const next = activeTheme() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
    applyThemeChoice();
  });
applyThemeChoice();

const num = (id, label, val, u) =>
  `<label class="field" for="${id}"><span>${label}</span><span class="inp"><input id="${id}" type="number" inputmode="numeric" min="0" step="1" value="${val}"><em>${u}</em></span></label>`;

export function renderTabs() {
  const b = $('#roomBtnName');
  if (b) b.textContent = room().name;
  renderRoomMenu();
}
export function renderRoomMenu() {
  const list = $('#roomList');
  if (!list) return;
  const label = $('#spaceNameLabel');
  if (label) label.textContent = store.spaceName;
  const only = store.rooms.length <= 1;
  const counts = roomIssueCounts();
  const flagged = counts.filter((n) => n > 0).length;
  const summary = $('#spaceSummary');
  if (summary) {
    summary.hidden = store.rooms.length <= 1;
    summary.textContent = flagged
      ? `${flagged} of ${store.rooms.length} rooms ${flagged === 1 ? 'has' : 'have'} something to watch`
      : `${store.rooms.length} rooms · all clear`;
    summary.classList.toggle('bad', !!flagged);
  }
  list.innerHTML = store.rooms
    .map((r, i) => {
      const n = counts[i] || 0;
      const badge = n
        ? `<i class="dot room-dot" title="${n} ${n === 1 ? 'thing' : 'things'} to watch" aria-label="${n} to watch"></i>`
        : '';
      return `<div class="room-row"><button class="room-item" type="button" role="menuitemradio" aria-checked="${i === store.current}" data-room-index="${i}"><span>${badge}${esc(r.name)}</span><small class="mono">${fmt(r.w)} × ${fmt(r.l)}</small></button><button class="room-dup" type="button" data-room-dup="${i}" aria-label="Duplicate ${esc(r.name)}" title="${store.rooms.length >= MAX_ROOMS ? `A space holds up to ${MAX_ROOMS} rooms` : 'Duplicate room'}"${store.rooms.length >= MAX_ROOMS ? ' disabled' : ''}><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="5" width="8" height="8" rx="1.4"/><path d="M3 10.5V3.5A1.5 1.5 0 014.5 2h6"/></svg></button><button class="room-del" type="button" data-room-remove="${i}" aria-label="Remove ${esc(r.name)}" title="${only ? 'A space keeps at least one room' : 'Remove room'}"${only ? ' disabled' : ''}><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></div>`;
    })
    .join('');
}
function areaText(r) {
  const a = roomArea(r);
  return isIn() ? `${Math.round(a * 10.7639)} ft²` : `${a.toFixed(1)} m²`;
}

export function paintNow(r) {
  return S.paintTarget === 'all' ? { wall: r.wall, lower: r.lower || null } : paintOf(r, S.paintTarget);
}
export function setPaint(patch) {
  const r = room();
  checkpoint();
  if (S.paintTarget === 'all') {
    if ('wall' in patch) r.wall = patch.wall;
    if ('lower' in patch) r.lower = patch.lower;
  } else {
    r.paints = r.paints || {};
    r.paints[S.paintTarget] = Object.assign(paintNow(r), patch);
  }
  buildRoom();
  renderRoomPanel();
  applyTheme();
  save();
}
function paintSwatches(attr, cur, inputId, label) {
  return `<div class="swatches">${WALL_PAINTS.map(([n, c]) => `<button class="sw" style="background:${c}" ${attr}="${c}" aria-label="${n}" title="${n}" aria-pressed="${!!cur && c.toLowerCase() === cur.toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="${inputId}" value="${cur || '#efede7'}" aria-label="${label}"></label></div>`;
}

const SHAPE_NAMES = [
    ['rect', 'Rectangle'],
    ['cut', 'Cut corner'],
    ['l', 'L-shape'],
    ['round', 'Round'],
  ],
  SHAPE_ICONS = {
    rect: '<rect x="4" y="5" width="20" height="16"/>',
    cut: '<path d="M4 5h20v10l-6 6H4z"/>',
    l: '<path d="M4 5h20v9h-9v7H4z"/>',
    round: '<ellipse cx="14" cy="13" rx="10" ry="8"/>',
  };
function shapePanelHtml(r, u) {
  const k = shapeKind(r),
    sh = r.shape || {},
    corner = sh.corner || 'fr';
  const corners = `<div class="seg sm full corner-pick" role="group" aria-label="Which corner">${Object.entries(
    CORNERS,
  )
    .map(
      ([c, n]) =>
        `<button data-scorner="${c}" aria-pressed="${c === corner}">${n.replace('-', ' ').replace(/^./, (m) => m.toUpperCase())}</button>`,
    )
    .join('')}</div>`;
  return `<div class="block-title">Shape</div><div class="shape-pick" role="group" aria-label="Room shape">${SHAPE_NAMES.map(([v, n]) => `<button type="button" data-shape="${v}" aria-pressed="${v === k}"><svg viewBox="0 0 28 26" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${SHAPE_ICONS[v]}</svg><span>${n}</span></button>`).join('')}</div>
  ${
    k === 'cut'
      ? `${corners}<div class="fields">${num('r-cut', 'Cut along each wall', toUnit(sh.size || 0.8), u)}</div>`
      : k === 'l'
        ? `${corners}<div class="fields">${num('r-nw', 'Cut-out width', toUnit(sh.w || r.w / 2), u)}${num('r-nd', 'Cut-out depth', toUnit(sh.d || r.l / 2), u)}</div>`
        : k === 'round'
          ? '<p class="muted small" style="margin:0">Width and length are the room’s widest points. The curved wall is made of straight sections about 90 cm long, so a door or window fits on one.</p>'
          : ''
  }`;
}
export function paintPanelHtml(r, u) {
  if (S.paintTarget !== 'all' && !wallByKey(r, S.paintTarget)) S.paintTarget = 'all';
  const cur = paintNow(r),
    two = !!cur.lower,
    own = Object.keys(r.paints || {}).filter(
      (k) => wallByKey(r, k) && r.paints[k] && isHex(r.paints[k].wall),
    );
  const wallsList = (ks) => {
    const n = ks.map((k) => wallName(k, r));
    return n.length < 2 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  };
  const note =
    S.paintTarget === 'all'
      ? own.length
        ? `<small class="muted">The ${wallsList(own)} wall${own.length > 1 ? 's have their' : ' has its'} own paint.</small>`
        : ''
      : own.includes(S.paintTarget)
        ? `<div class="paint-note"><small class="muted">The ${wallName(S.paintTarget, r)} wall has its own paint.</small><button class="btn sm" data-act="paint-reset">Paint it like the others</button></div>`
        : `<small class="muted">Pick a colour to paint only the ${wallName(S.paintTarget, r)} wall.</small>`;
  const where =
    r.decor !== 'none'
      ? `<small class="muted">The colours meet at the ${r.decor === 'board-batten' ? 'top rail' : 'chair rail'}.</small>`
      : `<div class="fields">${num('r-split', 'Colours meet at', toUnit(r.split || 1), u)}</div>`;
  return `${
    shapeKind(r) === 'rect'
      ? `<div class="seg sm paint-target" role="group" aria-label="Which walls to paint: all, or one wall on its own">${[
          ['all', 'All'],
          ['n', 'Back'],
          ['s', 'Front'],
          ['w', 'Left'],
          ['e', 'Right'],
        ]
          .map(
            ([k, n]) =>
              `<button data-ptarget="${k}" aria-pressed="${k === S.paintTarget}">${n}${k !== 'all' && own.includes(k) ? ' •' : ''}</button>`,
          )
          .join('')}</div>`
      : `<label class="field wide" for="paintSel"><span>Which walls</span><select id="paintSel" class="paint-target"><option value="all"${S.paintTarget === 'all' ? ' selected' : ''}>All walls</option>${wallsOf(
          r,
        )
          .map(
            (w) =>
              `<option value="${w.key}"${w.key === S.paintTarget ? ' selected' : ''}>The ${esc(w.name)} wall${own.includes(w.key) ? ' (own paint)' : ''}</option>`,
          )
          .join('')}</select></label>`
  }
  ${note}
  <div class="seg sm paint-tone" role="group" aria-label="One or two colours"><button data-tone="one" aria-pressed="${!two}">One colour</button><button data-tone="two" aria-pressed="${two}">Top and bottom</button></div>
  ${two ? '<small class="paint-sub">Top</small>' : ''}${paintSwatches('data-wall', cur.wall, 'r-wallc', 'Pick any wall colour')}
  ${two ? `<small class="paint-sub">Bottom</small>${paintSwatches('data-lower', cur.lower, 'r-lowerc', 'Pick any colour for the bottom of the wall')}${where}` : ''}`;
}
export function renderRoomPanel() {
  const r = room(),
    u = unitLabel();
  $('#roomPanel').innerHTML =
    `<div class="panel-head"><div><div class="eyebrow">The room</div><h3>${esc(r.name)}</h3></div><span class="chip">${areaText(r)}</span></div><p class="muted small" style="margin:0">Tap a piece to edit it, or a wall to paint it.</p>
  <label class="field wide" for="space-name"><span>Space</span><input id="space-name" value="${esc(store.spaceName)}" maxlength="60"></label>
  <label class="field wide" for="r-name"><span>Room name</span><input id="r-name" value="${esc(r.name)}" maxlength="40"></label>
  <div class="fields three">${num('r-w', 'Width', toUnit(r.w), u)}${num('r-l', 'Length', toUnit(r.l), u)}${num('r-h', 'Ceiling', toUnit(r.h), u)}</div>
  ${shapePanelHtml(r, u)}
  <div class="block-title">Wall paint</div>
  ${paintPanelHtml(r, u)}
  <div class="block-title">Wall trim</div>
  <div class="decor">${DECORS.map(([k, n]) => `<button data-decor="${k}" aria-pressed="${k === r.decor}"><svg viewBox="0 0 42 27" fill="none" stroke="currentColor" stroke-width="1.1" aria-hidden="true">${DECOR_ICONS[k]}</svg><span>${esc(n)}</span></button>`).join('')}</div>
  ${r.decor !== 'none' ? `<div class="fields">${num('r-rail', r.decor === 'board-batten' ? 'Top rail height' : 'Chair rail height', toUnit(r.rail), u)}</div>` : ''}
  <div class="block-title">Trim colour</div>
  <div class="swatches">${TRIMS.map(([n, c]) => `<button class="sw" style="background:${c}" data-trim="${c}" aria-label="${n} trim" title="${n}" aria-pressed="${c.toLowerCase() === r.trim.toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="r-trimc" value="${r.trim}" aria-label="Pick any trim colour"></label></div>
  <label class="check" for="r-crown"><input type="checkbox" id="r-crown" ${r.crown ? 'checked' : ''}>Crown moulding along the ceiling</label>
  <div class="block-title">Floor</div>
  <div class="floors">${Object.entries(FLOORS)
    .map(
      ([k, f]) =>
        `<button class="floor" data-floor="${k}" aria-pressed="${k === r.floor}"><i style="background:${f.base}"></i><span>${f.label}</span></button>`,
    )
    .join('')}</div>
  ${
    floorPatterns(r.floor).length
      ? `<div class="block-title">Pattern</div><div class="floor-patterns" role="group" aria-label="Floor pattern">${floorPatterns(
          r.floor,
        )
          .map(
            ([k, l]) =>
              `<button class="floor" data-fpattern="${k}" aria-pressed="${k === r.floorPattern}"><span>${l}</span></button>`,
          )
          .join('')}</div>`
      : ''
  }`;
}
export const CAT_COLLAPSED_KEY = 'fitwright-catalog-collapsed';
try {
  const saved = JSON.parse(localStorage.getItem(CAT_COLLAPSED_KEY) || '[]');
  if (Array.isArray(saved)) S.catCollapsed = new Set(saved.filter((g) => typeof g === 'string'));
} catch {}
export function filterCatalog() {
  const q = $('#catSearch').value.trim().toLowerCase();
  document.querySelectorAll('#catalog .cat-group').forEach((g) => {
    let any = false;
    g.querySelectorAll('.cat,.tv-size').forEach((b) => {
      const k = b.dataset.add,
        c = FIT_CATALOGUE[k] || CATALOG[k],
        hit = !q || (c.label + ' ' + k + (k === 'tv' ? ' television screen' : '')).toLowerCase().includes(q);
      b.hidden = !hit;
      any = any || hit;
    });
    g.hidden = !any;
    const open = !!q || !S.catCollapsed.has(g.dataset.catgroup);
    g.querySelector('.cat-toggle').setAttribute('aria-expanded', String(open));
    g.querySelector('.cat-body').hidden = !open;
  });
}
export function renderCatalog() {
  const icons = ICONS;
  const html = FIT_GROUPS.map(([g, list], n) => {
    const body = list
      .map((k) => {
        const c = FIT_CATALOGUE[k],
          ic = icons[FIT_ICON[k]] || icons.sofa;
        return (
          '<button class="cat" data-add="' +
          k +
          '"><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true">' +
          ic +
          '</svg><span><b>' +
          esc(c.label) +
          '</b><small data-dims="' +
          k +
          '"></small></span></button>'
        );
      })
      .join('');
    const extra = g === 'TV' ? tvCatalogHtml() : '';
    return (
      '<div class="cat-group" data-catgroup="' +
      g +
      '"><button class="cat-toggle" type="button" aria-expanded="true" aria-controls="cat-body-' +
      n +
      '"><span class="block-title">' +
      g +
      '</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg></button><div class="cat-body" id="cat-body-' +
      n +
      '">' +
      extra +
      '<div class="cat-grid">' +
      body +
      '</div></div></div>'
    );
  }).join('');
  $('#catalog').innerHTML = html;
  renderCatalogDims();
  filterCatalog();
}
function tvCatalogHtml() {
  return `<div class="seg sm" role="group" aria-label="Where new TVs go"><button data-tvmount="stand" aria-pressed="${S.tvMountPref === 'stand'}">On a stand</button><button data-tvmount="wall" aria-pressed="${S.tvMountPref === 'wall'}">On the wall</button></div>
  <div class="tv-sizes">${TV_SIZES.map((s) => `<button class="tv-size" data-add="tv" data-size="${s}" title="Add a ${s}″ TV"><b>${s}″</b><small data-tvw="${s}"></small></button>`).join('')}</div>
  <small class="muted">Size is the screen diagonal. The number under it is the TV’s width.</small>`;
}
export function renderCatalogDims() {
  document.querySelectorAll('[data-tvw]').forEach((el) => {
    const w = tvSpec(+el.dataset.tvw, 'stand').w;
    el.textContent = isIn() ? `${toUnit(w)}″` : `${toUnit(w)}cm`;
  });
  document.querySelectorAll('[data-dims]').forEach((el) => {
    const c = FIT_CATALOGUE[el.dataset.dims];
    if (!c) return;
    if (el.dataset.dims === 'tv') {
      el.textContent = `${c.screen_inches}″`;
      return;
    }
    el.textContent = isIn() ? `${toUnit(c.w / 100)}×${toUnit(c.d / 100)} in` : `${c.w}×${c.d} cm`;
  });
}

function listLabel(i, items) {
  const base = itemLabel(i);
  if (isWall(i)) return `${base} · ${wallName(i.side)} wall`;
  const same = items.filter((o) => !isWall(o) && itemLabel(o) === base);
  return same.length > 1 ? `${base} ${same.indexOf(i) + 1}` : base;
}
export function renderItemList() {
  const r = room(),
    shown = r.items.filter((i) => !i.opaque);
  $('#itemCount').textContent = shown.length;
  $('#itemList').innerHTML = shown.length
    ? shown
        .map(
          (i) =>
            `<li><button data-sel="${i.id}" aria-current="${i.id === S.selectedId}"><span class="nm">${i.locked ? '<span role="img" aria-label="Locked">' + LOCK_ICON + '</span> ' : ''}${esc(listLabel(i, shown))}</span><span class="mono">${fmt(i.w)} × ${fmt(i.d)}</span>${(S.warnings[i.id] || []).length ? '<i class="dot" title="Needs attention"></i>' : ''}</button></li>`,
        )
        .join('')
    : '<li class="muted small">Empty room. Add a piece from the list above.</li>';
}
export function updateChip() {
  const r = room(),
    n = S.problems.length,
    b = $('#checksBtn');
  $('#roomChip').textContent = `${fmt(r.w)} × ${fmt(r.l)} · ${areaText(r)}`;
  b.textContent = issueSummary(S.problems);
  b.classList.toggle('bad', !!n);
  b.setAttribute('aria-disabled', String(!n));
  b.title = n ? 'See what needs a look' : 'No clashes, blocked doors, windows or walkways';
  const tc = $('#tabChecks');
  if (tc) {
    tc.textContent = n ? String(n) : 'All clear';
    tc.parentElement.classList.toggle('bad', !!n);
  }
  wrightRoom();
  if (n && !$('#checks').hidden) renderChecks();
}

function fitCtx(it) {
  return { warnings: S.warnings, levels: S.levels, dims: measureGaps(room(), it), unit: store.unit };
}
function assess(it) {
  return assessItem(room(), it, fitCtx(it));
}

export function fitSpotMessage(it, turned) {
  return fitSpotText(room(), it, turned, fitCtx(it));
}
function verdictHtml(it) {
  const a = assess(it),
    reasons = a.out.slice().sort((x, y) => (x.lv === 'no' ? 0 : 1) - (y.lv === 'no' ? 0 : 1));
  return `<div class="verdict v-${a.v}" role="status"><b>${VERDICT[a.v]}</b>${reasons.map((o) => `<span class="lv-${o.lv}">${esc(o.text)}</span>`).join('')}
    <div class="v-acts">${a.v === 'no' ? '<button type="button" class="btn sm" data-act="fitspot">Find a spot where it fits</button>' : ''}${it.link ? `<a class="btn sm primary" href="${esc(it.link)}" target="_blank" rel="noopener">Buy it</a>` : ''}</div></div>`;
}
export function renderChecks() {
  $('#checksTitle').textContent = issueSummary(S.problems);
  $('#checksList').innerHTML = S.problems
    .map((q) => {
      const it = getItem(q.ids[0]);
      return it
        ? `<li><button type="button" data-check="${q.ids[0]}" aria-current="${q.ids[0] === S.selectedId}"><b>${esc(q.text)}</b><span>Show me</span></button></li>`
        : '';
    })
    .join('');
}
export function focusItem(it) {
  const f = fp(it),
    boxes = members(it).map(fp),
    size = Math.max(
      it.w,
      it.d,
      it.h,
      0.4,
      Math.max(...boxes.map((b) => b.x1)) - Math.min(...boxes.map((b) => b.x0)),
      Math.max(...boxes.map((b) => b.z1)) - Math.min(...boxes.map((b) => b.z0)),
    ),
    c = new T.Vector3((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, (f.z0 + f.z1) / 2);

  if (S.view === 'plan') {
    planCam.zoom = clamp(planCam.top / size, 1, 12);
    planCam.updateProjectionMatrix();
    tweenTo(new T.Vector3(c.x, planCam.position.y, c.z), new T.Vector3(c.x, 0, c.z), 650);
    return;
  }
  if (S.view === 'eye') goView('overview', 0);
  let dir;
  if (isWall(it)) {
    const w = wallByKey(room(), sideOf(it, room()));
    dir = new T.Vector3(w.nx, 0.55, w.nz);
  } else {
    dir = activeCam().position.clone().sub(controls.target);
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1);
    dir.normalize();
    dir.y = 0.9;
  }
  dir.normalize();
  tweenTo(c.clone().add(dir.multiplyScalar(Math.max(2.4, size * 2.6))), c, 650);
}

export function renderInspector() {
  const el = $('#inspector'),
    found = S.selectedId && getItem(S.selectedId),
    it = found && !found.opaque ? found : null;
  el.hidden = !it;
  $('#roomPanel').hidden = !!it;
  if (!it) {
    el.innerHTML = `<div class="empty" style="display:flex;flex-direction:column;gap:8px"><div class="eyebrow">Nothing selected</div><h2>Tap a piece to edit it</h2>
    <p>Pick anything in the room to move, resize, turn or recolour it. Blue lines show how much space is left around it.</p></div>
`;
    return;
  }
  const c = CATALOG[it.type],
    u = unitLabel();
  const facts = [
    isWall(it) ? `On the ${wallName(it.side)} wall` : '',
    `${fmt(it.w)} × ${fmt(isWall(it) ? it.h : it.d)}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const colourName = (FINISHES.find(([, col]) => col.toLowerCase() === String(it.color).toLowerCase()) ||
    [])[0];
  el.innerHTML = `<div class="insp-head"><div class="eyebrow">${it.type === 'tv' ? (it.mount === 'wall' ? 'TV · wall-mounted' : 'TV · on a stand') : c.group}</div><h2>${esc(itemLabel(it))}</h2><p class="facts">${esc(facts)}</p></div>
  <div class="act-row"><button class="btn" type="button" data-act="lock" aria-pressed="${!!it.locked}">${LOCK_ICON} ${it.locked ? 'Unlock' : 'Lock'}</button>${!isWall(it) ? '<button class="btn" type="button" data-act="group">Group with…</button>' : ''}</div>
  ${S.groupPick ? '<p class="muted small" role="status">Tap another piece to group them. Tap empty space or press Esc to cancel.</p>' : ''}
  ${!isWall(it) && members(it).length > 1 ? `<p class="muted small">Grouped with ${members(it).length - 1} other ${members(it).length === 2 ? 'piece' : 'pieces'}. <button type="button" class="btn sm" data-act="ungroup">Ungroup</button></p>` : ''}
  ${isLocked(it) ? '<p class="muted small" role="status">Locked. Unlock this piece and any locked group members to move, turn, resize or remove it.</p>' : ''}
  <div id="warns"></div>
  ${(() => {
    const grp = (FIT_GROUPS.find(([, l]) => l.includes(fitTypeOf(it))) || [])[0];
    const same = grp ? FIT_GROUPS.find(([g]) => g === grp)[1] : [];
    return same.length < 2
      ? ''
      : `<label class="field wide type-pick" for="f-type"><span>Change type</span><select id="f-type">${same.map((k) => `<option value="${k}"${k === fitTypeOf(it) ? ' selected' : ''}>${esc(FIT_CATALOGUE[k].label)}</option>`).join('')}</select></label>`;
  })()}
  ${
    it.type === 'rug'
      ? `<div class="block-title">Fit to the room</div><div class="rug-borders" role="group" aria-label="Fit the rug to the room">${RUG_BORDERS.map(([b, l]) => `<button class="tv-size" data-rugborder="${b}" aria-pressed="${it.roomRug === b}"><b>${b === 0 ? l : fmt(b)}</b><small>${b === 0 ? 'no border' : 'border'}</small></button>`).join('')}</div>
  <p class="muted small" style="margin:0">${it.roomRug != null ? (it.roomRug === 0 ? 'Covers the whole floor, and follows the room if you resize it.' : `Fills the room with ${fmt(it.roomRug)} of floor showing around it, and follows the room if you resize it.`) : 'Size it to the room, with a border of floor showing around it, or wall to wall.'}</p>`
      : ''
  }
  ${
    isBed(it)
      ? `<div class="block-title">Bed size</div><div class="bed-sizes" style="margin-top:0">${BED_SIZES.map(
          ([k, l]) => {
            const b = bedSpec(k);
            return `<button class="tv-size" data-bedsize="${k}" aria-pressed="${it.bedSize === k}" title="${l}" aria-label="${l}"><b>${b.short}</b><small>${toUnit(b.mw)}×${toUnit(b.ml)}${isIn() ? '″' : ''}</small></button>`;
          },
        ).join('')}</div>
  <p class="muted small" style="margin:0">${bedSpec(it.bedSize) ? `${bedSpec(it.bedSize).label} mattress. The frame is set ${fmt(0.08)} wider and ${fmt(0.15)} longer; change Width and Depth below to match the one you’re looking at.` : 'Pick a mattress size, or type the frame’s size below.'}</p>`
      : ''
  }
  ${
    it.type === 'xmastree'
      ? `<div class="block-title">Tree height</div><div class="tv-sizes tree-heights" role="group" aria-label="Tree height">${[152, 183, 198, 213, 229, 244, 274].map((h, n) => `<button class="tv-size" data-treeheight="${h}" aria-pressed="${Math.abs(it.h - h / 100) < 0.005}" title="${[5, 6, 6.5, 7, 7.5, 8, 9][n]} ft"><b>${[5, 6, 6.5, 7, 7.5, 8, 9][n]} ft</b><small>${toUnit(h / 100)}${isIn() ? '″' : ' cm'}</small></button>`).join('')}</div>
  <div class="block-title">Lights</div><div class="seg full" role="group" aria-label="Lights"><button data-lights="on" aria-pressed="${it.lights !== false}">On</button><button data-lights="off" aria-pressed="${it.lights === false}">Off</button></div>
  <div class="block-title">Decorations</div><div class="tree-decor" role="group" aria-label="Decorations">${[
    ['none', 'None'],
    ['baubles', 'Baubles'],
    ['garland', 'Baubles and garland'],
  ]
    .map(
      ([k, l]) =>
        `<button class="tv-size" data-treedecor="${k}" aria-pressed="${(it.decor || 'none') === k}">${l}</button>`,
    )
    .join('')}</div>
  ${it.decor ? `<div class="block-title">Bauble colour</div><div class="tree-palettes" role="group" aria-label="Bauble colour">${TREE_PALETTES.map(([k, l, cs]) => `<button data-baublecolors="${k}" aria-pressed="${(it.baubleColors || 'red-gold') === k}"><span class="tree-swatches" aria-hidden="true">${cs.map((c) => `<i style="--bauble:${c}"></i>`).join('')}</span>${l}</button>`).join('')}</div>` : ''}`
      : ''
  }
  ${
    it.type === 'tv'
      ? `<div class="block-title">Screen size</div><div class="tv-sizes">${TV_SIZES.map((s) => `<button class="tv-size" data-tvsize="${s}" aria-pressed="${s === it.size}" aria-label="${s} inch"><b>${s}″</b></button>`).join('')}</div>
  <div class="block-title">Mounting</div><div class="seg full" role="group" aria-label="Mounting"><button data-mount="stand" aria-pressed="${it.mount !== 'wall'}">On a stand</button><button data-mount="wall" aria-pressed="${it.mount === 'wall'}">On the wall</button></div>
  <div class="view-note" id="tvview"></div>`
      : ''
  }
  ${
    it.type === 'sectional'
      ? `<div class="block-title">Style</div><div class="seg full" role="group" aria-label="Sofa style"><button data-sstyle="chaise" aria-pressed="${it.style !== 'corner' && it.style !== 'angled'}">With a chaise</button><button data-sstyle="corner" aria-pressed="${it.style === 'corner'}" title="Seats along both sides">Corner</button><button data-sstyle="angled" aria-pressed="${it.style === 'angled'}">Angled corner</button></div>${it.style === 'angled' ? '<p class="muted small" style="margin:0">For a sofa listed by section lengths, use the overall width and depth from the listing, or add up the straight sections plus about 0.7 × the angled corner on each side.</p>' : ''}
  <div class="block-title">${it.style === 'corner' || it.style === 'angled' ? 'Long side' : 'Chaise'}</div><div class="seg full" role="group" aria-label="Which side"><button data-chaise="left" aria-pressed="${it.chaise !== 'right'}">On the left</button><button data-chaise="right" aria-pressed="${it.chaise === 'right'}">On the right</button></div><p class="muted small" style="margin:0">Left and right as you sit on it.</p>
  <label class="field wide"><span>Reclining seats</span><select id="f-recline">${[
    ['none', 'None'],
    ['ends', 'Both ends'],
    ['left', 'Left end'],
    ['right', 'Right end'],
  ]
    .map(([k, l]) => `<option value="${k}"${(it.recline || 'none') === k ? ' selected' : ''}>${l}</option>`)
    .join('')}</select></label>
  ${it.recline ? `<div class="fields">${num('f-reclineDepth', 'Footrest reaches', toUnit(sectRecline(it).depth), u)}${num('f-wallGap', 'Room behind to recline', toUnit(sectRecline(it).gap), u)}</div><p class="muted small" style="margin:0">Use the listing's reclined depth minus its upright depth, and its wall clearance.</p>` : ''}`
      : ''
  }
  ${
    it.type === 'door'
      ? `<div class="block-title">Opens as</div><div class="seg full door-styles" role="group" aria-label="How the door opens">${[
          ['hinged', 'Hinged'],
          ['double', 'Double'],
          ['sliding', 'Sliding'],
          ['bifold', 'Bifold closet'],
        ]
          .map(
            ([k, l]) =>
              `<button data-dstyle="${k}" aria-pressed="${(it.style || 'hinged') === k}">${l}</button>`,
          )
          .join('')}</div>
  ${!it.style || it.style === 'double' ? `<div class="block-title">Swings</div><div class="seg full" role="group" aria-label="Which way the door swings"><button data-dswing="in" aria-pressed="${it.swing !== 'out'}">Into the room</button><button data-dswing="out" aria-pressed="${it.swing === 'out'}">Out of the room</button></div>` : ''}
  ${!it.style ? `<div class="block-title">Hinges</div><div class="seg full" role="group" aria-label="Which side the hinges are on"><button data-dhinge="left" aria-pressed="${it.hinge !== 'right'}">On the left</button><button data-dhinge="right" aria-pressed="${it.hinge === 'right'}">On the right</button></div><p class="muted small" style="margin:0">Left and right as you face the door from inside the room.</p>` : ''}
  ${
    it.style !== 'bifold'
      ? `<div class="block-title">Glass</div><div class="seg full door-glass" role="group" aria-label="Glass">${[
          ['none', 'None'],
          ['panel', 'Window panel'],
          ['full', 'Glass'],
        ]
          .map(
            ([k, l]) =>
              `<button data-glass="${k}" aria-pressed="${(it.glass || 'none') === k}">${l}</button>`,
          )
          .join('')}</div>`
      : ''
  }`
      : ''
  }
  ${
    it.type === 'window' || it.type === 'door'
      ? `<div class="block-title">Curtains</div><div class="seg full" role="group" aria-label="Curtains"><button data-curtain="none" aria-pressed="${it.curtain !== 'open' && it.curtain !== 'closed'}">None</button><button data-curtain="open" aria-pressed="${it.curtain === 'open'}">Open</button><button data-curtain="closed" aria-pressed="${it.curtain === 'closed'}">Closed</button></div>
  ${it.curtain === 'open' || it.curtain === 'closed' ? `<div class="swatches">${CURTAINS.map(([n, c]) => `<button class="sw" style="background:${c}" data-ccolor="${c}" aria-label="${n} curtains" title="${n}" aria-pressed="${c.toLowerCase() === String(it.curtainColor || '').toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="f-ccolor" value="${it.curtainColor || '#55585b'}" aria-label="Pick any curtain colour"></label></div><p class="muted small" style="margin:0">Floor-length, on a rail 12 cm above the ${it.type === 'door' ? 'door' : 'window'} and 15 cm past each side. They stand about 25 cm out from the wall.</p>` : ''}`
      : ''
  }
  ${
    isPerson(it)
      ? `<div class="block-title">Pose</div><div class="seg full" role="group" aria-label="Pose">${POSES.map(([k, l]) => `<button data-pose="${k}" aria-pressed="${(it.pose || 'stand') === k}">${l}</button>`).join('')}</div>
  <p class="muted small" style="margin:0">${it.pose === 'walk' ? 'Walks forward and back from where it stands. Turn it to change direction.' : it.pose === 'sit' ? 'Sits at a 45 cm seat. Drag it onto a sofa or chair.' : 'For scale: see how the room feels around a real person.'}</p>
  <div class="block-title">Size</div><div class="fields">${num('f-h', 'Height', toUnit(it.h), u)}${it.pose === 'walk' ? num('f-walk', 'Walks', toUnit(it.walk || 1.5), u) : ''}</div>
  <div class="block-title">Skin</div><div class="swatches">${SKINS.map(([n, col]) => `<button class="sw" style="background:${col}" data-skin="${col}" aria-label="${n} skin" title="${n}" aria-pressed="${col === it.skin}"></button>`).join('')}</div>`
      : ''
  }
  ${it.type === 'recliner' ? '<p class="muted small" style="margin:0">The dashed area in front is where the footrests go when it reclines. Most recliners also need 10–30 cm behind them; wall-hugger models need less.</p>' : ''}
  ${isPerson(it) ? '' : `<div class="block-title">Size</div><div class="fields">${num('f-w', 'Width', toUnit(it.w), u)}${num('f-d', 'Depth', toUnit(it.d), u)}${c.flat ? '' : num('f-h', 'Height', toUnit(it.h), u)}${c.noElev ? '' : num('f-e', 'Off the floor', toUnit(it.elev || 0), u)}${it.type === 'sectional' ? num('f-md', 'Main depth', toUnit(sectMain(it)), u) + num('f-cw', it.style === 'corner' || it.style === 'angled' ? 'Long side depth' : 'Chaise width', toUnit(sectChaise(it)), u) : ''}</div>`}
  ${
    isWall(it)
      ? `<p class="muted small" style="margin:0">On the ${wallName(it.side)} wall. Drag to slide it along, or toward another wall to move it there.${it.type === 'opening' ? ' Set the height to the ceiling for a fully open wall, or lower it to add a beam above.' : ''}</p>`
      : `<div class="block-title">Rotate</div><div class="rot"><button class="btn" data-rot="-90" aria-label="Rotate 90° left">↺ 90</button><button class="btn" data-rot="-15" aria-label="Rotate 15° left">−15</button><output id="rotv" class="mono">${Math.round(it.rot)}°</output><button class="btn" data-rot="15" aria-label="Rotate 15° right">+15</button><button class="btn" data-rot="90" aria-label="Rotate 90° right">90 ↻</button></div>`
  }
  ${c.fixedColor ? '' : `<div class="block-title">${isPerson(it) ? 'Clothes' : 'Colour'}${colourName ? ` · <span class="cname">${esc(colourName)}</span>` : ''}</div><div class="swatches">${FINISHES.map(([n, col]) => `<button class="sw" style="background:${col}" data-color="${col}" aria-label="${n}" title="${n}" aria-pressed="${col.toLowerCase() === String(it.color).toLowerCase()}"></button>`).join('')}<label class="sw custom" title="Any colour"><input type="color" id="f-color" value="${it.color}" aria-label="Pick any colour"></label></div>`}
  ${
    it.type === 'opening' || isPerson(it)
      ? ''
      : `<div class="block-title">The product</div>
  <label class="field wide" for="f-name"><span>Name</span><input id="f-name" maxlength="60" value="${esc(it.name || '')}" placeholder="${esc(CATALOG[it.type].label)}"></label>`
  }
  <div class="block-title">Space around it</div><div id="gaps"></div>
  <div class="act-row"><button class="btn" data-act="dup">Duplicate</button><button class="btn danger" data-act="del">Remove</button></div>`;
  if (isLocked(it))
    el.querySelectorAll(
      'input[type=number],#f-type,#f-recline,[data-rot],[data-tvsize],[data-treeheight],[data-mount],[data-rugborder],[data-bedsize],[data-dstyle],[data-sstyle],[data-chaise]',
    ).forEach((f) => (f.disabled = true));
  updateClearance();
}
export function updateClearance() {
  const g = $('#gaps');
  if (!g) return;
  const it = getItem(S.selectedId);
  if (!it) return;
  const target = (d) => (d.to === 'wall' ? 'wall' : esc(d.to.charAt(0).toLowerCase() + d.to.slice(1))),
    line = (l, v) => `<li><span>${l}</span><span class="mono">${v}</span></li>`;
  const extra = dims
    .filter((d) => d.to === 'floor' || d.to === 'centre')
    .map((d) =>
      line(d.to === 'floor' ? 'Bottom edge off the floor' : 'Screen centre off the floor', fmt(d.gap)),
    )
    .join('');
  if (isWall(it))
    g.innerHTML = `<ul class="gaps">${dims
      .filter((d) => d.to === 'corner')
      .map((d) => line(`To the ${d.wall} wall`, fmt(d.gap)))
      .join('')}${extra}</ul>`;
  else {
    const cell = (dir) => {
      const d = dims.find((x) => x.dir === dir);
      return `<span class="sg sg-${dir}">${d ? (d.gap < 0.01 ? `<b>touching</b><small>${target(d)}</small>` : `<b>${fmt(d.gap)}</b><small>to the ${target(d)}</small>`) : '<b>–</b>'}</span>`;
    };
    g.innerHTML = `<div class="space" role="img" aria-label="${esc(
      ['back', 'left', 'right', 'front']
        .map((dir) => {
          const d = dims.find((x) => x.dir === dir);
          return d
            ? `${dir}: ${d.gap < 0.01 ? 'touching' : fmt(d.gap)} to the ${d.to === 'wall' ? 'wall' : d.to}`
            : '';
        })
        .filter(Boolean)
        .join('; '),
    )}">${cell('back')}${cell('left')}<span class="sg-piece">${esc(itemLabel(it))}</span>${cell('right')}${cell('front')}</div><p class="muted small space-key">As seen on the floor plan, with the back wall at the top.</p>${extra ? `<ul class="gaps">${extra}</ul>` : ''}`;
  }
  const w = S.warnings[S.selectedId] || [];
  $('#warns').innerHTML = isPerson(it)
    ? ''
    : !isWall(it)
      ? verdictHtml(it)
      : w.length
        ? `<div class="warn"><b>${w.length === 1 ? '1 thing' : w.length + ' things'} to watch</b>${w
            .map(esc)
            .map((s) => `<span>${s}</span>`)
            .join('')}</div>`
        : '';
  const rv = $('#rotv');
  if (rv) rv.textContent = Math.round(it.rot) + '°';
  const tvv = $('#tvview');
  if (tvv && it.type === 'tv') {
    const [a, b] = tvRange(it.size || 55);
    let near = null;
    room()
      .items.filter(
        (o) => !o.opaque && /^(sofa|loveseat|armchair|sectional|recliner|bed1|bed2)$/.test(o.type),
      )
      .forEach((s) => {
        const q =
            s.type === 'sectional'
              ? s.style === 'angled'
                ? localRect(
                    s,
                    (-sectSide(s) * sectAngled(s).cut) / 2,
                    -s.d / 2 + sectMain(s) / 2,
                    (s.w - sectAngled(s).cut) / 2,
                    sectMain(s) / 2,
                  )
                : parts(s)[0]
              : null,
          sx = q ? (q.x0 + q.x1) / 2 : s.x,
          sz = q ? (q.z0 + q.z1) / 2 : s.z,
          vx = it.x - sx,
          vz = it.z - sz,
          d = Math.hypot(vx, vz),
          f = s.rot * DEG;
        if (d < 0.01 || (Math.sin(f) * vx + Math.cos(f) * vz) / d < 0.7) return;
        if (!near || d < near.d) near = { s, d };
      });
    let h = `<span class="muted">Best watched from ${fmt(a)} to ${fmt(b)} away.</span>`;
    if (near) {
      const fit = TV_SIZES.filter((s) => {
          const r = tvRange(s);
          return near.d >= r[0] && near.d <= r[1];
        }),
        bad = near.d < a || near.d > b;
      h += `<span>The ${esc(lbl(near.s))} is ${fmt(near.d)} away <span class="pill${bad ? ' bad' : ''}">${near.d < a ? 'Too close' : near.d > b ? 'Too far' : 'Good distance'}</span></span>`;
      if (fit.length)
        h += `<span class="muted">Sizes that suit that seat: ${fit.map((s) => s + '″').join(', ')}</span>`;
    }
    tvv.innerHTML = h;
  }
}
export function renderUnits() {
  document
    .querySelectorAll('[data-unit]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.unit === store.unit)));
  if (typeof renderCatalogDims === 'function') renderCatalogDims();
  $('#snapBtn').textContent = `Snap to ${isIn() ? '2″' : '5 cm'}`;
}
export function renderWalls() {
  invalidate();
  document
    .querySelectorAll('[data-walls]')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.walls === S.wallMode)));
  $('#snapBtn').setAttribute('aria-checked', String(S.snapOn));
}
export function rebuildAll() {
  S.delConfirm = false;
  refitRoomRugs(room());
  buildRoom();
  syncItems();
  framePlan();
  computeDims();
  renderTabs();
  renderRoomPanel();
  renderItemList();
  renderInspector();
  updateChip();
  updateUndo();
  renderUnits();
  applyTheme();
  save();
}

let toastT;
export function toast(m, action, ms) {
  const t = $('#toast');
  t.textContent = m;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 't-act';
    b.textContent = action.label;
    b.addEventListener('click', () => {
      t.hidden = true;
      action.fn();
    });
    t.appendChild(b);
  }
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), ms || (action ? 5000 : 2600));
}
