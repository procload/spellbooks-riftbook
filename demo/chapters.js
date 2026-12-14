// This file contains editorial cues and references. The videos stay on YouTube.
'use strict';
const Chapters = (() => {
 const amar = {channel:'amarguitar',id:'E9KvrpEmU2c',work:'Deal · Harmonic analysis and Buffalo solo'};
 const willow = {channel:'Weeping Willow Guitar Lessons',id:'EMOfLGeErv8',work:'Deal · Jerry Garcia solo, July 4, 1989'};
 const concert = {channel:'Grateful Dead',id:'A8rVM8GlD4c',work:'Truckin’ Up to Buffalo · Full concert'};
 const marty = {channel:'Marty Music',id:'m_IiyJu60-c',work:'How to Play the Major Pentatonic Scale'};
 const rhythm = {channel:'amarguitar',id:'WTA8LjqTJ2Q',work:'Deal · Intro, chords and rhythm'};
 const phrases=[
  {bar:0, title:'Catch the opening rake',cue:'Brush the D, G and B strings in one stroke. Let the A on the B string ring out above the other notes.'},
  {bar:4, title:'Bend into the change',cue:'Listen for B7 in bar 7. Bend fret 12 on the B string up just half a step, then let it fall back to B.'},
  {bar:8, title:'Find the landing note',cue:'Walk down the D string, cross to the A string and land on fret 9 just as F♯ minor arrives.'},
  {bar:14, title:'Build into the next pass',cue:'Play the climb in groups of three. Keep the first group quiet so the last one can rise above it.'},
  {bar:18, title:'Compare the second pass',cue:'The chords repeat, but the melody starts an octave higher. Listen for the high A, then walk down to G♯ over C♯7.'},
  {bar:32, title:'Bring the phrase home',cue:'Stay with the bass as the chords alternate. Find the C to C♯ slide on the A string as the solo closes.'}
 ];
 const chapter=(src,start,end,title,focus,tip,bar)=>({...src,start,end,title,focus,tip,bar});
 const defaults=[
  chapter(amar,51,125,'Hear the solo',0,'Brush the D, G and B strings in one downstroke. Let the A on top ring out, then try it with the band.'),
  chapter(willow,104,182,'Follow the chords',0,'Strum once at each change. Listen to how C♯7 pulls you into F♯ minor, then fit the melody over those chords.'),
  chapter(marty,215,301,'Major meets minor',0,'A major and F♯ minor pentatonic share five notes. Hear the line end on A, then F♯. Which one sounds like home over the first chord of “Deal”?'),
  chapter(amar,282,319,'Why the opening works',0,'On the G string, play frets 9, 10 and 11 over A, C♯7 and F♯ minor. A single half step at each change ties the chords together.'),
  chapter(willow,270,620,'Play the first eight bars',1,'Start with the second half of the phrase. As B7 arrives, bend the B string at fret 12 up half a step, then release it.'),
  chapter(concert,3538,3601,'Live in Buffalo',4,'There are two passes through the same changes. Listen for the high A that starts the second pass. Can you sing it before Jerry plays it?')
 ];
 const extras=[
  chapter(amar,125,226,'What makes Deal tricky?',0),
  chapter(willow,182,270,'Play over the changes',2),
  chapter(amar,343,478,'Listen to the band',3),
  chapter(willow,620,1098,'Finish the first pass',2),
  chapter(willow,1098,1359,'Go up the neck',4),
  chapter(willow,1359,1695,'Close the second pass',5),
  chapter(rhythm,40,234,'Learn the intro lick',0,'Compare the song’s intro with the start of the solo. Listen for the A shape that gives both lines a sense of home.'),
  chapter(rhythm,234,712,'Build the verse rhythm',0,'Play the opening changes as simple downstrokes. Keep a steady pulse as the chords start moving twice per bar.')
 ];
 const time=n=>[Math.floor(n/3600)||null,Math.floor(n/60)%60,Math.floor(n%60)].filter(x=>x!==null).map((v,i)=>i?String(v).padStart(2,'0'):v).join(':');
 function parseTime(input){
   const raw=String(input??'').trim().toLowerCase();
   if(/^\d+(?::\d{1,2}){0,2}$/.test(raw)){
    const parts=raw.split(':').map(Number);
    if(parts.slice(1).some(v=>v>59))return NaN;
    return parts.reduce((a,b)=>a*60+b,0);
   }
   const m=raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
   return raw&&m ? +(m[1]||0)*3600+ +(m[2]||0)*60+ +(m[3]||0) : NaN;
 }
 function fromURL(raw){
   try{
    const u = new URL(raw.trim().replace(/^(?!(?:https?:)?\/\/)/i,'https://'));
    if(!['http:','https:'].includes(u.protocol))return null;
    const domain=u.hostname.replace(/^(www|m|music)\./,'');
    if(!['youtube.com','youtube-nocookie.com','youtu.be'].includes(domain))return null;
    const [kind,code]=u.pathname.split('/').slice(1);
    const id=domain==='youtu.be'?kind:kind==='watch'?u.searchParams.get('v'):['live','shorts','embed'].includes(kind)?code:null;
    if(!/^[\w-]{11}$/.test(id||''))return null;
    const start=parseTime(u.searchParams.get('t')||u.searchParams.get('start')||new URLSearchParams(u.hash.slice(1)).get('t'));
    return {id,start:Number.isFinite(start)?start:0,end:parseTime(u.searchParams.get('end'))};
   }catch{return null}
 }
 const url=(v,t=v.start)=>'https://www.youtube.com/watch?v='+v.id+'&t='+Math.floor(t)+'s';
 const key=v=>[v.id,v.start,v.end].join(':');
 const valid=v=>v&&/^[\w-]{11}$/.test(v.id||'')&&[v.start,v.end,v.focus].every(Number.isInteger)&&v.start>=0&&v.end>v.start&&v.end<86400&&v.focus>=0&&v.focus<phrases.length&&[v.title,v.channel,v.work].every(s=>typeof s==='string'&&s.trim()&&s.length<=100);
 function timeline(list){
   let total=0;
   const cuts = list.map(v=>{const length=v.end-v.start,offset=total;total+=length;return {...v,length,offset}});
   function position(t){
    const i=Math.max(0,cuts.findLastIndex(c=>t>=c.offset)),c=cuts[i];
    return {i,second:Math.min(c.length,Math.max(0,t-c.offset))};
   }
   return {cuts,total,position};
 }
 const source=typeof isWind!=='undefined'&&isWind?WindLesson:typeof isBrown!=='undefined'&&isBrown?BrownLesson:{defaults,extras,phrases};
 return {...source,time,parseTime,fromURL,url,key,valid,timeline};
})();
if(typeof module==='object')module.exports=Chapters;
