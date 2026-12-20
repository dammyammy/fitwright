import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ask, planSpace, AgentError } from '../src/agent.js';
import { defaultRoom, normalizeRoom, roomIssues } from '../src/geometry.js';

const provider = { baseUrl: 'https://nexus.example.test/v1', apiKey: 'test-key', model: 'auto' };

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

test('provider config requires a valid base url and key', async () => {
  await assert.rejects(
    () => ask({ room: defaultRoom(), message: 'hi', provider: {}, fetchImpl: async () => reply({ content: 'ok' }) }),
    (e) => e instanceof AgentError && e.status === 503,
  );
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        provider: { baseUrl: 'https://x', apiKey: '' },
        fetchImpl: async () => reply({ content: 'ok' }),
      }),
    (e) => e instanceof AgentError && e.status === 503,
  );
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
    provider,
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
  const out = await ask({ room: defaultRoom(), message: 'Add a sofa', provider, fetchImpl });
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
  const out = await ask({ room: defaultRoom(), message: 'x', provider, fetchImpl });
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
    provider,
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
      () => ask({ room: defaultRoom(), message: 'hi', provider, fetchImpl }),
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
        provider: {},
        fetchImpl: () => {
          throw new Error('no');
        },
      }),
    (e) => e.status === 503,
  );
  await assert.rejects(
    () => ask({ room: defaultRoom(), message: '   ', provider }),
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
  const out = await ask({ room: defaultRoom(), message: 'loop', provider, fetchImpl, maxTurns: 2 });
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
  const out = await ask({ room: defaultRoom(), message: 'add armchair', provider, fetchImpl, maxTurns: 1 });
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
  const out = await ask({ room: normalizeRoom(defaultRoom()), message: 'x', provider, fetchImpl });
  assert.equal(out.room.items.length, 0);
  assert.deepEqual(roomIssues(out.room).issues, []);
});

test('provider base URL trailing slashes and blank model are normalized', async () => {
  const { fetchImpl, calls } = scripted([reply({ content: 'ok' })]);
  await ask({
    room: defaultRoom(),
    message: 'hi',
    provider: { baseUrl: 'http://proxy.test:8317/v1/', apiKey: 'k', model: '' },
    fetchImpl,
  });
  assert.equal(calls[0].url, 'http://proxy.test:8317/v1/chat/completions');
  assert.equal(calls[0].body.model, 'auto');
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
  const out = await ask({ room: defaultRoom(), message: 'bed and a photo', provider, fetchImpl });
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

test('provider responses over 4 MiB are rejected in ask and planSpace', async () => {
  const huge = 'x'.repeat(4 * 1024 * 1024 + 1);
  const { fetchImpl } = scripted([new Response(huge, { status: 200 })]);
  await assert.rejects(
    () => ask({ room: defaultRoom(), message: 'hi', provider, fetchImpl }),
    (e) => e instanceof AgentError && e.status === 502 && /too large/.test(e.message),
  );
  const space = scripted([new Response(huge, { status: 200 })]);
  await assert.rejects(
    () => planSpace({ description: 'A flat', provider, fetchImpl: space.fetchImpl }),
    (e) => e instanceof AgentError && e.status === 502 && /too large/.test(e.message),
  );
  const summaryHuge = scripted([
    reply({
      content: null,
      tool_calls: [{ id: 'c1', type: 'function', function: { name: 'get_room', arguments: '{}' } }],
    }),
    new Response(huge, { status: 200 }),
  ]);
  const out = await ask({
    room: defaultRoom(),
    message: 'hi',
    provider,
    fetchImpl: summaryHuge.fetchImpl,
    maxTurns: 1,
  });
  assert.match(out.reply, /Done\. The room has no errors/);
});

test('tool_calls per provider response are capped at 16', async () => {
  const calls = Array.from({ length: 20 }, (_, i) => ({
    id: `c${i}`,
    type: 'function',
    function: { name: 'get_room', arguments: '{}' },
  }));
  const { fetchImpl, calls: requests } = scripted([reply({ content: null, tool_calls: calls }), reply({ content: 'ok' })]);
  const out = await ask({ room: defaultRoom(), message: 'hi', provider, fetchImpl });
  const second = requests[1].body.messages;
  assert.equal(second.filter((m) => m.role === 'tool').length, 16);
  assert.equal(second.find((m) => m.role === 'assistant').tool_calls.length, 16);
  assert.equal(out.trace.filter((t) => t.type === 'tool').length, 16);
  assert.equal(out.reply, 'ok');
});

test('oversized tool arguments are reported back to the model, not executed', async () => {
  const big = JSON.stringify({ type: 'sofa', pad: 'a'.repeat(20_001) });
  const { fetchImpl, calls } = scripted([
    reply({
      content: null,
      tool_calls: [{ id: 'c1', type: 'function', function: { name: 'add_item', arguments: big } }],
    }),
    reply({ content: 'Too big.' }),
  ]);
  const out = await ask({ room: defaultRoom(), message: 'add a sofa', provider, fetchImpl });
  const toolMsg = calls[1].body.messages.find((m) => m.role === 'tool');
  assert.match(toolMsg.content, /too long/);
  assert.equal(out.room.items.length, 0);
});

test('ask and planSpace honour a caller abort signal', async () => {
  const aborted = () => Object.assign(new Error('aborted'), { name: 'AbortError' });
  const preAborted = new AbortController();
  preAborted.abort();
  let providerCalls = 0;
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        provider,
        signal: preAborted.signal,
        fetchImpl: async (url, init) => {
          providerCalls++;
          if (init.signal.aborted) throw aborted();
          return reply({ content: 'ok' });
        },
      }),
    (e) => e instanceof AgentError && e.status === 502,
  );
  assert.equal(providerCalls, 0);
  await assert.rejects(
    () =>
      planSpace({
        description: 'A flat',
        provider,
        signal: preAborted.signal,
        fetchImpl: async (url, init) => {
          if (init.signal.aborted) throw aborted();
          return reply('{}');
        },
      }),
    (e) => e instanceof AgentError && e.status === 502,
  );
  const ctl = new AbortController();
  const started = [];
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        provider,
        signal: ctl.signal,
        fetchImpl: (url, init) => {
          started.push(init.signal);
          setTimeout(() => ctl.abort(), 5);
          return new Promise((resolve, reject) => {
            init.signal.addEventListener('abort', () => reject(aborted()));
          });
        },
      }),
    (e) => e instanceof AgentError && e.status === 502,
  );
  assert.equal(started.length, 1);
  const summaryCtl = new AbortController();
  let summaryCalls = 0;
  const summaryScript = scripted([
    reply({
      content: null,
      tool_calls: [{ id: 'c1', type: 'function', function: { name: 'get_room', arguments: '{}' } }],
    }),
    () =>
      new Promise((resolve, reject) => {
        summaryCalls++;
        summaryCtl.abort();
        reject(aborted());
      }),
  ]);
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        provider,
        maxTurns: 1,
        signal: summaryCtl.signal,
        fetchImpl: summaryScript.fetchImpl,
      }),
    (e) => e instanceof AgentError && e.status === 502,
  );
  assert.equal(summaryCalls, 1);
});

test('ask omits photo when no render was requested', async () => {
  const { fetchImpl } = scripted([reply({ content: 'ok' })]);
  const out = await ask({ room: defaultRoom(), message: 'hi', provider, fetchImpl });
  assert.equal(out.photo, undefined);
  assert.deepEqual(out.steps, []);
});

test('ask sends an attached image to the model as multimodal user content', async () => {
  const { fetchImpl, calls } = scripted([
    reply({ content: 'Wright studied the photo and will rebuild the room.' }),
  ]);
  const image =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const out = await ask({ room: defaultRoom(), message: 'Recreate this room', image, provider, fetchImpl });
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
  await ask({ room: defaultRoom(), message: '', image, provider, fetchImpl });
  assert.equal(calls[0].body.messages.at(-1).content[0].text, 'Use the attached image as context.');
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        image: 'data:text/html;base64,PHNjcmlwdD4=',
        provider,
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
        provider,
        fetchImpl,
      }),
    /too large/i,
  );
  await assert.rejects(
    () => ask({ room: defaultRoom(), message: '   ', provider, fetchImpl }),
    /Say what you want/,
  );
});
