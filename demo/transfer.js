'use strict';
window.transfer=(()=>{
 const source=()=>Memory.read('deal');
 function recommend(){return Memory.plan(source(),profile)}
 function refresh(){
  const p=recommend();
  $('planCard').hidden=!(isBrown&&p.active&&!$('watch').hidden);
  if(isBrown&&p.active){
   $('planMessage').textContent=p.message;
   $('planHeading').textContent='From Deal · '+Memory.skills[p.root];
  }
 }
 function begin(which){
  const plan=recommend(),i=typeof which==='number'?which:plan.first;
  if(modal.open)modal.close();
  pause();if(!$('watch').hidden)window.videoLesson.leave();resetPlayer();
  enterPractice(i,true,false,plan.sequence);
 }
 function details(){
  const p=recommend();
  openPanel('Practice plan','Three phrases in E major',`
  <p>${p.from} We’ll test the same skill in a new key, then try two more phrases.</p>
  <ol class="planList">${p.sequence.map((i,n)=>'<li><button data-start="'+i+'">'+(n+1)+'. '+sections[i].title+'<small>'+Memory.next[i].replace(/^./,s=>s.toUpperCase())+'.</small></button></li>').join('')}</ol>
  <p class="fine">If you needed help, you’ll hear two notes at a slower pace. Complete a check unaided and a new phrase moves up. Your answers stay in this browser.</p>
  <div class="actions"><button class="cta" id="playPlan">Start practice</button><button class="subBtn" id="later">Back to lesson</button></div>`);
  qa('[data-start]').forEach(b=>b.onclick=()=>begin(+b.dataset.start));
  $('playPlan').onclick=()=>begin();$('later').onclick=()=>modal.close();
 }
 $('viewPlan').onclick=details;$('startPlan').onclick=()=>begin();refresh();
 window.addEventListener('pageshow',e=>{if(e.persisted){const fresh=Memory.read(currentSong);Object.assign(profile,fresh);highlightList();refresh()}});
 window.addEventListener('storage',e=>{if(e.key===Memory.keys.deal)refresh()});
 return {begin,refresh,suggested:()=>isBrown&&recommend().active};
})();
if(['1','solo'].includes(request.get('film')))showConcert(false,request.get('film')==='solo'?'solo':'start');
else if(request.get('film')==='audio')showConcert(false,'solo','tape');
else if(request.has('practice')&&/^[0-5]$/.test(request.get('practice')))enterPractice(+request.get('practice'),true);
else if(isBrown&&request.has('plan'))window.transfer.begin();
