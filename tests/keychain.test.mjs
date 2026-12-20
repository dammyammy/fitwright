import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoryKeychain } from '../src/keychain.js';

test('memory keychain stores, reads and removes values and logs calls', async () => {
  const keychain = createMemoryKeychain();
  assert.equal(await keychain.read(), null);
  const written = await keychain.write('{"apiKey":"secret"}');
  assert.deepEqual(written, { persistent: true });
  assert.deepEqual(await keychain.read(), { value: '{"apiKey":"secret"}', persistent: true });
  const removed = await keychain.remove();
  assert.deepEqual(removed, { removed: true, persistent: true });
  assert.equal(await keychain.read(), null);
  const again = await keychain.remove();
  assert.equal(again.removed, false);
  assert.deepEqual(
    keychain.calls.map((c) => c.op),
    ['read', 'write', 'read', 'remove', 'read', 'remove'],
  );
  assert.equal(keychain.calls[1].value, '{"apiKey":"secret"}');
});

test('memory keychain can start with a value', async () => {
  const keychain = createMemoryKeychain('initial');
  assert.deepEqual(await keychain.read(), { value: 'initial', persistent: true });
});
