'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const hash = data => createHash('sha256').update(data).digest('hex');
const css = (extra = '') => `:root{--foundation-cream:#ffefcd${extra}}`;
const path = 'web/tokens.css';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'riftbook-tokens-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const release = join(dir, 'release');
  const vendor = join(dir, 'vendor/foundations');
  const tool = join(dir, 'tools/tokens.mjs');
  mkdirSync(join(release, 'web'), { recursive: true });
  mkdirSync(join(dir, 'tools'));
  copyFileSync(join(__dirname, '../tools/tokens.mjs'), tool);
  const run = (...args) => execFileSync(process.execPath, [tool, ...args], { encoding: 'utf8', stdio: 'pipe' });
  function stage(tokens = css(), overrides = {}) {
    const manifest = JSON.stringify({
      schemaVersion: 1, contentVersion: '0.1.1', commit: 'a'.repeat(40),
      files: { [path]: { bytes: Buffer.byteLength(tokens), sha256: hash(tokens) } }, ...overrides
    });
    writeFileSync(join(release, path), tokens);
    writeFileSync(join(release, 'manifest.json'), manifest);
    return hash(manifest);
  }
  return { release, vendor, stage, verify: digest => run('verify', release, digest),
    update: digest => run('update', release, digest), check: () => run('check') };
}

test('verify a producer export offline without writing a pin or printing its contents', t => {
  const { vendor, stage, verify } = fixture(t);
  assert.equal(verify(stage(':root {\n  --foundation-cream: #FFefcd;\n}\n')), 'Verified v1 cream export\n');
  assert.throws(() => verify(hash('another manifest')), /Manifest checksum/);
  assert.throws(() => verify(stage(css(';--foundation-radius-lg:18px'))), /only --foundation-cream/);
  assert.equal(existsSync(vendor), false);
});

test('pin an exact v1 directory twice and bundle cream alone', async t => {
  const { vendor, stage, update, check } = fixture(t);
  const digest = stage();
  update(digest);
  update(digest);
  assert.match(check(), /0\.1\.1/);
  assert.deepEqual(readdirSync(vendor).sort(), ['manifest.json', 'web']);
  assert.deepEqual(readdirSync(join(vendor, 'web')), ['tokens.css']);
  assert.equal(hash(readFileSync(join(vendor, 'manifest.json'))), digest);
  const { readTokens } = await import('../tools/tokens.mjs');
  assert.equal(readTokens(vendor).css, css());
  writeFileSync(join(vendor, path), css().replace('#ffefcd', '#ffffff'));
  assert.throws(check, /tokens.css checksum/);
});

test('wrong schema, source, version or file set cannot replace a working pin', t => {
  const { release, vendor, stage, update, check } = fixture(t);
  const first = stage();
  update(first);
  for (const invalid of [{ schemaVersion: 2 }, { commit: 'main' }, { contentVersion: 'latest' },
    { files: { '../extra.css': {} } }, { unknown: true }]) {
    assert.throws(() => update(stage(css(), invalid)), /Invalid v1 token manifest/);
  }
  writeFileSync(join(release, 'web/typography.css'), 'extra');
  assert.throws(() => update(stage()), /Expected only/);
  assert.equal(hash(readFileSync(join(vendor, 'manifest.json'))), first);
  check();
});

test('reject changed bytes and unsafe or missing values before writing either file', t => {
  const { release, vendor, stage, update, check } = fixture(t);
  const first = stage();
  update(first);
  assert.throws(() => update(hash('another manifest')), /Manifest checksum/);
  writeFileSync(join(release, path), css() + ' ');
  assert.throws(() => update(first), /byte count/);
  writeFileSync(join(release, path), css().replace('#ffefcd', '#ffffff'));
  assert.throws(() => update(first), /tokens.css checksum/);
  assert.throws(() => update(stage(css().replace('#ffefcd', 'url(other)'))), /cream/);
  assert.throws(() => update(stage(css(';--foundation-radius-lg:16px'))), /only --foundation-cream/);
  assert.throws(() => update(stage(css(';--paper:red'))), /only --foundation-cream/);
  assert.throws(() => update(stage('[data-theme="test"]' + css())), /:root/);
  assert.throws(() => update(stage(':root{}')), /cream/);
  assert.throws(() => update(stage(css() + 'body{color:red}')), /:root/);
  assert.throws(() => update(stage(css(';--foundation-cream:#ffffff'))), /only --foundation-cream/);
  assert.equal(hash(readFileSync(join(vendor, 'manifest.json'))), first);
  check();
});
