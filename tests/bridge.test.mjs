import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromFit, fromFitPreserving, toFit, fitTypeOf, FIT_TO_DEC } from '../public/planner/bridge.js';
import { defaultRoom, normalizeRoom, CATALOGUE } from '../geometry.js';

// A room large enough that no piece is clamped by settleRoom, so positions survive the round trip.
const room = () => ({ ...defaultRoom(), width: 1200, depth: 1200 });
const add = (base, type, x, y, extra = {}) => ({ ...base, items: [...base.items, { id: 'i' + base.items.length, type, x, y, rotation: 0, ...extra }] });

test('empty room round trip keeps size and door', () => {
  const fit = normalizeRoom({ ...defaultRoom(), width: 500, depth: 400, door: { wall: 'east', offset: 60, width: 90, swing: 'out', hinge: 'high' } });
  const back = toFit(fromFit(fit));
  assert.equal(back.width, 500);
  assert.equal(back.depth, 400);
  assert.deepEqual(back.door, fit.door);
  assert.equal(back.items.length, 0);
});

test('every catalogue type survives the round trip with its id and type', () => {
  let fit = room();
  for (const type of Object.keys(CATALOGUE)) fit = add(fit, type, 100, 100, { w: CATALOGUE[type].w, d: CATALOGUE[type].d, h: CATALOGUE[type].h, ...(type === 'tv' ? { screen_inches: 65 } : {}) });
  const back = toFit(fromFit(normalizeRoom(fit)));
  for (const it of fit.items) {
    const got = back.items.find(x => x.id === it.id);
    assert.ok(got, `missing ${it.type}`);
    assert.equal(got.type, it.type);
  }
  assert.equal(back.items.length, fit.items.length);
});

test('door on every wall survives the round trip', () => {
  for (const wall of ['north', 'south', 'west', 'east']) {
    for (const hinge of ['low', 'high']) {
      const fit = normalizeRoom({ ...defaultRoom(), door: { wall, offset: 50, width: 80, swing: 'in', hinge } });
      assert.deepEqual(toFit(fromFit(fit)).door, fit.door, `${wall}/${hinge}`);
    }
  }
});

test('a sofa in the middle of a large room keeps its position in cm', () => {
  const fit = normalizeRoom(add(room(), 'sofa', 500, 600, { w: 200, d: 90, h: 85 }));
  const back = toFit(fromFit(fit));
  assert.equal(back.items[0].x, 500);
  assert.equal(back.items[0].y, 600);
});

test('planner-only items do not leak into Fitwright output', () => {
  const fit = normalizeRoom(add(room(), 'sofa', 500, 600, { w: 200, d: 90, h: 85 }));
  const dec = fromFit(fit);
  dec.items.push({ id: 'extra', type: 'table', opaque: true, x: 0, z: 0, rot: 0, w: 1, d: 1, h: 0.75, color: '#888888' });
  const back = toFit(dec);
  assert.deepEqual(back.items.map(i => i.type), ['sofa']);
});

test('extra doors and finishes survive the round trip', () => {
  const fit = normalizeRoom({ ...defaultRoom(), width: 600, depth: 500, wall: '#bcc5aa', lower: '#3f4c66', split: 110, trim: '#2b2b2c', decor: 'board-batten', rail: 95, crown: true, floor: 'walnut', floorPattern: 'herringbone',
    paints: { west: { wall: '#c99c84', lower: null } },
    items: [
      { id: 'd1', type: 'door', wall: 'north', x: 150, y: 0, w: 90, h: 205, style: 'double', glass: 'full', swing: 'out', hinge: 'high' },
      { id: 'd2', type: 'door', wall: 'east', x: 600, y: 250, w: 85, h: 205, style: 'sliding' },
    ] });
  const dec = fromFit(fit);
  assert.equal(dec.wall, '#bcc5aa');
  assert.equal(dec.lower, '#3f4c66');
  assert.equal(dec.split, 1.1);
  assert.equal(dec.trim, '#2b2b2c');
  assert.equal(dec.decor, 'board-batten');
  assert.equal(dec.rail, 0.95);
  assert.equal(dec.crown, true);
  assert.equal(dec.floor, 'walnut');
  assert.equal(dec.floorPattern, 'herringbone');
  assert.deepEqual(dec.paints, { w: { wall: '#c99c84', lower: null } });
  // The main door plus the two extra door items.
  assert.equal(dec.items.filter(i => i.type === 'door').length, 3);
  const back = toFit(dec);
  assert.equal(back.wall, '#bcc5aa');
  assert.equal(back.lower, '#3f4c66');
  assert.equal(back.trim, '#2b2b2c');
  assert.equal(back.decor, 'board-batten');
  assert.equal(back.crown, true);
  assert.equal(back.floor, 'walnut');
  assert.equal(back.floorPattern, 'herringbone');
  assert.deepEqual(back.paints, fit.paints);
  const d1 = back.items.find(i => i.id === 'd1');
  assert.equal(d1.wall, 'north');
  assert.equal(d1.style, 'double');
  assert.equal(d1.glass, 'full');
  assert.equal(d1.swing, 'out');
  assert.equal(d1.hinge, 'high');
  const d2 = back.items.find(i => i.id === 'd2');
  assert.equal(d2.wall, 'east');
  assert.equal(d2.style, 'sliding');
  assert.deepEqual(back.door, fit.door);
});

test('a planner chair reports as dining_chair unless tagged, and beds split by width', () => {
  assert.equal(fitTypeOf({ type: 'chair' }), 'dining_chair');
  assert.equal(fitTypeOf({ type: 'bed2', w: 1.9 }), 'bed_king');
  assert.equal(fitTypeOf({ type: 'bed2', w: 1.5 }), 'bed_double');
  assert.equal(fitTypeOf({ type: 'bed1', w: 1.0 }), 'single_bed');
  assert.equal(fitTypeOf({ type: 'bed1', w: 1.3 }), 'crib');
});

test('every fit catalogue type maps to a planner catalogue type', () => {
  for (const type of Object.keys(CATALOGUE)) assert.ok(FIT_TO_DEC[type], type);
});

test('wall pieces keep their wall, position and height through the round trip', () => {
  for (const wall of ['north', 'south', 'west', 'east']) {
    const fit = normalizeRoom(add(room(), 'wall_art', wall === 'north' || wall === 'south' ? 400 : 0, wall === 'west' || wall === 'east' ? 300 : 0, { wall, w: 80, d: 4, h: 60, elev: 150 }));
    const dec = fromFit(fit);
    const art = dec.items.find(i => i.type === 'art');
    assert.ok(art, `art on ${wall}`);
    assert.equal(art.side, { north: 'n', south: 's', west: 'w', east: 'e' }[wall]);
    const back = toFit(dec).items.find(i => i.id === fit.items[0].id);
    assert.equal(back.wall, wall);
    assert.equal(back.elev, 150);
    if (wall === 'north' || wall === 'south') assert.equal(back.x, 400);
    else assert.equal(back.y, 300);
  }
});

test('shapes convert between centimetres and the planner format', () => {
  const cut = normalizeRoom({ ...defaultRoom(), width: 400, depth: 400, shape: { kind: 'cut', corner: 'bl', size: 90 } });
  const decCut = fromFit(cut);
  assert.deepEqual(decCut.shape, { kind: 'cut', corner: 'bl', size: 0.9 });
  assert.deepEqual(toFit(decCut).shape, { kind: 'cut', corner: 'bl', size: 90 });
  const l = normalizeRoom({ ...defaultRoom(), width: 400, depth: 400, shape: { kind: 'l', corner: 'fr', notchWidth: 150, notchDepth: 200 } });
  const decL = fromFit(l);
  assert.deepEqual(decL.shape, { kind: 'l', corner: 'fr', w: 1.5, d: 2 });
  assert.deepEqual(toFit(decL).shape, { kind: 'l', corner: 'fr', notchWidth: 150, notchDepth: 200 });
  const round = normalizeRoom({ ...defaultRoom(), width: 400, depth: 400, shape: { kind: 'round' } });
  assert.deepEqual(toFit(fromFit(round)).shape, { kind: 'round' });
  assert.equal(toFit(fromFit(defaultRoom())).shape, null);
});

test('locked and group survive the round trip', () => {
  const fit = normalizeRoom(add(room(), 'sofa', 500, 600, { w: 200, d: 90, h: 85, locked: true, group: 'living' }));
  const dec = fromFit(fit);
  assert.equal(dec.items[0].locked, true);
  assert.equal(dec.items[0].group, 'living');
  const back = toFit(dec).items[0];
  assert.equal(back.locked, true);
  assert.equal(back.group, 'living');
});

test('fromFitPreserving takes finishes from the fit room and keeps planner-only pieces across an AI edit', () => {
  const fit = normalizeRoom(add(room(), 'sofa', 500, 600, { w: 200, d: 90, h: 85 }));
  const current = fromFit(fit);
  current.paints = { n: { wall: '#aa3322', lower: null } };
  current.floor = 'walnut';
  current.trim = '#111111';
  current.decor = 'plant';
  current.name = 'Studio';
  current.items.push({ id: 'p1', type: 'table', opaque: true, x: 1, z: 1, rot: 0, w: 1, d: 1, h: 0.75, color: '#888888' });
  const nextFit = normalizeRoom({ ...add(fit, 'armchair', 300, 300, { w: 85, d: 85, h: 85 }), wall: '#bcc5aa', floor: 'stained-oak', trim: '#2b2b2c', decor: 'chair-rail', paints: { west: { wall: '#c99c84', lower: null } } });
  const merged = fromFitPreserving(nextFit, current);
  assert.deepEqual(merged.paints, { w: { wall: '#c99c84', lower: null } });
  assert.equal(merged.floor, 'stained-oak');
  assert.equal(merged.trim, '#2b2b2c');
  assert.equal(merged.decor, 'chair-rail');
  assert.equal(merged.name, 'Studio');
  assert.ok(merged.items.some(i => i.id === 'p1' && i.opaque));
  assert.equal(merged.items.filter(i => i.type === 'door').length, 1);
  assert.ok(merged.items.some(i => i.type === 'armchair'));
  assert.ok(merged.items.some(i => i.id === fit.items[0].id && i.type === 'sofa'));
});

test('wall pieces and the door on a shaped planner room map to their compass wall', () => {
  const fit = normalizeRoom({ ...defaultRoom(), width: 500, depth: 400, shape: { kind: 'cut', corner: 'fr', size: 150 }, items: [
    { type: 'wall_art', wall: 'west', x: 100, y: 200 },
    { type: 'window', wall: 'north', x: 200, y: 0 },
  ] });
  const dec = fromFit(fit);
  const back = toFit(dec);
  assert.equal(back.items.find(i => i.type === 'wall_art').wall, 'west');
  assert.equal(back.items.find(i => i.type === 'window').wall, 'north');
  assert.ok(Math.abs(back.items.find(i => i.type === 'wall_art').y - 200) < 1);
  assert.equal(back.door.wall, 'south');
});
