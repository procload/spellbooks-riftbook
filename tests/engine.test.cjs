'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const M=require('../engine/clock.cjs'),{detect,sync}=require('../engine/audio.cjs');
const {validate,draft}=require('../engine/lesson.cjs'),chart=require('../engine/chart.cjs');
const cli=path.join(__dirname,'../bin/riftbook.cjs');
const run=(...args)=>execFileSync(process.execPath,[cli,...args],{encoding:'utf8',stdio:'pipe'});
function tmp(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'riftbook-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return name=>path.join(root,name)}
for(const name of ['deal','brown-eyed-women','against-the-wind'])test('compile '+name,t=>{
 const p=tmp(t),file=path.join(__dirname,'../examples/'+name+'.json');
 run('validate',file);run('build',file,'-o',p('web'));
 const html=fs.readFileSync(p('web/index.html'),'utf8');new vm.Script(html.split('<script>')[1].split('</script>')[0]);
 assert.match(html,/Guitar fretboard/);assert.ok(!html.includes('<script src'));
});
test('new study, safe embedding, prevent overwrite',t=>{
 const p=tmp(t),name='Unfamiliar </script><script>title';
 run('new',name,'--chords','Am,G','--bars','6','-o',p('song.json'));
 assert.throws(()=>run('new','Another','-o',p('song.json')));
 const d=JSON.parse(fs.readFileSync(p('song.json')));
 assert.equal(d.bars[3][1],'G');assert.equal(d.sections.length,2);
 run('build',p('song.json'),'-o',p('web'));
 assert.ok(!fs.readFileSync(p('web/index.html'),'utf8').includes(name));
});
test('reject invalid score and timing data',()=>{
 const d=draft({title:'Test',bpm:90,duration:10,chords:['E']});
 for(const change of [{notes:[[1,9,9]]},{notes:[[1,3,25]]},{notes:[[11,3,7]]},{anchors:[[4,5],[7,2]]},{bars:[[1,'E']]},{sections:[{bar:3,title:'Test'}]},{sources:[{title:'test',youtube:'bad'}]}])
  assert.throws(()=>validate({...d,...change}));
});
test('tab, cursor and reversible clock agree beyond the original 314 second reference',()=>{
 const m=M.warp([[20,21],[210,212],[400,403]]);
 assert.equal(m.pairs.length,3);
 const c=chart({bars:[[[0,.5,1,1.5],'C']],parts:[[0,'Intro']],end:2,notes:[[0,2,1],[.07,2,3],[.13,2,4],[1.7,1,3]]});
 for(const g of c.list[0].groups){
  assert.ok(Math.abs(c.instant(c.list[0],g.x)-g.t)<1e-7);
  assert.ok(Math.abs(m.score(m.video(g.t+350))-350-g.t)<1e-8);
 }
});
function riff(seconds){
 const x=new Float32Array(seconds*8000);
 let seed=556;
 for(let i=0;i<x.length;i+=2000){
  seed=seed*16807%2147483647;
  const midi=55+seed%19;
  for(let j=0;j<1820;j++)x[i+j]=Math.sin(2*Math.PI*440*2**((midi-69)/12)*j/8000)*Math.exp(-j/900);
 }
 return x;
}
test('unknown song, clipped alternate take and silent input',()=>{
 const ref=riff(40),excerpt=ref.slice(8000*6,8000*36);
 assert.equal(detect(ref.slice(0,16000)).length,8);
 const map=M.warp(sync(ref,excerpt));assert.ok(Math.abs(map.video(14)-8)<.03);
 assert.throws(()=>sync(ref,new Float32Array(80000)),/No reliable/);
});
test('transcribe, validate, sync and build an original tune via FFmpeg',t=>{
 try{execFileSync('ffmpeg',['-version'])}catch{return t.skip('FFmpeg unavailable')}
 const p=tmp(t),samples=riff(30);
 for(const [file,lo] of [['riff.wav',0],['cut.wav',40000]]){
  execFileSync('ffmpeg',['-v','error','-f','f32le','-ar','8000','-ac','1','-i','-','-c:a','pcm_s16le',p(file)],{input:Buffer.from(samples.buffer,lo*4)});
 }
 run('transcribe',p('riff.wav'),'--title','Night Walk','--bpm','120','-o',p('lesson.json'));
 run('sync',p('riff.wav'),p('cut.wav'),'-o',p('anchors.json'));
 run('validate',p('lesson.json'));run('build',p('lesson.json'),'--anchors',p('anchors.json'),'-o',p('site'));
 const notes=JSON.parse(fs.readFileSync(p('lesson.json'))).notes;
 assert.equal(notes.length,120);
 let seed=556;
 notes.forEach(([t,s,f],i)=>{
  seed=seed*16807%2147483647;
  assert.equal([0,64,59,55,50,45,40][s]+f,55+seed%19);
  assert.ok(Math.abs(t-i*.25)<.05);
 });
 assert.ok(fs.existsSync(p('site/index.html')));
});

test('unknown chord before a delayed vocal entrance is a rest', () => {
 const c=chart({end:6,hold:true,parts:[[0,'Intro'],[1,'Voice']],
  bars:[[[0,.5,1,1.5],'?'],[[2,2.5,3,3.5],'?'],[[4,4.5,5,5.5],'?']],
  notes:[[2.5,3,0,null,null,3]]});
 assert.deepEqual(c.read(0).active.notes,[]);
 assert.equal(c.read(2).active,null);
 assert.equal(c.read(2.5).active.notes[0][1],3);
 assert.deepEqual(c.read(4).active.notes,[]);
});
