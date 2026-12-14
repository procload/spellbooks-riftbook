'use strict';
function showConcert(autoplay=true,where=$('watch').hidden?'study':'start',source='film',file=null){
 if(isWind&&source==='film')source='tape';
 const score=isWind?scoreData.concert:ConcertScores[currentSong];
 const chart=concertChart({...score,hold:isWind||!!score.audience});
 const inspect=isWind||isBrown;
 const film=isWind?WindLesson.film:isBrown?BrownLesson.film:{id:'A8rVM8GlD4c',venue:'Rich Stadium',place:'Orchard Park, NY',date:'July 4, 1989',channel:'Grateful Dead'};
 const tape=source==='tape',local=source==='local';
 const archive=isWind?WindLesson.archive:isBrown?'gd77-04-25.aud.goodbear.259.sbeok.shnf/gd77-04-25d1t11.mp3':
  'gd1989-07-04.141011.FOB.Schoeps.PCM.Mattes.Miller.Noel.t-flac1644/gd89-07-04.s1t10.mp3';
 const title=isWind?'Against the Wind':isBrown?'Brown-Eyed Women':'Deal';
 const back=$('watch').hidden?'Return to study':'Return to lesson';
 const cue=bar=>isBrown&&score.parts.some(([i,name])=>i===bar&&name.startsWith('Solo'))?
  chart.list[bar].groups[0].t:chart.start(bar);
 const solo=isWind?scoreData.offsets[0]:cue(chart.solo);
 function entry(){
  if(typeof where==='number')return where;
  if(isWind){
   if(where==='study')return scoreData.offsets[atBar(pos)]+Math.min(pos,D-.08);
   return solo;
  }
  if(where==='solo')return solo;
  if(where!=='study')return 0;
  if(!isBrown)return solo+Math.min(pos,D-.08);
  // The practice exercise has three simplified eight-bar cycles. Start on
  // the matching live chord in the first verse or either pass of the solo.
  const b=atBar(pos),cycle=[6,chart.solo,chart.solo+10][Math.floor(b/8)];
  return chart.start(cycle+[0,1,2,3,4,5,6,8][b%8]);
 }
 // Corrections belong to their source. Only confirmed film matches persist.
 const saved=isBrown&&profile.filmMatch?.id===film.id&&Array.isArray(profile.filmMatch.points)?
  profile.filmMatch.points.slice(0,32):[];
 const youtubeMap=SongClock.warp(isBrown?saved:[]);
 let alignment=local?SongClock.warp([]):tape?SongClock.warp(score.audience||[]):youtubeMap;
 let base=tape||local?0:score.base,matcher=null;
 const correction=clamp(Number(profile.filmOffset)||0,-15,15);
 let shift=source==='film'?correction:0;
 let time=entry(),player=null,ready=false,closed=false,timer=0,frame=0;
 let loopBar=null,scrubbing=false,pending=null,ended=false,failed=false;
 let lastBar=-1,lastGroup=-2,lastBeat=-2,lastSecond=-1,displayed=[],fretStart=0;
 const abs=t=>Math.max(0,base+alignment.video(t)+shift);
 const relative=vt=>alignment.score(vt-base-shift);
 const filmTime=t=>source==='film'?abs(t):Math.max(0,score.base+youtubeMap.video(t)+correction);
 const url=t=>isWind?'https://archive.org/details/'+archive:'https://www.youtube.com/watch?v='+film.id+'&t='+Math.floor(filmTime(t))+'s';
 const src=new URL('https://www.youtube-nocookie.com/embed/'+film.id);
 src.search=new URLSearchParams({playsinline:1,rel:0,autoplay:autoplay?1:0,enablejsapi:1,
  origin:location.origin,start:Math.floor(abs(time))});
 const picker='<button id="cOpenFile" title="Open audio or video of this performance from your device">Local file</button><input type="file" hidden id="cFile" accept="audio/*,video/*">';
 const poster='<div class="cPoster"><span>'+film.venue+' · '+film.date+'</span><b>'+title+'</b>';
 const rates='<div class="cRates" role="group" aria-label="Recording speed">'+[.5,.75,1].map(v=>'<button data-tempo="'+v+'" aria-pressed="'+(v===1)+'">'+v+'×</button>').join('')+'</div>';
 const audioUI=poster+'<span>Audience recording · <a href="https://archive.org/details/'+archive.split('/')[0]+'" target="_blank" rel="noopener">Internet Archive '+icon('link')+'</a></span>'+rates+'<audio id="cMedia" preload="metadata" src="https://archive.org/download/'+archive+'"></audio></div>';
 const localAudio=local&&file.type.startsWith('audio/');
 const fileUI=localAudio?poster+'<span>Local audio · on this device</span>'+rates+'<audio id="cMedia" preload="metadata"></audio></div>':'<video controls playsinline id="cMedia"></video>';
 const parts=score.parts.map(([bar,name],i)=>'<option value="'+i+'">'+name+' · '+format(chart.start(bar))+'</option>').join('');
 const fine=isWind?'This estimated vocal follows Paul Hoffman at Ardmore. The guide follows the lower part during the closing harmony.':isBrown?'The opening and both solos use notes estimated from the April 25 recordings. Two other tapes were checked for the same pitch within 0.1 seconds. Both guitarists are audible. Dotted frets mark weaker estimates. Other sections show chord shapes.':'The chord shapes and reconstructed solo use the Buffalo study’s timing. The film cue is approximate.';
 openPanel((isWind?'Paul Hoffman':'Grateful Dead')+' · '+film.venue+' · '+film.date,title,`
 ${isBrown?`<button id="matchTools" aria-expanded="false" aria-controls="cNudge">${icon('lines')}<span id="matchLabel">Match film</span></button>`:''}
 <div class="concertGrid">
  <div class="cCinema" id="cScreen">
   ${tape?audioUI:local?fileUI:`<iframe id="concertPlayer" title="${title} · Grateful Dead at ${film.venue}" src="${escapeText(src.href)}"
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    referrerpolicy="strict-origin-when-cross-origin"></iframe>`}
  </div>
  <div class="cInfo">
   <div class="cRow cNow">
    <div><span id="cMode"></span><strong id="cChord"></strong></div>
    <div id="cBeats" aria-hidden="true"></div>
    <div><span>Next</span><strong id="cNext"></strong></div>
   </div>
   <div id="cBoard" role="img"></div>
   <div class="cRow cFingering"><b id="cPitch"></b><span id="cFret"></span></div>
  </div>
  <div class="cTransport">
   <div class="cRow cScrub">
    <button type="button" id="cPlay" aria-label="Play concert" disabled>${icon('play')}</button>
    <span id="cTime"></span>
    <input id="cSeek" type="range" min="0" max="${score.end}" step=".01" aria-label="Seek in concert">
    <span id="cEndTime">${format(Math.round(score.end))}</span>
   </div>
   <div class="cRow cToolbar">
    <select id="cSection" aria-label="Jump to concert section">${parts}</select>
    <button id="cPrev" aria-label="Previous bar">${icon('left')}</button>
    <span id="cBar"></span>
    <button id="cNextBar" aria-label="Next bar">${icon('right')}</button>
    <button id="cLoop" aria-label="Loop bar" aria-pressed="false">${icon('loop')}<span>Loop bar</span></button>
   </div>
  </div>
  ${inspect?`<div id="leadGuide">
   <span id="leadInfo"><b>${isWind?'Vocal estimate':'Lead estimate'}</b> <span id="reviewHint"><span class="reviewKey">Dotted frets</span> are less certain</span><span id="pitchEvidence" hidden></span></span>
   <div id="leadSteps" role="group" aria-label="Inspect lead notes">
    <button id="prevPitch" aria-label="Previous note" title="Previous note">${icon('previous')}</button>
    <button id="hearPitch">${icon('speaker')}Hear note</button>
    <button id="nextPitch" aria-label="Next note" title="Next note">${icon('next')}</button>
   </div>
   <span id="chordInfo" hidden><b>Rhythm guide</b> ${isWind?'No vocal here':'Suggested chord shapes'}</span>
   <button id="jumpLead" hidden>${isWind?'Go to singing':'Go to solo'} ${icon('right')}</button>
  </div>`:''}
  <div class="cMusic"><div id="cTab" aria-label="Interactive concert tab"></div></div>
 </div>
 <div class="cRow cBottom">
  <span id="cState" role="status">${source==='film'?'Connecting to YouTube…':'Loading…'}</span>
  <span id="cExtras" class="cExtras" hidden>
   <button id="cSwitch" ${isWind&&tape?'hidden':''}>${isWind||source==='film'?icon('speaker')+'Concert audio':icon('film')+'Concert film'}</button>
   ${picker}
   <button id="cTiming" aria-expanded="false" aria-controls="cNudge">${icon('metro')}Timing</button>
   <a id="filmSource" href="${url(time)}" target="_blank" rel="noopener">${isWind?'Archive':'YouTube'} ${icon('link')}</a>
  </span>
  <button id="cMore" aria-expanded="false" aria-controls="cExtras">More${icon('down')}</button>
  <button id="resumeLesson">${back}</button>
 </div>
 <div id="cNudge" hidden>
  ${isBrown?FilmSync.html(local,tape):''}
  <div class="cRow cAdjust">
   <span>Move tab</span>
   <button id="cEarly" aria-label="Move tab earlier by a tenth of a second">−0.1 s</button>
   <output id="cOffset"></output>
   <button id="cLate" aria-label="Move tab later by a tenth of a second">+0.1 s</button>
   <button id="cReset">Reset</button>
  </div>
  <input type="range" id="cShift" aria-label="Timing offset in seconds" min="-15" max="15" step=".1">
  <p id="cSaved">If the tab changes before the band, move it later (+). ${source==='film'?'Timing is saved for this song in this browser.':'This adjustment lasts until you change recordings or close the player.'}</p>
  ${local?'<button id="cAnchor">Set the start of this song here</button>':''}
  <p>${fine} Fingerings are suggestions. ${isWind?'Recording by':'Video via'} ${film.channel}. Local files stay on your device.</p>
 </div>${isWind?WindReview.controls(local):""}`,true);
 modal.classList.toggle('concert',true);
 if(isBrown)$('dialogBody').insertBefore($('cNudge'),$('dialogBody').querySelector('.concertGrid'));
 const seek=$('cSeek'),section=$('cSection'),tab=$('cTab'),stage=$('cState');
 const el=$('concertPlayer'),media=$('cMedia');
 function limits(){
  if(!local||!isBrown||!alignment.pairs.length||!Number.isFinite(media.duration))return [0,score.end];
  const first=clamp(relative(0),0,score.end-.02);
  return [first,clamp(relative(media.duration),first+.02,score.end)];
 }
 function limitClip(){
  if(!local||!isBrown)return;
  const [from,to]=limits();
  seek.min=from;seek.max=to;
  $('cEndTime').textContent=format(to);
  for(const [i,[bar]] of score.parts.entries()){
   const end=chart.start(score.parts[i+1]?.[0]??chart.list.length);
   section.options[i].disabled=cue(bar)>=to||end<=from;
  }
  $('jumpLead').disabled=solo>=to||solo<from;
 }
 let objectURL=null,waitForStart=false;
 $('cSwitch').onclick=()=>showConcert(source==='film',time,isWind||source==='film'?'tape':'film');
 $('cOpenFile').onclick=()=>$('cFile').click();
 $('cFile').onchange=e=>{
  const selected=e.target.files[0];
  if(selected)showConcert(false,time,'local',selected);
 };
 if(local)$('cAnchor').onclick=()=>{
  if(!ready)return;
  if(isBrown)return matcher.setStart(media.currentTime);
  base=media.currentTime;shift=0;pending=null;ended=false;
  displayShift();setLoop(null);draw(0,true);
 };
 let state=-1;
 function showEvidence(note){
  if(!isBrown)return;
  const checks=note?.[7],canRead=Number.isInteger(checks)&&state!==1&&state!==3;
  $('reviewHint').hidden=canRead;
  $('pitchEvidence').hidden=!canRead;
  if(canRead)$('pitchEvidence').textContent='Pitch match on '+checks+' of 2 tapes';
 }
 function status(msg,live=false){
  if(stage.textContent!==msg)stage.textContent=msg;
  stage.classList.toggle('linked',live);
 }
 function setLoop(bar){
  loopBar=bar;$('cLoop').setAttribute('aria-pressed',String(loopBar!==null));
 }
 function setPlay(active){
  const btn=$('cPlay');
  if(btn.dataset.playing===String(active))return;
  btn.dataset.playing=String(active);
  btn.setAttribute('aria-label',active?'Pause concert':'Play concert');
  btn.innerHTML=icon(active?'pause':'play');
 }
 function drawTab(i){
  const count=isWind?1:isBrown&&chart.list[i].lead?(tab.clientWidth<760?1:2):
   tab.clientWidth<490?1:tab.clientWidth<750?2:3;
  const part=chart.list[i].part,first=score.parts[part][0];
  const start=first+Math.floor((i-first)/count)*count;
  displayed=chart.list.slice(start,start+count);
  tab.innerHTML=tabMarkup(displayed);
  lastBar=-1;
 }
 function tabMarkup(measures){
  const names=['e','B','G','D','A','E'];
  const strings=(cls,fn)=>names.map((name,k)=>'<i class="'+cls+'" style="top:'+k*20+'%">'+fn(name)+'</i>').join('');
  const head='<div class="cLetters">'+strings('cLetter',x=>x)+'</div>';
  const bars=measures.map(m=>{
   const chords=isWind?'<button class="cChange" data-time="'+m.from+'">'+score.parts[m.part][1]+' · '+format(m.from)+'</button>':m.changes.map(({t,ch},j)=>'<button data-time="'+t+'" class="cChange" style="left:'+j*50+'%" aria-label="Go to bar '+(m.i+1)+', '+chord(ch)+'">'+chord(ch)+'</button>').join('');
   const ticks=isWind?'':m.beats.map((t,k)=>'<button data-time="'+t+'" class="cTick" style="left:'+chart.x(m,t)*100+'%" aria-label="Bar '+(m.i+1)+', beat '+(k+1)+'">'+(k+1)+'</button>').join('');
   const dots=m.groups.filter(g=>g.notes.length).map(({t,x,notes},k)=>{
    const label=notes.map(n=>stringNames[n[1]]+' '+n[2]+(n[3]?' '+n[3]:'')).join(', ');
    const frets=notes.map(n=>'<span class="'+(n[3]==='check'?'uncertain':'')+'" style="top:'+(n[1]-1)*20+'%">'+n[2]+'</span>').join('');
    return '<button class="cGroup" aria-label="'+label+'" title="'+label+'" data-time="'+t+'" style="left:'+x*100+'%">'+frets+'</button>';
   }).join('');
   return '<div class="cMeasure" data-bar="'+m.i+'">'+chords+'<small>'+(m.i+1)+'</small><div class="cLines">'+strings('cLine',()=>'')+'<i class="cCursor"></i>'+dots+'</div>'+ticks+'</div>';
  });
  return head+bars.join('');
 }
 function drawBoard(current,next){
  const notes=current?.notes||[],guide=current??next,frets=(guide?.notes||[]).filter(n=>n[2]>0).map(n=>n[2]);
  const low=Math.min(...frets),high=Math.max(...frets);
  const count=8;
  if(!fretStart||low<fretStart||high>=fretStart+count||notes.some(n=>n[2]===0))fretStart=Math.max(1,Math.min(15,(frets.length?low:1)-2));
  const cx=f=>f===0?31:68+36*(f-fretStart),cy=s=>15+21*(s-1);
  const ink='#e7e4cd';
  let pic='<svg viewBox="0 0 350 153" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" font-family="DM,monospace" text-anchor="middle" font-size="12" fill="'+ink+'">';
  for(let i=0;i<count;i++){
   const f=i+fretStart,x=cx(f);
   pic+='<path d="M'+(x-18)+' 10v115" stroke="#85948b" stroke-width="'+(f===1?3:1)+'"/><text y="146" x="'+x+'">'+f+'</text>';
   if([3,5,7,9,12,15,17,19,21].includes(f))for(const y of f===12?[46.5,88.5]:[67.5])pic+='<circle cx="'+x+'" cy="'+y+'" r="4.4" fill="#eff6dd42"/>';
  }
  pic+='<path d="M338 10v115" stroke="#85948b"/>';
  for(let i=1;i<=6;i++){
   const y=cy(i);
   pic+='<text x="9" y="'+(y+4)+'">'+'eBGDAE'[i-1]+'</text><path d="M23 '+y+'H338" stroke="#a1b2a7" stroke-width="'+(.65+i*.18)+'"/>';
  }
  if(next?.notes.length===1&&notes.length<=1){
   const [,s,f]=next.notes[0];
   if(f===0||f>=fretStart&&f<fretStart+count)pic+='<circle cx="'+cx(f)+'" cy="'+cy(s)+'" r="9.5" fill="none" stroke="#fac591" stroke-width="1.6"/>';
  }
  for(const [,s,f] of notes){
   pic+='<circle fill="#f19756" cx="'+cx(f)+'" cy="'+cy(s)+'" r="10.3"/><text font-size="13" font-weight="700" fill="#102822" x="'+cx(f)+'" y="'+(cy(s)+4.2)+'">'+f+'</text>';
  }
  $('cBoard').innerHTML=pic+'</svg>';
  $('cBoard').setAttribute('aria-label',notes.map(n=>stringNames[n[1]]+' fret '+n[2]).join(', ')||'Waiting for the next note');
 }
 function draw(t,refresh=false){
  if(closed)return;
  time=clamp(t,0,score.end);
  const p=chart.read(time),m=p.m;
  if(refresh||!displayed.includes(m))drawTab(m.i);
  const changed=lastBar!==m.i;
  if(changed){
   section.value=m.part;
   $('cBar').textContent=isWind?(m.lead?'Line '+(m.i-score.parts[m.part][0]+1):'Rest'):'Bar '+(m.i+1);
   const [lo,hi]=limits();
   $('cPrev').disabled=m.i===0||m.from<=lo;
   $('cNextBar').disabled=m.i===chart.list.length-1||m.to>=hi;
   $('cMode').textContent=isWind?'Vocal melody':m.lead?(isBrown?'Lead guitar':'Lead tab'):'Chord shape';
   if(inspect){
    $('leadInfo').hidden=$('leadSteps').hidden=!m.lead;
    $('jumpLead').hidden=$('chordInfo').hidden=m.lead;
   }
   $('cBeats').innerHTML=isWind?'':'<i></i>'.repeat(m.beats.length);
   qa('.cMeasure',tab).forEach(b=>b.classList.toggle('active',+b.dataset.bar===m.i));
  }
  if(!isWind&&(changed||lastBeat!==p.beat)){
   $('cChord').textContent=chord(p.chord);
   $('cNext').textContent=p.next?chord(p.next.ch):'—';
   qa('#cBeats i').forEach((dot,i)=>dot.classList.toggle('hit',p.beat===i));
   qa('.cMeasure.active .cTick',tab).forEach((b,i)=>b.classList.toggle('hit',p.beat===i));
  }
  if(changed||lastGroup!==p.group){
   qa('.cGroup',tab).forEach(b=>b.classList.toggle('hit',+b.dataset.time===p.active?.t));
   drawBoard(p.active,p.upcoming);
   const notes=p.active?.notes||[],n=notes[0];
   if(isWind){
    $('cChord').textContent=n?noteName(n):'—';
    const next=p.upcoming?.notes[0];
    $('cNext').textContent=next?noteName(next):'—';
    if(n&&state===1&&!scrubbing&&$('cGuide').value!=='recording')pluck(n,true);
   }
   if(inspect&&m.lead){
    const current=p.active||p.upcoming;
    showEvidence(current?.notes[0]);
    $('hearPitch').disabled=current?.notes.length!==1;
    const idx=score.notes.indexOf(current?.notes[0]);
    const [lo,hi]=limits();
    $('prevPitch').disabled=idx===0||score.notes[idx-1]?.[0]<lo;
    $('nextPitch').disabled=idx<0||idx===score.notes.length-1||score.notes[idx+1]?.[0]>=hi;
   }
   $('cPitch').textContent=!n?'Up next':notes.length===1?noteName(n,p.chord):chord(p.chord);
   $('cFret').textContent=!n?(inspect&&m.lead&&p.upcoming?.notes.length===1?noteName(p.upcoming.notes[0]):isWind?'Rest':chord(p.chord)):notes.length===1?
    stringNames[n[1]]+' · fret '+n[2]+(n[3]==='check'?' · unsure':n[3]?' · '+n[3]:''):
    [6,5,4,3,2,1].map(s=>notes.find(n=>n[1]===s)?.[2]??'×').join('  ');
  }
  lastBar=m.i;lastBeat=p.beat;lastGroup=p.group;
  const cursor=tab.querySelector('.active .cCursor');
  if(cursor)cursor.style.left=100*chart.x(m,time)+'%';
  if(!scrubbing)seek.value=time;
  if(refresh||changed||lastSecond!==Math.floor(time)){
   lastSecond=Math.floor(time);
   $('cTime').textContent=format(time);
   seek.setAttribute('aria-valuetext',format(time)+', '+score.parts[m.part][1]+(isWind?', '+$('cBar').textContent:', bar '+(m.i+1)));
   updateFilmLinks();
  }
 }
 // The tab follows the media clock in every state. Never advance by the
 // browser's elapsed time. Only an explicit request can preview a pending seek.
 function sendSeek(t){
  const target=abs(t);
  if(pending)pending.sent=performance.now();
  if(!media&&(state===-1||state===5||state===0)){
   player.cueVideoById({videoId:film.id,startSeconds:target,endSeconds:Math.ceil(abs(score.end)+1)});
  }else player.seekTo(target,true);
 }
 function jump(t,looping=false){
  ended=false;
  const [lo,hi]=limits();
  t=clamp(t,lo,hi-.02);
  if(!looping&&loopBar!==null&&chart.index(t)!==loopBar)setLoop(null);
  pending={t,sent:0};
  draw(t);
  if(ready)sendSeek(t);
  else if(!failed)status(media?'Cue selected · loading recording':'Cue selected · waiting for YouTube');
 }
 function readClock(){
  if(!ready||closed||scrubbing||failed||state===-1||state===5||state===3)return;
  const vt=player.getCurrentTime();
  if(!Number.isFinite(vt))return;
  const t=relative(vt);
  if(pending){
   // YouTube can report the previous frame for a few polls after a seek.
   if(Math.abs(vt-abs(pending.t))>.12&&performance.now()-pending.sent<1350)return;
   pending=null;
  }
  if(loopBar!==null){
   const from=chart.start(loopBar),to=chart.start(loopBar+1);
   if(state===1&&t>=to-.015&&t<to+.65){jump(from,true);return}
   if((state===1||state===2)&&(t<from-.15||t>=to+.65))setLoop(null);
  }
  if(t>=score.end-.015){
   if(!ended){
    ended=true;draw(score.end);
    if(state===1)player.pauseVideo();
    setPlay(false);status('End of song');
   }
   return;
  }
  if(t< -Math.max(1,shift+.2)&&base>0&&!local){
   if(state===1)jump(0);
   return;
  }
  if(state===0)return;
  if(ended&&state!==1)return;
  ended=false;
  if(t!==time)draw(t);
 }
 function poll(){
  if(closed||failed)return;
  readClock();
  frame=requestAnimationFrame(poll);
 }
 function onState(e){
  if(closed||failed)return;
  state=e.data;
  if(isBrown)showEvidence(chart.read(time).active?.notes[0]);
  setPlay(state===1||state===3);
  if(ended&&state!==1)return;
  if(state===1||state===2){waitForStart=false;clearTimeout(timer)}
  if(state===3&&!waitForStart)awaiting();
  if(state===-1&&ready&&!waitForStart&&autoplay)awaiting();
  if(state===1)status(tape||localAudio?'Following audio':'Following film',true);
  else if(state===3)status('Buffering…');
  else if(state===0){ended=true;status(local?'End of file':'End of song')}
  else if(state===2)status('Paused');
  else if(waitForStart)status('Loading…');
  else status('Press play');
  readClock();
 }
 function updateFilmLinks(){
  $('filmSource').href=url(time);
  if($('watchOriginal'))$('watchOriginal').href=url(time);
 }
 function unavailable(msg,restricted=false){
  if(closed||failed)return;
  ready=false;failed=true;clearTimeout(timer);cancelAnimationFrame(frame);
  $('cPlay').disabled=true;$('cLoop').disabled=true;
  status(msg);extras(true);
  if(source==='film'){
   try{player?.destroy()}catch{}
   const reason=restricted?'This film can only play on YouTube.':'Film unavailable in this player.';
   $('cScreen').innerHTML=poster+'<span>'+reason+'</span><div class="filmOptions"><button id="cTryAudio">'+icon('play')+'Play concert audio</button><a id="watchOriginal" target="_blank" rel="noopener">Watch on YouTube</a></div></div>';
   updateFilmLinks();
   $('cTryAudio').onclick=()=>showConcert(true,time,'tape');
  }
 }
 function awaiting(){
  waitForStart=true;clearTimeout(timer);status('Loading…');
  timer=setTimeout(()=>{if(!closed&&waitForStart&&!failed)status(source==='film'?'Film stalled · try concert audio':'Still loading…')},7500);
 }
 function playPause(){
  if(!ready||failed)return;
  if(state===1||state===3){player.pauseVideo();return}
  if(ended){jump(0);ended=false}
  awaiting();player.playVideo();
 }
 $('cPlay').onclick=playPause;
 $('cPrev').onclick=()=>jump(chart.start(Math.max(0,lastBar-1)));
 $('cNextBar').onclick=()=>jump(chart.start(Math.min(lastBar+1,chart.list.length-1)));
 $('cLoop').onclick=()=>{
  if(loopBar!==null){setLoop(null);return}
  setLoop(lastBar);jump(chart.start(lastBar),true);
 };
 section.onchange=()=>jump(cue(score.parts[+section.value][0]));
 tab.onclick=e=>{
  const b=e.target.closest('[data-time]');
  if(b){
   jump(+b.dataset.time);
   if(inspect&&state!==1&&state!==3&&b.classList.contains('cGroup'))previewNote();
   return;
  }
  const measure=e.target.closest('[data-bar]');
  if(!measure)return;
  const r=measure.getBoundingClientRect(),m=chart.list[+measure.dataset.bar];
  jump(Math.min(m.to-.001,chart.instant(m,(e.clientX-r.left)/r.width)));
 };
 seek.oninput=()=>{scrubbing=true;draw(+seek.value)};
 function commit(){if(scrubbing){scrubbing=false;jump(+seek.value)}}
 seek.onchange=seek.onblur=seek.onpointercancel=commit;
 $('filmSource').onclick=()=>{if(ready)player.pauseVideo()};
 $('resumeLesson').onclick=()=>modal.close();
 const nudge=$('cNudge');
 // Play, section, loop and speed are always in view. Other sources, timing and
 // review tools wait behind More, and stay open once someone has asked for them.
 function extras(show){
  window.concertMore=show;$('cExtras').hidden=!show;modal.classList.toggle('moreTools',show);
  $('cMore').setAttribute('aria-expanded',String(show));
  if(!show&&!nudge.hidden)expose(false);
 }
 $('cMore').onclick=()=>extras($('cExtras').hidden);
 extras(!!window.concertMore||local);
 function expose(show){
  nudge.hidden=!show;
  if(show&&$('cExtras').hidden)extras(true);
  if(!show)matcher?.hide();
  $('cTiming').setAttribute('aria-expanded',String(show));
  if(isBrown)$('matchTools').setAttribute('aria-expanded',String(show));
  if(show)nudge.scrollIntoView({block:'nearest'});
 }
 $('cTiming').onclick=()=>expose(nudge.hidden);
 function previewNote(){
  const p=chart.read(time),g=p.active||p.upcoming;
  if(!p.m.lead||g?.notes.length!==1)return;
  if(ready&&state===1)player.pauseVideo();
  pluck(g.notes[0],true);
 }
 function stepNote(dir){
  const p=chart.read(time),g=p.active||p.upcoming;
  const index=score.notes.indexOf(g?.notes[0]);
  const target=index<0?score.notes.findLast(n=>n[0]<time):score.notes[index+dir];
  if(!target)return;
  if(ready&&(state===1||state===3))player.pauseVideo();
  jump(target[0]);
  pluck(target,true);
 }
 function installMap(points){
  const vt=ready?player.getCurrentTime():null;
  alignment=SongClock.warp(points);base=0;shift=0;ended=false;
  displayShift();setLoop(null);limitClip();
  if(Number.isFinite(vt)&&state!==-1&&state!==5){
   pending=null;draw(relative(vt),true);
  }else jump(time);
  if(local)return true;
  profile.filmMatch={id:film.id,points:alignment.pairs};profile.filmOffset=0;
  return save();
 }
 if(inspect){
  $('hearPitch').onclick=previewNote;
  $('prevPitch').onclick=()=>stepNote(-1);
  $('nextPitch').onclick=()=>stepNote(1);
  $('jumpLead').onclick=()=>jump(isWind?(chart.list.find(m=>m.from>time&&m.lead)?.from??solo):solo);
 }
 if(isWind){
  for(const [id,label] of [['cPrev','Previous line'],['cNextBar','Next line'],['cLoop','Loop line']])$(id).setAttribute('aria-label',label);
  $('cLoop').querySelector('span').textContent='Loop line';
  WindReview.mount({media,chart,tabMarkup,score,now:()=>time,jump,halt,previewNote});
 }
 if(isBrown){
  $('matchTools').onclick=$('cTiming').onclick;
  matcher=FilmSync.setup({local,tape,file,
   getTime:()=>ready&&!failed&&[1,2].includes(state)?player.getCurrentTime():null,
   playing:()=>ready&&!failed&&state===1,
   rate:()=>media?.playbackRate??player?.getPlaybackRate?.()??1,
   current:()=>alignment.pairs,apply:installMap,freezeLoop:()=>setLoop(null)});
 }
 function displayShift(){
  $('cShift').value=shift;
  $('cOffset').textContent=(shift>0?'+':'')+shift.toFixed(1)+' s';
  $('cReset').disabled=shift===0;
 }
 function adjust(amount){
  const before=shift;
  shift=clamp(Math.round(amount*10)/10,-15,15);
  displayShift();limitClip();
  if(!ready||pending||state===-1||state===5){
   if(ready)jump(time);else pending={t:time,sent:0};
  }else draw(alignment.score(alignment.video(time)+before-shift),true);
  updateFilmLinks();
  if(source!=='film')return;
  profile.filmOffset=shift;
  if(!save())$('cSaved').textContent='This timing adjustment will last until you reload the page.';
 }
 $('cEarly').onclick=()=>adjust(shift-.1);
 $('cLate').onclick=()=>adjust(shift+.1);
 $('cReset').onclick=()=>adjust(0);
 $('cShift').oninput=()=>adjust(+$('cShift').value);
 function keys(e){
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,textarea'))return;
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();playPause()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();$(e.key==='ArrowLeft'?'cPrev':'cNextBar').click()}
  if(e.key.toLowerCase()==='l')$('cLoop').click();
 }
 function resize(){draw(time,true)}
 function halt(){if(ready&&!closed)player.pauseVideo()}
 modal.addEventListener('keydown',keys);
 window.addEventListener('resize',resize);
 window.addEventListener('pagehide',halt);
 closeFilm=()=>{
  closed=true;closeFilm=null;ready=false;matcher?.close();
  clearTimeout(timer);cancelAnimationFrame(frame);
  modal.removeEventListener('keydown',keys);
  window.removeEventListener('resize',resize);
  window.removeEventListener('pagehide',halt);
  try{player?.destroy()}catch{}
  if(objectURL)URL.revokeObjectURL(objectURL);
  modal.classList.toggle('concert',false);
 };
 displayShift();draw(time,true);
 if(media){
  if(tape||localAudio)for(const b of qa('.cRates button')){
   b.onclick=()=>{
    media.playbackRate=+b.dataset.tempo;
    qa('.cRates button').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
   };
  }
  // Native video and the external audience stream share the same chart.
  const emit=data=>onState({data});
  const play=()=>media.play().catch(()=>{if(!closed&&!failed)status('Press play in the recording')});
  player={
   getCurrentTime:()=>media.currentTime,
   seekTo:t=>{media.currentTime=t},
   playVideo:play,pauseVideo:()=>media.pause(),
   destroy(){media.pause();media.removeAttribute('src');media.load()}
  };
  media.onloadedmetadata=()=>{
   if(closed)return;
   if(local&&!isBrown&&!isWind&&media.duration>score.base+score.end)base=score.base;
   ready=true;$('cPlay').disabled=false;
   media.currentTime=abs(time)<media.duration?abs(time):0;
   if(isBrown&&local){expose(true);matcher.run()}
   pending=null;emit(media.paused?2:1);poll();
  };
  media.onplaying=()=>emit(1);
  media.onpause=()=>emit(2);
  media.onwaiting=()=>emit(3);
  media.onseeked=()=>emit(media.paused?2:1);
  media.onended=()=>emit(0);
  media.onerror=()=>unavailable(local?'Can’t read this file · try MP4 or MP3':'Stream unavailable · use a local file');
  if(local){objectURL=URL.createObjectURL(file);media.src=objectURL}
  if(autoplay)play();
  return;
 }
 timer=setTimeout(()=>{if(!closed&&!ready)status('Waiting for the film clock…')},7500);
 window.videoLesson.api().then(yt=>{
  if(closed)return;
  player=new yt.Player(el,{
   host:'https://www.youtube-nocookie.com',
   events:{
    onReady(e){
     if(closed||failed)return;
     clearTimeout(timer);ready=true;player=e.target;
     $('cPlay').disabled=false;
     state=player.getPlayerState();
     if(pending)sendSeek(pending.t);
     else if(!autoplay&&time>0&&(state===-1||state===5))jump(time);
     onState({data:state});
     if(autoplay&&state===-1)awaiting();
     poll();
    },
    onAutoplayBlocked(){if(!closed){clearTimeout(timer);waitForStart=false;setPlay(false);status('Press play in the film')}},
    onStateChange:onState,
    onError(e){unavailable('Manual tab',[101,150].includes(e.data))}
   }
  });
 }).catch(()=>{if(!closed){clearTimeout(timer);status('Manual tab · film clock unavailable')}});
}
$('liveFilm').onclick=$('film').onclick=()=>showConcert();
