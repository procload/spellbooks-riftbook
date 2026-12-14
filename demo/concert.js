'use strict';
function showConcert(autoplay=true,where=$('watch').hidden?'study':'start',source='film',file=null,resume=null){
 const score=ConcertScores[currentSong],chart=concertChart(score);
 const key=isBrown?'E':'A';
 let showTab=resume?.showTab??(!isBrown&&where==='study'),target=null;
 const filmId=new URL(scoreData.map.sources[0].url).searchParams.get('v');
 const film=isBrown?{...BrownLesson.film,id:filmId}:{id:filmId,venue:'Rich Stadium',place:'Orchard Park, NY',date:'July 4, 1989',channel:'Grateful Dead'};
 const tape=source==='tape',local=source==='local';
 const archive=isBrown?'gd77-04-25.aud.goodbear.259.sbeok.shnf/gd77-04-25d1t11.mp3':
  'gd1989-07-04.141011.FOB.Schoeps.PCM.Mattes.Miller.Noel.t-flac1644/gd89-07-04.s1t10.mp3';
 const title=isBrown?'Brown-Eyed Women':'Deal';
 const back=$('watch').hidden?'Return to study':'Return to lesson';
 const cue=chart.start,solo=cue(chart.solo);
 function entry(){
  if(typeof where==='number')return where;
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
 let loopBar=null,pointA=null,pointB=null,scrubbing=false,pending=null,ended=false,failed=false;
 let lastBar=-1,lastGroup=-2,lastBeat=-2,lastSecond=-1,displayed=[],fretStart=0;
 const abs=t=>Math.max(0,base+alignment.video(t)+shift);
 const relative=vt=>alignment.score(vt-base-shift);
 const filmTime=t=>source==='film'?abs(t):Math.max(0,score.base+youtubeMap.video(t)+correction);
 const url=t=>'https://www.youtube.com/watch?v='+film.id+'&t='+Math.floor(filmTime(t))+'s';
 const src=new URL('https://www.youtube-nocookie.com/embed/'+film.id);
 src.search=new URLSearchParams({playsinline:1,rel:0,autoplay:autoplay?1:0,enablejsapi:1,
  origin:location.origin,start:Math.floor(abs(time))});
 const picker='<button id="cOpenFile" title="Open audio or video of this performance from your device">Local file</button><input type="file" hidden id="cFile" accept="audio/*,video/*">';
 const poster='<div class="cPoster"><span>'+film.venue+' · '+film.date+'</span><b>'+title+'</b>';
 const rates='<div class="cRates" role="group" aria-label="Recording speed">'+[.5,.75,1].map(v=>'<button data-tempo="'+v+'" aria-pressed="'+(v===1)+'">'+v+'×</button>').join('')+'</div>';
 const audioUI=poster+'<span>Audience recording · <a href="https://archive.org/details/'+archive.split('/')[0]+'" target="_blank" rel="noopener">Internet Archive '+icon('link')+'</a></span><audio id="cMedia" preload="metadata" src="https://archive.org/download/'+archive+'"></audio></div>';
 const localAudio=local&&file.type.startsWith('audio/');
 const fileUI=localAudio?poster+'<span>Local audio · on this device</span><audio id="cMedia" preload="metadata"></audio></div>':'<video controls playsinline id="cMedia"></video>';
 const parts=score.parts.map(([bar,name],i)=>'<option value="'+i+'">'+name+' · '+format(chart.start(bar))+'</option>').join('');
 openPanel('Grateful Dead · '+film.venue+' · '+film.date,title,`
 ${isBrown?`<button id="matchTools" aria-expanded="false" aria-controls="cNudge">${icon('lines')}<span id="matchLabel">Match film</span></button>`:''}
 <div class="concertGrid">
  <div class="cFilm"><div class="cCinema" id="cScreen">
   ${tape?audioUI:local?fileUI:`<iframe id="concertPlayer" title="${title} · Grateful Dead at ${film.venue}" src="${escapeText(src.href)}"
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    referrerpolicy="strict-origin-when-cross-origin"></iframe>`}
  </div>
 <div id="cRecovery" class="filmOptions" hidden>
  <button id="cRetry">Retry film</button>
  <button id="cTryAudio">${icon('play')}Play concert audio</button>
  <a id="watchOriginal" target="_blank" rel="noopener">Watch on YouTube</a>
 </div>
  </div>
  <div class="cInfo">
   <div class="cRow cNow">
    <div><span id="cMode"></span><strong id="cChord"></strong></div>
    <div id="cBeats" aria-hidden="true"></div>
    <div><span>Next</span><strong id="cNext"></strong></div>
   </div>
   <div id="cBoard" role="img"></div>
   <div class="cRow cFingering"><b id="cPitch"></b><span id="cFret"></span><button id="hearPitch">${icon('speaker')}Hear note</button></div>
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
  <div class="cChoices">
   <div class="cRow">
    <label id="mapLabel">${key} major
     <select id="cPosition" aria-label="Suggested position">
      <option value="4">Frets 4–8</option><option value="9" selected>Frets 9–13</option><option value="12">Frets 12–16</option>
     </select>
    </label>
    <select id="cDegree" aria-label="Target chord tone">
     <option value="0">Root</option><option value="1" selected>Third</option><option value="2">Fifth</option>
    </select>
    ${isBrown?'':'<button id="cView"></button>'}
   </div>
   <div class="cRow">${rates}<button id="cAB" aria-pressed="false">Set A</button><button id="cClear" hidden>Clear loop</button></div>
  </div>
  <div class="cMusic">
   <div id="cTab"></div>
   <div id="concertCredit"></div>
   <details id="cCompare">
    <summary>Compare the solos · ${score.compare.change}</summary>
    <div class="cRow">
     <span>${score.compare.prompt}</span>
     <button id="cFirst">Loop Solo I</button><button id="cSecond">Loop Solo II</button>
    </div>
   </details>
  </div>
 </div>
 <div class="cRow cBottom">
  <span id="cState" role="status">${source==='film'?'Connecting to YouTube…':'Loading…'}</span>
  <span id="cExtras" class="cExtras" hidden>
   <button id="cSwitch">${source==='film'?icon('speaker')+'Concert audio':icon('film')+'Concert film'}</button>
   ${picker}
   <button id="cTiming" aria-expanded="false" aria-controls="cNudge">${icon('metro')}Timing</button>
   <a id="filmSource" href="${url(time)}" target="_blank" rel="noopener">YouTube ${icon('link')}</a>
  </span>
  <button id="cMore" aria-expanded="false" aria-controls="cExtras">More${icon('down')}</button>
  <button id="resumeLesson">${back}</button>
 </div>
 <div id="cNudge" hidden>
  ${isBrown?FilmSync.html(local,tape):''}
  <div class="cRow cAdjust">
   <span>Move chart</span>
   <button id="cEarly" aria-label="Move chart earlier by a tenth of a second">−0.1 s</button>
   <output id="cOffset"></output>
   <button id="cLate" aria-label="Move chart later by a tenth of a second">+0.1 s</button>
   <button id="cReset">Reset</button>
  </div>
  <input type="range" id="cShift" aria-label="Timing offset in seconds" min="-15" max="15" step=".1">
  <p id="cSaved">If the chart changes before the band, move it later (+). ${source==='film'?'Timing is saved for this song in this browser.':'This adjustment lasts until you change recordings or close the player.'}</p>
  ${local?'<button id="cAnchor">Set the start of this song here</button>':''}
  <p>Video via ${film.channel}. Film cues are approximate. Local files stay on your device.</p>
 </div>`,true);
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
  if(pointA!==null&&(pointA<from||pointA>=to||pointB>to))setLoop(null);
 }
 let objectURL=null,waitForStart=false;
 function switchSource(next,play){
  showConcert(play,time,next,null,{showTab,loopBar,pointA,pointB,first:$('cPosition').value,degree:$('cDegree').value});
 }
 $('cSwitch').onclick=()=>switchSource(source==='film'?'tape':'film',source==='film');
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
 function status(msg,live=false){
  if(stage.textContent!==msg)stage.textContent=msg;
  stage.classList.toggle('linked',live);
 }
 function setLoop(bar,a=null,b=null){
  loopBar=bar;pointA=a;pointB=b;
  $('cLoop').setAttribute('aria-pressed',String(bar!==null));
  $('cAB').setAttribute('aria-pressed',String(b!==null));
  $('cAB').textContent=a===null?'Set A':b===null?'Set B':'A–B ↻';
  $('cClear').hidden=a===null;
  $('cClear').textContent='Clear '+(a===null?'':format(a))+(b===null?'':'–'+format(b));
 }
 function setPlay(active){
  const btn=$('cPlay');
  if(btn.dataset.playing===String(active))return;
  btn.dataset.playing=String(active);
  btn.setAttribute('aria-label',active?'Pause concert':'Play concert');
  btn.innerHTML=icon(active?'pause':'play');
 }
 function drawTab(i){
  const count=showTab?(tab.clientWidth<490?1:tab.clientWidth<750?2:3):(tab.clientWidth<520?2:4);
  const part=chart.list[i].part,first=score.parts[part][0];
  const start=first+Math.floor((i-first)/count)*count;
  const end=score.parts[part+1]?.[0]??chart.list.length;
  displayed=chart.list.slice(start,Math.min(end,start+count));
  tab.classList.toggle('changes',!showTab);
  tab.setAttribute('aria-label',showTab?'Interactive concert tab':'Timed chords and beats');
  tab.innerHTML=tabMarkup(displayed);
  const credit=showTab?scoreData.provenance:scoreData.map;
  if($('concertCredit').dataset.kind!==credit.kind){
   Provenance.render($('concertCredit'),credit);
   $('concertCredit').dataset.kind=credit.kind;
  }
  $('mapLabel').hidden=$('cDegree').hidden=showTab;
  if(!isBrown)$('cView').textContent=showTab?'Position map':chart.list[i].lead?'Lead tab':'Solo tab ↗';
  lastBar=-1;
 }
 function tabMarkup(measures){
  const names=['e','B','G','D','A','E'];
  const strings=(cls,fn)=>names.map((name,k)=>'<i class="'+cls+'" style="top:'+k*20+'%">'+fn(name)+'</i>').join('');
  const head='<div class="cLetters">'+strings('cLetter',x=>x)+'</div>';
  const bars=measures.map(m=>{
   const chords=m.changes.map(({t,ch},j)=>'<button data-time="'+t+'" class="cChange" style="left:'+j*50+'%" aria-label="Go to bar '+(m.i+1)+', '+chord(ch)+'">'+chord(ch)+'</button>').join('');
   const ticks=m.beats.map((t,k)=>'<button data-time="'+t+'" class="cTick" style="left:'+chart.x(m,t)*100+'%" aria-label="Bar '+(m.i+1)+', beat '+(k+1)+'">'+(k+1)+'</button>').join('');
   if(!showTab)return '<div class="cMeasure" data-bar="'+m.i+'">'+chords+'<small>'+(m.i+1)+'</small><i class="cCursor"></i>'+ticks+'</div>';
   const dots=m.groups.filter(g=>g.notes.length).map(({t,x,notes})=>{
    const label=notes.map(n=>stringNames[n[1]]+' '+n[2]+(n[3]?' '+n[3]:'')).join(', ');
    const frets=notes.map(n=>'<span style="top:'+(n[1]-1)*20+'%">'+n[2]+'</span>').join('');
    return '<button class="cGroup" aria-label="'+label+'" title="'+label+'" data-time="'+t+'" style="left:'+x*100+'%">'+frets+'</button>';
   }).join('');
   return '<div class="cMeasure" data-bar="'+m.i+'">'+chords+'<small>'+(m.i+1)+'</small><div class="cLines">'+strings('cLine',()=>'')+'<i class="cCursor"></i>'+dots+'</div>'+ticks+'</div>';
  });
  return (showTab?head:'')+bars.join('');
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
  if(showTab&&!m.lead){showTab=false;refresh=true}
  if(refresh||!displayed.includes(m))drawTab(m.i);
  const changed=lastBar!==m.i;
  if(changed){
   section.value=m.part;
   $('cBar').textContent='Bar '+(m.i+1);
   const [lo,hi]=limits();
   $('cPrev').disabled=m.i===0||m.from<=lo;
   $('cNextBar').disabled=m.i===chart.list.length-1||m.to>=hi;
   $('cMode').textContent=showTab?'Lead tab':'Now';
   $('cBeats').innerHTML='<i></i>'.repeat(m.beats.length);
   qa('.cMeasure',tab).forEach(b=>b.classList.toggle('active',+b.dataset.bar===m.i));
  }
  if(changed||lastBeat!==p.beat){
   $('cChord').textContent=chord(p.chord);
   $('cNext').textContent=p.next?chord(p.next.ch):'—';
   qa('#cBeats i').forEach((dot,i)=>dot.classList.toggle('hit',p.beat===i));
   qa('.cMeasure.active .cTick',tab).forEach((b,i)=>b.classList.toggle('hit',p.beat===i));
  }
  if(showTab&&(changed||lastGroup!==p.group)){
   qa('.cGroup',tab).forEach(b=>b.classList.toggle('hit',+b.dataset.time===p.active?.t));
   drawBoard(p.active,p.upcoming);
   target=p.active?.notes[0];
   $('hearPitch').disabled=!target;
   $('cPitch').textContent=target?noteName(target,p.chord):'Up next';
   $('cFret').textContent=target?stringNames[target[1]]+' · fret '+target[2]+(target[3]?' · '+target[3]:''):chord(p.chord);
  }else if(!showTab&&(changed||lastGroup!==p.group||lastBeat!==p.beat)){
   const dot=Positions.draw($('cBoard'),key,p.chord,+$('cPosition').value,+$('cDegree').value);
   target=[0,dot.string,dot.fret];
   $('hearPitch').disabled=false;
   $('cPitch').textContent='Try '+dot.name;
   $('cFret').textContent=stringNames[dot.string]+' · fret '+dot.fret;
  }
  lastBar=m.i;lastBeat=p.beat;lastGroup=p.group;
  const cursor=tab.querySelector('.active .cCursor');
  if(cursor)cursor.style.left=100*chart.x(m,time)+'%';
  if(!scrubbing)seek.value=time;
  if(refresh||changed||lastSecond!==Math.floor(time)){
   lastSecond=Math.floor(time);
   $('cTime').textContent=format(time);
   seek.setAttribute('aria-valuetext',format(time)+', '+score.parts[m.part][1]+', bar '+(m.i+1));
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
  if(!looping&&pointB!==null&&(t<pointA||t>=pointB))setLoop(null);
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
  if(loopBar!==null||pointB!==null){
   const from=pointA??chart.start(loopBar),to=pointB??chart.start(loopBar+1);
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
  setPlay(state===1||state===3);
  if(ended&&state!==1)return;
  if(state===1||state===2){waitForStart=false;clearTimeout(timer);$('cRecovery').hidden=true}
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
  status(msg);extras(true);syncRates(1);$('cAB').disabled=true;
  if(source==='film'){
   try{player?.destroy()}catch{}
   $('cScreen').innerHTML=poster+'<span>'+(restricted?'Embedding unavailable here.':'Film unavailable in this player.')+'</span></div>';
   $('cRecovery').hidden=false;
   if(isBrown)$('matchTools').hidden=true;
   updateFilmLinks();
  }
 }
 function stalled(){
  if(closed||failed)return;
  status('Film stalled · retry this cue or play concert audio');
  $('cRecovery').hidden=false;
 }
 $('cTryAudio').onclick=()=>switchSource('tape',true);
 $('cRetry').onclick=()=>switchSource('film',true);
 function awaiting(){
  waitForStart=true;clearTimeout(timer);status('Loading…');
  timer=setTimeout(()=>{
   if(closed||!waitForStart||failed)return;
   if(source==='film')stalled();else status('Still loading…');
  },7500);
 }
 function playPause(){
  if(!ready||failed)return;
  if(state===1||state===3){player.pauseVideo();return}
  if(ended){jump(0);ended=false}
  awaiting();player.playVideo();
 }
 $('cAB').onclick=()=>{
  if(pointB!==null){setLoop(null);return}
  if(pointA===null){setLoop(null,time);return}
  if(time<pointA+.5){status('Choose B at least half a second after A');return}
  setLoop(null,pointA,time);jump(pointA,true);
 };
 $('cClear').onclick=()=>setLoop(null);
 function comparePass(which){
  const start=score.compare.starts[which],a=chart.start(start),b=chart.start(start+score.compare.length);
  const [lo,hi]=limits();
  if(a<lo||b>hi||media&&Number.isFinite(media.duration)&&abs(b)>media.duration){
   status('That passage falls outside this clip');return;
  }
  setLoop(null,a,b);jump(a,true);
  if(ready&&state!==1&&state!==3){awaiting();player.playVideo()}
 }
 $('cFirst').onclick=()=>comparePass(0);
 $('cSecond').onclick=()=>comparePass(1);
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
   if(showTab&&state!==1&&state!==3&&b.classList.contains('cGroup')&&target)pluck(target,true);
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
 // sync tools wait behind More, and stay open once someone has asked for them.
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
 $('hearPitch').onclick=()=>{if(target)pluck(target,true)};
 $('cPosition').onchange=$('cDegree').onchange=()=>draw(time,true);
 if(!isBrown)$('cView').onclick=()=>{
  showTab=!showTab;
  if(showTab&&!chart.read(time).m.lead)jump(solo);
  draw(time,true);
 };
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
 if(resume){
  $('cPosition').value=resume.first;$('cDegree').value=resume.degree;
  setLoop(resume.loopBar,resume.pointA,resume.pointB);
 }
 displayShift();draw(time,true);
 function syncRates(rate){
  const available=media?null:player?.getAvailablePlaybackRates?.();
  for(const b of qa('.cRates button')){
   b.disabled=!ready||(!media&&(!available||!available.includes(+b.dataset.tempo)));
   b.setAttribute('aria-pressed',String(rate===+b.dataset.tempo));
  }
 }
 syncRates(1);
 for(const b of qa('.cRates button'))b.onclick=()=>{
  if(!ready)return;
  if(media)media.playbackRate=+b.dataset.tempo;
  else player.setPlaybackRate(+b.dataset.tempo);
 };
 if(media){
  media.onratechange=()=>{if(!closed)syncRates(media.playbackRate)};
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
   if(local&&!isBrown&&media.duration>score.base+score.end)base=score.base;
   ready=true;$('cPlay').disabled=false;syncRates(media.playbackRate);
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
 timer=setTimeout(()=>{if(!closed&&!ready)stalled()},7500);
 window.videoLesson.api().then(yt=>{
  if(closed)return;
  player=new yt.Player(el,{
   host:'https://www.youtube-nocookie.com',
   events:{
    onReady(e){
     if(closed||failed)return;
     clearTimeout(timer);ready=true;player=e.target;
     $('cPlay').disabled=false;
     syncRates(player.getPlaybackRate?.()??1);
     state=player.getPlayerState();
     if(pending)sendSeek(pending.t);
     else if(!autoplay&&time>0&&(state===-1||state===5))jump(time);
     onState({data:state});
     if(autoplay&&state===-1)awaiting();
     poll();
    },
    onAutoplayBlocked(){if(!closed&&!failed){clearTimeout(timer);waitForStart=false;setPlay(false);status('Press play in the film')}},
    onPlaybackRateChange(e){if(!closed&&!failed)syncRates(e.data)},
    onStateChange:onState,
    onError(e){unavailable('Film unavailable',[101,150].includes(e.data))}
   }
  });
 }).catch(()=>{unavailable('Film clock unavailable')});
}
$('liveFilm').onclick=$('film').onclick=()=>showConcert();
