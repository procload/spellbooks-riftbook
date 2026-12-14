'use strict';
// Reading the chord chart is the only input to these guitar exercises.
// Never copy a suggested fret into the performance score (or vice versa).
const Coach=(()=>{
 const positions=typeof module==='undefined'?Positions:require('./positions.js');
 const pretty=ch=>ch.replaceAll('#','♯').replace('dim','°7');
 const strings=['','high E','B','G','D','A','low E'];
 const opens=[0,64,59,55,50,45,40];

 // Use fixed musical phrases so the assignment survives every seek and
 // the second half of a loop. The Capitol has a short A before the E.
 function range(score,m,key){
  const [start,section]=score.parts[m.part],end=score.parts[m.part+1]?.[0]??score.bars.length;
  if(key==='E'){
   const cuts=section==='Intro'?[0,2,3,5]:section==='Ending'?[0]:
    /^(Solo|Verse)/.test(section)?[0,3,5,7,9]:[0,2,4,6,7,9];
   const i=cuts.findLastIndex(n=>start+n<=m.i);
   return [start+cuts[i],i===cuts.length-1?end:start+cuts[i+1]];
  }
  const first=start+2*Math.floor((m.i-start)/2);
  return [first,Math.min(first+2,end)];
 }

 // Listening suggestions are questions about the record. The sounds we
 // demonstrate here illustrate the harmony, without claiming a transcription.
 const listen={
  'A C#m':['One note, two jobs','Hold C♯ as A changes to C♯m. The third of A becomes the root of C♯ minor. Does Jerry stay on one pitch or move through the change?', [1,0]],
  'A C#7':['One fret of tension','E belongs to A. Raise it to E♯ for C♯7 and listen for the pull toward F♯m. Does Jerry lean into that change early or wait for the band?', [2,1]],
  'C#m E B':['Follow the bass','C♯m and E share E and G♯. Keep E ringing through both, then move to D♯ over B. Listen for the moment the bass pulls away from your note.', [1,0,1]],
  'C#m E':['Minor to major','Hold E. It starts as the third of C♯ minor and becomes the root of E. Listen to the bass change the color of that same note.', [1,0]],
  'A:2 E:4':['Count the short bar','Count just two beats on A. Sing G♯ as E lands. Does the guitar lead you into that downbeat or leave room for the band?', [1,1]],
  'E A':['A note in common','Keep E ringing as the bass moves to A. The root of E becomes the fifth of A. Listen for a guitar phrase that crosses the bar line.', [0,2]],
  'F#m E D D#dim':['Follow the moving bass','Track F♯, E and D, then step up to D♯. Can you hear how that last half step sets up the return to A?', [0,0,0,0]],
  'A F#7':['The chord changes underneath','Let C♯ ring. The third of A becomes the fifth of F♯7. Can you hear the band change the mood without moving your finger?', [1,2]],
  'B7 D':['Find the half step','Move D♯ down to D. Listen for where the guitar phrase settles relative to the change underneath it.', [1,0]],
  'A:4 G:2 D:2':['Make room for the answer','Count four beats of A, then two each of G and D. Try A, B, A. Which beat does Jerry use to start his next phrase?', [0,1,2]],
  'Bm A E':['Hear the bridge turn','B minor brings D natural into E major. Sing D, C♯, B as the chords change. Where does the melody turn back toward E?', [1,1,2]],
  'A:4 E:2 B:2':['Hold on, then release','Hold E from A into E, then drop to D♯ over B. Listen for a phrase that keeps going when the band changes twice in a bar.', [2,0,1]],
  'A E C#m':['Three chords, one pitch','Hold E across all three chords. It goes from fifth to root to minor third. Listen for which bass note makes it feel most settled.', [2,0,1]],
  'C#m:2 B:2 A:2 G#m:2':['Walk down the bridge','Trace C♯, B, A and G♯ on beats one and three. Where does the guitar break away from that descending line?', [0,0,0,0]],
  'F#m A E':['Let the ending breathe','Follow the three final roots. Listen to the space between the last two attacks before you try to land on E with the band.', [0,0,0]],
  'A A7':['A new color','A7 adds G natural to the A chord. Sing that G as the chord changes. Does it point you toward the next bar?', [0,3]]
 };
 function idea(events,section){
  const rhythm=events.map(e=>e.ch+':'+e.beats).join(' ');
  const chords=events.map(e=>e.ch);
  const lesson=listen[rhythm]??listen[chords.join(' ')];
  if(lesson)return lesson;
  const first=pretty(chords[0]),last=pretty(chords.at(-1));
  if(chords.length===1)return ['Listen for the pickup','Tap the pulse on '+first+'. Does Jerry start the next idea before the bar ends? Sing just the first two notes back.'];
  if(first===last)return section==='Intro'?['Find the pulse','Tap along to '+first+'. Sing the first guitar attack, then answer it on the next downbeat. How much space is there between the two?']:
   ['Change the rhythm','The band stays on '+first+'. Play on beat one, then wait a beat longer on the repeat. Which entrance sounds closer to the guitar?'];
  return ['Hear the landing','Hum the bass from '+first+' to '+last+'. Listen again for the guitar. Does it arrive before the change, with it, or after it?',chords.map(()=>0)];
 }
 function cue(steps){
  const [a,b]=steps;
  const place=s=>strings[s.string]+' fret '+s.fret;
  if(!b)return 'Play '+a.name+' on '+place(a)+' as '+pretty(a.ch)+' lands. Let it ring and leave space for the next phrase.';
  if(steps.length>2){
   const timing=steps.some(s=>s.beat===3)?'Pick on beat one and again on beat three in split bars.':'Pick once as each chord arrives.';
   return timing+' '+steps.map(s=>pretty(s.ch)+' · '+s.name+' on '+place(s)).join(' → ')+'.';
  }
  if(a.ch===b.ch)return 'Play '+a.name+' on '+place(a)+' on beat one of each bar. Let it ring, then try muting it after one beat.';
  if(a.pitch===b.pitch)return 'Play '+a.name+' on '+place(a)+' over '+pretty(a.ch)+'. Pick that same note again as '+pretty(b.ch)+' arrives.';
  const move=a.string===b.string?(b.fret>a.fret?'move up to ':'move down to ')+'fret '+b.fret:'switch to '+place(b);
  const timing=a.beats===2?'Count two beats.':'Let it ring.';
  return 'Play '+a.name+' on the '+strings[a.string]+' string at fret '+a.fret+' as '+pretty(a.ch)+' starts. '+timing+' When '+pretty(b.ch)+' arrives, '+move+' ('+b.name+').';
 }

 function phrase(score,chart,key,bar,first,degree,understand=false){
  const [start,end]=range(score,chart.list[bar],key),section=score.parts[chart.list[bar].part][1];
  const events=chart.list.slice(start,end).flatMap(m=>m.changes.map(({t,ch},i)=>({
   bar:m.i,t,ch,beat:1+i*m.beats.length/m.changes.length,beats:m.beats.length/m.changes.length,
   to:m.changes[i+1]?.t??m.to
  })));
  const [title,prompt,choices]=idea(events,section);
  const steps=[];
  const midi=d=>opens[d.string]+d.fret;
  for(const [i,event] of events.entries()){
   const tone=understand&&choices?choices[i]:degree;
   const {target:highest,dots}=positions.pattern(key,event.ch,first,tone);
   // Keep a descending line or a common tone in the same register across
   // string changes. The free-play map still starts on the highest string.
   const last=steps.at(-1);
   const distance=d=>Math.abs(midi(d)-last.pitch);
   const target=understand&&last?dots.filter(d=>d.tone===tone)
    .reduce((a,b)=>distance(a)<=distance(b)?a:b):highest;
   // The root stays well below the melody, regardless of fret window.
   const root=dots.find(d=>d.tone===0);
   const pitch=midi(target),bass=36+midi(root)%12;
   const third=dots.find(d=>d.tone===1);
   const upper=bass+12+(midi(third)-bass)%12;
   const harmony=upper>=pitch?upper-12:upper;
   const hold=understand&&choices!=null&&pitch===last?.pitch;
   steps.push({...event,...target,pitch,bass,harmony,hold});
  }
  return {start,end,from:chart.start(start),to:chart.start(end),steps,
   label:start+1===end?'Bar '+end:'Bars '+(start+1)+'–'+end,
   title:understand?title:'Try this',prompt:understand?prompt:cue(steps)};
 }
 return {phrase};
})();
if(typeof module!=='undefined')module.exports=Coach;
