'use strict';
const $=id=>document.getElementById(id), qa=(s,p=document)=>Array.from(p.querySelectorAll(s));
const ICON={
 film:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 4v16M18 4v16M2 9h4M2 15h4M18 9h4M18 15h4M6 12h12"/>',
 play:'<path d="M6 3.8Q6 2.4 7.4 3.2L21 11.2Q22.2 12 21 12.8L7.4 20.8Q6 21.6 6 20.2Z" fill="currentColor" stroke="none"/>',
 pause:'<path d="M6 4h4v16H6zm8 0h4v16h-4z" fill="currentColor" stroke-width=".75"/>',
 previous:'<path d="M5 5v14" stroke-width="2.6"/><path d="M19 4.5Q19 3 17.8 4L7.6 11.35Q6.7 12 7.6 12.7L17.8 20Q19 21 19 19.5Z" fill="currentColor" stroke="none"/>',
 next:'<path d="M19 5v14" stroke-width="2.6"/><path d="M5 4.5Q5 3 6.2 4L16.4 11.35Q17.3 12 16.4 12.7L6.2 20Q5 21 5 19.5Z" fill="currentColor" stroke="none"/>',
 board:'<path d="M3 4h18v14H3zM1 18h22M7 18l-2 4m12-4 2 4"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.5 2.6q-1.5.9-1.5 2.5m0 2.6v.1" stroke-width="2"/>',
 info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5.5m0-9V8" stroke-width="2.3"/>',
 notes:'<path d="M8 17V6l12-3v12M8 10l12-3"/><ellipse cx="5.5" cy="18" rx="2.7" ry="2.3"/><ellipse cx="17.4" cy="15.8" rx="2.6" ry="2.2"/>',
 metro:'<path d="m3 21 6-18h6l6 18zM10 16l6-12M12 8l3 1.5"/>',
 fork:'<path d="M7 2v9a5 5 0 0 0 10 0V2M12 16v6" stroke-width="2.3"/>',
 loop:'<path d="m15 2 4 4-4 4M3 12v-2a4 4 0 0 1 4-4h12M9 22l-4-4 4-4m12-2v2a4 4 0 0 1-4 4H5"/>',
 speaker:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',
 tab:'<path d="M2 4h20M2 9.33h2m3 0h15M2 14.67h2m3 0h15M2 20h20"/>',
 neck:'<rect x="1.8" y="3" width="20.4" height="18" rx="1.4"/><path d="M8.5 3v18M15.5 3v18M2 9h20M2 15h20"/>',
 tip:'<path d="M12 21.5c-1.5 0-6-7.25-6-10.6 0-5.7 12-5.7 12 0 0 3.35-4.5 10.6-6 10.6ZM12 1v2M5 2.8l1.3 1.8M.8 8.3l2 .7M19 2.8l-1.3 1.8M23.2 8.3l-2 .7"/>',
 lines:'<path stroke-width="2.6" d="M4 20v-7M9.3 20V7m5.4 13V9M20 20V3"/>',
 openPlay:'<path d="M6 4v16l13-8z"/>',
 check:'<path d="m4 12 5 5L20 6" stroke-width="2.3"/>',
 x:'<path d="m5 5 14 14M5 19 19 5"/>',
 ear:'<path d="M4 10a8 8 0 1 1 14 5c-3 3-2 7-6 7a4 4 0 0 1-4-4M8 10a4 4 0 1 1 7 2l-2 2.4"/>',
 restart:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
 link:'<path d="M13 3h8v8M21 3 10 14M10 5H4v15h15v-6"/>'
};
const icon=k=>'<svg class="ic ic-'+k+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+ICON[k]+'</svg>';
qa('i[data-icon]').forEach(el=>{el.outerHTML=icon(el.dataset.icon)});
const {bars,notes,duration:D}=scoreData, stringNames=['','high E','B','G','D','A','low E'], tuning=[0,64,59,55,50,45,40];
const clamp=(x,a=0,b=D)=>Math.min(b,Math.max(x,a));
const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const chord=s=>s.replaceAll('#','♯').replace('dim','°7');
const bt=i=>bars[i]?.[0]??D;
const sections=isBrown?BrownLesson.sections:[
 {bar:0,title:'The opening rake',cue:'Brush the D, G and B strings in one downstroke. Let the A on the B string sing out.',
  ask:'Which rake lands on A?',target:'A',hint:'Listen for the top note. One ending stops a fret short of A.',detail:'On the B string, fret 9 is G♯. Fret 10 gives the top note of this A shape.',
  line:'D11 · G9 · B10',test:'Shift the rake up two frets for B major. Where does the last note land on the B string?',opts:['Fret 10','Fret 11','Fret 12'],answer:2,string:2,explain:'Keep the shape intact. Move B10 up two frets to B12.',win:'Play D13, G11 and B12. Bring the same shape back to D11, G9 and B10 over A.',focus:0},
 {bar:4,title:'The B7 bend',cue:'On B7, nudge the B string at fret 12 up a half step. Come straight back down to B.',
  ask:'Which bend stops at C?',target:'C',hint:'Start on B. Listen for the smaller of the two bends.',detail:'B up one fret is C. The wider bend reaches C♯.',
  line:'B12 · bend ½ step',test:'B is at fret 12 on the B string. Which fret gives you the target pitch of the half-step bend?',opts:['Fret 13','Fret 14','Fret 15'],answer:0,string:2,explain:'A half step is one fret. Play fret 13, then match it with a bend from 12.',win:'Play B13 first. Bend B12 until it matches that pitch, then release.',focus:6},
 {bar:8,title:'Walking down',cue:'Step down the D string, then cross to the A string. Aim for fret 9 as F♯ minor arrives.',
  ask:'Which walk lands on F♯?',target:'F♯',hint:'One line stops on G. The other takes one more half step down to F♯.',detail:'Listen for the root of F♯ minor on the A string at fret 9.',
  line:'D11 · 10 · 9, A12 · 11 · 9',test:'Move the ending one whole step lower to E. Which fret on the A string is it?',opts:['Fret 8','Fret 7','Fret 6'],answer:1,string:5,explain:'One whole step is two frets. Start at 9 and count down two.',win:'Sing the F♯ first. Play the last three notes on the A string and hold fret 9.',focus:9},
 {bar:12,title:'The climb',cue:'Group the fast climb in threes. Keep it light and aim for the high A at the top of the next pass.',
  ask:'Which climb reaches the high A?',target:'high A',hint:'The high E string at fret 17 gives you A. Listen for a jump from E up to A.',detail:'The final jump goes from B17 to high E17. Both notes sit at fret 17.',
  line:'B14 · 15 · 16 · 17, high E17',test:'Drop that high A by an octave on the same string. Where does it land?',opts:['Fret 7','Fret 9','Fret 5'],answer:2,string:1,explain:'An octave spans twelve frets. Subtract twelve from 17.',win:'Compare high E5 and high E17. Count the climb in threes before changing strings.',focus:17},
 {bar:18,title:'Up the neck',cue:'Start on high A. Walk down 19, 18, 17, 16 on the high E string to catch G♯ over C♯7.',
  ask:'Which line ends on G♯?',target:'G♯',hint:'Listen for three even half steps down from B. The other ending drops too far.',detail:'G♯ is the fifth of C♯7. The last step goes from A at fret 17 to G♯ at 16.',
  line:'High E17 · 19 · 18 · 17 · 16',test:'Find G♯ an octave lower on the high E string. Which fret is it?',opts:['Fret 4','Fret 5','Fret 6'],answer:0,string:1,explain:'Move twelve frets down from 16. The note name stays the same.',win:'Play 7, 6, 5, 4 on high E. Now move the line up twelve frets for this solo.',focus:18},
 {bar:26,title:'Coming home',cue:'Listen for the opening A shape again. Near the end, slide from C to C♯ on the A string.',
  ask:'Which bass line rises into C♯?',target:'C♯',hint:'Follow the first two notes. They should rise by one fret before the high A.',detail:'The bass rises from A-string fret 3 to fret 4. The higher A follows on the G string.',
  line:'A3 · A4 · G2',test:'Play the same C to C♯ move one octave higher on the G string. Which frets?',opts:['4 to 5','5 to 6','6 to 7'],answer:1,string:3,explain:'G-string fret 5 is C. Raise it one fret to C♯.',win:'Slide from A3 to A4. Land on G2, then try the slide an octave higher at G5 to G6.',focus:34}
];
sections.forEach((s,i)=>{s.start=bt(s.bar);s.end=bt(sections[i+1]?.bar??bars.length)});
const locate=t=>Math.max(0,sections.findLastIndex(s=>s.start<=t+.00001));
const atBar=t=>Math.max(0,bars.findLastIndex(b=>b[0]<=t+.00001));
const noteName=(n,c='')=>{
 const x=(tuning[n[1]]+(n[4]??n[2]))%12;
 // Over C♯ and F♯ major or dominant harmony this fret is the leading tone, E♯, rather than F.
 return x===5&&/^[CF]#(?!m(?!aj)|dim)/.test(c)?'E♯':['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][x];
};
const portable=window.RIFT_COPY;
const recording=name=>portable?portable.sounds[name]:songAudio+name+'.mp3';
const storageKey=portable?'riftbook.deal.copy.'+portable.id:Memory.keys[currentSong];
const profile=(()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'null')||portable?.settings||{}}catch{return portable?.settings||{}}})();
profile.done=Array.isArray(profile.done)?profile.done:[];profile.cues=profile.cues||{};profile.attempts=profile.attempts||{};
if(profile.playlist?.length||profile.teacher||Object.keys(profile.cues).length)document.body.classList.add('maker');
function save(){try{localStorage.setItem(storageKey,JSON.stringify(profile));return true}catch{return false}}
let msgTimer;
function notify(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('toast').hidden=true,3050)}
function selected(btn,on){btn.setAttribute('aria-pressed',String(on));btn.classList.toggle('active',on)}
function makeWave(canvas,wave,fraction=0,mini=false){
 const {width:w,height:h}=canvas.getBoundingClientRect();if(!w||!h)return;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const count=Math.max(9,Math.floor(w/(mini?3.2:4.25))),dx=w/count,space=mini?1.3:1.8;
 for(let i=0;i<count;i++){
  const a=Math.max(.09,wave[Math.floor(i/count*wave.length)]/100);
  const len=(h-6)*(mini?Math.pow(a,1.15):.084+.916*Math.pow(a,3.7));
  ctx.fillStyle=i/count<fraction?(mini?'#a44120':'#ff9e65'):(mini?'#73816c':'#c6cd9f');
  ctx.beginPath();ctx.roundRect(i*dx+space*.5,(h-len)/2,dx-space,len,1.5);ctx.fill();
 }
}
