// app.js — planner UI. Geometry is shared with the server (same ES module); all checks happen locally on every change.
import {
  CATALOGUE, defaultRoom, normalizeRoom, roomIssues, findSpot, footprint, itemLabel, tvSize, formatCm,
} from '/geometry.js';

const $ = id => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const SAVE_KEY = 'fitwright.room.v1';

let room = loadRoom();
let selectedId = null;
let history = [];
let sending = false;
let drag = null;
let catalogue = [];
let tvSizes = [43, 55, 65, 75, 85].map(inches => ({ inches, ...tvSize(inches) }));
let lastAsk = null;

function loadRoom() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return normalizeRoom(JSON.parse(raw));
  } catch { /* ignore corrupt storage */ }
  return normalizeRoom(defaultRoom());
}
function saveRoom() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(room)); } catch { /* storage full or blocked */ }
}

function svg(tag, attrs = {}, text) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

/* ---------- rendering ---------- */

function renderCatalogue() {
  const wrap = $('catalogue');
  wrap.textContent = '';
  const list = catalogue.length ? catalogue : Object.entries(CATALOGUE).map(([type, c]) => ({ type, label: c.label, w: c.w, d: c.d }));
  for (const c of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.type = c.type;
    btn.innerHTML = '';
    btn.append(c.label);
    const small = document.createElement('small');
    small.textContent = c.type === 'tv' ? 'on a stand' : `${c.w}×${c.d} cm`;
    btn.append(small);
    btn.addEventListener('click', () => addFromCatalogue(c.type));
    wrap.append(btn);
  }
  const sel = $('tv-size');
  sel.textContent = '';
  for (const s of tvSizes) {
    const o = document.createElement('option');
    o.value = String(s.inches);
    o.textContent = `${s.inches}″ (${s.w}×${s.h} cm)`;
    if (s.inches === 55) o.selected = true;
    sel.append(o);
  }
}

function addFromCatalogue(type) {
  const base = CATALOGUE[type];
  if (!base) return;
  const x = Math.round(room.width / 2), y = Math.round(room.depth / 2);
  const extra = type === 'tv' ? { screen_inches: Number($('tv-size').value) || 55 } : {};
  const raw = { type, x, y, rotation: 0, ...extra };
  const id = `i${room.nextId}`;
  const next = normalizeRoom({ ...room, items: [...room.items, { ...raw, id }], nextId: room.nextId + 1 });
  // If the centre is occupied, put it in the nearest free spot right away.
  const spot = findSpot(next, id);
  const items = spot.found && spot.moved
    ? next.items.map(i => i.id === id ? { ...i, ...spot.item, id } : i)
    : next.items;
  room = normalizeRoom({ ...next, items });
  selectedId = id;
  commit();
}

function commit() {
  saveRoom();
  renderAll();
}

function selectItem(id) {
  selectedId = id;
  renderAll();
}

function renderRoomInputs() {
  $('room-width').value = room.width;
  $('room-depth').value = room.depth;
  $('room-height').value = room.height;
  $('door-wall').value = room.door.wall;
}

function renderItemList() {
  const list = $('item-list');
  list.textContent = '';
  $('item-count').textContent = String(room.items.length);
  if (!room.items.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No pieces yet. Add from the catalogue or ask the assistant.';
    list.append(li);
    return;
  }
  for (const it of room.items) {
    const li = document.createElement('li');
    if (it.id === selectedId) li.classList.add('sel');
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'pick';
    pick.append(itemLabel(it) + ' ');
    const small = document.createElement('small');
    small.textContent = `(${it.x}, ${it.y}) ${it.rotation}°`;
    pick.append(small);
    pick.addEventListener('click', () => selectItem(it.id));
    li.append(pick);
    const rotate = document.createElement('button');
    rotate.type = 'button'; rotate.className = 'icon'; rotate.textContent = '↻ 90°';
    rotate.title = 'Rotate 90 degrees';
    rotate.addEventListener('click', () => rotateItem(it.id));
    li.append(rotate);
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'icon'; del.textContent = 'Remove';
    del.addEventListener('click', () => {
      room = normalizeRoom({ ...room, items: room.items.filter(i => i.id !== it.id) });
      if (selectedId === it.id) selectedId = null;
      commit();
    });
    li.append(del);
    list.append(li);
  }
}

function rotateItem(id) {
  const it = room.items.find(i => i.id === id);
  if (!it) return;
  room = normalizeRoom({ ...room, items: room.items.map(i => i.id === id ? { ...i, rotation: (i.rotation + 90) % 360 } : i) });
  commit();
}

function renderPlan() {
  const svgEl = $('plan');
  const wrap = svgEl.parentElement;
  const maxW = Math.max(200, wrap.clientWidth - 24), maxH = Math.max(180, wrap.clientHeight - 24);
  const padX = 34, padTop = 18, padBottom = 44;
  const scale = Math.min((maxW - padX * 2) / room.width, (maxH - padTop - padBottom) / room.depth);
  const W = room.width * scale, H = room.depth * scale;
  const ox = (maxW - W) / 2, oy = padTop + (maxH - padTop - padBottom - H) / 2;
  svgEl.setAttribute('viewBox', `0 0 ${maxW} ${maxH}`);
  svgEl.textContent = '';
  const { issues } = roomIssues(room);
  const errIds = new Set(issues.filter(i => i.level === 'error').flatMap(i => i.items));

  const root = svg('g', { transform: `translate(${ox},${oy})` });
  root.append(svg('rect', { class: 'floor', x: 0, y: 0, width: W, height: H }));

  // 1 m grid
  const grid = svg('g', { class: 'grid' });
  for (let gx = 100; gx < room.width; gx += 100) grid.append(svg('line', { x1: gx * scale, y1: 0, x2: gx * scale, y2: H }));
  for (let gy = 100; gy < room.depth; gy += 100) grid.append(svg('line', { x1: 0, y1: gy * scale, x2: W, y2: gy * scale }));
  root.append(grid);

  // door
  root.append(renderDoor(scale));

  // items: rugs first
  const ordered = [...room.items].sort((a, b) => (a.type === 'rug' ? -1 : 0) - (b.type === 'rug' ? -1 : 0));
  for (const it of ordered) {
    const fp = footprint(it);
    const g = svg('g', { class: `piece${it.id === selectedId ? ' sel' : ''}${errIds.has(it.id) ? ' err' : ''}${it.type === 'rug' ? ' rug' : ''}`, 'data-id': it.id });
    const rect = svg('rect', {
      class: 'body', x: fp.x0 * scale, y: fp.y0 * scale, width: (fp.x1 - fp.x0) * scale, height: (fp.y1 - fp.y0) * scale,
      fill: CATALOGUE[it.type].color,
    });
    g.append(rect);
    if (it.type === 'tv') {
      // screen face on the front edge (towards +y when rotation is 0)
      const face = svg('rect', { x: fp.x0 * scale + 3, y: fp.y1 * scale - Math.min(8, (fp.y1 - fp.y0) * scale * .5), width: (fp.x1 - fp.x0) * scale - 6, height: Math.min(6, (fp.y1 - fp.y0) * scale * .4), fill: '#0d1117', rx: 1, 'pointer-events': 'none' });
      g.append(face);
    }
    const bw = (fp.x1 - fp.x0) * scale, bh = (fp.y1 - fp.y0) * scale;
    if (bw > 44 && bh > 16) {
      const label = svg('text', { class: 'label', x: it.x * scale, y: it.y * scale }, truncate(itemLabel(it), Math.floor(bw / 5.8)));
      g.append(label);
    }
    g.addEventListener('pointerdown', e => startDrag(e, it));
    g.addEventListener('dblclick', e => { e.preventDefault(); rotateItem(it.id); });
    root.append(g);
  }

  // dimensions
  root.append(svg('text', { class: 'dim', x: W / 2, y: H + 20, 'text-anchor': 'middle' }, `width ${formatCm(room.width)}`));
  root.append(svg('text', { class: 'dim', x: -14, y: H / 2, 'text-anchor': 'middle', transform: `rotate(-90 -14 ${H / 2})` }, `depth ${formatCm(room.depth)}`));
  root.append(svg('text', { class: 'dim', x: 0, y: H + 37 }, 'origin: back-left (0, 0)'));

  svgEl.append(root);
}

function truncate(s, n) {
  if (n < 4) return '';
  return s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s;
}

function renderDoor(scale) {
  const d = room.door;
  const g = svg('g', {});
  const w = room.width, h = room.depth;
  let x0, y0, x1, y1;
  if (d.wall === 'north') { x0 = d.offset; x1 = d.offset + d.width; y0 = y1 = 0; }
  else if (d.wall === 'south') { x0 = d.offset; x1 = d.offset + d.width; y0 = y1 = h; }
  else if (d.wall === 'west') { y0 = d.offset; y1 = d.offset + d.width; x0 = x1 = 0; }
  else { y0 = d.offset; y1 = d.offset + d.width; x0 = x1 = w; }
  const horizontal = d.wall === 'north' || d.wall === 'south';
  g.append(svg('line', { class: 'door-gap', x1: x0 * scale, y1: y0 * scale, x2: x1 * scale, y2: y1 * scale }));
  if (d.swing === 'out') {
    g.append(svg('line', { class: 'door-leaf', x1: x0 * scale, y1: y0 * scale, x2: x1 * scale, y2: y1 * scale }));
    return g;
  }
  const hingeAtHigh = d.hinge === 'high';
  const hx = horizontal ? (hingeAtHigh ? x1 : x0) : x0;
  const hy = horizontal ? y0 : (hingeAtHigh ? y1 : y0);
  const alongSign = horizontal ? (hingeAtHigh ? -1 : 1) : (hingeAtHigh ? -1 : 1);
  // interior direction
  const ix = d.wall === 'west' ? 1 : d.wall === 'east' ? -1 : 0;
  const iy = d.wall === 'north' ? 1 : d.wall === 'south' ? -1 : 0;
  const ax = horizontal ? 1 : 0, ay = horizontal ? 0 : 1;
  // closed leaf along wall, open leaf perpendicular into room
  const closedX = hx + ax * alongSign * d.width, closedY = hy + ay * alongSign * d.width;
  const openX = hx + ix * d.width, openY = hy + iy * d.width;
  g.append(svg('path', {
    class: 'door-arc',
    d: `M ${closedX * scale} ${closedY * scale} A ${d.width * scale} ${d.width * scale} 0 0 ${sweepFlag(alongSign, ax, ay, ix, iy)} ${openX * scale} ${openY * scale} L ${hx * scale} ${hy * scale} Z`,
  }));
  g.append(svg('line', { class: 'door-leaf', x1: hx * scale, y1: hy * scale, x2: openX * scale, y2: openY * scale }));
  return g;
}

function sweepFlag(alongSign, ax, ay, ix, iy) {
  // Cross product of the closed-leaf vector and the open-leaf vector: positive means clockwise on screen (SVG sweep=1).
  const cx = ax * alongSign, cy = ay * alongSign;
  const cross = cx * iy - cy * ix;
  return cross > 0 ? 1 : 0;
}

function renderVerdict() {
  const { issues } = roomIssues(room);
  const errors = issues.filter(i => i.level === 'error');
  const warnings = issues.filter(i => i.level === 'warning');
  const badge = $('verdict-badge'), text = $('verdict-text');
  badge.className = 'badge';
  if (!room.items.length) {
    badge.classList.add('none'); badge.textContent = 'Empty';
    text.textContent = 'Add pieces or ask the assistant to plan the room.';
  } else if (errors.length) {
    badge.classList.add('bad'); badge.textContent = 'Does not fit';
    text.textContent = `${errors.length} error${errors.length === 1 ? '' : 's'}${warnings.length ? `, ${warnings.length} warning${warnings.length === 1 ? '' : 's'}` : ''}`;
  } else if (warnings.length) {
    badge.classList.add('warn'); badge.textContent = 'Fits, with trade-offs';
    text.textContent = `${warnings.length} warning${warnings.length === 1 ? '' : 's'} to review`;
  } else {
    badge.classList.add('ok'); badge.textContent = 'All clear';
    text.textContent = 'No overlaps, door swing is clear, walkways and TV distance are fine.';
  }

  const box = $('issues');
  box.textContent = '';
  if (!issues.length) {
    if (room.items.length) {
      const div = document.createElement('div');
      div.className = 'clear';
      div.textContent = 'Everything fits.';
      box.append(div);
    }
    return;
  }
  for (const issue of issues) {
    const row = document.createElement('div');
    row.className = `issue ${issue.level}`;
    const span = document.createElement('span');
    span.textContent = issue.message;
    row.append(span);
    if (issue.code === 'overlap' || issue.code === 'out_of_room' || issue.code === 'door_swing' || issue.code === 'tv_off_stand' || issue.code === 'walkway') {
      const target = issue.items.find(id => room.items.some(i => i.id === id));
      if (target) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.textContent = 'Find a spot';
        btn.addEventListener('click', () => autoPlace(target));
        row.append(btn);
      }
    }
    box.append(row);
  }
}

function autoPlace(id) {
  const spot = findSpot(room, id);
  if (!spot.found) {
    pushMessage('assistant', 'No spot found where that piece fits without errors. Try a smaller size or remove something.');
    return;
  }
  const items = room.items.map(i => i.id === id ? { ...i, ...spot.item, id } : i);
  room = normalizeRoom({ ...room, items });
  selectedId = id;
  commit();
}

function renderAll() {
  renderRoomInputs();
  renderItemList();
  renderPlan();
  renderVerdict();
}

/* ---------- dragging on the plan ---------- */

function startDrag(e, it) {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  e.preventDefault();
  const svgEl = $('plan');
  const rect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox.baseVal;
  // recover the same transform used in renderPlan
  const wrap = svgEl.parentElement;
  const maxW = Math.max(200, wrap.clientWidth - 24), maxH = Math.max(180, wrap.clientHeight - 24);
  const pad = 34;
  const scale = Math.min((maxW - pad * 2) / room.width, (maxH - pad * 2) / room.depth);
  const ox = (maxW - room.width * scale) / 2, oy = (maxH - room.depth * scale) / 2;
  const toRoom = (clientX, clientY) => {
    const px = ((clientX - rect.left) / rect.width) * vb.width;
    const py = ((clientY - rect.top) / rect.height) * vb.height;
    return { x: (px - ox) / scale, y: (py - oy) / scale };
  };
  const start = toRoom(e.clientX, e.clientY);
  drag = { id: it.id, dx: it.x - start.x, dy: it.y - start.y, pointerId: e.pointerId, moved: false };
  selectedId = it.id;
  svgEl.setPointerCapture?.(e.pointerId);
  renderItemList();
  renderPlan();
}

function onPointerMove(e) {
  if (!drag) return;
  const svgEl = $('plan');
  const rect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox.baseVal;
  const wrap = svgEl.parentElement;
  const maxW = Math.max(200, wrap.clientWidth - 24), maxH = Math.max(180, wrap.clientHeight - 24);
  const pad = 34;
  const scale = Math.min((maxW - pad * 2) / room.width, (maxH - pad * 2) / room.depth);
  const ox = (maxW - room.width * scale) / 2, oy = (maxH - room.depth * scale) / 2;
  const px = ((e.clientX - rect.left) / rect.width) * vb.width;
  const py = ((e.clientY - rect.top) / rect.height) * vb.height;
  const x = Math.round((px - ox) / scale + drag.dx);
  const y = Math.round((py - oy) / scale + drag.dy);
  const it = room.items.find(i => i.id === drag.id);
  if (!it) return;
  const fp = footprint(it);
  const hx = (fp.x1 - fp.x0) / 2, hy = (fp.y1 - fp.y0) / 2;
  const cx = Math.min(room.width - hx, Math.max(hx, x));
  const cy = Math.min(room.depth - hy, Math.max(hy, y));
  if (cx === it.x && cy === it.y) return;
  drag.moved = true;
  room = normalizeRoom({ ...room, items: room.items.map(i => i.id === drag.id ? { ...i, x: cx, y: cy } : i) });
  renderPlan();
  renderItemList();
  renderVerdict();
}

function onPointerUp(e) {
  if (!drag) return;
  const moved = drag.moved;
  drag = null;
  if (moved) commit();
  else renderAll();
  void e;
}

/* ---------- chat ---------- */

function scrollMessages() {
  const box = $('messages');
  requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}

function renderFormatted(el, text) {
  // Minimal safe formatting: **bold** and line breaks only; everything is inserted as text nodes.
  for (const line of String(text).split('\n')) {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (!part) continue;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        el.append(strong);
      } else {
        el.append(document.createTextNode(part));
      }
    }
    el.append(document.createElement('br'));
  }
  if (el.lastChild && el.lastChild.nodeName === 'BR') el.lastChild.remove();
}

function pushMessage(role, text, extra = null) {
  const box = $('messages');
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  const p = document.createElement('p');
  renderFormatted(p, text);
  div.append(p);
  if (extra) div.append(extra);
  box.append(div);
  scrollMessages();
  return div;
}

function traceDetails(trace) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const tools = trace.filter(t => t.type === 'tool');
  summary.textContent = `${tools.length} tool call${tools.length === 1 ? '' : 's'} — how the geometry engine decided`;
  details.append(summary);
  const ol = document.createElement('ol');
  for (const t of tools) {
    const li = document.createElement('li');
    const code = document.createElement('code');
    code.textContent = t.name;
    li.append(code, ` — ${t.summary}`);
    ol.append(li);
  }
  details.append(ol);
  return details;
}

async function sendPrompt(text) {
  if (sending) return;
  const message = text.trim();
  if (!message) return;
  sending = true;
  $('send').disabled = true;
  pushMessage('user', message);
  const pending = pushMessage('assistant', 'Thinking…');
  pending.classList.add('thinking');
  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room, message, history }),
    });
    const data = await res.json().catch(() => ({}));
    pending.remove();
    if (!res.ok) {
      pushMessage('error', data.error || `Request failed (${res.status}).`);
      return;
    }
    history = [...history, { role: 'user', content: message }, { role: 'assistant', content: data.reply }].slice(-8);
    lastAsk = data;
    if (data.room) room = normalizeRoom(data.room);
    selectedId = null;
    commit();
    const meta = document.createElement('span');
    meta.className = 'meta';
    const tokens = data.usage ? ` · ${data.usage.total_tokens} tokens` : '';
    meta.textContent = `Model: ${data.model || 'auto'}${tokens}`;
    const div = pushMessage('assistant', data.reply || 'Done.', traceDetails(data.trace || []));
    div.append(meta);
    scrollMessages();
  } catch (e) {
    pending.remove();
    pushMessage('error', `Could not reach the server: ${e.message}`);
  } finally {
    sending = false;
    $('send').disabled = false;
    $('prompt').focus();
  }
}

/* ---------- wiring ---------- */

function wire() {
  const onRoomInput = () => {
    room = normalizeRoom({
      ...room,
      width: Number($('room-width').value), depth: Number($('room-depth').value), height: Number($('room-height').value),
    });
    commit();
  };
  for (const id of ['room-width', 'room-depth', 'room-height']) $(id).addEventListener('change', onRoomInput);
  $('door-wall').addEventListener('change', () => {
    room = normalizeRoom({ ...room, door: { ...room.door, wall: $('door-wall').value } });
    commit();
  });
  $('reset-room').addEventListener('click', () => {
    room = normalizeRoom(defaultRoom());
    selectedId = null;
    history = [];
    $('messages').textContent = '';
    pushMessage('assistant', 'Room reset. Tell me your room and what you want in it.');
    commit();
  });
  const plan = $('plan');
  plan.addEventListener('pointermove', onPointerMove);
  plan.addEventListener('pointerup', onPointerUp);
  plan.addEventListener('pointercancel', onPointerUp);
  plan.addEventListener('pointerdown', e => {
    if (e.target === plan || e.target.classList?.contains('floor')) {
      selectedId = null;
      renderAll();
    }
  });
  $('composer').addEventListener('submit', e => {
    e.preventDefault();
    const input = $('prompt');
    const text = input.value;
    if (!text.trim()) return;
    input.value = '';
    sendPrompt(text);
  });
  $('prompt').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      $('composer').requestSubmit();
    }
  });
  const ro = new ResizeObserver(() => { if (!drag) renderPlan(); });
  ro.observe(plan.parentElement);
  window.addEventListener('resize', () => renderPlan());
}

async function init() {
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();
    if (Array.isArray(cfg.catalogue) && cfg.catalogue.length) catalogue = cfg.catalogue;
    if (Array.isArray(cfg.tvSizes) && cfg.tvSizes.length) tvSizes = cfg.tvSizes;
    const provider = $('provider');
    const label = $('provider-label');
    if (cfg.provider === 'nexus') {
      provider.classList.add('ready');
      label.textContent = `Nexus → ${cfg.model === 'auto' ? 'auto-routed model' : cfg.model}`;
    } else {
      provider.classList.add('off');
      label.textContent = 'Nexus not configured — chat is off, planner works';
    }
  } catch { /* defaults stand */ }
  renderCatalogue();
  wire();
  renderAll();
  window.__fitwright = {
    get room() { return room; },
    get lastAsk() { return lastAsk; },
    setRoom(r) { room = normalizeRoom(r); selectedId = null; commit(); },
    issues: () => roomIssues(room),
  };
}

init();
