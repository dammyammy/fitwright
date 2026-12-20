// Room finishes and their palettes: paint, floors, patterns, trims, decor, curtains, rug borders.
export const WALL_PAINTS = [
  ['Chalk', '#efede7'],
  ['Mist', '#dfe5e8'],
  ['Linen', '#e7dfd0'],
  ['Fog', '#d3d8dc'],
  ['Sage', '#bcc5aa'],
  ['Dusty blue', '#a6b8c8'],
  ['Blush', '#e3c8bf'],
  ['Clay', '#c99c84'],
  ['Ochre', '#d5ac5f'],
  ['Forest', '#56685a'],
  ['Navy', '#3f4c66'],
  ['Charcoal', '#4b4d50'],
];
export const FINISHES = [
  ['White', '#f0eeea'],
  ['Linen', '#d9cfbf'],
  ['Oak', '#b88a5a'],
  ['Walnut', '#6b4a33'],
  ['Black', '#2b2b2c'],
  ['Grey', '#8d9091'],
  ['Olive', '#7d7f52'],
  ['Rust', '#a5573a'],
  ['Mustard', '#c99a2e'],
  ['Teal', '#2f6b6b'],
  ['Navy', '#34405a'],
  ['Blush', '#d8a9a0'],
];
export const FLOORS = {
  oak: { label: 'Oak', base: '#c49a6c', seam: '#8a6542', style: 'plank', rough: 0.55 },
  'pale-oak': { label: 'Pale oak', base: '#dcc6a3', seam: '#ad9470', style: 'plank', rough: 0.55 },
  'stained-oak': {
    label: 'Stained oak',
    base: '#7d4b2a',
    seam: '#3b2214',
    style: 'plank',
    rows: 16,
    grain: 0.11,
    rough: 0.42,
  },
  'grey-oak': { label: 'Grey oak', base: '#a59c8f', seam: '#6f675c', style: 'plank', rough: 0.55 },
  walnut: { label: 'Walnut', base: '#6e4b33', seam: '#3f2a1c', style: 'plank', rough: 0.5 },
  'stone-tile': { label: 'Stone tile', base: '#d6d3cc', seam: '#aea99f', style: 'tile', rough: 0.45 },
  carpet: { label: 'Carpet', base: '#a7a39a', seam: '#8f8b82', style: 'noise', rough: 0.97 },
  concrete: { label: 'Concrete', base: '#b5b3ae', seam: '#9c9a95', style: 'noise', rough: 0.8 },
};
export const LEGACY_FLOORS = { whiteoak: 'pale-oak', tile: 'stone-tile' };
// How a floor is laid. Wood and tile have patterns (the first is the default); carpet and concrete have none.
export const FLOOR_PATTERNS = {
  plank: [
    ['straight', 'Straight'],
    ['across', 'Across'],
    ['wide', 'Wide planks'],
    ['herringbone', 'Herringbone'],
    ['chevron', 'Chevron'],
  ],
  tile: [
    ['grid', 'Grid'],
    ['offset', 'Offset'],
    ['diagonal', 'Diagonal'],
    ['checker', 'Checkerboard'],
  ],
};
export const floorPatterns = (floor) => FLOOR_PATTERNS[(FLOORS[floor] || FLOORS.oak).style] || [];
export const floorPattern = (floor, p) => {
  const list = floorPatterns(floor);
  return list.some(([k]) => k === p) ? p : (list[0] || [null])[0];
};
// A room-size rug leaves this much floor showing around it, unless it's wall to wall.
export const RUG_BORDERS = [
  [0, 'Wall to wall'],
  [0.3, '30 cm'],
  [0.45, '45 cm'],
  [0.6, '60 cm'],
];
export const CURTAINS = [
  ['Charcoal', '#3f4245'],
  ['Dark grey', '#55585b'],
  ['Stone', '#8f8a82'],
  ['Linen', '#d9d2c4'],
  ['White', '#f1efe9'],
  ['Navy', '#34405a'],
  ['Sage', '#8f9a80'],
];
export const TRIMS = [
  ['White', '#f4f4f1'],
  ['Cream', '#ece4d2'],
  ['Soft grey', '#c9cccd'],
  ['Black', '#2b2b2c'],
];
export const DECORS = [
  ['none', 'Plain'],
  ['chair-rail', 'Chair rail'],
  ['picture-frame', 'Picture frames'],
  ['board-batten', 'Board & batten'],
  ['beadboard', 'Beadboard'],
  ['full-panel', 'Full panelling'],
];
export const DECOR_KEYS = DECORS.map((d) => d[0]);
export const DECOR_ICONS = (() => {
  const box = '<rect x=".6" y=".6" width="40.8" height="25.8" rx="1.5"/><path d="M1 24h40"/>',
    rail = '<path d="M1 13h40" stroke-width="1.6"/>',
    low = (y0, y1) =>
      `<rect x="5" y="${y0}" width="13" height="${y1 - y0}"/><rect x="24" y="${y0}" width="13" height="${y1 - y0}"/>`;
  return {
    none: box,
    'chair-rail': box + rail,
    'picture-frame': box + rail + low(15.5, 21.5),
    'board-batten':
      box + '<path d="M1 9h40" stroke-width="1.6"/><path d="M7 9v15M14 9v15M21 9v15M28 9v15M35 9v15"/>',
    beadboard:
      box +
      rail +
      '<path d="M4 13v11M7 13v11M10 13v11M13 13v11M16 13v11M19 13v11M22 13v11M25 13v11M28 13v11M31 13v11M34 13v11M37 13v11" stroke-width=".7"/>',
    'full-panel': box + rail + low(15.5, 21.5) + low(3.5, 10.5),
  };
})();
