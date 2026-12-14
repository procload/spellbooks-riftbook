#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {parseArgs}=require('node:util');
const {detect,decode,sync}=require('../engine/audio.cjs');
const {draft,validate}=require('../engine/lesson.cjs');
const help=`Riftbook • Node 20+
  new "Song title" [--bpm 100 --key E --chords E,A,B,E --bars 8] -o lesson.json
  analyze recording.wav
  transcribe recording.wav --title "Song" --bpm 92 --chords Am,G -o lesson.json
  sync reference.wav film.mp4 -o anchors.json
  validate lesson.json
  build lesson.json [--anchors anchors.json] [--out out]
  serve [directory] [--port 4173]
Analysis and sync use FFmpeg. Generated lessons work offline. Select the media file in the player.
Use --notes notes.json during transcription for externally detected or reviewed notes.`;
const read=p=>fs.readFileSync(p,'utf8');
const src=p=>read(path.join(__dirname,'..',p));
function main(){
 const options=Object.fromEntries(['title','bpm','chords','key','bars','port','anchors','notes','description'].map(k=>[k,{type:'string'}]));
 const {positionals:[cmd,a,b],values:v}=parseArgs({allowPositionals:true,options:{...options,out:{type:'string',short:'o'},help:{type:'boolean',short:'h'}}});
 if(!cmd||v.help||cmd==='help')return console.log(help);
 const json=(d,file=v.out)=>{
  const output=JSON.stringify(d,null,2)+'\n';
  if(!file)return process.stdout.write(output);
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,output,{flag:'wx'});console.log(file);
 };
 if(cmd==='serve'){
  const root=path.resolve(a||v.out||'out'),file=path.join(root,'index.html');
  if(!fs.statSync(file).isFile())throw Error('Build a lesson first');
  const port=Number(v.port||4173);
  const server=http.createServer((req,res)=>{
   if(!['/','/index.html'].includes(req.url.split('?')[0])){res.writeHead(404);res.end();return}
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end(read(file));
  });
  server.on('error',err=>{console.error(err.message);process.exitCode=1});
  server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));return;
 }
 if(!a)throw Error(help);
 if(cmd==='sync'){
  if(!b)throw Error('Specify the reference and the target');
  return json(sync(decode(a),decode(b)));
 }
 if(cmd==='analyze'){
  const pcm=decode(a),notes=detect(pcm);
  return json({duration:pcm.length/8000,estimatedNotes:notes.length,first:notes[0]||null,last:notes.at(-1)||null});
 }
 if(cmd==='new'||cmd==='transcribe'){
  const trans=cmd==='transcribe',bpm=Number(v.bpm||100),bars=Number(v.bars||8);
  if(!Number.isInteger(bars)||bars<1)throw Error('Use a positive integer for bars');
  const pcm=trans?decode(a):null;
  const notes=v.notes?JSON.parse(read(v.notes)):trans?detect(pcm):[];
  if(trans&&!notes.length)throw Error('No sustained pitches found. Try an isolated guitar part or supply --notes.');
  const chords=(v.chords||(trans?'?':'E,A,B,E')).split(',').map(c=>c.trim());
  const d=draft({title:v.title||(trans?path.parse(a).name:a),bpm,key:v.key||'Unspecified',chords,
    duration:trans?pcm.length/8000:bars*240/bpm,notes,
    description:v.description||(trans?'Estimated pitches and fingerings. Check each phrase against your recording.':'Chord study. Add a melody to the notes array to follow the lead.')});
  return json(d,v.out||'lesson.json');
 }
 if(cmd==='validate'||cmd==='build'){
  const d=JSON.parse(read(a));
  if(v.anchors)d.anchors=JSON.parse(read(v.anchors));
  validate(d);
  if(cmd==='validate')return console.log('Valid • '+d.title+' • '+d.bars.length+' bars • '+d.notes.length+' notes');
  const dir=path.resolve(v.out||'out'),file=path.join(dir,'index.html');
  const head='<!-- Riftbook generated lesson -->';
  if(fs.existsSync(file)&&!read(file).includes(head))throw Error('Choose a new output folder');
  const html=src('templates/lesson.html').replace('/*ENGINE*/',()=>[src('engine/clock.cjs'),src('engine/chart.cjs'),src('engine/provenance.cjs')].join('\n'))
    .replace('/*DATA*/',()=>JSON.stringify(d).replaceAll('<','\\u003c'));
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,html);console.log(file);return;
 }
 throw Error('Unknown command. Run riftbook --help');
}
try{main()}catch(e){console.error('Riftbook:',e.message);process.exitCode=1}
