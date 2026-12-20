import { normalizeRoom } from './geometry.js';

const finishes = { height: 240, wall: '#efede7', trim: '#f4f4f1', decor: 'none', rail: 90, crown: false };

const living = {
  ...finishes,
  width: 420,
  depth: 360,
  floor: 'pale-oak',
  floorPattern: 'straight',
  door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
  items: [
    { type: 'rug', x: 210, y: 140, w: 200, d: 140 },
    { type: 'sofa', x: 210, y: 45, rotation: 0 },
    { type: 'coffee', x: 210, y: 150, rotation: 0 },
    { type: 'tv_stand', x: 290, y: 337.5, rotation: 180 },
    { type: 'tv', x: 290, y: 337.5, rotation: 180, screen_inches: 55, mount: 'stand' },
    { type: 'plant', x: 35, y: 40 },
    { type: 'floor_lamp', x: 395, y: 45 },
    { type: 'window', wall: 'north', x: 210, w: 120 },
  ],
};

const bedroom = {
  ...finishes,
  width: 360,
  depth: 340,
  floor: 'carpet',
  floorPattern: 'straight',
  wall: '#e7dfd0',
  door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
  items: [
    { type: 'rug', x: 180, y: 180, w: 200, d: 140 },
    { type: 'bed_double', x: 180, y: 100, rotation: 0, bed_size: 'double' },
    { type: 'nightstand', x: 36.5, y: 20, rotation: 0 },
    { type: 'nightstand', x: 323.5, y: 20, rotation: 0 },
    { type: 'wardrobe', x: 290, y: 310, rotation: 180 },
    { type: 'dresser', x: 25, y: 200, rotation: 90 },
    { type: 'window', wall: 'north', x: 180, w: 120 },
  ],
};

const dining = {
  ...finishes,
  width: 420,
  depth: 380,
  floor: 'oak',
  floorPattern: 'straight',
  door: { wall: 'south', offset: 20, width: 85, swing: 'in', hinge: 'low' },
  items: [
    { type: 'rug', x: 210, y: 160, w: 220, d: 160 },
    { type: 'dining_table', x: 210, y: 160, rotation: 0 },
    { type: 'dining_chair', x: 160, y: 75, rotation: 0 },
    { type: 'dining_chair', x: 260, y: 75, rotation: 0 },
    { type: 'dining_chair', x: 160, y: 245, rotation: 180 },
    { type: 'dining_chair', x: 260, y: 245, rotation: 180 },
    { type: 'dining_chair', x: 80, y: 160, rotation: 90 },
    { type: 'dining_chair', x: 340, y: 160, rotation: 270 },
    { type: 'bookshelf', x: 375, y: 17.5, rotation: 0 },
    { type: 'window', wall: 'north', x: 210, w: 120 },
  ],
};

const office = {
  ...finishes,
  width: 360,
  depth: 320,
  floor: 'walnut',
  floorPattern: 'straight',
  wall: '#dfe5e8',
  door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
  items: [
    { type: 'rug', x: 180, y: 150, w: 180, d: 130 },
    { type: 'desk', x: 180, y: 35, rotation: 0 },
    { type: 'chair', x: 180, y: 112.5, rotation: 180 },
    { type: 'bookshelf', x: 17.5, y: 180, rotation: 90 },
    { type: 'side_table', x: 330, y: 60, rotation: 0 },
    { type: 'plant', x: 330, y: 290 },
    { type: 'window', wall: 'north', x: 180, w: 120 },
  ],
};

const kitchen = {
  ...finishes,
  width: 420,
  depth: 340,
  floor: 'stone-tile',
  floorPattern: 'grid',
  wall: '#e7dfd0',
  door: { wall: 'south', offset: 300, width: 85, swing: 'in', hinge: 'low' },
  items: [
    { type: 'counter', x: 60, y: 30, rotation: 0 },
    { type: 'sink_unit', x: 160, y: 30, rotation: 0 },
    { type: 'cooker', x: 230, y: 30, rotation: 0 },
    { type: 'dishwasher', x: 290, y: 30, rotation: 0 },
    { type: 'counter', x: 350, y: 30, rotation: 0, w: 60 },
    { type: 'wall_cabinet', wall: 'north', x: 160, w: 120 },
    { type: 'fridge', x: 385, y: 170, rotation: 90 },
    { type: 'island', x: 190, y: 180, rotation: 0 },
    { type: 'stool', x: 140, y: 291 },
    { type: 'stool', x: 240, y: 291 },
  ],
};

const empty = {
  ...finishes,
  width: 420,
  depth: 360,
  floor: 'pale-oak',
  floorPattern: 'straight',
  door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
  items: [],
};

export const ROOM_TEMPLATES = [
  { id: 'living', label: 'Living room', blurb: 'Sofa, coffee table, rug and TV on a stand.', room: living },
  { id: 'bedroom', label: 'Bedroom', blurb: 'Double bed, nightstands, wardrobe and dresser.', room: bedroom },
  { id: 'dining', label: 'Dining room', blurb: 'Table for six, bookshelf and a rug.', room: dining },
  { id: 'office', label: 'Home office', blurb: 'Desk, chair, bookshelf and plant.', room: office },
  { id: 'kitchen', label: 'Kitchen', blurb: 'Counter run, island and two stools.', room: kitchen },
  { id: 'empty', label: 'Empty room', blurb: 'Start from a blank 420 × 360 cm room.', room: empty },
];

export const TEMPLATE_IDS = ROOM_TEMPLATES.map((t) => t.id);

export function templateById(id) {
  return ROOM_TEMPLATES.find((t) => t.id === id) || null;
}

export function templateRoom(id, size = {}) {
  const tpl = templateById(id) || templateById('empty');
  const raw = structuredClone(tpl.room);
  if (Number.isFinite(Number(size.width))) raw.width = Number(size.width);
  if (Number.isFinite(Number(size.depth))) raw.depth = Number(size.depth);
  if (Number.isFinite(Number(size.height))) raw.height = Number(size.height);
  return normalizeRoom(raw);
}

export function templatePromptLines() {
  return ROOM_TEMPLATES.map((t) => `- ${t.id}: ${t.label} — ${t.blurb} (${t.room.width} × ${t.room.depth} cm)`);
}
