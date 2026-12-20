export const DEG = Math.PI / 180;

export const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));

export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

export const cm = (m) => Math.round(m * 1000) / 10;

const httpLink = (v) => {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
};

export function formatLength(m, unit) {
  if (unit === 'in') {
    const inches = Math.round(m / 0.0254);
    const feet = Math.floor(inches / 12);
    const rest = inches % 12;
    return feet ? `${feet}′ ${rest}″` : `${rest}″`;
  }
  return `${Math.round(m * 100)} cm`;
}

const CATALOG_ROWS = [
  ['sofa', '3-seat sofa', 'Seating', 2.1, 0.92, 0.85, '#8d9091'],
  ['loveseat', 'Loveseat', 'Seating', 1.5, 0.88, 0.85, '#7d7f52'],
  ['armchair', 'Armchair', 'Seating', 0.85, 0.85, 0.85, '#a5573a'],
  ['sectional', 'L-shaped sofa', 'Seating', 2.6, 1.65, 0.85, '#8d9091'],
  ['recliner', 'Recliner loveseat', 'Seating', 1.6, 0.95, 1, '#6b4a33'],
  ['chair', 'Dining chair', 'Seating', 0.46, 0.5, 0.86, '#b88a5a'],
  ['coffee', 'Coffee table', 'Tables', 1.1, 0.6, 0.42, '#b88a5a'],
  ['side', 'Side table', 'Tables', 0.5, 0.5, 0.55, '#6b4a33'],
  ['dining', 'Dining table', 'Tables', 1.6, 0.9, 0.75, '#b88a5a'],
  ['desk', 'Desk', 'Tables', 1.2, 0.6, 0.75, '#f0eeea'],
  ['ottoman', 'Ottoman', 'Tables', 0.97, 0.91, 0.46, '#e7e3dc'],
  ['endtable', 'End table', 'Tables', 0.6, 0.6, 0.6, '#b89a76'],
  ['sofatable', 'Sofa table', 'Tables', 1.5, 0.35, 0.76, '#2b2b2c'],
  ['bed2', 'Double bed', 'Bedroom', 1.6, 2.1, 1, '#34405a'],
  ['bed1', 'Single bed', 'Bedroom', 1, 2.05, 0.9, '#7d7f52'],
  ['nightstand', 'Nightstand', 'Bedroom', 0.45, 0.4, 0.55, '#f0eeea'],
  ['dresser', 'Chest of drawers', 'Bedroom', 1.2, 0.5, 0.8, '#f0eeea'],
  ['wardrobe', 'Wardrobe', 'Storage', 1.5, 0.6, 2.1, '#f0eeea'],
  ['counter', 'Base cabinets with worktop', 'Kitchen', 1.2, 0.6, 0.9, '#f0eeea'],
  ['sink', 'Sink unit', 'Kitchen', 0.8, 0.6, 0.9, '#f0eeea'],
  ['range', 'Cooker', 'Kitchen', 0.6, 0.6, 0.9, '#aeb4b7'],
  ['fridge', 'Fridge freezer', 'Kitchen', 0.7, 0.7, 1.85, '#aeb4b7'],
  ['dishwasher', 'Dishwasher', 'Kitchen', 0.6, 0.6, 0.85, '#aeb4b7'],
  ['wallcab', 'Wall cabinets', 'Kitchen', 1.2, 0.35, 0.7, '#f0eeea'],
  ['island', 'Kitchen island', 'Kitchen', 1.8, 0.9, 0.9, '#b88a5a'],
  ['stool', 'Bar stool', 'Kitchen', 0.4, 0.4, 0.75, '#b88a5a'],
  ['shelf', 'Bookcase', 'Storage', 0.8, 0.3, 1.9, '#b88a5a'],
  ['console', 'TV console', 'Storage', 1.6, 0.42, 0.5, '#6b4a33'],
  ['fireplace', 'Fireplace TV stand', 'Storage', 2.03, 0.4, 0.65, '#121214'],
  ['soundbar', 'Soundbar', 'Sound', 0.91, 0.09, 0.07, '#2f3133'],
  ['speaker', 'Surround speaker', 'Sound', 0.11, 0.11, 0.17, '#2f3133'],
  ['subwoofer', 'Subwoofer', 'Sound', 0.38, 0.38, 0.4, '#2f3133'],
  ['tower', 'Floor-standing speaker', 'Sound', 0.22, 0.3, 1, '#2f3133'],
  ['bookshelf', 'Bookshelf speaker', 'Sound', 0.17, 0.23, 0.3, '#2f3133'],
  ['tv', 'TV', 'TV', 1.23, 0.25, 0.77, '#111317'],
  ['rug', 'Rug', 'Decor', 2, 1.4, 0.012, '#d9cfbf'],
  ['lamp', 'Floor lamp', 'Decor', 0.4, 0.4, 1.6, '#efe7d6'],
  ['tablelamp', 'Table lamp', 'Decor', 0.38, 0.38, 0.62, '#f1efe9'],
  ['plant', 'Plant', 'Decor', 0.45, 0.45, 1.2, '#c9c3b8'],
  ['art', 'Wall art', 'Decor', 0.7, 0.05, 0.9, '#c99a2e'],
  ['xmastree', 'Christmas tree', 'Seasonal', 1.3, 1.3, 2.13, '#2f5a3a'],
  ['wreath', 'Wreath', 'Seasonal', 0.6, 0.12, 0.6, '#2f5a3a'],
  ['gifts', 'Gifts', 'Seasonal', 0.6, 0.45, 0.35, '#a8322d'],
  ['door', 'Door', 'Doors & windows', 0.85, 0.15, 2.05, '#f0eeea'],
  ['window', 'Window', 'Doors & windows', 1.2, 0.15, 1.3, '#f4f4f2'],
  ['opening', 'Wall opening', 'Doors & windows', 2.13, 0.15, 2.1, '#d6d3cc'],
  ['man', 'Man', 'People', 0.475, 0.282, 1.76, '#4a6fa5'],
  ['woman', 'Woman', 'People', 0.44, 0.261, 1.63, '#b5534a'],
];

const CATALOG_FLAGS = {
  counter: { noElev: true },
  sink: { noElev: true },
  range: { noElev: true },
  fridge: { noElev: true },
  dishwasher: { noElev: true },
  wallcab: { elev: 1.45, wall: true },
  island: { noElev: true },
  stool: { noElev: true },
  soundbar: { elev: 0.5 },
  speaker: { elev: 0.76 },
  subwoofer: { noElev: true },
  tower: { noElev: true },
  bookshelf: { elev: 0.76 },
  tv: { elev: 0.5, fixedColor: true },
  rug: { flat: true },
  tablelamp: { elev: 0.6 },
  art: { elev: 1.3, wall: true },
  xmastree: { noElev: true },
  wreath: { elev: 1.5, wall: true },
  gifts: { noElev: true },
  door: { wall: true, noElev: true },
  window: { elev: 0.9, wall: true },
  opening: { wall: true, noElev: true, fixedColor: true },
  man: { person: true, noElev: true },
  woman: { person: true, noElev: true },
};

const buildCatalog = () => {
  const specs = {};
  for (const [type, label, group, w, d, h, color] of CATALOG_ROWS) {
    const flags = CATALOG_FLAGS[type];
    specs[type] = flags
      ? {
          label,
          group,
          w,
          d,
          h,
          ...(flags.elev != null ? { elev: flags.elev } : {}),
          color,
          ...Object.fromEntries(Object.entries(flags).filter(([k]) => k !== 'elev')),
        }
      : { label, group, w, d, h, color };
  }
  return specs;
};

export const CATALOG_SPECS = buildCatalog();

const spec = (t) => CATALOG_SPECS[t];

export const isKnownType = (t) => typeof t === 'string' && Object.hasOwn(CATALOG_SPECS, t);

export const isPerson = (it) => !!(it && isKnownType(it.type) && spec(it.type).person);

export const personSize = (h) => ({ w: +(h * 0.27).toFixed(3), d: +(h * 0.16).toFixed(3) });

export const POSES = [
  ['stand', 'Standing'],
  ['walk', 'Walking'],
  ['sit', 'Sitting'],
];

export const TREE_SHAPE = {
  stand: 0.32,
  scallop: 0.024,
  tiers: Array.from({ length: 5 }, (_, k) => ({
    r: 0.5 * (1 - k * 0.19),
    y: 0.2 + k * 0.13,
    h: k === 4 ? 0.22 : 0.32,
    tip: k === 4 ? 0 : 0.09,
  })),
};

export const TREE_PALETTES = [
  ['red-gold', 'Red & gold', ['#b92f32', '#dfb54f']],
  ['silver-blue', 'Silver & blue', ['#c9d4df', '#315fa5']],
  ['gold', 'Gold', ['#dfb54f', '#b88a32']],
  ['multicolour', 'Multicolour', ['#bd3039', '#dfb54f', '#386db0', '#eee5cd']],
  ['white-silver', 'White & silver', ['#f2eee4', '#c9d4df']],
];

export function treeConfig(it) {
  if (it.type !== 'xmastree') return {};
  const o = {};
  if (it.lights === false) o.lights = false;
  if (it.decor === 'baubles' || it.decor === 'garland') o.decor = it.decor;
  if (it.baubleColors !== 'red-gold' && TREE_PALETTES.some(([k]) => k === it.baubleColors))
    o.baubleColors = it.baubleColors;
  return o;
}

export const BED_SIZES = [
  ['twin', 'Twin', 97, 191],
  ['twinxl', 'Twin XL', 97, 203],
  ['full', 'Full', 137, 191],
  ['queen', 'Queen', 152, 203],
  ['king', 'King', 193, 203],
  ['calking', 'California King', 183, 213],
];

export const bedSpec = (k) => {
  const row = BED_SIZES.find((b) => b[0] === k);
  if (!row) return undefined;
  const [key, label, cmW, cmL] = row;
  return {
    key,
    label,
    short: label.replace('California', 'Cal'),
    type: cmW < 120 ? 'bed1' : 'bed2',
    mw: cmW / 100,
    ml: cmL / 100,
    w: (cmW + 8) / 100,
    d: (cmL + 15) / 100,
  };
};

export const isBed = (it) => it.type === 'bed1' || it.type === 'bed2';

const tvFrame = (diag) => {
  const s = diag * 0.0254;
  return { w: +(s * 0.8716 + 0.012).toFixed(3), screen: +(s * 0.4903 + 0.015).toFixed(3) };
};

export function tvSpec(size, mount) {
  const { w, screen } = tvFrame(size);
  if (mount === 'wall') return { w, h: screen, d: 0.07 };
  return { w, h: +(screen + 0.07).toFixed(3), d: size >= 75 ? 0.35 : 0.25 };
}

export const wallTvElev = (h) => Math.max(0.3, Math.round((1.07 - h / 2) * 100) / 100);

export const isWall = (it) => !!spec(it.type).wall || (it.type === 'tv' && it.mount === 'wall');

export function itemLabel(it) {
  if (it.name) return it.name;
  if (it.type === 'rug' && it.roomRug != null) return it.roomRug === 0 ? 'Wall-to-wall rug' : 'Room-size rug';
  if (isBed(it)) {
    const b = bedSpec(it.bedSize);
    if (b) return `${b.label} bed`;
  }
  if (it.type === 'tv') return `${it.size || 55}″ TV`;
  const doorNames = { bifold: 'Closet doors', sliding: 'Sliding door', double: 'Double doors' };
  if (it.type === 'door' && doorNames[it.style]) return doorNames[it.style];
  return spec(it.type).label;
}

export function sentenceLabel(i) {
  if (i.name) return i.name;
  const s = itemLabel(i);
  if (isBed(i) && bedSpec(i.bedSize)) return s.toLowerCase();
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

export const sectMain = (it) => clamp(it.md || Math.min(0.95, it.d - 0.3), 0.5, it.d - 0.2);

export const sectChaise = (it) => clamp(it.cw || Math.min(0.95, it.w * 0.42), 0.5, it.w - 0.6);

export const sectSide = (it) => (it.chaise === 'right' ? -1 : 1);

export function sectAngled(it) {
  const cut = Math.max(
    0,
    Math.min(sectMain(it), sectChaise(it), it.w - sectChaise(it) - 0.2, it.d - sectMain(it) - 0.2),
  );
  return { cut, front: cut / 2 };
}

export function sectOutline(it) {
  const md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it),
    { cut: k, front: t } = sectAngled(it),
    world = (u, v) => [sg * (it.w / 2 - u), -it.d / 2 + v];
  return [
    [k, 0],
    [it.w, 0],
    [it.w, md],
    [cw + t, md],
    [cw, md + t],
    [cw, it.d],
    [0, it.d],
    [0, k],
  ].map(([u, v]) => world(u, v));
}

const lenOr = (v, def, lo, hi) => {
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(n, lo, hi) : def;
};

export const sectRecline = (it) => ({
  depth: lenOr(it.reclineDepth, 0.64, 0.3, 1),
  gap: lenOr(it.wallGap, 0.1, 0, 0.8),
});

export function sectReclineZones(it) {
  if (it.type !== 'sectional' || !['ends', 'left', 'right'].includes(it.recline)) return [];
  const md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it),
    { depth, gap } = sectRecline(it),
    corner = it.style === 'corner' || it.style === 'angled',
    t = it.style === 'angled' ? sectAngled(it).front : 0,
    mw = Math.max(0.02, Math.min(0.6, it.w - cw - t - 0.2)),
    sw = Math.max(0.02, Math.min(0.6, corner ? it.d - md - t - 0.2 : cw - 0.2)),
    mx = -sg * (it.w / 2 - 0.2 - mw / 2),
    sz = it.d / 2 - 0.2 - sw / 2,
    main = {
      end: sg === 1 ? 'right' : 'left',
      foot: { x: mx, z: -it.d / 2 + md + depth / 2, w: mw, d: depth },
      back: { x: mx, z: -it.d / 2 - gap / 2, w: mw, d: gap },
    },
    side = {
      end: sg === 1 ? 'left' : 'right',
      foot: corner
        ? { x: sg * (it.w / 2 - cw - depth / 2), z: sz, w: depth, d: sw }
        : { x: sg * (it.w / 2 - 0.2 - sw / 2), z: it.d / 2 + depth / 2, w: sw, d: depth },
      back: corner
        ? { x: sg * (it.w / 2 + gap / 2), z: sz, w: gap, d: sw }
        : { x: sg * (it.w / 2 - 0.2 - sw / 2), z: -it.d / 2 - gap / 2, w: sw, d: gap },
    };
  return [main, side].filter((z) => it.recline === 'ends' || it.recline === z.end);
}

export const bifoldLeaves = (it) => (it.w > 1.1 ? 4 : 2);

export const doorReach = (it) =>
  it.style === 'sliding'
    ? 0
    : it.style === 'double'
      ? it.w / 2
      : it.style === 'bifold'
        ? it.w / bifoldLeaves(it)
        : it.w;

export function makeItem(type, x, z, rot, extra, uid = defaultIds) {
  const c = spec(type);
  const o = {
    id: uid(),
    type,
    x,
    z,
    rot: rot || 0,
    w: c.w,
    d: c.d,
    h: c.h,
    color: c.color,
    elev: c.elev || 0,
  };
  if (type === 'xmastree') o.lights = true;
  if (type === 'sectional') o.chaise = 'left';
  if (c.person) {
    o.pose = 'stand';
    o.skin = '#d39a72';
  }
  if (type === 'tv') {
    const e = extra;
    const size = (e && e.size) || 55;
    const mount = (e && e.mount) || 'stand';
    Object.assign(o, { size, mount }, tvSpec(size, mount));
    if (mount === 'wall') o.elev = wallTvElev(o.h);
  }
  return Object.assign(o, extra || {});
}

const groupOk = (g) =>
  typeof g === 'string' &&
  g.trim().length > 0 &&
  g.length <= 80 &&
  ![...g].some((ch) => ch.codePointAt(0) <= 31);

export function normalizeRooms(rooms) {
  for (const r of rooms)
    for (const i of r.items) {
      if (i.opaque) continue;
      if (i.type === 'tv') {
        if (!i.size) i.size = 55;
        if (!i.mount) i.mount = 'stand';
      }
      if (i.type === 'sectional') {
        if (!['ends', 'left', 'right'].includes(i.recline)) delete i.recline;
        const { depth, gap } = sectRecline(i);
        if (i.reclineDepth != null) i.reclineDepth = depth;
        if (i.wallGap != null) i.wallGap = gap;
      }
      if (i.locked !== true) delete i.locked;
      if (isWall(i) || !groupOk(i.group)) delete i.group;
      else i.group = i.group.trim();
      if (i.type === 'door') {
        i.elev = 0;
        if (!['bifold', 'sliding', 'double'].includes(i.style || '')) delete i.style;
        if (!['panel', 'full'].includes(i.glass || '')) delete i.glass;
      }
    }
  return rooms;
}

export function sequentialIds() {
  let n = 0;
  return () => 'i' + ++n;
}
const defaultIds = sequentialIds();

export const WALL_KEY = { back: 'n', front: 's', left: 'w', right: 'e' };
const WALL_NAME = { n: 'back', s: 'front', w: 'left', e: 'right' };

const SHAPE_KINDS = ['rect', 'cut', 'l', 'round'];
export const CORNERS = {
  bl: 'back-left',
  br: 'back-right',
  fr: 'front-right',
  fl: 'front-left',
};
const CORNER_KEY = {
  'back-left': 'bl',
  'back-right': 'br',
  'front-right': 'fr',
  'front-left': 'fl',
};

export const shapeKind = (r) => (r.shape && SHAPE_KINDS.includes(r.shape.kind) ? r.shape.kind : 'rect');

const cutPath = (W, L, c, corner) => {
  const paths = {
    bl: [
      [-W, -L + c],
      [-W + c, -L],
      [W, -L],
      [W, L],
      [-W, L],
    ],
    br: [
      [-W, -L],
      [W - c, -L],
      [W, -L + c],
      [W, L],
      [-W, L],
    ],
    fr: [
      [-W, -L],
      [W, -L],
      [W, L - c],
      [W - c, L],
      [-W, L],
    ],
    fl: [
      [-W, -L],
      [W, -L],
      [W, L],
      [-W + c, L],
      [-W, L - c],
    ],
  };
  return paths[corner] || paths.fr;
};

const lPath = (W, L, nw, nd, corner) => {
  const paths = {
    fr: [
      [-W, -L],
      [W, -L],
      [W, L - nd],
      [W - nw, L - nd],
      [W - nw, L],
      [-W, L],
    ],
    fl: [
      [-W, -L],
      [W, -L],
      [W, L],
      [-W + nw, L],
      [-W + nw, L - nd],
      [-W, L - nd],
    ],
    br: [
      [-W, -L],
      [W - nw, -L],
      [W - nw, -L + nd],
      [W, -L + nd],
      [W, L],
      [-W, L],
    ],
    bl: [
      [-W, -L + nd],
      [-W + nw, -L + nd],
      [-W + nw, -L],
      [W, -L],
      [W, L],
      [-W, L],
    ],
  };
  return paths[corner] || paths.fr;
};

const sameShape = (a, b) =>
  a === b ||
  (!!a &&
    !!b &&
    a.kind === b.kind &&
    a.corner === b.corner &&
    a.size === b.size &&
    a.w === b.w &&
    a.d === b.d &&
    a.notchWidth === b.notchWidth &&
    a.notchDepth === b.notchDepth);

let outlineCache = { room: null, w: 0, l: 0, shape: null, points: null };

export function outline(r) {
  if (
    outlineCache.room === r &&
    outlineCache.w === r.w &&
    outlineCache.l === r.l &&
    sameShape(outlineCache.shape, r.shape)
  )
    return outlineCache.points;
  const points = buildOutline(r);
  outlineCache = { room: r, w: r.w, l: r.l, shape: r.shape, points };
  return points;
}

function buildOutline(r) {
  const W = r.w / 2,
    L = r.l / 2,
    s = r.shape || {},
    k = shapeKind(r);
  if (k === 'cut') return cutPath(W, L, clamp(s.size || 0.8, 0.2, Math.min(r.w, r.l) - 0.4), s.corner);
  if (k === 'l')
    return lPath(
      W,
      L,
      clamp(s.w || r.w / 2, 0.6, r.w - 0.6),
      clamp(s.d || r.l / 2, 0.6, r.l - 0.6),
      s.corner,
    );
  if (k === 'round') {
    const per = Math.PI * (3 * (W + L) - Math.sqrt((3 * W + L) * (W + 3 * L)));
    const n = clamp(Math.round(per / 0.9 / 2) * 2, 12, 40);
    const start = -Math.PI / 2 - Math.PI / n;
    return Array.from({ length: n }, (_, i) => {
      const a = start + (2 * Math.PI * i) / n;
      return [W * Math.cos(a), L * Math.sin(a)];
    });
  }
  return [
    [-W, -L],
    [W, -L],
    [W, L],
    [-W, L],
  ];
}

let wallCache = { room: null, sig: '', walls: [] };

const COMPASS = ['back', 'back-right', 'right', 'front-right', 'front', 'front-left', 'left', 'back-left'];
const RECT_KEYS = ['n', 'e', 's', 'w'];

const wallNameFor = (k, i, index, seen) => {
  if (k === 'rect') return WALL_NAME[RECT_KEYS[i]];
  if (k === 'round') return `section ${i + 1}`;
  const step = Math.round((((Math.atan2(index.uz, index.ux) * 180) / Math.PI + 360) % 360) / 45) % 8;
  const base = (step % 2 ? 'angled ' : '') + COMPASS[step];
  seen[base] = (seen[base] || 0) + 1;
  return seen[base] > 1 ? `${base} ${seen[base]}` : base;
};

export function wallsOf(r) {
  const sig = `${r.w}|${r.l}|${JSON.stringify(r.shape || null)}`;
  if (wallCache.room === r && wallCache.sig === sig) return wallCache.walls;
  const points = outline(r),
    k = shapeKind(r),
    seen = {},
    walls = points.map((a, i) => {
      const b = points[(i + 1) % points.length],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz) || 1e-6,
        ux = dx / len,
        uz = dz / len,
        w = {
          i,
          key: k === 'rect' ? RECT_KEYS[i] : `k${i}`,
          a,
          b,
          len,
          ux,
          uz,
          nx: -uz,
          nz: ux,
          cx: (a[0] + b[0]) / 2,
          cz: (a[1] + b[1]) / 2,
        };
      w.name = wallNameFor(k, i, w, seen);
      return w;
    });
  wallCache = { room: r, sig, walls };
  return walls;
}

export const wallByKey = (r, key) => wallsOf(r).find((w) => w.key === key);

export const along = (w, x, z) => (x - w.a[0]) * w.ux + (z - w.a[1]) * w.uz;

export function nearestWall(r, x, z) {
  let best = null;
  for (const w of wallsOf(r)) {
    const t = clamp(along(w, x, z), 0, w.len),
      px = w.a[0] + w.ux * t,
      pz = w.a[1] + w.uz * t,
      d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { w, t, d };
  }
  return best;
}

const pointInPoly = (p, x, z) => {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0],
      zi = p[i][1],
      xj = p[j][0],
      zj = p[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

const boxInPoly = (p, f) =>
  pointInPoly(p, f.x0, f.z0) &&
  pointInPoly(p, f.x1, f.z0) &&
  pointInPoly(p, f.x1, f.z1) &&
  pointInPoly(p, f.x0, f.z1);

export function insideRoom(r, x, z) {
  return pointInPoly(outline(r), x, z);
}

const boxInside = (r, f) => boxInPoly(outline(r), f);

export function roomRugSpec(r, border) {
  const W = r.w / 2,
    L = r.l / 2,
    s = r.shape || {},
    k = shapeKind(r);
  let x0 = -W,
    x1 = W,
    z0 = -L,
    z1 = L;
  if (k === 'l' || k === 'cut') {
    const corner = s.corner || 'fr',
      right = corner[1] === 'r',
      front = corner[0] === 'f',
      nw =
        k === 'l'
          ? clamp(s.w || r.w / 2, 0.6, r.w - 0.6)
          : clamp(s.size || 0.8, 0.2, Math.min(r.w, r.l) - 0.4),
      nd = k === 'l' ? clamp(s.d || r.l / 2, 0.6, r.l - 0.6) : nw;
    if (r.w * (r.l - nd) >= (r.w - nw) * r.l) {
      if (front) z1 = L - nd;
      else z0 = -L + nd;
    } else {
      if (right) x1 = W - nw;
      else x0 = -W + nw;
    }
  } else if (k === 'round') {
    x1 = W / Math.SQRT2;
    x0 = -x1;
    z1 = L / Math.SQRT2;
    z0 = -z1;
  }
  let w = Math.max(0.6, x1 - x0 - 2 * border),
    d = Math.max(0.6, z1 - z0 - 2 * border);
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2,
    pad = 0.002,
    fitsAt = (scale) =>
      boxInside(r, {
        x0: cx - (w * scale) / 2 + pad,
        x1: cx + (w * scale) / 2 - pad,
        z0: cz - (d * scale) / 2 + pad,
        z1: cz + (d * scale) / 2 - pad,
      });
  if (!fitsAt(1)) {
    let lo = 0.2,
      hi = 1;
    for (let n = 0; n < 18; n++) {
      const mid = (lo + hi) / 2;
      if (fitsAt(mid)) lo = mid;
      else hi = mid;
    }
    w *= lo;
    d *= lo;
  }
  return { w: +w.toFixed(2), d: +d.toFixed(2), x: +cx.toFixed(3), z: +cz.toFixed(3), rot: 0 };
}

export function refitRoomRugs(r) {
  for (const i of r.items)
    if (i.type === 'rug' && i.roomRug != null) Object.assign(i, roomRugSpec(r, i.roomRug));
}

export function rayToWalls(r, x, z, dx, dz) {
  let best = Infinity;
  for (const w of wallsOf(r)) {
    const ex = w.b[0] - w.a[0],
      ez = w.b[1] - w.a[1],
      den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((w.a[0] - x) * ez - (w.a[1] - z) * ex) / den,
      u = ((w.a[0] - x) * dz - (w.a[1] - z) * dx) / den;
    if (t > -1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = Math.max(0, t);
  }
  return best;
}

const rot2d = (it, lx, lz) => {
  const a = it.rot * DEG,
    c = Math.cos(a),
    s = Math.sin(a);
  return [it.x + lx * c + lz * s, it.z - lx * s + lz * c];
};

export function fp(it) {
  if (it.type === 'sectional' && it.style === 'angled') {
    const pts = sectOutline(it).map(([x, z]) => rot2d(it, x, z)),
      xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1]);
    return {
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      z0: Math.min(...zs),
      z1: Math.max(...zs),
      y0: it.elev || 0,
      y1: (it.elev || 0) + it.h,
    };
  }
  if (it.type === 'wallcab') return localRect(it, 0, it.d / 2, it.w / 2, it.d / 2);
  const a = it.rot * DEG,
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a)),
    radial = it.type === 'xmastree',
    hx = radial ? Math.hypot((c * it.w) / 2, (s * it.d) / 2) : (c * it.w) / 2 + (s * it.d) / 2,
    hz = radial ? Math.hypot((s * it.w) / 2, (c * it.d) / 2) : (s * it.w) / 2 + (c * it.d) / 2;
  return {
    x0: it.x - hx,
    x1: it.x + hx,
    z0: it.z - hz,
    z1: it.z + hz,
    y0: it.elev || 0,
    y1: (it.elev || 0) + it.h,
  };
}

export function localRect(it, lx, lz, hw, hd) {
  const a = it.rot * DEG,
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a)),
    [cx, cz] = rot2d(it, lx, lz),
    hx = c * hw + s * hd,
    hz = s * hw + c * hd;
  return { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0: it.elev || 0, y1: (it.elev || 0) + it.h };
}

const spread = (values) => {
  let lo = Infinity,
    hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return [lo, hi];
};

const sectSlabs = (it) => {
  const pts = sectOutline(it).map(([x, z]) => rot2d(it, x, z)),
    rows = [...new Set(pts.map((p) => p[1]))].sort((a, b) => a - b),
    slabs = [];
  for (let j = 1; j < rows.length; j++) {
    const lo = rows[j - 1],
      hi = rows[j];
    if (hi - lo < 1e-9) continue;
    const mid = (lo + hi) / 2,
      edges = pts
        .map((q, i) => [q, pts[(i + 1) % pts.length]])
        .filter(([q, e]) => Math.min(q[1], e[1]) < mid && Math.max(q[1], e[1]) > mid)
        .map(([q, e]) => ({ x: q[0], z: q[1], slope: (e[0] - q[0]) / (e[1] - q[1]) })),
      at = (e, z) => e.x + (z - e.z) * e.slope;
    edges.sort((a, b) => at(a, mid) - at(b, mid));
    for (let e = 0; e + 1 < edges.length; e += 2) {
      const left = edges[e],
        right = edges[e + 1],
        slope = Math.max(Math.abs(left.slope), Math.abs(right.slope)),
        cuts = slope < 1e-8 ? 1 : Math.max(1, Math.ceil(((hi - lo) * Math.hypot(1, slope)) / 0.04));
      for (let i = 0; i < cuts; i++) {
        const z0 = lo + ((hi - lo) * i) / cuts,
          z1 = lo + ((hi - lo) * (i + 1)) / cuts;
        slabs.push({
          x0: Math.min(at(left, z0), at(left, z1)),
          x1: Math.max(at(right, z0), at(right, z1)),
          z0,
          z1,
          y0: it.elev || 0,
          y1: (it.elev || 0) + it.h,
        });
      }
    }
  }
  return slabs;
};

export function parts(it) {
  if (it.type === 'xmastree') {
    const f = fp(it),
      hx = (f.x1 - f.x0) / 2,
      hz = (f.z1 - f.z0) / 2,
      { stand, scallop, tiers } = TREE_SHAPE,
      tierBox = (scale, y0, y1) => ({
        x0: it.x - hx * scale,
        x1: it.x + hx * scale,
        z0: it.z - hz * scale,
        z1: it.z + hz * scale,
        y0: f.y0 + it.h * y0,
        y1: f.y0 + it.h * y1,
      });
    return [
      tierBox(stand, 0, tiers[0].y),
      ...tiers
        .slice(0, 4)
        .map((t, k) => tierBox(t.r * 2, t.y - scallop, k < 3 ? tiers[k + 1].y - scallop : 1)),
    ];
  }
  if (it.type !== 'sectional') return [fp(it)];
  if (it.style === 'angled') return sectSlabs(it);
  const md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it);
  return [
    localRect(it, 0, -it.d / 2 + md / 2, it.w / 2, md / 2),
    localRect(it, sg * (it.w / 2 - cw / 2), md / 2, cw / 2, (it.d - md) / 2),
  ];
}

const flatParts = (it) => (it.type === 'sectional' && it.style === 'angled' ? parts(it) : [fp(it)]);

export function clampToRoom(r, it) {
  const c = spec(it.type);
  if (isWall(it)) {
    const { w, t } = nearestWall(r, it.x, it.z),
      reach = it.w / 2 + (it.type === 'door' ? 0.06 : 0),
      at = w.len < 2 * reach ? w.len / 2 : clamp(t, reach, w.len - reach);
    it.side = w.key;
    it.x = w.a[0] + w.ux * at;
    it.z = w.a[1] + w.uz * at;
    it.rot = (((Math.atan2(w.nx, w.nz) / DEG) % 360) + 360) % 360;
    if (Math.abs(it.rot - Math.round(it.rot)) < 1e-6) it.rot = Math.round(it.rot);
    if (!c.noElev) it.elev = clamp(it.elev || 0, 0, Math.max(0, r.h - it.h));
    return;
  }
  const f = fp(it),
    hx = (f.x1 - f.x0) / 2,
    hz = (f.z1 - f.z0) / 2,
    ox = (f.x0 + f.x1) / 2 - it.x,
    oz = (f.z0 + f.z1) / 2 - it.z;
  it.x = clamp(it.x, -r.w / 2 + hx - ox, r.w / 2 - hx - ox);
  it.z = clamp(it.z, -r.l / 2 + hz - oz, r.l / 2 - hz - oz);
}

export function settleRoom(r) {
  refitRoomRugs(r);
  for (const it of r.items) if (!it.opaque) clampToRoom(r, it);
  return r;
}

export const groupMembers = (r, it) =>
  !isWall(it) && it.group ? r.items.filter((o) => !o.opaque && !isWall(o) && o.group === it.group) : [it];

export const groupLocked = (r, it) => groupMembers(r, it).some((o) => o.locked === true);

export function moveTogether(r, it, dx, dz) {
  if (groupLocked(r, it)) return;
  const members = groupMembers(r, it);
  if (members.length === 1) {
    it.x += dx;
    it.z += dz;
    clampToRoom(r, it);
    return;
  }
  let dxLo = -Infinity,
    dxHi = Infinity,
    dzLo = -Infinity,
    dzHi = Infinity;
  for (const o of members) {
    const f = fp(o);
    dxLo = Math.max(dxLo, -r.w / 2 - f.x0);
    dxHi = Math.min(dxHi, r.w / 2 - f.x1);
    dzLo = Math.max(dzLo, -r.l / 2 - f.z0);
    dzHi = Math.min(dzHi, r.l / 2 - f.z1);
  }
  const stepX = clamp(dx, Math.min(0, dxLo), Math.max(0, dxHi)),
    stepZ = clamp(dz, Math.min(0, dzLo), Math.max(0, dzHi));
  const free = (t) =>
    members.every((o) =>
      parts({ ...o, x: o.x + stepX * t, z: o.z + stepZ * t }).every((f) => boxInside(r, f)),
    );
  let t = 1;
  if (shapeKind(r) !== 'rect' && !free(1) && free(0)) {
    let lo = 0,
      hi = 1;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (free(mid)) lo = mid;
      else hi = mid;
    }
    t = lo;
  }
  for (const o of members) {
    o.x += stepX * t;
    o.z += stepZ * t;
  }
}

export function turnTogether(r, it, deg) {
  if (groupLocked(r, it) || isWall(it)) return false;
  const members = groupMembers(r, it);
  if (members.length === 1) {
    it.rot = (((it.rot + deg) % 360) + 360) % 360;
    clampToRoom(r, it);
    return true;
  }
  const boxes = members.map(fp),
    [xLo, xHi] = spread(boxes.flatMap((f) => [f.x0, f.x1])),
    [zLo, zHi] = spread(boxes.flatMap((f) => [f.z0, f.z1])),
    cx = (xLo + xHi) / 2,
    cz = (zLo + zHi) / 2,
    a = deg * DEG,
    c = Math.cos(a),
    s = Math.sin(a),
    next = members.map((o) => ({
      ...o,
      x: cx + (o.x - cx) * c + (o.z - cz) * s,
      z: cz - (o.x - cx) * s + (o.z - cz) * c,
      rot: (((o.rot + deg) % 360) + 360) % 360,
    }));
  if (!next.every((o) => parts(o).every((f) => boxInside(r, f)))) return false;
  next.forEach((o, k) => Object.assign(members[k], { x: o.x, z: o.z, rot: o.rot }));
  return true;
}

export const rectHit = (a, b, e = 0.005) =>
  a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;

const overlapY = (q, u, e = 0.005) => q.y0 < u.y1 - e && q.y1 > u.y0 + e;

export function checkRoom(r, unit) {
  const warnings = {},
    levels = {},
    problems = [],
    codes = {};
  const fmt = (m) => formatLength(m, unit);
  const note = (id, text, level, code) => {
    (warnings[id] = warnings[id] || []).includes(text) || warnings[id].push(text);
    levels[id + '|' + text] = level || 'no';
    codes[id + '|' + text] = code;
  };
  const issue = (ids, text, code) => {
    if (!problems.some((p) => p.text === text)) problems.push({ ids, text, code });
  };
  const solid = r.items.filter(
    (i) => !i.opaque && !isWall(i) && i.type !== 'rug' && !isPerson(i) && (i.elev || 0) < 0.4,
  );
  const visible = r.items.filter((i) => !i.opaque);
  const footprints = new Map(visible.map((i) => [i.id, fp(i)]));
  const shapes = new Map(solid.map((i) => [i.id, parts(i)]));
  const wallPieces = visible.filter((i) => isWall(i));

  for (let a = 0; a < wallPieces.length; a++)
    for (let b = a + 1; b < wallPieces.length; b++) {
      const A = wallPieces[a],
        B = wallPieces[b];
      if (
        A.side !== B.side ||
        (A.type === 'window' && B.type === 'door') ||
        (A.type === 'door' && B.type === 'window') ||
        (A.type === 'wreath' && B.type === 'door') ||
        (A.type === 'door' && B.type === 'wreath') ||
        (A.type === 'door' && B.type === 'door')
      )
        continue;
      const fa = footprints.get(A.id),
        fb = footprints.get(B.id);
      if (rectHit(fa, fb) && overlapY(fa, fb)) {
        note(A.id, `Overlaps the ${sentenceLabel(B)} on the same wall`, undefined, 'wall_overlap');
        note(B.id, `Overlaps the ${sentenceLabel(A)} on the same wall`, undefined, 'wall_overlap');
        issue(
          [A.id, B.id],
          `The ${sentenceLabel(A)} and the ${sentenceLabel(B)} overlap on the same wall`,
          'wall_overlap',
        );
      }
    }

  for (const c of wallPieces.filter((i) => i.type === 'wallcab'))
    for (const s of solid)
      if (
        shapes.get(s.id).some((q) => rectHit(q, footprints.get(c.id)) && overlapY(q, footprints.get(c.id)))
      ) {
        note(c.id, `Overlaps the ${sentenceLabel(s)}`, undefined, 'wallcab_overlap');
        note(s.id, `Overlaps the ${sentenceLabel(c)}`, undefined, 'wallcab_overlap');
        issue([c.id, s.id], `The ${sentenceLabel(c)} and the ${sentenceLabel(s)} overlap`, 'wallcab_overlap');
      }

  const spanOf = (f) => Math.max(f.x1 - f.x0, f.z1 - f.z0);
  for (const tv of r.items.filter((i) => i.type === 'tv' && i.mount !== 'wall' && (i.elev || 0) > 0.05)) {
    const support = solid.find((s) => {
      if (s === tv) return false;
      const boxes =
        s.type === 'sectional' && s.style === 'angled' ? shapes.get(s.id) : [footprints.get(s.id)];
      return boxes.some(
        (f) => Math.abs(f.y1 - tv.elev) < 0.03 && tv.x > f.x0 && tv.x < f.x1 && tv.z > f.z0 && tv.z < f.z1,
      );
    });
    if (!support) {
      note(
        tv.id,
        'Floating in the air. Set “Off the floor” to the height of what it stands on, or mount it on the wall',
        undefined,
        'tv_float',
      );
      issue([tv.id], `The ${sentenceLabel(tv)} is floating in the air`, 'tv_float');
    } else if (spanOf(footprints.get(tv.id)) > spanOf(footprints.get(support.id)) + 0.02) {
      note(tv.id, `Wider than the ${sentenceLabel(support)} it stands on`, 'trade', 'tv_wide');
      issue(
        [tv.id],
        `The ${sentenceLabel(tv)} is wider than the ${sentenceLabel(support)} it stands on`,
        'tv_wide',
      );
    }
  }

  for (let a = 0; a < solid.length; a++)
    for (let b = a + 1; b < solid.length; b++) {
      const A = solid[a],
        B = solid[b];
      if (
        (A.type === 'tv' && (B.type === 'console' || B.type === 'tv_stand')) ||
        (B.type === 'tv' && (A.type === 'console' || A.type === 'tv_stand'))
      )
        continue;
      if (shapes.get(A.id).some((q) => shapes.get(B.id).some((u) => rectHit(q, u) && overlapY(q, u)))) {
        note(A.id, `Overlaps the ${sentenceLabel(B)}`, undefined, 'overlap');
        note(B.id, `Overlaps the ${sentenceLabel(A)}`, undefined, 'overlap');
        issue([A.id, B.id], `The ${sentenceLabel(A)} and the ${sentenceLabel(B)} overlap`, 'overlap');
      }
    }

  const toLocal = (d, q) => {
    const a = d.rot * DEG,
      c = Math.cos(a),
      s = Math.sin(a);
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [wx, wz] of [
      [q.x0, q.z0],
      [q.x1, q.z0],
      [q.x0, q.z1],
      [q.x1, q.z1],
    ]) {
      const dx = wx - d.x,
        dz = wz - d.z,
        lx = dx * c - dz * s,
        lz = dx * s + dz * c;
      if (lx < x0) x0 = lx;
      if (lx > x1) x1 = lx;
      if (lz < z0) z0 = lz;
      if (lz > z1) z1 = lz;
    }
    return { x0, x1, z0, z1 };
  };
  const hitsSector = (d, q, hingeX, sign, reach) => {
    const b = toLocal(d, q),
      t0 = Math.max(0, Math.min((b.x0 - hingeX) * sign, (b.x1 - hingeX) * sign)),
      t1 = Math.min(reach, Math.max((b.x0 - hingeX) * sign, (b.x1 - hingeX) * sign)),
      w0 = Math.max(0, b.z0),
      w1 = Math.min(reach, b.z1);
    if (t0 >= t1 - 0.02 || w0 >= w1 - 0.02) return false;
    return Math.hypot(t0, w0) <= reach - 0.02;
  };
  for (const d of r.items.filter(
    (i) => i.type === 'door' && i.style !== 'sliding' && (i.style === 'bifold' || i.swing !== 'out'),
  )) {
    const closet = d.style === 'bifold',
      hingeX = d.hinge === 'right' ? d.w / 2 : -d.w / 2,
      sign = d.hinge === 'right' ? -1 : 1,
      leaves =
        d.style === 'double'
          ? [
              { hingeX: -d.w / 2, sign: 1, reach: d.w / 2 },
              { hingeX: d.w / 2, sign: -1, reach: d.w / 2 },
            ]
          : [{ hingeX, sign, reach: closet ? d.w / 2 : d.w }];
    for (const s of solid)
      if (leaves.some((l) => shapes.get(s.id).some((q) => hitsSector(d, q, l.hingeX, l.sign, l.reach)))) {
        const lbl = sentenceLabel(s),
          stops = `The ${lbl} stops the closet doors opening`;
        note(
          s.id,
          closet ? 'Sits where the closet doors fold open' : 'Sits where the door swings open',
          undefined,
          'door_swing',
        );
        note(d.id, closet ? stops : `The ${lbl} blocks the door swing`, undefined, 'door_swing');
        issue([s.id, d.id], closet ? stops : `The ${lbl} is where the door swings open`, 'door_swing');
      }
  }

  for (const w of r.items.filter((i) => i.type === 'window')) {
    const zone = localRect(w, 0, 0.125, w.w / 2, 0.125);
    for (const s of solid)
      if (shapes.get(s.id).some((q) => rectHit(q, zone, 0.01) && q.y1 > w.elev + 0.1)) {
        note(s.id, 'Blocks part of a window', 'trade', 'window_cover');
        note(w.id, `The ${sentenceLabel(s)} covers part of it`, 'trade', 'window_cover');
        issue([s.id, w.id], `The ${sentenceLabel(s)} covers part of a window`, 'window_cover');
      }
  }

  for (const o of r.items.filter(
    (i) => i.type === 'opening' || (i.type === 'door' && i.style === 'sliding'),
  )) {
    const reach = o.type === 'door' ? 0.3 : 0.6,
      zone = localRect(o, 0, reach / 2, o.w / 2, reach / 2),
      way = o.type === 'door' ? 'a sliding door' : 'a wall opening';
    for (const s of solid)
      if (shapes.get(s.id).some((q) => rectHit(q, zone, 0.01))) {
        const code = o.type === 'door' ? 'sliding_block' : 'opening_block';
        note(s.id, `Blocks the way through ${way}`, undefined, code);
        note(o.id, `The ${sentenceLabel(s)} blocks the way through`, undefined, code);
        issue([s.id, o.id], `The ${sentenceLabel(s)} blocks the way through ${way}`, code);
      }
  }

  for (const w of r.items.filter(
    (i) => (i.type === 'window' || i.type === 'door') && (i.curtain === 'open' || i.curtain === 'closed'),
  )) {
    const zone = localRect(w, 0, 0.13, w.w / 2 + 0.15, 0.12);
    for (const s of solid)
      if (shapes.get(s.id).some((q) => rectHit(q, zone, 0.01))) {
        note(s.id, 'Presses against the curtains', 'trade', 'curtain_press');
        note(w.id, `The ${sentenceLabel(s)} presses against the curtains`, 'trade', 'curtain_press');
        issue([s.id, w.id], `The ${sentenceLabel(s)} presses against the curtains`, 'curtain_press');
      }
  }

  const floorItems = solid.concat(r.items.filter((i) => i.type === 'rug'));
  const oversized = new Set();
  for (const s of floorItems) {
    const f = footprints.get(s.id),
      ax = f.x1 - f.x0,
      az = f.z1 - f.z0,
      over = ax > r.w + 0.005 ? ['across', ax, r.w] : az > r.l + 0.005 ? ['along', az, r.l] : null;
    if (!over) continue;
    oversized.add(s.id);
    const big = fmt(over[1]),
      roomSide = fmt(over[2]),
      diff = over[1] - over[2],
      word = over[0] === 'across' ? 'wide' : 'long',
      text =
        big !== roomSide
          ? `Bigger than the room: ${big} ${over[0]} a room ${roomSide} ${word}`
          : `Bigger than the room: ${unit === 'in' ? (diff / 0.0254).toFixed(2) + '″' : Math.round(diff * 1000) + ' mm'} too ${word}`;
    note(s.id, text, undefined, 'oversized');
    issue([s.id], `The ${sentenceLabel(s)} is bigger than the room`, 'oversized');
  }
  if (shapeKind(r) !== 'rect')
    for (const s of floorItems) {
      if (oversized.has(s.id)) continue;
      if (!parts(s).every((q) => boxInside(r, q))) {
        note(s.id, 'Sits partly outside the room’s walls', undefined, 'outside_shape');
        issue([s.id], `The ${sentenceLabel(s)} sits partly outside the room’s walls`, 'outside_shape');
      }
    }

  for (const rc of r.items.filter((i) => i.type === 'recliner')) {
    const foot = localRect(rc, 0, rc.d / 2 + 0.25, rc.w / 2, 0.25),
      back = localRect(rc, 0, -rc.d / 2 - 0.05, rc.w / 2 - 0.05, 0.05);
    for (const s of solid)
      if (s !== rc && shapes.get(s.id).some((q) => rectHit(q, foot, 0.01))) {
        note(s.id, 'In the recliner’s footrest space', 'trade', 'recliner_foot');
        note(rc.id, `The ${sentenceLabel(s)} is in the way when it reclines`, 'trade', 'recliner_foot');
        issue(
          [s.id, rc.id],
          `The ${sentenceLabel(s)} is in the way when the ${sentenceLabel(rc)} reclines`,
          'recliner_foot',
        );
      }
    if (!boxInside(r, back)) {
      note(rc.id, 'Too close to the wall to recline. Leave at least 10 cm behind it', 'trade', 'recliner_wall');
      issue([rc.id], `The ${sentenceLabel(rc)} is too close to the wall to recline`, 'recliner_wall');
    }
  }

  for (const rc of r.items.filter((i) => i.type === 'sectional')) {
    const zones = sectReclineZones(rc);
    if (!zones.length) continue;
    const boxOf = (z) => localRect(rc, z.x, z.z, z.w / 2, z.d / 2),
      feet = zones.map((z) => boxOf(z.foot)),
      backs = zones.filter((z) => z.back.w > 0 && z.back.d > 0).map((z) => boxOf(z.back));
    for (const s of solid)
      if (s !== rc && feet.some((z) => shapes.get(s.id).some((q) => rectHit(q, z, 0.01)))) {
        note(s.id, 'Is in the way when the sofa reclines', 'trade', 'sectional_recline');
        note(rc.id, 'Is in the way when the sofa reclines', 'trade', 'sectional_recline');
        issue(
          [s.id, rc.id],
          `The ${sentenceLabel(s)} is in the way when the sofa reclines`,
          'sectional_recline',
        );
      }
    const blockers = solid
      .concat(wallPieces.filter((s) => !['door', 'window', 'opening'].includes(s.type)))
      .filter(
        (s) =>
          s !== rc &&
          (isWall(s) ? parts(s) : shapes.get(s.id)).some(
            (q) => q.y1 >= 0.6 && q.y0 < (rc.elev || 0) + rc.h && backs.some((b) => rectHit(q, b, 0.005)),
          ),
      );
    if (
      backs.some(
        (b) =>
          !boxInside(r, { ...b, x0: b.x0 + 0.001, x1: b.x1 - 0.001, z0: b.z0 + 0.001, z1: b.z1 - 0.001 }),
      ) ||
      blockers.length
    ) {
      const text = `Needs about ${fmt(sectRecline(rc).gap)} behind it to recline`;
      note(rc.id, text, 'trade', 'sectional_recline');
      issue(
        [rc.id, ...blockers.map((s) => s.id)],
        `The ${sentenceLabel(rc)} needs about ${fmt(sectRecline(rc).gap)} behind it to recline`,
        'sectional_recline',
      );
    }
  }

  return { warnings, levels, problems, codes };
}

export function measureGaps(r, it) {
  const dims = [];
  const c = spec(it.type);
  if (isWall(it)) {
    const ws = wallsOf(r),
      w = wallByKey(r, it.side) || nearestWall(r, it.x, it.z).w,
      n = ws.length,
      t = along(w, it.x, it.z),
      half = it.w / 2,
      y = it.type === 'door' ? 0.03 : (it.elev || 0) + 0.02,
      point = (k) => [w.a[0] + w.ux * k + w.nx * 0.03, y, w.a[1] + w.uz * k + w.nz * 0.03];
    for (const [a, b, nb] of [
      [0, t - half, ws[(w.i - 1 + n) % n]],
      [t + half, w.len, ws[(w.i + 1) % n]],
    ]) {
      if (b - a < 0.01) continue;
      dims.push({ a: point(a), b: point(b), gap: b - a, to: 'corner', wall: nb.name });
    }
    if (!c.noElev) dims.push({ gap: it.elev || 0, to: 'floor', textOnly: true });
    if (it.type === 'tv') dims.push({ gap: (it.elev || 0) + it.h / 2, to: 'centre', textOnly: true });
    return dims;
  }
  const own = flatParts(it);
  const obstacles =
    it.type === 'rug'
      ? []
      : r.items
          .filter((o) => !o.opaque && o.id !== it.id && !isWall(o) && o.type !== 'rug' && !isPerson(o))
          .flatMap((o) => flatParts(o).map((f) => ({ o, f })));
  const y = 0.03;
  for (const [ax, sg] of [
    ['x', -1],
    ['x', 1],
    ['z', -1],
    ['z', 1],
  ]) {
    const lo = ax + '0',
      hi = ax + '1',
      cross = ax === 'x' ? 'z' : 'x',
      crossLo = cross + '0',
      crossHi = cross + '1';
    const candidates = own
      .map((f) => {
        const edge = sg < 0 ? f[lo] : f[hi];
        let to = 'wall',
          mid = (f[crossLo] + f[crossHi]) / 2,
          ray = rayToWalls(
            r,
            ax === 'x' ? edge : mid,
            ax === 'x' ? mid : edge,
            ax === 'x' ? sg : 0,
            ax === 'x' ? 0 : sg,
          ),
          end = edge + sg * (isFinite(ray) ? ray : 0);
        for (const { o, f: g } of obstacles) {
          if (!(g[crossLo] < f[crossHi] - 0.001 && g[crossHi] > f[crossLo] + 0.001)) continue;
          const near = sg < 0 ? g[hi] : g[lo];
          if (sg < 0 ? near <= edge + 0.001 && near > end : near >= edge - 0.001 && near < end) {
            end = near;
            to = itemLabel(o);
            mid = (Math.max(f[crossLo], g[crossLo]) + Math.min(f[crossHi], g[crossHi])) / 2;
          }
        }
        return { edge, end, to, mid, gap: Math.abs(edge - end) };
      })
      .sort((a, b) => a.gap - b.gap);
    const { edge, end, to, mid, gap } = candidates[0],
      dir = ax === 'x' ? (sg < 0 ? 'left' : 'right') : sg < 0 ? 'back' : 'front';
    if (gap < 0.01) {
      dims.push({ gap: 0, to, dir, textOnly: true });
      continue;
    }
    dims.push({
      a: ax === 'x' ? [end, y, mid] : [mid, y, end],
      b: ax === 'x' ? [edge, y, mid] : [mid, y, edge],
      gap,
      to,
      dir,
    });
  }
  return dims;
}

export function assessItem(r, it, ctx = {}) {
  const unit = ctx.unit,
    fmt = (m) => formatLength(m, unit);
  let { warnings, levels, dims } = ctx;
  if (!warnings || !levels) ({ warnings, levels } = checkRoom(r, unit));
  if (!dims) dims = measureGaps(r, it);
  const out = (warnings[it.id] || []).map((m) => ({ lv: levels[it.id + '|' + m] || 'no', text: m }));
  if (!isWall(it)) {
    if (it.h > r.h - 0.02)
      out.push({ lv: 'no', text: `Taller than the ceiling: ${fmt(it.h)} under a ${fmt(r.h)} ceiling` });
    if (it.type !== 'rug')
      for (const d of dims)
        if (d.dir && d.gap > 0.15 && d.gap < 0.9)
          out.push({
            lv: 'trade',
            text: `Leaves ${fmt(d.gap)} to the ${d.to === 'wall' ? 'wall' : d.to.charAt(0).toLowerCase() + d.to.slice(1)} (${d.dir}); about 90 cm is comfortable to walk past`,
          });
  }
  const v = out.some((o) => o.lv === 'no') ? 'no' : out.length ? 'trade' : 'fits';
  return { v, out };
}

export const VERDICT = {
  fits: 'Fits',
  trade: 'Fits, with trade-offs',
  no: 'Doesn’t fit here',
};

export function fitSpotText(r, it, turned, ctx = {}) {
  const a = assessItem(r, it, ctx),
    fmt = (m) => formatLength(m, ctx.unit),
    lbl = sentenceLabel,
    t = turned ? ', turned 90°,' : '',
    firstAt = (lv) => {
      const o = a.out.find((x) => x.lv === lv);
      return o ? o.text.charAt(0).toLowerCase() + o.text.slice(1) : '';
    };
  if (a.v === 'fits') return `Moved the ${lbl(it)}${t} to a spot where it fits`;
  if (a.v === 'trade')
    return `Moved the ${lbl(it)}${t} to the clearest spot. It fits, with a trade-off: ${firstAt('trade')}`;
  const why = firstAt('no'),
    verb = /^(overlaps|blocks|sits|covers|presses|stops)\b/.test(why);
  return `No spot in this room is clear for a ${fmt(it.w)} × ${fmt(it.d)} ${lbl(it)}, either way round. This is the closest${why ? (verb ? `, and it still ${why}` : `, and it’s still a problem: ${why}`) : ''}. Move or remove what’s in the way, or try a smaller size.`;
}

const keepClear = (r) =>
  r.items
    .filter(
      (o) =>
        o.type === 'opening' ||
        (o.type === 'door' && (o.style === 'sliding' || o.style === 'bifold' || o.swing !== 'out')),
    )
    .map((o) => {
      const reach = o.type === 'opening' ? 0.6 : o.style === 'sliding' ? 0.3 : doorReach(o);
      return localRect(o, 0, reach / 2, o.w / 2, reach / 2);
    });

export function findFloorSpot(r, it) {
  if (groupLocked(r, it) || groupMembers(r, it).length > 1) return { tight: 2, turned: false };
  const W = r.w / 2,
    L = r.l / 2,
    zones = keepClear(r),
    nearby = r.items
      .filter(
        (o) => !o.opaque && o !== it && !isWall(o) && o.type !== 'rug' && (isPerson(it) || !isPerson(o)),
      )
      .flatMap(parts),
    blockers = nearby.concat(zones),
    relaxed = nearby
      .map((q) => ({ x0: q.x0 - 0.6, x1: q.x1 + 0.6, z0: q.z0 - 0.6, z1: q.z1 + 0.6 }))
      .concat(zones);
  const startRot = it.rot,
    turns = Math.abs(it.w - it.d) < 0.02 ? [startRot] : [startRot, (startRot + 90) % 360];
  if (isWall(it)) return findFloorSpotWall(r, it, blockers, relaxed, turns, startRot);
  const poly = outline(r),
    rect = shapeKind(r) === 'rect',
    pn = poly.length,
    pxs = new Float64Array(pn),
    pzs = new Float64Array(pn);
  for (let i = 0; i < pn; i++) {
    pxs[i] = poly[i][0];
    pzs[i] = poly[i][1];
  }
  const inPoly = (x, z) => {
    let inside = false;
    for (let i = 0, j = pn - 1; i < pn; j = i++) {
      const zi = pzs[i],
        zj = pzs[j];
      if (zi > z !== zj > z && x < ((pxs[j] - pxs[i]) * (z - zi)) / (zj - zi) + pxs[i]) inside = !inside;
    }
    return inside;
  };
  const boxOk = (x0, x1, z0, z1) =>
    rect
      ? x0 >= -W && x1 < W && z0 >= -L && z1 < L
      : inPoly(x0, z0) && inPoly(x1, z0) && inPoly(x1, z1) && inPoly(x0, z1);
  const bx0 = Float64Array.from(blockers, (q) => q.x0),
    bx1 = Float64Array.from(blockers, (q) => q.x1),
    bz0 = Float64Array.from(blockers, (q) => q.z0),
    bz1 = Float64Array.from(blockers, (q) => q.z1),
    rx0 = Float64Array.from(relaxed, (q) => q.x0),
    rx1 = Float64Array.from(relaxed, (q) => q.x1),
    rz0 = Float64Array.from(relaxed, (q) => q.z0),
    rz1 = Float64Array.from(relaxed, (q) => q.z1),
    nb = blockers.length,
    nr = relaxed.length;
  let best = null,
    lastCand = null;
  for (const rot of turns) {
    if (best && best.tight === 0 && !best.turned) break;
    const turned = rot !== startRot,
      base = { ...it, x: 0, z: 0, rot },
      f0 = fp(base),
      hx = (f0.x1 - f0.x0) / 2,
      hz = (f0.z1 - f0.z0) / 2,
      ox = (f0.x0 + f0.x1) / 2,
      oz = (f0.z0 + f0.z1) / 2,
      loX = -W + hx - ox,
      hiX = W - hx - ox,
      loZ = -L + hz - oz,
      hiZ = L - hz - oz,
      baseParts = flatParts(base),
      np = baseParts.length,
      px0 = new Float64Array(np),
      px1 = new Float64Array(np),
      pz0 = new Float64Array(np),
      pz1 = new Float64Array(np);
    for (let k = 0; k < np; k++) {
      px0[k] = baseParts[k].x0;
      px1[k] = baseParts[k].x1;
      pz0[k] = baseParts[k].z0;
      pz1[k] = baseParts[k].z1;
    }
    let lastZ = NaN;
    for (let z = -L + 0.1; z <= L - 0.1; z += 0.1) {
      const cz = clamp(z, loZ, hiZ);
      if (cz === lastZ) continue;
      lastZ = cz;
      let lastX = NaN;
      for (let x = -W + 0.1; x <= W - 0.1; x += 0.1) {
        const cx = clamp(x, loX, hiX);
        if (cx === lastX) continue;
        lastX = cx;
        lastCand = { x: cx, z: cz, rot };
        let inside = true;
        for (let k = 0; k < np; k++)
          if (!boxOk(px0[k] + cx, px1[k] + cx, pz0[k] + cz, pz1[k] + cz)) {
            inside = false;
            break;
          }
        if (!inside) continue;
        let area = 0;
        for (let k = 0; k < np; k++) {
          const ax0 = px0[k] + cx,
            ax1 = px1[k] + cx,
            az0 = pz0[k] + cz,
            az1 = pz1[k] + cz;
          for (let q = 0; q < nb; q++) {
            const w = Math.min(ax1, bx1[q]) - Math.max(ax0, bx0[q]);
            if (w <= 0) continue;
            const h = Math.min(az1, bz1[q]) - Math.max(az0, bz0[q]);
            if (h > 0) area += w * h;
          }
        }
        let tight = area > 1e-4 ? 2 : 0;
        if (tight === 0) {
          let hit = false;
          for (let k = 0; k < np && !hit; k++) {
            const ax0 = px0[k] + cx,
              ax1 = px1[k] + cx,
              az0 = pz0[k] + cz,
              az1 = pz1[k] + cz;
            for (let q = 0; q < nr; q++) {
              const w = Math.min(ax1, rx1[q]) - Math.max(ax0, rx0[q]);
              if (w <= 0) continue;
              const h = Math.min(az1, rz1[q]) - Math.max(az0, rz0[q]);
              if (w * h > 1e-4) {
                hit = true;
                break;
              }
            }
          }
          if (hit) tight = 1;
        }
        const dist = Math.hypot(cx, cz);
        if (best) {
          const better =
            tight < best.tight ||
            (tight === best.tight && !turned && best.turned) ||
            (tight === best.tight &&
              turned === best.turned &&
              (area < best.area - 1e-4 || (Math.abs(area - best.area) <= 1e-4 && dist < best.dist)));
          if (!better) continue;
        }
        best = { x: cx, z: cz, rot, dist, area, tight, turned };
        if (tight === 0 && dist === 0) break;
      }
      if (best && best.tight === 0 && best.dist === 0) break;
    }
  }
  it.rot = best ? best.rot : startRot;
  if (best) {
    it.x = best.x;
    it.z = best.z;
  } else if (lastCand) {
    it.x = lastCand.x;
    it.z = lastCand.z;
  }
  return { tight: best ? best.tight : 2, turned: !!(best && best.turned) };
}

function findFloorSpotWall(r, it, blockers, relaxed, turns, startRot) {
  const W = r.w / 2,
    L = r.l / 2,
    sharedArea = (a, b) =>
      Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
      Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));
  let best = null;
  for (const rot of turns) {
    it.rot = rot;
    const turned = rot !== startRot;
    for (let z = -L + 0.1; z <= L - 0.1; z += 0.1)
      for (let x = -W + 0.1; x <= W - 0.1; x += 0.1) {
        it.x = x;
        it.z = z;
        clampToRoom(r, it);
        const ps = flatParts(it);
        if (!ps.every((f) => boxInside(r, f))) continue;
        const area = ps.reduce((sum, f) => sum + blockers.reduce((sum, q) => sum + sharedArea(q, f), 0), 0);
        const tight = area > 1e-4 ? 2 : ps.some((f) => relaxed.some((q) => sharedArea(q, f) > 1e-4)) ? 1 : 0;
        const dist = Math.hypot(it.x, it.z);
        if (
          !best ||
          tight < best.tight ||
          (tight === best.tight && !turned && best.turned) ||
          (tight === best.tight &&
            turned === best.turned &&
            (area < best.area - 1e-4 || (Math.abs(area - best.area) <= 1e-4 && dist < best.dist)))
        )
          best = { x: it.x, z: it.z, rot, dist, area, tight, turned };
      }
  }
  it.rot = best ? best.rot : startRot;
  if (best) {
    it.x = best.x;
    it.z = best.z;
  }
  return { tight: best ? best.tight : 2, turned: !!(best && best.turned) };
}

export function findWallSpot(r, it) {
  if (groupLocked(r, it)) return;
  const ws = wallsOf(r),
    taken = r.items.filter((o) => !o.opaque && o !== it && isWall(o)).map((o) => ({ o, f: fp(o) }));
  for (const w of [ws[0], ...ws.slice(1).sort((a, b) => b.len - a.len)]) {
    const roomToCentre = w.len / 2 - it.w / 2 - 0.1;
    if (roomToCentre < 0) continue;
    let best = null;
    scan: for (let step = 0; step <= roomToCentre; step += 0.05)
      for (const sg of step ? [-1, 1] : [1]) {
        const k = w.len / 2 + sg * step;
        it.x = w.a[0] + w.ux * k + w.nx * 0.01;
        it.z = w.a[1] + w.uz * k + w.nz * 0.01;
        clampToRoom(r, it);
        const f = fp(it);
        if (
          it.side !== w.key ||
          taken.some(
            ({ o, f: g }) => o.side === it.side && rectHit(f, g, -0.02) && f.y0 < g.y1 && f.y1 > g.y0,
          )
        )
          continue;
        best = { x: it.x, z: it.z };
        break scan;
      }
    if (best) {
      it.x = best.x;
      it.z = best.z;
      clampToRoom(r, it);
      return;
    }
  }
}

export function parseShape(sh, where) {
  if (!sh || typeof sh !== 'object') return null;
  const k = sh.kind,
    corner = CORNER_KEY[sh.corner] || 'fr',
    cmField = (v, name, d) => {
      if (v == null || v === '') return d;
      const x = Number(v);
      if (!isFinite(x) || x < 0)
        throw new Error(`${where}: shape “${name}” must be a number of centimetres.`);
      return x / 100;
    };
  if (k === 'cut') return { kind: 'cut', corner, size: cmField(sh.size, 'size', 80) };
  if (k === 'l')
    return {
      kind: 'l',
      corner,
      w: cmField(sh.notchWidth, 'notchWidth', undefined),
      d: cmField(sh.notchDepth, 'notchDepth', undefined),
    };
  if (k === 'round' || k === 'oval') return { kind: 'round' };
  return null;
}

const ROOM_FIELDS = new Set([
  'id',
  'name',
  'width',
  'length',
  'ceiling',
  'floor',
  'floorPattern',
  'walls',
  'shape',
  'items',
]);
const ITEM_FIELDS = new Set([
  'type',
  'size',
  'mount',
  'style',
  'chaise',
  'mainDepth',
  'chaiseWidth',
  'recline',
  'reclineDepth',
  'wallGap',
  'curtain',
  'curtainColor',
  'glass',
  'lights',
  'decor',
  'baubleColors',
  'locked',
  'group',
  'swing',
  'hinge',
  'pose',
  'skin',
  'walkDistance',
  'bedSize',
  'roomSizeBorder',
  'width',
  'depth',
  'height',
  'elevation',
  'color',
  'name',
  'link',
  'shop',
  'wall',
  'along',
  'x',
  'y',
  'rotation',
]);

export function passOf(o, known) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return undefined;
  const pass = {};
  for (const k of Object.keys(o)) if (!known.has(k)) pass[k] = o[k];
  return Object.keys(pass).length ? pass : undefined;
}

export function parseRoomConfig(c, ri, { uid = sequentialIds(), finish = (r) => r } = {}) {
  let skipped = 0;
  const where = `Room ${ri + 1}${c && c.name ? ` (“${c.name}”)` : ''}`;
  if (!c || typeof c !== 'object') throw new Error(`${where} isn’t a room.`);
  if (c.width == null && isFinite(c.w)) {
    const r = finish(
      Object.assign({}, c, {
        id: c.id || uid(),
        h: c.h || 2.6,
        wall: isHex(c.wall) ? c.wall : '#efede7',
      }),
    );
    r.items = (Array.isArray(c.items) ? c.items : []).map((i) => {
      if (!i || !isKnownType(i.type)) {
        skipped++;
        return { opaque: true, raw: i === undefined ? null : i };
      }
      return Object.assign({ id: uid(), rot: 0, elev: 0 }, i);
    });
    normalizeRooms([r]);
    return { room: r, skipped };
  }
  const num = (v, name, def) => {
    if (v == null || v === '') return def;
    const n = Number(v);
    if (!isFinite(n) || n < 0) throw new Error(`${where}: “${name}” must be a number of centimetres.`);
    return n;
  };
  const W = num(c.width, 'width', NaN) / 100,
    L = num(c.length, 'length', NaN) / 100;
  if (!(W >= 1 && W <= 30 && L >= 1 && L <= 30))
    throw new Error(`${where} needs a width and length between 100 and 3000 cm.`);
  const wl = c.walls && typeof c.walls === 'object' ? c.walls : {};
  const r = finish({
    id: c.id ? String(c.id) : uid(),
    name: String(c.name || `Room ${ri + 1}`).slice(0, 40),
    w: W,
    l: L,
    h: clamp(num(c.ceiling, 'ceiling', 260) / 100, 2, 6),
    floor: c.floor,
    floorPattern: typeof c.floorPattern === 'string' ? c.floorPattern : undefined,
    wall: isHex(wl.paint) ? wl.paint : '#efede7',
    trim: isHex(wl.trim) ? wl.trim : '#f4f4f1',
    decor: wl.decor,
    rail: clamp(num(wl.railHeight, 'railHeight', 90) / 100, 0.3, 5.5),
    crown: !!wl.crownMoulding,
    items: [],
    lower: isHex(wl.lowerPaint) ? wl.lowerPaint : null,
    split: clamp(num(wl.splitHeight, 'splitHeight', 100) / 100, 0.3, 5.5),
    shape: parseShape(c.shape, where),
    paints: Object.fromEntries(
      Object.entries(wl.byWall && typeof wl.byWall === 'object' ? wl.byWall : {})
        .map(([k, v]) => [WALL_KEY[k] || (/^\d+$/.test(k) ? 'k' + (Number(k) - 1) : ''), v])
        .filter(([k, v]) => k && v && isHex(v.paint))
        .map(([k, v]) => [
          k,
          {
            wall: v.paint,
            lower: isHex(v.lowerPaint) ? v.lowerPaint : null,
          },
        ]),
    ),
  });
  for (const [ii, o] of (Array.isArray(c.items) ? c.items : []).entries()) {
    const cat = o && isKnownType(o.type) && spec(o.type);
    if (!cat) {
      skipped++;
      r.items.push({ opaque: true, raw: o === undefined ? null : o });
      continue;
    }
    const tag = `${where}, item ${ii + 1} (${o.type})`,
      itemNum = (v, name, def) => {
        if (v == null || v === '') return def;
        const n = Number(v);
        if (!isFinite(n)) throw new Error(`${tag}: “${name}” must be a number.`);
        return n;
      };
    const extra =
      o.type === 'tv'
        ? { size: Math.max(20, itemNum(o.size, 'size', 55)), mount: o.mount === 'wall' ? 'wall' : 'stand' }
        : null;
    const it = makeItem(o.type, 0, 0, 0, extra, uid);
    if (o.type === 'sectional') {
      it.style = o.style === 'corner' || o.style === 'angled' ? o.style : 'chaise';
      it.chaise = o.chaise === 'right' ? 'right' : 'left';
      if (o.mainDepth != null) it.md = itemNum(o.mainDepth, 'mainDepth') / 100;
      if (o.chaiseWidth != null) it.cw = itemNum(o.chaiseWidth, 'chaiseWidth') / 100;
      if (['ends', 'left', 'right'].includes(o.recline)) it.recline = o.recline;
      if (o.reclineDepth != null) it.reclineDepth = lenOr(o.reclineDepth, 64, 30, 100) / 100;
      if (o.wallGap != null) it.wallGap = lenOr(o.wallGap, 10, 0, 80) / 100;
    }
    if ((o.type === 'window' || o.type === 'door') && (o.curtain === 'open' || o.curtain === 'closed')) {
      it.curtain = o.curtain;
      it.curtainColor = isHex(o.curtainColor) ? o.curtainColor : '#55585b';
    }
    if (o.type === 'door' && ['bifold', 'sliding', 'double'].includes(o.style)) it.style = o.style;
    if (o.type === 'door' && ['panel', 'full'].includes(o.glass)) it.glass = o.glass;
    if (o.type === 'xmastree') Object.assign(it, treeConfig(o));
    if (o.locked === true) it.locked = true;
    if (!isWall(it) && groupOk(o.group)) it.group = o.group.trim();
    if (o.type === 'door') {
      if ((!it.style || it.style === 'double') && o.swing === 'out') it.swing = 'out';
      if (!it.style && o.hinge === 'right') it.hinge = 'right';
    }
    if (cat.person) {
      it.pose = POSES.some(([k]) => k === o.pose) ? o.pose : 'stand';
      if (isHex(o.skin)) it.skin = o.skin;
      if (o.walkDistance != null) it.walk = clamp(itemNum(o.walkDistance, 'walkDistance') / 100, 0.3, 12);
    }
    if ((o.type === 'bed1' || o.type === 'bed2') && bedSpec(o.bedSize)) it.bedSize = o.bedSize;
    if (o.type === 'rug' && o.roomSizeBorder != null)
      it.roomRug = clamp(itemNum(o.roomSizeBorder, 'roomSizeBorder') / 100, 0, 1);
    if (o.width != null) it.w = Math.max(0.02, itemNum(o.width, 'width') / 100);
    if (o.depth != null) it.d = Math.max(0.005, itemNum(o.depth, 'depth') / 100);
    if (o.height != null) it.h = Math.max(0.005, itemNum(o.height, 'height') / 100);
    if (!cat.noElev && o.elevation != null) it.elev = Math.max(0, itemNum(o.elevation, 'elevation') / 100);
    if (cat.person) {
      it.h = clamp(it.h, 0.5, 2.4);
      Object.assign(it, personSize(it.h));
      it.elev = 0;
    }
    if (!cat.fixedColor && isHex(o.color)) it.color = o.color;
    if (typeof o.name === 'string' && o.name.trim()) it.name = o.name.trim().slice(0, 60);
    const link = typeof o.link === 'string' && o.link.length <= 600 ? httpLink(o.link) : '';
    if (link) it.link = link;
    if (typeof o.shop === 'string' && o.shop) it.shop = o.shop.slice(0, 40);
    const rectKey = shapeKind(r) === 'rect' ? WALL_KEY[o.wall] : null,
      numbered =
        shapeKind(r) !== 'rect' && Number.isInteger(Number(o.wall)) ? wallsOf(r)[Number(o.wall) - 1] : null;
    if (isWall(it) && numbered) {
      const t = itemNum(o.along, 'along', numbered.len * 50) / 100;
      it.side = numbered.key;
      it.x = numbered.a[0] + numbered.ux * t;
      it.z = numbered.a[1] + numbered.uz * t;
    } else if (isWall(it) && rectKey) {
      it.side = rectKey;
      if (rectKey === 'n' || rectKey === 's') {
        it.x = itemNum(o.x, 'x', W * 50) / 100 - W / 2;
        it.z = rectKey === 'n' ? -L / 2 : L / 2;
      } else {
        it.z = itemNum(o.y, 'y', L * 50) / 100 - L / 2;
        it.x = rectKey === 'w' ? -W / 2 : W / 2;
      }
    } else {
      it.x = itemNum(o.x, 'x', W * 50) / 100 - W / 2;
      it.z = itemNum(o.y, 'y', L * 50) / 100 - L / 2;
      it.rot = ((itemNum(o.rotation, 'rotation', 0) % 360) + 360) % 360;
    }
    const pass = passOf(o, ITEM_FIELDS);
    if (pass) it.pass = pass;
    r.items.push(it);
  }
  const roomPass = passOf(c, ROOM_FIELDS);
  if (roomPass) r.pass = roomPass;
  return { room: r, skipped };
}

export const sideOf = (i, r) => (i.side && wallByKey(r, i.side) ? i.side : nearestWall(r, i.x, i.z).w.key);

export function placementConfig(r, i) {
  const rect = shapeKind(r) === 'rect',
    o = {};
  if (isWall(i) && rect) {
    const sd = sideOf(i, r);
    o.wall = WALL_NAME[sd];
    if (sd === 'w' || sd === 'e') o.y = cm(i.z + r.l / 2);
    else o.x = cm(i.x + r.w / 2);
  } else if (isWall(i)) {
    const w = wallByKey(r, sideOf(i, r));
    o.wall = w.i + 1;
    o.along = cm(along(w, i.x, i.z));
  } else {
    o.x = cm(i.x + r.w / 2);
    o.y = cm(i.z + r.l / 2);
    o.rotation = Math.round(i.rot);
  }
  return o;
}

const openForCheck = (roomConfig, itemIndex, roomIndex) => {
  const list = roomConfig && Array.isArray(roomConfig.items) ? roomConfig.items : null;
  if (!list || !Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= list.length)
    throw new RangeError('There is no piece at that position in the room.');
  const o = list[itemIndex];
  if (!o || !isKnownType(o.type))
    throw new TypeError('That piece isn’t a type the planner knows, so it can’t be checked.');
  if (spec(o.type).person)
    throw new TypeError('People are there for scale and are never checked as products.');
  const r = settleRoom(parseRoomConfig(JSON.parse(JSON.stringify(roomConfig)), roomIndex).room);
  return { r, it: r.items[itemIndex] };
};

const resultFor = (r, it, index, unit) => {
  const a = assessItem(r, it, { unit });
  return {
    verdict: a.v,
    summary: VERDICT[a.v],
    reasons: a.out
      .slice()
      .sort((x, y) => (x.lv === 'no' ? 0 : 1) - (y.lv === 'no' ? 0 : 1))
      .map((o) => ({ level: o.lv, text: o.text })),
    item: { index, type: it.type, label: itemLabel(it), wall: isWall(it) },
  };
};

export function findSpot(roomConfig, itemIndex, { unit = 'cm', roomIndex = 0 } = {}) {
  const { r, it } = openForCheck(roomConfig, itemIndex, roomIndex);
  if (groupLocked(r, it)) throw new TypeError('Locked. Unlock it to move it.');
  if (groupMembers(r, it).length > 1)
    throw new TypeError('Ungroup these pieces before finding a spot for one piece.');
  if (isWall(it))
    throw new TypeError(
      'Find a spot is for pieces that stand on the floor; a door, window or wall piece stays on its wall.',
    );
  const spot = findFloorSpot(r, it);
  clampToRoom(r, it);
  return {
    placement: placementConfig(r, it),
    turned: spot.turned,
    message: fitSpotText(r, it, spot.turned, { unit }),
    fit: resultFor(r, it, itemIndex, unit),
  };
}
