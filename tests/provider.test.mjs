import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FIREWORKS_BASE_URL,
  parseBaseUrl,
  parseHostedBaseUrl,
  parseModel,
  normalizeProviderInput,
  publicBaseUrl,
  redactSecrets,
  requireHostedBaseUrl,
  testProviderConnection,
} from '../src/provider.js';
import { AgentError } from '../src/errors.js';

test('provider base URLs must be plain http(s) origins with a path', () => {
  assert.equal(parseBaseUrl('https://api.example.test/v1/'), 'https://api.example.test/v1');
  assert.equal(parseBaseUrl(' http://localhost:9000/v1 '), 'http://localhost:9000/v1');
  for (const bad of [
    '',
    'not a url',
    'ftp://api.example.test/v1',
    'https://user:pass@api.example.test/v1',
    'https://api.example.test/v1?x=1',
    'https://api.example.test/v1#frag',
    'https://api.example.test/v1\n',
    null,
  ])
    assert.equal(parseBaseUrl(bad), null, String(bad));
});

test('hosted base URLs allow only public HTTPS destinations', () => {
  for (const good of [
    'https://api.fireworks.ai/inference/v1/',
    'https://api.openai.com/v1',
    'https://openrouter.ai/api/v1',
    'https://api.openai.com:8443/v1',
    'https://8.8.8.8/v1',
    'https://[2606:4700:4700::1111]/v1',
  ])
    assert.ok(parseHostedBaseUrl(good), good);
  assert.equal(parseHostedBaseUrl('https://api.openai.com/v1/'), 'https://api.openai.com/v1');
  assert.equal(parseHostedBaseUrl(FIREWORKS_BASE_URL), FIREWORKS_BASE_URL);
  for (const bad of [
    'http://api.openai.com/v1',
    'https://localhost/v1',
    'https://localhost./v1',
    'https://api.localhost/v1',
    'https://127.0.0.1/v1',
    'https://127.1/v1',
    'https://0.0.0.0/v1',
    'https://10.0.0.5/v1',
    'https://172.16.0.1/v1',
    'https://192.168.1.10/v1',
    'https://169.254.169.254/v1',
    'https://100.64.0.1/v1',
    'https://198.18.0.1/v1',
    'https://224.0.0.1/v1',
    'https://2130706433/v1',
    'https://0x7f000001/v1',
    'https://[::1]/v1',
    'https://[::]/v1',
    'https://[fc00::1]/v1',
    'https://[fe80::1]/v1',
    'https://[::ffff:127.0.0.1]/v1',
    'https://metadata.google.internal/v1',
    'https://api.local/v1',
    'https://api.internal/v1',
    'https://api.example.test/v1',
    'https://api.openai.com./v1',
    'https://singlelabel/v1',
    'https://user:pass@api.openai.com/v1',
    'https://api.openai.com/v1?x=1',
    'https://api.openai.com/v1#frag',
    '',
    null,
  ])
    assert.equal(parseHostedBaseUrl(bad), null, String(bad));
  assert.throws(
    () => requireHostedBaseUrl('https://127.0.0.1/v1'),
    (e) =>
      e instanceof AgentError &&
      e.status === 400 &&
      /public HTTPS provider base URL/.test(e.message),
  );
});

test('provider model and key validation', () => {
  assert.equal(parseModel(''), 'auto');
  assert.equal(parseModel(undefined), 'auto');
  assert.equal(parseModel(' gpt-4o-mini '), 'gpt-4o-mini');
  assert.equal(parseModel('bad\nmodel'), null);
  assert.throws(() => normalizeProviderInput(null), (e) => e instanceof AgentError && e.status === 400);
  assert.throws(
    () => normalizeProviderInput({ baseUrl: 'https://api.example.test/v1', apiKey: '' }),
    (e) => e instanceof AgentError && e.status === 400 && /API key/.test(e.message),
  );
  const kept = normalizeProviderInput(
    { baseUrl: 'https://api.example.test/v1/', apiKey: '', model: '' },
    { baseUrl: 'https://api.example.test/v1', apiKey: 'secret', model: 'auto' },
  );
  assert.deepEqual(kept, { baseUrl: 'https://api.example.test/v1', apiKey: 'secret', model: 'auto' });
  assert.equal(publicBaseUrl('https://user:pass@api.example.test/v1/'), 'https://api.example.test/v1');
  assert.equal(redactSecrets('bad secret-key and secret-key', ['secret-key']), 'bad [redacted] and [redacted]');
  assert.throws(
    () =>
      normalizeProviderInput(
        { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
        { baseUrl: FIREWORKS_BASE_URL, apiKey: 'secret', model: 'auto' },
      ),
    (e) => e instanceof AgentError && e.status === 400 && /API key/.test(e.message),
  );
});

test('testProviderConnection calls the provider directly and redacts keys on errors', async () => {
  const calls = [];
  const ok = await testProviderConnection(
    { baseUrl: 'https://api.example.test/v1/', apiKey: 'secret-key', model: 'auto' },
    {
      fetchImpl: async (url, init) => {
        calls.push({ url, init });
        return new Response(JSON.stringify({ model: 'auto-test' }), { status: 200 });
      },
    },
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.model, 'auto-test');
  assert.equal(calls[0].url, 'https://api.example.test/v1/chat/completions');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer secret-key');
  await assert.rejects(
    () =>
      testProviderConnection(
        { baseUrl: 'https://api.example.test/v1', apiKey: 'secret-key', model: 'auto' },
        {
          fetchImpl: async () =>
            new Response('invalid secret-key here', { status: 401 }),
        },
      ),
    (e) =>
      e instanceof AgentError &&
      e.status === 502 &&
      /401/.test(e.message) &&
      /\[redacted\]/.test(e.message) &&
      !/secret-key/.test(e.message),
  );
  await assert.rejects(
    () =>
      testProviderConnection(
        { baseUrl: 'https://api.example.test/v1', apiKey: 'secret-key', model: 'auto' },
        {
          fetchImpl: async () => {
            throw new TypeError('Failed to fetch');
          },
        },
      ),
    (e) =>
      e instanceof AgentError &&
      e.status === 502 &&
      /Could not reach the provider/.test(e.message) &&
      !/CORS/.test(e.message),
  );
});

test('connection tests reuse a stored key only for the same base URL', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ model: 'gpt-4o-mini' }), { status: 200 });
  };
  await assert.rejects(
    () =>
      testProviderConnection(
        { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
        {
          resolved: { baseUrl: FIREWORKS_BASE_URL, apiKey: 'stored-secret', model: 'auto' },
          fetchImpl,
        },
      ),
    (e) => e instanceof AgentError && e.status === 400 && /API key/.test(e.message),
  );
  assert.equal(calls.length, 0);
  const ok = await testProviderConnection(
    { baseUrl: FIREWORKS_BASE_URL, apiKey: '', model: 'auto' },
    {
      resolved: { baseUrl: `${FIREWORKS_BASE_URL}/`, apiKey: 'stored-secret', model: 'auto' },
      fetchImpl,
    },
  );
  assert.equal(ok.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer stored-secret');
});
