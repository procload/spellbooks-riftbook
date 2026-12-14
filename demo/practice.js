'use strict';
let trial=null,sampleButton=null,sampleFrame=0,practiceIndex=0;
const letter=i=>i?'B':'A';
const doneSet=()=>new Set(profile.done);
function enterPractice(i,peek=false,rehearsal=false,plan=null){
 rehearsing=rehearsal;
 pause();stopShort();updateSection(i);setLoop(false);
 if(mix!=='study')changeMix('study',false);
 modePage('practice');go(sections[i].start);
 practiceIndex=i;
 const prior=profile.attempts[i];
 const source=(isBrown||isWind)&&!rehearsal?Memory.status(Memory.path(currentSong).source,i):'new';
 const guided=source==='review'||source==='guided';
 const carry=guided&&!prior;

 trial={rehearsal,plan,source,carry,key:rehearsal?1:(Math.random()<.5?0:1),stage:'listen',easy:!rehearsal&&(!!prior?.review||carry),wrong:false,neckMiss:false,played:new Set(),verse:i};
 showTrial();syncAddress();
 if(peek||innerWidth<820)$('practice').scrollIntoView({block:'nearest'});
}
function miniWaves(){
 for(const c of qa('#practice canvas'))makeWave(c,scoreData.practiceWaves[c.dataset.file],c.parentElement===sampleButton&&!clip.paused?clip.currentTime/(clip.duration||1):0,true)
}
function stopSamples(){stopShort();cancelAnimationFrame(sampleFrame);sampleButton=null;miniWaves()}
function playSample(btn){
 const same=btn===sampleButton&&!clip.paused;
 pause();stopSamples();if(same)return;
 sampleButton=btn;
 const file=btn.dataset.file;clip.src=recording(file);
 clip.playbackRate=1;
 clip.play().then(()=>{
  if(btn!==sampleButton)return;
  btn.classList.add('live');btn.querySelector('.sampleIcon').innerHTML=icon('pause');
  if(btn.dataset.heard!==undefined){trial.played.add(btn.dataset.heard);btn.classList.add('heard');markHeard()}
  function draw(){miniWaves();if(!clip.paused)sampleFrame=requestAnimationFrame(draw)}
  draw()
 }).catch(e=>{if(e.name!=='AbortError')notify('Couldn’t play this example. Tap to retry.')})
}
clip.addEventListener('ended',stopSamples);
function markHeard(){qa('.answer').forEach(b=>b.disabled=trial.played.size<2);const m=$('chooseCue');if(m)m.textContent=trial.played.size<2?'Listen to both takes to unlock your choice.':'Pick the take that matches the reference.'}
function sample(k,label,id=null){
 const file=sel+'-'+k;
 return '<button class="sample" data-file="'+file+'" '+(id!==null?'data-heard="'+id+'"':'')+' aria-label="Play '+label+'"><span class="sampleIcon">'+icon('play')+'</span><span>'+label+'</span><canvas width="180" height="38" data-file="'+file+'" aria-hidden="true"></canvas></button>'
}
// The fretboard question is drawn on a neck. The string in question is marked,
// the starting shape is shown faintly when it fits, and each choice is a fret to tap.
function choices(s){return s.opts.map(v=>(v.match(/\d+/g)||[]).map(Number))}
function askNeck(s){
 const picks=choices(s),all=picks.flat(),shape=Words.shape(s.line).filter(n=>n[1]>0);
 let lo=Math.min(...all),hi=Math.max(...all);
 const wide=[...all,...shape.map(n=>n[1])],fits=Math.max(...wide)-Math.min(...wide)<=8;
 if(fits){lo=Math.min(...wide);hi=Math.max(...wide)}
 const num=Math.max(hi-lo+3,6),begin=Math.max(1,Math.min(lo-1,23-num)),x=f=>f===0?0:100*(f-begin+.5)/num;
 let html='<div class="askNeck" role="group" aria-label="Fretboard, frets '+begin+' to '+(begin+num-1)+'. Choose on the '+stringNames[s.string]+' string."><div class="neck">';
 for(let i=0;i<=num;i++){
  const f=i+begin;html+='<div class="frets" style="left:'+i/num*100+'%"></div>';
  if(i<num){
   html+='<span class="fretNum" style="left:'+x(f)+'%">'+f+'</span>';
   if([3,5,7,9,12,15,17,19,21].includes(f))for(const y of f===12?[30,70]:[50])html+='<div class="inlay" style="top:'+y+'%;left:'+x(f)+'%"></div>';
  }
 }
 for(let i=0;i<6;i++)html+='<div class="neckString'+(i+1===s.string?' asked':'')+'" style="top:'+i*20+'%;height:'+(1+i*.36)+'px"><span>'+['e','B','G','D','A','E'][i]+'</span></div>';
 if(fits)for(const [string,fret] of shape)html+='<span class="marker ghost" style="left:'+x(fret)+'%;top:'+(string-1)*20+'%">'+fret+'</span>';
 picks.forEach((frets,k)=>{
  // A two-fret move is answered by the fret it starts on, so neighbouring choices never overlap.
  const pair=frets.length>1;
  html+='<button class="marker ask" data-fret="'+k+'" style="left:'+x(frets[0])+'%;top:'+(s.string-1)*20+'%"><span class="sr">'+(pair?'Frets ':'Fret ')+'</span>'+frets[0]+(pair?'<span class="sr"> to '+frets[1]+'</span>':'')+'</button>';
 });
 return html+'</div></div>';
}
function hearChoice(s,k){
 const frets=choices(s)[k];
 // A tap asks to hear the note, so it sounds even when the player is muted.
 pluck([0,s.string,frets[0]],true);
 if(frets.length>1)setTimeout(()=>pluck([0,s.string,frets[1]],true),330);
}
function showTrial(){
 stopSamples();const s=sections[sel],p=$('practice'),u=trial,ear=u.stage==='listen',transfer=u.stage==='move';
 let content='<div class="prHead"><span>'+icon(ear?'ear':transfer?'neck':'check')+(ear?'Ear check':transfer?'Take it to the neck':'Phrase found')+'</span><button id="backLesson" class="textBtn">Back to tab</button></div>';
 const step=u.plan?u.plan.indexOf(sel):-1;
 if(step>=0)content+='<div class="pathLabel"><span>Three-phrase practice</span><small>'+(step+1)+' / 3</small></div>';
 if(ear){
  const prompt=u.easy?(u.wrong?'Listen again. ':'')+s.hint:'Play the reference note, then compare the two short takes.';
  const path=Memory.path(currentSong);
  const from=u.carry?'From '+path.name+' · Start with the slower pair. ':u.source==='independent'&&!u.easy&&!profile.attempts[sel]?'You found “'+path.lines[sel]+'” by ear in '+path.name+'. Try it in '+path.key+' major. ':'';
  content+='<h2>'+s.ask+'</h2><p class="prCopy" aria-live="polite">'+from+prompt+'</p><div class="soundGrid">'+sample('target','Reference')+[0,1].map(k=>sample((k===u.key?'good':'other')+(u.easy?'-slow':''),'Take '+letter(k),k)).join('')+'</div>';
  content+='<div class="pickLine"><span id="chooseCue" aria-live="polite"></span><div><button class="answer" data-choice="0" disabled>Pick A</button><button class="answer" data-choice="1" disabled>Pick B</button></div></div>';
  if(u.easy)content+='<div class="simpler">'+icon('tip')+'<span>Slower comparison · Just the two notes that matter.</span></div>';
 }else if(transfer){
  content+='<div class="correct">'+icon('check')+'<span>Take '+letter(u.key)+'. '+Words.positions(s.detail)+'</span></div><h2>'+Words.positions(s.test)+'</h2>'+askNeck(s)+'<p class="shapeNote">Starting shape · '+Words.positions(s.line)+'</p><p class="prCopy" id="fretFeedback" aria-live="polite">'+(s.opts[0].includes(' to ')?'Tap the fret where the move starts on the '+stringNames[s.string]+' string.':'Tap a fret on the '+stringNames[s.string]+' string to hear it and answer.')+'</p>';
 }else{
  const current=u.rehearsal?{help:u.neckMiss||u.easy}:profile.attempts[sel],next=u.rehearsal?-1:step>=0?u.plan[step+1]??-1:sections.findIndex((_,i)=>!profile.done.includes(i));
  content+='<h2>'+s.title+'</h2><p class="prCopy">'+Words.positions(s.win)+'</p><div class="shape">'+Words.positions(s.line)+'</div><div class="actions"><button class="cta" id="band">'+icon('play')+(isWind?'Play with the rhythm':'Play it with the band')+'</button><button id="again" class="subBtn">Try again</button></div><div class="finishLine">'+Words.finish(current.help)+' '+(next!==-1?'<button class="textBtn" id="proceed">Next exercise '+icon('right')+'</button>':u.rehearsal?'':step>=0?'Three-phrase practice complete.':'All six phrases complete.')+'</div>'
 }
 if(!u.rehearsal&&currentSong==='deal'&&u.stage==='won'){
  content+='<div class="handoff"><span>Try this skill in E major.</span><a href="lesson.html?song=brown-eyed-women">Continue to Brown-Eyed Women</a></div>';
 }
 if(!u.rehearsal&&isBrown&&u.stage==='won'){
  content+='<div class="handoff"><span>Follow a voice in G major.</span><a href="lesson.html?song=against-the-wind">Continue to Against the Wind</a></div>';
 }
 if(!u.rehearsal&&isWind&&u.stage==='won'){
  content+='<div class="handoff"><span>Ready for another song?</span><a href="./">Return to songbook</a></div>';
 }
 p.innerHTML=content;
 $('backLesson').onclick=()=>{pause();stopSamples();go(s.start);enterLesson()};
 if(ear){
  qa('.sample').forEach(b=>b.onclick=()=>playSample(b));markHeard();
  qa('[data-choice]').forEach(b=>b.onclick=()=>{
    if(u.played.size<2)return;
    const correct=Number(b.dataset.choice)===u.key,wasEasy=u.easy;
    if(correct){
     u.stage='move';
     if(!u.rehearsal&&!profile.done.includes(sel)&&!profile.attempts[sel]?.review){
      profile.attempts[sel]={earOnly:true,at:Date.now()};save()
     }
    }
    else{u.wrong=true;u.easy=true;u.played.clear();if(!u.rehearsal){u.key=Math.random()<.5?0:1;profile.attempts[sel]={review:true,help:true,at:Date.now()};save()}}
    showTrial();
    if(!correct){const lead=p.querySelector('h2');lead.textContent=wasEasy?'Listen for the last note':'Try the two-note version';p.querySelector('.prCopy').textContent='That take missed the target. '+s.ask+' '+s.hint}
  })
 }else if(transfer){
  qa('[data-fret]').forEach(b=>b.onclick=()=>{
    hearChoice(s,+b.dataset.fret);
    if(+b.dataset.fret!==s.answer){
      const first=!u.neckMiss,tip=Words.positions(s.explain),lead=tip.match(/^.*?[.!?](?=\s)/);
      u.neckMiss=true;if(!u.rehearsal){profile.attempts[sel]={needsFret:true,help:true,at:Date.now()};save()}
      b.disabled=true;b.classList.add('missed');p.querySelector('.askNeck .neckString.asked').classList.add('lit');
      // The first miss gets a nudge. The full explanation waits for the second.
      $('fretFeedback').textContent=first?'Not that one. '+(lead?lead[0]:'Stay on the '+stringNames[s.string]+' string.')+' Try another fret.':tip;return
    }
    if(!u.rehearsal){profile.done=Array.from(new Set([...profile.done,sel]));
    profile.attempts[sel]={review:false,help:u.neckMiss||u.easy,at:Date.now()};
    save();highlightList()}u.stage='won';showTrial()
  })
 }else{
  $('again').onclick=()=>enterPractice(sel,true,trial.rehearsal,trial.plan);
  if($('proceed'))$('proceed').onclick=()=>enterPractice(step>=0?u.plan[step+1]:sections.findIndex((_,i)=>!profile.done.includes(i)),true,false,u.plan);
  $('band').onclick=()=>{
    stopSamples();pause();modePage('lesson');setView('tab');changeSpeed(.75);changeMix('band',false);
    go(bt(s.focus));setLoop(true,[bt(s.focus),bt(Math.min(bars.length,s.focus+2))]);play();
    $('learn').scrollIntoView({block:'nearest'});
  }
 }
 miniWaves();window.firstSteps?.refresh();
}
