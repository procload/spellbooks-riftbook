'use strict';
// Every target is a real event in the accompanying 24-bar practice score.
const BrownLesson=(()=>{
 const sections=[
  {bar:0,focus:0,title:'Two ways home',cue:'Find C♯ on the G string at fret 6. As E major arrives, play up through D♯ and land on fret 5 of the B string.',
   ask:'Which line lands on E?',target:'E',hint:'Listen for D♯ rising one more fret to E. One take repeats D♯.',detail:'The line starts on C♯, then D♯ leads into E. Let that final note ring.',
   line:'G6 · G8 · B5',test:'E is at fret 5 on the B string. Where is the same note one octave higher on that string?',opts:['Fret 12','Fret 15','Fret 17'],answer:2,string:2,explain:'An octave spans 12 frets. Add 12 to fret 5.',win:'Sing C♯ over the first chord and E over the second. Then find both notes on your guitar.'},
  {bar:4,focus:4,title:'Bend to the third',cue:'At bar 6, bend F♯ at fret 7 on the B string up a whole step. G♯ is the major third of E. Listen for the release back to F♯.',
   ask:'Which bend reaches G♯?',target:'G♯',hint:'A small bend stops at G. Listen for the wider bend to G♯.',detail:'F♯ to G♯ is a whole step, the sound of moving up two frets.',
   line:'B5 · B7 · B7 bend to G♯',test:'Play G♯ before you bend. Which fret on the B string should you match?',opts:['Fret 8','Fret 9','Fret 10'],answer:1,string:2,explain:'The bend starts at 7. Count two frets higher.',win:'Play B9 to set your target. Now bend B7 until it matches, hold, then release.'},
  {bar:8,focus:10,title:'Walk into A',cue:'As B moves to A, walk down the G string. Use fret 3 as a passing note so A lands on beat one of bar 12.',
   ask:'Which walk stops on A?',target:'A',hint:'The last step should be B♭ down to A. The lower ending goes one fret too far.',detail:'The landing note is G-string fret 2. It arrives on the same beat as the A chord.',
   line:'G6 · G4 · G3 · G2',test:'Play that last A on the D string instead. Which fret gives you the same pitch?',opts:['Fret 7','Fret 5','Fret 9'],answer:0,string:4,explain:'The open D string is five frets lower than G. Add five to fret 2.',win:'Play the last two notes over the change. Keep your hand moving even as the tempo comes up.'},
  {bar:12,focus:12,title:'The five-note climb',cue:'Climb from E to C♯ using only the five shared pentatonic notes. Cross from the B string to high E at fret 7.',
   ask:'Which climb reaches C♯?',target:'C♯',hint:'The final move from B to C♯ is two frets. Listen for the bigger step.',detail:'E, F♯, G♯, B and C♯ belong to both E major pentatonic and C♯ minor pentatonic.',
   line:'B5 · B7 · B9 · high E7 · high E9',test:'Move the last C♯ from high E9 to the B string. Which fret keeps the same pitch?',opts:['Fret 12','Fret 13','Fret 14'],answer:2,string:2,explain:'The high E is five frets above the B string. Add five to 9.',win:'Play the five notes up to C♯. Reverse them to finish on E, and listen for how the center shifts.'},
  {bar:16,focus:16,title:'Anticipate B',cue:'Come down the high E string in bar 18. Reach B at fret 7 before the band changes chords, then repeat it on the downbeat.',
   ask:'Which descent lands on B?',target:'B',hint:'From C♯, listen for a whole step down. The other line stops at C.',detail:'The last note anticipates the B chord. It is already in your ear when the harmony changes.',
   line:'High E12 · 11 · 9 · 7',test:'Move the whole idea up two frets so it ends on C♯. Where do you finish?',opts:['Fret 8','Fret 9','Fret 11'],answer:1,string:1,explain:'Move fret 7 up one whole step, or two frets.',win:'Sing the B while the band is still on E. Play it again as the B chord arrives.'},
  {bar:20,focus:22,title:'Slide back to E',cue:'On the last beat of A, play D♯ at fret 8 of the G string. Slide up a single fret as the band resolves to E.',
   ask:'Which slide resolves to E?',target:'E',hint:'Listen for a half step up at the very end. One take stays on D♯.',detail:'D♯ sits one fret below E. That short slide announces the return home.',
   line:'G4 · G6 · G8 · G9',test:'Repeat the D♯ to E slide an octave higher on high E. Which pair of frets works?',opts:['11 to 12','9 to 10','12 to 13'],answer:0,string:1,explain:'High E at fret 12 is E. Start one fret below it.',win:'Play the slide twice. Start low on G8, then answer an octave higher on high E11.'}
 ];
 const amar={id:'D1qFkzxGnHk',channel:'amarguitar',work:'Brown Eyed Women · John Mayer solo at the Gorge, 2016'};
 const film={
   id:'tiGrgj7vw60',channel:'Wolfgang’s Grateful Dead',venue:'Capitol Theatre',
   place:'Passaic, NJ',date:'April 25, 1977',ticket:'APR 25, 1977',year:'’77'
 };
 const marty={id:'m_IiyJu60-c',channel:'Marty Music',work:'How to Play the Major Pentatonic Scale'};
 const cut=(src,start,end,title,focus,tip)=>({...src,start,end,title,focus,tip});
 const defaults=[
   cut(amar,40,105,'Hear the Gorge solo',0,'Listen for the shift from C♯ minor to E major. Hum the first note of each chord, then try the four bars below.'),
   cut(amar,105,128,'Map the changes',2,'Say the roots in time. C♯, E, B, A. As the B chord ends, use a passing note to reach A on the next downbeat.'),
   cut(marty,301,422,'Five notes in E major',3,'Marty’s E major pentatonic shape also works over C♯ minor. Try landing on C♯ first, then come down the very same notes to E.'),
   cut(amar,128,311,'Add a blues note',1,'Hear how a blues note creates tension. In the study, bend F♯ through G to land on G♯, the third of E.'),
   cut(amar,311,522,'Move between positions',4,'Listen for where the fast slide takes the line. In this slower exercise, shift down to B before the band changes chords.'),
   cut(amar,522,592,'Connect the phrases',5,'Aim for the first note of the next chord before you play the fill. Try sliding from D♯ into E as the last A chord ends.')
 ];
 const extras=[
   cut({id:'ekDeohNZcm4',channel:'amarguitar',work:'Brown Eyed Women · Intro at the Gorge'},0,60,'Listen to the intro',0),
   cut(marty,215,301,'Review the relative minor',0),
   cut(marty,92,215,'Build from a minor shape',3)
 ];
 return {sections,defaults,extras,film,phrases:sections.map(({bar,title,cue})=>({bar,title,cue}))}
})();
if(typeof module==='object')module.exports=BrownLesson;
