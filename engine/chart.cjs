const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
'use strict';
// All positions inside this chart are relative to the song. Only the video
// boundary translates to the upload clock, which may span an entire concert.
function concertChart(score){
 const shapes={C:'x32010',F:'133211',Am:'x02210',Em:'022000',Dm:'xx0231',A:'x02220',B:'x24442',E:'022100',D:'xx0232',G:'320003',
  'C#m':'x46654','F#m':'244222','G#m':'466444',Bm:'x24432',A7:'x02020',
  B7:'x21202','C#7':'x46464','F#7':'242322','D#dim':'xx1212'};
 const start=i=>score.bars[i]?.[0][0]??score.end;
 const list=score.bars.map(([beats,first,second],i)=>{
  const from=start(i),to=start(i+1);
  const changes=[{t:from,ch:first}];
  if(second)changes.push({t:beats[beats.length/2],ch:second});
  const groups=[];
  return {i,from,to,beats,changes,groups,part:score.parts.findLastIndex(([bar])=>bar<=i)};
 });
 const index=t=>Math.max(0,list.findLastIndex(m=>m.from<=t+.00001));
 for(const n of score.notes){
  const m=list[index(n[0])],last=m.groups.at(-1);
  if(last&&last.t===n[0])last.notes.push(n);
  else m.groups.push({t:n[0],notes:[n]});
 }
 for(const m of list){
  m.lead=m.groups.length>0;
  if(!m.lead)for(const {t,ch} of m.changes){
   const notes=Array.from(shapes[ch]||'xxxxxx',(f,j)=>f==='x'?null:[t,6-j,+f]).filter(Boolean);
   m.groups.push({t,notes});
  }
  // Spread fast ornaments enough for the numbers to stay legible.
  const n=m.groups.length,gap=Math.min(.058,.89/(n||1));
  m.groups.forEach((g,i)=>{
   const fraction=.055+.89*(g.t-m.from)/(m.to-m.from);
   g.x=Math.min(.95-(n-i-1)*gap,Math.max((m.groups[i-1]?.x??-gap)+gap,fraction));
  });
  m.knots=[[m.from,.055],...m.groups.filter(g=>g.t>m.from).map(g=>[g.t,g.x]),[m.to,.96]];
 }
 function interpolate(m,t,i){
  const k=clamp(m.knots.findLastIndex(v=>v[i]<=t),0,m.knots.length-2);
  const a=m.knots[k],b=m.knots[k+1];
  return a[1-i]+(b[1-i]-a[1-i])*clamp((t-a[i])/(b[i]-a[i]),0,1);
 }
 const x=(m,t)=>interpolate(m,t,0),instant=(m,pct)=>interpolate(m,pct,1);
 function read(t){
  const m=list[index(t)],beat=m.beats.findLastIndex(b=>b<=t+.00001);
  const group=m.groups.findLastIndex(g=>g.t<=t+.00001);
  const change=m.changes.findLastIndex(c=>c.t<=t+.00001);
  const chord=m.changes[Math.max(0,change)].ch;
  const next=m.changes[Math.max(0,change)+1]??list[m.i+1]?.changes[0];
  // A new bar can begin while the previous note is still ringing. Do not
  // retrigger that note or replace it prematurely with the next fingering.
  const previous=group===-1&&m.lead&&score.hold?list[m.i-1]?.groups.at(-1):null;
  // An unknown chord has an empty shape. It cannot sustain a note.
  const carry=previous?.notes[0]?.[5]>m.from?previous:null;
  const g=m.groups[group]??carry,upcoming=m.groups[group+1]??list[m.i+1]?.groups[0];
  const release=g?.notes[0]?.[5];
  const rest=score.hold&&release&&t>release+.04&&(!upcoming||upcoming.t-release>.125);
  return {m,beat,group:rest?-1:carry?-3:group,chord,next,active:rest?null:g,upcoming};
 }
 return {list,start,read,x,instant,index,solo:score.parts.find(p=>p[1]==='Solo I')?.[0]??0};
}

if(typeof module!=='undefined')module.exports=concertChart;
