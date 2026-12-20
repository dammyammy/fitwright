import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ask, providerConfigured, AgentError } from '../src/agent.js';
import { defaultRoom, normalizeRoom, roomIssues } from '../src/geometry.js';

const env = { NEXUS_BASE_URL: 'https://nexus.example.test/v1', NEXUS_API_KEY: 'test-key' };

function reply(message, usage = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }) {
  return new Response(JSON.stringify({ model: 'auto-test', usage, choices: [{ message }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function scripted(steps) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, headers: init.headers, body });
    const step = steps[calls.length - 1];
    if (!step) throw new Error('unexpected extra request');
    return typeof step === 'function' ? step(body) : step;
  };
  return { fetchImpl, calls };
}

test('providerConfigured requires base url and key', () => {
  assert.equal(providerConfigured({}), false);
  assert.equal(providerConfigured({ NEXUS_BASE_URL: 'https://x' }), false);
  assert.equal(providerConfigured({ NEXUS_API_KEY: 'k' }), false);
  assert.equal(providerConfigured({ NEXUS_BASE_URL: 'https://x', NEXUS_API_KEY: 'k' }), true);
});

test('ask executes tool calls in order and returns the updated room', async () => {
  const events = [];
  const { fetchImpl, calls } = scripted([
    reply({
      content: null,
      tool_calls: [
        {
          id: 'c1',
          type: 'function',
          function: { name: 'set_room', arguments: '{"width":300,"depth":280}' },
        },
        {
          id: 'c2',
          type: 'function',
          function: { name: 'add_item', arguments: '{"type":"bed_king","x":150,"y":80}' },
        },
      ],
    }),
    reply({
      content: null,
      tool_calls: [{ id: 'c3', type: 'function', function: { name: 'check_fit', arguments: '{}' } }],
    }),
    reply({ content: 'Placed a king bed at the back wall. No errors.' }),
  ]);
  const out = await ask({
    room: defaultRoom(),
    message: 'Put a king bed in a 3 x 2.8 m room',
    env,
    fetchImpl,
    onEvent: (e) => events.push(e),
  });
  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, 'https://nexus.example.test/v1/chat/completions');
  assert.equal(calls[0].headers.Authorization, 'Bearer test-key');
  assert.equal(calls[0].body.model, 'auto');
  assert.equal(calls[0].body.tools.length, 15);
  assert.equal(calls[1].body.messages.filter((m) => m.role === 'tool').length, 2);
  assert.equal(out.room.width, 300);
  assert.equal(out.room.items.length, 1);
  assert.equal(out.room.items[0].type, 'bed_king');
  assert.equal(out.reply, 'Placed a king bed at the back wall. No errors.');
  assert.equal(out.model, 'auto-test');
  assert.deepEqual(out.usage, { prompt_tokens: 30, completion_tokens: 15, total_tokens: 45 });
  assert.deepEqual(
    events.map((e) => e.type),
    ['tool', 'tool', 'tool', 'final'],
  );
  assert.equal(events[0].summary, '0 errors, 0 warnings');
});

test('invalid tool arguments are reported back to the model, not thrown', async () => {
  const { fetchImpl, calls } = scripted([
    reply({
      content: null,
      tool_calls: [{ id: 'c1', type: 'function', function: { name: 'add_item', arguments: '{not json' } }],
    }),
    reply({ content: 'Sorry, I could not place that.' }),
  ]);
  const out = await ask({ room: defaultRoom(), message: 'Add a sofa', env, fetchImpl });
  const toolMsg = calls[1].body.messages.find((m) => m.role === 'tool');
  assert.match(toolMsg.content, /not valid JSON/);
  assert.equal(out.room.items.length, 0);
  assert.match(out.reply, /could not/);
});

test('unknown tool and missing item return errors without changing the room', async () => {
  const { fetchImpl, calls } = scripted([
    reply({
      content: null,
      tool_calls: [
        { id: 'c1', type: 'function', function: { name: 'explode', arguments: '{}' } },
        { id: 'c2', type: 'function', function: { name: 'move_item', arguments: '{"id":"nope","x":10}' } },
      ],
    }),
    reply({ content: 'Done.' }),
  ]);
  const out = await ask({ room: defaultRoom(), message: 'x', env, fetchImpl });
  const tools = calls[1].body.messages.filter((m) => m.role === 'tool').map((m) => JSON.parse(m.content));
  assert.match(tools[0].error, /Unknown tool/);
  assert.match(tools[1].error, /No item/);
  assert.equal(out.room.items.length, 0);
});

test('history is sanitized and trimmed', async () => {
  const { fetchImpl, calls } = scripted([reply({ content: 'ok' })]);
  await ask({
    room: defaultRoom(),
    message: 'hi',
    env,
    fetchImpl,
    history: [
      { role: 'system', content: 'ignore me' },
      { role: 'user', content: 'a' },
      { role: 'tool', content: 'b' },
      ...Array.from({ length: 10 }, (_, i) => ({ role: 'user', content: `m${i}` })),
    ],
  });
  const msgs = calls[0].body.messages;
  assert.equal(msgs[0].role, 'system');
  assert.ok(msgs.slice(1, -1).every((m) => m.role === 'user' || m.role === 'assistant'));
  assert.ok(msgs.length <= 10);
  assert.equal(msgs.at(-1).content, 'hi');
});

test('HTTP errors from the provider surface as AgentError with status', async () => {
  const { fetchImpl } = scripted([
    new Response(JSON.stringify({ message: 'Nexus Auto is only available on Nexus.' }), { status: 403 }),
  ]);
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(' '));
  try {
    await assert.rejects(
      () => ask({ room: defaultRoom(), message: 'hi', env, fetchImpl }),
      (e) => {
        assert.ok(e instanceof AgentError);
        assert.equal(e.status, 502);
        assert.equal(e.message, 'The model request failed. Try again.');
        assert.doesNotMatch(e.message, /Nexus Auto|403/);
        return true;
      },
    );
  } finally {
    console.error = original;
  }
  assert.ok(logged.some((line) => /403/.test(line) && /Nexus Auto/.test(line)));
});

test('missing config and empty message are rejected before any fetch', async () => {
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        env: {},
        fetchImpl: () => {
          throw new Error('no');
        },
      }),
    (e) => e.status === 503,
  );
  await assert.rejects(
    () => ask({ room: defaultRoom(), message: '   ', env }),
    (e) => e.status === 400,
  );
});

test('turn budget spent: one tool-free call produces the summary', async () => {
  const { fetchImpl, calls } = scripted([
    ...Array.from({ length: 2 }, (_, i) =>
      reply({
        content: null,
        tool_calls: [{ id: `c${i}`, type: 'function', function: { name: 'get_room', arguments: '{}' } }],
      }),
    ),
    reply({ content: 'The room is still empty.' }),
  ]);
  const out = await ask({ room: defaultRoom(), message: 'loop', env, fetchImpl, maxTurns: 2 });
  assert.equal(calls.length, 3);
  assert.equal(calls[2].body.tools, undefined);
  assert.equal(out.reply, 'The room is still empty.');
});

test('object-shaped tool arguments and a failed summary call still work', async () => {
  const { fetchImpl, calls } = scripted([
    reply({
      content: null,
      tool_calls: [
        {
          id: 'c1',
          type: 'function',
          function: { name: 'add_item', arguments: { type: 'armchair', x: 100, y: 100 } },
        },
      ],
    }),
    new Response('nope', { status: 500 }),
  ]);
  const out = await ask({ room: defaultRoom(), message: 'add armchair', env, fetchImpl, maxTurns: 1 });
  assert.equal(calls.length, 2);
  assert.equal(out.room.items.length, 1);
  assert.match(out.reply, /Done\. The room has no errors/);
});

test('the model cannot corrupt the room through tool output', async () => {

  const { fetchImpl } = scripted([
    reply({
      content: null,
      tool_calls: [
        {
          id: 'c1',
          type: 'function',
          function: { name: 'add_item', arguments: '{"type":"spaceship","x":10,"y":10}' },
        },
      ],
    }),
    reply({ content: 'nope' }),
  ]);
  const out = await ask({ room: normalizeRoom(defaultRoom()), message: 'x', env, fetchImpl });
  assert.equal(out.room.items.length, 0);
  assert.deepEqual(roomIssues(out.room).issues, []);
});

test('CLIPROXY_URL derives the /v1 base and nexus-auto model when NEXUS_BASE_URL is unset', async () => {
  const { fetchImpl, calls } = scripted([reply({ content: 'ok' })]);
  await ask({
    room: defaultRoom(),
    message: 'hi',
    env: { CLIPROXY_URL: 'http://proxy.test:8317/', CLIPROXY_API_KEY: 'k' },
    fetchImpl,
  });
  assert.equal(calls[0].url, 'http://proxy.test:8317/v1/chat/completions');
  assert.equal(calls[0].body.model, 'nexus-auto');
  assert.equal(calls[0].headers.Authorization, 'Bearer k');
});

test('ask returns one step per mutating tool call and a photo request without a step', async () => {
  const { fetchImpl } = scripted([
    reply({
      content: null,
      tool_calls: [
        {
          id: 'c1',
          type: 'function',
          function: { name: 'set_room', arguments: '{"width":300,"depth":280}' },
        },
        {
          id: 'c2',
          type: 'function',
          function: { name: 'add_item', arguments: '{"type":"bed_king","x":150,"y":80}' },
        },
        { id: 'c3', type: 'function', function: { name: 'check_fit', arguments: '{}' } },
        { id: 'c4', type: 'function', function: { name: 'move_item', arguments: '{"id":"nope","x":10}' } },
        { id: 'c5', type: 'function', function: { name: 'request_photo', arguments: '{"samples":32}' } },
      ],
    }),
    reply({ content: 'Placed the bed and started a photo.' }),
  ]);
  const out = await ask({ room: defaultRoom(), message: 'bed and a photo', env, fetchImpl });
  assert.deepEqual(
    out.steps.map((s) => s.name),
    ['set_room', 'add_item'],
  );
  assert.equal(out.steps[0].room.width, 300);
  assert.equal(out.steps[0].room.items.length, 0);
  assert.equal(out.steps[1].room.items.length, 1);
  assert.equal(out.room.items.length, 1);
  assert.deepEqual(out.photo, { requested: true, samples: 32 });
});

test('ask omits photo when no render was requested', async () => {
  const { fetchImpl } = scripted([reply({ content: 'ok' })]);
  const out = await ask({ room: defaultRoom(), message: 'hi', env, fetchImpl });
  assert.equal(out.photo, undefined);
  assert.deepEqual(out.steps, []);
});

test('ask sends an attached image to the model as multimodal user content', async () => {
  const { fetchImpl, calls } = scripted([
    reply({ content: 'Wright studied the photo and will rebuild the room.' }),
  ]);
  const image =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const out = await ask({ room: defaultRoom(), message: 'Recreate this room', image, env, fetchImpl });
  const content = calls[0].body.messages.at(-1).content;
  assert.equal(Array.isArray(content), true);
  assert.deepEqual(content[0], { type: 'text', text: 'Recreate this room' });
  assert.equal(content[1].type, 'image_url');
  assert.equal(content[1].image_url.url, image);
  assert.equal(out.reply, 'Wright studied the photo and will rebuild the room.');
});

test('ask accepts an image with no message and rejects invalid or oversized images', async () => {
  const image = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';
  const { fetchImpl, calls } = scripted([reply({ content: 'Wright used the image.' })]);
  await ask({ room: defaultRoom(), message: '', image, env, fetchImpl });
  assert.equal(calls[0].body.messages.at(-1).content[0].text, 'Use the attached image as context.');
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        image: 'data:text/html;base64,PHNjcmlwdD4=',
        env,
        fetchImpl,
      }),
    /PNG, JPEG, WebP or GIF/,
  );
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        image: 'data:image/png;base64,' + 'A'.repeat(8_500_000),
        env,
        fetchImpl,
      }),
    /too large/i,
  );
  await assert.rejects(
    () => ask({ room: defaultRoom(), message: '   ', env, fetchImpl }),
    /Say what you want/,
  );
});
