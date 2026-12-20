import {
  CATALOG_SPECS,
  makeItem,
  cm,
  wallByKey,
  wallsOf,
  settleRoom,
  personSize,
} from '../../src/plan-core.js';
import { normalizeRoom, CATALOGUE as FIT_CATALOGUE } from '../../src/geometry.js';
export { FIT_CATALOGUE };
import { FLOORS, LEGACY_FLOORS, DECOR_KEYS, floorPattern } from './palettes.js';

export const uid = () => 'i' + Math.random().toString(36).slice(2, 10);

export const FIT_TYPE_ROWS = [
  ['sofa', 'sofa', 'sofa'],
  ['loveseat', 'loveseat', 'loveseat'],
  ['armchair', 'armchair', 'armchair'],
  ['sectional', 'sectional', 'sectional'],
  ['recliner', 'recliner', 'recliner'],
  ['chair', 'chair', 'chair'],
  ['dining_chair', 'chair', 'chair'],
  ['coffee', 'coffee', 'coffee'],
  ['side_table', 'side', 'side'],
  ['dining_table', 'dining', 'dining'],
  ['desk', 'desk', 'desk'],
  ['ottoman', 'ottoman', 'ottoman'],
  ['end_table', 'endtable', 'endtable'],
  ['sofa_table', 'sofatable', 'sofatable'],
  ['nightstand', 'nightstand', 'nightstand'],
  ['tv_stand', 'console', 'console'],
  ['tv', 'tv', 'tv'],
  ['fireplace', 'fireplace', 'fireplace'],
  ['wardrobe', 'wardrobe', 'wardrobe'],
  ['dresser', 'dresser', 'dresser'],
  ['bookshelf', 'shelf', 'shelf'],
  ['counter', 'counter', 'counter'],
  ['sink_unit', 'sink', 'sink'],
  ['cooker', 'range', 'range'],
  ['fridge', 'fridge', 'fridge'],
  ['dishwasher', 'dishwasher', 'dishwasher'],
  ['wall_cabinet', 'wallcab', 'wallcab'],
  ['island', 'island', 'island'],
  ['stool', 'stool', 'stool'],
  ['bed_double', 'bed2', 'bed2'],
  ['bed_king', 'bed2', 'bed2'],
  ['single_bed', 'bed1', 'bed1'],
  ['crib', 'bed1', 'bed1'],
  ['soundbar', 'soundbar', 'soundbar'],
  ['speaker', 'speaker', 'speaker'],
  ['subwoofer', 'subwoofer', 'subwoofer'],
  ['tower_speaker', 'tower', 'tower'],
  ['bookshelf_speaker', 'bookshelf', 'bookshelf'],
  ['table_lamp', 'tablelamp', 'tablelamp'],
  ['floor_lamp', 'lamp', 'lamp'],
  ['wall_art', 'art', 'art'],
  ['rug', 'rug', 'rug'],
  ['plant', 'plant', 'plant'],
  ['christmas_tree', 'xmastree', 'xmastree'],
  ['wreath', 'wreath', 'wreath'],
  ['gifts', 'gifts', 'gifts'],
  ['window', 'window', 'window'],
  ['opening', 'opening', 'opening'],
  ['door', 'door', 'door'],
  ['man', 'man', 'man'],
  ['woman', 'woman', 'woman'],
];
export const FIT_TO_DEC = Object.fromEntries(FIT_TYPE_ROWS.map(([f, d]) => [f, d]));
const DEC_TO_FIT = Object.fromEntries(FIT_TYPE_ROWS.map(([f, d]) => [d, f]));
export const FIT_GROUPS = [
  ['Seating', ['sofa', 'loveseat', 'armchair', 'sectional', 'recliner', 'chair', 'dining_chair', 'stool']],
  [
    'Tables',
    ['coffee', 'side_table', 'end_table', 'sofa_table', 'dining_table', 'desk', 'ottoman', 'nightstand'],
  ],
  ['Storage', ['tv_stand', 'fireplace', 'wardrobe', 'dresser', 'bookshelf']],
  ['Kitchen', ['counter', 'sink_unit', 'cooker', 'fridge', 'dishwasher', 'wall_cabinet', 'island']],
  ['Bedroom', ['bed_double', 'bed_king', 'single_bed', 'crib']],
  ['TV & sound', ['tv', 'soundbar', 'speaker', 'subwoofer', 'tower_speaker', 'bookshelf_speaker']],
  ['Decor', ['rug', 'plant', 'floor_lamp', 'table_lamp', 'wall_art', 'christmas_tree', 'wreath', 'gifts']],
  ['Doors & windows', ['window', 'opening', 'door']],
  ['People', ['man', 'woman']],
];
export const FIT_ICON = Object.fromEntries(FIT_TYPE_ROWS.map(([f, , i]) => [f, i]));

const WALL_TO_SIDE = { north: 'n', south: 's', west: 'w', east: 'e' };
const SIDE_TO_WALL = { n: 'north', s: 'south', w: 'west', e: 'east' };

export function mk(type, x, z, rot, extra) {
  return makeItem(type, x, z, rot, extra, uid);
}

export const roomDefaults = (r) => {
  Object.assign(r, {
    shape: r.shape && ['cut', 'l', 'round'].includes(r.shape.kind) ? r.shape : null,
    lower: /^#[0-9a-f]{6}$/i.test(r.lower || '') ? r.lower : null,
    split: r.split || 1,
    paints: r.paints && typeof r.paints === 'object' ? r.paints : {},
    trim: r.trim || '#f4f4f1',
    decor: DECOR_KEYS.includes(r.decor) ? r.decor : 'none',
    rail: r.rail || 0.9,
    crown: !!r.crown,
    floor: FLOORS[r.floor] ? r.floor : LEGACY_FLOORS[r.floor] || 'pale-oak',
  });
  r.floorPattern = floorPattern(r.floor, r.floorPattern);
  return r;
};

const PAINT_TO_SIDE = WALL_TO_SIDE,
  SIDE_TO_PAINT = SIDE_TO_WALL;
const fitFinishes = (fit) => {
  const out = {};
  if (/^#[0-9a-f]{6}$/i.test(fit.wall || '')) out.wall = fit.wall.toLowerCase();
  if (/^#[0-9a-f]{6}$/i.test(fit.lower || '')) out.lower = fit.lower.toLowerCase();
  if (Number.isFinite(fit.split)) out.split = fit.split / 100;
  if (fit.paints && typeof fit.paints === 'object') {
    out.paints = {};
    for (const [k, v] of Object.entries(fit.paints)) {
      const side = PAINT_TO_SIDE[k];
      if (!side || !v || typeof v !== 'object' || !/^#[0-9a-f]{6}$/i.test(v.wall || '')) continue;
      out.paints[side] = {
        wall: v.wall.toLowerCase(),
        lower: /^#[0-9a-f]{6}$/i.test(v.lower || '') ? v.lower.toLowerCase() : null,
      };
    }
  }
  if (/^#[0-9a-f]{6}$/i.test(fit.trim || '')) out.trim = fit.trim.toLowerCase();
  if (DECOR_KEYS.includes(fit.decor)) out.decor = fit.decor;
  if (Number.isFinite(fit.rail)) out.rail = fit.rail / 100;
  if (typeof fit.crown === 'boolean') out.crown = fit.crown;
  if (FLOORS[fit.floor] || LEGACY_FLOORS[fit.floor])
    out.floor = FLOORS[fit.floor] ? fit.floor : LEGACY_FLOORS[fit.floor];
  if (fit.floorPattern) out.floorPattern = fit.floorPattern;
  return out;
};
const toFitFinishes = (r) => ({
  wall: r.wall,
  lower: r.lower ?? null,
  split: Math.round((r.split ?? 1) * 100),
  paints: Object.fromEntries(Object.entries(r.paints || {}).map(([k, v]) => [SIDE_TO_PAINT[k] || k, v])),
  trim: r.trim,
  decor: r.decor,
  rail: Math.round((r.rail ?? 0.9) * 100),
  crown: r.crown,
  floor: r.floor,
  floorPattern: r.floorPattern,
});

export function fitTypeOf(it) {
  if (it.fitType && FIT_CATALOGUE[it.fitType]) return it.fitType;
  if (it.type === 'bed2') return it.w >= 1.8 ? 'bed_king' : 'bed_double';
  if (it.type === 'bed1') return it.w >= 1.2 ? 'crib' : 'single_bed';
  if (it.type === 'chair') return 'dining_chair';
  return DEC_TO_FIT[it.type] || null;
}

export function makeFitItem(fitType, x, z, rot, extra, defaultMount = 'stand') {
  const type = FIT_TO_DEC[fitType],
    c = FIT_CATALOGUE[fitType];
  if (!type || !c || !CATALOG_SPECS[type]) return null;
  const ex = Object.assign({}, extra || {});
  if (fitType === 'tv')
    Object.assign(ex, { size: ex.size || c.screen_inches, mount: ex.mount || defaultMount });
  else Object.assign(ex, { w: c.w / 100, d: c.d / 100, h: c.h / 100, color: ex.color || c.color });
  const it = mk(type, x, z, rot, ex);
  it.fitType = fitType;
  return it;
}

const isPlannerOnly = (it) => !!CATALOG_SPECS[it.type] && !fitTypeOf(it);

const shapeFromFit = (s) => {
  if (!s || typeof s !== 'object') return null;
  if (s.kind === 'cut') return { kind: 'cut', corner: s.corner || 'fr', size: s.size / 100 };
  if (s.kind === 'l')
    return { kind: 'l', corner: s.corner || 'fr', w: s.notchWidth / 100, d: s.notchDepth / 100 };
  if (s.kind === 'round' || s.kind === 'oval') return { kind: 'round' };
  return null;
};

const shapeToFit = (s) => {
  if (!s || typeof s !== 'object') return null;
  if (s.kind === 'cut') return { kind: 'cut', corner: s.corner || 'fr', size: Math.round(s.size * 100) };
  if (s.kind === 'l')
    return {
      kind: 'l',
      corner: s.corner || 'fr',
      notchWidth: Math.round(s.w * 100),
      notchDepth: Math.round(s.d * 100),
    };
  if (s.kind === 'round') return { kind: 'round' };
  return null;
};

function sideOfWall(w) {
  if (!w) return 's';
  if (w.nz > 0.7) return 'n';
  if (w.nz < -0.7) return 's';
  if (w.nx > 0.7) return 'w';
  if (w.nx < -0.7) return 'e';
  const a = Math.abs(w.nx),
    b = Math.abs(w.nz);
  return a > b ? (w.nx > 0 ? 'w' : 'e') : w.nz > 0 ? 'n' : 's';
}

const WALL_ROT = { n: 0, e: 90, s: 180, w: 270 };

function wallSpot(f, W, L) {
  const side = WALL_TO_SIDE[f.wall] || 's';
  if (side === 'n') return { side, x: f.x / 100 - W / 2, z: -L / 2, rot: 0 };
  if (side === 'e') return { side, x: W / 2, z: f.y / 100 - L / 2, rot: 90 };
  if (side === 's') return { side, x: f.x / 100 - W / 2, z: L / 2, rot: 180 };
  return { side, x: -W / 2, z: f.y / 100 - L / 2, rot: 270 };
}

function wallPoint(r, side, alongCm, W, L, reach) {
  const horiz = side === 'n' || side === 's';
  let best = null;
  for (const w of wallsOf(r)) {
    if (sideOfWall(w) !== side) continue;
    if (horiz ? Math.abs(w.uz) > 1e-6 : Math.abs(w.ux) > 1e-6) continue;
    const lo = (horiz ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1])) * 100 + (horiz ? W : L) * 50;
    const hi = (horiz ? Math.max(w.a[0], w.b[0]) : Math.max(w.a[1], w.b[1])) * 100 + (horiz ? W : L) * 50;
    if (alongCm < lo - 1e-6 || alongCm > hi + 1e-6) continue;
    if (!best || w.len > best.w.len) best = { w, lo, hi };
  }
  if (!best) return null;
  const w = best.w;
  const target = alongCm / 100 - (horiz ? W : L) / 2;
  const raw = horiz ? (target - w.a[0]) / w.ux : (target - w.a[1]) / w.uz;
  const at = w.len < 2 * reach ? w.len / 2 : Math.min(w.len - reach, Math.max(reach, raw));
  return {
    side,
    x: w.a[0] + w.ux * at,
    z: w.a[1] + w.uz * at,
    rot: WALL_ROT[side],
  };
}

export function fromFit(fit) {
  const W = fit.width / 100,
    L = fit.depth / 100,
    H = fit.height / 100;
  const r = {
    id: 'fit',
    name: 'My room',
    w: W,
    l: L,
    h: H,
    wall: '#efede7',
    floor: 'pale-oak',
    trim: '#f4f4f1',
    decor: 'none',
    rail: 0.9,
    crown: false,
    floorPattern: null,
    items: [],
  };
  Object.assign(r, fitFinishes(fit));
  roomDefaults(r);
  const shape = shapeFromFit(fit.shape);
  if (shape) r.shape = shape;
  const decItems = [];
  for (const f of fit.items) {
    const type = FIT_TO_DEC[f.type];
    if (!type || !CATALOG_SPECS[type]) continue;
    const cat = CATALOG_SPECS[type],
      fc = FIT_CATALOGUE[f.type];
    const color = f.color || (fc && fc.color);
    const extra =
      f.type === 'tv'
        ? { size: f.screen_inches || 55, mount: f.mount === 'wall' ? 'wall' : 'stand' }
        : { w: f.w / 100, d: f.d / 100, h: f.h / 100, color };
    let it;
    if (cat.wall || (f.type === 'tv' && f.mount === 'wall' && f.wall)) {
      const side = WALL_TO_SIDE[f.wall] || 's';
      const along = side === 'n' || side === 's' ? f.x : f.y;
      const pos = wallPoint(r, side, along, W, L, f.w / 200) || wallSpot(f, W, L);
      it = mk(type, pos.x, pos.z, pos.rot, extra);
      it.side = pos.side;
      it.rot = pos.rot;
      if (f.elev != null) it.elev = Math.min(Math.max(0, H - it.h), f.elev / 100);
    } else {
      const x = f.x / 100 - W / 2,
        z = f.y / 100 - L / 2,
        rot = f.rotation || 0;
      if (f.type === 'tv') {
        it = mk('tv', x, z, rot, extra);
        it.elev = it.mount === 'wall' ? it.elev : 0;
      } else it = mk(type, x, z, rot, extra);
      if (f.elev != null && (cat.elev || f.type === 'tv'))
        it.elev = Math.min(Math.max(0, H - it.h), f.elev / 100);
    }
    it.id = f.id || uid();
    it.fitType = f.type;
    if (f.name) it.name = f.name;

    if (f.curtain === 'open' || f.curtain === 'closed') {
      it.curtain = f.curtain;
      if (f.curtain_color) it.curtainColor = f.curtain_color;
    }
    if (type === 'sectional') {
      if (f.chaise === 'left' || f.chaise === 'right') it.chaise = f.chaise;
      if (['ends', 'left', 'right'].includes(f.recline)) it.recline = f.recline;
      if (f.recline_depth != null) it.reclineDepth = f.recline_depth / 100;
      if (f.wall_gap != null) it.wallGap = f.wall_gap / 100;
    }
    if (type === 'xmastree') {
      if (f.lights === false) it.lights = false;
      if (f.tree_decor === 'baubles' || f.tree_decor === 'garland') it.decor = f.tree_decor;
      if (f.bauble_colors) it.baubleColors = f.bauble_colors;
    }
    if (cat.person) {
      if (['stand', 'walk', 'sit'].includes(f.pose)) it.pose = f.pose;
      if (f.skin) it.skin = f.skin;
      if (f.walk != null) it.walk = f.walk / 100;
      Object.assign(it, personSize(it.h));
      it.elev = 0;
    }
    if (f.bed_size && (type === 'bed1' || type === 'bed2')) it.bedSize = f.bed_size;
    if (type === 'rug' && f.room_border != null) it.roomRug = Math.min(1, Math.max(0, f.room_border / 100));
    if (f.locked === true) it.locked = true;
    if (typeof f.group === 'string' && f.group.trim()) it.group = f.group.trim();
    if (f.type === 'door') {
      it.elev = 0;
      if (['bifold', 'sliding', 'double'].includes(f.style)) it.style = f.style;
      if (['panel', 'full'].includes(f.glass)) it.glass = f.glass;
      if (f.swing === 'out') it.swing = 'out';
      if (f.hinge === 'high' || f.hinge === 'right')
        it.hinge = f.wall === 'north' || f.wall === 'east' ? 'right' : 'left';
      else if (f.hinge === 'low' || f.hinge === 'left')
        it.hinge = f.wall === 'north' || f.wall === 'east' ? 'left' : 'right';
      else it.hinge = null;
    }
    decItems.push(it);
  }

  {
    const door = fit.door || { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' };
    const side = WALL_TO_SIDE[door.wall] || 's',
      wallLen = side === 'n' || side === 's' ? W : L;
    const alongWall =
      side === 's' || side === 'w'
        ? wallLen - (door.offset / 100 + door.width / 200)
        : door.offset / 100 + door.width / 200;
    const dw = door.width / 100;
    const hinge =
      side === 'n' || side === 'e'
        ? door.hinge === 'high'
          ? 'right'
          : 'left'
        : door.hinge === 'high'
          ? 'left'
          : 'right';
    const spot = wallPoint(r, side, door.offset + door.width / 2, W, L, dw / 2 + 0.06);
    let dx, dz, drot;
    if (spot) {
      dx = spot.x;
      dz = spot.z;
      drot = spot.rot;
    } else if (side === 'n') {
      dx = alongWall - W / 2;
      dz = -L / 2;
      drot = 0;
    } else if (side === 'e') {
      dx = W / 2;
      dz = alongWall - L / 2;
      drot = 90;
    } else if (side === 's') {
      dx = W / 2 - alongWall;
      dz = L / 2;
      drot = 180;
    } else {
      dx = -W / 2;
      dz = L / 2 - alongWall;
      drot = 270;
    }
    const dit = mk('door', dx, dz, drot, { w: dw, h: Math.max(1.8, Math.min(H - 0.1, 2.05)) });
    dit.side = side;
    if (door.swing === 'out') dit.swing = 'out';
    dit.hinge = hinge;
    dit.elev = 0;
    dit.fitDoor = true;
    decItems.push(dit);
  }
  r.items = decItems;
  settleRoom(r);
  return r;
}

export function fromFitPreserving(fit, current) {
  const next = fromFit(fit);
  if (!current || typeof current !== 'object') return next;
  next.name = current.name || next.name;
  if (!fit.shape && current.shape) next.shape = structuredClone(current.shape);
  const aiIds = new Set(next.items.map((i) => i.id));

  const prevMain = (current.items || []).find((i) => i.type === 'door' && i.fitDoor);
  const nextMain = next.items.find((i) => i.type === 'door' && i.fitDoor);
  if (prevMain && nextMain) {
    nextMain.id = prevMain.id;
    if (prevMain.name) nextMain.name = prevMain.name;
    if (prevMain.locked) nextMain.locked = true;
    aiIds.add(prevMain.id);
  }

  const fitDoorIds = new Set((fit.items || []).filter((f) => f.type === 'door').map((f) => f.id));
  for (const it of current.items || []) {
    if (aiIds.has(it.id)) {

      const n = next.items.find((i) => i.id === it.id),
        f = (fit.items || []).find((i) => i.id === it.id);
      if (n && f && !it.opaque && !isPlannerOnly(it)) preserveStyle(n, it, f);
      continue;
    }
    if (!CATALOG_SPECS[it.type] && !it.opaque) continue;
    if (it.type === 'door' && !it.fitDoor && !fitDoorIds.has(it.id)) continue;
    if (it.opaque || isPlannerOnly(it)) next.items.push(structuredClone(it));
  }
  settleRoom(next);
  return next;
}

const STYLE_KEEP = [
  ['color', 'color', null],
  ['curtain', 'curtain', undefined],
  ['curtainColor', 'curtain_color', undefined],
  ['mount', 'mount', 'stand'],
  ['chaise', 'chaise', 'left'],
  ['recline', 'recline', undefined],
  ['reclineDepth', 'recline_depth', undefined],
  ['wallGap', 'wall_gap', undefined],
  ['lights', 'lights', true],
  ['decor', 'tree_decor', undefined],
  ['baubleColors', 'bauble_colors', undefined],
  ['pose', 'pose', 'stand'],
  ['skin', 'skin', undefined],
  ['walk', 'walk', undefined],
  ['bedSize', 'bed_size', undefined],
  ['roomRug', 'room_border', undefined],
];
function preserveStyle(n, cur, f) {
  for (const [pk, fk, dflt] of STYLE_KEEP) {
    const v = cur[pk];
    if (v === undefined || v === dflt) continue;
    if (fk == null || f[fk] == null) n[pk] = v;
  }
}

export function toFit(r) {
  const W = r.w,
    L = r.l,
    H = r.h;
  const items = [];

  const mainDoor =
    r.items.find((i) => !i.opaque && i.type === 'door' && i.fitDoor) ||
    r.items.find((i) => !i.opaque && i.type === 'door') ||
    null;
  for (const it of r.items) {
    if (it.opaque) continue;
    const t = fitTypeOf(it);
    if (!t) continue;
    if (it === mainDoor) continue;
    const out = { id: it.id, type: t };
    if (it.name) out.name = it.name;
    if (it.locked === true) out.locked = true;
    if (typeof it.group === 'string' && it.group.trim()) out.group = it.group.trim();
    if (CATALOG_SPECS[it.type].wall || (t === 'tv' && it.mount === 'wall' && it.side)) {
      const w = wallByKey(r, it.side || 's'),
        side = sideOfWall(w);
      const centre = side === 'n' || side === 's' ? it.x + W / 2 : it.z + L / 2;
      out.wall = SIDE_TO_WALL[side] || 'south';
      if (side === 'n' || side === 's') {
        out.x = cm(centre);
        out.y = 0;
      } else {
        out.x = 0;
        out.y = cm(centre);
      }
      out.rotation = Math.round(((it.rot % 360) + 360) % 360);
      if (CATALOG_SPECS[it.type].elev != null || (it.elev || 0) > 0) out.elev = cm(it.elev || 0);
    } else {
      out.x = cm(it.x + W / 2);
      out.y = cm(it.z + L / 2);
      out.rotation = Math.round(((it.rot % 360) + 360) % 360);
      if (CATALOG_SPECS[it.type].elev != null || (it.elev || 0) >= 40) out.elev = cm(it.elev || 0);
    }
    if (t === 'tv') {
      out.screen_inches = Math.round(it.size || 55);
      if (it.mount === 'wall') out.mount = 'wall';
    } else {
      out.w = cm(it.w);
      out.d = cm(it.d);
      out.h = cm(it.h);
    }
    if (it.color && !CATALOG_SPECS[it.type].fixedColor) out.color = String(it.color).toLowerCase();
    if (t === 'window' || t === 'door') {
      if (it.curtain === 'open' || it.curtain === 'closed') {
        out.curtain = it.curtain;
        if (it.curtainColor) out.curtain_color = String(it.curtainColor).toLowerCase();
      }
    }
    if (t === 'sectional') {
      if (it.chaise === 'left' || it.chaise === 'right') out.chaise = it.chaise;
      if (['ends', 'left', 'right'].includes(it.recline)) {
        out.recline = it.recline;
        out.recline_depth = cm(it.reclineDepth ?? 0.64);
        out.wall_gap = cm(it.wallGap ?? 0.1);
      }
    }
    if (t === 'christmas_tree') {
      if (it.lights === false) out.lights = false;
      if (it.decor === 'baubles' || it.decor === 'garland') out.tree_decor = it.decor;
      if (it.baubleColors) out.bauble_colors = it.baubleColors;
    }
    if (CATALOG_SPECS[it.type].person) {
      if (['stand', 'walk', 'sit'].includes(it.pose)) out.pose = it.pose;
      if (it.skin) out.skin = String(it.skin).toLowerCase();
      if (it.pose === 'walk') out.walk = cm(it.walk ?? 1.5);
    }
    if (it.bedSize && (it.type === 'bed1' || it.type === 'bed2')) out.bed_size = it.bedSize;
    if (it.type === 'rug' && it.roomRug != null) out.room_border = cm(it.roomRug);
    if (t === 'door') {
      if (['bifold', 'sliding', 'double'].includes(it.style)) out.style = it.style;
      if (['panel', 'full'].includes(it.glass)) out.glass = it.glass;
      if (it.swing === 'out') out.swing = 'out';
      out.hinge =
        out.wall === 'north' || out.wall === 'east'
          ? it.hinge === 'right'
            ? 'high'
            : 'low'
          : it.hinge === 'left'
            ? 'high'
            : 'low';
    }
    items.push(out);
  }

  let door = { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' };
  const doorItem = mainDoor;
  if (doorItem) {
    const dw = wallByKey(r, doorItem.side || 's'),
      side = sideOfWall(dw),
      wall = SIDE_TO_WALL[side] || 'south';
    const centre = side === 'n' || side === 's' ? doorItem.x + W / 2 : doorItem.z + L / 2;
    const width = cm(doorItem.w),
      offset = cm(centre - doorItem.w / 2);
    const hinge =
      side === 'n' || side === 'e'
        ? doorItem.hinge === 'right'
          ? 'high'
          : 'low'
        : doorItem.hinge === 'left'
          ? 'high'
          : 'low';
    door = { wall, offset, width, swing: doorItem.swing === 'out' ? 'out' : 'in', hinge };
  }
  const shape = shapeToFit(r.shape);
  return normalizeRoom({
    width: cm(W),
    depth: cm(L),
    height: cm(H),
    door,
    shape,
    items,
    ...toFitFinishes(r),
  });
}
