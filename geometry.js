// geometry.js — deterministic room-fit rules for Fitwright. Pure ES module: no DOM, no dependencies.
// Units are centimetres. Origin is the back-left corner: x grows left→right, y grows back→front.

export const CATALOGUE = {
  sofa: { label: 'sofa', w: 200, d: 90, h: 85, color: '#5b7d9c' },
  loveseat: { label: 'loveseat', w: 150, d: 90, h: 85, color: '#6a8dab' },
  armchair: { label: 'armchair', w: 85, d: 85, h: 85, color: '#7899b6' },
  sectional: { label: 'sectional', w: 260, d: 170, h: 85, color: '#4f7190' },
  coffee: { label: 'coffee', w: 110, d: 60, h: 42, color: '#b38b5c' },
  side_table: { label: 'side table', w: 50, d: 50, h: 55, color: '#c39c6c' },
  tv_stand: { label: 'TV stand', w: 180, d: 45, h: 55, color: '#7c6c5c' },
  tv: { label: 'TV', w: 0, d: 10, h: 0, color: '#252d37', screen_inches: 55 },
  dining_table: { label: 'dining', w: 160, d: 90, h: 75, color: '#a67d52' },
  dining_chair: { label: 'dining chair', w: 45, d: 50, h: 90, color: '#8b6c4a' },
  desk: { label: 'desk', w: 140, d: 70, h: 75, color: '#9d7f5b' },
  chair: { label: 'chair', w: 50, d: 55, h: 85, color: '#5d6269' },
  bed_double: { label: 'double bed', w: 150, d: 200, h: 50, color: '#8c96a8' },
  bed_king: { label: 'king bed', w: 190, d: 200, h: 50, color: '#818b9e' },
  wardrobe: { label: 'wardrobe', w: 120, d: 60, h: 200, color: '#8e7c68' },
  dresser: { label: 'dresser', w: 110, d: 50, h: 85, color: '#97826b' },
  bookshelf: { label: 'bookshelf', w: 90, d: 35, h: 180, color: '#8c755a' },
  rug: { label: 'rug', w: 200, d: 140, h: 1, color: '#bfac92', solid: false },
  plant: { label: 'plant', w: 45, d: 45, h: 120, color: '#52815e' },
  floor_lamp: { label: 'lamp', w: 35, d: 35, h: 160, color: '#cbb580' },
  ottoman: { label: 'ottoman', w: 70, d: 60, h: 42, color: '#ab875f' },
  crib: { label: 'crib', w: 125, d: 65, h: 95, color: '#c4ab8c' },
};
CATALOGUE.sectional.label = 'sectional';

const SEATS = new Set(['sofa', 'loveseat', 'armchair', 'sectional']);
const WALLS = new Set(['north', 'south', 'west', 'east']);

// Allowed close gaps (cm) for pairs that naturally sit near each other. Everything else needs 45 cm to walk.
const CLOSE_OK = {
  'dining_chair|dining_table': 15,
  'chair|desk': 15,
  'bed_double|side_table': 10,
  'bed_king|side_table': 10,
  'crib|side_table': 10,
  'sofa|coffee': 25,
  'loveseat|coffee': 25,
  'armchair|coffee': 25,
  'sofa|side_table': 10,
  'loveseat|side_table': 10,
  'armchair|side_table': 10,
  'coffee|side_table': 10,
  'bed_double|dresser': 30,
  'bed_king|dresser': 30,
};
const WALKWAY = 45;

const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const CLOSE_MIN = Object.fromEntries(Object.entries(CLOSE_OK).map(([k, v]) => {
  const [a, b] = k.split('|');
  return [pairKey(a, b), v];
}));
const err = (code, items, message) => ({ level: 'error', code, items, message });
const warn = (code, items, message) => ({ level: 'warning', code, items, message });
const r1 = v => Math.round(v * 10) / 10;

export function formatCm(v) {
  return v >= 100 ? `${(v / 100).toFixed(2).replace(/0$/, '')} m` : `${Math.round(v)} cm`;
}

export function isKnownType(type) {
  return typeof type === 'string' && Object.hasOwn(CATALOGUE, type);
}

export function itemLabel(it) {
  if (it.name) return it.name;
  if (it.type === 'tv') return `${it.screen_inches}″ TV`;
  return CATALOGUE[it.type].label;
}

export function tvSize(inches) {
  const diag = inches * 2.54;
  return { w: Math.round(diag * 16 / Math.hypot(16, 9)), h: Math.round(diag * 9 / Math.hypot(16, 9)) };
}

function snapRotation(v) {
  const n = Number.isFinite(Number(v)) ? Number(v) : 0;
  return ((Math.round(n / 90) * 90) % 360 + 360) % 360;
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function cleanName(v) {
  if (typeof v !== 'string') return '';
  const s = v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);
  return s;
}

export function defaultRoom(width = 420, depth = 360, height = 240) {
  return {
    width, depth, height,
    door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
    items: [], nextId: 1,
  };
}

export function normalizeRoom(raw) {
  return buildRoom(raw && typeof raw === 'object' ? raw : {});
}

function buildRoom(src) {
  const clampN = (v, lo, hi, fb) => Math.min(hi, Math.max(lo, Math.round(num(v, fb))));
  const width = clampN(src.width, 150, 1200, 420);
  const depth = clampN(src.depth, 150, 1200, 360);
  const height = clampN(src.height, 200, 400, 240);
  const d = src.door && typeof src.door === 'object' ? src.door : {};
  const wall = WALLS.has(d.wall) ? d.wall : 'south';
  const wallLen = wall === 'north' || wall === 'south' ? width : depth;
  const doorWidth = clampN(d.width, 60, Math.min(140, wallLen), 85);
  const doorOffset = clampN(d.offset, 0, wallLen - doorWidth, Math.min(40, wallLen - doorWidth));
  const door = {
    wall, offset: doorOffset, width: doorWidth,
    swing: d.swing === 'out' ? 'out' : 'in',
    hinge: d.hinge === 'high' ? 'high' : 'low',
  };
  const items = [];
  const seen = new Set();
  let nextId = 1;
  const rawItems = Array.isArray(src.items) ? src.items.slice(0, 80) : [];
  for (const raw of rawItems) {
    if (!raw || !isKnownType(raw.type)) continue;
    let id = typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(raw.id) ? raw.id : null;
    if (!id || seen.has(id)) { while (seen.has(`i${nextId}`)) nextId++; id = `i${nextId}`; }
    seen.add(id);
    try {
      items.push(normalizeItem({ ...raw, id }, { width, depth }));
    } catch { /* skip invalid item */ }
  }
  while (seen.has(`i${nextId}`)) nextId++;
  return { width, depth, height, door, items, nextId };
}

export function normalizeItem(raw, room) {
  if (!raw || !isKnownType(raw.type)) throw new TypeError(`Unknown item type "${raw && raw.type}".`);
  const base = CATALOGUE[raw.type];
  const x = Number(raw.x), y = Number(raw.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new TypeError('Item position x and y must be numbers (cm).');
  if (Math.abs(x) > 3000 || Math.abs(y) > 3000) throw new TypeError('Item position is out of range.');
  const it = {
    id: String(raw.id ?? ''), type: raw.type, name: cleanName(raw.name),
    x: r1(x), y: r1(y), rotation: snapRotation(raw.rotation),
    w: base.w, d: base.d, h: base.h,
  };
  if (raw.type === 'tv') {
    const inches = Math.min(100, Math.max(24, num(raw.screen_inches, base.screen_inches)));
    const s = tvSize(inches);
    it.screen_inches = inches; it.w = s.w; it.h = s.h; it.d = base.d;
  } else {
    if (raw.w != null) it.w = Math.min(600, Math.max(2, num(raw.w, base.w)));
    if (raw.d != null) it.d = Math.min(600, Math.max(2, num(raw.d, base.d)));
    if (raw.h != null) it.h = Math.min(400, Math.max(1, num(raw.h, base.h)));
  }
  it.w = r1(it.w); it.d = r1(it.d); it.h = r1(it.h);
  return it;
}

export function footprint(it) {
  const swap = it.rotation % 180 !== 0;
  const hx = (swap ? it.d : it.w) / 2;
  const hy = (swap ? it.w : it.d) / 2;
  return { x0: it.x - hx, x1: it.x + hx, y0: it.y - hy, y1: it.y + hy };
}

const overlaps = (a, b) =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 &&
  Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5;

const contains = (outer, inner, tol = 1) =>
  inner.x0 >= outer.x0 - tol && inner.x1 <= outer.x1 + tol &&
  inner.y0 >= outer.y0 - tol && inner.y1 <= outer.y1 + tol;

export function gapBetween(a, b) {
  const dx = Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
  const dy = Math.max(0, b.y0 - a.y1, a.y0 - b.y1);
  return Math.hypot(dx, dy);
}

const sectorCache = new Map();
/** Grid points (5 cm) inside the door's interior swing sector, or null when the door opens outward. */
export function doorCells(room) {
  const d = room.door;
  if (!d || d.swing === 'out') return null;
  const key = `${room.width}|${room.depth}|${d.wall}|${d.offset}|${d.width}|${d.hinge}`;
  if (sectorCache.has(key)) return sectorCache.get(key);
  const hingeAlong = d.hinge === 'high' ? d.offset + d.width : d.offset;
  const alongSign = d.hinge === 'high' ? -1 : 1;
  let hx, hy, ax, ay, ix, iy;
  if (d.wall === 'north') { hx = hingeAlong; hy = 0; ax = 1; ay = 0; ix = 0; iy = 1; }
  else if (d.wall === 'south') { hx = hingeAlong; hy = room.depth; ax = 1; ay = 0; ix = 0; iy = -1; }
  else if (d.wall === 'west') { hx = 0; hy = hingeAlong; ax = 0; ay = 1; ix = 1; iy = 0; }
  else { hx = room.width; hy = hingeAlong; ax = 0; ay = 1; ix = -1; iy = 0; }
  const cells = [];
  for (let a = 2.5; a < d.width; a += 5) {
    for (let b = 2.5; b < d.width; b += 5) {
      if (Math.hypot(a, b) > d.width) continue;
      const along = a * alongSign;
      cells.push([hx + ax * along + ix * b, hy + ay * along + iy * b]);
    }
  }
  if (sectorCache.size > 200) sectorCache.clear();
  sectorCache.set(key, cells);
  return cells;
}

/** Every error and warning for the room as it stands. */
export function roomIssues(room) {
  const issues = [];
  const items = room.items;
  const fps = new Map(items.map(i => [i.id, footprint(i)]));
  const cells = doorCells(room);

  for (const it of items) {
    const fp = fps.get(it.id);
    if (fp.x0 < -0.5 || fp.y0 < -0.5 || fp.x1 > room.width + 0.5 || fp.y1 > room.depth + 0.5)
      issues.push(err('out_of_room', [it.id], `The ${itemLabel(it)} extends outside the room`));
    if (it.h > room.height + 0.5)
      issues.push(warn('too_tall', [it.id], `The ${itemLabel(it)} is ${it.h} cm tall, above the ${room.height} cm ceiling`));
    if (it.type !== 'rug' && cells && cells.some(([x, y]) => x > fp.x0 && x < fp.x1 && y > fp.y0 && y < fp.y1))
      issues.push(err('door_swing', [it.id], `The ${itemLabel(it)} blocks the door swing`));
  }

  for (const tv of items.filter(i => i.type === 'tv')) {
    const onStand = items.some(i => i.type === 'tv_stand' && contains(fps.get(i.id), fps.get(tv.id), 1));
    if (!onStand) issues.push(err('tv_off_stand', [tv.id], `The ${itemLabel(tv)} is not standing on a TV stand`));
  }

  const solid = items.filter(i => i.type !== 'rug');
  for (let a = 0; a < solid.length; a++) {
    for (let b = a + 1; b < solid.length; b++) {
      const A = solid[a], B = solid[b];
      if ((A.type === 'tv' && B.type === 'tv_stand') || (A.type === 'tv_stand' && B.type === 'tv')) continue;
      if (overlaps(fps.get(A.id), fps.get(B.id)))
        issues.push(err('overlap', [A.id, B.id], `The ${itemLabel(A)} overlaps the ${itemLabel(B)}`));
    }
  }

  const walk = solid.filter(i => i.type !== 'tv');
  for (let a = 0; a < walk.length; a++) {
    for (let b = a + 1; b < walk.length; b++) {
      const A = walk[a], B = walk[b];
      const gap = gapBetween(fps.get(A.id), fps.get(B.id));
      if (gap <= 0.5) continue;
      const min = CLOSE_MIN[pairKey(A.type, B.type)];
      if (min !== undefined) {
        if (gap < min)
          issues.push(warn('too_close', [A.id, B.id], `Only ${formatCm(gap)} between the ${itemLabel(A)} and the ${itemLabel(B)}`));
      } else if (gap < WALKWAY) {
        issues.push(warn('walkway', [A.id, B.id], `Only ${formatCm(gap)} to walk between the ${itemLabel(A)} and the ${itemLabel(B)}`));
      }
    }
  }

  const seats = items.filter(i => SEATS.has(i.type));
  for (const tv of items.filter(i => i.type === 'tv')) {
    if (!seats.length) continue;
    let seat = null, dist = Infinity;
    for (const s of seats) {
      const d = Math.hypot(s.x - tv.x, s.y - tv.y);
      if (d < dist) { dist = d; seat = s; }
    }
    const diag = tv.screen_inches * 2.54;
    const near = 1.6 * diag, far = 3.2 * diag, ideal = 2.3 * diag;
    const range = `${formatCm(near)}–${formatCm(far)} (about ${formatCm(ideal)} is ideal)`;
    if (dist < near)
      issues.push(warn('tv_too_close', [tv.id, seat.id], `The ${itemLabel(seat)} is ${formatCm(dist)} from the ${itemLabel(tv)} — closer than the recommended ${range}`));
    else if (dist > far)
      issues.push(warn('tv_too_far', [tv.id, seat.id], `The ${itemLabel(seat)} is ${formatCm(dist)} from the ${itemLabel(tv)} — farther than the recommended ${range}`));
  }

  issues.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
  return {
    issues,
    errors: issues.filter(i => i.level === 'error'),
    warnings: issues.filter(i => i.level === 'warning'),
  };
}

function candidateOk(room, item, others, cells) {
  const fp = footprint(item);
  if (fp.x0 < -0.5 || fp.y0 < -0.5 || fp.x1 > room.width + 0.5 || fp.y1 > room.depth + 0.5) return false;
  if (item.h > room.height + 0.5) return false;
  if (item.type !== 'rug') {
    if (cells && cells.some(([x, y]) => x > fp.x0 && x < fp.x1 && y > fp.y0 && y < fp.y1)) return false;
    for (const o of others) {
      if (o.type === 'rug') continue;
      const ofp = footprint(o);
      if (item.type === 'tv' && o.type === 'tv_stand') continue;
      if (item.type === 'tv_stand' && o.type === 'tv') {
        if (!contains(fp, ofp, 1)) return false;
        continue;
      }
      if (overlaps(fp, ofp)) return false;
    }
    if (item.type !== 'tv') {
      for (const o of others) {
        if (o.type === 'rug' || o.type === 'tv') continue;
        const min = CLOSE_MIN[pairKey(item.type, o.type)];
        if (min !== undefined && gapBetween(fp, footprint(o)) < min) return false;
      }
    }
  }
  if (item.type === 'tv') {
    if (!others.some(o => o.type === 'tv_stand' && contains(footprint(o), fp, 1))) return false;
  }
  return true;
}

/**
 * Nearest spot (5 cm grid, four rotations) where the item causes no errors.
 * Returns `{ found, item, moved }`; `item` is the placement, unchanged when no spot exists.
 */
export function findSpot(room, id, { step = 5 } = {}) {
  const target = room.items.find(i => i.id === id);
  if (!target) throw new Error(`There is no item with id "${id}".`);
  const others = room.items.filter(i => i.id !== id);
  const cells = doorCells(room);
  const rotations = [0, 90, 180, 270].map(k => (target.rotation + k) % 360);
  let best = null;
  for (const rotation of rotations) {
    const cand = { ...target, rotation };
    const fp = footprint(cand);
    const hx = (fp.x1 - fp.x0) / 2, hy = (fp.y1 - fp.y0) / 2;
    if (hx * 2 > room.width + 0.5 || hy * 2 > room.depth + 0.5) continue;
    for (let x = Math.ceil(hx); x <= room.width - hx + 1e-6; x += step) {
      for (let y = Math.ceil(hy); y <= room.depth - hy + 1e-6; y += step) {
        const c = { ...cand, x, y };
        if (!candidateOk(room, c, others, cells)) continue;
        const score = Math.hypot(x - target.x, y - target.y) + (rotation === target.rotation ? 0 : 5);
        if (!best || score < best.score - 1e-9) best = { score, item: c };
      }
    }
  }
  if (!best) return { found: false, item: target, moved: false };
  const moved = best.item.x !== target.x || best.item.y !== target.y || best.item.rotation !== target.rotation;
  return { found: true, item: best.item, moved };
}
