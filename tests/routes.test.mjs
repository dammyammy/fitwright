import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Readable } from 'node:stream';
import { handleApi, isLoopback, json, localAddress, readBody } from '../src/routes.js';
import { AgentError } from '../src/agent.js';
import { defaultRoom } from '../src/geometry.js';

function mockReq({
  method = 'GET',
  url = '/api/health',
  body = '',
  remoteAddress = '127.0.0.1',
  headers = {},
} = {}) {
  const req = Readable.from(body === '' ? [] : [Buffer.from(body)]);
  req.method = method;
  req.url = url;
  req.headers = { ...headers };
  if (body !== '' && !('content-length' in req.headers))
    req.headers['content-length'] = String(Buffer.byteLength(body));
  if (body !== '' && !('content-type' in req.headers))
    req.headers['content-type'] = 'application/json';
  req.socket = { remoteAddress };
  return req;
}

function mockRes() {
  return {
    status: 0,
    headers: null,
    body: '',
    writeHead(status, headers) {
      this.status = status;
      this.headers = headers;
    },
    end(text) {
      this.body = text;
    },
    get json() {
      return JSON.parse(this.body);
    },
  };
}

async function callApi(options) {
  const req = mockReq(options);
  const res = mockRes();
  const url = new URL(options.url || '/api/health', 'http://127.0.0.1');
  try {
    const handled = await handleApi(req, res, url);
    return { handled, res };
  } catch (e) {
    if (e instanceof AgentError) {
      json(res, e.status, { error: e.message });
      return { handled: true, res };
    }
    throw e;
  }
}

test('isLoopback and localAddress recognise local clients only', () => {
  assert.equal(isLoopback('127.0.0.1'), true);
  assert.equal(isLoopback('::1'), true);
  assert.equal(isLoopback('localhost'), true);
  assert.equal(isLoopback('10.0.0.2'), false);
  assert.equal(isLoopback(''), false);
  assert.equal(localAddress({ socket: { remoteAddress: '::ffff:127.0.0.1' } }), '127.0.0.1');
  assert.equal(localAddress({ socket: {} }), '');
});

test('readBody rejects oversized and invalid JSON bodies', async () => {
  await assert.rejects(
    readBody(mockReq({ method: 'POST', body: '{}', headers: { 'content-length': '999999' } }), 10),
    (e) => e instanceof AgentError && e.status === 413,
  );
  await assert.rejects(
    readBody(mockReq({ method: 'POST', body: '{not json' })),
    (e) => e instanceof AgentError && e.status === 400 && /not valid JSON/.test(e.message),
  );
  assert.deepEqual(await readBody(mockReq({ method: 'POST', body: '{"a":1}' })), { a: 1 });
  assert.deepEqual(await readBody(mockReq({ method: 'POST', body: '' })), {});
});

test('json sets no-store and nosniff headers', () => {
  const res = mockRes();
  json(res, 200, { ok: true });
  assert.equal(res.status, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(res.headers['X-Frame-Options'], 'DENY');
  assert.equal(res.headers['Referrer-Policy'], 'no-referrer');
  assert.equal(res.headers['Content-Security-Policy'], "frame-ancestors 'none'");
  assert.deepEqual(res.json, { ok: true });
});

test('POST routes reject cross-site, cross-origin and non-JSON requests', async () => {
  const room = defaultRoom();
  const spotBody = JSON.stringify({ room, id: 'x' });
  const crossSite = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { 'sec-fetch-site': 'cross-site' },
  });
  assert.equal(crossSite.res.status, 403);
  assert.match(crossSite.res.json.error, /Cross-site/);

  const crossOrigin = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: '127.0.0.1:8114', origin: 'http://evil.test' },
  });
  assert.equal(crossOrigin.res.status, 403);

  const sameOrigin = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: '127.0.0.1:8114', origin: 'http://127.0.0.1:8114', 'sec-fetch-site': 'same-origin' },
  });
  assert.equal(sameOrigin.res.status, 404);

  const plain = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { 'content-type': 'text/plain' },
  });
  assert.equal(plain.res.status, 415);
  assert.match(plain.res.json.error, /application\/json/);

  const missingType = await callApi({ method: 'POST', url: '/api/ask', body: '' });
  assert.equal(missingType.res.status, 415);

  const spotRemote = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    remoteAddress: '10.0.0.9',
  });
  assert.equal(spotRemote.res.status, 403);
  assert.match(spotRemote.res.json.error, /localhost/);
});

test('GET /api/health returns ok', async () => {
  const { handled, res } = await callApi({ url: '/api/health' });
  assert.equal(handled, true);
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, { ok: true });
});

test('GET /api/config lists the catalogue and TV sizes', async () => {
  const { handled, res } = await callApi({ url: '/api/config' });
  assert.equal(handled, true);
  assert.equal(res.status, 200);
  const body = res.json;
  assert.ok(body.provider === 'nexus' || body.provider === 'none');
  assert.equal(typeof body.model, 'string');
  assert.ok(body.catalogue.some((c) => c.type === 'sofa'));
  assert.ok(
    body.catalogue.every(
      (c) => c.label && c.d > 0 && (c.type === 'tv' ? c.screen_inches > 0 : c.w > 0 && c.h > 0),
    ),
  );
  assert.ok(body.tvSizes.some((t) => t.inches === 55 && t.w > 0));
});

test('POST /api/ask refuses non-loopback clients with 403 before reading the body', async () => {
  const { handled, res } = await callApi({
    method: 'POST',
    url: '/api/ask',
    body: '{"message":"hi"}',
    remoteAddress: '192.168.1.20',
  });
  assert.equal(handled, true);
  assert.equal(res.status, 403);
  assert.match(res.json.error, /localhost/);
});

test('POST /api/ask rejects oversized bodies with 413 and bad JSON with 400', async () => {
  const big = await callApi({
    method: 'POST',
    url: '/api/ask',
    body: '{}',
    headers: { 'content-length': String(9 * 1024 * 1024) },
  });
  assert.equal(big.res.status, 413);
  assert.match(big.res.json.error, /too large/);

  const bad = await callApi({ method: 'POST', url: '/api/ask', body: '{oops' });
  assert.equal(bad.res.status, 400);
  assert.match(bad.res.json.error, /not valid JSON/);
});

test('POST /api/spot returns 404 for an unknown item and moves a known one', async () => {
  const room = defaultRoom();
  const missing = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: JSON.stringify({ room, id: 'no-such-item' }),
  });
  assert.equal(missing.handled, true);
  assert.equal(missing.res.status, 404);
  assert.match(missing.res.json.error, /No item/);

  room.items.push({
    id: 'sofa1',
    type: 'sofa',
    x: 100,
    y: 100,
    w: 200,
    d: 90,
    h: 85,
    rot: 0,
    color: '#8d9091',
  });
  const found = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: JSON.stringify({ room, id: 'sofa1' }),
  });
  assert.equal(found.res.status, 200);
  assert.equal(found.res.json.found, true);
  assert.ok(found.res.json.room.items.some((i) => i.id === 'sofa1'));
});

test('unknown API paths fall through to the caller', async () => {
  const { handled } = await callApi({ url: '/api/nope' });
  assert.equal(handled, false);
  const wrongMethod = await callApi({ method: 'GET', url: '/api/ask' });
  assert.equal(wrongMethod.handled, false);
});

test('POST /api/space refuses non-loopback clients and rejects bad input', async () => {
  const remote = await callApi({
    method: 'POST',
    url: '/api/space',
    body: '{"description":"A flat"}',
    remoteAddress: '10.0.0.9',
  });
  assert.equal(remote.res.status, 403);
  assert.match(remote.res.json.error, /localhost/);

  const bad = await callApi({ method: 'POST', url: '/api/space', body: '{oops' });
  assert.equal(bad.res.status, 400);

  const missing = await callApi({ method: 'POST', url: '/api/space', body: '{}' });
  assert.equal(missing.res.status, 400);
  assert.match(missing.res.json.error, /Describe/);

  const tooLong = await callApi({
    method: 'POST',
    url: '/api/space',
    body: JSON.stringify({ description: 'x'.repeat(700) }),
  });
  assert.equal(tooLong.res.status, 400);
  assert.match(tooLong.res.json.error, /too long/);
});

test('POST /api/space returns 503 when no provider is configured', async () => {
  const saved = {
    NEXUS_BASE_URL: process.env.NEXUS_BASE_URL,
    NEXUS_API_KEY: process.env.NEXUS_API_KEY,
    CLIPROXY_URL: process.env.CLIPROXY_URL,
    CLIPROXY_API_KEY: process.env.CLIPROXY_API_KEY,
  };
  delete process.env.NEXUS_BASE_URL;
  delete process.env.NEXUS_API_KEY;
  delete process.env.CLIPROXY_URL;
  delete process.env.CLIPROXY_API_KEY;
  try {
    const { res } = await callApi({
      method: 'POST',
      url: '/api/space',
      body: JSON.stringify({ description: 'A small flat' }),
    });
    assert.equal(res.status, 503);
    assert.match(res.json.error, /not configured/);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
