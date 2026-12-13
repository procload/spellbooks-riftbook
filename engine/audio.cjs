'use strict';
const {execFileSync}=require('node:child_process');
const M=require('./clock.cjs');
const opens=[64,59,55,50,45,40];

function decode(path){
 const b=execFileSync('ffmpeg',['-nostdin','-v','error','-protocol_whitelist','file,pipe','-i',require('node:path').resolve(path),'-t','1201','-vn','-af','pan=mono|c0=c0','-ar','8000','-f','f32le','-'],{maxBuffer:40e6});
 if(!b.length||b.length>1200*32000)throw Error('Use a local recording up to 20 minutes with an audio track.');
 return new Float32Array(b.buffer,b.byteOffset,b.length/4);
}
// YIN cumulative mean normalized difference, 64 ms windows at 10 ms hops.
function detect(x){
 const rms=[],tones=[],strength=[],diff=new Float64Array(122);
 for(let i=0;i+512<=x.length;i+=80){
  let e=0;
  for(let j=i;j<i+384;j++)e+=x[j]*x[j];
  rms.push(Math.sqrt(e/384));
  if(e<.0001){tones.push(null);strength.push(0);continue}
  let total=0,best=0;
  for(let lag=1;lag<122;lag++){
   let d=0;
   for(let j=i;j<i+384;j++)d+=(x[j]-x[j+lag])**2;
   total+=d;diff[lag]=lag*d/(total||1);
   if(lag>=6&&diff[lag-1]<.24&&diff[lag]>=diff[lag-1]){best=lag-1;break}
  }
  const a=diff[best-1],b=diff[best],c=diff[best+1];
  const period=best+.5*(a-c)/(a+c-2*b||1);
  const midi=Math.round(69+12*Math.log2(8000/period/440));
  tones.push(best&&midi>=40&&midi<=86?midi:null);strength.push(1-b);
 }
 const peak=rms.reduce((a,b)=>Math.max(a,b),0),events=[];
 for(let i=0;i<tones.length;i++){
  let p=tones[i];if(!p||rms[i]<peak*.038)continue;
  const prev=events.at(-1),t=i/100+.024;
  // A new pick attack can repeat the same pitch without a silent frame.
  const attack=prev&&t-prev.t>.09&&rms[i]>2.2*rms[i-3]&&rms[i]>.23*peak;
  if(prev&&p===prev.pitch&&t-prev.last<.045&&!attack){prev.count++;prev.last=t;prev.strength+=strength[i]}
  else events.push({t,pitch:p,last:t,count:1,strength:strength[i]});
 }
 let fret=5;
 return events.filter(e=>e.count>=6).map(e=>{
  const choices=opens.map((o,i)=>[i+1,e.pitch-o]).filter(([,f])=>f>=0&&f<=22);
  const cost=([s,f])=>Math.abs(f-fret)+.35*Math.abs(f-5)+.15*s;
  const [string,f]=choices.sort((a,b)=>cost(a)-cost(b))[0];fret=f;
  return [+e.t.toFixed(3),string,f,e.strength/e.count<.91?'check':'',null,+(e.last+.01).toFixed(3)];
 });
}
function sync(reference,target){
 const ref=M.fingerprint(reference),duration=target.length/8000;
 if(duration<5||reference.length<40000)throw Error('Use clips at least five seconds long');
 const width=Math.min(duration-.1,reference.length/8000-.1,8);
 const n=Math.min(32,Math.max(1,Math.floor(duration/10))),points=[];
 for(let i=0;i<n;i++){
  const lo=Math.round((duration-width)*(i+.5)*8000/n);
  const hit=M.search(ref,M.fingerprint(target.subarray(lo,lo+Math.round(width*8000))));
  if(hit?.ok)points.push([+hit.at.toFixed(4),+(lo/8000+hit.center).toFixed(4)]);
 }
 const clean=M.robust(points);
 if(clean.length<(n>1?2:1))throw Error('No reliable match. Use the same performance or mark cues manually.');
 return clean;
}
module.exports={decode,detect,sync};
