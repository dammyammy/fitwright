import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultRoom, normalizeRoom, roomIssues, groupMembers, groupLocked } from '../geometry.js';
import { runTool, roomSummary } from '../tools.js';

const base = () => normalizeRoom(defaultRoom());
const add = (room, type, x, y, extra = {}) => {
  const out = runTool(room, 'add_item', { type, x, y, ...extra });
  assert.ok(out.result.added, out.result.error);
  return { room: out.room, id: out.result.added.id };
};

test('set_finishes validates and edits paints, trim, floor and per-wall paints', () => {
  const room = base();
  let out = runTool(room, 'set_finishes', { wall: '#bcc5aa', floor: 'walnut', floor_pattern: 'herringbone', trim: '#2b2b2c', decor: 'board-batten', rail: 95, crown: true });
  assert.equal(out.result.ok, true);
  assert.equal(out.room.wall, '#bcc5aa');
  assert.equal(out.room.floor, 'walnut');
  assert.equal(out.room.floorPattern, 'herringbone');
  assert.equal(out.room.trim, '#2b2b2c');
  assert.equal(out.room.decor, 'board-batten');
  assert.equal(out.room.rail, 95);
  assert.equal(out.room.crown, true);
  assert.equal(out.result.finishes.wall, '#bcc5aa');

  out = runTool(out.room, 'set_finishes', { wall_side: 'west', wall: '#c99c84', lower: '#3f4c66', split: 110 });
  assert.equal(out.result.ok, true);
  assert.deepEqual(out.room.paints.west, { wall: '#c99c84', lower: '#3f4c66' });
  assert.equal(out.room.split, 110);

  out = runTool(out.room, 'set_finishes', { wall_side: 'west', lower: 'none' });
  assert.equal(out.room.paints.west.lower, null);

  const bad = runTool(out.room, 'set_finishes', { floor: 'lava' });
  assert.equal(bad.result.ok, false);
  assert.equal(bad.room, out.room);

  const badSide = runTool(out.room, 'set_finishes', { wall_side: 'up', wall: '#000000' });
  assert.equal(badSide.result.ok, false);
  assert.equal(badSide.room, out.room);

  const reset = runTool(out.room, 'set_finishes', { reset_side: 'west' });
  assert.equal(reset.result.ok, true);
  assert.equal(reset.room.paints.west, undefined);
});

test('add_door, set_door and remove_door manage extra doors and the main door', () => {
  const room = base();
  let out = runTool(room, 'add_door', { wall: 'north', offset: 100, width: 90, style: 'double', glass: 'full', swing: 'out', hinge: 'high' });
  assert.equal(out.result.ok, true);
  const id = out.result.added.id;
  const door = out.room.items.find(i => i.id === id);
  assert.equal(door.type, 'door');
  assert.equal(door.wall, 'north');
  assert.equal(door.style, 'double');
  assert.equal(door.glass, 'full');
  assert.equal(door.swing, 'out');
  assert.equal(door.hinge, 'high');
  assert.equal(out.room.doors.length, 1);

  out = runTool(out.room, 'set_door', { id, offset: 140, width: 85, style: 'sliding' });
  assert.equal(out.result.ok, true);
  assert.equal(out.result.door.style, 'sliding');
  assert.equal(out.result.door.width, 85);
  assert.equal(out.result.door.x, 140 + 85 / 2);

  const main = runTool(out.room, 'set_door', { wall: 'west', offset: 60, width: 80 });
  assert.equal(main.result.ok, true);
  assert.equal(main.room.door.wall, 'west');
  assert.equal(main.room.door.offset, 60);

  const missing = runTool(out.room, 'set_door', { id: 'nope', width: 80 });
  assert.equal(missing.result.ok, false);

  const offWall = runTool(out.room, 'add_door', { wall: 'north', offset: 999, width: 90 });
  assert.equal(offWall.result.ok, false);

  const removed = runTool(out.room, 'remove_door', { id });
  assert.equal(removed.result.ok, true);
  assert.equal(removed.room.items.some(i => i.id === id), false);
});

test('a door item must sit on its wall and not overlap another door on the same wall', () => {
  const room = base();
  const out = runTool(room, 'add_door', { wall: 'north', offset: 40, width: 85 });
  assert.equal(out.result.ok, true);
  const overlap = runTool(out.room, 'add_door', { wall: 'north', offset: 50, width: 85 });
  assert.equal(overlap.result.ok, false);
  assert.match(overlap.result.error, /door/i);
  const mainOverlap = runTool(out.room, 'add_door', { wall: 'south', offset: 40, width: 85 });
  assert.equal(mainOverlap.result.ok, false);
  assert.match(mainOverlap.result.error, /main room door/i);
  const issues = roomIssues(out.room).issues;
  assert.equal(issues.some(i => i.code === 'door_off_wall' || i.code === 'door_overlap'), false);
});

test('group_items, ungroup_items and set_lock move, rotate, remove and lock together', () => {
  const a = add(base(), 'sofa', 200, 200);
  const b = add(a.room, 'coffee', 200, 300);
  let out = runTool(b.room, 'group_items', { ids: [a.id, b.id], name: 'living' });
  assert.equal(out.result.ok, true);
  assert.equal(out.result.group, 'living');
  assert.deepEqual(out.result.members.sort(), [a.id, b.id].sort());
  assert.deepEqual(groupMembers(out.room, out.room.items[0]).map(i => i.id).sort(), [a.id, b.id].sort());

  const single = runTool(out.room, 'group_items', { ids: [a.id] });
  assert.equal(single.result.ok, false);

  const moved = runTool(out.room, 'move_item', { id: a.id, x: 230, y: 220 });
  assert.equal(moved.result.ok, true);
  const sofa = moved.room.items.find(i => i.id === a.id);
  const coffee = moved.room.items.find(i => i.id === b.id);
  assert.equal(sofa.x, 230);
  assert.equal(sofa.y, 220);
  assert.equal(coffee.x, 230);
  assert.equal(coffee.y, 320);

  const rotated = runTool(moved.room, 'move_item', { id: a.id, rotation: 90 });
  assert.equal(rotated.result.ok, true);
  assert.notEqual(rotated.room.items.find(i => i.id === a.id).rotation, sofa.rotation);

  const locked = runTool(rotated.room, 'set_lock', { ids: [a.id], locked: true });
  assert.equal(locked.result.ok, true);
  assert.equal(groupLocked(locked.room, locked.room.items.find(i => i.id === b.id)), true);

  const refuseMove = runTool(locked.room, 'move_item', { id: b.id, x: 100, y: 100 });
  assert.equal(refuseMove.result.ok, false);
  assert.match(refuseMove.result.error, /locked/i);
  const refuseRemove = runTool(locked.room, 'remove_item', { id: b.id });
  assert.equal(refuseRemove.result.ok, false);
  assert.match(refuseRemove.result.error, /locked/i);

  const unlocked = runTool(locked.room, 'set_lock', { ids: [a.id], locked: false });
  assert.equal(unlocked.result.ok, true);
  const removed = runTool(unlocked.room, 'remove_item', { id: b.id });
  assert.equal(removed.result.ok, true);
  assert.equal(removed.room.items.some(i => i.id === a.id), false);

  const c = add(base(), 'sofa', 200, 200);
  const d = add(c.room, 'coffee', 200, 300);
  const grouped = runTool(d.room, 'group_items', { ids: [c.id, d.id] });
  const ungrouped = runTool(grouped.room, 'ungroup_items', { ids: [c.id] });
  assert.equal(ungrouped.result.ok, true);
  assert.ok(ungrouped.result.ungrouped.length === 1);
  assert.equal(ungrouped.room.items.every(i => i.group === undefined), true);
});

test('request_photo asks the browser for a render without changing the room', () => {
  const room = base();
  const out = runTool(room, 'request_photo', { samples: 32 });
  assert.equal(out.result.ok, true);
  assert.equal(out.result.photo.requested, true);
  assert.equal(out.result.photo.samples, 32);
  assert.equal(out.room, room);

  const clamped = runTool(room, 'request_photo', { samples: 5000 });
  assert.equal(clamped.result.photo.samples, 512);
});

test('roomSummary exposes doors, finishes and group fields', () => {
  let out = runTool(base(), 'set_finishes', { wall: '#bcc5aa', floor: 'walnut' });
  out = runTool(out.room, 'add_door', { wall: 'north', offset: 100, width: 90, style: 'sliding' });
  const summary = roomSummary(out.room);
  assert.equal(summary.room.finishes.wall, '#bcc5aa');
  assert.equal(summary.room.finishes.floor, 'walnut');
  assert.equal(summary.room.doors.length, 1);
  assert.equal(summary.items.find(i => i.type === 'door').style, 'sliding');
  assert.equal(summary.items.find(i => i.type === 'door').wall, 'north');
});
