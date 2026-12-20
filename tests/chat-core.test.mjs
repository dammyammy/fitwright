import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ATTACH_ATTEMPTS,
  ATTACH_BASE_QUALITY,
  ATTACH_MAX_CHARS,
  ATTACH_MAX_FILE_BYTES,
  ATTACH_MAX_SIDE,
  checkImageFile,
  encodeStep,
  fitScale,
  verdictCopy,
} from '../src/chat-core.js';

test('checkImageFile accepts images and rejects other files and oversized images', () => {
  assert.doesNotThrow(() => checkImageFile({ type: 'image/png', size: 100 }));
  assert.doesNotThrow(() => checkImageFile({ type: 'image/webp', size: ATTACH_MAX_FILE_BYTES }));
  assert.throws(() => checkImageFile(null), /image file/);
  assert.throws(() => checkImageFile({ type: 'application/pdf', size: 10 }), /image file/);
  assert.throws(() => checkImageFile({ type: 'image/jpeg', size: ATTACH_MAX_FILE_BYTES + 1 }), /25 MB/);
});

test('fitScale never upscales and caps the longest side at 1568 px', () => {
  assert.equal(ATTACH_MAX_SIDE, 1568);
  assert.equal(fitScale(800, 600), 1);
  assert.equal(fitScale(3136, 1568), 0.5);
  assert.equal(fitScale(1000, 3136), 0.5);
  assert.throws(() => fitScale(0, 100), /could not be read/);
  assert.throws(() => fitScale(100, 0), /could not be read/);
});

test('encodeStep steps quality down and shrinks on each retry', () => {
  assert.equal(ATTACH_ATTEMPTS, 4);
  assert.equal(ATTACH_MAX_CHARS, 4_500_000);
  const first = encodeStep(3136, 1568, 0);
  assert.deepEqual(
    { w: first.width, h: first.height, q: first.quality },
    { w: 1568, h: 784, q: ATTACH_BASE_QUALITY },
  );
  let scale = fitScale(3136, 1568);
  const qualities = [];
  const widths = [];
  for (let attempt = 0; attempt < ATTACH_ATTEMPTS; attempt++) {
    const step = encodeStep(3136, 1568, attempt, scale);
    qualities.push(step.quality);
    widths.push(step.width);
    scale = step.nextScale;
  }
  assert.deepEqual(
    qualities.map((q) => Math.round(q * 100) / 100),
    [0.86, 0.76, 0.66, 0.56],
  );
  assert.ok(
    widths.every((w, i) => i === 0 || w < widths[i - 1]),
    'each retry is smaller',
  );
  assert.ok(widths.every((w) => w >= 1));
});

test('verdictCopy maps error, warning and clear rooms to distinct verdicts', () => {
  const clear = verdictCopy([]);
  assert.equal(clear.badge, 'All clear');
  assert.equal(clear.cls, 'v-fits');

  const oneWarn = verdictCopy([{ level: 'warning', message: 'tight walkway' }]);
  assert.equal(oneWarn.cls, 'v-trade');
  assert.equal(oneWarn.badge, 'Fits, with trade-offs');
  assert.match(oneWarn.text, /^1 thing to watch/);

  const twoWarn = verdictCopy([
    { level: 'warning', message: 'a' },
    { level: 'warning', message: 'b' },
  ]);
  assert.match(twoWarn.text, /^2 things to watch/);

  const oneErr = verdictCopy([
    { level: 'error', message: 'overlap' },
    { level: 'warning', message: 'tight walkway' },
  ]);
  assert.equal(oneErr.cls, 'v-no');
  assert.equal(oneErr.badge, 'Doesn’t fit');
  assert.match(oneErr.text, /^1 problem blocks/);

  const twoErr = verdictCopy([
    { level: 'error', message: 'a' },
    { level: 'error', message: 'b' },
  ]);
  assert.match(twoErr.text, /^2 problems block/);
});
