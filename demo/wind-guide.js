'use strict';
// The concert clock stays on track 21. The study clock keeps every sung
// line in order while cutting out the introduction, dobro break and applause.
function vocalGuide(lesson, drills) {
 const midi = n => [0,64,59,55,50,45,40][n[1]] + n[2];
 const round = x => Math.round(x * 1000) / 1000;
 const bars=[],notes=[],lines=[],offsets=[];
 let duration=0;
 lesson.bars.forEach(([start],i)=>{
  const end=lesson.bars[i+1]?.[0] ?? lesson.duration;
  const line=lesson.notes.filter(n=>n[0]>=start && n[0]<end);
  if(!line.length)return;
  offsets.push(round(start-duration));
  lines.push(line);
  bars.push([duration,'?']);
  for(const [t,s,f,flag,bend,release] of line){
   notes.push([round(duration+t-start),s,f,flag,bend,round(duration+release-start)]);
  }
  duration=round(duration+end-start);
 });
 const concert={
  base:0,end:lesson.duration,notes:lesson.notes,parts:lesson.sections.map(s=>[s.bar,s.title]),
  bars:lesson.bars.map(([t])=>[[t],'?'])
 };
 const events=notes.map(n=>[n[0],midi(n),n[5]-n[0]]);
 const sounds=new Map();
 function put(name,events,duration){
  const wave=Array(300).fill(0);
  for(const [start,,length] of events){
   const first=Math.floor(start/duration*wave.length);
   const last=Math.min(wave.length,Math.ceil((start+length)/duration*wave.length));
   for(let j=first;j<last;j++)wave[j]=Math.max(wave[j],Math.round(96*Math.exp(-1.7*(j-first)*duration/wave.length)));
  }
  sounds.set(name,{events,duration,wave});
  return wave;
 }
 const wave=put('study',events,duration);
 put('guitar',events,duration);
 put('band',events,duration);
 const previewEnd=bars[4][0];
 const previewWave=put('preview',events.filter(e=>e[0]<previewEnd),previewEnd);
 const practiceWaves={};
 drills.forEach(({focus,slice,other},i)=>{
  const pitches=lines[focus].slice(...slice).map(midi);
  const save=(name,seq,step)=>{
   const key=i+'-'+name;
   practiceWaves[key]=put(key,seq.map((p,k)=>[.06+k*step,p,step*.92]),.2+seq.length*step);
  };
  save('target',[pitches.at(-1)],.85);
  for(const [kind,last] of [['good',pitches.at(-1)],['other',other]]){
   const take=[...pitches.slice(0,-1),last];
   save(kind,take,.38);
   save(kind+'-slow',take.slice(-2),.72);
  }
 });
 function recording(name){
  const sound=sounds.get(name);
  if(!sound.url){
   const data=vocalWave(sound.events,sound.duration,name);
   sound.url=URL.createObjectURL(new Blob([data],{type:'audio/wav'}));
  }
  return sound.url;
 }
 return {bars,notes,duration,offsets,concert,wave,practiceWaves,previewWave,previewEnd,recording};
}

// A plucked string and a quiet, muted attack for rhythm practice. Generate
// only the requested mix on this device. No sample library or concert audio.
function vocalWave(events,duration,mix){
 const rate=16000, samples=Math.ceil(duration*rate);
 const buffer=new ArrayBuffer(44+samples*2), view=new DataView(buffer);
 const tag=(at,s)=>[...s].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
 const word=(at,x)=>view.setUint16(at,x,true), dword=(at,x)=>view.setUint32(at,x,true);
 tag(0,'RIFF');dword(4,buffer.byteLength-8);tag(8,'WAVE');tag(12,'fmt ');
 dword(16,16);word(20,1);word(22,1);dword(24,rate);dword(28,rate*2);
 word(32,2);word(34,16);tag(36,'data');dword(40,samples*2);
 const table=new Float32Array(4096);
 for(let i=0;i<table.length;i++){
  const a=2*Math.PI*i/table.length;
  table[i]=.51*Math.sin(a)+.21*Math.sin(2*a)+.11*Math.sin(3*a)+.04*Math.sin(4*a);
 }
 const pulse=mix==='band'||mix==='study', voice=mix!=='band';
 const decay=Math.exp(-2.6/rate);
 let seed=179;
 for(const [start,midi,length] of events){
  const offset=Math.round(start*rate), n=Math.min(samples-offset,Math.round(length*rate));
  const step=table.length*440*2**((midi-69)/12)/rate;
  let amp=1;
  for(let i=0;i<n;i++){
   let v=voice?table[Math.floor(i*step)&4095]*amp*Math.min(i/65,1,(n-i)/185):0;
   if(pulse && i<800){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    v+=(seed/2147483648-1)*(1-i/800)**3*(voice ? .13 : .52);
   }
   view.setInt16(44+2*(offset+i),Math.round(30000*v),true);
   amp*=decay;
  }
 }
 return buffer;
}
if(typeof module==='object')module.exports={vocalGuide,vocalWave};
