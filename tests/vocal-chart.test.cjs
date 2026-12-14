'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const sample = {
  version: 1, title: 'Exercise', bpm: 100, duration: 12,
  sections: [{ bar: 0, title: 'Intro' }, { bar: 1, title: 'Sing' }],
  bars: [[0, '?'], [4, '?'], [8, '?']],
  notes: [[4, 3, 0, null, null, 4.2], [4.21, 2, 1, 'check', null, 5], [8.1, 1, 5, null, null, 9]]
};

test('review link authenticates only its own score, without embedding the link or local metadata', async () => {
  const { seal } = await import('../tools/seal-study.mjs');
  const { unlock } = await import('../demo/vocal-chart.mjs');
  const key = randomBytes(32);
  const link = key.toString('base64url');
  const payload = seal({ ...sample, extra: 'omitted' }, key);
  const decoded = await unlock(payload, link);
  assert.deepEqual(decoded.notes, sample.notes);
  assert.equal(decoded.extra, undefined);
  assert.equal(JSON.stringify(payload).includes(link), false);
  assert.notEqual(seal(sample, key).iv, payload.iv);
  await assert.rejects(unlock(payload, ''));
  await assert.rejects(unlock(payload, randomBytes(32).toString('base64url')));
  await assert.rejects(unlock({ ...payload, iv: randomBytes(12).toString('base64') }, link));
  assert.throws(() => seal({ ...sample, notes: [[1, 1, 3, null, null, 4.1]] }, key));
  assert.throws(() => seal({ ...sample, notes: [[1, 1, 8, null, null, 2]] }, key));
  assert.throws(() => seal({ ...sample, notes: [[1, 2, 1, null, null, 3], [2, 1, 2, null, null, 4]] }, key));
  const shipped = JSON.parse(readFileSync(join(__dirname, '../demo/hoffman.review.json')));
  assert.deepEqual(Object.keys(shipped).sort(), ['data', 'iv']);
  assert.ok(shipped.data.every(chunk => /^[a-zA-Z0-9+/=]{1,96}$/.test(chunk)));
});

test('vocal lines respect releases, map pitches to the neck and keep the cursor on dense attacks', async () => {
  const { chart, spacing } = await import('../demo/vocal-chart.mjs');
  const book = chart(sample);
  assert.equal(book.at(3.999).events.length, 0);
  assert.equal(book.at(4).number, 1);
  assert.equal(book.at(8).number, 2);
  assert.equal(book.at(8).count, 2);
  assert.equal(book.active(4).pitch, 'G3');
  assert.equal(book.active(4.2), undefined);
  assert.equal(book.active(4.21).pitch, 'C4');
  assert.equal(book.active(8.1).hz, 440);
  const pos = spacing(book.lines[1]);
  assert.ok(pos(4) > 0 && pos(4.21) - pos(4) >= .065);
  assert.equal(pos(8), 1);
  for (let i = 400; i < 800; i++) assert.ok(pos(i / 100) < pos((i + 1) / 100));
  assert.equal(spacing(book.lines[0])(2), .5);
});
