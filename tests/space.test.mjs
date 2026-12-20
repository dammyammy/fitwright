import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROOM_TEMPLATES, TEMPLATE_IDS, templateById, templateRoom } from '../src/templates.js';
import {
  MAX_ROOMS,
  cleanSpaceName,
  cleanRoomName,
  uniqueRoomName,
  spaceFileSlug,
  isFitRoom,
  normalizeSpace,
  normalizePlan,
  planToSpace,
} from '../src/space.js';
import { normalizeRoom, roomIssues, defaultRoom } from '../src/geometry.js';
import { planSpace, AgentError } from '../src/agent.js';

const provider = { baseUrl: 'https://nexus.example.test/v1', apiKey: 'test-key', model: 'auto' };

function reply(content) {
  return new Response(JSON.stringify({ model: 'auto-test', choices: [{ message: { content } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function scripted(step) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return typeof step === 'function' ? step(calls.length) : step;
  };
  return { fetchImpl, calls };
}

test('room templates are unique and every template starts with no room issues', () => {
  assert.equal(ROOM_TEMPLATES.length, 6);
  assert.equal(new Set(TEMPLATE_IDS).size, 6);
  assert.equal(templateById('living').id, 'living');
  assert.equal(templateById('nope'), null);
  for (const tpl of ROOM_TEMPLATES) {
    assert.ok(tpl.label && tpl.blurb);
    const room = normalizeRoom(tpl.room);
    const issues = roomIssues(room);
    assert.deepEqual(issues.errors, [], `${tpl.id}: ${JSON.stringify(issues.errors)}`);
    assert.deepEqual(issues.warnings, [], `${tpl.id}: ${JSON.stringify(issues.warnings)}`);
  }
});

test('templateRoom accepts size overrides and falls back for unknown templates', () => {
  const small = normalizeRoom(templateRoom('bedroom', { width: 300, depth: 280 }));
  assert.equal(small.width, 300);
  assert.equal(small.depth, 280);
  const fallback = normalizeRoom(templateRoom('nope'));
  assert.equal(fallback.width, 420);
});

test('isFitRoom detects legacy single-room files only', () => {
  assert.equal(isFitRoom(defaultRoom()), true);
  assert.equal(isFitRoom({ items: [] }), true);
  assert.equal(isFitRoom({ rooms: [] }), false);
  assert.equal(isFitRoom({ width: 400, rooms: [{ fit: defaultRoom() }] }), false);
  assert.equal(isFitRoom(null), false);
});

test('normalizeSpace wraps a legacy fit room into a one-room space', () => {
  const fit = normalizeRoom({ ...defaultRoom(), width: 500, depth: 400 });
  const space = normalizeSpace(fit);
  assert.equal(space.name, 'My space');
  assert.equal(space.current, 0);
  assert.equal(space.rooms.length, 1);
  assert.equal(space.rooms[0].name, 'My room');
  assert.equal(space.rooms[0].fit.width, 500);
});

test('normalizeSpace keeps storage shape, clamps current and limits room count', () => {
  const rooms = Array.from({ length: MAX_ROOMS + 3 }, (_, i) => ({
    name: `Room ${i + 1}`,
    fit: defaultRoom(),
  }));
  const space = normalizeSpace({ name: '  Flat  ', current: 999, rooms });
  assert.equal(space.name, 'Flat');
  assert.equal(space.rooms.length, MAX_ROOMS);
  assert.equal(space.current, MAX_ROOMS - 1);
  const empty = normalizeSpace({ name: '', rooms: [] });
  assert.equal(empty.name, 'My space');
  assert.equal(empty.rooms.length, 1);
  assert.equal(empty.current, 0);
  assert.equal(normalizeSpace({ current: -4, rooms: [{ name: 'A' }, { name: 'B' }] }).current, 0);
});

test('clean names trim control characters and respect limits', () => {
  assert.equal(cleanSpaceName('  A\t\nB  '), 'A B');
  assert.equal(cleanSpaceName(''), 'My space');
  assert.equal(cleanRoomName('', 'Kitchen'), 'Kitchen');
  assert.equal(cleanRoomName('x'.repeat(80)).length, 40);
});

test('uniqueRoomName avoids duplicates without empty loops', () => {
  assert.equal(uniqueRoomName('Living room', ['Kitchen']), 'Living room');
  assert.equal(uniqueRoomName('Living room', ['Living room']), 'Living room 2');
  assert.equal(uniqueRoomName('Living room', ['Living room', 'Living room 2']), 'Living room 3');
  assert.equal(uniqueRoomName('living room', ['Living Room']), 'living room 2');
  assert.equal(uniqueRoomName('', []), 'Room');
  assert.ok(uniqueRoomName('x'.repeat(40), ['x'.repeat(40)]).length <= 40);
});

test('spaceFileSlug turns a space name into a safe filename stem', () => {
  assert.equal(spaceFileSlug('My space'), 'my-space');
  assert.equal(spaceFileSlug('  Flat 2 — Main/Bedroom!  '), 'flat-2-main-bedroom');
  assert.equal(spaceFileSlug(''), 'my-space');
  assert.equal(spaceFileSlug('***'), 'space');
});

test('normalizePlan falls back to empty template, rounds dimensions and defaults rooms', () => {
  const plan = normalizePlan({
    name: 'Home',
    rooms: [
      { template: 'bedroom', name: 'Main', width: 333.6, depth: -5 },
      { template: 'unknown', width: 'wide' },
      { template: 'kitchen', name: '' },
    ],
  });
  assert.equal(plan.name, 'Home');
  assert.deepEqual(plan.rooms, [
    { template: 'bedroom', name: 'Main', width: 334 },
    { template: 'empty', name: 'Empty room' },
    { template: 'kitchen', name: 'Kitchen' },
  ]);
  const fallback = normalizePlan({ rooms: [] });
  assert.deepEqual(fallback.rooms, [{ template: 'living', name: 'Living room' }]);
});

test('planToSpace instantiates local templates for each planned room', () => {
  const space = planToSpace({
    name: 'Two room flat',
    rooms: [
      { template: 'living', name: 'Lounge' },
      { template: 'empty', name: 'Spare', width: 320, depth: 300 },
    ],
  });
  assert.equal(space.name, 'Two room flat');
  assert.equal(space.current, 0);
  assert.equal(space.rooms.length, 2);
  assert.equal(space.rooms[0].name, 'Lounge');
  assert.equal(space.rooms[0].fit.items.length, templateRoom('living').items.length);
  assert.equal(space.rooms[1].name, 'Spare');
  assert.equal(space.rooms[1].fit.width, 320);
  assert.equal(space.rooms[1].fit.depth, 300);
  assert.deepEqual(roomIssues(normalizeRoom(space.rooms[1].fit)).errors, []);
});

test('planSpace validates input and provider configuration', async () => {
  await assert.rejects(
    planSpace({ description: '   ', provider, fetchImpl: async () => reply('{}') }),
    (e) => e instanceof AgentError && e.status === 400,
  );
  await assert.rejects(
    planSpace({ description: 'x'.repeat(601), provider, fetchImpl: async () => reply('{}') }),
    (e) => e instanceof AgentError && e.status === 400,
  );
  await assert.rejects(
    planSpace({ description: 'A flat', provider: {}, fetchImpl: async () => reply('{}') }),
    (e) => e instanceof AgentError && e.status === 503,
  );
});

test('planSpace parses model JSON, including fenced output, and normalizes it', async () => {
  const { fetchImpl, calls } = scripted(
    reply(
      '```json\n{"name":"Flat","rooms":[{"template":"living","name":"Lounge"},{"template":"bedroom","width":300.4}]}\n```',
    ),
  );
  const plan = await planSpace({ description: 'A two-room flat', provider, fetchImpl });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://nexus.example.test/v1/chat/completions');
  assert.equal(calls[0].body.tools, undefined);
  assert.equal(calls[0].body.messages.length, 2);
  assert.deepEqual(plan, {
    name: 'Flat',
    rooms: [
      { template: 'living', name: 'Lounge' },
      { template: 'bedroom', name: 'Bedroom', width: 300 },
    ],
  });
});

test('planSpace falls back to a living room on bad content and reports upstream errors', async () => {
  const bad = await planSpace({
    description: 'A flat',
    provider,
    fetchImpl: scripted(reply('not json at all')).fetchImpl,
  });
  assert.equal(bad.fallback, true);
  assert.deepEqual(bad.rooms, [{ template: 'living', name: 'Living room' }]);

  const empty = await planSpace({
    description: 'A flat',
    provider,
    fetchImpl: scripted(reply('')).fetchImpl,
  });
  assert.equal(empty.fallback, true);

  const notOk = scripted(
    () => new Response(JSON.stringify({ message: 'bad key' }), { status: 401 }),
  );
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(' '));
  try {
    await assert.rejects(
      planSpace({ description: 'A flat', provider, fetchImpl: notOk.fetchImpl }),
      (e) =>
        e instanceof AgentError &&
        e.status === 502 &&
        e.message === 'The model request failed. Try again.' &&
        !/bad key/.test(e.message),
    );
  } finally {
    console.error = original;
  }
  assert.ok(logged.some((line) => /401/.test(line) && /bad key/.test(line)));
  await assert.rejects(
    planSpace({
      description: 'A flat',
      provider,
      fetchImpl: async () => {
        throw new Error('offline');
      },
    }),
    (e) => e instanceof AgentError && e.status === 502,
  );
});
