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
    assert.ok(c.solo > 0);
    if (song === 'brown') {
      assert.equal(c.list.length, 139);
      assert.deepEqual(score.notes, []);
      assert.ok(c.list.every(m => !m.lead));
    } else {
      assert.ok(score.notes.length > 100 && c.list[c.solo].lead);
    }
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

const Words = require('../demo/words.js');

test('exercise text spells positions out and never leaves string and fret shorthand', () => {
  assert.equal(Words.positions('Start on D11, then G9.'), 'Start on D string 11, then G string 9.');
  assert.equal(Words.positions('Let G0 ring'), 'Let open G ring');
  for (const text of ['C♯7 to F♯m', 'A major', 'E7♯9', 'the B7 chord', 'an E7 chord']) assert.equal(Words.positions(text), text);
  assert.equal(Words.positions('Bend B7 until it matches'), 'Bend B string 7 until it matches');
  const lessons = { deal: 'lesson.js', brown: 'brown.js' };
  for (const file of Object.values(lessons)) {
    const fields = [...read(file).matchAll(/(?:line|test|explain|win|detail):'((?:[^'\\]|\\.)*)'/g)].map(m => m[1]);
    assert.ok(fields.length >= 6, file + ' has exercise text');
    for (const field of fields) assert.doesNotMatch(Words.positions(field), /(?<![\w♯♭])[EADGB]\d{1,2}(?![\w♯♭°])/, file + ': ' + field);
  }
});

test('a starting shape reads as strings and frets for the fretboard question', () => {
  assert.deepEqual(Words.shape('D11 · G9 · B10'), [[4, 11], [3, 9], [2, 10]]);
  assert.deepEqual(Words.shape('D11 · 10 · 9, A12'), [[4, 11], [4, 10], [4, 9], [5, 12]]);
  assert.deepEqual(Words.shape('no positions here'), []);
});

test('progress is described by what was found, in plain words', () => {
  assert.equal(Words.status.independent, 'Found by ear');
  assert.equal(Words.status.new, 'Not yet');
  for (const label of Object.values(Words.status)) assert.doesNotMatch(label, /unaided|failed|wrong|missed/i);
  assert.match(Words.finish(false), /by ear/);
  assert.match(Words.finish(true), /hint/);
  const plan = Memory.plan({ attempts: { 4: { review: true } }, done: [0] }, {});
  assert.doesNotMatch(JSON.stringify(plan), /unaided/i);
});

test('progress dots show found, tried and untouched phrases', () => {
  const html = Memory.dots({ done: [0, 2], attempts: { 0: {}, 1: { review: true }, 2: {} } }, 6);
  assert.equal((html.match(/<i/g) || []).length, 6);
  assert.equal((html.match(/class="found"/g) || []).length, 2);
  assert.equal((html.match(/class="tried"/g) || []).length, 1);
  assert.equal((Memory.dots({}, 6).match(/class="(found|tried)"/g) || []).length, 0);
});

test('every phrase names the string its fretboard question is asked on', () => {
  for (const file of ['lesson.js', 'brown.js']) {
    const strings = [...read(file).matchAll(/answer:[^}]*?,\s*string:\s*(\d)/g)].map(m => +m[1]);
    assert.equal(strings.length, 6, file);
    for (const s of strings) assert.ok(s >= 1 && s <= 6);
  }
});

test('the first-steps script and the calm stylesheet ship with every page that needs them', () => {
  const build = readFileSync(path.join(__dirname, '../tools/build.mjs'), 'utf8');
  for (const file of ['words.js', 'path.js', 'calm.css', 'make.html']) assert.ok(build.includes("'" + file + "'"), file);
  for (const page of ['index.html', 'lesson.html', 'make.html']) {
    assert.match(read(page), /calm\.css/);
    assert.match(read(page), /prefers-color-scheme:dark/);
  }
  assert.match(read('calm.css'), /@media \(prefers-color-scheme:dark\)/);
});

test('the songbook offers first steps only to someone who has not practised yet', () => {
  assert.equal(Memory.newcomer({}), true);
  assert.equal(Memory.newcomer({ done: [], attempts: {} }), true);
  // Progress from before the first-steps card existed has no path entry.
  assert.equal(Memory.newcomer({ done: [0, 1], attempts: {} }), false);
  assert.equal(Memory.newcomer({ done: [], attempts: { 2: { review: true } } }), false);
  // Part-way through the steps, the card and the invitation stay.
  assert.equal(Memory.newcomer({ done: [], attempts: { 0: { earOnly: true } }, path: { started: true, heard: true } }), true);
  // Once another phrase has been practised, the learner has moved on.
  assert.equal(Memory.newcomer({ done: [2], attempts: {}, path: { started: true } }), false);
  assert.equal(Memory.newcomer({ done: [], attempts: { 3: { earOnly: true } }, path: { started: true } }), false);
  assert.equal(Memory.newcomer({ done: [0], attempts: { 0: {} }, path: { started: true } }), true);
  assert.equal(Memory.newcomer({ path: { closed: true } }), false);
  assert.equal(Memory.newcomer({ done: [0], path: { started: true, closed: true } }), false);
});

test('a remembered place is used only when it names a real phrase', () => {
  assert.deepEqual(Memory.resume({ last: { view: 'tab', phrase: 1 } }, 6), { view: 'tab', phrase: 1 });
  assert.deepEqual(Memory.resume({ last: { view: 'practice', phrase: 5 } }, 6), { view: 'practice', phrase: 5 });
  for (const last of [undefined, null, { view: 'watch', phrase: 1 }, { view: 'tab', phrase: '1' }, { view: 'tab', phrase: 6 },
    { view: 'tab', phrase: -1 }, { view: 'tab', phrase: 1.5 }, { view: 'javascript:', phrase: 0 }, { view: 'tab' }])
    assert.equal(Memory.resume({ last }, 6), null, JSON.stringify(last));
});

test('a phrase already found in practice is not the place to pick up', () => {
  // The next phrase still open is offered, wrapping round the song.
  assert.deepEqual(Memory.resume({ done: [0], last: { view: 'practice', phrase: 0 } }, 6), { view: 'practice', phrase: 1 });
  assert.deepEqual(Memory.resume({ done: [0, 1, 5], last: { view: 'practice', phrase: 5 } }, 6), { view: 'practice', phrase: 2 });
  // Reading a found phrase in the tab is still a place to return to.
  assert.deepEqual(Memory.resume({ done: [1], last: { view: 'tab', phrase: 1 } }, 6), { view: 'tab', phrase: 1 });
  // With every phrase found, return to the tab instead of restarting an ear check.
  assert.deepEqual(Memory.resume({ done: [0, 1, 2, 3, 4, 5], last: { view: 'practice', phrase: 3 } }, 6), { view: 'tab', phrase: 3 });
});

test('a slower take the page chose is not recorded as a hint', () => {
  const Words = require('../demo/words.js');
  assert.equal(Memory.status({ done: [2], attempts: { 2: { slow: true } } }, 2), 'slow');
  assert.equal(Memory.status({ done: [2], attempts: { 2: { help: true, slow: true } } }, 2), 'guided');
  assert.equal(Words.status.slow, 'Found by ear, slower take');
  assert.match(Words.finish(false, true), /slower take/);
  assert.doesNotMatch(Words.finish(false, true), /hint/i);
  assert.match(Words.finish(true, true), /hint/);
  // A slower take is not yet "by ear", so the phrase stays in the next three.
  const source = { done: [0], attempts: { 0: { help: true, at: 1 } } };
  assert.ok(Memory.plan(source, { done: [0], attempts: { 0: { slow: true, at: 2 } } }).sequence.includes(0));
});

test('a finished three-phrase practice is acknowledged and points to the next open phrase', () => {
  const source = { done: [0], attempts: { 0: { help: true, at: 1 } } };
  const during = { plan: { sequence: [0, 3, 5], at: 10 }, done: [0], attempts: { 0: { at: 11 } } };
  assert.equal(Memory.planDone(during), false);
  assert.equal(Memory.plan(source, during).nextOpen, null);
  const after = { plan: { sequence: [0, 3, 5], at: 10 }, done: [0, 3, 5], attempts: { 0: { slow: true, at: 11 }, 3: { at: 12 }, 5: { at: 13 } } };
  assert.equal(Memory.planDone(after), true);
  const plan = Memory.plan(source, after);
  assert.equal(plan.finished, true);
  assert.equal(plan.nextOpen, 1);
  assert.match(plan.message, /^Three-phrase practice complete\. 3 of 6 phrases found here\. Next, bend F♯/);
  // Phrases found before the practice began do not finish it.
  assert.equal(Memory.planDone({ plan: { sequence: [0, 3, 5], at: 10 }, done: [0, 3, 5], attempts: { 0: { at: 2 }, 3: { at: 12 }, 5: { at: 13 } } }), false);
  // A miss on a phrase found earlier is a recent attempt, not a find.
  for (const miss of [{ review: true, help: true, at: 20 }, { needsFret: true, help: true, at: 20 }])
    assert.equal(Memory.planDone({ ...after, attempts: { ...after.attempts, 3: miss } }), false);
  // Once marked finished, a later miss does not reopen the three, and the next phrase is still offered.
  const missed = { ...after, plan: { ...after.plan, done: true }, attempts: { ...after.attempts, 3: { review: true, help: true, at: 20 } } };
  assert.equal(Memory.planDone(missed), true);
  assert.equal(Memory.plan(source, missed).nextOpen, 1);
  assert.match(Memory.plan(source, missed).message, /^Three-phrase practice complete/);
  // A time stored as text still compares as a number.
  assert.equal(Memory.planDone({ ...after, plan: { sequence: [0, 3, 5], at: '10' } }), true);
  for (const bad of [undefined, {}, { plan: {} }, { plan: { sequence: [] } }, { plan: { sequence: 'abc' } }]) assert.equal(Memory.planDone(bad), false);
});

test('three phrases under way stay the same three until they are found', () => {
  const source = { done: [0], attempts: { 0: { help: true, at: 1 } } };
  // Phrase 3 was found by ear inside the practice. Alone, that would drop it from a fresh recommendation.
  const during = { plan: { sequence: [0, 3, 5], at: 10 }, done: [3], attempts: { 3: { at: 11 } } };
  assert.ok(!Memory.plan(source, { done: [3], attempts: { 3: { at: 11 } } }).sequence.slice(0, 2).includes(3));
  const plan = Memory.plan(source, during);
  assert.deepEqual(plan.sequence, [0, 3, 5]);
  assert.equal(plan.first, 0);
  assert.match(plan.message, /^You have found 1 of the three phrases\. Next, /);
  // Nothing found yet: the opening message and first phrase are unchanged.
  const fresh = Memory.plan(source, { plan: { sequence: [2, 0, 4], at: 10 } });
  assert.deepEqual([fresh.sequence, fresh.first], [[2, 0, 4], 2]);
  assert.doesNotMatch(fresh.message, /You have found/);
  // A finished three gives way to a new recommendation.
  const after = { plan: { sequence: [0, 3, 5], at: 10 }, done: [0, 3, 5], attempts: { 0: { at: 11 }, 3: { at: 12 }, 5: { at: 13 } } };
  assert.notDeepEqual(Memory.plan(source, after).sequence, [0, 3, 5]);
  assert.deepEqual(Memory.kept({ plan: { sequence: [0, 3, 5] } }), [0, 3, 5]);
  for (const bad of [[0, 3], [0, 3, 6], [0, 3, -1], [0, 3, 1.5], [0, 3, '5'], [0, 0, 3], 'abc', undefined]) assert.equal(Memory.kept({ plan: { sequence: bad } }), null);
  assert.equal(Memory.kept({ plan: { sequence: [0, 3, 5] } }, 4), null);
  assert.equal(Memory.kept(undefined), null);
});

test('the address keeps a three-phrase practice and a Watch chapter', () => {
  assert.equal(Memory.address({ song: 'brown-eyed-women', view: 'practice', phrase: 3, plan: true }), '?song=brown-eyed-women&view=practice&phrase=4&plan=1');
  assert.equal(Memory.address({ song: 'brown-eyed-women', view: 'tab', phrase: 3, plan: true }), '?song=brown-eyed-women&view=tab&phrase=4');
  assert.equal(Memory.address({ song: 'deal', view: 'watch', phrase: 0, chapter: 2 }), '?song=deal&chapter=3');
  assert.equal(Memory.address({ song: 'deal', view: 'watch', phrase: 0, chapter: 0 }), '?song=deal');
  assert.equal(Memory.address({ song: 'deal', view: 'tab', phrase: 0, chapter: 2 }), '?song=deal&view=tab&phrase=1');
});

test('the address names the song, view and phrase, and reads back the same place', () => {
  assert.equal(Memory.address({ song: 'deal', view: 'watch', phrase: 3 }), '?song=deal');
  assert.equal(Memory.address({ view: 'watch', phrase: 0 }), '');
  assert.equal(Memory.address({ song: 'deal', view: 'tab', phrase: 2 }), '?song=deal&view=tab&phrase=3');
  assert.equal(Memory.address({ song: 'deal', view: 'practice', phrase: 0, make: true }), '?song=deal&view=practice&phrase=1&make=1');
  // A maker's walkthrough is never written as practice.
  assert.equal(Memory.address({ song: 'deal', view: 'practice', phrase: 0, make: true, rehearsal: true }), '?song=deal&view=tab&phrase=1&make=1');
  for (const view of ['tab', 'practice']) for (let phrase = 0; phrase < 6; phrase++)
    assert.deepEqual(Memory.place(Memory.address({ song: 'brown-eyed-women', view, phrase }), 6), { view, phrase });
  assert.deepEqual(Memory.place('?song=deal', 6), { view: 'watch', phrase: 0 });
  assert.deepEqual(Memory.place('?view=tab&phrase=99', 6), { view: 'tab', phrase: 5 });
  assert.deepEqual(Memory.place('?view=tab&phrase=-4', 6), { view: 'tab', phrase: 0 });
  assert.deepEqual(Memory.place('?view=tab&phrase=abc', 6), { view: 'tab', phrase: 0 });
  assert.deepEqual(Memory.place('?view=elsewhere&phrase=2', 6), { view: 'watch', phrase: 1 });
});
