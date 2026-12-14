'use strict';
// Exercise playback has its own clock. Auditioning a phrase never seeks the
// recording or writes synthetic notes into the concert chart.
const ConcertGuide=(()=>{
 const modes=`<div class="cModes" role="group" aria-label="How to learn this passage">
  <button id="cView" data-mode="with">Play with Jerry<small>A short exercise</small></button>
  <button id="cLike" data-mode="like">Play like Jerry<small>The solo itself</small></button>
  <button id="cUnderstand" data-mode="understand">Understand Jerry<small>A listening question</small></button>
 </div>`;
 const panel=`<section id="cGuide" aria-labelledby="cTitle">
  <div class="cTask">
   <div><h3 id="cTitle"></h3><span id="cRange"></span></div>
   <p id="cCue"></p>
  </div>
  <div class="cActions">
   <button id="cHear" data-playing="false"></button>
   <button id="cLoopIt" title="Repeat these bars in the recording" aria-pressed="false">${icon('loop')}<span>Loop it</span></button>
   <button id="cShow" aria-expanded="false" aria-controls="cExample">${icon('tab')}<span>Show tab</span></button>
   <button id="cToSolo">Go to solo ${icon('right')}</button>
   <button id="cToStudy">Study tab ${icon('right')}</button>
  </div>
  <div id="cHint" role="status"></div>
  <div id="cExample" hidden>
   <div class="cTabLabel">Exercise tab · Riftbook <span>Tap a fret to hear it</span></div>
   <div id="cExercise" role="group" aria-label="Suggested exercise fingering"></div>
   <div id="cExerciseCredit"></div>
  </div>
 </section>`;

 function exerciseTab(steps){
  const lines=(note)=>Array.from('eBGDAE',(letter,i)=>
   '<i>'+(note?(note.string===i+1?'<b>'+note.fret+'</b>':''):letter)+'</i>').join('');
  $('cExercise').innerHTML='<div class="cStrings">'+lines(null)+'</div>'+steps.map((s,i)=>{
   const count=(steps.length<=2&&s.beats!==1?'Bar '+(s.bar+1)+' · ':'')+(s.hold?'Hold':s.beats===1?'Bar '+(s.bar+1):'Beat '+s.beat);
   const label=chord(s.ch)+', bar '+(s.bar+1)+', beat '+s.beat+', '+(s.hold?'hold ':'')+s.name+', '+stringNames[s.string]+' fret '+s.fret;
   return '<button class="cStep" data-step="'+i+'" aria-label="'+label+'"><strong>'+chord(s.ch)+'</strong>'+
    lines(s)+'<small>'+count+'</small></button>';
  }).join('');
 }

 function render(phrase,mode,lead,open){
  const like=mode==='like';
  for(const b of qa('.cModes button'))b.setAttribute('aria-pressed',String(mode===b.dataset.mode));
  $('cTitle').textContent=like?(lead?'Buffalo study':'Play it back by ear'):phrase.title;
  $('cRange').textContent=phrase.label;
  $('cCue').textContent=!like?phrase.prompt:lead?
   'Follow the adapted AmarGuitar tab below. Slow the film down and compare the first attack with Jerry’s. Fingerings are suggestions.':
   (isBrown?'There’s no verified tab for this Capitol performance.':'The Buffalo study doesn’t cover this bar.')+
   ' Loop the passage. Sing the last two notes you hear, then find them on one string.';
  $('cHear').hidden=like;
  $('cToSolo').hidden=!like||isBrown||lead;
  $('cToStudy').hidden=!like||!isBrown;
  $('cShow').hidden=lead;
  $('cShow').querySelector('span').textContent=like?'Exercise tab':open?'Hide tab':'Show tab';
  $('cShow').setAttribute('aria-expanded',String(!like&&open));
  $('cExample').hidden=like||!open;
  if(!like&&open)exerciseTab(phrase.steps);
 }
 function highlight(i){
  for(const b of qa('#cExercise button'))b.setAttribute('aria-current',String(+b.dataset.step===i));
 }
 function playing(active){
  $('cHear').dataset.playing=String(active);
  $('cHear').title=active?'Stop the example':'Hear the exercise with a synthesized backing';
  $('cHear').innerHTML=active?icon('pause')+'Stop':icon('speaker')+'Hear it';
 }

 // A picked melody, with quiet root and third underneath so a common tone
 // can change function even when the student holds the same fret.
 function audition(phrase,speed,show,done,error){
  const ctx=ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  const bus=ctx.createGain(),voices=[];
  bus.connect(ctx.destination);
  let frame=0,stopped=false;
  function cancel(){
   stopped=true;cancelAnimationFrame(frame);
   bus.disconnect();
   for(const voice of voices)voice.stop();
  }
  function sound(midi,start,end,level){
   const voice=ctx.createOscillator(),gain=ctx.createGain();
   voice.frequency.value=440*2**((midi-69)/12);
   gain.gain.setValueAtTime(0,start);
   gain.gain.linearRampToValueAtTime(level,start+.008);
   gain.gain.exponentialRampToValueAtTime(level*.28,end-.055);
   gain.gain.linearRampToValueAtTime(0,end);
   voice.connect(gain).connect(bus);
   voices.push(voice);voice.start(start);voice.stop(end);
  }
  ctx.resume().then(()=>{
   if(stopped)return;
   const start=ctx.currentTime+.035,at=t=>start+(t-phrase.from)/speed;
   const notes=phrase.steps;
   for(const [i,s] of notes.entries()){
    const t=at(s.t);
    sound(s.bass,t,at(s.to),.072);
    sound(s.harmony,t,at(s.to),.039);
    if(s.hold)continue;
    let j=i;
    while(notes[j+1]?.hold)j++;
    const end=at(notes[j].to);
    sound(s.pitch,t,end,.18);
    sound(s.pitch+12,t,Math.min(t+.55,end),.046);
    sound(s.pitch+19,t,Math.min(t+.25,end),.026);
   }
   function tick(){
    if(stopped)return;
    const t=phrase.from+Math.max(0,ctx.currentTime-start)*speed;
    if(t>=phrase.to){done();return}
    show(t);
    frame=requestAnimationFrame(tick);
   }
   tick();
  }).catch(()=>{if(!stopped)error()});
  return cancel;
 }
 return {modes,panel,render,highlight,playing,audition};
})();
