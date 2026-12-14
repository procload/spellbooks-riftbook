'use strict';
window.transfer=(()=>{
 const enabled=isBrown;
 const route=()=>Memory.path(currentSong);
 function recommend(){const path=route();return Memory.plan(path.source,profile,path)}
 function refresh(){
  const p=recommend();
  $('planCard').hidden=!(enabled&&p.active&&!$('watch').hidden);
  if(enabled&&p.active){
   $('planMessage').textContent=p.message;
   $('planHeading').textContent='From '+route().name+' · '+Memory.skills[p.root];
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
  openPanel('Practice plan','Three phrases in '+route().key+' major',`
  <p>${p.from} We’ll test the same skill in a new key, then try two more phrases.</p>
  <ol class="planList">${p.sequence.map((i,n)=>'<li><button data-start="'+i+'">'+(n+1)+'. '+sections[i].title+'<small>'+route().next[i].replace(/^./,s=>s.toUpperCase())+'.</small></button></li>').join('')}</ol>
  <p class="fine">Where a hint helped, you’ll hear two notes at a slower pace. Find one by ear and a new phrase moves up. Your answers stay in this browser.</p>
  <div class="actions"><button class="cta" id="playPlan">Start practice</button><button class="subBtn" id="later">Back to lesson</button></div>`);
  qa('[data-start]').forEach(b=>b.onclick=()=>begin(+b.dataset.start));
  $('playPlan').onclick=()=>begin();$('later').onclick=()=>modal.close();
 }
 $('viewPlan').onclick=details;$('startPlan').onclick=()=>begin();refresh();
 window.addEventListener('pageshow',e=>{if(e.persisted){const fresh=Memory.read(currentSong);Object.assign(profile,fresh);highlightList();refresh()}});
 window.addEventListener('storage',e=>{if(Object.values(Memory.keys).includes(e.key))refresh()});
 return {begin,refresh,suggested:()=>enabled&&recommend().active};
})();
if(['1','solo'].includes(request.get('film'))){
 const bar=Number(request.get('bar')),score=ConcertScores[currentSong];
 const start=Number.isInteger(bar)&&bar>=1&&bar<=score.bars.length?score.bars[bar-1][0][0]:null;
 showConcert(false,start??(request.get('film')==='solo'?'solo':'start'));
}
else if(request.get('film')==='audio')showConcert(false,'solo','tape');
else if(request.has('practice')&&/^[0-5]$/.test(request.get('practice')))enterPractice(+request.get('practice'),true);
else if(isBrown&&request.has('plan'))window.transfer.begin();
else if(['tab','practice'].includes(request.get('view')))applyAddress(request);
addressReady=true;lastView=currentView();
$('lessonMode').disabled=$('practiceMode').disabled=false;
