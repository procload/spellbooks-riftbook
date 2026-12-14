'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const chart = require('../engine/chart.cjs');
const scores = require('../demo/concert-score.js');
const { phrase } = require('../demo/coach.js');
const { pattern } = require('../demo/positions.js');

test('Capitol bars 50–51 teach moving thirds and a held common tone over the same band', () => {
  const { brown } = scores, clock = chart(brown);
  const moving = phrase(brown, clock, 'E', 49, 9, 1);
  assert.deepEqual(moving, phrase(brown, clock, 'E', 50, 9, 1));
  assert.equal(moving.label, 'Bars 50–51');
  assert.deepEqual([moving.from, moving.to], [109.431, 114.041]);
  assert.deepEqual(moving.steps.map(s => [s.ch,s.string,s.fret,s.name,s.t,s.hold]),
    [['A',1,9,'C♯',109.431,false],['C#m',1,12,'E',111.736,false]]);
  const held = phrase(brown, clock, 'E', 50, 9, 1, true);
  assert.deepEqual(held.steps.map(s => [s.ch,s.tone,s.string,s.fret,s.hold]),
    [['A',1,1,9,false],['C#m',0,1,9,true]]);
  assert.notEqual(held.steps[0].bass, held.steps[1].bass);
  assert.equal(brown.notes.length, 0);
});

test('both passes teach the two-beat A and Buffalo E to E sharp on the recording clock', () => {
  const { brown, deal } = scores;
  for (const index of brown.compare.starts) {
    const p = phrase(brown, chart(brown), 'E', index, 9, 1);
    assert.deepEqual(p.steps.map(s => [s.ch,s.beats]), [['A',2],['E',4]]);
    assert.match(p.prompt, /two beats/);
  }
  for (const index of deal.compare.starts) {
    const p = phrase(deal, chart(deal), 'A', index, 9, 1, true);
    assert.deepEqual(p.steps.map(s => [s.name,s.fret]), [['E',12],['E♯',13]]);
    const split = phrase(deal, chart(deal), 'A', index+2, 9, 1);
    assert.deepEqual(split.steps.map(s => [s.ch,s.beat]), [['F#m',1],['E',3],['D',1],['D#dim',3]]);
  }
});

test('the bridge and the passing diminished chord keep their contours in all three positions', () => {
  const { brown,deal } = scores;
  for (const first of [4,9,12]) {
    const bridge = phrase(brown,chart(brown),'E',90,first,1,true);
    const passing = phrase(deal,chart(deal),'A',46,first,1,true);
    const contour = p => p.steps.map(s => s.pitch - p.steps[0].pitch);
    assert.deepEqual(contour(bridge), [0,-2,-4,-5]);
    assert.deepEqual(contour(passing), [0,-2,-4,-3]);
  }
});

test('every bar, target and position has a stable playable phrase, including endings', () => {
  const tuning = [0,64,59,55,50,45,40];
  for (const [song,score] of Object.entries(scores)) {
    const c = chart(score), key = song === 'brown' ? 'E' : 'A';
    const original = JSON.stringify(score);
    for (const first of [4,9,12]) for (const degree of [0,1,2]) for (const idea of [false,true]) {
      let end = 0;
      for (const m of c.list) {
        const p = phrase(score, c, key, m.i, first, degree, idea);
        assert.ok(p.start <= m.i && p.end > m.i && p.end-p.start <= 3);
        assert.ok(p.steps.length <= 4);
        if (p.title === 'Count the short bar') assert.equal(p.steps[0].beats,2);
        if (p.start === m.i) {
          assert.equal(end, m.i);
          end = p.end;
        }
        assert.equal(p.end, end);
        assert.equal(c.list[p.start].part, c.list[p.end-1].part);
        assert.equal(p.from, p.steps[0].t);
        assert.equal(p.to, p.steps.at(-1).to);
        assert.doesNotMatch(p.prompt, /undefined|NaN/);
        for (const [i,s] of p.steps.entries()) {
          assert.ok(s.t < s.to && s.to === (p.steps[i+1]?.t ?? p.to));
          assert.equal(c.read(s.t).chord, s.ch);
          assert.equal(s.pitch, tuning[s.string] + s.fret);
          assert.ok(s.bass < s.harmony && s.harmony < s.pitch);
          const shape = pattern(key,s.ch,first,idea ? s.tone : degree);
          const dot = idea ? shape.dots.find(d => d.tone === s.tone && d.string === s.string) : shape.target;
          assert.equal(s.fret, dot.fret);
          assert.equal(s.name, dot.name);
          assert.equal(s.string, dot.string);
          if (s.hold) assert.equal(s.pitch,p.steps[i-1].pitch);
        }
      }
      assert.equal(end,c.list.length);
    }
    assert.equal(JSON.stringify(score), original);
  }
});
