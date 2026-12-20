import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CATALOGUE,
  defaultRoom,
  normalizeRoom,
  normalizeItem,
  roomIssues,
  findSpot,
  footprint,
  tvSize,
  doorCells,
} from '../src/geometry.js';
import { checkRoom } from '../src/plan-core.js';
import { fromFit } from '../public/planner/bridge.js';

const codes = (room) => roomIssues(room).issues.map((i) => i.code);
const add = (room, type, x, y, extra = {}) => {
  const it = normalizeRoom({ ...room, items: [...room.items, { type, x, y, ...extra }] });
  return { room: it, id: it.items.at(-1).id };
};

test('a default empty room has no issues', () => {
  const room = normalizeRoom(defaultRoom());
  assert.deepEqual(codes(room), []);
  assert.equal(room.width, 420);
  assert.equal(room.items.length, 0);
});

test('normalizeRoom clamps room and door, drops unknown items, reissues duplicate ids', () => {
  const room = normalizeRoom({
    width: 50,
    depth: 9999,
    height: 50,
    door: { wall: 'diagonal', offset: -10, width: 500 },
    items: [
      { id: 'a', type: 'sofa', x: 100, y: 100 },
      { id: 'a', type: 'sofa', x: 300, y: 100 },
      { type: 'spaceship', x: 1, y: 1 },
      { type: 'tv', x: 50, y: 50, screen_inches: 999 },
    ],
  });
  assert.equal(room.width, 150);
  assert.equal(room.depth, 1200);
  assert.equal(room.height, 200);
  assert.equal(room.door.wall, 'south');
  assert.equal(room.door.width, 140);
  assert.equal(room.door.offset, 0);
  assert.equal(room.items.length, 3);
  assert.equal(new Set(room.items.map((i) => i.id)).size, 3);
  assert.equal(room.items[2].screen_inches, 100);
  assert.equal(room.items[2].w, tvSize(100).w);
});

test('normalizeItem rejects non-numeric positions and normalizeRoom skips the item', () => {
  assert.throws(
    () => normalizeItem({ type: 'sofa', x: 'left', y: 0 }, { width: 400, depth: 400 }),
    /numbers/,
  );
  assert.equal(normalizeRoom({ items: [{ type: 'sofa', x: 'left', y: 0 }] }).items.length, 0);
});

test('overlap is an error and names both pieces', () => {
  let { room, id: a } = add(defaultRoom(), 'sofa', 200, 100);
  let b;
  ({ room, id: b } = add(room, 'coffee', 200, 100));
  const issues = roomIssues(room).issues.filter((i) => i.code === 'overlap');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].level, 'error');
  assert.deepEqual(issues[0].items.sort(), [a, b].sort());
  assert.match(issues[0].message, /sofa.*coffee/);
});

test('out of room is an error, and rotation swaps the footprint', () => {
  const { room } = add(defaultRoom(300, 300), 'sofa', 280, 100);
  assert.ok(codes(room).includes('out_of_room'));
  const rotated = normalizeRoom({ ...room, items: [{ ...room.items[0], x: 200, y: 100, rotation: 90 }] });
  const fp = footprint(rotated.items[0]);
  assert.equal(fp.x1 - fp.x0, CATALOGUE.sofa.d);
  assert.equal(fp.y1 - fp.y0, CATALOGUE.sofa.w);
  assert.ok(!codes(rotated).includes('out_of_room'));
});

test('door swing sector depends on wall, hinge and swing direction', () => {
  const base = normalizeRoom({
    width: 400,
    depth: 400,
    door: { wall: 'north', offset: 100, width: 90, swing: 'in', hinge: 'low' },
  });
  const cells = doorCells(base);
  assert.ok(cells.length > 50);
  assert.ok(cells.every(([x, y]) => y > 0 && x >= 100 - 1e-9 && x <= 190 + 1e-9));
  assert.equal(doorCells(normalizeRoom({ ...base, door: { ...base.door, swing: 'out' } })), null);
  const high = doorCells(normalizeRoom({ ...base, door: { ...base.door, hinge: 'high' } }));
  assert.ok(high.every(([x]) => x <= 190 + 1e-9 && x >= 100 - 1e-9));

  const west = doorCells(
    normalizeRoom({
      width: 400,
      depth: 400,
      door: { wall: 'west', offset: 50, width: 90, swing: 'in', hinge: 'low' },
    }),
  );
  assert.ok(west.every(([x, y]) => x > 0 && x <= 90 + 1e-9 && y >= 50 - 1e-9 && y <= 140 + 1e-9));
});

test('a piece in the door swing is an error', () => {
  const room = normalizeRoom({
    width: 400,
    depth: 400,
    door: { wall: 'south', offset: 100, width: 90, swing: 'in', hinge: 'low' },
    items: [{ type: 'sofa', x: 145, y: 350 }],
  });
  const issue = roomIssues(room).issues.find((i) => i.code === 'door_swing');
  assert.ok(issue);
  assert.equal(issue.level, 'error');
});

test('a floor lamp beside the sofa is a walkway warning, not a door swing, in both engines', () => {
  const room = normalizeRoom({
    width: 420,
    depth: 360,
    height: 240,
    door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
    items: [
      { id: 'i1', type: 'tv_stand', x: 210, y: 25, rotation: 0 },
      { id: 'i2', type: 'tv', x: 210, y: 25, rotation: 0, screen_inches: 65 },
      { id: 'i3', type: 'sofa', x: 250, y: 315, rotation: 180 },
      { id: 'i4', type: 'coffee', x: 250, y: 210, rotation: 0 },
      { id: 'i5', type: 'rug', x: 210, y: 180, rotation: 0, w: 340, d: 280, room_border: 40 },
      { id: 'i6', type: 'plant', x: 390, y: 30, rotation: 0 },
      { id: 'i7', type: 'floor_lamp', x: 128, y: 292, rotation: 0, w: 35, d: 35, h: 160 },
    ],
  });
  const issues = roomIssues(room).issues;
  assert.deepEqual(
    issues.map((i) => [i.level, i.code, i.items]),
    [['warning', 'walkway', ['i3', 'i7']]],
  );
  const core = checkRoom(fromFit(room), 'cm');
  assert.deepEqual(core.problems, []);
  const blocked = normalizeRoom({
    ...room,
    items: [...room.items, { id: 'st', type: 'side_table', x: 65, y: 330, rotation: 0 }],
  });
  assert.ok(
    roomIssues(blocked).issues.some((i) => i.code === 'door_swing' && i.items.includes('st')),
  );
  assert.ok(
    checkRoom(fromFit(blocked), 'cm').problems.some(
      (p) => p.code === 'door_swing' && p.ids.includes('st'),
    ),
  );
});

test('people never block a door swing', () => {
  const room = normalizeRoom({
    width: 420,
    depth: 360,
    door: { wall: 'south', offset: 40, width: 85, swing: 'in', hinge: 'low' },
    items: [{ id: 'p', type: 'man', x: 60, y: 330, rotation: 0 }],
  });
  assert.deepEqual(
    roomIssues(room).issues.filter((i) => i.code === 'door_swing'),
    [],
  );
});

test('a wreath over a door is allowed on the same wall', () => {
  const room = normalizeRoom({
    ...defaultRoom(400, 300),
    items: [
      { id: 'd', type: 'door', wall: 'north', x: 200, y: 0 },
      { id: 'w', type: 'wreath', wall: 'north', x: 200, y: 0 },
    ],
  });
  assert.deepEqual(
    roomIssues(room).issues.filter((i) => i.code === 'wall_overlap'),
    [],
  );
  assert.deepEqual(
    checkRoom(fromFit(room), 'cm').problems.filter((p) => p.code === 'wall_overlap'),
    [],
  );
});

test('walkway warning for unrelated pieces closer than 45 cm; close pairs have their own minimum', () => {
  let { room } = add(defaultRoom(600, 600), 'sofa', 100, 100);
  ({ room } = add(room, 'dining_table', 100, 230));
  assert.ok(roomIssues(room).issues.some((i) => i.code === 'walkway'));
  let r2 = defaultRoom(600, 600);
  let sofaId;
  ({ room: r2, id: sofaId } = add(r2, 'sofa', 100, 100));
  ({ room: r2 } = add(r2, 'coffee', 100, 205));
  assert.ok(!roomIssues(r2).issues.some((i) => i.code === 'walkway' || i.code === 'too_close'));
  const r3 = normalizeRoom({ ...r2, items: r2.items.map((i, k) => (k === 1 ? { ...i, y: 195 } : i)) });
  assert.ok(roomIssues(r3).issues.some((i) => i.code === 'too_close'));
  assert.ok(sofaId);
});

test('TV must stand on a TV stand; viewing distance uses screen diagonal', () => {
  const tv = tvSize(55);
  const r = normalizeRoom({
    width: 600,
    depth: 600,
    items: [{ type: 'tv', x: 300, y: 10, screen_inches: 55 }],
  });
  assert.ok(codes(r).includes('tv_off_stand'));
  const onStand = normalizeRoom({
    width: 600,
    depth: 600,
    items: [
      { type: 'tv_stand', x: 300, y: 25 },
      { type: 'tv', x: 300, y: 25, screen_inches: 55 },
    ],
  });
  assert.ok(!codes(onStand).includes('tv_off_stand'));
  assert.ok(!codes(onStand).includes('overlap'));
  const far = normalizeRoom({ ...onStand, items: [...onStand.items, { type: 'sofa', x: 300, y: 560 }] });
  assert.ok(roomIssues(far).issues.some((i) => i.code === 'tv_too_far'));
  const close = normalizeRoom({ ...onStand, items: [...onStand.items, { type: 'sofa', x: 300, y: 140 }] });
  assert.ok(roomIssues(close).issues.some((i) => i.code === 'tv_too_close'));
  const good = normalizeRoom({ ...onStand, items: [...onStand.items, { type: 'sofa', x: 300, y: 300 }] });
  assert.ok(!codes(good).some((c) => c.startsWith('tv_too')));
  assert.ok(tv.w > tv.h);
});

test('too tall is a warning', () => {
  const room = normalizeRoom({
    width: 400,
    depth: 400,
    height: 200,
    items: [{ type: 'wardrobe', x: 200, y: 200, h: 210 }],
  });
  assert.ok(roomIssues(room).issues.some((i) => i.code === 'too_tall' && i.level === 'warning'));
});

test('findSpot moves an overlapping piece to the nearest error-free spot', () => {
  let { room, id } = add(defaultRoom(500, 500), 'sofa', 200, 100);
  ({ room, id } = add(room, 'armchair', 210, 110));
  assert.ok(roomIssues(room).errors.some((e) => e.items.includes(id)));
  const spot = findSpot(room, id);
  assert.equal(spot.found, true);
  assert.equal(spot.moved, true);
  const moved = normalizeRoom({
    ...room,
    items: room.items.map((i) => (i.id === id ? { ...i, ...spot.item } : i)),
  });
  const after = roomIssues(moved).errors.filter((e) => e.items.includes(id));
  assert.deepEqual(after, []);
});

test('findSpot reports no spot when the item cannot fit', () => {
  const room = normalizeRoom({ width: 150, depth: 150, items: [{ type: 'sofa', x: 75, y: 75 }] });
  const spot = findSpot(room, room.items[0].id);
  assert.equal(spot.found, false);
  assert.equal(spot.moved, false);
});

test('findSpot keeps a piece that already fits', () => {
  let { room, id } = add(defaultRoom(500, 500), 'sofa', 250, 400);
  const spot = findSpot(room, id);
  assert.equal(spot.found, true);
  assert.equal(spot.moved, false);
  assert.equal(spot.item.x, room.items[0].x);
  assert.equal(spot.item.y, room.items[0].y);
});

test('a person never overlaps or narrows a walkway, but must stand inside the room', () => {
  let { room } = add(defaultRoom(400, 400), 'sofa', 200, 200, { rotation: 0 });
  room = normalizeRoom({
    ...room,
    items: [...room.items, { id: 'p', type: 'man', x: 200, y: 200, rotation: 0 }],
  });
  assert.deepEqual(
    roomIssues(room).issues.filter((i) => i.items.includes('p')),
    [],
  );
  const outside = normalizeRoom({
    ...room,
    items: room.items.map((i) => (i.id === 'p' ? { ...i, x: 5, y: 5 } : i)),
  });
  assert.ok(roomIssues(outside).issues.some((i) => i.code === 'out_of_room' && i.items.includes('p')));
});

test('a wall piece snaps to its wall and rotates to face into the room', () => {
  const room = normalizeRoom({
    ...defaultRoom(400, 300),
    items: [
      { id: 'w', type: 'window', wall: 'east', x: 10, y: 150, rotation: 0 },
      { id: 'a', type: 'wall_art', wall: 'north', x: 200, y: 10, rotation: 90 },
    ],
  });
  const w = room.items.find((i) => i.id === 'w'),
    a = room.items.find((i) => i.id === 'a');
  assert.equal(w.x, 400);
  assert.equal(w.y, 150);
  assert.equal(w.rotation, 270);
  assert.equal(a.y, 0);
  assert.equal(a.rotation, 0);
  const noWall = normalizeRoom({
    ...defaultRoom(400, 300),
    items: [{ id: 'w', type: 'window', x: 100, y: 0 }],
  });
  assert.equal(noWall.items[0].wall, 'north', 'a wall piece without a wall goes on the north wall');
  const badWall = normalizeRoom({
    ...defaultRoom(400, 300),
    items: [{ id: 'w', type: 'window', wall: 'ceiling', x: 100, y: 0 }],
  });
  assert.equal(badWall.items.length, 0, 'an unknown wall drops the item');
});

test('same-wall pieces overlap as an error, except a window sharing a door', () => {
  const room = normalizeRoom({
    ...defaultRoom(400, 300),
    items: [
      { id: 'a', type: 'wall_art', wall: 'north', x: 200, y: 0 },
      { id: 'b', type: 'wreath', wall: 'north', x: 200, y: 0 },
    ],
  });
  assert.ok(
    roomIssues(room).errors.some(
      (i) => i.code === 'wall_overlap' && i.items.includes('a') && i.items.includes('b'),
    ),
  );
  const win = normalizeRoom({
    ...defaultRoom(400, 300),
    items: [{ id: 'w', type: 'window', wall: 'north', x: 200, y: 0 }],
  });
  assert.deepEqual(roomIssues(win).errors, []);
});

test('a raised piece does not overlap floor furniture; a wall opening blocks the floor in front of it', () => {
  let { room } = add(defaultRoom(400, 400), 'tv_stand', 200, 25);
  room = normalizeRoom({
    ...room,
    items: [...room.items, { id: 'sb', type: 'soundbar', x: 200, y: 25, elev: 55 }],
  });
  assert.deepEqual(
    roomIssues(room).errors.filter((i) => i.items.includes('sb')),
    [],
  );
  const blocked = normalizeRoom({
    ...defaultRoom(400, 400),
    items: [
      { id: 'o', type: 'opening', wall: 'north', x: 200, y: 0 },
      { id: 'c', type: 'counter', x: 200, y: 50 },
    ],
  });
  assert.ok(
    roomIssues(blocked).errors.some(
      (i) => i.code === 'blocks_opening' && i.items.includes('o') && i.items.includes('c'),
    ),
  );
});

test('a shaped room rejects pieces in the cut corner', () => {
  const room = normalizeRoom({
    ...defaultRoom(400, 400),
    shape: { kind: 'cut', corner: 'fr', size: 150 },
    items: [{ id: 's', type: 'sofa', x: 360, y: 360, rotation: 0 }],
  });
  assert.ok(roomIssues(room).errors.some((i) => i.code === 'out_of_room' && i.items.includes('s')));
  const ok = normalizeRoom({ ...room, items: [{ id: 's', type: 'sofa', x: 100, y: 100, rotation: 0 }] });
  assert.deepEqual(roomIssues(ok).errors, []);
});

test('extra doors are capped at 12 in normalizeRoom', () => {
  const doors = Array.from({ length: 30 }, (_, i) => ({ wall: 'north', offset: i, width: 70 }));
  const room = normalizeRoom({ ...defaultRoom(600, 500), doors });
  assert.equal(room.doors.length, 12);
  assert.equal(room.doors[0].offset, 0);
  assert.equal(room.doors[11].offset, 11);
});

test('findSpot refuses a locked piece and finds a wall spot for a wall piece', () => {
  const room = normalizeRoom({
    ...defaultRoom(400, 400),
    items: [{ id: 's', type: 'sofa', x: 100, y: 100, locked: true }],
  });
  const locked = findSpot(room, 's');
  assert.equal(locked.found, false);
  assert.equal(locked.moved, false);
  const wallRoom = normalizeRoom({
    ...defaultRoom(400, 400),
    items: [
      { id: 'a', type: 'wall_art', wall: 'north', x: 100, y: 0 },
      { id: 'b', type: 'wall_art', wall: 'north', x: 100, y: 0 },
    ],
  });
  const spot = findSpot(wallRoom, 'b');
  assert.equal(spot.found, true);
  assert.equal(spot.item.y, 0);
  assert.equal(spot.item.rotation, 0);
  assert.ok(spot.item.x !== 100);
});
