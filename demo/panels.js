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
modal.onclose=()=>{if(modal.open)return;closeFilm?.();$('dialogBody').replaceChildren();if(mode==='lesson')reflow()};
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
function showCredits(){
 if(isWind){
  openPanel('Recording notes','Against the Wind · Ardmore ’26',`
   <p>Written by Bob Seger. Paul Hoffman sings and plays guitar with Andy Dunnigan on dobro at Ardmore Music Hall, Pennsylvania, April 8, 2026. Keith Litzenberger recorded and transferred the show.</p>
   <p>Listen for the singer’s phrasing. The tab estimates ${scoreData.notes.length} notes from the separated vocal in ${bars.length} lines. Dotted frets mark the ${notes.filter(n=>n[3]==='check').length} estimates most worth checking, including the lower voice in the closing harmony.</p>
   <p>The study skips the introduction, instrumental break and applause. The guitar and muted rhythm are synthesized on your device. Concert audio follows track 21 from the Archive in real time.</p>
   <div class="refs"><a href="https://archive.org/details/${WindLesson.archive}" target="_blank" rel="noopener">Live Music Archive ${icon('link')}</a></div>
   <p class="fine">Noncommercial educational demo. The song and recording belong to their respective owners.</p>
   <div class="actions"><button class="cta" id="creditFilm">Concert audio</button><button id="watchRefs" class="subBtn">Lesson sources</button></div>`);
  $('creditFilm').onclick=()=>showConcert();
  $('watchRefs').onclick=()=>window.videoLesson.credits();
  return;
 }
 if(isBrown){
  openPanel('Recording notes','Brown-Eyed Women',`
   <p>Words by Robert Hunter, music by Jerry Garcia. The concert film shows the Grateful Dead at the ${BrownLesson.film.venue} in ${BrownLesson.film.place} on ${BrownLesson.film.date}. Video via the ${BrownLesson.film.channel} YouTube channel.</p>
   <h3>The practice track</h3>
   <p>These six original four-bar exercises alternate two simplified verse loops in 4/4 at 100 BPM. Follow C♯m, E, B, A the first time and C♯m, E, A, E the second. The study tab follows this practice track. The concert tab uses recordings from April 25 to estimate the opening riff and both solos. Both guitars are audible, so treat the string and fret choices as suggestions.</p>
   <p>The lead uses a synthesized guitar with connected bends, slides and hammer-ons. The rhythm section uses FluidSynth and TimGM6mb.</p>
   <h3>Checking the concert tab</h3>
   <p>Riftbook estimated 176 solo notes from the Miller soundboard. Separate passes on an audience tape and another soundboard transfer found the same pitch within 0.1 seconds for 116 of those notes. Both passes agreed on 42. These checks can miss quiet notes or pick up the rhythm guitar. The film timing stays approximate until you match it.</p>
   <div class="refs"><button class="textBtn" id="watchRefs">See every chapter and source</button>
    <div><button class="textBtn" id="creditFilm">${icon('film')} Watch the ${BrownLesson.film.venue} film</button></div>
    <a href="https://amarguitar.com/song-studies/grateful-dead-brown-eyed-women-guitar-tab/" target="_blank" rel="noopener">Amarguitar’s Gorge study ${icon('link')}</a>
    <a href="https://archive.org/details/gd1977-04-25.141715.s1.sbd.miller.flac2496" target="_blank" rel="noopener">Miller soundboard ${icon('link')}</a>
    <a href="https://archive.org/details/gd77-04-25.aud.goodbear.259.sbeok.shnf" target="_blank" rel="noopener">Goodbear audience recording ${icon('link')}</a>
    <a href="https://archive.org/details/gd1977-04-25.sbd.130529.MrBill.flac16" target="_blank" rel="noopener">Second soundboard transfer ${icon('link')}</a>
   </div>
   <p class="fine">Independent noncommercial study by Ryan Merrill at Spellbooks. No affiliation or endorsement is implied.</p>`);
  $('creditFilm').onclick=()=>showConcert();
  $('watchRefs').onclick=()=>window.videoLesson.credits();return;
 }
 openPanel('Recording notes','Deal · Buffalo ’89',`
 <p>Grateful Dead, Rich Stadium, Orchard Park, New York. July 4, 1989. Music by Jerry Garcia, lyrics by Robert Hunter.</p>
 <h3>What you’re hearing</h3>
 <p>This 63-second study follows both passes of the verse solo. The guitar, rhythm section and practice examples are synthesized. Concert film follows the original performance and uses this same solo tab. The tempo follows the performance and averages about 137 BPM.</p>
 <p>Tab and fingerings are an educational reconstruction, with alternate positions possible. The listening drills simplify the line to isolate one skill.</p>
 <h3>Lesson videos</h3><div class="refs"><button class="textBtn" id="watchRefs">See every chapter and source</button></div><h3>References</h3>
 <div class="refs">
 <a href="https://www.youtube.com/watch?v=A8rVM8GlD4c&amp;t=3538s" target="_blank" rel="noopener">Official concert film, solo at 58:58 ${icon('link')}</a>
 <a href="https://archive.org/details/gd1989-07-04.141011.FOB.Schoeps.PCM.Mattes.Miller.Noel.t-flac1644" target="_blank" rel="noopener">Ted Mattes audience recording ${icon('link')}</a>
 <a href="https://amarguitar.com/song-studies/grateful-dead-guitar-lesson-deal-solo/" target="_blank" rel="noopener">AmarGuitar solo study ${icon('link')}</a>
 </div><hr>
 <p>Independent teaching prototype by Ryan Merrill at Spellbooks. No artist or instructor endorsement is implied. Use approved material for a commercial lesson.</p>
 <p class="fine">Performance rendering with FluidSynth and TimGM6mb. Averia Libre and Rubik from Eldritch, plus DM Mono.</p>`);
 $('watchRefs').onclick=()=>window.videoLesson.credits()
}
$('sources').onclick=showCredits;
$('help').onclick=()=>{
 openPanel('Lesson guide','Play through the changes',`
 <p>${isWind?'Five guitar teachers break down the accompaniment. Use the melody tab to play the part Hoffman sings.':isBrown?'Amarguitar breaks down the Gorge solo and Marty Music demonstrates E major pentatonic. Choose Concert film to watch the Grateful Dead at the Capitol Theatre here, then return to your place in the lesson.':'This lesson pairs three guitar teachers with the Buffalo performance.'} Chapters start at specific points in the original YouTube videos. Use the timeline to move between them or turn off auto-advance to stop after each one.</p>
 <h3>Follow the concert</h3>
 <p>${isWind?'Concert audio opens the Ardmore performance. Listen with or without the tab guide. Loop a line, adjust timing or select Local file to compare a matching vocal stem. Dotted frets mark less certain estimates. Timing, Local file and Flag this spot are under More.':'Choose Concert film and press play. Pick Solo I or Solo II to follow the lead. Tap any fret number or chord to seek the film. Loop bar repeats the selected measure. Use the YouTube gear to slow down. Open Timing for fine adjustments.'}</p>
 ${isBrown?'<p>Try Match film at 1× with the speakers on. Match a second time later in the song to measure drift. Or pick Local film to compare the soundtrack on your device. The arrows beside Hear note pause the film and step through individual notes. Dotted frets mark less certain pitches.</p>':''}
 <h3>Try it on guitar</h3>
 <p>${isWind?'The note strip shows the opening pitch of each practice line. Tap a note to hear the line.':'The chord strip plays a separate, slowed-down study of the bars under discussion. Tap a chord to hear its bar.'} Open the tab to see those notes or choose Practice to test your ear. Return to Watch to pick up where you left off.</p>
 <p>Teachers can rearrange chapters, add a timed YouTube link or preview their own coaching cue. Those tools open from Make a lesson at the foot of the page.</p>
 <p>${isWind?'The tab and fretboard follow the vocal line. Practice focuses on six places to work on your ear.':isBrown?'The tab and fretboard follow an original 24-bar study. Your Deal answers can change which three phrases come first and how slowly the practice takes begin.':'Follow two passes through the 18-bar form of “Deal.” Your ear and fretboard answers guide the exercises in Brown-Eyed Women.'}</p>
 <h3>Follow the melody</h3>
 <p>Press play or choose a phrase. Scrub the waveform, step through the music or tap a fret number to jump there. A tap while paused plays the note. The fretboard shows the current fret in clay and the next one in an outline.</p>
 <h3>Read the tab</h3>
 <p>The high E string is on top. Numbers are frets. <b>h</b> is a hammer-on, <b>p</b> a pull-off, <b>s</b> a slide, <b>b</b> a whole-step bend, <b>½b</b> a half-step bend, <b>r</b> a release and <b>~</b> a sustained or vibrating note. Follow the sound for exact timing.</p>
 <h3>Practice one phrase</h3>
 <p>Use the speed control to slow the track. Loop repeats the selected phrase. Open the speaker menu to hear just the guitar or practice without the melody. Ear check compares two takes, then asks you to find the idea somewhere else on the neck.</p>
 <h3>Keyboard</h3>
 <p>Space plays or pauses when no control is focused. Left and right skip five seconds in Watch or one note in the tab. L toggles the loop. Escape closes a menu or dialog.</p>
 <hr><h3>On this device</h3>
 <p>Practice progress and instructor edits stay in this browser. The checks use your answers and don’t require a microphone.</p>
 <div class="actions"><button class="subBtn" id="clearProgress">Reset practice</button><button class="textBtn" id="credits">Credits</button></div>`);
 $('credits').onclick=showCredits;
 $('clearProgress').onclick=()=>{
   if($('clearProgress').textContent!=='Confirm reset'){$('clearProgress').textContent='Confirm reset';return}
   profile.done=[];profile.attempts={};save();highlightList();if(mode==='practice')enterPractice(sel);window.transfer?.refresh();modal.close();notify('Practice progress cleared.')
 };
};
