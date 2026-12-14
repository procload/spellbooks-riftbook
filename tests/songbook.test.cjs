'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const chart = require('../engine/chart.cjs');
const { warp, fps } = require('../engine/clock.cjs');
const Memory = require('../demo/memory.js');
const scores = require('../demo/concert-score.js');
const assets = require('../demo/assets.json');
const read = file => readFileSync(path.join(__dirname, '../demo/', file), 'utf8');

test('the CSP hash input is one unmodified inline player', async () => {
  const { inlinePlayer } = await import('../tools/inline-player.mjs');
  const body = '\n  play();\n';
  const player = '<ScRiPt>' + body + '</SCRIPT>';
  assert.equal(inlinePlayer('<body>' + player + '</body>'), body);
  for (const html of ['', player + player, '<script> </script>', '<script>play()',
    '<script src="other.js">play()</script>', player + '<SCRIPT src="other.js"></SCRIPT>']) {
    assert.throws(() => inlinePlayer(html), /exactly one inline/);
  }
});

test('Brown-Eyed Women short bars use two beats and display the chord without the length marker', () => {
  const short = scores.brown.bars.filter(([beats]) => beats.length === 2);
  assert.equal(short.length, 14);
  for (const [, chord] of short) assert.equal(chord, 'A');
});

test('the reviewed media set is intact and contains only synthesized clips, fonts, art and one index', () => {
  const expected = ['deal.webp', 'cabin.webp', 'pick.svg', 'capitol.bin',
    'fonts/AveriaLibre-Regular.ttf', 'fonts/AveriaLibre-OFL.txt', 'fonts/Rubik-VariableFont_wght.ttf',
    'fonts/Rubik-OFL.txt', 'fonts/DMMono_400Regular.ttf', 'fonts/dm-mono.txt'];
  for (const [slug, dir] of [['deal', 'audio/'], ['brown-eyed-women', 'audio/bew/']]) {
    const { wave, practiceWaves } = JSON.parse(read(slug + '-waves.json'));
    assert.equal(wave.length, 300);
    const tracks = ['study', 'guitar', 'band'];
    for (let i = 0; i < 6; i++) {
      for (const type of ['target', 'good', 'good-slow', 'other', 'other-slow']) {
        const track = i + '-' + type;
        assert.ok(practiceWaves[track].length);
        tracks.push(track);
      }
    }
    expected.push(...tracks.map(track => dir + track + '.mp3'));
  }
  assert.deepEqual(Object.keys(assets).sort(), expected.sort());
  for (const file of expected) {
    const data = readFileSync(path.join(__dirname, '../demo/', file));
    assert.equal(createHash('sha256').update(data).digest('hex'), assets[file].sha256, file);
    if (file.endsWith('.txt')) assert.match(data.toString(), /SIL OPEN FONT LICENSE/i);
    if (file === 'capitol.bin') assert.equal(data.length, 314 * fps * 48);
  }
});

for (const song of ['deal', 'brown']) {
  test(song + ' concert chart, lead positions and reversible playback', () => {
    const score = scores[song];
    const c = chart({ ...score, hold: !!score.audience });
    assert.ok(c.solo > 0 && score.notes.length > 100);
    assert.ok(c.list[c.solo].lead);
    assert.ok(c.list.every(m => m.to > m.from && m.groups.length));
    const map = warp(score.audience || []);
    if (song === 'brown') assert.ok(map.pairs.length >= 2);
    for (const m of c.list) {
      for (const g of m.groups) {
        assert.equal(c.read(g.t).active.t, g.t);
        assert.ok(Math.abs(map.score(map.video(g.t)) - g.t) < 1e-6);
        assert.ok(Math.abs(c.instant(m,g.x) - g.t) < 1e-6);
      }
    }
  });

  test(song + ' chapter boundaries, original hosts and editor validation', () => {
    const ch = vm.runInNewContext(read('brown.js') + '\n' + read('chapters.js') + '\nChapters', { isBrown: song === 'brown', URL, URLSearchParams });
    assert.ok(ch.defaults.length >= 3);
    const { cuts, position } = ch.timeline(ch.defaults);
    for (const [i, cut] of cuts.entries()) {
      assert.ok(ch.valid(cut));
      assert.equal(position(cut.offset).i, i);
      assert.equal(ch.fromURL(ch.url(cut)).id, cut.id);
      assert.equal(ch.fromURL(ch.url(cut)).start, cut.start);
    }
    assert.equal(ch.fromURL('https://example.org/watch?v=A8rVM8GlD4c'), null);
  });
}

test('a missed Deal phrase gets a slower Brown study and completed phrases move back', () => {
  const source = { attempts: { 4: { review: true } }, done: [0] };
  const plan = Memory.plan(source, {});
  assert.equal(plan.first, 4);
  assert.equal(plan.assisted, true);
  assert.equal(new Set(plan.sequence).size, 3);
  assert.ok(!Memory.plan(source, { done: [4] }).sequence.includes(4));
  assert.equal(Memory.plan({}, {}).active, false);
});

test('the CI production command refuses a preview branch before invoking Wrangler', () => {
  assert.throws(() => execFileSync(process.execPath, ['tools/deploy-cloudflare.mjs'], {
    cwd: path.join(__dirname, '..'), env: { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'topic' }, stdio: 'pipe'
  }), /requires a main build/);
});
