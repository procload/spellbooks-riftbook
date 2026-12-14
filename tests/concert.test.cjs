'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readdirSync } = require('node:fs');
const chart = require('../engine/chart.cjs');
const Provenance = require('../engine/provenance.cjs');
const Positions = require('../demo/positions.js');
const scores = require('../demo/concert-score.js');
const maps = require('../demo/maps.json');
const deal = require('../examples/deal.json');
const brown = require('../examples/brown-eyed-women.json');

test('both public scores and maps have matching film, tab and published source credits', async () => {
  const { checkPublication, catalog, validatePublicLesson } = await import('../tools/public-lessons.mjs');
  assert.deepEqual(Object.keys(catalog).sort(), ['brown-eyed-women', 'deal']);
  assert.deepEqual(readdirSync('examples').filter(f => f.endsWith('.json')).sort(),
    Object.keys(catalog).map(name => name + '.json').sort());
  checkPublication();
  assert.match(Provenance.line(deal.provenance), /AmarGuitar/);
  // The learner's one-line credit leaves the review record for the details.
  assert.doesNotMatch(Provenance.headline(deal.provenance), /performance check/);
  assert.match(Provenance.headline(deal.provenance), /AmarGuitar.* · Not yet checked$/);
  assert.equal(Provenance.unchecked(deal.provenance), true);
  assert.match(Provenance.headline(maps.deal), /Suggested fingering/);
  assert.equal(Provenance.unchecked(maps.deal), false);
  // An original exercise has no performance to be checked against, and is not called unchecked.
  const exercise = { ...deal.provenance, kind: 'exercise', informedBy: [] };
  assert.equal(Provenance.unchecked(exercise), false);
  assert.match(Provenance.headline(exercise), /^Original exercise by /);
  assert.doesNotMatch(Provenance.headline(exercise), /checked/i);
  assert.equal(brown.provenance.kind, 'exercise');
  const reject = (lesson, map = maps.deal, score = scores.deal) =>
    assert.throws(() => validatePublicLesson('deal', lesson, map, score));
  assert.doesNotThrow(() => validatePublicLesson('brown-eyed-women', brown, maps['brown-eyed-women'], scores.brown));
  assert.throws(() => validatePublicLesson('brown-eyed-women', { ...brown, provenance: maps.deal }, maps['brown-eyed-women'], scores.brown));
  assert.throws(() => validatePublicLesson('other', deal, maps.deal, scores.deal));
  const retimed = structuredClone(scores.deal);
  retimed.bars[5][0][0] += .1;
  reject(deal, maps.deal, retimed);
  reject({ ...deal, provenance: undefined });
  reject(deal, {});
  reject({ ...deal, provenance: { ...deal.provenance, informedBy: [] } });
  reject({ ...deal, notes: [[0, 3, 4, 'check']] });
  reject(brown, maps['brown-eyed-women'], { ...scores.brown, notes: [[1, 1, 12]] });
  reject(deal, maps.deal, { ...scores.deal, base: 0 });
  const changed = { ...scores.deal, notes: [...scores.deal.notes, [455, 2, 9]] };
  reject(deal, maps.deal, changed);
  reject({ ...deal, provenance: { ...deal.provenance, kind: 'transcription' } }, maps.deal, changed);
  const verified = { ...deal.provenance, kind: 'transcription', checked: { by: 'Test player', date: '2025-05-01' } };
  validatePublicLesson('deal', { ...deal, provenance: verified }, maps.deal, changed);
  const source = verified.sources[0];
  const withFilm = url => ({ ...deal, provenance: { ...verified, sources: [{ ...source, url }] } });
  validatePublicLesson('deal', withFilm('https://www.youtube.com/watch/?t=3461&v=A8rVM8GlD4c'), maps.deal, changed);
  reject(withFilm('https://www.youtube.com/watch?v=A8rVM8GlD4c&t=99'), maps.deal, changed);
  reject(withFilm('https://www.youtube.com/watch?v=tiGrgj7vw60&t=3461'), maps.deal, changed);
  reject(deal, { ...maps.deal, sources: maps.deal.sources.slice(1) });
});

test('publication accepts today in UTC+14 but no later date', async () => {
  const { validatePublicLesson } = await import('../tools/public-lessons.mjs');
  const now = Date.parse('2026-05-01T10:15:00Z');
  const check = date => validatePublicLesson('brown-eyed-women',
    { ...brown, provenance: { ...brown.provenance, checked: { by: 'Tester', date } } },
    maps['brown-eyed-women'], scores.brown, now);
  assert.doesNotThrow(() => check('2026-05-02'));
  assert.throws(() => check('2026-05-03'), /in the future/);
});

test('only named and dated human checks can claim a transcription', () => {
  for (const record of [brown.provenance, maps.deal]) {
    const { checked, ...withoutCheck } = record;
    assert.equal(checked, null);
    assert.doesNotThrow(() => Provenance.validate(withoutCheck));
    assert.doesNotThrow(() => Provenance.validate(record));
  }
  const p = { ...deal.provenance, kind: 'transcription' };
  for (const checked of [undefined, null, {}, { by: '', date: '2026-05-01' }, { by: 'Tester', date: '2026-02-30' }]) {
    assert.throws(() => Provenance.validate({ ...p, checked }), /checker/);
  }
  const checked = { by: 'Test musician', date: '2026-05-01' };
  assert.match(Provenance.line(Provenance.validate({ ...p, checked })), /Test musician · 2026-05-01/);
  assert.match(Provenance.headline({ ...p, checked }), /Checked by Test musician · 2026-05-01/);
  assert.throws(() => Provenance.validate({ ...p, checked, kind: 'estimated' }));
  assert.throws(() => Provenance.validate({ ...p, checked, sources: [{ name: 'Bad', url: 'javascript:alert(1)' }] }));
});

test('every change has playable roots, thirds and fifths in all three positions', () => {
  for (const [id, score] of Object.entries(scores)) {
    const c = chart(score), key = id === 'brown' ? 'E' : 'A';
    const changes = c.list.flatMap(m => m.changes);
    for (const {t, ch} of changes) assert.equal(c.read(t).chord, ch);
    for (const ch of new Set(changes.map(change => change.ch))) {
      for (const first of [4, 9, 12]) for (const degree of [0, 1, 2]) {
        const {target, names} = Positions.pattern(key, ch, first, degree);
        assert.equal(target.name, names[degree]);
        assert.ok(target.string >= 1 && target.string <= 6 && target.fret >= first && target.fret <= first+4);
      }
    }
  }
  assert.deepEqual(Positions.pattern('A','C#7',9).names, ['C♯','E♯','G♯','B']);
  assert.deepEqual(Positions.pattern('A','D#dim',9).names, ['D♯','F♯','A','C']);
  const e = Positions.pattern('E','E',9,0);
  assert.deepEqual(e.names, ['E','G♯','B']);
  assert.equal(e.target.string, 1);
  assert.equal(e.target.fret, 12);
});
