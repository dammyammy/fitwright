import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromFit, toFit, fitTypeOf, FIT_TO_DEC } from '../public/planner/bridge.js';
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
  dec.items.push({ id: 'extra', type: 'xmastree', x: 0, z: 0, rot: 0, w: 1, d: 1, h: 2 });
  const back = toFit(dec);
  assert.deepEqual(back.items.map(i => i.type), ['sofa']);
});

test('a planner chair reports as dining_chair unless tagged, and bed2 splits by width', () => {
  assert.equal(fitTypeOf({ type: 'chair' }), 'dining_chair');
  assert.equal(fitTypeOf({ type: 'bed2', w: 1.9 }), 'bed_king');
  assert.equal(fitTypeOf({ type: 'bed2', w: 1.5 }), 'bed_double');
  assert.equal(fitTypeOf({ type: 'bed1' }), 'crib');
});

test('every fit catalogue type maps to a planner catalogue type', () => {
  for (const type of Object.keys(CATALOGUE)) assert.ok(FIT_TO_DEC[type], type);
});
