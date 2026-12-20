import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseBaseUrl,
  parseModel,
  normalizeProviderInput,
  publicBaseUrl,
  redactSecrets,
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
