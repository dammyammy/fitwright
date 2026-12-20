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
  // Everything the 3D planner knows and chat didn't, yet. elev = fixed height off the floor (cm);
  // wall = lives on a wall, so chat items carry a wall name instead of a free position;
  // person = left out of every fit check; solid: false = walkable floor covering like the rug.
  recliner: { label: 'recliner', w: 160, d: 95, h: 100, color: '#6b4a33' },
  nightstand: { label: 'nightstand', w: 45, d: 40, h: 55, color: '#f0eeea' },
  end_table: { label: 'end table', w: 60, d: 60, h: 60, color: '#b89a76' },
  sofa_table: { label: 'sofa table', w: 150, d: 35, h: 76, color: '#2b2b2c' },
  counter: { label: 'base cabinet', w: 120, d: 60, h: 90, color: '#f0eeea' },
  sink_unit: { label: 'sink unit', w: 80, d: 60, h: 90, color: '#f0eeea' },
  cooker: { label: 'cooker', w: 60, d: 60, h: 90, color: '#aeb4b7' },
  fridge: { label: 'fridge freezer', w: 70, d: 70, h: 185, color: '#aeb4b7' },
  dishwasher: { label: 'dishwasher', w: 60, d: 60, h: 85, color: '#aeb4b7' },
  wall_cabinet: { label: 'wall cabinets', w: 120, d: 35, h: 70, color: '#f0eeea', elev: 145, wall: true },
  island: { label: 'kitchen island', w: 180, d: 90, h: 90, color: '#b88a5a' },
  stool: { label: 'bar stool', w: 40, d: 40, h: 75, color: '#b88a5a' },
  fireplace: { label: 'fireplace TV stand', w: 203, d: 40, h: 65, color: '#121214' },
  soundbar: { label: 'soundbar', w: 91, d: 9, h: 7, color: '#2f3133', elev: 50 },
  speaker: { label: 'surround speaker', w: 11, d: 11, h: 17, color: '#2f3133', elev: 76 },
  subwoofer: { label: 'subwoofer', w: 38, d: 38, h: 40, color: '#2f3133' },
  tower_speaker: { label: 'floor-standing speaker', w: 22, d: 30, h: 100, color: '#2f3133' },
  bookshelf_speaker: { label: 'bookshelf speaker', w: 17, d: 23, h: 30, color: '#2f3133', elev: 76 },
  table_lamp: { label: 'table lamp', w: 38, d: 38, h: 62, color: '#f1efe9', elev: 60 },
  wall_art: { label: 'wall art', w: 70, d: 5, h: 90, color: '#c99a2e', elev: 130, wall: true },
  christmas_tree: { label: 'Christmas tree', w: 130, d: 130, h: 213, color: '#2f5a3a' },
  wreath: { label: 'wreath', w: 60, d: 12, h: 60, color: '#2f5a3a', elev: 150, wall: true },
  gifts: { label: 'gifts', w: 60, d: 45, h: 35, color: '#a8322d' },
  single_bed: { label: 'single bed', w: 100, d: 205, h: 90, color: '#7d7f52' },
  window: { label: 'window', w: 120, d: 15, h: 130, color: '#f4f4f2', elev: 90, wall: true },
  opening: { label: 'wall opening', w: 213, d: 15, h: 210, color: '#d6d3cc', wall: true },
  door: { label: 'door', w: 85, d: 15, h: 205, color: '#f0eeea', wall: true, noElev: true },
  man: { label: 'man (scale figure)', w: 48, d: 28, h: 176, color: '#4a6fa5', person: true },
  woman: { label: 'woman (scale figure)', w: 44, d: 26, h: 163, color: '#b5534a', person: true },
};
CATALOGUE.sectional.label = 'sectional';

const PERSONS = new Set(
  Object.entries(CATALOGUE)
    .filter(([, c]) => c.person)
    .map(([t]) => t),
);
const WALL_TYPES = new Set(
  Object.entries(CATALOGUE)
    .filter(([, c]) => c.wall)
    .map(([t]) => t),
);
const NON_SOLID = new Set(
  Object.entries(CATALOGUE)
    .filter(([, c]) => c.solid === false)
    .map(([t]) => t),
);
const SHAPE_KINDS = new Set(['cut', 'l', 'round']);
const CORNERS = new Set(['bl', 'br', 'fr', 'fl']);
const WALL_PAINTS = new Set([
  '#efede7',
  '#dfe5e8',
  '#e7dfd0',
  '#d3d8dc',
  '#bcc5aa',
  '#a6b8c8',
  '#e3c8bf',
  '#c99c84',
  '#d5ac5f',
  '#56685a',
  '#3f4c66',
  '#4b4d50',
]);
const FLOOR_KEYS = new Set([
  'oak',
  'pale-oak',
  'stained-oak',
  'grey-oak',
  'walnut',
  'stone-tile',
  'carpet',
  'concrete',
]);
const LEGACY_FLOORS = { whiteoak: 'pale-oak', tile: 'stone-tile' };
const FLOOR_PATTERNS = {
  plank: ['straight', 'across', 'wide', 'herringbone', 'chevron'],
  tile: ['grid', 'offset', 'diagonal', 'checker'],
};
const DECOR_KEYS = new Set([
  'none',
  'chair-rail',
  'picture-frame',
  'board-batten',
  'beadboard',
  'full-panel',
]);
const TRIM_KEYS = new Set(['#f4f4f1', '#ece4d2', '#c9cccd', '#2b2b2c']);
const DOOR_STYLES = new Set(['hinged', 'sliding', 'double', 'bifold']);
const DOOR_GLASS = new Set(['panel', 'full']);
const BED_TYPES = new Set(['bed_double', 'bed_king', 'single_bed', 'crib']);
const BED_SIZE_KEYS = new Set(['twin', 'twinxl', 'full', 'queen', 'king', 'calking']);
const BAUBLE_COLORS = new Set(['red-gold', 'silver-blue', 'gold', 'multicolour', 'white-silver']);
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const floorStyle = (floor) =>
  floor === 'stone-tile' ? 'tile' : floor === 'carpet' || floor === 'concrete' ? 'noise' : 'plank';
export const floorPatterns = (floor) => FLOOR_PATTERNS[floorStyle(floor)] || [];
export const floorPattern = (floor, p) => {
  const list = floorPatterns(floor);
  return list.includes(p) ? p : list[0] || null;
};
export const FINISH_PAINTS = [...WALL_PAINTS];
export const FINISH_FLOORS = [...FLOOR_KEYS];
export const FINISH_DECORS = [...DECOR_KEYS];
export const FINISH_TRIMS = [...TRIM_KEYS];
export const FINISH_PATTERNS = FLOOR_PATTERNS;
const CORNER_ALIAS = { 'back-left': 'bl', 'back-right': 'br', 'front-right': 'fr', 'front-left': 'fl' };

const SEATS = new Set(['sofa', 'loveseat', 'armchair', 'sectional', 'recliner']);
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

/** Group members of a non-wall item: everything sharing its group id. */
export function groupMembers(room, it) {
  if (!it || isWallItem(it) || !it.group) return it ? [it] : [];
  return room.items.filter((o) => !isWallItem(o) && o.group === it.group);
}
export function groupLocked(room, it) {
  return groupMembers(room, it).some((o) => o.locked === true);
}
const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const CLOSE_MIN = Object.fromEntries(
  Object.entries(CLOSE_OK).map(([k, v]) => {
    const [a, b] = k.split('|');
    return [pairKey(a, b), v];
  }),
);
const err = (code, items, message) => ({ level: 'error', code, items, message });
const warn = (code, items, message) => ({ level: 'warning', code, items, message });
const r1 = (v) => Math.round(v * 10) / 10;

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
  return { w: Math.round((diag * 16) / Math.hypot(16, 9)), h: Math.round((diag * 9) / Math.hypot(16, 9)) };
}

function snapRotation(v) {
  const n = Number.isFinite(Number(v)) ? Number(v) : 0;
  return (((Math.round(n / 90) * 90) % 360) + 360) % 360;
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function cleanName(v) {
  if (typeof v !== 'string') return '';
  const s = v
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim()
    .slice(0, 60);
  return s;
}

export function defaultRoom(width = 420, depth = 360, height = 240) {
  return {
    width,
    depth,
    height,
    door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
    wall: '#efede7',
    lower: null,
    split: 100,
    paints: {},
    trim: '#f4f4f1',
    decor: 'none',
    rail: 90,
    crown: false,
    floor: 'pale-oak',
    floorPattern: 'straight',
    items: [],
    nextId: 1,
  };
}

export function normalizeRoom(raw) {
  return buildRoom(raw && typeof raw === 'object' ? raw : {});
}

/** A door's wall/offset/width/swing/hinge record, clamped to the room. */
function normalizeDoor(d, width, depth) {
  const wall = WALLS.has(d.wall) ? d.wall : 'south';
  const wallLen = wall === 'north' || wall === 'south' ? width : depth;
  const doorWidth = Math.min(Math.min(140, wallLen), Math.max(60, Math.round(num(d.width, 85))));
  const doorOffset = Math.min(
    wallLen - doorWidth,
    Math.max(0, Math.round(num(d.offset, Math.min(40, wallLen - doorWidth)))),
  );
  return {
    wall,
    offset: doorOffset,
    width: doorWidth,
    swing: d.swing === 'out' ? 'out' : 'in',
    hinge: d.hinge === 'high' ? 'high' : 'low',
  };
}

function normalizeFinishes(src) {
  const wall = WALL_PAINTS.has(String(src.wall).toLowerCase()) ? String(src.wall).toLowerCase() : '#efede7';
  const lower = isHex(src.lower) ? src.lower.toLowerCase() : null;
  const split = Math.min(399, Math.max(30, Math.round(num(src.split, 100))));
  const paints = {};
  if (src.paints && typeof src.paints === 'object') {
    for (const [k, v] of Object.entries(src.paints)) {
      if (!WALLS.has(k) || !v || typeof v !== 'object' || !isHex(v.wall)) continue;
      paints[k] = { wall: v.wall.toLowerCase(), lower: isHex(v.lower) ? v.lower.toLowerCase() : null };
    }
  }
  const trim = TRIM_KEYS.has(String(src.trim).toLowerCase()) ? String(src.trim).toLowerCase() : '#f4f4f1';
  const decor = DECOR_KEYS.has(src.decor) ? src.decor : 'none';
  const rail = Math.min(399, Math.max(30, Math.round(num(src.rail, 90))));
  const crown = src.crown === true;
  const rawFloor = LEGACY_FLOORS[src.floor] || src.floor;
  const floor = FLOOR_KEYS.has(rawFloor) ? rawFloor : 'pale-oak';
  return {
    wall,
    lower,
    split,
    paints,
    trim,
    decor,
    rail,
    crown,
    floor,
    floorPattern: floorPattern(floor, src.floorPattern),
  };
}

function buildRoom(src) {
  const clampN = (v, lo, hi, fb) => Math.min(hi, Math.max(lo, Math.round(num(v, fb))));
  const width = clampN(src.width, 150, 1200, 420);
  const depth = clampN(src.depth, 150, 1200, 360);
  const height = clampN(src.height, 200, 400, 240);
  const door = normalizeDoor(src.door && typeof src.door === 'object' ? src.door : {}, width, depth);
  const doors = [];
  if (Array.isArray(src.doors) && src.doors.length) {
    for (const d of src.doors) if (d && typeof d === 'object') doors.push(normalizeDoor(d, width, depth));
  }
  const finishes = normalizeFinishes(src);
  const shape = normalizeShape(src.shape);
  const items = [];
  const seen = new Set();
  let nextId = 1;
  const rawItems = Array.isArray(src.items) ? src.items.slice(0, 120) : [];
  for (const raw of rawItems) {
    if (!raw || !isKnownType(raw.type)) continue;
    let id = typeof raw.id === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(raw.id) ? raw.id : null;
    if (!id || seen.has(id)) {
      while (seen.has(`i${nextId}`)) nextId++;
      id = `i${nextId}`;
    }
    seen.add(id);
    try {
      items.push(normalizeItem({ ...raw, id }, { width, depth, height }));
    } catch {
      /* skip invalid item */
    }
  }
  while (seen.has(`i${nextId}`)) nextId++;
  // Derive the door list from the door items when the caller did not pass a non-empty list.
  if (!doors.length) {
    for (const it of items.filter((i) => i.type === 'door')) {
      const wall = it.wall || 'north';
      const centre = wall === 'north' || wall === 'south' ? it.x : it.y;
      doors.push(
        normalizeDoor(
          {
            wall,
            offset: Math.round(centre - it.w / 2),
            width: it.w,
            swing: it.swing === 'out' ? 'out' : 'in',
            hinge: it.hinge === 'high' ? 'high' : 'low',
          },
          width,
          depth,
        ),
      );
    }
  }
  return { width, depth, height, door, doors, ...finishes, shape, items, nextId };
}

/**
 * Room shape: `{ kind: 'cut', corner, size }` (a corner cut off at 45°), `{ kind: 'l', corner, notchWidth, notchDepth }`
 * (a rectangle taken out of one corner) or `{ kind: 'round' }`. Sizes in cm. Anything else is a plain
 * rectangle, which normalizeRoom records as `shape: null`.
 */
export function normalizeShape(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = SHAPE_KINDS.has(raw.kind) ? raw.kind : null;
  if (!kind) return null;
  const corner =
    typeof raw.corner === 'string'
      ? CORNERS.has(raw.corner)
        ? raw.corner
        : CORNER_ALIAS[raw.corner] || 'fr'
      : 'fr';
  const clampCm = (v, lo, hi, fb) => Math.min(hi, Math.max(lo, Math.round(num(v, fb))));
  if (kind === 'cut') return { kind, corner, size: clampCm(raw.size, 20, 900, 80) };
  if (kind === 'l')
    return {
      kind,
      corner,
      notchWidth: clampCm(raw.notchWidth, 60, 1140, 200),
      notchDepth: clampCm(raw.notchDepth, 60, 1140, 200),
    };
  return { kind: 'round' };
}

/** Polygon outline of the room, in cm from the back-left corner, clockwise. Rectangles get 4 points. */
export function roomOutline(room) {
  const W = room.width / 2,
    L = room.depth / 2,
    s = room.shape;
  if (!s)
    return [
      [0, 0],
      [room.width, 0],
      [room.width, room.depth],
      [0, room.depth],
    ];
  if (s.kind === 'cut') {
    const k = s.size,
      p = {
        bl: [
          [0, k],
          [k, 0],
          [room.width, 0],
          [room.width, room.depth],
          [0, room.depth],
        ],
        br: [
          [0, 0],
          [room.width - k, 0],
          [room.width, k],
          [room.width, room.depth],
          [0, room.depth],
        ],
        fr: [
          [0, 0],
          [room.width, 0],
          [room.width, room.depth - k],
          [room.width - k, room.depth],
          [0, room.depth],
        ],
        fl: [
          [0, 0],
          [room.width, 0],
          [room.width, room.depth],
          [k, room.depth],
          [0, room.depth - k],
        ],
      };
    return p[s.corner] || p.fr;
  }
  if (s.kind === 'l') {
    const nw = s.notchWidth,
      nd = s.notchDepth,
      p = {
        fr: [
          [0, 0],
          [room.width, 0],
          [room.width, room.depth - nd],
          [room.width - nw, room.depth - nd],
          [room.width - nw, room.depth],
          [0, room.depth],
        ],
        fl: [
          [0, 0],
          [room.width, 0],
          [room.width, room.depth],
          [nw, room.depth],
          [nw, room.depth - nd],
          [0, room.depth - nd],
        ],
        br: [
          [0, 0],
          [room.width - nw, 0],
          [room.width - nw, nd],
          [room.width, nd],
          [room.width, room.depth],
          [0, room.depth],
        ],
        bl: [
          [0, nd],
          [nw, nd],
          [nw, 0],
          [room.width, 0],
          [room.width, room.depth],
          [0, room.depth],
        ],
      };
    return p[s.corner] || p.fr;
  }
  // Round: straight sections of about 90 cm, same idea as the planner.
  const per = Math.PI * (3 * (W + L) - Math.sqrt((3 * W + L) * (W + 3 * L)));
  const n = Math.min(40, Math.max(12, Math.round(per / 90 / 2) * 2));
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 - Math.PI / n + (2 * Math.PI * i) / n;
    out.push([W + W * Math.cos(a), L + L * Math.sin(a)]);
  }
  return out;
}

function pointInRoom(room, x, y) {
  const p = roomOutline(room);
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i],
      [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function footprintInRoom(room, fp) {
  return [
    [fp.x0, fp.y0],
    [fp.x1, fp.y0],
    [fp.x1, fp.y1],
    [fp.x0, fp.y1],
  ].every(([x, y]) => pointInRoom(room, x, y));
}

export function normalizeItem(raw, room) {
  if (!raw || !isKnownType(raw.type)) throw new TypeError(`Unknown item type "${raw && raw.type}".`);
  const base = CATALOGUE[raw.type];
  const x = Number(raw.x),
    y = Number(raw.y);
  if (!Number.isFinite(x) || !Number.isFinite(y))
    throw new TypeError('Item position x and y must be numbers (cm).');
  if (Math.abs(x) > 3000 || Math.abs(y) > 3000) throw new TypeError('Item position is out of range.');
  const it = {
    id: String(raw.id ?? ''),
    type: raw.type,
    name: cleanName(raw.name),
    x: r1(x),
    y: r1(y),
    rotation: snapRotation(raw.rotation),
    w: base.w,
    d: base.d,
    h: base.h,
  };
  if (raw.type === 'tv') {
    const inches = Math.min(100, Math.max(24, num(raw.screen_inches, base.screen_inches)));
    const s = tvSize(inches);
    it.screen_inches = inches;
    it.w = s.w;
    it.h = s.h;
    it.d = base.d;
  } else {
    if (raw.w != null) it.w = Math.min(600, Math.max(2, num(raw.w, base.w)));
    if (raw.d != null) it.d = Math.min(600, Math.max(2, num(raw.d, base.d)));
    if (raw.h != null) it.h = Math.min(400, Math.max(1, num(raw.h, base.h)));
  }
  it.w = r1(it.w);
  it.d = r1(it.d);
  it.h = r1(it.h);
  if (base.elev != null) {
    const ceil = Number.isFinite(room.height) ? room.height : 400;
    it.elev = r1(Math.min(Math.max(0, ceil - it.h), Math.max(0, num(raw.elev, base.elev))));
  }
  if (base.wall) {
    const wall = WALLS.has(raw.wall)
      ? raw.wall
      : raw.wall === 'back'
        ? 'north'
        : raw.wall === 'front'
          ? 'south'
          : raw.wall === 'left'
            ? 'west'
            : raw.wall === 'right'
              ? 'east'
              : raw.wall == null
                ? 'north'
                : null;
    if (!wall) throw new TypeError(`A ${base.label} needs a wall: "north", "south", "west" or "east".`);
    it.wall = wall;
    const wallLen = wall === 'north' || wall === 'south' ? room.width : room.depth;
    const half = it.w / 2;
    if (wall === 'north') {
      it.y = 0;
      it.x = Math.min(wallLen - half, Math.max(half, it.x));
    } else if (wall === 'south') {
      it.y = room.depth;
      it.x = Math.min(wallLen - half, Math.max(half, it.x));
    } else if (wall === 'west') {
      it.x = 0;
      it.y = Math.min(wallLen - half, Math.max(half, it.y));
    } else {
      it.x = room.width;
      it.y = Math.min(wallLen - half, Math.max(half, it.y));
    }
    it.rotation = wall === 'north' ? 0 : wall === 'south' ? 180 : wall === 'west' ? 90 : 270;
  }
  if (raw.locked === true) it.locked = true;
  if (typeof raw.group === 'string' && raw.group.trim()) it.group = cleanName(raw.group);
  if (raw.type === 'door') {
    if (DOOR_STYLES.has(raw.style) && raw.style !== 'hinged') it.style = raw.style;
    if (DOOR_GLASS.has(raw.glass)) it.glass = raw.glass;
    if (raw.swing === 'out') it.swing = 'out';
    if (raw.hinge === 'high') it.hinge = 'high';
  }
  // Styling the planner inspector offers. Optional; kept only when the value is one the planner understands.
  if (isHex(raw.color)) it.color = raw.color.toLowerCase();
  if (raw.type === 'window' || raw.type === 'door') {
    if (raw.curtain === 'open' || raw.curtain === 'closed') it.curtain = raw.curtain;
    if (isHex(raw.curtain_color)) it.curtain_color = raw.curtain_color.toLowerCase();
  }
  if (raw.type === 'tv' && (raw.mount === 'stand' || raw.mount === 'wall')) it.mount = raw.mount;
  // A wall-mounted TV hangs on the named wall like a window: keep it flat on that wall at the requested height.
  if (raw.type === 'tv' && it.mount === 'wall') {
    const ceil = Number.isFinite(room.height) ? room.height : 400;
    it.elev = r1(Math.min(Math.max(0, ceil - it.h), Math.max(0, num(raw.elev, 110 - it.h / 2))));
    if (WALLS.has(raw.wall)) {
      const wallLen = raw.wall === 'north' || raw.wall === 'south' ? room.width : room.depth,
        half = it.w / 2;
      it.wall = raw.wall;
      if (raw.wall === 'north') {
        it.y = 0;
        it.x = Math.min(wallLen - half, Math.max(half, it.x));
      } else if (raw.wall === 'south') {
        it.y = room.depth;
        it.x = Math.min(wallLen - half, Math.max(half, it.x));
      } else if (raw.wall === 'west') {
        it.x = 0;
        it.y = Math.min(wallLen - half, Math.max(half, it.y));
      } else {
        it.x = room.width;
        it.y = Math.min(wallLen - half, Math.max(half, it.y));
      }
      it.rotation = raw.wall === 'north' ? 0 : raw.wall === 'south' ? 180 : raw.wall === 'west' ? 90 : 270;
    }
  }
  if (raw.type === 'sectional') {
    if (raw.chaise === 'left' || raw.chaise === 'right') it.chaise = raw.chaise;
    if (raw.recline === 'ends' || raw.recline === 'left' || raw.recline === 'right') it.recline = raw.recline;
    if (raw.recline_depth != null)
      it.recline_depth = Math.min(100, Math.max(30, r1(num(raw.recline_depth, 64))));
    if (raw.wall_gap != null) it.wall_gap = Math.min(80, Math.max(0, r1(num(raw.wall_gap, 10))));
  }
  if (raw.type === 'christmas_tree') {
    if (raw.lights === false) it.lights = false;
    if (raw.tree_decor === 'baubles' || raw.tree_decor === 'garland') it.tree_decor = raw.tree_decor;
    if (BAUBLE_COLORS.has(raw.bauble_colors)) it.bauble_colors = raw.bauble_colors;
  }
  if (base.person) {
    if (raw.pose === 'stand' || raw.pose === 'walk' || raw.pose === 'sit') it.pose = raw.pose;
    if (isHex(raw.skin)) it.skin = raw.skin.toLowerCase();
    if (raw.walk != null) it.walk = Math.min(1200, Math.max(30, r1(num(raw.walk, 150))));
  }
  if (BED_TYPES.has(raw.type) && BED_SIZE_KEYS.has(raw.bed_size)) it.bed_size = raw.bed_size;
  if (raw.type === 'rug' && raw.room_border != null)
    it.room_border = Math.min(100, Math.max(0, r1(num(raw.room_border, 0))));
  return it;
}

export function footprint(it) {
  const swap = it.rotation % 180 !== 0;
  const hx = (swap ? it.d : it.w) / 2;
  const hy = (swap ? it.w : it.d) / 2;
  return { x0: it.x - hx, x1: it.x + hx, y0: it.y - hy, y1: it.y + hy };
}

export function isPerson(it) {
  return PERSONS.has(it.type);
}
export function isWallItem(it) {
  return WALL_TYPES.has(it.type) || (it.type === 'tv' && it.mount === 'wall');
}
function isElevated(it) {
  return (it.elev || 0) >= 40;
}
function isSolid(it) {
  return !NON_SOLID.has(it.type) && !PERSONS.has(it.type) && !WALL_TYPES.has(it.type) && !isElevated(it);
}

const overlaps = (a, b) =>
  Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5;

const contains = (outer, inner, tol = 1) =>
  inner.x0 >= outer.x0 - tol &&
  inner.x1 <= outer.x1 + tol &&
  inner.y0 >= outer.y0 - tol &&
  inner.y1 <= outer.y1 + tol;

function gapBetween(a, b) {
  const dx = Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
  const dy = Math.max(0, b.y0 - a.y1, a.y0 - b.y1);
  return Math.hypot(dx, dy);
}

const sectorCache = new Map();
/** Door swing records for every door item in the room (the room door is separate). */
function doorItemRecords(room) {
  const out = [];
  for (const it of room.items) {
    if (it.type !== 'door' || it.style === 'sliding') continue;
    const wall = it.wall || 'north';
    const centre = wall === 'north' || wall === 'south' ? it.x : it.y;
    if (it.style === 'double') {
      const leaf = it.w / 2;
      out.push({
        wall,
        offset: centre - it.w / 2,
        width: leaf,
        swing: it.swing === 'out' ? 'out' : 'in',
        hinge: 'low',
      });
      out.push({
        wall,
        offset: centre,
        width: leaf,
        swing: it.swing === 'out' ? 'out' : 'in',
        hinge: 'high',
      });
    } else {
      const width = it.style === 'bifold' ? it.w / 2 : it.w;
      out.push({
        wall,
        offset: centre - it.w / 2,
        width,
        swing: it.swing === 'out' ? 'out' : 'in',
        hinge: it.hinge === 'high' ? 'high' : 'low',
      });
    }
  }
  return out;
}

/** Grid points (5 cm) inside the door's interior swing sector, or null when the door opens outward. */
export function doorCells(room, door = room.door) {
  const d = door;
  if (!d || d.swing === 'out') return null;
  const key = `${room.width}|${room.depth}|${d.wall}|${d.offset}|${d.width}|${d.hinge}`;
  if (sectorCache.has(key)) return sectorCache.get(key);
  const hingeAlong = d.hinge === 'high' ? d.offset + d.width : d.offset;
  const alongSign = d.hinge === 'high' ? -1 : 1;
  let hx, hy, ax, ay, ix, iy;
  if (d.wall === 'north') {
    hx = hingeAlong;
    hy = 0;
    ax = 1;
    ay = 0;
    ix = 0;
    iy = 1;
  } else if (d.wall === 'south') {
    hx = hingeAlong;
    hy = room.depth;
    ax = 1;
    ay = 0;
    ix = 0;
    iy = -1;
  } else if (d.wall === 'west') {
    hx = 0;
    hy = hingeAlong;
    ax = 0;
    ay = 1;
    ix = 1;
    iy = 0;
  } else {
    hx = room.width;
    hy = hingeAlong;
    ax = 0;
    ay = 1;
    ix = -1;
    iy = 0;
  }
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
  const fps = new Map(items.map((i) => [i.id, footprint(i)]));
  const doorList = (
    Array.isArray(room.doors) && room.doors.length ? room.doors : room.door ? [room.door] : []
  ).concat(doorItemRecords(room));
  const cells = doorList
    .map((d) => doorCells(room, d))
    .filter(Boolean)
    .flat();

  const shaped = room.shape != null;
  for (const it of items) {
    const fp = fps.get(it.id);
    const outside = isWallItem(it)
      ? false
      : shaped
        ? !footprintInRoom(room, fp)
        : fp.x0 < -0.5 || fp.y0 < -0.5 || fp.x1 > room.width + 0.5 || fp.y1 > room.depth + 0.5;
    if (outside) issues.push(err('out_of_room', [it.id], `The ${itemLabel(it)} extends outside the room`));
    if ((it.elev || 0) + it.h > room.height + 0.5)
      issues.push(
        warn(
          'too_tall',
          [it.id],
          `The ${itemLabel(it)} is ${(it.elev || 0) + it.h} cm tall, above the ${room.height} cm ceiling`,
        ),
      );
    if (
      it.type !== 'rug' &&
      !isWallItem(it) &&
      !(it.elev > 0) &&
      cells &&
      cells.some(([x, y]) => x > fp.x0 && x < fp.x1 && y > fp.y0 && y < fp.y1)
    )
      issues.push(err('door_swing', [it.id], `The ${itemLabel(it)} blocks the door swing`));
  }

  // Wall pieces: nothing may hang where a door, window or opening already is on the same wall.
  const wallItems = items.filter(isWallItem);
  for (let a = 0; a < wallItems.length; a++) {
    for (let b = a + 1; b < wallItems.length; b++) {
      const A = wallItems[a],
        B = wallItems[b];
      if (A.wall !== B.wall) continue;
      if ((A.type === 'window' && B.type === 'door') || (A.type === 'door' && B.type === 'window')) continue;
      if (A.type === 'door' && B.type === 'door') continue;
      if (overlaps(fps.get(A.id), fps.get(B.id)))
        issues.push(
          err(
            'wall_overlap',
            [A.id, B.id],
            `The ${itemLabel(A)} overlaps the ${itemLabel(B)} on the same wall`,
          ),
        );
    }
  }

  for (const d of items.filter((i) => i.type === 'door')) {
    const wallLen = d.wall === 'north' || d.wall === 'south' ? room.width : room.depth;
    const centre = d.wall === 'north' || d.wall === 'south' ? d.x : d.y;
    if (centre - d.w / 2 < -0.5 || centre + d.w / 2 > wallLen + 0.5)
      issues.push(err('door_off_wall', [d.id], `The ${itemLabel(d)} extends past the end of its wall`));
    if (room.door && room.door.wall === d.wall) {
      const a0 = room.door.offset,
        a1 = room.door.offset + room.door.width;
      if (centre + d.w / 2 > a0 + 0.5 && centre - d.w / 2 < a1 - 0.5)
        issues.push(
          err('door_overlap', [d.id], `The ${itemLabel(d)} overlaps the room door on the same wall`),
        );
    }
  }

  for (const tv of items.filter((i) => i.type === 'tv')) {
    if (tv.mount === 'wall') continue;
    const onStand = items.some((i) => i.type === 'tv_stand' && contains(fps.get(i.id), fps.get(tv.id), 1));
    if (!onStand)
      issues.push(err('tv_off_stand', [tv.id], `The ${itemLabel(tv)} is not standing on a TV stand`));
  }

  const solid = items.filter(isSolid);
  for (let a = 0; a < solid.length; a++) {
    for (let b = a + 1; b < solid.length; b++) {
      const A = solid[a],
        B = solid[b];
      if ((A.type === 'tv' && B.type === 'tv_stand') || (A.type === 'tv_stand' && B.type === 'tv')) continue;
      if (overlaps(fps.get(A.id), fps.get(B.id)))
        issues.push(err('overlap', [A.id, B.id], `The ${itemLabel(A)} overlaps the ${itemLabel(B)}`));
    }
  }

  // A wall opening needs 60 cm of clear floor on its room side so you can walk through.
  for (const o of items.filter((i) => i.type === 'opening')) {
    const fp = fps.get(o.id),
      zone = { x0: fp.x0, x1: fp.x1, y0: fp.y0, y1: fp.y1 };
    if (o.wall === 'north') zone.y1 += 60;
    else if (o.wall === 'south') zone.y0 -= 60;
    else if (o.wall === 'west') zone.x1 += 60;
    else zone.x0 -= 60;
    for (const it of solid) {
      if (overlaps(fps.get(it.id), zone))
        issues.push(
          err(
            'blocks_opening',
            [o.id, it.id],
            `The ${itemLabel(it)} blocks the way through the ${itemLabel(o)}`,
          ),
        );
    }
  }

  const walk = solid.filter((i) => i.type !== 'tv');
  for (let a = 0; a < walk.length; a++) {
    for (let b = a + 1; b < walk.length; b++) {
      const A = walk[a],
        B = walk[b];
      const gap = gapBetween(fps.get(A.id), fps.get(B.id));
      if (gap <= 0.5) continue;
      const min = CLOSE_MIN[pairKey(A.type, B.type)];
      if (min !== undefined) {
        if (gap < min)
          issues.push(
            warn(
              'too_close',
              [A.id, B.id],
              `Only ${formatCm(gap)} between the ${itemLabel(A)} and the ${itemLabel(B)}`,
            ),
          );
      } else if (gap < WALKWAY) {
        issues.push(
          warn(
            'walkway',
            [A.id, B.id],
            `Only ${formatCm(gap)} to walk between the ${itemLabel(A)} and the ${itemLabel(B)}`,
          ),
        );
      }
    }
  }

  const seats = items.filter((i) => SEATS.has(i.type));
  for (const tv of items.filter((i) => i.type === 'tv')) {
    if (!seats.length) continue;
    let seat = null,
      dist = Infinity;
    for (const s of seats) {
      const d = Math.hypot(s.x - tv.x, s.y - tv.y);
      if (d < dist) {
        dist = d;
        seat = s;
      }
    }
    const diag = tv.screen_inches * 2.54;
    const near = 1.6 * diag,
      far = 3.2 * diag,
      ideal = 2.3 * diag;
    const range = `${formatCm(near)}–${formatCm(far)} (about ${formatCm(ideal)} is ideal)`;
    if (dist < near)
      issues.push(
        warn(
          'tv_too_close',
          [tv.id, seat.id],
          `The ${itemLabel(seat)} is ${formatCm(dist)} from the ${itemLabel(tv)} — closer than the recommended ${range}`,
        ),
      );
    else if (dist > far)
      issues.push(
        warn(
          'tv_too_far',
          [tv.id, seat.id],
          `The ${itemLabel(seat)} is ${formatCm(dist)} from the ${itemLabel(tv)} — farther than the recommended ${range}`,
        ),
      );
  }

  issues.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
  return {
    issues,
    errors: issues.filter((i) => i.level === 'error'),
    warnings: issues.filter((i) => i.level === 'warning'),
  };
}

/**
 * O(1) test for "does any 5 cm door-swing cell fall strictly inside this footprint?".
 * Builds a prefix sum over the door's cell grid once, so a candidate checks one rectangle
 * instead of scanning every cell (228 cells for an 85 cm door).
 */
function doorIndex(room, door = room.door) {
  const d = door;
  const cells = doorCells(room, d);
  if (!cells || !d || !cells.length) return null;
  const hingeAlong = d.hinge === 'high' ? d.offset + d.width : d.offset;
  const alongSign = d.hinge === 'high' ? -1 : 1;
  let hx, hy, ax, ay, ix, iy;
  if (d.wall === 'north') {
    hx = hingeAlong;
    hy = 0;
    ax = 1;
    ay = 0;
    ix = 0;
    iy = 1;
  } else if (d.wall === 'south') {
    hx = hingeAlong;
    hy = room.depth;
    ax = 1;
    ay = 0;
    ix = 0;
    iy = -1;
  } else if (d.wall === 'west') {
    hx = 0;
    hy = hingeAlong;
    ax = 0;
    ay = 1;
    ix = 1;
    iy = 0;
  } else {
    hx = room.width;
    hy = hingeAlong;
    ax = 0;
    ay = 1;
    ix = -1;
    iy = 0;
  }
  const n = Math.ceil((d.width - 2.5) / 5);
  if (n <= 0) return null;
  const mask = new Uint8Array(n * n);
  for (const [x, y] of cells) {
    const a = ((x - hx) * ax + (y - hy) * ay) * alongSign;
    const b = (x - hx) * ix + (y - hy) * iy;
    const i = Math.round((a - 2.5) / 5),
      j = Math.round((b - 2.5) / 5);
    if (i >= 0 && i < n && j >= 0 && j < n) mask[i * n + j] = 1;
  }
  const pre = new Int32Array((n + 1) * (n + 1));
  for (let i = 0; i < n; i++) {
    let row = 0;
    for (let j = 0; j < n; j++) {
      row += mask[i * n + j];
      pre[(i + 1) * (n + 1) + (j + 1)] = pre[i * (n + 1) + (j + 1)] + row;
    }
  }
  const alongRange = (fp) =>
    ax
      ? alongSign === 1
        ? [fp.x0 - hx, fp.x1 - hx]
        : [hx - fp.x1, hx - fp.x0]
      : alongSign === 1
        ? [fp.y0 - hy, fp.y1 - hy]
        : [hy - fp.y1, hy - fp.y0];
  const bRange = (fp) => {
    if (ix === 1) return [fp.x0 - hx, fp.x1 - hx];
    if (ix === -1) return [hx - fp.x1, hx - fp.x0];
    if (iy === 1) return [fp.y0 - hy, fp.y1 - hy];
    return [hy - fp.y1, hy - fp.y0];
  };
  return (fp) => {
    const [aLo, aHi] = alongRange(fp),
      [bLo, bHi] = bRange(fp);
    let i0 = Math.floor((aLo - 2.5) / 5) + 1,
      i1 = Math.ceil((aHi - 2.5) / 5) - 1;
    let j0 = Math.floor((bLo - 2.5) / 5) + 1,
      j1 = Math.ceil((bHi - 2.5) / 5) - 1;
    if (i0 < 0) i0 = 0;
    if (j0 < 0) j0 = 0;
    if (i1 > n - 1) i1 = n - 1;
    if (j1 > n - 1) j1 = n - 1;
    if (i0 > i1 || j0 > j1) return false;
    return (
      pre[(i1 + 1) * (n + 1) + (j1 + 1)] -
        pre[i0 * (n + 1) + (j1 + 1)] -
        pre[(i1 + 1) * (n + 1) + j0] +
        pre[i0 * (n + 1) + j0] >
      0
    );
  };
}

/**
 * Nearest spot (5 cm grid, four rotations) where the item causes no errors.
 * Returns `{ found, item, moved }`; `item` is the placement, unchanged when no spot exists.
 * Same grid order, scoring and tie-breaking as the original scan: footprints, pair lookups
 * and the door-swing test are precomputed per call instead of per candidate.
 */
export function findSpot(room, id, { step = 5 } = {}) {
  const target = room.items.find((i) => i.id === id);
  if (!target) throw new Error(`There is no item with id "${id}".`);
  if (target.locked || groupLocked(room, target)) return { found: false, item: target, moved: false };
  if (!isWallItem(target) && groupMembers(room, target).length > 1)
    return { found: false, item: target, moved: false };
  const skip = (i) => i.type === 'rug' || isPerson(i) || isWallItem(i) || isElevated(i);
  const others = room.items
    .filter((i) => i.id !== id)
    .map((o) => ({ type: o.type, fp: footprint(o), skip: skip(o) }));
  const doorList = (
    Array.isArray(room.doors) && room.doors.length ? room.doors : room.door ? [room.door] : []
  ).concat(doorItemRecords(room));
  const doorHits = doorList.map((d) => doorIndex(room, d)).filter(Boolean);
  const rotations = [0, 90, 180, 270].map((k) => (target.rotation + k) % 360);
  const isRug = target.type === 'rug',
    isTv = target.type === 'tv',
    isStand = target.type === 'tv_stand',
    isWall = isWallItem(target);
  const wallOthers = isWall
    ? room.items
        .filter((i) => i.id !== id && isWallItem(i) && i.wall === target.wall)
        .map((i) => ({ type: i.type, fp: footprint(i) }))
    : [];
  const wallRot = { north: 0, south: 180, west: 90, east: 270 }[target.wall];
  const wallLen = target.wall === 'north' || target.wall === 'south' ? room.width : room.depth;
  const wallAxisX = target.wall === 'north' || target.wall === 'south';
  const tooTall = (target.elev || 0) + target.h > room.height + 0.5;
  const solids = isRug || isWall || isElevated(target) ? [] : others.filter((o) => !o.skip);
  const closeCheck =
    isRug || isTv || isWall || isElevated(target)
      ? []
      : solids
          .filter((o) => o.type !== 'tv')
          .map((o) => ({ fp: o.fp, min: CLOSE_MIN[pairKey(target.type, o.type)] }))
          .filter((o) => o.min !== undefined);
  const stands = isTv ? others.filter((o) => o.type === 'tv_stand').map((o) => o.fp) : null;
  if (tooTall) return { found: false, item: target, moved: false };
  let best = null;
  const cand = { ...target };
  const wallRots = isWall ? [wallRot] : rotations;
  const roomShape = room.shape != null;
  for (const rotation of wallRots) {
    cand.rotation = rotation;
    const fp0 = footprint(cand);
    const hx = (fp0.x1 - fp0.x0) / 2,
      hy = (fp0.y1 - fp0.y0) / 2;
    if (hx * 2 > room.width + 0.5 || hy * 2 > room.depth + 0.5) continue;
    const pen = rotation === target.rotation ? 0 : 5;
    const xs = isWall && !wallAxisX ? [target.x] : null,
      ys = isWall && wallAxisX ? [target.y] : null;
    const xLo = xs ? 0 : Math.ceil(hx),
      xHi = xs ? 0 : room.width - hx + 1e-6;
    const yLo = ys ? 0 : Math.ceil(hy),
      yHi = ys ? 0 : room.depth - hy + 1e-6;
    for (let xi = xLo; xi <= xHi + 1e-6; xi += xs ? 1 : step) {
      for (let yi = yLo; yi <= yHi + 1e-6; yi += ys ? 1 : step) {
        if (isWall) {
          const alongPos = wallAxisX ? xi : yi,
            half = target.w / 2;
          if (alongPos < half - 1e-6 || alongPos > wallLen - half + 1e-6) continue;
          if (target.wall === 'north') {
            cand.x = xi;
            cand.y = 0;
          } else if (target.wall === 'south') {
            cand.x = xi;
            cand.y = room.depth;
          } else if (target.wall === 'west') {
            cand.x = 0;
            cand.y = yi;
          } else {
            cand.x = room.width;
            cand.y = yi;
          }
        } else {
          cand.x = xs ? target.x : xi;
          cand.y = ys ? target.y : yi;
        }
        const fp = footprint(cand);
        if (isWall) {
          if (
            wallOthers.some(
              (o) =>
                o.fp.y0 < fp.y1 - 0.5 &&
                o.fp.y1 > fp.y0 + 0.5 &&
                overlaps(fp, o.fp) &&
                !(
                  (target.type === 'window' && o.type === 'door') ||
                  (target.type === 'door' && o.type === 'window')
                ),
            )
          )
            continue;
        } else if (fp.x0 < -0.5 || fp.y0 < -0.5 || fp.x1 > room.width + 0.5 || fp.y1 > room.depth + 0.5)
          continue;
        if (roomShape && !isWall && !footprintInRoom(room, fp)) continue;
        if (!isRug && !isWall && !isElevated(target)) {
          if (doorHits.some((hit) => hit(fp))) continue;
          let bad = false;
          for (const o of solids) {
            if (isTv && o.type === 'tv_stand') continue;
            if (isStand && o.type === 'tv') {
              if (!contains(fp, o.fp, 1)) {
                bad = true;
                break;
              }
              continue;
            }
            if (overlaps(fp, o.fp)) {
              bad = true;
              break;
            }
          }
          if (bad) continue;
          for (const o of closeCheck) {
            if (gapBetween(fp, o.fp) < o.min) {
              bad = true;
              break;
            }
          }
          if (bad) continue;
        }
        if (isTv) {
          let onStand = false;
          for (const sfp of stands)
            if (contains(sfp, fp, 1)) {
              onStand = true;
              break;
            }
          if (!onStand) continue;
        }
        const score = Math.hypot(cand.x - target.x, cand.y - target.y) + pen;
        if (!best || score < best.score - 1e-9) best = { score, item: { ...cand } };
      }
    }
  }
  if (!best) return { found: false, item: target, moved: false };
  const moved =
    best.item.x !== target.x || best.item.y !== target.y || best.item.rotation !== target.rotation;
  return { found: true, item: best.item, moved };
}
