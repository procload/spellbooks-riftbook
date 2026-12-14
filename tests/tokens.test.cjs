'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const hash = data => createHash('sha256').update(data).digest('hex');
const css = ':root{--foundation-cream:#ffefcd;--foundation-radius-lg:18px}';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'riftbook-tokens-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const release = join(dir, 'release');
  const vendor = join(dir, 'vendor/foundations');
  const tool = join(dir, 'tools/tokens.mjs');
  mkdirSync(release);
  mkdirSync(join(dir, 'tools'));
  copyFileSync(join(__dirname, '../tools/tokens.mjs'), tool);
  const run = (...args) => execFileSync(process.execPath, [tool, ...args], { encoding: 'utf8', stdio: 'pipe' });
  function stage(tokens = css, files = {}) {
    const manifest = JSON.stringify({
      source: 'riftbook-fixture', version: '0.0.0-fixture.2',
      files: { 'tokens.css': hash(tokens), ...files }
    });
    writeFileSync(join(release, 'tokens.css'), tokens);
    writeFileSync(join(release, 'manifest.json'), manifest);
    return hash(manifest);
  }
  return { release, vendor, stage, update: digest => run('update', release, digest), check: () => run('check') };
}

test('pin an exact local release twice and consume only the two songbook values', async t => {
  const { release, vendor, stage, update, check } = fixture(t);
  const type = ':root{--foundation-font:serif}';
  writeFileSync(join(release, 'typography.css'), type);
  writeFileSync(join(release, 'notes.txt'), 'not part of the release');
  const digest = stage(css.replace('}', ';--paper:red}'), { 'typography.css': hash(type) });
  update(digest);
  update(digest);
  assert.match(check(), /0\.0\.0-fixture\.2/);
  assert.deepEqual(readdirSync(vendor).sort(), ['manifest.json', 'tokens.css']);
  assert.equal(hash(readFileSync(join(vendor, 'manifest.json'))), digest);
  const { readTokens } = await import('../tools/tokens.mjs');
  assert.equal(readTokens(vendor).css, css);
  writeFileSync(join(vendor, 'tokens.css'), css);
  assert.throws(check, /tokens.css checksum/);
});

test('bad pins, altered bytes and missing or unsafe values cannot replace a working pin', t => {
  const { release, vendor, stage, update, check } = fixture(t);
  const first = stage();
  update(first);
  assert.throws(() => update(hash('another manifest')), /Manifest checksum/);
  writeFileSync(join(release, 'tokens.css'), css + ' ');
  assert.throws(() => update(first), /tokens.css checksum/);
  writeFileSync(join(release, 'typography.css'), 'changed');
  assert.throws(() => update(stage(css, { 'typography.css': hash('original') })), /typography.css checksum/);
  assert.throws(() => update(stage(css, { '../extra.css': hash('extra') })), /Invalid token manifest/);
  assert.throws(() => update(stage(css.replace('#ffefcd', 'url(other)'))), /cream/);
  assert.throws(() => update(stage(css.replace('18px', 'red'))), /radius/);
  assert.throws(() => update(stage(':root{}')), /cream/);
  assert.throws(() => update(stage(css + 'body{color:red}')), /:root/);
  assert.throws(() => update(stage(css.replace('}', ';--foundation-cream:#ffffff}'))), /duplicate/);
  assert.equal(hash(readFileSync(join(vendor, 'manifest.json'))), first);
  check();
});
