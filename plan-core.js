// Fitwright's room rules: the shapes of rooms and their walls, where a piece may sit, and whether it fits. The planner
// (index.html) imports this file directly, with no build step, and server code can import the same file, so a fit
// verdict is worked out one way everywhere. Nothing here touches the page, the 3D scene or the network.
//
// Units. Everything below works the way the planner does inside: metres, measured from the middle of the room, with x
// across the room (left to right) and z along it (back to front). A rooms file uses centimetres from the back-left
// corner instead. parseRoomConfig and placementConfig convert between the two, and findSpot takes a room straight from
// a rooms file, so callers outside the planner never need the internal units.
//
// Messages are the planner's own words, in the display units asked for ('cm' or 'in').

/** @typedef {'cm'|'in'} Unit */
/** @typedef {'fits'|'trade'|'no'} Verdict */
/** @typedef {'trade'|'no'} Level */
/** @typedef {{x0:number,x1:number,z0:number,z1:number,y0:number,y1:number}} Box */
/**
 * A piece of furniture, door, window or person, in planner units (metres from the middle of the room).
 * @typedef {{id:string,type:string,x:number,z:number,rot:number,w:number,d:number,h:number,elev?:number,color?:string,
 *   side?:string,name?:string,link?:string,shop?:string,size?:number,mount?:string,chaise?:string,style?:string,md?:number,
 *   glass?:string,lights?:boolean,decor?:string,baubleColors?:string,locked?:boolean,group?:string,cw?:number,swing?:string,hinge?:string,curtain?:string,curtainColor?:string,pose?:string,skin?:string,walk?:number,
 *   bedSize?:string,roomRug?:number|null,opaque?:boolean,raw?:any,pass?:Record<string,any>,[k:string]:any}} Item
 */
/**
 * A room in planner units. shape is {kind:'cut',corner,size}, {kind:'l',corner,w,d} or {kind:'round'}; corner is
 * bl, br, fr or fl. Missing or null means a rectangle.
 * @typedef {{id?:string,name?:string,w:number,l:number,h:number,shape?:{kind:string,corner?:string,size?:number,w?:number,d?:number}|null,
 *   items:Item[],pass?:Record<string,any>,[k:string]:any}} Room
 */
/** @typedef {{i:number,key:string,name?:string,a:number[],b:number[],len:number,ux:number,uz:number,nx:number,nz:number,cx:number,cz:number}} Wall */
/** @typedef {{a?:number[],b?:number[],gap:number,to:string,dir?:string,wall?:string,textOnly?:boolean}} Gap */
/** @typedef {{ids:string[],text:string}} Problem */
/** @typedef {{warnings:Record<string,string[]>,levels:Record<string,Level>,problems:Problem[]}} Checks */
/** @typedef {{v:Verdict,out:{lv:Level,text:string}[]}} Assessment */

export const DEG = Math.PI / 180;
/** @type {(v:number,a:number,b:number)=>number} */
export const clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
/** @type {(v:unknown)=>v is string} */
export const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Metres to centimetres, to a tenth of a millimetre, as the rooms file stores them. @type {(m:number)=>number} */
export const cm = (m) => Math.round(m * 1000) / 10;
/** A product link, kept only if it is a plain http(s) address. @param {unknown} v @returns {string} */
function cleanLink(v) {
  if (typeof v !== 'string' || v.length > 600) return '';
  try {
    const u = new URL(v.trim());
    return /^https?:$/.test(u.protocol) ? u.href : '';
  } catch (e) {
    return '';
  }
}
/** A length in metres as the planner shows it: whole centimetres, or feet and inches. @param {number} m @param {Unit} [unit] */
export function formatLength(m, unit) {
  if (unit === 'in') {
    const t = Math.round(m / 0.0254),
      ft = Math.floor(t / 12),
      i = t % 12;
    return ft ? `${ft}′ ${i}″` : `${i}″`;
  }
  return `${Math.round(m * 100)} cm`;
}

/* ---------- catalogue ----------
   Each type's usual size (metres) and colour, and what kind of thing it is: wall pieces sit on a wall, noElev pieces
   always stand on the floor, flat pieces have no height in the rooms file, fixedColor pieces keep their own colour, and
   people are there for scale, so they're left out of every fit check. The planner adds how each one is drawn. */
/** @typedef {{label:string,group:string,w:number,d:number,h:number,color:string,elev?:number,wall?:boolean,noElev?:boolean,flat?:boolean,fixedColor?:boolean,person?:boolean}} CatalogSpec */
/** @type {Record<string,CatalogSpec>} */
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
  // People, for scale. Width and depth follow the height (see personSize). They walk, sit or stand, and are left out
  // of every fit check, the list of things to fix and Find similar.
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
/** Only the catalogue's own types count: built-in names such as "constructor" or "toString" are not types. */
export const isKnownType = (/** @type {unknown} */ t) =>
  typeof t === 'string' && Object.hasOwn(CATALOG_SPECS, t);
/** @type {(it:Item|null|undefined)=>boolean} */
export const isPerson = (it) => !!(it && isKnownType(it.type) && CATALOG_SPECS[it.type].person);
/** @type {(h:number)=>{w:number,d:number}} */
export const personSize = (h) => ({ w: +(h * 0.27).toFixed(3), d: +(h * 0.16).toFixed(3) });
/** @type {[string,string][]} */
export const POSES = [
  ['stand', 'Standing'],
  ['walk', 'Walking'],
  ['sit', 'Sitting'],
];
// Shared with the 3D builder: stand width, lowest scallop drop and the five bough tiers, as fractions of the tree's size.
// The first boughs clear 35 cm gifts on the usual 7 ft tree; smaller trees have proportionally less space underneath.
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
/** Christmas tree palettes: stable file id, plain label and ornament colours. @type {[string,string,string[]][]} */
export const TREE_PALETTES = [
  ['red-gold', 'Red & gold', ['#b92f32', '#dfb54f']],
  ['silver-blue', 'Silver & blue', ['#c9d4df', '#315fa5']],
  ['gold', 'Gold', ['#dfb54f', '#b88a32']],
  ['multicolour', 'Multicolour', ['#bd3039', '#dfb54f', '#386db0', '#eee5cd']],
  ['white-silver', 'White & silver', ['#f2eee4', '#c9d4df']],
];
/** Only recognised tree options are written; the old undecorated tree stays unchanged. @param {Item} it */
export function treeConfig(it) {
  const o = /** @type {{lights?:boolean,decor?:string,baubleColors?:string}} */ ({});
  if (it.type !== 'xmastree') return o;
  if (it.lights === false) o.lights = false;
  if (it.decor === 'baubles' || it.decor === 'garland') o.decor = it.decor;
  if (it.baubleColors !== 'red-gold' && TREE_PALETTES.some(([k]) => k === it.baubleColors))
    o.baubleColors = it.baubleColors;
  return o;
}
// Standard US mattress sizes in centimetres (width × length). A bed frame is a little bigger: about 8 cm wider and
// 15 cm longer with its headboard, so picking a size sets the frame to that; Width and Depth can then be changed to
// match the actual frame. Twins are single beds; the rest are double beds.
/** @type {[string,string,number,number][]} */
export const BED_SIZES = [
  ['twin', 'Twin', 97, 191],
  ['twinxl', 'Twin XL', 97, 203],
  ['full', 'Full', 137, 191],
  ['queen', 'Queen', 152, 203],
  ['king', 'King', 193, 203],
  ['calking', 'California King', 183, 213],
];
/** @param {string|undefined} k */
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
/** @type {(it:Item)=>boolean} */
export const isBed = (it) => it.type === 'bed1' || it.type === 'bed2';
// 16:9 panel: width = 0.8716 × diagonal, height = 0.4903 × diagonal, plus a thin bezel; a stand adds 7 cm
/** @param {number} size @param {string} mount */
export function tvSpec(size, mount) {
  const s = size * 0.0254,
    w = +(s * 0.8716 + 0.012).toFixed(3),
    sh = +(s * 0.4903 + 0.015).toFixed(3);
  return mount === 'wall'
    ? { w, h: sh, d: 0.07 }
    : { w, h: +(sh + 0.07).toFixed(3), d: size >= 75 ? 0.35 : 0.25 };
}
/** @type {(h:number)=>number} */
export const wallTvElev = (h) => Math.max(0.3, Math.round((1.07 - h / 2) * 100) / 100);
/** @type {(it:Item)=>boolean} */
export const isWall = (it) => !!CATALOG_SPECS[it.type].wall || (it.type === 'tv' && it.mount === 'wall');
/** A piece's name as a heading ("3-seat sofa", "Queen bed", or the name someone typed). @type {(it:Item)=>string} */
export const itemLabel = (it) =>
  it.name
    ? it.name
    : it.type === 'rug' && it.roomRug != null
      ? it.roomRug === 0
        ? 'Wall-to-wall rug'
        : 'Room-size rug'
      : isBed(it) && bedSpec(it.bedSize)
        ? `${/** @type {any} */ (bedSpec(it.bedSize)).label} bed`
        : it.type === 'tv'
          ? `${it.size || 55}″ TV`
          : it.type === 'door' && it.style === 'bifold'
            ? 'Closet doors'
            : it.type === 'door' && it.style === 'sliding'
              ? 'Sliding door'
              : it.type === 'door' && it.style === 'double'
                ? 'Double doors'
                : CATALOG_SPECS[it.type].label;
// A piece's name inside a sentence ("the sofa"). Names people typed stay exactly as entered: they're usually brand or
// product names. Bed sizes are lowercased whole ("the california king bed").
/** @type {(i:Item)=>string} */
export const sentenceLabel = (i) => {
  if (i.name) return i.name;
  const s = itemLabel(i);
  if (isBed(i) && bedSpec(i.bedSize)) return s.toLowerCase();
  return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
};
// An L-shaped sofa's main part depth, its second part's width, and which side that is on.
/** @type {(it:Item)=>number} */
export const sectMain = (it) => clamp(it.md || Math.min(0.95, it.d - 0.3), 0.5, it.d - 0.2);
/** @type {(it:Item)=>number} */
export const sectChaise = (it) => clamp(it.cw || Math.min(0.95, it.w * 0.42), 0.5, it.w - 0.6);
/** @type {(it:Item)=>number} */
export const sectSide = (it) => (it.chaise === 'right' ? -1 : 1);
// The angled back removes a right triangle with seat-depth legs. A smaller triangle at the inside corner gives the
// wedge a broad diagonal seat front. Short runs cap the cut so the two end seats/arms still have room. No extra field.
/** @param {Item} it */
export function sectAngled(it) {
  const md = sectMain(it),
    cw = sectChaise(it),
    cut = Math.max(0, Math.min(md, cw, it.w - cw - 0.2, it.d - md - 0.2));
  return { cut, front: cut / 2 };
}
/** The true angled outline, in the piece's local frame. @param {Item} it @returns {number[][]} */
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
// Sectional recline lengths are metres inside, centimetres in files. Bad optional values fall back to typical
// wall-hugger measurements; zero wall clearance is valid. Keep tuned lengths even when the reclining seats are off.
/** @param {unknown} v @param {number} def @param {number} lo @param {number} hi */
const reclineLength = (v, def, lo, hi) => {
  const n = typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(n, lo, hi) : def;
};
/** @param {Item} it */
export const sectRecline = (it) => ({
  depth: reclineLength(it.reclineDepth, 0.64, 0.3, 1),
  gap: reclineLength(it.wallGap, 0.1, 0, 0.8),
});
/** @typedef {{x:number,z:number,w:number,d:number}} SeatZone */
// An end seat is up to 60 cm wide, immediately inside its 20 cm outer arm, capped by its straight run. For a
// chaise, the extended end faces forward; corner/angled side seats face into the L. Never put a recliner on the wedge.
// Zones stay in the sofa's local frame, shared by the 3D floor marks and the fit checks.
/** @param {Item} it @returns {{end:string,foot:SeatZone,back:SeatZone}[]} */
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
// Folding closet doors have two or four leaves; a door sweeps the floor as far as its width (or one leaf's).
/** @type {(it:Item)=>number} */
export const bifoldLeaves = (it) => (it.w > 1.1 ? 4 : 2);
/** @type {(it:Item)=>number} */
export const doorReach = (it) =>
  it.style === 'sliding'
    ? 0
    : it.style === 'double'
      ? it.w / 2
      : it.style === 'bifold'
        ? it.w / bifoldLeaves(it)
        : it.w;

/** A new piece of a catalogue type at (x, z), with its usual size. uid makes its id.
 * @param {string} type @param {number} x @param {number} z @param {number} [rot] @param {object|null} [extra] @param {()=>string} [uid] @returns {Item} */
export function makeItem(type, x, z, rot, extra, uid = defaultIds) {
  const c = CATALOG_SPECS[type],
    o = /** @type {Item} */ ({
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
    });
  if (type === 'xmastree') o.lights = true;
  if (type === 'sectional') o.chaise = 'left';
  if (c.person) {
    o.pose = 'stand';
    o.skin = '#d39a72';
  }
  if (type === 'tv') {
    const e = /** @type {any} */ (extra),
      size = (e && e.size) || 55,
      mount = (e && e.mount) || 'stand';
    Object.assign(o, { size, mount }, tvSpec(size, mount));
    if (mount === 'wall') o.elev = wallTvElev(o.h);
  }
  return Object.assign(o, extra || {});
}
/** @param {Room[]} rooms */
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
        /[\u0000-\u001f]/.test(i.group)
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
/** Ids i1, i2, … for pieces read outside the planner, which makes its own random ones. */
export function sequentialIds() {
  let n = 0;
  return () => 'i' + ++n;
}
const defaultIds = sequentialIds();

/* ---------- room shapes and walls ----------
   A room's outline is a list of floor points (x, z) in metres, clockwise as seen from above (back is -z, front is +z),
   centred on the room's width × length box. Rectangles keep their four walls back, right, front and left
   (keys n, e, s, w). Other shapes number their walls from the back-left (keys k0, k1, …): a cut corner, an L-shape,
   or a round or oval room made of straight sections about 90 cm long, so a door or window fits on one section. */
const WALL_NAME = /** @type {Record<string,string>} */ ({ n: 'back', s: 'front', w: 'left', e: 'right' });
export const WALL_KEY = /** @type {Record<string,string>} */ ({
  back: 'n',
  front: 's',
  left: 'w',
  right: 'e',
});
const SHAPES = ['rect', 'cut', 'l', 'round'];
export const CORNERS = /** @type {Record<string,string>} */ ({
  bl: 'back-left',
  br: 'back-right',
  fr: 'front-right',
  fl: 'front-left',
});
const CORNER_KEY = /** @type {Record<string,string>} */ ({
  'back-left': 'bl',
  'back-right': 'br',
  'front-right': 'fr',
  'front-left': 'fl',
});
/** @type {(r:Room)=>string} */
export const shapeKind = (r) => (r.shape && SHAPES.includes(r.shape.kind) ? r.shape.kind : 'rect');
/** @param {Room} r @returns {number[][]} */
export function outline(r) {
  const W = r.w / 2,
    L = r.l / 2,
    s = /** @type {any} */ (r.shape || {}),
    k = shapeKind(r);
  if (k === 'cut') {
    const c = clamp(s.size || 0.8, 0.2, Math.min(r.w, r.l) - 0.4),
      p = /** @type {Record<string,number[][]>} */ ({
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
      });
    return p[s.corner] || p.fr;
  }
  if (k === 'l') {
    const nw = clamp(s.w || r.w / 2, 0.6, r.w - 0.6),
      nd = clamp(s.d || r.l / 2, 0.6, r.l - 0.6),
      p = /** @type {Record<string,number[][]>} */ ({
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
      });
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
/** @type {{r:Room|null,sig:string,walls:Wall[]}} */
let wallCache = { r: null, sig: '', walls: [] };
/** @param {Room} r @returns {Wall[]} */
export function wallsOf(r) {
  const sig = [r.w, r.l, JSON.stringify(r.shape || null)].join('|');
  if (wallCache.r === r && wallCache.sig === sig) return wallCache.walls;
  const p = outline(r),
    k = shapeKind(r),
    RK = ['n', 'e', 's', 'w'],
    COMPASS = ['back', 'back-right', 'right', 'front-right', 'front', 'front-left', 'left', 'back-left'],
    seen = /** @type {Record<string,number>} */ ({});
  const ws = p.map((a, i) => {
    const b = p[(i + 1) % p.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz) || 1e-6,
      ux = dx / len,
      uz = dz / len;
    const w = /** @type {Wall} */ ({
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
    });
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
/** @type {(r:Room,key:string|undefined)=>Wall|undefined} */
export const wallByKey = (r, key) => wallsOf(r).find((w) => w.key === key);
/** How far along wall w the point (x, z) is. @type {(w:Wall,x:number,z:number)=>number} */
export const along = (w, x, z) => (x - w.a[0]) * w.ux + (z - w.a[1]) * w.uz;
/** @param {Room} r @param {number} x @param {number} z @returns {{w:Wall,t:number,d:number}} */
export function nearestWall(r, x, z) {
  let best = /** @type {any} */ (null);
  wallsOf(r).forEach((w) => {
    const t = clamp(along(w, x, z), 0, w.len),
      px = w.a[0] + w.ux * t,
      pz = w.a[1] + w.uz * t,
      d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { w, t, d };
  });
  return best;
}
/** @param {Room} r @param {number} x @param {number} z */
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
/** @type {(r:Room,f:{x0:number,x1:number,z0:number,z1:number})=>boolean} */
const fpInside = (r, f) =>
  [
    [f.x0, f.z0],
    [f.x1, f.z0],
    [f.x1, f.z1],
    [f.x0, f.z1],
  ].every(([x, z]) => insideRoom(r, x, z));
// The biggest rug that fits the room with `border` of floor showing around it. A rectangle gets the whole floor less the
// border. An L-shaped or cut-corner room gets the larger of the two rectangles that avoid the cut-out; a round or oval
// room the largest rectangle inside it. Round rooms are drawn as many-sided shapes, so the result is shrunk from its
// middle if it still pokes past a wall.
/** @param {Room} r @param {number} border */
export function roomRugSpec(r, border) {
  const W = r.w / 2,
    L = r.l / 2,
    s = /** @type {any} */ (r.shape || {}),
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
    fits = /** @param {number} m */ (m) =>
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
// Room-size rugs follow the room when it's resized or reshaped.
/** @param {Room} r */
export function refitRoomRugs(r) {
  r.items.forEach((i) => {
    if (i.type === 'rug' && i.roomRug != null) Object.assign(i, roomRugSpec(r, i.roomRug));
  });
}
// How far from (x,z) to the nearest wall in direction (dx,dz).
/** @param {Room} r @param {number} x @param {number} z @param {number} dx @param {number} dz */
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

/* ---------- item placement ---------- */
/** The floor box a piece covers, turned as it is. @param {Item} it @returns {Box} */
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
// A rectangle given in an item's own frame (x across its width, z towards its front), as world bounds.
/** @param {Item} it @param {number} lx @param {number} lz @param {number} hw @param {number} hd @returns {Box} */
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
// The solid parts an item covers: height-aware stand/core and boughs for a tree, two rectangles for an L; conservative
// stair steps for an angled corner. Only diagonal bands are sliced, in <=4 cm strips. The straight runs stay whole.
/** @param {Item} it @returns {Box[]} */
export function parts(it) {
  if (it.type === 'xmastree') {
    const f = fp(it),
      { stand, scallop, tiers } = TREE_SHAPE,
      hx = (f.x1 - f.x0) / 2,
      hz = (f.z1 - f.z0) / 2;
    const box = /** @param {number} width @param {number} y0 @param {number} y1 */ (width, y0, y1) => ({
      x0: it.x - hx * width,
      x1: it.x + hx * width,
      z0: it.z - hz * width,
      z1: it.z + hz * width,
      y0: f.y0 + it.h * y0,
      y1: f.y0 + it.h * y1,
    });
    // The flat skirt is not an obstacle. Four decreasing boxes cover the five tiers, including their scalloped bottoms;
    // the last box also encloses the top tier and star. Keep fp() whole for walls, walkway gaps and movement bounds.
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
      const at = /** @param {{x:number,z:number,s:number}} e @param {number} z */ (e, z) =>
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
// Keeps a piece in room r: a wall piece snaps flat onto its nearest wall (and below the ceiling); a floor piece keeps
// its middle inside the room's width × length box. Changes the piece.
/** @param {Room} r @param {Item} it */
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
// What the planner does to a room as it opens it: room-size rugs refit, then every piece is kept in the room.
/** @param {Room} r */
export function settleRoom(r) {
  refitRoomRugs(r);
  r.items.forEach((it) => {
    if (!it.opaque) clampToRoom(r, it);
  });
  return r;
}

/* ---------- pieces that move together ---------- */
/** @param {Room} r @param {Item} it @returns {Item[]} */
export function groupMembers(r, it) {
  return !isWall(it) && it.group
    ? r.items.filter((o) => !o.opaque && !isWall(o) && o.group === it.group)
    : [it];
}
/** @param {Room} r @param {Item} it */
export function groupLocked(r, it) {
  return groupMembers(r, it).some((o) => o.locked === true);
}
/** Moves by one shared delta, stopping the whole group at the first room boundary. @param {Room} r @param {Item} it @param {number} dx @param {number} dz */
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
  const fits = /** @param {number} t */ (t) =>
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
/** Turns around the centre of the group's floor bounds; refuses a turn that would split it at a wall. @param {Room} r @param {Item} it @param {number} deg */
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

/* ---------- checks ---------- */
/** @type {(a:Box,b:Box,e?:number)=>boolean} */
export const rectHit = (a, b, e) => {
  e = e || 0.005;
  return a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;
};
// Every problem in room r. Each is recorded on every piece involved (warnings, by piece id, for the inspector), and once
// in problems for the list of things to fix, with the piece to move first. Each message also has a level: 'no' means
// it doesn't fit as placed (it overlaps, blocks a door or opening, or sits outside the walls); 'trade' means it fits with
// a trade-off (covers a window, presses on curtains, and so on). levels is keyed by piece id + '|' + message.
/** @param {Room} r @param {Unit} [unit] @returns {Checks} */
export function checkRoom(r, unit) {
  const warnings = /** @type {Record<string,string[]>} */ ({}),
    problems = /** @type {Problem[]} */ ([]),
    levels = /** @type {Record<string,Level>} */ ({}),
    fmt = /** @param {number} m */ (m) => formatLength(m, unit),
    lbl = sentenceLabel,
    add = /** @param {string} id @param {string} m @param {Level} [lv] */ (id, m, lv) => {
      (warnings[id] = warnings[id] || []).includes(m) || warnings[id].push(m);
      levels[id + '|' + m] = lv || 'no';
    },
    The = /** @param {Item} it */ (it) => 'The ' + lbl(it),
    issue = /** @param {string[]} ids @param {string} text */ (ids, text) => {
      if (!problems.some((q) => q.text === text)) problems.push({ ids, text });
    };
  const solid = r.items.filter((i) => !i.opaque && !isWall(i) && i.type !== 'rug' && !isPerson(i)),
    F = new Map(r.items.filter((i) => !i.opaque).map((i) => [i.id, fp(i)])),
    P = new Map(solid.map((i) => [i.id, parts(i)])),
    hitAny = /** @param {Box[]} ps @param {Box} z @param {number} [e] */ (ps, z, e) =>
      ps.some((q) => rectHit(q, z, e));
  const Fg = /** @param {Item} i */ (i) => /** @type {Box} */ (F.get(i.id)),
    Pg = /** @param {Item} i */ (i) => /** @type {Box[]} */ (P.get(i.id));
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
  const span = /** @param {Box} f */ (f) => Math.max(f.x1 - f.x0, f.z1 - f.z0);
  r.items
    .filter((i) => i.type === 'tv' && i.mount !== 'wall' && (i.elev || 0) > 0.05)
    .forEach((tv) => {
      const sup = solid.find((s) => {
        if (s === tv) return false;
        const ps = s.type === 'sectional' && s.style === 'angled' ? Pg(s) : [Fg(s)];
        return ps.some(
          (f) =>
            Math.abs(f.y1 - /** @type {number} */ (tv.elev)) < 0.03 &&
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
      // A TV on a stand sits on top of it, the same way the fit model exempts that pair.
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
        if (Pg(s).some((q) => rectHit(q, z, 0.01) && q.y1 > /** @type {number} */ (w.elev) + 0.1)) {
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
  // Bigger than the room in either direction: clamping keeps a piece's middle inside, but can't shrink it, so check every
  // room shape, rectangles included, before the outline check for shaped rooms.
  const tooBig = new Set();
  solid.concat(r.items.filter((i) => i.type === 'rug')).forEach((s) => {
    const f = Fg(s),
      ax = f.x1 - f.x0,
      az = f.z1 - f.z0;
    const over = ax > r.w + 0.005 ? ['across', ax, r.w] : az > r.l + 0.005 ? ['along', az, r.l] : null;
    if (!over) return;
    tooBig.add(s.id);
    // When both sizes round to the same figure ("79″ across a room 79″ wide"), say how much too big it is instead.
    const big = fmt(/** @type {number} */ (over[1])),
      rm = fmt(/** @type {number} */ (over[2])),
      diff = /** @type {number} */ (over[1]) - /** @type {number} */ (over[2]),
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
      const box = /** @param {SeatZone} z */ (z) => localRect(rc, z.x, z.z, z.w / 2, z.d / 2),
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

// The space around a piece: for a floor piece, the gap to the nearest wall or piece on each side (left, right, back,
// front, as on the floor plan); for a wall piece, the wall left to each corner, its height off the floor and, for a TV,
// its screen centre. a and b are the ends of the line the planner draws, in metres from the middle of the room.
/** @param {Room} r @param {Item} it @returns {Gap[]} */
export function measureGaps(r, it) {
  const dims = /** @type {Gap[]} */ ([]),
    c = CATALOG_SPECS[it.type],
    f = /** @type {any} */ (fp(it));
  if (isWall(it)) {
    const ws = wallsOf(r),
      w = wallByKey(r, it.side) || nearestWall(r, it.x, it.z).w,
      n = ws.length,
      t = along(w, it.x, it.z),
      half = it.w / 2,
      y = it.type === 'door' ? 0.03 : (it.elev || 0) + 0.02,
      at = /** @param {number} k */ (k) => [
        w.a[0] + w.ux * k + w.nx * 0.03,
        y,
        w.a[1] + w.uz * k + w.nz * 0.03,
      ];
    /** @type {[number,number,Wall][]} */ ([
      [0, t - half, ws[(w.i - 1 + n) % n]],
      [t + half, w.len, ws[(w.i + 1) % n]],
    ]).forEach(([a, b, nb]) => {
      if (b - a < 0.01) return;
      dims.push({ a: at(a), b: at(b), gap: b - a, to: 'corner', wall: nb.name });
    });
    if (!c.noElev) dims.push({ gap: it.elev || 0, to: 'floor', textOnly: true });
    if (it.type === 'tv') dims.push({ gap: (it.elev || 0) + it.h / 2, to: 'centre', textOnly: true });
  } else {
    const gapParts = /** @param {Item} o */ (o) =>
        o.type === 'sectional' && o.style === 'angled' ? parts(o) : [fp(o)],
      ps = gapParts(it),
      obs =
        it.type === 'rug'
          ? []
          : r.items
              .filter((o) => !o.opaque && o.id !== it.id && !isWall(o) && o.type !== 'rug' && !isPerson(o))
              .flatMap((o) => gapParts(o).map((f) => ({ o, f: /** @type {any} */ (f) }))),
      y = 0.03;
    /** @type {[string,number][]} */ ([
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
          const f = /** @type {any} */ (q),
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

/* ---------- "Will it fit?" ----------
   One verdict for a piece, from the same checks as everything else: it doesn't fit if anything is at the 'no' level;
   it fits with trade-offs if anything is a 'trade' (including walkways under 90 cm or a near-ceiling height); otherwise
   it fits. Each reason says what and how much. ctx can pass the room's checks and the piece's gaps when they're already
   worked out (the planner keeps them); anything missing is worked out here. */
/** @param {Room} r @param {Item} it @param {{warnings?:Record<string,string[]>,levels?:Record<string,Level>,dims?:Gap[],unit?:Unit}} [ctx] @returns {Assessment} */
export function assessItem(r, it, ctx = {}) {
  const unit = ctx.unit,
    fmt = /** @param {number} m */ (m) => formatLength(m, unit);
  let { warnings, levels, dims } = ctx;
  if (!warnings || !levels) ({ warnings, levels } = checkRoom(r, unit));
  if (!dims) dims = measureGaps(r, it);
  const lv = /** @type {Record<string,Level>} */ (levels),
    out = /** @type {{lv:Level,text:string}[]} */ ([]);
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
export const VERDICT = /** @type {Record<Verdict,string>} */ ({
  fits: 'Fits',
  trade: 'Fits, with trade-offs',
  no: 'Doesn’t fit here',
});
// What Find a spot where it fits says after moving a piece: where it landed, and, when even the clearest spot still has
// problems, that no spot in the room is clear, with what's in the way.
/** @param {Room} r @param {Item} it @param {boolean} turned @param {Parameters<typeof assessItem>[2]} [ctx] */
export function fitSpotText(r, it, turned, ctx = {}) {
  const a = assessItem(r, it, ctx),
    fmt = /** @param {number} m */ (m) => formatLength(m, ctx.unit),
    lbl = sentenceLabel,
    t = turned ? ', turned 90°,' : '',
    first = /** @param {Level} lv */ (lv) => {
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

/* ---------- finding a spot ---------- */
// Floor to keep clear: in front of each wall opening (60 cm) and where each door swings.
/** @param {Room} r @returns {Box[]} */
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
// A free spot for a piece: the clear floor nearest the middle of the room, so it never lands inside other furniture.
// If the floor is full, it goes where it overlaps least. Moves the piece (and may turn it 90°); returns how clear the
// spot is (0 roomy, 1 clear but tight, 2 overlapping) and whether it was turned.
/** @param {Room} r @param {Item} it @returns {{tight:number,turned:boolean}} */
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
  const overlap = /** @param {Box|{x0:number,x1:number,z0:number,z1:number}} a @param {Box} b */ (a, b) =>
      Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
      Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)),
    grow = /** @param {Box} q @param {number} g */ (q, g) => ({
      x0: q.x0 - g,
      x1: q.x1 + g,
      z0: q.z0 - g,
      z1: q.z1 + g,
    });
  // First choice: clear floor that also leaves 60 cm to walk past the other furniture; then any clear floor; then least overlap.
  const roomy = others.map((q) => grow(q, 0.6)).concat(zones);
  /** @type {any} */ let best = null;
  // Try it as it's turned now, then turned 90°, and keep the current way round unless the turn is strictly better.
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
// A free stretch of wall for a new door, window or wall piece: the clear spot nearest the middle of a wall, trying the
// back wall first, so it never lands on top of another opening. Moves the piece.
/** @param {Room} r @param {Item} it */
export function findWallSpot(r, it) {
  if (groupLocked(r, it)) return;
  const others = r.items.filter((o) => !o.opaque && o !== it && isWall(o)).map((o) => ({ o, f: fp(o) })),
    ws = wallsOf(r);
  for (const w of [ws[0], ...ws.slice(1).sort((a, b) => b.len - a.len)]) {
    const lim = w.len / 2 - it.w / 2 - 0.1;
    if (lim < 0) continue;
    /** @type {any} */ let best = null;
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

/* ---------- the rooms file ----------
   A room in a rooms file is in centimetres, measured from the back-left corner; see the README. */
// A room's shape from the rooms file: {kind:"cut", corner:"front-right", size:80}, {kind:"l", corner, notchWidth,
// notchDepth} or {kind:"round"}, in centimetres. Anything else is a rectangle.
/** @param {any} sh @param {string} where */
export function parseShape(sh, where) {
  if (!sh || typeof sh !== 'object') return null;
  const k = sh.kind,
    corner = CORNER_KEY[sh.corner] || 'fr',
    n = /** @param {any} v @param {string} name @param {number|undefined} d */ (v, name, d) => {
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
// The fields the planner reads from a room and from a piece. Anything else in a rooms file is kept in `pass`, in file
// order, and written back unchanged, so a newer or hand-edited file keeps what this page doesn't understand yet.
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
/** The fields of o that the planner doesn't read, in file order, or undefined when there are none. @param {any} o @param {Set<string>} known @returns {Record<string,any>|undefined} */
export function passOf(o, known) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return undefined;
  const pass = /** @type {Record<string,any>} */ ({});
  for (const k of Object.keys(o)) if (!known.has(k)) pass[k] = o[k];
  return Object.keys(pass).length ? pass : undefined;
}
/**
 * One room from a rooms file (c is the file's rooms[ri]), in planner units. A piece of a type the planner doesn't know
 * stays in items at its place in the file, as {opaque:true,raw}, and is counted in skipped: it is never shown, checked
 * or moved, and its fields are written back as they were. Fields the planner doesn't read are kept in pass on the room
 * and on each piece. Throws an Error whose message can be shown to a person. finish fills in the room's look (paint,
 * floor and so on; the planner passes its own); uid makes the pieces' ids.
 * @param {any} c @param {number} ri @param {{uid?:()=>string,finish?:(r:any)=>any}} [opts] @returns {{room:Room,skipped:number}}
 */
export function parseRoomConfig(c, ri, { uid = sequentialIds(), finish = (r) => r } = {}) {
  let skipped = 0;
  const where = `Room ${ri + 1}${c && c.name ? ` (“${c.name}”)` : ''}`;
  if (!c || typeof c !== 'object') throw new Error(`${where} isn’t a room.`);
  if (c.width == null && isFinite(c.w)) {
    // older copy-as-text format, already in metres
    const r = finish(
      Object.assign({}, c, { id: c.id || uid(), h: c.h || 2.6, wall: isHex(c.wall) ? c.wall : '#efede7' }),
    );
    r.items = (Array.isArray(c.items) ? c.items : []).map(
      /** @param {any} i */ (i) => {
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
  const num = /** @param {any} v @param {string} name @param {number} def */ (v, name, def) => {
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
  /** @type {Room} */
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
        .filter(([k, v]) => k && v && isHex(/** @type {any} */ (v).paint))
        .map(([k, v]) => [
          k,
          {
            wall: /** @type {any} */ (v).paint,
            lower: isHex(/** @type {any} */ (v).lowerPaint) ? /** @type {any} */ (v).lowerPaint : null,
          },
        ]),
    ),
  });
  (Array.isArray(c.items) ? c.items : []).forEach(
    /** @param {any} o @param {number} ii */ (o, ii) => {
      const cat = o && isKnownType(o.type) && CATALOG_SPECS[o.type];
      if (!cat) {
        skipped++;
        r.items.push(
          /** @type {Item} */ (/** @type {unknown} */ ({ opaque: true, raw: o === undefined ? null : o })),
        );
        return;
      }
      const iw = `${where}, item ${ii + 1} (${o.type})`,
        n2 = /** @param {any} v @param {string} name @param {number} [def] */ (v, name, def) => {
          if (v == null || v === '') return /** @type {number} */ (def);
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
        !/[\u0000-\u001f]/.test(o.group)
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
// The wall a wall piece is on: its own, if that wall still exists, or else the nearest.
/** @type {(i:Item,r:Room)=>string} */
export const sideOf = (i, r) => (i.side && wallByKey(r, i.side) ? i.side : nearestWall(r, i.x, i.z).w.key);
/**
 * Where a piece is, as the rooms file writes it (centimetres from the back-left corner): a floor piece's x, y and
 * rotation; a wall piece's wall (back, front, left or right) and x or y in a rectangle, or wall number and along in a
 * shaped room.
 * @param {Room} r @param {Item} i @returns {{wall?:string|number,x?:number,y?:number,along?:number,rotation?:number}}
 */
export function placementConfig(r, i) {
  const W = r.w,
    L = r.l,
    rect = shapeKind(r) === 'rect',
    o = /** @type {any} */ ({});
  if (isWall(i) && rect) {
    const sd = sideOf(i, r);
    o.wall = WALL_NAME[sd];
    if (sd === 'w' || sd === 'e') o.y = cm(i.z + L / 2);
    else o.x = cm(i.x + W / 2);
  } else if (isWall(i)) {
    const w = /** @type {Wall} */ (wallByKey(r, sideOf(i, r)));
    o.wall = w.i + 1;
    o.along = cm(along(w, i.x, i.z));
  } else {
    o.x = cm(i.x + W / 2);
    o.y = cm(i.z + L / 2);
    o.rotation = Math.round(i.rot);
  }
  return o;
}

/* ---------- checks on a room straight from a rooms file ----------
   For code outside the planner (such as a fit_check tool). Takes one room from a rooms file, in centimetres, and the
   zero-based index of a piece in that room's items list, opens the room the way the planner does, and answers with the
   planner's own verdict and words. Nothing passed in is changed. */
/** @typedef {{verdict:Verdict,summary:string,reasons:{level:Level,text:string}[],item:{index:number,type:string,label:string,wall:boolean}}} FitResult */
/** @param {any} roomConfig @param {number} itemIndex @param {number} roomIndex */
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
  // Unknown pieces stay in items at their place in the file, so a file index is also the room's index.
  return { r, it: r.items[itemIndex] };
}
/** @param {Room} r @param {Item} it @param {number} index @param {Unit} unit @returns {FitResult} */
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
/**
 * Find a spot where it fits: where the planner's button would move this piece, as rooms-file placement (centimetres
 * from the back-left corner), whether it was turned 90°, the planner's message, and the verdict there. Only suggests:
 * nothing passed in is changed. The planner offers this for floor pieces only, so a wall piece is refused.
 * @param {any} roomConfig @param {number} itemIndex @param {{unit?:Unit,roomIndex?:number}} [opts]
 * @returns {{placement:ReturnType<typeof placementConfig>,turned:boolean,message:string,fit:FitResult}}
 */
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
