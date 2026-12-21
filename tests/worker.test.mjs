import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import worker, {
  UsageGuard,
  estimateTokens,
  readLimits,
  verifyByokGrant,
  verifySessionToken,
} from '../src/worker.mjs';
import { ask, planSpace, AgentError } from '../src/agent.js';
import { defaultRoom } from '../src/geometry.js';
import { stageAssets } from '../scripts/build-assets.mjs';

const ORIGIN = 'https://fitwright.tech1m.workers.dev';
const SECRET = 'fw_test_secret_value';
const HTML =
  '<!doctype html><script type="importmap">{"imports":{}}</script><script type="module" src="/app.js"></script>';

function providerReply(message, usage = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }) {
  return new Response(JSON.stringify({ model: 'auto', usage, choices: [{ message }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeGuard(vars = {}, storageFailure = false) {
  const store = new Map();
  const ready = [];
  const ctx = {
    storage: {
      async get(key) {
        return store.get(key);
      },
      async put(key, value) {
        if (storageFailure) throw new Error('storage down');
        store.set(key, structuredClone(value));
      },
    },
    blockConcurrencyWhile(fn) {
      ready.push(fn());
    },
  };
  const guard = new UsageGuard(ctx, vars);
  const loaded = Promise.all(ready);
  const env = {
    ...vars,
    USAGE_GUARD: {
      idFromName(name) {
        return name;
      },
      get() {
        return {
          async fetch(url, init) {
            await loaded;
            return guard.fetch(new Request(url, init));
          },
        };
      },
    },
  };
  return { guard, env, loaded };
}

function makeHarness(vars = {}, options = {}) {
  const guard = makeGuard(vars, options.storageFailure);
  const env = {
    ...guard.env,
    NEXUS_API_KEY: SECRET,
    NEXUS_BASE_URL: 'https://api.fireworks.ai/inference/v1',
    NEXUS_MODEL: 'auto',
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname === '/')
          return new Response(HTML, { status: 200, headers: { 'Content-Type': 'text/html' } });
        return new Response('not found', { status: 404 });
      },
    },
    ...vars,
  };
  return { env, guard };
}

async function withFetch(handler, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = init && typeof init.body === 'string' ? JSON.parse(init.body) : null;
    return handler(url, init, body);
  };
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

async function getSession(env) {
  const res = await worker.fetch(new Request(`${ORIGIN}/`), env);
  assert.equal(res.status, 200);
  const setCookie = res.headers.get('set-cookie');
  assert.ok(setCookie);
  return setCookie.split(';')[0];
}

function apiRequest(path, options = {}) {
  const { method = 'GET', cookie = '', body, origin = ORIGIN, headers = {} } = options;
  const merged = { ...headers };
  if (origin) merged.Origin = origin;
  if (cookie) merged.Cookie = cookie;
  const init = { method, headers: merged };
  if (body !== undefined) {
    if (!merged['Content-Type']) merged['Content-Type'] = 'application/json';
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return new Request(`${ORIGIN}${path}`, init);
}

test('root serves static HTML with nonce CSP and secure session cookie', async () => {
  const { env } = makeHarness();
  const res = await worker.fetch(new Request(`${ORIGIN}/`), env);
  assert.equal(res.status, 200);
  const html = await res.text();
  const setCookie = res.headers.get('set-cookie');
  assert.match(setCookie, /^__Host-fitwright_session=fitwright-session-v1\./);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Path=\//);
  const csp = res.headers.get('content-security-policy');
  const match = /<script type="importmap" nonce="([^"]+)">/.exec(html);
  assert.ok(match);
  assert.ok(csp.includes(`'nonce-${match[1]}'`));
  assert.ok(!html.includes('<script type="importmap">'));
  const token = setCookie.split(';')[0].slice(setCookie.split(';')[0].indexOf('=') + 1);
  assert.ok(await verifySessionToken(env, token));

  const unconfigured = makeHarness({ NEXUS_API_KEY: '' }).env;
  const plain = await worker.fetch(new Request(`${ORIGIN}/`), unconfigured);
  assert.equal(plain.status, 200);
  assert.equal(plain.headers.get('set-cookie'), null);
});

test('config status is read-only, redacted, same-origin and session protected', async () => {
  const { env } = makeHarness();
  const cookie = await getSession(env);

  const res = await worker.fetch(apiRequest('/api/config', { cookie }), env);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(!text.includes(SECRET));
  const body = JSON.parse(text);
  assert.deepEqual(body, {
    configured: true,
    provider: 'nexus',
    model: 'auto',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    keySet: true,
    source: 'hosted',
    persistent: true,
    available: true,
    readOnly: true,
  });

  assert.equal((await worker.fetch(apiRequest('/api/config'), env)).status, 401);
  assert.equal(
    (await worker.fetch(apiRequest('/api/config', { cookie: '__Host-fitwright_session=bad' }), env)).status,
    401,
  );
  assert.equal(
    (await worker.fetch(apiRequest('/api/config', { cookie, origin: 'https://evil.example' }), env)).status,
    403,
  );
  assert.equal(
    (
      await worker.fetch(
        apiRequest('/api/config', { cookie, headers: { 'Sec-Fetch-Site': 'cross-site' } }),
        env,
      )
    ).status,
    403,
  );
  assert.equal((await worker.fetch(apiRequest('/api/config', { method: 'POST', cookie, body: {} }), env)).status, 405);
  assert.equal((await worker.fetch(apiRequest('/api/config', { method: 'DELETE', cookie }), env)).status, 405);
  assert.equal(
    (await worker.fetch(apiRequest('/api/config/test', { method: 'POST', cookie, body: {} }), env)).status,
    403,
  );
  assert.equal((await worker.fetch(apiRequest('/api/health', { cookie }), env)).status, 404);
  assert.equal((await worker.fetch(apiRequest('/api/unknown', { cookie }), env)).status, 404);

  const missing = makeHarness({ NEXUS_API_KEY: '' }).env;
  const missingRes = await worker.fetch(apiRequest('/api/config'), missing);
  assert.equal(missingRes.status, 200);
  const missingBody = await missingRes.json();
  assert.equal(missingBody.configured, false);
  assert.equal(missingBody.readOnly, true);
  assert.equal(missingBody.source, 'hosted');
});

test('ask rejects cross-origin, missing origin, bad content type, bad session and oversized bodies', async () => {
  const { env } = makeHarness();
  const cookie = await getSession(env);
  let calls = 0;
  const handler = async () => {
    calls += 1;
    return providerReply({ content: 'ok' });
  };
  await withFetch(handler, async () => {
    const body = { room: defaultRoom(), message: 'hi' };
    assert.equal(
      (await worker.fetch(apiRequest('/api/ask', { method: 'POST', cookie, body, origin: 'https://evil.example' }), env))
        .status,
      403,
    );
    assert.equal(
      (await worker.fetch(apiRequest('/api/ask', { method: 'POST', cookie, body, origin: null }), env)).status,
      403,
    );
    assert.equal(
      (
        await worker.fetch(
          apiRequest('/api/ask', {
            method: 'POST',
            cookie,
            body,
            headers: { 'Sec-Fetch-Site': 'cross-site' },
          }),
          env,
        )
      ).status,
      403,
    );
    assert.equal((await worker.fetch(apiRequest('/api/ask', { method: 'POST', body }), env)).status, 401);
    assert.equal(
      (
        await worker.fetch(
          apiRequest('/api/ask', {
            method: 'POST',
            cookie,
            body: '{}',
            headers: { 'Content-Type': 'text/plain' },
          }),
          env,
        )
      ).status,
      415,
    );
    assert.equal(
      (
        await worker.fetch(
          apiRequest('/api/ask', {
            method: 'POST',
            cookie,
            body: '{}',
            headers: { 'Content-Length': String(9 * 1024 * 1024 + 1) },
          }),
          env,
        )
      ).status,
      413,
    );
    assert.equal(
      (
        await worker.fetch(
          apiRequest('/api/space', {
            method: 'POST',
            cookie,
            body: { description: 'x'.repeat(64 * 1024) },
          }),
          env,
        )
      ).status,
      413,
    );
    assert.equal((await worker.fetch(apiRequest('/api/ask', { method: 'GET', cookie }), env)).status, 405);
    assert.equal((await worker.fetch(apiRequest('/api/space', { method: 'GET', cookie }), env)).status, 405);
  });
  assert.equal(calls, 0);
});

test('ask proxies provider tools and charges every model turn', async () => {
  const { env, guard } = makeHarness();
  const cookie = await getSession(env);
  const calls = [];
  const handler = async (url, init, body) => {
    calls.push({ url, auth: init.headers.Authorization, body });
    if (calls.length === 1)
      return providerReply({
        content: null,
        tool_calls: [
          {
            id: 'c1',
            type: 'function',
            function: { name: 'add_item', arguments: '{"type":"bed_king","x":150,"y":80}' },
          },
        ],
      });
    return providerReply({ content: 'Placed a king bed.' });
  };
  await withFetch(handler, async () => {
    const res = await worker.fetch(
      apiRequest('/api/ask', {
        method: 'POST',
        cookie,
        body: { room: defaultRoom(), message: 'Put a king bed in the room' },
      }),
      env,
    );
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(SECRET));
    const out = JSON.parse(text);
    assert.equal(out.reply, 'Placed a king bed.');
    assert.equal(out.room.items.length, 1);
    assert.equal(out.room.items[0].type, 'bed_king');
    assert.equal(out.steps.length, 1);
    assert.equal(out.trace[out.trace.length - 1].type, 'final');
    assert.equal(out.usage.total_tokens, 30);
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.fireworks.ai/inference/v1/chat/completions');
  assert.equal(calls[0].auth, `Bearer ${SECRET}`);
  assert.equal(calls[0].body.model, 'auto');
  assert.equal(calls[0].body.tools.length, 15);
  assert.equal(calls[1].body.messages.filter((m) => m.role === 'tool').length, 1);
  const sid = await verifySessionToken(env, cookie.slice(cookie.indexOf('=') + 1));
  assert.ok(sid);
  assert.equal(guard.guard.state.globalUsed, 30);
  assert.equal(guard.guard.state.sessions[sid].used, 30);
  assert.equal(guard.guard.state.sessions[sid].requests, 1);
});

test('ask supports image attachments and token estimates count them', async () => {
  const { env, guard } = makeHarness();
  const cookie = await getSession(env);
  let seen = null;
  const image = 'data:image/png;base64,iVBORw0KGgo=';
  await withFetch(
    async (url, init, body) => {
      seen = body;
      return providerReply({ content: 'I see the room.' });
    },
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'Use this plan', image },
        }),
        env,
      );
      assert.equal(res.status, 200);
    },
  );
  const user = seen.messages.find((m) => m.role === 'user');
  assert.ok(Array.isArray(user.content));
  assert.equal(user.content[1].type, 'image_url');
  assert.equal(user.content[1].image_url.url, image);
  assert.equal(guard.guard.state.globalUsed, 15);

  const plain = { model: 'auto', messages: [{ role: 'user', content: 'hi' }], max_tokens: 100 };
  const withImage = {
    model: 'auto',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'hi' },
          { type: 'image_url', image_url: { url: image } },
        ],
      },
    ],
    max_tokens: 100,
  };
  const withTools = {
    ...plain,
    tools: [{ type: 'function', function: { name: 'check_fit', description: 'checks the room' } }],
  };
  assert.ok(estimateTokens(plain) > 0);
  assert.ok(estimateTokens(withImage) >= estimateTokens(plain) + 5000);
  assert.ok(estimateTokens(withTools) > estimateTokens(plain));
});

test('space proxies the model and charges usage', async () => {
  const { env, guard } = makeHarness();
  const cookie = await getSession(env);
  let seen = null;
  await withFetch(
    async (url, init, body) => {
      seen = body;
      return providerReply({
        content: JSON.stringify({
          name: 'Home',
          rooms: [{ template: 'living', name: 'Living room' }],
        }),
      });
    },
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/space', {
          method: 'POST',
          cookie,
          body: { description: 'one living room' },
        }),
        env,
      );
      assert.equal(res.status, 200);
      const out = await res.json();
      assert.equal(out.name, 'Home');
      assert.equal(out.rooms.length, 1);
      assert.equal(out.rooms[0].template, 'living');
    },
  );
  assert.equal(seen.model, 'auto');
  assert.equal(seen.max_tokens, 500);
  assert.equal(guard.guard.state.globalUsed, 15);
});

test('global budget, session budget and per-request limit fail closed', async () => {
  {
    const { env, guard } = makeHarness({
      GLOBAL_TOKEN_LIMIT: '25000',
      SESSION_TOKEN_LIMIT: '100000',
    });
    const cookie = await getSession(env);
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return providerReply(
        { content: 'ok' },
        { prompt_tokens: 19000, completion_tokens: 1000, total_tokens: 20000 },
      );
    };
    await withFetch(handler, async () => {
      const first = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
        env,
      );
      assert.equal(first.status, 200);
      const second = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'again' } }),
        env,
      );
      assert.equal(second.status, 429);
      assert.match((await second.json()).error, /budget/i);
    });
    assert.equal(calls, 1);
    assert.equal(guard.guard.state.globalUsed, 20000);
  }

  {
    const { env, guard } = makeHarness({
      GLOBAL_TOKEN_LIMIT: '1000000',
      SESSION_TOKEN_LIMIT: '20000',
    });
    const cookie = await getSession(env);
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return providerReply(
        { content: 'ok' },
        { prompt_tokens: 14000, completion_tokens: 1000, total_tokens: 15000 },
      );
    };
    await withFetch(handler, async () => {
      const first = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
        env,
      );
      assert.equal(first.status, 200);
      const second = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'again' } }),
        env,
      );
      assert.equal(second.status, 429);
      assert.match((await second.json()).error, /quota/i);
    });
    assert.equal(calls, 1);
    assert.equal(guard.guard.state.globalUsed, 15000);
  }

  {
    const { env, guard } = makeHarness({ REQUEST_TOKEN_LIMIT: '1000' });
    const cookie = await getSession(env);
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return providerReply({ content: 'ok' });
    };
    await withFetch(handler, async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
        env,
      );
      assert.equal(res.status, 429);
      assert.match((await res.json()).error, /per-request/i);
    });
    assert.equal(calls, 0);
    assert.equal(guard.guard.state.globalUsed, 0);
  }
});

test('session quota, session rate and IP rate limits deny excess requests', async () => {
  {
    const { env } = makeHarness({ SESSION_REQUEST_LIMIT: '2', SESSION_RATE_PER_MINUTE: '10' });
    const cookie = await getSession(env);
    let calls = 0;
    await withFetch(
      async () => {
        calls += 1;
        return providerReply({ content: 'ok' });
      },
      async () => {
        for (let i = 0; i < 2; i++) {
          const res = await worker.fetch(
            apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
            env,
          );
          assert.equal(res.status, 200);
        }
        const third = await worker.fetch(
          apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
          env,
        );
        assert.equal(third.status, 429);
        assert.match((await third.json()).error, /request quota/i);
      },
    );
    assert.equal(calls, 2);
  }

  {
    const { env } = makeHarness({ SESSION_REQUEST_LIMIT: '10', SESSION_RATE_PER_MINUTE: '2' });
    const cookie = await getSession(env);
    let calls = 0;
    await withFetch(
      async () => {
        calls += 1;
        return providerReply({ content: 'ok' });
      },
      async () => {
        for (let i = 0; i < 2; i++) {
          const res = await worker.fetch(
            apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
            env,
          );
          assert.equal(res.status, 200);
        }
        const third = await worker.fetch(
          apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
          env,
        );
        assert.equal(third.status, 429);
        assert.match((await third.json()).error, /this session/i);
        assert.ok(Number(third.headers.get('retry-after')) >= 1);
      },
    );
    assert.equal(calls, 2);
  }

  {
    const { env } = makeHarness({ RATE_LIMIT_PER_MINUTE: '2', SESSION_REQUEST_LIMIT: '10' });
    let calls = 0;
    await withFetch(
      async () => {
        calls += 1;
        return providerReply({ content: 'ok' });
      },
      async () => {
        for (let i = 0; i < 2; i++) {
          const cookie = await getSession(env);
          const res = await worker.fetch(
            apiRequest('/api/ask', {
              method: 'POST',
              cookie,
              body: { room: defaultRoom(), message: 'hi' },
              headers: { 'cf-connecting-ip': '203.0.113.9' },
            }),
            env,
          );
          assert.equal(res.status, 200);
        }
        const cookie = await getSession(env);
        const third = await worker.fetch(
          apiRequest('/api/ask', {
            method: 'POST',
            cookie,
            body: { room: defaultRoom(), message: 'hi' },
            headers: { 'cf-connecting-ip': '203.0.113.9' },
          }),
          env,
        );
        assert.equal(third.status, 429);
        assert.match((await third.json()).error, /too many requests/i);
      },
    );
    assert.equal(calls, 2);
  }
});

test('usage guard failures fail closed before any provider call', async () => {
  const { env } = makeHarness({}, { storageFailure: true });
  const cookie = await getSession(env);
  let calls = 0;
  await withFetch(
    async () => {
      calls += 1;
      return providerReply({ content: 'ok' });
    },
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie, body: { room: defaultRoom(), message: 'hi' } }),
        env,
      );
      assert.equal(res.status, 503);
      assert.match((await res.json()).error, /unavailable/i);
    },
  );
  assert.equal(calls, 0);

  const missing = makeHarness().env;
  missing.USAGE_GUARD = undefined;
  const cookie2 = await getSession(missing);
  await withFetch(
    async () => providerReply({ content: 'ok' }),
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', { method: 'POST', cookie: cookie2, body: { room: defaultRoom(), message: 'hi' } }),
        missing,
      );
      assert.equal(res.status, 503);
    },
  );
});

test('agent budget charges main turns, summary fallback and space planning', async () => {
  const provider = { baseUrl: 'https://nexus.example.test/v1', apiKey: 'test-key', model: 'auto' };
  const reserved = [];
  const settled = [];
  const budget = {
    async reserve(payload) {
      const body = JSON.parse(payload);
      const reservation = { id: `r${reserved.length + 1}`, tokens: 100, hasTools: Boolean(body.tools) };
      reserved.push(reservation);
      return reservation;
    },
    async settle(reservation, usage) {
      settled.push({ id: reservation.id, usage });
    },
  };
  let calls = 0;
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls += 1;
    if (body.tools) {
      return providerReply(
        {
          content: null,
          tool_calls: [{ id: `c${calls}`, type: 'function', function: { name: 'check_fit', arguments: '{}' } }],
        },
        { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      );
    }
    return providerReply(
      { content: 'Summary of changes.' },
      { prompt_tokens: 4, completion_tokens: 3, total_tokens: 7 },
    );
  };
  const out = await ask({
    room: defaultRoom(),
    message: 'check the room',
    provider,
    fetchImpl,
    budget,
    maxTurns: 2,
  });
  assert.equal(calls, 3);
  assert.equal(reserved.length, 3);
  assert.equal(reserved[0].hasTools, true);
  assert.equal(reserved[2].hasTools, false);
  assert.equal(settled.length, 3);
  assert.equal(settled[0].usage.total_tokens, 15);
  assert.equal(settled[1].usage.total_tokens, 15);
  assert.equal(settled[2].usage.total_tokens, 7);
  assert.equal(out.reply, 'Summary of changes.');

  const spaceReserved = [];
  const spaceSettled = [];
  const spaceBudget = {
    async reserve(payload) {
      spaceReserved.push(JSON.parse(payload));
      return { id: 'p1', tokens: 100 };
    },
    async settle(reservation, usage) {
      spaceSettled.push({ id: reservation.id, usage });
    },
  };
  const space = await planSpace({
    description: 'one living room',
    provider,
    budget: spaceBudget,
    fetchImpl: async () =>
      providerReply(
        { content: '{"name":"Home","rooms":[{"template":"living","name":"Living room"}]}' },
        { prompt_tokens: 7, completion_tokens: 3, total_tokens: 10 },
      ),
  });
  assert.equal(space.name, 'Home');
  assert.equal(spaceReserved.length, 1);
  assert.equal(spaceReserved[0].max_tokens, 500);
  assert.equal(spaceSettled.length, 1);
  assert.equal(spaceSettled[0].usage.total_tokens, 10);
});

test('agent budget denial stops provider calls and skips denied summaries', async () => {
  const provider = { baseUrl: 'https://nexus.example.test/v1', apiKey: 'test-key', model: 'auto' };
  let calls = 0;
  const deny = {
    async reserve() {
      throw new AgentError('Budget reached.', 429);
    },
    async settle() {},
  };
  await assert.rejects(
    () =>
      ask({
        room: defaultRoom(),
        message: 'hi',
        provider,
        budget: deny,
        fetchImpl: async () => {
          calls += 1;
          return providerReply({ content: 'should not run' });
        },
      }),
    (e) => e instanceof AgentError && e.status === 429,
  );
  await assert.rejects(
    () =>
      planSpace({
        description: 'one living room',
        provider,
        budget: deny,
        fetchImpl: async () => {
          calls += 1;
          return providerReply({ content: '{}' });
        },
      }),
    (e) => e instanceof AgentError && e.status === 429,
  );
  assert.equal(calls, 0);

  let summaryCalls = 0;
  const mainOnly = {
    async reserve() {
      if (summaryCalls === 0) return { id: 'r1', tokens: 100 };
      throw new AgentError('Budget reached.', 429);
    },
    async settle() {},
  };
  const out = await ask({
    room: defaultRoom(),
    message: 'check',
    provider,
    budget: mainOnly,
    maxTurns: 1,
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      summaryCalls += 1;
      if (body.tools)
        return providerReply({
          content: null,
          tool_calls: [{ id: 'c1', type: 'function', function: { name: 'check_fit', arguments: '{}' } }],
        });
      throw new Error('summary must not call provider');
    },
  });
  assert.equal(summaryCalls, 1);
  assert.match(out.reply, /Done|error/);
});

test('agent budget settles a failed summary fallback', async () => {
  const provider = { baseUrl: 'https://nexus.example.test/v1', apiKey: 'test-key', model: 'auto' };
  const settled = [];
  let reservations = 0;
  const budget = {
    async reserve() {
      reservations += 1;
      return { id: `r${reservations}`, tokens: 100 };
    },
    async settle(reservation, usage) {
      settled.push({ id: reservation.id, usage });
    },
  };
  let calls = 0;
  const out = await ask({
    room: defaultRoom(),
    message: 'check',
    provider,
    budget,
    maxTurns: 1,
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      calls += 1;
      if (body.tools)
        return providerReply({
          content: null,
          tool_calls: [{ id: 'c1', type: 'function', function: { name: 'check_fit', arguments: '{}' } }],
        });
      throw new Error('summary offline');
    },
  });
  assert.equal(calls, 2);
  assert.deepEqual(settled, [
    { id: 'r1', usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } },
    { id: 'r2', usage: null },
  ]);
  assert.match(out.reply, /Done|error/);
});

test('provider quota errors offer visitor BYOK while transient rate limits do not', async () => {
  const { env } = makeHarness();
  const cookie = await getSession(env);
  await withFetch(
    async () => new Response(JSON.stringify({ message: 'Insufficient credits on this account.' }), { status: 402 }),
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'add a chair' },
        }),
        env,
      );
      assert.equal(res.status, 503);
      const text = await res.text();
      assert.ok(!text.includes(SECRET));
      const body = JSON.parse(text);
      assert.equal(body.code, 'provider_quota');
      assert.match(body.error, /shared Fitwright AI budget is out of credits/i);
      assert.match(body.error, /own Fireworks key|try again later/i);
      assert.ok(body.byok && body.byok.grant);
      assert.equal(body.byok.expiresInSeconds, 600);
      const sid = await verifySessionToken(env, cookie.slice(cookie.indexOf('=') + 1));
      assert.ok(await verifyByokGrant(env, body.byok.grant, sid));
      assert.equal(await verifyByokGrant(env, body.byok.grant, 'other-session'), false);
    },
  );
  await withFetch(
    async () =>
      new Response(JSON.stringify({ message: 'Rate limit exceeded for requests per minute.' }), { status: 429 }),
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'add a chair' },
        }),
        env,
      );
      assert.equal(res.status, 429);
      const body = await res.json();
      assert.equal(body.code, 'provider_rate_limited');
      assert.match(body.error, /rate limiting/i);
      assert.equal(body.byok, undefined);
    },
  );
});

test('visitor BYOK retries only with a grant, uses the fixed endpoint and skips token budget', async () => {
  const { env, guard } = makeHarness();
  const cookie = await getSession(env);
  const sid = await verifySessionToken(env, cookie.slice(cookie.indexOf('=') + 1));
  const visitorKey = 'fw_visitor_secret_key';
  let grant = '';
  await withFetch(
    async () => new Response(JSON.stringify({ message: 'Account quota exhausted.' }), { status: 402 }),
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'add a chair' },
        }),
        env,
      );
      assert.equal(res.status, 503);
      const body = await res.json();
      grant = body.byok ? body.byok.grant : '';
      assert.ok(grant);
    },
  );
  assert.ok(grant);
  const usedBefore = guard.guard.state.globalUsed;
  assert.ok(usedBefore > 0);

  const calls = [];
  const handler = async (url, init, body) => {
    calls.push({ url, auth: init.headers.Authorization, body });
    return providerReply({ content: 'Placed the chair.' });
  };

  await withFetch(handler, async () => {
    const missingGrant = await worker.fetch(
      apiRequest('/api/ask', {
        method: 'POST',
        cookie,
        body: { room: defaultRoom(), message: 'add a chair' },
        headers: { 'X-Fitwright-Byok-Key': visitorKey },
      }),
      env,
    );
    assert.equal(missingGrant.status, 403);
    assert.equal(calls.length, 0);

    const invalidKey = await worker.fetch(
      apiRequest('/api/ask', {
        method: 'POST',
        cookie,
        body: { room: defaultRoom(), message: 'add a chair' },
        headers: { 'X-Fitwright-Byok-Key': 'x'.repeat(5000), 'X-Fitwright-Byok-Grant': grant },
      }),
      env,
    );
    assert.equal(invalidKey.status, 400);
    assert.equal(calls.length, 0);

    const res = await worker.fetch(
      apiRequest('/api/ask', {
        method: 'POST',
        cookie,
        body: { room: defaultRoom(), message: 'add a chair' },
        headers: { 'X-Fitwright-Byok-Key': visitorKey, 'X-Fitwright-Byok-Grant': grant },
      }),
      env,
    );
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(visitorKey));
    assert.ok(!text.includes(SECRET));
    const out = JSON.parse(text);
    assert.equal(out.reply, 'Placed the chair.');
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.fireworks.ai/inference/v1/chat/completions');
  assert.equal(calls[0].auth, `Bearer ${visitorKey}`);
  assert.equal(calls[0].body.model, 'auto');
  assert.equal(guard.guard.state.globalUsed, usedBefore);
  assert.equal(guard.guard.state.sessions[sid].used, usedBefore);
  assert.ok(guard.guard.state.sessions[sid].requests >= 2);
});

test('manual BYOK grant is same-origin, session-bound and enables visitor key use', async () => {
  const { env, guard } = makeHarness();
  const cookie = await getSession(env);
  const sid = await verifySessionToken(env, cookie.slice(cookie.indexOf('=') + 1));
  const cross = await worker.fetch(
    apiRequest('/api/byok/grant', {
      method: 'POST',
      cookie,
      body: {},
      origin: 'https://evil.example',
    }),
    env,
  );
  assert.equal(cross.status, 403);
  const missingOrigin = await worker.fetch(
    apiRequest('/api/byok/grant', { method: 'POST', cookie, body: {}, origin: '' }),
    env,
  );
  assert.equal(missingOrigin.status, 403);
  const noSession = await worker.fetch(
    apiRequest('/api/byok/grant', { method: 'POST', body: {} }),
    env,
  );
  assert.equal(noSession.status, 401);
  const get = await worker.fetch(apiRequest('/api/byok/grant', { cookie }), env);
  assert.equal(get.status, 405);
  const nonJson = await worker.fetch(
    apiRequest('/api/byok/grant', {
      method: 'POST',
      cookie,
      body: '{}',
      headers: { 'Content-Type': 'text/plain' },
    }),
    env,
  );
  assert.equal(nonJson.status, 415);

  const res = await worker.fetch(
    apiRequest('/api/byok/grant', { method: 'POST', cookie, body: {} }),
    env,
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.grant);
  assert.equal(body.expiresInSeconds, 86400);
  assert.ok(await verifyByokGrant(env, body.grant, sid));
  assert.equal(await verifyByokGrant(env, body.grant, 'other-session'), false);

  const otherCookie = await getSession(env);
  const otherAsk = await worker.fetch(
    apiRequest('/api/ask', {
      method: 'POST',
      cookie: otherCookie,
      body: { room: defaultRoom(), message: 'hello' },
      headers: { 'X-Fitwright-Byok-Key': 'fw_manual_key', 'X-Fitwright-Byok-Grant': body.grant },
    }),
    env,
  );
  assert.equal(otherAsk.status, 403);

  const calls = [];
  await withFetch(
    async (url, init, requestBody) => {
      calls.push({ url, auth: init.headers.Authorization, body: requestBody });
      return providerReply({ content: 'Done with your key.' });
    },
    async () => {
      const askRes = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'hello' },
          headers: { 'X-Fitwright-Byok-Key': 'fw_manual_key', 'X-Fitwright-Byok-Grant': body.grant },
        }),
        env,
      );
      assert.equal(askRes.status, 200);
      const text = await askRes.text();
      assert.ok(!text.includes('fw_manual_key'));
      assert.ok(!text.includes(SECRET));
      assert.equal(JSON.parse(text).reply, 'Done with your key.');
    },
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.fireworks.ai/inference/v1/chat/completions');
  assert.equal(calls[0].auth, 'Bearer fw_manual_key');
  assert.equal(calls[0].body.model, 'auto');
  assert.equal(guard.guard.state.globalUsed, 0);
  assert.equal(guard.guard.state.sessions[sid].used, 0);

  await withFetch(
    async () => new Response(JSON.stringify({ message: 'Account quota exhausted.' }), { status: 402 }),
    async () => {
      const quotaRes = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'hello again' },
          headers: { 'X-Fitwright-Byok-Key': 'fw_manual_key', 'X-Fitwright-Byok-Grant': body.grant },
        }),
        env,
      );
      assert.equal(quotaRes.status, 503);
      const quotaBody = await quotaRes.json();
      assert.equal(quotaBody.code, 'provider_quota');
      assert.match(quotaBody.error, /open Settings to forget it/i);
      assert.equal(quotaBody.byok, undefined);
    },
  );
});

test('shared hosted provider uses manual redirects', async () => {
  const { env } = makeHarness();
  const cookie = await getSession(env);
  let seen = null;
  await withFetch(
    async (url, init) => {
      seen = { url, init };
      return providerReply({ content: 'Shared done.' });
    },
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: { room: defaultRoom(), message: 'hello' },
        }),
        env,
      );
      assert.equal(res.status, 200);
    },
  );
  assert.equal(seen.init.redirect, 'manual');
});

test('hosted custom provider requires a visitor key, manual redirects and skips shared budget', async () => {
  const { env, guard } = makeHarness();
  const cookie = await getSession(env);
  const sid = await verifySessionToken(env, cookie.slice(cookie.indexOf('=') + 1));
  const grantRes = await worker.fetch(
    apiRequest('/api/byok/grant', { method: 'POST', cookie, body: {} }),
    env,
  );
  assert.equal(grantRes.status, 200);
  const { grant } = await grantRes.json();
  const visitorKey = 'sk_visitor_custom_key';
  const calls = [];
  const handler = async (url, init, body) => {
    calls.push({ url, init, auth: init.headers.Authorization, body });
    return providerReply({ content: 'Custom done.' });
  };
  await withFetch(handler, async () => {
    const noKey = await worker.fetch(
      apiRequest('/api/ask', {
        method: 'POST',
        cookie,
        body: {
          room: defaultRoom(),
          message: 'hello',
          byok: { mode: 'openai-compatible', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
        },
      }),
      env,
    );
    assert.equal(noKey.status, 400);
    assert.match((await noKey.json()).error, /API key/);
    assert.equal(calls.length, 0);

    for (const baseUrl of [
      'https://127.0.0.1/v1',
      'https://10.0.0.8/v1',
      'http://api.openai.com/v1',
      'https://metadata.google.internal/v1',
      'https://api.example.test/v1',
      'https://user:pass@api.openai.com/v1',
    ]) {
      const invalid = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: {
            room: defaultRoom(),
            message: 'hello',
            byok: { mode: 'openai-compatible', baseUrl, model: 'gpt-4o-mini' },
          },
          headers: { 'X-Fitwright-Byok-Key': visitorKey, 'X-Fitwright-Byok-Grant': grant },
        }),
        env,
      );
      assert.equal(invalid.status, 400, baseUrl);
      assert.match((await invalid.json()).error, /public HTTPS/);
      assert.equal(calls.length, 0);
    }

    const res = await worker.fetch(
      apiRequest('/api/ask', {
        method: 'POST',
        cookie,
        body: {
          room: defaultRoom(),
          message: 'hello',
          byok: {
            mode: 'openai-compatible',
            baseUrl: 'https://api.openai.com/v1/',
            model: 'gpt-4o-mini',
          },
        },
        headers: { 'X-Fitwright-Byok-Key': visitorKey, 'X-Fitwright-Byok-Grant': grant },
      }),
      env,
    );
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(visitorKey));
    assert.ok(!text.includes(SECRET));
    assert.equal(JSON.parse(text).reply, 'Custom done.');
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(calls[0].auth, `Bearer ${visitorKey}`);
  assert.equal(calls[0].body.model, 'gpt-4o-mini');
  assert.equal(calls[0].init.redirect, 'manual');
  assert.equal(guard.guard.state.globalUsed, 0);
  assert.equal(guard.guard.state.sessions[sid].used, 0);
});

test('hosted Fireworks mode ignores client endpoint and model', async () => {
  const { env } = makeHarness();
  const cookie = await getSession(env);
  const grantRes = await worker.fetch(
    apiRequest('/api/byok/grant', { method: 'POST', cookie, body: {} }),
    env,
  );
  const { grant } = await grantRes.json();
  const visitorKey = 'fw_visitor_fixed_key';
  const calls = [];
  await withFetch(
    async (url, init, body) => {
      calls.push({ url, init, auth: init.headers.Authorization, body });
      return providerReply({ content: 'Fixed done.' });
    },
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: {
            room: defaultRoom(),
            message: 'hello',
            byok: { mode: 'fireworks', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
          },
          headers: { 'X-Fitwright-Byok-Key': visitorKey, 'X-Fitwright-Byok-Grant': grant },
        }),
        env,
      );
      assert.equal(res.status, 200);
    },
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.fireworks.ai/inference/v1/chat/completions');
  assert.equal(calls[0].auth, `Bearer ${visitorKey}`);
  assert.equal(calls[0].body.model, 'auto');
  assert.equal(calls[0].init.redirect, 'manual');
});

test('provider redirects become 502 without following or leaking keys', async () => {
  const { env } = makeHarness();
  const cookie = await getSession(env);
  const grantRes = await worker.fetch(
    apiRequest('/api/byok/grant', { method: 'POST', cookie, body: {} }),
    env,
  );
  const { grant } = await grantRes.json();
  const visitorKey = 'sk_visitor_redirect_key';
  const calls = [];
  await withFetch(
    async (url, init) => {
      calls.push({ url, init });
      return new Response(null, {
        status: 302,
        headers: { Location: 'https://evil.example/collect' },
      });
    },
    async () => {
      const res = await worker.fetch(
        apiRequest('/api/ask', {
          method: 'POST',
          cookie,
          body: {
            room: defaultRoom(),
            message: 'hello',
            byok: { mode: 'openai-compatible', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
          },
          headers: { 'X-Fitwright-Byok-Key': visitorKey, 'X-Fitwright-Byok-Grant': grant },
        }),
        env,
      );
      assert.equal(res.status, 502);
      const text = await res.text();
      assert.match(text, /redirect/i);
      assert.ok(!text.includes(visitorKey));
      assert.ok(!text.includes(SECRET));
    },
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.redirect, 'manual');
});

test('provider error classification separates quota, transient limits and generic failures', async () => {
  const provider = { baseUrl: 'https://nexus.example.test/v1', apiKey: 'test-key', model: 'auto' };
  const call = async (status, message) => {
    try {
      await ask({
        room: defaultRoom(),
        message: 'check',
        provider,
        maxTurns: 1,
        fetchImpl: async () => new Response(JSON.stringify({ message }), { status }),
      });
      assert.fail('expected an error');
    } catch (e) {
      assert.ok(e instanceof AgentError);
      return e;
    }
  };
  const quota = await call(402, 'Payment required');
  assert.equal(quota.status, 503);
  assert.equal(quota.code, 'provider_quota');
  assert.doesNotMatch(quota.message, /test-key/);
  const rate = await call(429, 'Rate limit exceeded');
  assert.equal(rate.status, 429);
  assert.equal(rate.code, 'provider_rate_limited');
  const generic = await call(403, 'Nexus Auto is only available on Nexus.');
  assert.equal(generic.status, 502);
  assert.equal(generic.code, undefined);
  assert.equal(generic.message, 'The model request failed. Try again.');
});

test('limits parse overrides and reject invalid values', () => {
  const limits = readLimits({
    GLOBAL_TOKEN_LIMIT: '123',
    SESSION_REQUEST_LIMIT: '7',
    RATE_LIMIT_PER_MINUTE: 'bad',
  });
  assert.equal(limits.globalTokenLimit, 123);
  assert.equal(limits.sessionRequestLimit, 7);
  assert.equal(limits.rateLimitPerMinute, 20);
  assert.equal(limits.sessionTtlSeconds, 86400);
});

test('staged assets include browser modules and exclude server-only files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'fitwright-assets-'));
  try {
    const { files } = await stageAssets(dir);
    const names = new Set(files);
    for (const name of [
      'index.html',
      'app.js',
      'styles.css',
      'planner3d.js',
      'planner/config.js',
      'planner/settings.js',
      'src/geometry.js',
      'src/tools.js',
      'src/space.js',
      'src/templates.js',
      'src/plan-core.js',
      'src/chat-core.js',
      'src/provider-url.js',
    ])
      assert.ok(names.has(name), name);
    for (const name of [
      'src/agent.js',
      'src/provider.js',
      'src/provider-store.js',
      'src/keychain.js',
      'src/errors.js',
      'src/worker.mjs',
      'src/csp.js',
      'planner-board.html',
      'planner/byok.js',
      'README.md',
    ])
      assert.ok(!names.has(name), name);
    assert.equal((await readdir(dir)).includes('src'), true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('unified provider settings dialog is the only provider dialog', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.equal((html.match(/id="providerSettings"/g) || []).length, 1);
  assert.equal((html.match(/id="wizard"/g) || []).length, 1);
  assert.doesNotMatch(html, /id="byokDialog"|id="settings"/);
  for (const id of [
    'settingsBtn',
    'messengerSettings',
    'chatOfflineSetup',
    'wizardOfflineSetup',
    'settingsCustom',
    'settingsBaseUrl',
    'settingsModel',
    'settingsApiKey',
    'settingsTest',
    'settingsClear',
  ])
    assert.match(html, new RegExp(`id="${id}"`), id);
  const settings = await readFile(new URL('../public/planner/settings.js', import.meta.url), 'utf8');
  assert.doesNotMatch(settings, /localStorage|sessionStorage/);
});
