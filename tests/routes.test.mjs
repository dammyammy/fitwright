import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Readable } from 'node:stream';
import { request as httpRequest } from 'node:http';
import {
  CSP,
  handleApi,
  isJson,
  isLoopback,
  json,
  localAddress,
  readBody,
  sessionToken,
  trustedHost,
} from '../src/routes.js';
import { AgentError } from '../src/agent.js';
import { defaultRoom } from '../src/geometry.js';
import { server } from '../src/server.mjs';
import { createMemoryKeychain } from '../src/keychain.js';
import { resetKeychainBackend, setKeychainBackend } from '../src/provider-store.js';

const SESSION = `fitwright_session=${sessionToken()}`;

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
  req.headers = { host: '127.0.0.1:4321', ...headers };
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
    once() {
      return this;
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

test('trustedHost pins the request authority to loopback hosts', () => {
  const host = (value) => ({ headers: { host: value } });
  for (const ok of ['127.0.0.1:4321', '127.0.0.1', 'localhost', 'LOCALHOST:80', '[::1]', '[::1]:4321'])
    assert.equal(trustedHost(host(ok)), true, ok);
  for (const bad of [
    '',
    undefined,
    'evil.test:4321',
    '127.0.0.1.evil.test',
    '127.0.0.1:99999',
    '127.0.0.1:abc',
    '127.0.0.1:',
    '127.0.0.1:1:2',
    '[::1',
    '[::1]x',
    '::1:4321',
    'localhost@evil.test',
  ])
    assert.equal(trustedHost(host(bad)), false, String(bad));
});

test('isJson matches the parsed media type exactly', () => {
  const type = (value) => ({ headers: { 'content-type': value } });
  assert.equal(isJson(type('application/json')), true);
  assert.equal(isJson(type('Application/JSON; charset=utf-8')), true);
  assert.equal(isJson(type('application/json;charset=utf-8')), true);
  assert.equal(isJson(type('application/jsonp')), false);
  assert.equal(isJson(type('application/json-patch+json')), false);
  assert.equal(isJson(type('text/plain')), false);
  assert.equal(isJson(type('')), false);
});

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
  assert.equal(res.headers['Content-Security-Policy'], CSP);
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

  const missingType = await callApi({ method: 'POST', url: '/api/spot', body: '' });
  assert.equal(missingType.res.status, 415);

  const spotRemote = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    remoteAddress: '10.0.0.9',
  });
  assert.equal(spotRemote.res.status, 403);
  assert.match(spotRemote.res.json.error, /localhost/);

  const evilHost = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: 'evil.test:4321', origin: 'http://evil.test:4321' },
  });
  assert.equal(evilHost.res.status, 403);
  assert.match(evilHost.res.json.error, /loopback host/);

  const missingHost = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: '' },
  });
  assert.equal(missingHost.res.status, 403);
  assert.match(missingHost.res.json.error, /loopback host/);

  const badPort = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: '127.0.0.1:99999' },
  });
  assert.equal(badPort.res.status, 403);

  const localhost = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: 'localhost:4321' },
  });
  assert.equal(localhost.res.status, 404);

  const ipv6 = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: spotBody,
    headers: { host: '[::1]:4321' },
  });
  assert.equal(ipv6.res.status, 404);
});

test('GET routes also reject untrusted hosts', async () => {
  const health = await callApi({ url: '/api/health', headers: { host: 'evil.test:4321' } });
  assert.equal(health.handled, true);
  assert.equal(health.res.status, 403);
  assert.match(health.res.json.error, /loopback host/);
  const spot = await callApi({ method: 'POST', url: '/api/spot', headers: { host: 'evil.test:4321' } });
  assert.equal(spot.res.status, 403);
});

test('GET /api/health returns ok', async () => {
  const { handled, res } = await callApi({ url: '/api/health' });
  assert.equal(handled, true);
  assert.equal(res.status, 200);
  assert.deepEqual(res.json, { ok: true });
});

test('config and chat routes require the session cookie', async () => {
  for (const [method, url, body] of [
    ['GET', '/api/config', ''],
    ['POST', '/api/config', '{"baseUrl":"https://api.example.test/v1","apiKey":"k"}'],
    ['DELETE', '/api/config', '{}'],
    ['POST', '/api/config/test', '{"baseUrl":"https://api.example.test/v1","apiKey":"k"}'],
    ['POST', '/api/ask', '{"message":"hi"}'],
    ['POST', '/api/space', '{"description":"A flat"}'],
  ]) {
    const { handled, res } = await callApi({ method, url, body });
    assert.equal(handled, true, `${method} ${url}`);
    assert.equal(res.status, 401, `${method} ${url}`);
  }
});

test('config routes save to the keychain, redact the key and remove it', async () => {
  const keychain = createMemoryKeychain();
  setKeychainBackend(keychain);
  try {
    const empty = await callApi({ url: '/api/config', headers: { cookie: SESSION } });
    assert.equal(empty.res.status, 200);
    assert.equal(empty.res.json.configured, false);
    assert.equal(empty.res.json.source, 'none');
    assert.equal('apiKey' in empty.res.json, false);

    const saved = await callApi({
      method: 'POST',
      url: '/api/config',
      body: JSON.stringify({
        baseUrl: 'https://api.example.test/v1/',
        apiKey: 'secret-key',
        model: 'auto',
      }),
      headers: { cookie: SESSION },
    });
    assert.equal(saved.res.status, 200);
    assert.equal(saved.res.json.configured, true);
    assert.equal(saved.res.json.source, 'keychain');
    assert.equal(saved.res.json.keySet, true);
    assert.equal(saved.res.json.baseUrl, 'https://api.example.test/v1');
    assert.equal(JSON.stringify(saved.res.json).includes('secret-key'), false);
    assert.ok(keychain.calls.some((c) => c.op === 'write' && c.value.includes('secret-key')));

    const status = await callApi({ url: '/api/config', headers: { cookie: SESSION } });
    assert.equal(status.res.json.configured, true);
    assert.equal(JSON.stringify(status.res.json).includes('secret-key'), false);

    const kept = await callApi({
      method: 'POST',
      url: '/api/config',
      body: JSON.stringify({ baseUrl: 'https://api.example.test/v1', apiKey: '', model: 'auto-test' }),
      headers: { cookie: SESSION },
    });
    assert.equal(kept.res.status, 200);
    assert.equal(kept.res.json.model, 'auto-test');

    const changed = await callApi({
      method: 'POST',
      url: '/api/config',
      body: JSON.stringify({ baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' }),
      headers: { cookie: SESSION },
    });
    assert.equal(changed.res.status, 400);
    assert.match(changed.res.json.error, /API key/);
    assert.equal(changed.res.body.includes('secret-key'), false);
    const still = await callApi({ url: '/api/config', headers: { cookie: SESSION } });
    assert.equal(still.res.json.baseUrl, 'https://api.example.test/v1');

    const removed = await callApi({
      method: 'DELETE',
      url: '/api/config',
      headers: { cookie: SESSION, 'content-type': 'application/json' },
    });
    assert.equal(removed.res.status, 200);
    assert.equal(removed.res.json.configured, false);
    const after = await callApi({ url: '/api/config', headers: { cookie: SESSION } });
    assert.equal(after.res.json.configured, false);
  } finally {
    resetKeychainBackend();
  }
});

test('local mode keeps supporting http and local-network custom providers', async () => {
  setKeychainBackend(createMemoryKeychain());
  try {
    for (const baseUrl of [
      'http://127.0.0.1:9000/v1',
      'http://localhost:11434/v1',
      'https://192.168.1.20/v1',
      'https://api.openai.com/v1',
    ]) {
      const saved = await callApi({
        method: 'POST',
        url: '/api/config',
        body: JSON.stringify({ baseUrl, apiKey: 'local-key', model: 'local-model' }),
        headers: { cookie: SESSION },
      });
      assert.equal(saved.res.status, 200, baseUrl);
      assert.equal(saved.res.json.configured, true, baseUrl);
      assert.equal(saved.res.json.baseUrl, baseUrl);
      assert.equal(saved.res.body.includes('local-key'), false);
    }
  } finally {
    resetKeychainBackend();
  }
});

test('config validation errors and keychain failures stay sanitized', async () => {
  setKeychainBackend(createMemoryKeychain());
  try {
    const bad = await callApi({
      method: 'POST',
      url: '/api/config',
      body: JSON.stringify({ baseUrl: 'ftp://api.example.test/v1', apiKey: 'secret-key' }),
      headers: { cookie: SESSION },
    });
    assert.equal(bad.res.status, 400);
    assert.equal(bad.res.body.includes('secret-key'), false);
  } finally {
    resetKeychainBackend();
  }
  setKeychainBackend({
    name: 'broken',
    async read() {
      throw new Error('keyring locked');
    },
    async write() {
      throw new Error('keyring locked');
    },
    async remove() {
      throw new Error('keyring locked');
    },
  });
  try {
    const status = await callApi({ url: '/api/config', headers: { cookie: SESSION } });
    assert.equal(status.res.status, 200);
    assert.equal(status.res.json.configured, false);
    assert.equal(status.res.json.available, false);
    const saved = await callApi({
      method: 'POST',
      url: '/api/config',
      body: JSON.stringify({ baseUrl: 'https://api.example.test/v1', apiKey: 'secret-key' }),
      headers: { cookie: SESSION },
    });
    assert.equal(saved.res.status, 503);
    assert.match(saved.res.json.error, /keyring locked/);
  } finally {
    resetKeychainBackend();
  }
});

test('POST /api/ask requires a stored provider and caps the body size', async () => {
  setKeychainBackend(createMemoryKeychain());
  try {
    const unconfigured = await callApi({
      method: 'POST',
      url: '/api/ask',
      body: JSON.stringify({ room: defaultRoom(), message: 'hi' }),
      headers: { cookie: SESSION },
    });
    assert.equal(unconfigured.res.status, 503);
    const big = await callApi({
      method: 'POST',
      url: '/api/ask',
      body: '{}',
      headers: { cookie: SESSION, 'content-length': String(10 * 1024 * 1024) },
    });
    assert.equal(big.res.status, 413);
    const atLimit = await callApi({
      method: 'POST',
      url: '/api/ask',
      body: '{}',
      headers: { cookie: SESSION, 'content-length': String(9 * 1024 * 1024) },
    });
    assert.equal(atLimit.res.status, 400);
    const tooBigImage = await callApi({
      method: 'POST',
      url: '/api/ask',
      body: '{}',
      headers: { cookie: SESSION, 'content-length': String(9 * 1024 * 1024 + 1) },
    });
    assert.equal(tooBigImage.res.status, 413);
  } finally {
    resetKeychainBackend();
  }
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

test('the server rejects untrusted Host headers on static and API paths', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const request = (path, host) =>
    new Promise((resolve, reject) => {
      const req = httpRequest(
        { host: '127.0.0.1', port, path, method: 'GET', headers: { host } },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        },
      );
      req.on('error', reject);
      req.end();
    });
  try {
    assert.equal(await request('/', 'evil.test'), 403);
    assert.equal(await request('/api/health', 'evil.test'), 403);
    assert.equal(await request('/api/health', '127.0.0.1:' + port), 200);
    assert.equal(await request('/', 'localhost:' + port), 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('server-only provider modules are not served to the browser', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const get = (path) =>
      new Promise((resolve, reject) => {
        const req = httpRequest(
          { host: '127.0.0.1', port, path, method: 'GET', headers: { host: '127.0.0.1:' + port } },
          (res) => {
            res.resume();
            res.on('end', () => resolve(res.statusCode));
          },
        );
        req.on('error', reject);
        req.end();
      });
    for (const path of ['/src/agent.js', '/src/provider.js', '/src/errors.js', '/src/keychain.js', '/src/provider-store.js'])
      assert.equal(await get(path), 404, path);
    for (const path of ['/src/tools.js', '/src/geometry.js', '/src/space.js', '/src/templates.js'])
      assert.equal(await get(path), 200, path);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('static root sets an HttpOnly strict session cookie and CSP', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const headers = await new Promise((resolve, reject) => {
      const req = httpRequest(
        { host: '127.0.0.1', port, path: '/', method: 'GET', headers: { host: '127.0.0.1:' + port } },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.headers));
        },
      );
      req.on('error', reject);
      req.end();
    });
    assert.match(headers['set-cookie'][0], /^fitwright_session=[A-Za-z0-9_-]+; HttpOnly; SameSite=Strict; Path=\/$/);
    assert.match(
      headers['content-security-policy'],
      /^default-src 'self'; script-src 'self' https:\/\/cdn\.jsdelivr\.net 'nonce-[A-Za-z0-9_-]+'; /,
    );
    assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('POST /api/spot refuses non-loopback clients and rejects oversized bodies', async () => {
  const remote = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: JSON.stringify({ room: defaultRoom(), id: 'x' }),
    remoteAddress: '192.168.1.20',
  });
  assert.equal(remote.res.status, 403);
  assert.match(remote.res.json.error, /localhost/);
  const big = await callApi({
    method: 'POST',
    url: '/api/spot',
    body: '{}',
    headers: { 'content-length': String(9 * 1024 * 1024) },
  });
  assert.equal(big.res.status, 413);
  const bad = await callApi({ method: 'POST', url: '/api/spot', body: '{oops' });
  assert.equal(bad.res.status, 400);
});

