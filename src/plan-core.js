export const DEG = Math.PI / 180;

export const clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));

export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

export const cm = (m) => Math.round(m * 1000) / 10;

function cleanLink(v) {
  if (typeof v !== 'string' || v.length > 600) return '';
  try {
    const u = new URL(v.trim());
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}

export function formatLength(m, unit) {
  if (unit === 'in') {
    const t = Math.round(m / 0.0254),
      ft = Math.floor(t / 12),
      i = t % 12;
    return ft ? `${ft}′ ${i}″` : `${i}″`;
  }
  return `${Math.round(m * 100)} cm`;
}

export const CATALOG_SPECS = {
  sofa: { label: '3-seat sofa', group: 'Seating', w: 2.1, d: 0.92, h: 0.85, color: '#8d9091' },
  loveseat: { label: 'Loveseat', group: 'Seating', w: 1.5, d: 0.88, h: 0.85, color: '#7d7f52' },
  armchair: { label: 'Armchair', group: 'Seating', w: 0.85, d: 0.85, h: 0.85, color: '#a5573a' },
  sectional: { label: 'L-shaped sofa', group: 'Seating', w: 2.6, d: 1.65, h: 0.85, color: '#8d9091' },
  recliner: { label: 'Recliner loveseat', group: 'Seating', w: 1.6, d: 0.95, h: 1, color: '#6b4a33' },
  chair: { label: 'Dining chair', group: 'Seating', w: 0.46, d: 0.5, h: 0.86, color: '#b88a5a' },
  coffee: { label: 'Coffee table', group: 'Tables', w: 1.1, d: 0.6, h: 0.42, color: '#b88a5a' },
  side: { label: 'Side table', group: 'Tables', w: 0.5, d: 0.5, h: 0.55, color: '#6b4a33' },
  dining: { label: 'Dining table', group: 'Tables', w: 1.6, d: 0.9, h: 0.75, color: '#b88a5a' },
  desk: { label: 'Desk', group: 'Tables', w: 1.2, d: 0.6, h: 0.75, color: '#f0eeea' },
  ottoman: { label: 'Ottoman', group: 'Tables', w: 0.97, d: 0.91, h: 0.46, color: '#e7e3dc' },
  endtable: { label: 'End table', group: 'Tables', w: 0.6, d: 0.6, h: 0.6, color: '#b89a76' },
  sofatable: { label: 'Sofa table', group: 'Tables', w: 1.5, d: 0.35, h: 0.76, color: '#2b2b2c' },
  bed2: { label: 'Double bed', group: 'Bedroom', w: 1.6, d: 2.1, h: 1, color: '#34405a' },
  bed1: { label: 'Single bed', group: 'Bedroom', w: 1, d: 2.05, h: 0.9, color: '#7d7f52' },
  nightstand: { label: 'Nightstand', group: 'Bedroom', w: 0.45, d: 0.4, h: 0.55, color: '#f0eeea' },
  dresser: { label: 'Chest of drawers', group: 'Bedroom', w: 1.2, d: 0.5, h: 0.8, color: '#f0eeea' },
  wardrobe: { label: 'Wardrobe', group: 'Storage', w: 1.5, d: 0.6, h: 2.1, color: '#f0eeea' },
  counter: {
    label: 'Base cabinets with worktop',
    group: 'Kitchen',
    w: 1.2,
    d: 0.6,
    h: 0.9,
    color: '#f0eeea',
    noElev: true,
  },
  sink: { label: 'Sink unit', group: 'Kitchen', w: 0.8, d: 0.6, h: 0.9, color: '#f0eeea', noElev: true },
  range: { label: 'Cooker', group: 'Kitchen', w: 0.6, d: 0.6, h: 0.9, color: '#aeb4b7', noElev: true },
  fridge: {
    label: 'Fridge freezer',
    group: 'Kitchen',
    w: 0.7,
    d: 0.7,
    h: 1.85,
    color: '#aeb4b7',
    noElev: true,
  },
  dishwasher: {
    label: 'Dishwasher',
    group: 'Kitchen',
    w: 0.6,
    d: 0.6,
    h: 0.85,
    color: '#aeb4b7',
    noElev: true,
  },
  wallcab: {
    label: 'Wall cabinets',
    group: 'Kitchen',
    w: 1.2,
    d: 0.35,
    h: 0.7,
    elev: 1.45,
    color: '#f0eeea',
    wall: true,
  },
  island: {
    label: 'Kitchen island',
    group: 'Kitchen',
    w: 1.8,
    d: 0.9,
    h: 0.9,
    color: '#b88a5a',
    noElev: true,
  },
  stool: { label: 'Bar stool', group: 'Kitchen', w: 0.4, d: 0.4, h: 0.75, color: '#b88a5a', noElev: true },
  shelf: { label: 'Bookcase', group: 'Storage', w: 0.8, d: 0.3, h: 1.9, color: '#b88a5a' },
  console: { label: 'TV console', group: 'Storage', w: 1.6, d: 0.42, h: 0.5, color: '#6b4a33' },
  fireplace: { label: 'Fireplace TV stand', group: 'Storage', w: 2.03, d: 0.4, h: 0.65, color: '#121214' },
  soundbar: { label: 'Soundbar', group: 'Sound', w: 0.91, d: 0.09, h: 0.07, elev: 0.5, color: '#2f3133' },
  speaker: {
    label: 'Surround speaker',
    group: 'Sound',
    w: 0.11,
    d: 0.11,
    h: 0.17,
    elev: 0.76,
    color: '#2f3133',
  },
  subwoofer: { label: 'Subwoofer', group: 'Sound', w: 0.38, d: 0.38, h: 0.4, color: '#2f3133', noElev: true },
  tower: {
    label: 'Floor-standing speaker',
    group: 'Sound',
    w: 0.22,
    d: 0.3,
    h: 1,
    color: '#2f3133',
    noElev: true,
  },
  bookshelf: {
    label: 'Bookshelf speaker',
    group: 'Sound',
    w: 0.17,
    d: 0.23,
    h: 0.3,
    elev: 0.76,
    color: '#2f3133',
  },
  tv: { label: 'TV', group: 'TV', w: 1.23, d: 0.25, h: 0.77, elev: 0.5, color: '#111317', fixedColor: true },
  rug: { label: 'Rug', group: 'Decor', w: 2, d: 1.4, h: 0.012, color: '#d9cfbf', flat: true },
  lamp: { label: 'Floor lamp', group: 'Decor', w: 0.4, d: 0.4, h: 1.6, color: '#efe7d6' },
  tablelamp: { label: 'Table lamp', group: 'Decor', w: 0.38, d: 0.38, h: 0.62, elev: 0.6, color: '#f1efe9' },
  plant: { label: 'Plant', group: 'Decor', w: 0.45, d: 0.45, h: 1.2, color: '#c9c3b8' },
  art: {
    label: 'Wall art',
    group: 'Decor',
    w: 0.7,
    d: 0.05,
    h: 0.9,
    elev: 1.3,
    color: '#c99a2e',
    wall: true,
  },
  xmastree: {
    label: 'Christmas tree',
    group: 'Seasonal',
    w: 1.3,
    d: 1.3,
    h: 2.13,
    color: '#2f5a3a',
    noElev: true,
  },
  wreath: {
    label: 'Wreath',
    group: 'Seasonal',
    w: 0.6,
    d: 0.12,
    h: 0.6,
    elev: 1.5,
    color: '#2f5a3a',
    wall: true,
  },
  gifts: { label: 'Gifts', group: 'Seasonal', w: 0.6, d: 0.45, h: 0.35, color: '#a8322d', noElev: true },
  door: {
    label: 'Door',
    group: 'Doors & windows',
    w: 0.85,
    d: 0.15,
    h: 2.05,
    color: '#f0eeea',
    wall: true,
    noElev: true,
  },
  window: {
    label: 'Window',
    group: 'Doors & windows',
    w: 1.2,
    d: 0.15,
    h: 1.3,
    elev: 0.9,
    color: '#f4f4f2',
    wall: true,
  },
  opening: {
    label: 'Wall opening',
    group: 'Doors & windows',
    w: 2.13,
    d: 0.15,
    h: 2.1,
    color: '#d6d3cc',
    wall: true,
    noElev: true,
    fixedColor: true,
  },

  man: {
    label: 'Man',
    group: 'People',
    w: 0.475,
    d: 0.282,
    h: 1.76,
    color: '#4a6fa5',
    person: true,
    noElev: true,
  },
  woman: {
    label: 'Woman',
    group: 'People',
    w: 0.44,
    d: 0.261,
    h: 1.63,
    color: '#b5534a',
    person: true,
    noElev: true,
  },
};

export const isKnownType = (t) =>
  typeof t === 'string' && Object.hasOwn(CATALOG_SPECS, t);

export const isPerson = (it) => !!(it && isKnownType(it.type) && CATALOG_SPECS[it.type].person);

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
  const o = {};
  if (it.type !== 'xmastree') return o;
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
  const b = BED_SIZES.find((x) => x[0] === k);
  return (
    b && {
      key: b[0],
      label: b[1],
      short: b[1].replace('California', 'Cal'),
      type: b[2] < 120 ? 'bed1' : 'bed2',
      mw: b[2] / 100,
      ml: b[3] / 100,
      w: (b[2] + 8) / 100,
      d: (b[3] + 15) / 100,
    }
  );
};

export const isBed = (it) => it.type === 'bed1' || it.type === 'bed2';

export function tvSpec(size, mount) {
  const s = size * 0.0254,
    w = +(s * 0.8716 + 0.012).toFixed(3),
    sh = +(s * 0.4903 + 0.015).toFixed(3);
  return mount === 'wall'
    ? { w, h: sh, d: 0.07 }
    : { w, h: +(sh + 0.07).toFixed(3), d: size >= 75 ? 0.35 : 0.25 };
}

export const wallTvElev = (h) => Math.max(0.3, Math.round((1.07 - h / 2) * 100) / 100);

export const isWall = (it) => !!CATALOG_SPECS[it.type].wall || (it.type === 'tv' && it.mount === 'wall');

export const itemLabel = (it) =>
  it.name
    ? it.name
    : it.type === 'rug' && it.roomRug != null
      ? it.roomRug === 0
        ? 'Wall-to-wall rug'
        : 'Room-size rug'
      : isBed(it) && bedSpec(it.bedSize)
        ? `${bedSpec(it.bedSize).label} bed`
        : it.type === 'tv'
          ? `${it.size || 55}″ TV`
          : it.type === 'door' && it.style === 'bifold'
            ? 'Closet doors'
            : it.type === 'door' && it.style === 'sliding'
              ? 'Sliding door'
              : it.type === 'door' && it.style === 'double'
                ? 'Double doors'
                : CATALOG_SPECS[it.type].label;

export const sentenceLabel = (i) => {
  if (i.name) return i.name;
  const s = itemLabel(i);
  if (isBed(i) && bedSpec(i.bedSize)) return s.toLowerCase();
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
};

export const sectMain = (it) => clamp(it.md || Math.min(0.95, it.d - 0.3), 0.5, it.d - 0.2);

export const sectChaise = (it) => clamp(it.cw || Math.min(0.95, it.w * 0.42), 0.5, it.w - 0.6);

export const sectSide = (it) => (it.chaise === 'right' ? -1 : 1);

export function sectAngled(it) {
  const md = sectMain(it),
    cw = sectChaise(it),
    cut = Math.max(0, Math.min(md, cw, it.w - cw - 0.2, it.d - md - 0.2));
  return { cut, front: cut / 2 };
}

export function sectOutline(it) {
  const md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it),
    { cut: k, front: t } = sectAngled(it);
  return [
    [k, 0],
    [it.w, 0],
    [it.w, md],
    [cw + t, md],
    [cw, md + t],
    [cw, it.d],
    [0, it.d],
    [0, k],
  ].map(([u, v]) => [sg * (it.w / 2 - u), -it.d / 2 + v]);
}

const reclineLength = (v, def, lo, hi) => {
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(n, lo, hi) : def;
};

export const sectRecline = (it) => ({
  depth: reclineLength(it.reclineDepth, 0.64, 0.3, 1),
  gap: reclineLength(it.wallGap, 0.1, 0, 0.8),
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
  const c = CATALOG_SPECS[type],
    o = {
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
    const e = extra,
      size = (e && e.size) || 55,
      mount = (e && e.mount) || 'stand';
    Object.assign(o, { size, mount }, tvSpec(size, mount));
    if (mount === 'wall') o.elev = wallTvElev(o.h);
  }
  return Object.assign(o, extra || {});
}

export function normalizeRooms(rooms) {
  rooms.forEach((r) =>
    r.items.forEach((i) => {
      if (i.opaque) return;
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
      if (
        isWall(i) ||
        typeof i.group !== 'string' ||
        !i.group.trim() ||
        i.group.length > 80 ||
        [...i.group].some((ch) => ch.codePointAt(0) <= 31)
      )
        delete i.group;
      else i.group = i.group.trim();
      if (i.type === 'door') {
        i.elev = 0;
        if (!['bifold', 'sliding', 'double'].includes(i.style || '')) delete i.style;
        if (!['panel', 'full'].includes(i.glass || '')) delete i.glass;
      }
    }),
  );
  return rooms;
}

export function sequentialIds() {
  let n = 0;
  return () => 'i' + ++n;
}
const defaultIds = sequentialIds();

const WALL_NAME = { n: 'back', s: 'front', w: 'left', e: 'right' };
export const WALL_KEY = {
  back: 'n',
  front: 's',
  left: 'w',
  right: 'e',
};
const SHAPES = ['rect', 'cut', 'l', 'round'];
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

export const shapeKind = (r) => (r.shape && SHAPES.includes(r.shape.kind) ? r.shape.kind : 'rect');

export function outline(r) {
  const W = r.w / 2,
    L = r.l / 2,
    s = r.shape || {},
    k = shapeKind(r);
  if (k === 'cut') {
    const c = clamp(s.size || 0.8, 0.2, Math.min(r.w, r.l) - 0.4),
      p = {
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
    return p[s.corner] || p.fr;
  }
  if (k === 'l') {
    const nw = clamp(s.w || r.w / 2, 0.6, r.w - 0.6),
      nd = clamp(s.d || r.l / 2, 0.6, r.l - 0.6),
      p = {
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
    return p[s.corner] || p.fr;
  }
  if (k === 'round') {
    const per = Math.PI * (3 * (W + L) - Math.sqrt((3 * W + L) * (W + 3 * L))),
      n = clamp(Math.round(per / 0.9 / 2) * 2, 12, 40),
      out = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 - Math.PI / n + (2 * Math.PI * i) / n;
      out.push([W * Math.cos(a), L * Math.sin(a)]);
    }
    return out;
  }
  return [
    [-W, -L],
    [W, -L],
    [W, L],
    [-W, L],
  ];
}

let wallCache = { r: null, sig: '', walls: [] };

export function wallsOf(r) {
  const sig = [r.w, r.l, JSON.stringify(r.shape || null)].join('|');
  if (wallCache.r === r && wallCache.sig === sig) return wallCache.walls;
  const p = outline(r),
    k = shapeKind(r),
    RK = ['n', 'e', 's', 'w'],
    COMPASS = ['back', 'back-right', 'right', 'front-right', 'front', 'front-left', 'left', 'back-left'],
    seen = {};
  const ws = p.map((a, i) => {
    const b = p[(i + 1) % p.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz) || 1e-6,
      ux = dx / len,
      uz = dz / len;
    const w = {
      i,
      key: k === 'rect' ? RK[i] : 'k' + i,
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
    if (k === 'rect') w.name = WALL_NAME[w.key];
    else if (k === 'round') w.name = `section ${i + 1}`;
    else {
      const o = Math.round((((Math.atan2(uz, ux) * 180) / Math.PI + 360) % 360) / 45) % 8,
        base = (o % 2 ? 'angled ' : '') + COMPASS[o];
      seen[base] = (seen[base] || 0) + 1;
      w.name = seen[base] > 1 ? `${base} ${seen[base]}` : base;
    }
    return w;
  });
  wallCache = { r, sig, walls: ws };
  return ws;
}

export const wallByKey = (r, key) => wallsOf(r).find((w) => w.key === key);

export const along = (w, x, z) => (x - w.a[0]) * w.ux + (z - w.a[1]) * w.uz;

export function nearestWall(r, x, z) {
  let best = null;
  wallsOf(r).forEach((w) => {
    const t = clamp(along(w, x, z), 0, w.len),
      px = w.a[0] + w.ux * t,
      pz = w.a[1] + w.uz * t,
      d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { w, t, d };
  });
  return best;
}

export function insideRoom(r, x, z) {
  const p = outline(r);
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i],
      [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const fpInside = (r, f) =>
  [
    [f.x0, f.z0],
    [f.x1, f.z0],
    [f.x1, f.z1],
    [f.x0, f.z1],
  ].every(([x, z]) => insideRoom(r, x, z));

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
    const c = s.corner || 'fr',
      right = c[1] === 'r',
      front = c[0] === 'f',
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
    e = 0.002,
    fits = (m) =>
      fpInside(r, {
        x0: cx - (w * m) / 2 + e,
        x1: cx + (w * m) / 2 - e,
        z0: cz - (d * m) / 2 + e,
        z1: cz + (d * m) / 2 - e,
      });
  if (!fits(1)) {
    let lo = 0.2,
      hi = 1;
    for (let n = 0; n < 18; n++) {
      const m = (lo + hi) / 2;
      if (fits(m)) lo = m;
      else hi = m;
    }
    w *= lo;
    d *= lo;
  }
  return { w: +w.toFixed(2), d: +d.toFixed(2), x: +cx.toFixed(3), z: +cz.toFixed(3), rot: 0 };
}

export function refitRoomRugs(r) {
  r.items.forEach((i) => {
    if (i.type === 'rug' && i.roomRug != null) Object.assign(i, roomRugSpec(r, i.roomRug));
  });
}

export function rayToWalls(r, x, z, dx, dz) {
  let best = Infinity;
  wallsOf(r).forEach((w) => {
    const ex = w.b[0] - w.a[0],
      ez = w.b[1] - w.a[1],
      den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) return;
    const t = ((w.a[0] - x) * ez - (w.a[1] - z) * ex) / den,
      u = ((w.a[0] - x) * dz - (w.a[1] - z) * dx) / den;
    if (t > -1e-6 && u >= -1e-6 && u <= 1 + 1e-6 && t < best) best = Math.max(0, t);
  });
  return best;
}

export function fp(it) {
  if (it.type === 'sectional' && it.style === 'angled') {
    const a = it.rot * DEG,
      c = Math.cos(a),
      s = Math.sin(a),
      p = sectOutline(it).map(([x, z]) => [it.x + x * c + z * s, it.z - x * s + z * c]);
    return {
      x0: Math.min(...p.map((q) => q[0])),
      x1: Math.max(...p.map((q) => q[0])),
      z0: Math.min(...p.map((q) => q[1])),
      z1: Math.max(...p.map((q) => q[1])),
      y0: it.elev || 0,
      y1: (it.elev || 0) + it.h,
    };
  }
  if (it.type === 'wallcab') return localRect(it, 0, it.d / 2, it.w / 2, it.d / 2);
  const r = it.rot * DEG,
    c = Math.abs(Math.cos(r)),
    s = Math.abs(Math.sin(r)),
    hx =
      it.type === 'xmastree' ? Math.hypot((c * it.w) / 2, (s * it.d) / 2) : (c * it.w) / 2 + (s * it.d) / 2,
    hz =
      it.type === 'xmastree' ? Math.hypot((s * it.w) / 2, (c * it.d) / 2) : (s * it.w) / 2 + (c * it.d) / 2;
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
    c = Math.cos(a),
    s = Math.sin(a),
    cx = it.x + lx * c + lz * s,
    cz = it.z - lx * s + lz * c,
    hx = Math.abs(c) * hw + Math.abs(s) * hd,
    hz = Math.abs(s) * hw + Math.abs(c) * hd;
  return { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0: it.elev || 0, y1: (it.elev || 0) + it.h };
}

export function parts(it) {
  if (it.type === 'xmastree') {
    const f = fp(it),
      { stand, scallop, tiers } = TREE_SHAPE,
      hx = (f.x1 - f.x0) / 2,
      hz = (f.z1 - f.z0) / 2;
    const box = (width, y0, y1) => ({
      x0: it.x - hx * width,
      x1: it.x + hx * width,
      z0: it.z - hz * width,
      z1: it.z + hz * width,
      y0: f.y0 + it.h * y0,
      y1: f.y0 + it.h * y1,
    });

    return [
      box(stand, 0, tiers[0].y),
      ...tiers.slice(0, 4).map((t, k) => box(t.r * 2, t.y - scallop, k < 3 ? tiers[k + 1].y - scallop : 1)),
    ];
  }
  if (it.type !== 'sectional') return [fp(it)];
  const md = sectMain(it),
    cw = sectChaise(it),
    sg = sectSide(it);
  if (it.style === 'angled') {
    const a = it.rot * DEG,
      c = Math.cos(a),
      s = Math.sin(a),
      p = sectOutline(it).map(([x, z]) => [it.x + x * c + z * s, it.z - x * s + z * c]),
      zs = [...new Set(p.map((q) => q[1]))].sort((a, b) => a - b),
      ps = [];
    for (let j = 1; j < zs.length; j++) {
      const lo = zs[j - 1],
        hi = zs[j];
      if (hi - lo < 1e-9) continue;
      const mid = (lo + hi) / 2;
      const es = p
        .map((q, i) => [q, p[(i + 1) % p.length]])
        .filter(([q, r]) => Math.min(q[1], r[1]) < mid && Math.max(q[1], r[1]) > mid)
        .map(([q, r]) => ({ x: q[0], z: q[1], s: (r[0] - q[0]) / (r[1] - q[1]) }));
      const at = (e, z) =>
        e.x + (z - e.z) * e.s;
      es.sort((a, b) => at(a, mid) - at(b, mid));
      for (let e = 0; e + 1 < es.length; e += 2) {
        const l = es[e],
          r = es[e + 1],
          slope = Math.max(Math.abs(l.s), Math.abs(r.s)),
          n = slope < 1e-8 ? 1 : Math.max(1, Math.ceil(((hi - lo) * Math.hypot(1, slope)) / 0.04));
        for (let i = 0; i < n; i++) {
          const z0 = lo + ((hi - lo) * i) / n,
            z1 = lo + ((hi - lo) * (i + 1)) / n;
          ps.push({
            x0: Math.min(at(l, z0), at(l, z1)),
            x1: Math.max(at(r, z0), at(r, z1)),
            z0,
            z1,
            y0: it.elev || 0,
            y1: (it.elev || 0) + it.h,
          });
        }
      }
    }
    return ps;
  }
  return [
    localRect(it, 0, -it.d / 2 + md / 2, it.w / 2, md / 2),
    localRect(it, sg * (it.w / 2 - cw / 2), md / 2, cw / 2, (it.d - md) / 2),
  ];
}

export function clampToRoom(r, it) {
  const W = r.w / 2,
    L = r.l / 2,
    c = CATALOG_SPECS[it.type];
  if (isWall(it)) {
    const nw = nearestWall(r, it.x, it.z),
      w = nw.w,
      hw = it.w / 2 + (it.type === 'door' ? 0.06 : 0),
      t = w.len < 2 * hw ? w.len / 2 : clamp(nw.t, hw, w.len - hw);
    it.side = w.key;
    it.x = w.a[0] + w.ux * t;
    it.z = w.a[1] + w.uz * t;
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
  it.x = clamp(it.x, -W + hx - ox, W - hx - ox);
  it.z = clamp(it.z, -L + hz - oz, L - hz - oz);
}

export function settleRoom(r) {
  refitRoomRugs(r);
  r.items.forEach((it) => {
    if (!it.opaque) clampToRoom(r, it);
  });
  return r;
}

export function groupMembers(r, it) {
  return !isWall(it) && it.group
    ? r.items.filter((o) => !o.opaque && !isWall(o) && o.group === it.group)
    : [it];
}

export function groupLocked(r, it) {
  return groupMembers(r, it).some((o) => o.locked === true);
}

export function moveTogether(r, it, dx, dz) {
  if (groupLocked(r, it)) return;
  const members = groupMembers(r, it);
  if (members.length === 1) {
    it.x += dx;
    it.z += dz;
    clampToRoom(r, it);
    return;
  }
  let x0 = -Infinity,
    x1 = Infinity,
    z0 = -Infinity,
    z1 = Infinity;
  members.forEach((o) => {
    const f = fp(o);
    x0 = Math.max(x0, -r.w / 2 - f.x0);
    x1 = Math.min(x1, r.w / 2 - f.x1);
    z0 = Math.max(z0, -r.l / 2 - f.z0);
    z1 = Math.min(z1, r.l / 2 - f.z1);
  });
  dx = clamp(dx, Math.min(0, x0), Math.max(0, x1));
  dz = clamp(dz, Math.min(0, z0), Math.max(0, z1));
  const fits = (t) =>
    members.every((o) => parts({ ...o, x: o.x + dx * t, z: o.z + dz * t }).every((f) => fpInside(r, f)));
  let t = 1;
  if (shapeKind(r) !== 'rect' && !fits(1) && fits(0)) {
    let lo = 0,
      hi = 1;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    t = lo;
  }
  members.forEach((o) => {
    o.x += dx * t;
    o.z += dz * t;
  });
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
    cx = (Math.min(...boxes.map((f) => f.x0)) + Math.max(...boxes.map((f) => f.x1))) / 2,
    cz = (Math.min(...boxes.map((f) => f.z0)) + Math.max(...boxes.map((f) => f.z1))) / 2,
    a = deg * DEG,
    c = Math.cos(a),
    s = Math.sin(a);
  const next = members.map((o) => ({
    ...o,
    x: cx + (o.x - cx) * c + (o.z - cz) * s,
    z: cz - (o.x - cx) * s + (o.z - cz) * c,
    rot: (((o.rot + deg) % 360) + 360) % 360,
  }));
  if (!next.every((o) => parts(o).every((f) => fpInside(r, f)))) return false;
  next.forEach((o, k) => Object.assign(members[k], { x: o.x, z: o.z, rot: o.rot }));
  return true;
}

export const rectHit = (a, b, e) => {
  e = e || 0.005;
  return a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;
};

export function checkRoom(r, unit) {
  const warnings = {},
    problems = [],
    levels = {},
    fmt = (m) => formatLength(m, unit),
    lbl = sentenceLabel,
    add = (id, m, lv) => {
      (warnings[id] = warnings[id] || []).includes(m) || warnings[id].push(m);
      levels[id + '|' + m] = lv || 'no';
    },
    The = (it) => 'The ' + lbl(it),
    issue = (ids, text) => {
      if (!problems.some((q) => q.text === text)) problems.push({ ids, text });
    };
  const solid = r.items.filter((i) => !i.opaque && !isWall(i) && i.type !== 'rug' && !isPerson(i)),
    F = new Map(r.items.filter((i) => !i.opaque).map((i) => [i.id, fp(i)])),
    P = new Map(solid.map((i) => [i.id, parts(i)])),
    hitAny = (ps, z, e) =>
      ps.some((q) => rectHit(q, z, e));
  const Fg = (i) => (F.get(i.id)),
    Pg = (i) => (P.get(i.id));
  const wl = r.items.filter((i) => !i.opaque && isWall(i));
  for (let a = 0; a < wl.length; a++)
    for (let b = a + 1; b < wl.length; b++) {
      const A = wl[a],
        Bi = wl[b];
      if (
        A.side !== Bi.side ||
        (A.type === 'window' && Bi.type === 'door') ||
        (A.type === 'door' && Bi.type === 'window') ||
        (A.type === 'wreath' && Bi.type === 'door') ||
        (A.type === 'door' && Bi.type === 'wreath')
      )
        continue;
      const fa = Fg(A),
        fb = Fg(Bi);
      if (rectHit(fa, fb) && fa.y0 < fb.y1 - 0.005 && fa.y1 > fb.y0 + 0.005) {
        add(A.id, `Overlaps the ${lbl(Bi)} on the same wall`);
        add(Bi.id, `Overlaps the ${lbl(A)} on the same wall`);
        issue([A.id, Bi.id], `${The(A)} and the ${lbl(Bi)} overlap on the same wall`);
      }
    }
  wl.filter((i) => i.type === 'wallcab').forEach((c) => {
    const f = Fg(c);
    solid.forEach((s) => {
      if (Pg(s).some((q) => rectHit(q, f) && q.y0 < f.y1 - 0.005 && q.y1 > f.y0 + 0.005)) {
        add(c.id, `Overlaps the ${lbl(s)}`);
        add(s.id, `Overlaps the ${lbl(c)}`);
        issue([c.id, s.id], `${The(c)} and the ${lbl(s)} overlap`);
      }
    });
  });
  const span = (f) => Math.max(f.x1 - f.x0, f.z1 - f.z0);
  r.items
    .filter((i) => i.type === 'tv' && i.mount !== 'wall' && (i.elev || 0) > 0.05)
    .forEach((tv) => {
      const sup = solid.find((s) => {
        if (s === tv) return false;
        const ps = s.type === 'sectional' && s.style === 'angled' ? Pg(s) : [Fg(s)];
        return ps.some(
          (f) =>
            Math.abs(f.y1 - (tv.elev)) < 0.03 &&
            tv.x > f.x0 &&
            tv.x < f.x1 &&
            tv.z > f.z0 &&
            tv.z < f.z1,
        );
      });
      if (!sup) {
        add(
          tv.id,
          'Floating in the air. Set “Off the floor” to the height of what it stands on, or mount it on the wall',
        );
        issue([tv.id], `${The(tv)} is floating in the air`);
      } else if (span(Fg(tv)) > span(Fg(sup)) + 0.02) {
        add(tv.id, `Wider than the ${lbl(sup)} it stands on`, 'trade');
        issue([tv.id], `${The(tv)} is wider than the ${lbl(sup)} it stands on`);
      }
    });
  for (let a = 0; a < solid.length; a++)
    for (let b = a + 1; b < solid.length; b++) {
      const A = solid[a],
        Bi = solid[b],
        pa = Pg(A),
        pb = Pg(Bi);

      if (
        (A.type === 'tv' && (Bi.type === 'console' || Bi.type === 'tv_stand')) ||
        (Bi.type === 'tv' && (A.type === 'console' || A.type === 'tv_stand'))
      )
        continue;
      if (pa.some((q) => pb.some((u) => rectHit(q, u) && q.y0 < u.y1 - 0.005 && q.y1 > u.y0 + 0.005))) {
        add(A.id, `Overlaps the ${lbl(Bi)}`);
        add(Bi.id, `Overlaps the ${lbl(A)}`);
        issue([A.id, Bi.id], `${The(A)} and the ${lbl(Bi)} overlap`);
      }
    }
  r.items
    .filter((i) => i.type === 'door' && i.style !== 'sliding' && (i.style === 'bifold' || i.swing !== 'out'))
    .forEach((d) => {
      const reach = doorReach(d),
        z = localRect(d, 0, reach / 2, d.w / 2, reach / 2),
        bi = d.style === 'bifold';
      solid.forEach((s) => {
        if (hitAny(Pg(s), z, 0.01)) {
          add(s.id, bi ? 'Sits where the closet doors fold open' : 'Sits where the door swings open');
          add(
            d.id,
            bi ? `The ${lbl(s)} stops the closet doors opening` : `The ${lbl(s)} blocks the door swing`,
          );
          issue(
            [s.id, d.id],
            bi ? `${The(s)} stops the closet doors opening` : `${The(s)} is where the door swings open`,
          );
        }
      });
    });
  r.items
    .filter((i) => i.type === 'window')
    .forEach((w) => {
      const z = localRect(w, 0, 0.125, w.w / 2, 0.125);
      solid.forEach((s) => {
        if (Pg(s).some((q) => rectHit(q, z, 0.01) && q.y1 > (w.elev) + 0.1)) {
          add(s.id, 'Blocks part of a window', 'trade');
          add(w.id, `The ${lbl(s)} covers part of it`, 'trade');
          issue([s.id, w.id], `${The(s)} covers part of a window`);
        }
      });
    });
  r.items
    .filter((i) => i.type === 'opening' || (i.type === 'door' && i.style === 'sliding'))
    .forEach((o) => {
      const reach = o.type === 'door' ? 0.3 : 0.6,
        z = localRect(o, 0, reach / 2, o.w / 2, reach / 2),
        way = o.type === 'door' ? 'a sliding door' : 'a wall opening';
      solid.forEach((s) => {
        if (hitAny(Pg(s), z, 0.01)) {
          add(s.id, `Blocks the way through ${way}`);
          add(o.id, `The ${lbl(s)} blocks the way through`);
          issue([s.id, o.id], `${The(s)} blocks the way through ${way}`);
        }
      });
    });
  r.items
    .filter(
      (i) => (i.type === 'window' || i.type === 'door') && (i.curtain === 'open' || i.curtain === 'closed'),
    )
    .forEach((w) => {
      const z = localRect(w, 0, 0.13, w.w / 2 + 0.15, 0.12);
      solid.forEach((s) => {
        if (hitAny(Pg(s), z, 0.01)) {
          add(s.id, 'Presses against the curtains', 'trade');
          add(w.id, `The ${lbl(s)} presses against the curtains`, 'trade');
          issue([s.id, w.id], `${The(s)} presses against the curtains`);
        }
      });
    });

  const tooBig = new Set();
  solid.concat(r.items.filter((i) => i.type === 'rug')).forEach((s) => {
    const f = Fg(s),
      ax = f.x1 - f.x0,
      az = f.z1 - f.z0;
    const over = ax > r.w + 0.005 ? ['across', ax, r.w] : az > r.l + 0.005 ? ['along', az, r.l] : null;
    if (!over) return;
    tooBig.add(s.id);

    const big = fmt((over[1])),
      rm = fmt((over[2])),
      diff = (over[1]) - (over[2]),
      word = over[0] === 'across' ? 'wide' : 'long',
      text =
        big !== rm
          ? `Bigger than the room: ${big} ${over[0]} a room ${rm} ${word}`
          : `Bigger than the room: ${unit === 'in' ? (diff / 0.0254).toFixed(2) + '″' : Math.round(diff * 1000) + ' mm'} too ${word}`;
    add(s.id, text);
    issue([s.id], `${The(s)} is bigger than the room`);
  });
  if (shapeKind(r) !== 'rect')
    solid.concat(r.items.filter((i) => i.type === 'rug')).forEach((s) => {
      if (tooBig.has(s.id)) return;
      if (!parts(s).every((q) => fpInside(r, q))) {
        add(s.id, 'Sits partly outside the room’s walls');
        issue([s.id], `${The(s)} sits partly outside the room’s walls`);
      }
    });
  r.items
    .filter((i) => i.type === 'recliner')
    .forEach((rc) => {
      const z = localRect(rc, 0, rc.d / 2 + 0.25, rc.w / 2, 0.25);
      solid.forEach((s) => {
        if (s !== rc && hitAny(Pg(s), z, 0.01)) {
          add(s.id, 'In the recliner’s footrest space', 'trade');
          add(rc.id, `The ${lbl(s)} is in the way when it reclines`, 'trade');
          issue([s.id, rc.id], `${The(s)} is in the way when the ${lbl(rc)} reclines`);
        }
      });
      const b = localRect(rc, 0, -rc.d / 2 - 0.05, rc.w / 2 - 0.05, 0.05);
      if (!fpInside(r, b)) {
        add(rc.id, 'Too close to the wall to recline. Leave at least 10 cm behind it', 'trade');
        issue([rc.id], `${The(rc)} is too close to the wall to recline`);
      }
    });
  r.items
    .filter((i) => i.type === 'sectional')
    .forEach((rc) => {
      const zones = sectReclineZones(rc);
      if (!zones.length) return;
      const box = (z) => localRect(rc, z.x, z.z, z.w / 2, z.d / 2),
        feet = zones.map((z) => box(z.foot));
      solid.forEach((s) => {
        if (s !== rc && feet.some((z) => hitAny(Pg(s), z, 0.01))) {
          const text = 'Is in the way when the sofa reclines';
          add(s.id, text, 'trade');
          add(rc.id, text, 'trade');
          issue([s.id, rc.id], `${The(s)} is in the way when the sofa reclines`);
        }
      });
      const backs = zones.filter((z) => z.back.w > 0 && z.back.d > 0).map((z) => box(z.back)),
        blocked = solid
          .concat(wl.filter((s) => !['door', 'window', 'opening'].includes(s.type)))
          .filter(
            (s) =>
              s !== rc &&
              (isWall(s) ? parts(s) : Pg(s)).some(
                (q) => q.y1 >= 0.6 && q.y0 < (rc.elev || 0) + rc.h && backs.some((b) => rectHit(q, b, 0.005)),
              ),
          );
      if (
        backs.some(
          (b) =>
            !fpInside(r, { ...b, x0: b.x0 + 0.001, x1: b.x1 - 0.001, z0: b.z0 + 0.001, z1: b.z1 - 0.001 }),
        ) ||
        blocked.length
      ) {
        const text = `Needs about ${fmt(sectRecline(rc).gap)} behind it to recline`;
        add(rc.id, text, 'trade');
        issue(
          [rc.id, ...blocked.map((s) => s.id)],
          `${The(rc)} needs about ${fmt(sectRecline(rc).gap)} behind it to recline`,
        );
      }
    });
  return { warnings, levels, problems };
}

export function measureGaps(r, it) {
  const dims = [],
    c = CATALOG_SPECS[it.type];
  if (isWall(it)) {
    const ws = wallsOf(r),
      w = wallByKey(r, it.side) || nearestWall(r, it.x, it.z).w,
      n = ws.length,
      t = along(w, it.x, it.z),
      half = it.w / 2,
      y = it.type === 'door' ? 0.03 : (it.elev || 0) + 0.02,
      at = (k) => [
        w.a[0] + w.ux * k + w.nx * 0.03,
        y,
        w.a[1] + w.uz * k + w.nz * 0.03,
      ];
     ([
      [0, t - half, ws[(w.i - 1 + n) % n]],
      [t + half, w.len, ws[(w.i + 1) % n]],
    ]).forEach(([a, b, nb]) => {
      if (b - a < 0.01) return;
      dims.push({ a: at(a), b: at(b), gap: b - a, to: 'corner', wall: nb.name });
    });
    if (!c.noElev) dims.push({ gap: it.elev || 0, to: 'floor', textOnly: true });
    if (it.type === 'tv') dims.push({ gap: (it.elev || 0) + it.h / 2, to: 'centre', textOnly: true });
  } else {
    const gapParts = (o) =>
        o.type === 'sectional' && o.style === 'angled' ? parts(o) : [fp(o)],
      ps = gapParts(it),
      obs =
        it.type === 'rug'
          ? []
          : r.items
              .filter((o) => !o.opaque && o.id !== it.id && !isWall(o) && o.type !== 'rug' && !isPerson(o))
              .flatMap((o) => gapParts(o).map((f) => ({ o, f }))),
      y = 0.03;
     ([
      ['x', -1],
      ['x', 1],
      ['z', -1],
      ['z', 1],
    ]).forEach(([ax, sg]) => {
      const lo = ax + '0',
        hi = ax + '1',
        oax = ax === 'x' ? 'z' : 'x',
        olo = oax + '0',
        ohi = oax + '1';
      const choices = ps
        .map((q) => {
          const f = q,
            edge = sg < 0 ? f[lo] : f[hi];
          let to = 'wall',
            mid = (f[olo] + f[ohi]) / 2,
            ray = rayToWalls(
              r,
              ax === 'x' ? edge : mid,
              ax === 'x' ? mid : edge,
              ax === 'x' ? sg : 0,
              ax === 'x' ? 0 : sg,
            ),
            end = edge + sg * (isFinite(ray) ? ray : 0);
          obs.forEach(({ o, f: g }) => {
            if (!(g[olo] < f[ohi] - 0.001 && g[ohi] > f[olo] + 0.001)) return;
            const near = sg < 0 ? g[hi] : g[lo];
            if (sg < 0 ? near <= edge + 0.001 && near > end : near >= edge - 0.001 && near < end) {
              end = near;
              to = itemLabel(o);
              mid = (Math.max(f[olo], g[olo]) + Math.min(f[ohi], g[ohi])) / 2;
            }
          });
          return { edge, end, to, mid, gap: Math.abs(edge - end) };
        })
        .sort((a, b) => a.gap - b.gap);
      const { edge, end, to, mid, gap } = choices[0],
        dir = ax === 'x' ? (sg < 0 ? 'left' : 'right') : sg < 0 ? 'back' : 'front';
      if (gap < 0.01) {
        dims.push({ gap: 0, to, dir, textOnly: true });
        return;
      }
      dims.push({
        a: ax === 'x' ? [end, y, mid] : [mid, y, end],
        b: ax === 'x' ? [edge, y, mid] : [mid, y, edge],
        gap,
        to,
        dir,
      });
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
  const lv = levels,
    out = [];
  (warnings[it.id] || []).forEach((m) => out.push({ lv: lv[it.id + '|' + m] || 'no', text: m }));
  if (!isWall(it)) {
    if (it.h > r.h - 0.02)
      out.push({ lv: 'no', text: `Taller than the ceiling: ${fmt(it.h)} under a ${fmt(r.h)} ceiling` });
    if (it.type !== 'rug')
      dims
        .filter((d) => d.dir && d.gap > 0.15 && d.gap < 0.9)
        .forEach((d) =>
          out.push({
            lv: 'trade',
            text: `Leaves ${fmt(d.gap)} to the ${d.to === 'wall' ? 'wall' : d.to.charAt(0).toLowerCase() + d.to.slice(1)} (${d.dir}); about 90 cm is comfortable to walk past`,
          }),
        );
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
    first = (lv) => {
      const o = a.out.find((x) => x.lv === lv);
      return o ? o.text.charAt(0).toLowerCase() + o.text.slice(1) : '';
    };
  if (a.v === 'fits') return `Moved the ${lbl(it)}${t} to a spot where it fits`;
  if (a.v === 'trade')
    return `Moved the ${lbl(it)}${t} to the clearest spot. It fits, with a trade-off: ${first('trade')}`;
  const why = first('no'),
    verb = /^(overlaps|blocks|sits|covers|presses|stops)\b/.test(why);
  return `No spot in this room is clear for a ${fmt(it.w)} × ${fmt(it.d)} ${lbl(it)}, either way round. This is the closest${why ? (verb ? `, and it still ${why}` : `, and it’s still a problem: ${why}`) : ''}. Move or remove what’s in the way, or try a smaller size.`;
}

function keepClear(r) {
  return r.items
    .filter(
      (o) =>
        o.type === 'opening' ||
        (o.type === 'door' && (o.style === 'sliding' || o.style === 'bifold' || o.swing !== 'out')),
    )
    .map((o) => {
      const reach = o.type === 'opening' ? 0.6 : o.style === 'sliding' ? 0.3 : doorReach(o);
      return localRect(o, 0, reach / 2, o.w / 2, reach / 2);
    });
}

export function findFloorSpot(r, it) {
  if (groupLocked(r, it) || groupMembers(r, it).length > 1) return { tight: 2, turned: false };
  const W = r.w / 2,
    L = r.l / 2,
    others = r.items
      .filter(
        (o) => !o.opaque && o !== it && !isWall(o) && o.type !== 'rug' && (isPerson(it) || !isPerson(o)),
      )
      .flatMap(parts),
    zones = keepClear(r),
    boxes = others.concat(zones);
  const overlap = (a, b) =>
      Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
      Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)),
    grow = (q, g) => ({
      x0: q.x0 - g,
      x1: q.x1 + g,
      z0: q.z0 - g,
      z1: q.z1 + g,
    });

  const roomy = others.map((q) => grow(q, 0.6)).concat(zones);
   let best = null;

  const rot0 = it.rot,
    rots = Math.abs(it.w - it.d) < 0.02 ? [rot0] : [rot0, (rot0 + 90) % 360];
  for (const rot of rots) {
    it.rot = rot;
    const turned = rot !== rot0;
    for (let z = -L + 0.1; z <= L - 0.1; z += 0.1)
      for (let x = -W + 0.1; x <= W - 0.1; x += 0.1) {
        it.x = x;
        it.z = z;
        clampToRoom(r, it);
        const ps = it.type === 'sectional' && it.style === 'angled' ? parts(it) : [fp(it)];
        if (!ps.every((f) => fpInside(r, f))) continue;
        const o = ps.reduce((n, f) => n + boxes.reduce((n, q) => n + overlap(q, f), 0), 0),
          tight = o > 1e-4 ? 2 : ps.some((f) => roomy.some((q) => overlap(q, f) > 1e-4)) ? 1 : 0,
          d = Math.hypot(it.x, it.z);
        if (
          !best ||
          tight < best.tight ||
          (tight === best.tight && !turned && best.turned) ||
          (tight === best.tight &&
            turned === best.turned &&
            (o < best.o - 1e-4 || (Math.abs(o - best.o) <= 1e-4 && d < best.d)))
        )
          best = { x: it.x, z: it.z, rot, d, o, tight, turned };
      }
  }
  it.rot = best ? best.rot : rot0;
  if (best) {
    it.x = best.x;
    it.z = best.z;
  }
  return { tight: best ? best.tight : 2, turned: !!(best && best.turned) };
}

export function findWallSpot(r, it) {
  if (groupLocked(r, it)) return;
  const others = r.items.filter((o) => !o.opaque && o !== it && isWall(o)).map((o) => ({ o, f: fp(o) })),
    ws = wallsOf(r);
  for (const w of [ws[0], ...ws.slice(1).sort((a, b) => b.len - a.len)]) {
    const lim = w.len / 2 - it.w / 2 - 0.1;
    if (lim < 0) continue;
     let best = null;
    scan: for (let t = 0; t <= lim; t += 0.05)
      for (const sg of t ? [-1, 1] : [1]) {
        const k = w.len / 2 + sg * t;
        it.x = w.a[0] + w.ux * k + w.nx * 0.01;
        it.z = w.a[1] + w.uz * k + w.nz * 0.01;
        clampToRoom(r, it);
        const f = fp(it);
        if (
          it.side !== w.key ||
          others.some(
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
    n = (v, name, d) => {
      if (v == null || v === '') return d;
      const x = Number(v);
      if (!isFinite(x) || x < 0)
        throw new Error(`${where}: shape “${name}” must be a number of centimetres.`);
      return x / 100;
    };
  if (k === 'cut') return { kind: 'cut', corner, size: n(sh.size, 'size', 80) };
  if (k === 'l')
    return {
      kind: 'l',
      corner,
      w: n(sh.notchWidth, 'notchWidth', undefined),
      d: n(sh.notchDepth, 'notchDepth', undefined),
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
      Object.assign({}, c, { id: c.id || uid(), h: c.h || 2.6, wall: isHex(c.wall) ? c.wall : '#efede7' }),
    );
    r.items = (Array.isArray(c.items) ? c.items : []).map(
       (i) => {
        if (!i || !isKnownType(i.type)) {
          skipped++;
          return { opaque: true, raw: i === undefined ? null : i };
        }
        return Object.assign({ id: uid(), rot: 0, elev: 0 }, i);
      },
    );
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
  (Array.isArray(c.items) ? c.items : []).forEach(
     (o, ii) => {
      const cat = o && isKnownType(o.type) && CATALOG_SPECS[o.type];
      if (!cat) {
        skipped++;
        r.items.push(
           { opaque: true, raw: o === undefined ? null : o },
        );
        return;
      }
      const iw = `${where}, item ${ii + 1} (${o.type})`,
        n2 = (v, name, def) => {
          if (v == null || v === '') return def;
          const n = Number(v);
          if (!isFinite(n)) throw new Error(`${iw}: “${name}” must be a number.`);
          return n;
        };
      const extra =
        o.type === 'tv'
          ? { size: Math.max(20, n2(o.size, 'size', 55)), mount: o.mount === 'wall' ? 'wall' : 'stand' }
          : null;
      const it = makeItem(o.type, 0, 0, 0, extra, uid);
      if (o.type === 'sectional') {
        it.style = o.style === 'corner' || o.style === 'angled' ? o.style : 'chaise';
        it.chaise = o.chaise === 'right' ? 'right' : 'left';
        if (o.mainDepth != null) it.md = n2(o.mainDepth, 'mainDepth') / 100;
        if (o.chaiseWidth != null) it.cw = n2(o.chaiseWidth, 'chaiseWidth') / 100;
        if (['ends', 'left', 'right'].includes(o.recline)) it.recline = o.recline;
        if (o.reclineDepth != null) it.reclineDepth = reclineLength(o.reclineDepth, 64, 30, 100) / 100;
        if (o.wallGap != null) it.wallGap = reclineLength(o.wallGap, 10, 0, 80) / 100;
      }
      if ((o.type === 'window' || o.type === 'door') && (o.curtain === 'open' || o.curtain === 'closed')) {
        it.curtain = o.curtain;
        it.curtainColor = isHex(o.curtainColor) ? o.curtainColor : '#55585b';
      }
      if (o.type === 'door' && ['bifold', 'sliding', 'double'].includes(o.style)) it.style = o.style;
      if (o.type === 'door' && ['panel', 'full'].includes(o.glass)) it.glass = o.glass;
      if (o.type === 'xmastree') Object.assign(it, treeConfig(o));
      if (o.locked === true) it.locked = true;
      if (
        !isWall(it) &&
        typeof o.group === 'string' &&
        o.group.trim() &&
        o.group.length <= 80 &&
        ![...o.group].some((ch) => ch.codePointAt(0) <= 31)
      )
        it.group = o.group.trim();
      if (o.type === 'door') {
        if ((!it.style || it.style === 'double') && o.swing === 'out') it.swing = 'out';
        if (!it.style && o.hinge === 'right') it.hinge = 'right';
      }
      if (cat.person) {
        it.pose = POSES.some(([k]) => k === o.pose) ? o.pose : 'stand';
        if (isHex(o.skin)) it.skin = o.skin;
        if (o.walkDistance != null) it.walk = clamp(n2(o.walkDistance, 'walkDistance') / 100, 0.3, 12);
      }
      if ((o.type === 'bed1' || o.type === 'bed2') && bedSpec(o.bedSize)) it.bedSize = o.bedSize;
      if (o.type === 'rug' && o.roomSizeBorder != null)
        it.roomRug = clamp(n2(o.roomSizeBorder, 'roomSizeBorder') / 100, 0, 1);
      if (o.width != null) it.w = Math.max(0.02, n2(o.width, 'width') / 100);
      if (o.depth != null) it.d = Math.max(0.005, n2(o.depth, 'depth') / 100);
      if (o.height != null) it.h = Math.max(0.005, n2(o.height, 'height') / 100);
      if (!cat.noElev && o.elevation != null) it.elev = Math.max(0, n2(o.elevation, 'elevation') / 100);
      if (cat.person) {
        it.h = clamp(it.h, 0.5, 2.4);
        Object.assign(it, personSize(it.h));
        it.elev = 0;
      }
      if (!cat.fixedColor && isHex(o.color)) it.color = o.color;
      if (typeof o.name === 'string' && o.name.trim()) it.name = o.name.trim().slice(0, 60);
      const ln = cleanLink(o.link);
      if (ln) it.link = ln;
      if (typeof o.shop === 'string' && o.shop) it.shop = o.shop.slice(0, 40);
      const wk = shapeKind(r) === 'rect' ? WALL_KEY[o.wall] : null,
        wn =
          shapeKind(r) !== 'rect' && Number.isInteger(Number(o.wall)) ? wallsOf(r)[Number(o.wall) - 1] : null;
      if (isWall(it) && wn) {
        const t = n2(o.along, 'along', wn.len * 50) / 100;
        it.side = wn.key;
        it.x = wn.a[0] + wn.ux * t;
        it.z = wn.a[1] + wn.uz * t;
      } else if (isWall(it) && wk) {
        it.side = wk;
        if (wk === 'n' || wk === 's') {
          it.x = n2(o.x, 'x', W * 50) / 100 - W / 2;
          it.z = wk === 'n' ? -L / 2 : L / 2;
        } else {
          it.z = n2(o.y, 'y', L * 50) / 100 - L / 2;
          it.x = wk === 'w' ? -W / 2 : W / 2;
        }
      } else {
        it.x = n2(o.x, 'x', W * 50) / 100 - W / 2;
        it.z = n2(o.y, 'y', L * 50) / 100 - L / 2;
        it.rot = ((n2(o.rotation, 'rotation', 0) % 360) + 360) % 360;
      }
      const pass = passOf(o, ITEM_FIELDS);
      if (pass) it.pass = pass;
      r.items.push(it);
    },
  );
  const roomPass = passOf(c, ROOM_FIELDS);
  if (roomPass) r.pass = roomPass;
  return { room: r, skipped };
}

export const sideOf = (i, r) => (i.side && wallByKey(r, i.side) ? i.side : nearestWall(r, i.x, i.z).w.key);

export function placementConfig(r, i) {
  const W = r.w,
    L = r.l,
    rect = shapeKind(r) === 'rect',
    o = {};
  if (isWall(i) && rect) {
    const sd = sideOf(i, r);
    o.wall = WALL_NAME[sd];
    if (sd === 'w' || sd === 'e') o.y = cm(i.z + L / 2);
    else o.x = cm(i.x + W / 2);
  } else if (isWall(i)) {
    const w = wallByKey(r, sideOf(i, r));
    o.wall = w.i + 1;
    o.along = cm(along(w, i.x, i.z));
  } else {
    o.x = cm(i.x + W / 2);
    o.y = cm(i.z + L / 2);
    o.rotation = Math.round(i.rot);
  }
  return o;
}

function openForCheck(roomConfig, itemIndex, roomIndex) {
  const list = roomConfig && Array.isArray(roomConfig.items) ? roomConfig.items : null;
  if (!list || !Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= list.length)
    throw new RangeError('There is no piece at that position in the room.');
  const o = list[itemIndex];
  if (!o || !isKnownType(o.type))
    throw new TypeError('That piece isn’t a type the planner knows, so it can’t be checked.');
  if (CATALOG_SPECS[o.type].person)
    throw new TypeError('People are there for scale and are never checked as products.');
  const r = settleRoom(parseRoomConfig(JSON.parse(JSON.stringify(roomConfig)), roomIndex).room);

  return { r, it: r.items[itemIndex] };
}

function resultFor(r, it, index, unit) {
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
}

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
