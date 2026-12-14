'use strict';
// Indices refer to the 48 sung lines. A drill takes its pitches directly from
// the performance, changing only the last pitch in the comparison take.
const WindLesson = (() => {
 const sections = [
  {bar:0, title:'The first breath', cue:'Pick the open G three times. Move to fret 2, then let the open B ring. Keep each attack as light as a syllable.',
   slice:[2,5], other:60, ask:'Which phrase lands on B?', hint:'G to A to B climbs by two whole steps. Listen for the take with equal steps.',
   detail:'The open B is a whole step above fret 2 on the G string.', line:'G0 · G2 · B0',
   test:'Where can you play that same open B on the G string?', opts:['Fret 2','Fret 4','Fret 5'], answer:1,
   explain:'The open strings G and B are four frets apart.', win:'Sing the three notes, then play them twice without looking.'},
  {bar:8, title:'Lift the verse', cue:'Keep your index finger on the B string at fret 1. Reach fret 3 with your ring finger and let the open high E answer.',
   slice:[0,3], other:63, ask:'Which climb reaches E?', hint:'D to E is a whole step. One take rises only a half step at the end.',
   detail:'The open high E completes the climb from C through D.', line:'B1 · B3 · high E0',
   test:'Where is the same E on the B string?', opts:['Fret 5','Fret 4','Fret 7'], answer:0,
   explain:'The B string starts five half steps below high E.', win:'Alternate the open high E with B5. Match their pitch before you add the climb.'},
  {bar:12, title:'The chorus leap', cue:'Repeat the open G, then listen for the leap from A up to D. Let that D ring through the space in the vocal.',
   slice:[0,4], other:60, ask:'Which leap lands on D?', hint:'A to D covers five frets. Choose the wider jump.',
   detail:'The D is at fret 3 of the B string.', line:'G0 · G0 · G2 · B3',
   test:'Where is that D on the G string?', opts:['Fret 5','Fret 9','Fret 7'], answer:2,
   explain:'Start on A at G2 and go up five frets.', win:'Sing A to D and land on B3 without sliding into it.'},
  {bar:16, title:'A lower pickup', cue:'Start on the open D, then play the repeated open G. Keep the low pickup quiet so the voice can rise above it.',
   slice:[0,3], other:57, ask:'Which pickup settles on G?', hint:'Listen for two matching notes after the first jump.',
   detail:'The repeated open G holds the same pitch as the previous attack.', line:'D0 · G0 · G0',
   test:'Find that G on the D string. Which fret matches?', opts:['Fret 5','Fret 3','Fret 7'], answer:0,
   explain:'D to G is a fourth, or five half steps.', win:'Pick the low D softly. Answer with the two open G notes at the same volume.'},
  {bar:32, title:'Cross three strings', cue:'Come back in after the dobro. Begin on A at G2, cross the B string and land on the open high E.',
   slice:[0,5], other:66, ask:'Which line stops on high E?', hint:'From the repeated D, rise one whole step. The other take overshoots.',
   detail:'The final step goes from B3 to the open high E.', line:'G2 · B0 · B3 · B3 · high E0',
   test:'Shift the last note up a whole step on the high E string. Which fret plays F♯?', opts:['Fret 1','Fret 3','Fret 2'], answer:2,
   explain:'Two frets equal one whole step.', win:'Play the line with small pick strokes. Keep both D attacks in time.'},
  {bar:40, focus:41, title:'Home through harmony', cue:'Listen for the lower voice in the repeated ending. Let G2 sound twice, then release to the open G.',
   slice:[0,4], other:56, ask:'Which ending returns to G?', hint:'The last pitch should match the first. The other take ends one fret high.',
   detail:'A falls a whole step to the open G.', line:'G0 · G2 · G2 · G0',
   test:'Where is that final G one octave higher on the high E string?', opts:['Fret 1','Fret 3','Fret 5'], answer:1,
   explain:'From the open high E, climb three half steps to G.', win:'Hum the lower harmony once, then play it on a single string.'}
 ];
 const amber = {id:'LMEaLjIZnpk',channel:'The Stellar Guitarist',work:'Against the Wind · Guitar lesson'};
 const core = {id:'6lVkNXiv6xo',channel:'Musician Core Online Guitar School',work:'Against the Wind · Tutorial'};
 const cut=(v,start,end,focus,title,tip)=>({...v,start,end,focus,title,tip});
 const defaults=[
  cut(amber,67,145,0,'Find the chords','Listen for the home chord. Then hum the first line of Hoffman’s vocal and find the starting G.'),
  cut(core,90,150,1,'Feel the strum','Keep the strum in your head as you listen to the repeated notes in the verse.'),
  cut(core,277,364,2,'Hear the chorus','Listen to the rhythm guitar under the chorus. Trade the chord for one note at a time in the tab.'),
  cut(amber,214,414,3,'Return to the verse','Keep the verse moving as you add the little pickup on the open D string.'),
  cut(core,206,277,4,'Lead into the change','Hear how the chords lead to the chorus. Practice crossing three strings without stopping the pulse.'),
  cut(amber,612,735,5,'Bring it home','Listen for the chorus returning to G. In the Ardmore outro, follow the lower voice through the harmony.')
 ];
 const extras=[cut(amber,145,214,0,'Learn the intro'),cut(core,150,206,3,'A second verse lesson'),cut(amber,414,612,4,'Into the chorus')];
 const film={venue:'Ardmore Music Hall',place:'Ardmore, PA',date:'April 8, 2026',ticket:'APR 8, 2026',year:'’26',channel:'Keith Litzenberger'};
 const archive='phoffman2026-04-08.litz.neumannU89i.flac16/phoffman2026-04-08t21.mp3';
 return {sections:sections.map(s=>({focus:s.bar,...s})),defaults,extras,film,archive,
   phrases:sections.map(({bar,title,cue})=>({bar,title,cue}))};
})();
if(typeof module==='object')module.exports=WindLesson;
