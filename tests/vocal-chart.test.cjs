'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const {validate} = require('../engine/lesson.cjs');
const concertChart = require('../engine/chart.cjs');
const Memory = require('../demo/memory.js');
const Wind = require('../demo/wind.js');
const {vocalGuide,vocalWave} = require('../demo/wind-guide.js');
const score = validate(require('../examples/against-the-wind.json'));
const guide = vocalGuide(score, Wind.sections);
const chart = concertChart({...guide.concert,hold:true});

test('every sung line, attack and release maps back to the same concert time', () => {
  assert.equal(guide.bars.length, 48);
  assert.equal(score.notes.length, 374);
  assert.equal(guide.notes.length, score.notes.length);
  assert.equal(guide.notes.filter(n=>n[3]==='check').length, 84);
  assert.equal(chart.list.filter(m=>!m.lead).length, 3);
  for (const [i,n] of guide.notes.entries()) {
    const line = guide.bars.findLastIndex(([t])=>t<=n[0]);
    const original = score.notes[i];
    assert.ok(Math.abs(n[0]+guide.offsets[line]-original[0])<.001);
    assert.ok(Math.abs(n[5]+guide.offsets[line]-original[5])<.001);
    assert.deepEqual(n.slice(1,5), original.slice(1,5));
    assert.equal(chart.read(original[0]).active.notes[0], original);
    assert.ok(n[5] <= (guide.notes[i+1]?.[0] ?? guide.duration));
    assert.ok(n[2]<=5);
  }
  assert.ok(guide.duration<score.duration);
  assert.equal(guide.offsets[0],51.65);
});

test('six listening exercises use real targets, different endings and playable sound', () => {
  assert.equal(Wind.sections.length,6);
  for (const [i,s] of Wind.sections.entries()) {
    const line = guide.notes.filter(n=>n[0]>=guide.bars[s.focus][0] && n[0]<guide.bars[s.focus+1][0]);
    const target = line.slice(...s.slice).at(-1);
    assert.notEqual([0,64,59,55,50,45,40][target[1]]+target[2],s.other);
    assert.ok(s.opts[s.answer]);
    for(const suffix of ['target','good','other','good-slow','other-slow']){
      const id=i+'-'+suffix;
      assert.ok(guide.practiceWaves[id].some(Boolean));
      const url=guide.recording(id);
      assert.equal(guide.recording(id),url);
      assert.match(url,/^blob:/);
      URL.revokeObjectURL(url);
    }
  }
  const sound=mix=>Buffer.from(vocalWave([[.1,55,.3]],.5,mix));
  const preview=sound('preview');
  assert.equal(preview.subarray(0,4).toString(),'RIFF');
  assert.equal(preview.readUInt32LE(40),16000);
  assert.ok(preview.subarray(44).some(Boolean));
  assert.ok(!sound('band').equals(sound('guitar')));
  assert.ok(!sound('study').equals(sound('guitar')));
});

test('the chapter editor and practice history use the Hoffman lesson independently', () => {
  const code=readFileSync(join(__dirname,'../demo/chapters.js'),'utf8');
  const chapters=vm.runInNewContext(code+'\nChapters',{isWind:true,isBrown:false,WindLesson:Wind,URL,URLSearchParams});
  assert.equal(chapters.defaults.length,6);
  assert.ok([...chapters.defaults,...chapters.extras].every(chapters.valid));
  assert.equal(new Set(Object.values(Memory.keys)).size,3);
  assert.equal(chapters.timeline(chapters.defaults).total,619);
  const source={attempts:{3:{review:true}}};
  const route={...Memory.path('wind'),source,name:'Brown-Eyed Women',lines:Memory.fresh};
  const plan=Memory.plan(source,{},route);
  assert.equal(plan.first,3);
  assert.match(plan.message,/Brown-Eyed Women/);
  assert.match(plan.message,/repeat the open G/);
});
