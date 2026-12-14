'use strict';
const Provenance=require('./provenance.cjs');
const {robust}=require('./clock.cjs');
const isText=v=>typeof v==='string'&&v.trim().length>0;
function check(ok,msg){if(!ok)throw Error(msg)}
function validate(d){
 check(d.version===1&&isText(d.title),'Expected version 1 and a title');
 check(Number.isFinite(d.duration)&&d.duration>0&&d.duration<=1200,'Expected duration in seconds, up to 1200');
 check(Number.isFinite(d.bpm)&&d.bpm>=20&&d.bpm<=320,'Expected bpm from 20 to 320');
 check(Array.isArray(d.bars)&&d.bars[0]?.[0]===0,'Bars must start at zero');
 const time=t=>Number.isFinite(t)&&t>=0&&t<d.duration;
 d.bars.forEach(([t,ch,second],i)=>check(time(t)&&(!i||t>d.bars[i-1][0])&&isText(ch)&&(!second||isText(second)),'Invalid bar '+(i+1)));
 check(Array.isArray(d.notes),'Missing notes array');
 d.notes.forEach(([t,s,f,flag,bend,end],i)=>{
  check(time(t)&&(!i||t>=d.notes[i-1][0])&&Number.isInteger(s)&&s>=1&&s<=6&&Number.isInteger(f)&&f>=0&&f<=24,'Invalid time, string or fret at note '+(i+1));
  check((flag==null||typeof flag==='string')&&(bend==null||Number.isInteger(bend)&&bend>=0&&bend<=24)&&(end==null||Number.isFinite(end)&&end>t&&end<=d.duration),'Invalid expression or end at note '+(i+1));
 });
 check(Array.isArray(d.sections)&&d.sections[0]?.bar===0,'First section must start at bar index 0');
 d.sections.forEach(({bar,title,cue},i)=>check(isText(title)&&Number.isInteger(bar)&&bar<d.bars.length&&(!i||bar>d.sections[i-1].bar)&&(cue==null||isText(cue)),'Invalid section '+(i+1)));
 for(const s of d.sources||[])check(isText(s.title)&&/^[a-zA-Z0-9_-]{11}$/.test(s.youtube)&&Number.isFinite(s.start)&&s.start>=0,'Expected a source title, YouTube ID and start in seconds');
 if(d.provenance!==undefined)Provenance.validate(d.provenance);
 if(d.anchors)check(Array.isArray(d.anchors)&&JSON.stringify(robust(d.anchors))===JSON.stringify(d.anchors),'Inconsistent or unsorted timing anchors');
 return d;
}
function draft({title,bpm,key,chords,duration,notes=[],description}){
 if(!(bpm>=20&&bpm<=320&&duration>0&&duration<=1200))throw Error('Check tempo and duration');
 const bars=[],sections=[];
 for(let i=0;i*240/bpm<duration-.001;i++){
  bars.push([+(i*240/bpm).toFixed(4),chords[i%chords.length]]);
  if(i%4===0)sections.push({bar:i,title:'Phrase '+(sections.length+1),cue:'Sing the first note, play the phrase slowly, then repeat it without looking.'});
 }
 return validate({version:1,title,bpm,key,duration,description,bars,notes,sections,sources:[]});
}
module.exports={draft,validate};
