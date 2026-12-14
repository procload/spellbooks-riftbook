'use strict';
let closeFilm=null;
const modal=$('modal');
function openPanel(label,title,html,dark=false){
 closeFilm?.();
 window.videoLesson?.interrupt();closeMenus();pause();stopSamples();modal.classList.toggle('wide',dark);
 $('kicker').textContent=label;$('dialogBody').innerHTML='<h2 id="dialogTitle">'+title+'</h2>'+html;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
// Closing the concert view takes it out of the address, so a reload stays in the lesson.
function forgetFilm(){
 const q=new URLSearchParams(location.search);
 if(!q.has('film'))return;
 q.delete('film');q.delete('bar');
 // Older browsers have no URLSearchParams.size, so the text itself says whether anything is left.
 const rest=q.toString();
 try{history.replaceState(null,'',location.pathname+(rest?'?'+rest:'')+location.hash)}catch{}
}
modal.onclose=()=>{if(modal.open)return;closeFilm?.();forgetFilm();$('dialogBody').replaceChildren();if(mode==='lesson')reflow()};
$('dismiss').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function instructorPanel(){
 const i=$('watch').hidden?sel:window.videoLesson.focus(),s=sections[i];
 openPanel('Riftbook for instructors','What happens after the video?',`
 <p>Try a chapter in Watch, then loop a related phrase on guitar. Students can test their ear and move a phrase to a new position. Every chapter links to its creator’s original video.</p>
 <div class="walk">
 <h3>Try the opening in 30 seconds</h3>
 <p>Play both takes and pick A to hear a common mistake. Listen again, then pick B. Choose ${sections[0].opts[sections[0].answer].toLowerCase()} to play along. This walkthrough leaves your progress untouched.</p>
 <button class="cta" id="startDemo">${icon('ear')}Try ${sections[0].title}</button>
 </div>
 <h3>Make this phrase yours</h3>
 <p>Preview your name and teaching cue on “${s.title}.” Edits stay in this browser.</p>
 <form id="coach">
 <label for="teacher">Instructor name</label><input id="teacher" placeholder="Your name" maxlength="46" autocomplete="off">
 <label for="myCue">Coaching cue</label><textarea id="myCue" rows="3" maxlength="176"></textarea>
 <div class="actions"><button type="submit" class="cta">Preview lesson</button><button type="button" id="defaults" class="subBtn">Restore original</button></div>
 </form>
 <hr><h3>Build a lesson together</h3>
 <p>Bring a short recording you can share, your tab and the mistake you hear most often. We’ll turn that moment into a playable sample for your review. You keep teaching through your own course.</p>
 <div class="signature">Ryan Merrill · Spellbooks</div>`);
 $('teacher').value=profile.teacher||'';$('myCue').value=profile.cues[i]||s.cue;
 $('startDemo').onclick=()=>{modal.close();enterPractice(0,true,true)};
 $('coach').onsubmit=e=>{e.preventDefault();
  profile.teacher=$('teacher').value.trim();const val=$('myCue').value.trim();
  if(!val||val===s.cue)delete profile.cues[i];else profile.cues[i]=val;
  const persisted=save();modal.close();resetPlayer();enterLesson();go(s.start);cue();
  if(!persisted)notify('Preview active until this page closes.');
  $('learn').scrollIntoView({block:'nearest'});
 };
 $('defaults').onclick=()=>{$('teacher').value='';$('myCue').value=s.cue;$('coach').requestSubmit()}
}
$('instructors').onclick=instructorPanel;
Provenance.render($('studyCredit'),scoreData.provenance);
function creditRecords(){
 Provenance.render($('studySource'),scoreData.provenance,true);
 Provenance.render($('mapSource'),scoreData.map,true);
 Provenance.render($('exerciseSource'),scoreData.guide,true);
}
function showCredits(){
 if(isBrown){
  openPanel('Recording notes','Brown-Eyed Women',`
   <p>Words by Robert Hunter, music by Jerry Garcia. The concert film shows the Grateful Dead at the ${BrownLesson.film.venue} in ${BrownLesson.film.place} on ${BrownLesson.film.date}. Video via the ${BrownLesson.film.channel} YouTube channel.</p>
   <h3>The practice track</h3>
   <p>These six original four-bar exercises alternate two simplified verse loops in 4/4 at 100 BPM. Follow C♯m, E, B, A the first time and C♯m, E, A, E the second. The study tab follows this practice track. The film follows the Capitol Theatre performance. Its position map lights up chord tones you can try on guitar.</p>
   <p>The lead uses a synthesized guitar with connected bends, slides and hammer-ons. The rhythm section uses FluidSynth and TimGM6mb.</p>
   <h3>Playing with the band</h3>
   <p>The Miller soundboard sets the timing for 139 bars. Match the film to refine the sync. The Gorge lesson covers another performance. Its fingerings don’t tell us which frets Garcia played at the Capitol.</p>
   <div class="refs"><button class="textBtn" id="watchRefs">See every chapter and source</button>
    <div><button class="textBtn" id="creditFilm">${icon('film')} Watch the ${BrownLesson.film.venue} film</button></div>
    <a href="https://amarguitar.com/song-studies/grateful-dead-brown-eyed-women-guitar-tab/" target="_blank" rel="noopener">Amarguitar’s Gorge study ${icon('link')}</a>
   </div>
   <div id="studySource"></div><div id="mapSource"></div><div id="exerciseSource"></div>
   <p class="fine">Independent noncommercial study by Ryan Merrill at Spellbooks. No affiliation or endorsement is implied.</p>`);
  creditRecords();
  $('creditFilm').onclick=()=>showConcert();
  $('watchRefs').onclick=()=>window.videoLesson.credits();return;
 }
 openPanel('Recording notes','Deal · Buffalo ’89',`
 <p>Grateful Dead, Rich Stadium, Orchard Park, New York. July 4, 1989. Music by Jerry Garcia, lyrics by Robert Hunter.</p>
 <h3>What you’re hearing</h3>
 <p>This 63-second study follows both passes of the verse solo. The guitar, rhythm section and practice examples are synthesized. Concert film follows the original performance and uses this same solo tab. The tempo follows the performance and averages about 137 BPM.</p>
 <p>Tab and fingerings are an educational reconstruction, with alternate positions possible. The listening drills simplify the line to isolate one skill.</p>
 <h3>Lesson videos</h3><div class="refs"><button class="textBtn" id="watchRefs">See every chapter and source</button></div><h3>References</h3>
 <div id="studySource"></div><div id="mapSource"></div><div id="exerciseSource"></div><hr>
 <p>Independent teaching prototype by Ryan Merrill at Spellbooks. No artist or instructor endorsement is implied. Use approved material for a commercial lesson.</p>
 <p class="fine">Performance rendering with FluidSynth and TimGM6mb. Averia Libre and Rubik from Eldritch, plus DM Mono.</p>`);
 creditRecords();
 $('watchRefs').onclick=()=>window.videoLesson.credits()
}
$('sources').onclick=showCredits;
// The guide opens on the view the learner is in. The rest is one tap away, not one long page.
function guideParts(){
 return [
  {view:'watch',title:'Watch the lesson',html:`<p>${isBrown?'Amarguitar breaks down the Gorge solo and Marty Music demonstrates E major pentatonic.':'This lesson pairs three guitar teachers with the Buffalo performance.'} Chapters start at specific points in the original YouTube videos. Use the timeline to move between them or turn off auto-advance to stop after each one.</p>
 <p>Under each chapter, the chord strip plays a separate, slowed-down study of the bars under discussion. Tap a chord to hear its bar. Open the tab to see those notes or choose Practice to test your ear. Return to Watch to pick up where you left off.</p>`},
  {view:'tab',title:'Follow the tab',html:`<p>Press play or choose a phrase. Scrub the waveform, step through the music or tap a fret number to jump there. A tap while paused plays the note. The fretboard shows the current fret in clay and the next one in an outline.</p>
 <p>The high E string is on top. Numbers are frets. <b>h</b> is a hammer-on, <b>p</b> a pull-off, <b>s</b> a slide, <b>b</b> a whole-step bend, <b>½b</b> a half-step bend, <b>r</b> a release and <b>~</b> a sustained or vibrating note. Follow the sound for exact timing.</p>
 <p>Use the speed control to slow the track. Loop repeats the selected phrase. Open the speaker menu to hear just the guitar or practice without the melody.</p>`},
  {view:'practice',title:'Practice one phrase',html:`<p>The ear check plays a reference note and two short takes. Pick the take that lands on it. Then find the idea somewhere else on the neck: tap a fret to hear it, and choose it when it sounds right.</p>
 <p>${isBrown?'The tab and fretboard follow an original 24-bar study. Your Deal answers can change which three phrases come first and how slowly the practice takes begin.':'Follow two passes through the 18-bar form of “Deal.” Your ear and fretboard answers guide the exercises in Brown-Eyed Women.'}</p>`},
  {view:'concert',title:'Follow the concert',html:`<p>Choose Concert film and press play. Tap a chord or pick a section to seek. Loop one bar or set A and B to repeat a passage.</p>
 <p>Play with Jerry gives you a short exercise. Hear it plays a synthesized example. Show tab gives you its frets. Loop it repeats the recording so you can play along. Try a new fret range or choose the root, third or fifth of each chord.</p>
 <p>Understand Jerry gives you a listening question and a musical example. Play like Jerry takes you to the available concert study or helps you pick out a phrase by ear.</p>
 ${isBrown?'<p>Try Match film at 1× with the speakers on. Match a second time later in the song to measure drift. Or pick Local file to compare the soundtrack on your device.</p>':'<p>Choose Play like Jerry at the Buffalo solo to follow the reconstructed study. The fret choices are suggestions.</p>'}`},
  {view:'keys',title:'Keyboard',html:`<p>Space plays or pauses when no control is focused. Left and right skip five seconds in Watch or one note in the tab. L toggles the loop. Escape closes a menu or dialog.</p>`},
  {view:'makers',title:'For teachers',html:`<p>Teachers can rearrange chapters, add a timed YouTube link or preview their own coaching cue. Those tools open from Make a lesson at the foot of the page.</p>`}
 ];
}
$('help').onclick=()=>{
 const parts=guideParts(),here=parts.find(p=>p.view===currentView())||parts[0];
 openPanel('Lesson guide',here.title,here.html+`
 <div class="guideMore">${parts.filter(p=>p!==here).map(p=>'<details class="guide-'+p.view+'"><summary>'+p.title+'</summary>'+p.html+'</details>').join('')}</div>
 <hr><h3>On this device</h3>
 <p>Practice progress and instructor edits stay in this browser. The checks use your answers and don’t require a microphone.</p>
 <div class="actions"><button class="subBtn" id="clearProgress">Reset practice</button><button class="textBtn" id="credits">Credits</button></div>`);
 $('credits').onclick=showCredits;
 $('clearProgress').onclick=()=>{
   if($('clearProgress').textContent!=='Confirm reset'){$('clearProgress').textContent='Confirm reset';return}
   profile.done=[];profile.attempts={};delete profile.plan;save();highlightList();if(mode==='practice')enterPractice(sel);window.transfer?.refresh();modal.close();notify('Practice progress cleared.')
 };
};
