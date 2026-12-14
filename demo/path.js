'use strict';
// A first visit has one clear path through one phrase: hear it, loop it slowly,
// check it by ear, find it on the neck. After that the three views are the
// learner's own. Nothing here blocks the rest of the page.
window.firstSteps=(()=>{
 const card=$('pathCard'),first=0;
 const state=profile.path=profile.path&&typeof profile.path==='object'?profile.path:{};
 const deepLink=['film','practice','plan','make'].some(k=>request.has(k));
 let active=!state.closed&&!deepLink&&!window.transfer?.suggested()&&Memory.newcomer(profile)&&!document.body.classList.contains('maker');
 let listening=false,wraps=0;
 const steps=[
  {key:'heard',label:'Hear it',hint:'Listen to “'+sections[first].title+'” once through. No guitar yet.'},
  {key:'looped',label:'Loop it slowly',hint:'Now play along at 75%. Let it come round as many times as you like.'},
  {key:'ear',label:'Check it by ear',hint:'Two short takes. One of them lands where the phrase lands.'},
  {key:'neck',label:'Find it on the neck',hint:'Move the idea somewhere new on the fretboard.'}
 ];
 // A wrong take is an attempt, not a finished ear check.
 const heardIt=()=>profile.done.includes(first)||!!profile.attempts[first]?.earOnly||!!profile.attempts[first]?.needsFret||(mode==='practice'&&sel===first&&!trial?.rehearsal&&trial?.stage==='move');
 const done=k=>k==='ear'?heardIt():k==='neck'?profile.done.includes(first):!!state[k];
 const current=()=>steps.findIndex(s=>!done(s.key));
 function toTab(){
  if(!$('watch').hidden)window.videoLesson.leave();
  resetPlayer();enterLesson();setView('tab');go(sections[first].start);
  // Keep the whole steps card in view above the tab, not cut off at its top edge.
  card.scrollIntoView({block:'start'});
 }
 const run=[
  ()=>{toTab();listening=true;play()},
  ()=>{toTab();changeSpeed(.75);setLoop(true,[sections[first].start,sections[first].end],'Loop it slowly');wraps=0;play()},
  ()=>{if(!$('watch').hidden)window.videoLesson.leave();resetPlayer();enterPractice(first,true)},
  ()=>{if(!$('watch').hidden)window.videoLesson.leave();if(mode!=='practice'||sel!==first){resetPlayer();enterPractice(first,true)}}
 ];
 function draw(){
  card.hidden=!active;if(!active)return;
  const at=current(),finished=at<0;
  card.classList.toggle('begun',!!state.started);card.classList.toggle('finished',finished);
  $('pathTitle').textContent=finished?'First phrase found.':'New here? Take the first phrase one step at a time.';
  $('pathHint').textContent=finished?'Every phrase works the same way. Watch, Tab and Practice are yours to wander.':steps[at].hint;
  $('pathSteps').innerHTML=steps.map((s,i)=>'<li><button data-step="'+i+'" class="'+(done(s.key)?'done':i===at?'current':'')+'"'+(i===at?' aria-current="step"':'')+'><b>'+(done(s.key)?icon('check'):i+1)+'</b><span>'+s.label+'</span>'+(done(s.key)?'<span class="sr">, done</span>':'')+'</button></li>').join('');
  qa('#pathSteps button').forEach((b,i)=>b.onclick=()=>{state.started=true;save();run[i]();draw()});
  $('pathSkip').textContent=finished?'Close':'Explore on my own';
 }
 function mark(key){if(state[key])return;state[key]=true;save();draw()}
 // Called from the player's clock. Step one stops at the end of the phrase.
 function tick(){
  if(!active)return;
  if(listening&&pos>=sections[first].end-.03){listening=false;pause();go(sections[first].start);mark('heard')}
 }
 function wrapped(){if(active&&loopSource==='Loop it slowly'&&++wraps>=1)mark('looped')}
 function close(){active=false;state.closed=true;save();draw()}
 $('pathSkip').onclick=close;
 audio.addEventListener('pause',()=>{listening=false});
 if(active&&current()<0){state.closed=true;save();active=false}
 draw();
 return {refresh:draw,tick,wrapped,get active(){return active}};
})();
