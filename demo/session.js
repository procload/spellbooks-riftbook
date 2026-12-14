'use strict';
const escapeText=text=>String(text).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const VideoSession=(()=>{
 const C=Chapters, fmt=C.time;
 const initial=Array.isArray(profile.playlist)&&profile.playlist.length&&profile.playlist.every(C.valid)?profile.playlist:C.defaults;
 let route=C.timeline(initial),clips=route.cuts;
 const last=profile.watch||{};
 // A chapter named in the address wins over the one remembered in this browser.
 const asked=/^\d{1,2}$/.test(request.get('chapter')||'')?+request.get('chapter')-1:-1;
 // In a learner's own chapter order the number would point somewhere else, so it is left alone.
 // A learner's own chapter order, as opposed to the default one (even when saved again unchanged).
 const custom=list=>list.length!==C.defaults.length||list.some((v,i)=>C.key(v)!==C.key(C.defaults[i]));
 let own=custom(initial);
 const linked=!own&&asked>=0&&asked<clips.length;
 let idx=linked?asked:Math.max(0,clips.findIndex(v=>C.key(v)===last.key));
 let offset=!linked&&last.key===C.key(clips[idx])?clamp(Number(last.second)||0,0,clips[idx].length-.3):0;
 let auto=profile.advance!==false,repeat=false,ended=false;
 let player=null,ready=false,playing=false,wants=false,hasPlayed=false,timer=0,checker=0,loading=false,token=0,unavailable=false;
 let moving=false,moveWasPlaying=false,jumpTo=null,oldKey='',stamp=-1;
 const curr=()=>clips[idx], visible=()=>!$('watch').hidden;
 const focus=()=>curr().focus, bar=()=>C.phrases[focus()].bar;
 const savedDone=new Set(Array.isArray(profile.watched)?profile.watched:[]);
 function persist(){
  profile.watch=ended?{}:{key:C.key(curr()),second:Math.floor(offset)};
  profile.watched=[...savedDone].slice(-60);
  save();
 }
 function present(which){
  for(const id of ['cover','playerMount','offline'])$(id).hidden=id!==which;
 }
 function notice(msg=''){
  $('videoNotice').textContent=msg;$('videoNotice').hidden=!msg;
 }
 function controls(){
  let label=loading?'Cancel loading':playing||wants?'Pause video':'Play video';
  $('vplay').setAttribute('aria-label',label);
  $('vplay').innerHTML=icon(loading?'x':playing||wants?'pause':'play');
  $('watchStart').querySelector('span').textContent=loading?'Cancel':ended?'Replay lesson':offset>.2?'Resume':idx===0?'Play lesson':'Play chapter';
  $('watchStart').firstElementChild.outerHTML=icon(loading?'x':ended?'restart':'play');
  $('vprev').disabled=idx===0&&offset<1;
  $('vnext').disabled=idx===clips.length-1;
  $('auto').setAttribute('aria-checked',String(auto));
  selected($('vloop'),repeat);
  $('queue').classList.toggle('running',playing);
 }
 function queue(){
  $('queueMeta').textContent=clips.length+(clips.length===1?' chapter':' chapters');
  $('queue').innerHTML=clips.map((v,i)=>'<button class="cut" data-index="'+i+'"><span class="cutNum"></span><span class="cutDesc"><b>'+escapeText(v.title)+'</b><small>'+escapeText(v.channel)+'</small></span><span class="cutLen">'+fmt(v.length)+'</span></button>').join('');
  qa('.cut').forEach((btn,i)=>btn.onclick=()=>{
   if(i===idx&&!ended&&!unavailable){if(playing||wants)halt();else playCurrent();return}
   choose(i,0,true);
  });
  $('segments').innerHTML=clips.map(c=>'<span style="flex:'+c.length+'"><b></b></span>').join('');
  $('vscrub').max=route.total;$('vtotal').textContent=fmt(route.total);
 }
 function paint(){
  const c=curr();
  qa('.cut').forEach((btn,i)=>{
   const active=i===idx,done=savedDone.has(C.key(clips[i]));
   if(active)btn.setAttribute('aria-current','step');else btn.removeAttribute('aria-current');
   btn.classList.toggle('completed',done);
   btn.querySelector('.cutNum').innerHTML=active?icon('lines'):done?icon('check'):String(i+1).padStart(2,'0');
   btn.setAttribute('aria-label', 'Chapter '+(i+1)+', '+clips[i].title+' by '+clips[i].channel+', '+fmt(clips[i].length)+(done?', finished':''));
  });
  if(clips.length>6)$('queue').scrollTop=Math.max(0,$('queue').children[idx].offsetTop-90);
  $('sourceLink').href=C.url(c);
  $('sourceLink').title='Open '+c.work+' on YouTube at '+fmt(c.start);
  $('credit').textContent=c.channel;
  $('clipTimes').textContent=fmt(c.start)+'–'+fmt(c.end);
  $('playerMount').setAttribute('aria-label',c.channel+' · '+c.title);
  drawStudy();progress();controls();
 }
 function progress(){
  const t=curr().offset+offset;
  if(!moving){
   $('vscrub').value=t;
   $('vscrub').setAttribute('aria-valuetext',fmt(t)+' of '+fmt(route.total)+', '+curr().title);
   $('vcurrent').textContent=fmt(t);
   qa('#segments b').forEach((piece,i)=>piece.style.width=(i<idx?100:i>idx?0:offset*100/curr().length)+'%');
   $('vprev').disabled=idx===0&&offset<1;
  }
  const ts=Math.floor(offset/3);
  if(ts!==stamp||C.key(curr())!==oldKey){stamp=ts;oldKey=C.key(curr());persist()}
 }
 // Use one visible YouTube player. No video data, thumbnails or transcripts are stored here.
 function release(){
   token++;clearTimeout(timer);clearInterval(checker);
   const p=player;player=null;loading=playing=wants=ready=hasPlayed=false;
   try{p?.destroy()}catch{}
   $('playerMount').replaceChildren();present('cover');controls();
 }
 function halt(){
   if(loading||!ready&&player){release();notice();return}
   clearTimeout(timer);notice();wants=playing=false;
   try{if(ready)player.pauseVideo()}catch{}
   persist();controls();
 }
 function interrupt(){
  stopStudy();
  if(!visible())return;
  if(player||loading)release();
  persist();notice();
 }
 function ensureVisible(){
   const r=$('stage').getBoundingClientRect();
   if(Math.min(innerHeight,r.bottom)-Math.max(0,r.top)<r.height*.65)$('stage').scrollIntoView({block:'center',behavior:'instant'});
 }
 function fail(reason){
  release();unavailable=true;notice();
  const c=curr(),from=c.start+Math.floor(offset);
  $('offlineTitle').textContent=c.title;
  $('reason').textContent=reason+' Open at '+fmt(from)+' and return at '+fmt(c.end)+'.';
  $('direct').href=C.url(c,from);present('offline');
 }
 let apiPromise=null;
 function api(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(apiPromise)return apiPromise;
  apiPromise=new Promise((resolve,reject)=>{
   let script=document.createElement('script');
   let timeout=setTimeout(failed,7000);
   function failed(){clearTimeout(timeout);script.remove();apiPromise=null;reject(new Error('YouTube unavailable'))}
   window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);resolve(window.YT)};
   script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=failed;document.head.append(script);
  });
  return apiPromise;
 }
 function stalled(){
  if(!ready||!wants||hasPlayed||!player)return;
  const state=player.getPlayerState();
  if(state===1){onState({target:player,data:1});return}
  if(state===2){blocked();return}
  notice('YouTube is still loading. ');
  offerDirect();
 }
 function offerDirect(){
  const c=curr(),t=Math.floor(c.start+offset);
  const a=document.createElement('a');
  a.href=C.url(c,t);a.target='_blank';a.rel='noopener';
  a.textContent='Open on YouTube at '+fmt(t);a.onclick=halt;
  $('videoNotice').append(a);
 }
 function blocked(){
  clearTimeout(timer);
  loading=wants=playing=false;controls();
  notice('Press Play in the YouTube player to continue. ');offerDirect();
 }
 function onState(e){
   if(!visible()||e.target!==player||!ready)return;
   if(e.data===1){
     if(moving||modal.open){halt();return}
     stopStudy();clearTimeout(timer);hasPlayed=playing=wants=true;loading=false;controls();notice();
     player.getIframe().title=curr().title+' · '+curr().channel+' on YouTube';
     readClock();
   }else if(e.data===0&&hasPlayed&&!moving){
     finish();
   }else if(e.data===2&&hasPlayed&&!moving){
     const t=player.getCurrentTime();
     if(t>=curr().end-.2&&wants){finish();return}
     playing=wants=false;controls();persist();
   }
 }
 function readClock(){
  if(!ready||moving||!player)return;
  if(wants&&!hasPlayed&&player.getPlayerState()===1){
   onState({target:player,data:1});return
  }
  if(!playing)return;
  const c=curr(),t=player.getCurrentTime();
  if(!Number.isFinite(t)||t<=0)return;
  if(t>=c.end-.07){finish();return}
  if(t<c.start-2&&player.getPlayerState()===1){player.seekTo(c.start,true);return}
  offset=clamp(t-c.start,0,c.length);progress();
 }
 function finish(){
  if(!hasPlayed||!ready||moving)return;
  hasPlayed=false;playing=wants=false;offset=curr().length;
  savedDone.add(C.key(curr()));persist();
  if(repeat){choose(idx,0,true);return}
  if(idx===clips.length-1){
   ended=true;release();paint();
   notice('Lesson complete. Play the study below or replay the lesson.');
   return;
  }
  const playNext=auto&&!document.hidden,idxNext=idx+1;
  choose(idxNext,0,playNext);
  if(!playNext)notice('Up next · '+curr().title+' with '+curr().channel+'. Press Play when you’re ready.');
 }
 function spec(){
   const c=curr();
   return {videoId:c.id,startSeconds:c.start+Math.min(offset,c.length-.15),endSeconds:c.end};
 }
 function loadClip(){
   ensureVisible();notice();playing=hasPlayed=false;wants=true;loading=false;controls();
   clearTimeout(timer);timer=setTimeout(stalled,6800);
   player.loadVideoById(spec());
 }
 async function create(){
  const id=++token;
  loading=wants=true;controls();notice();present('cover');
  try{
    const yt=await api();if(id!==token||!visible())return;
    const c=curr(),slot=document.createElement('div');slot.id='ytTarget';
    $('playerMount').replaceChildren(slot);present('playerMount');
    ensureVisible();
    timer=setTimeout(()=>{if(id===token&&!ready)fail('The player didn’t connect here.')},9500);
    player=new yt.Player('ytTarget',{
     width:'100%',height:'100%',videoId:c.id,host:'https://www.youtube-nocookie.com',
     playerVars:{origin:location.origin,playsinline:1,controls:1,rel:0,enablejsapi:1,start:Math.floor(c.start+offset),end:c.end},
     events:{
      onReady:e=>{
       if(token!==id||e.target!==player)return;
       clearTimeout(timer);ready=true;loading=false;
       player.getIframe().title=curr().title+' · '+curr().channel+' on YouTube';
       checker=setInterval(readClock,125);
       if(!wants||document.hidden||!visible()||modal.open){halt();return}
       ensureVisible();controls();timer=setTimeout(stalled,6800);
       player.playVideo();
      },
      onStateChange:onState,
      onAutoplayBlocked:()=>{if(token===id)blocked()},
      onError:e=>{if(token!==id)return;fail([101,150].includes(e.data)?'This clip can’t play inline here.':'YouTube couldn’t play here.')}
     }
    });
   }catch{if(token===id)fail('The YouTube player didn’t load.')}
 }
 function playCurrent(){
  stopStudy();ensureVisible();notice();unavailable=false;
  if(ended){choose(0,0,true);return}
  if(offset>=curr().length-.1)offset=0;
  if(ready){
   wants=true;controls();
   if(hasPlayed){player.playVideo()}else loadClip();
  }else if(!loading)create();
 }
 function toggleVideo(){if(loading||playing||wants)halt();else playCurrent()}
 function choose(i,second=0,start=false){
   stopStudy();notice();ended=unavailable=false;
   clearTimeout(timer);
   if(!ready||!start)release();
   idx=clamp(i,0,clips.length-1);offset=clamp(second,0,curr().length-.15);
   hasPlayed=playing=wants=false;
   paint();persist();if(typeof syncAddress==='function')syncAddress();
   if(start){ensureVisible();if(ready)loadClip();else playCurrent()}
 }
 function jumpToTime(t,resume){
  const where=route.position(clamp(t,0,route.total));
  choose(where.i,where.second,resume);
 }
 $('watchStart').onclick=$('vplay').onclick=toggleVideo;
 $('retry').onclick=playCurrent;
 $('direct').onclick=()=>persist();
 $('sourceLink').onclick=()=>{halt();stopStudy()};
 $('vprev').onclick=()=>choose(offset>3?idx:idx-1,0,playing||wants);
 $('vnext').onclick=()=>choose(idx+1,0,playing||wants);
 $('vloop').onclick=()=>{repeat=!repeat;controls()};
 $('auto').onclick=()=>{auto=!auto;profile.advance=auto;save();controls()};
 const scrub=$('vscrub');
 function tip(t){
  const point=route.position(t),c=clips[point.i],el=$('vtip');
  el.hidden=false;el.style.left=clamp(t*100/route.total,18,82)+'%';el.textContent=fmt(t)+' · '+c.title;
 }
 function beginMove(){
  if(moving)return;
  moveWasPlaying=playing||wants;moving=true;halt();stopStudy();
 }
 function commit(){
  if(!moving)return;moving=false;$('vtip').hidden=true;
  if(jumpTo!==null)jumpToTime(jumpTo,moveWasPlaying);
  else if(moveWasPlaying)playCurrent();
  jumpTo=null;
 }
 scrub.onpointerdown=beginMove;
 scrub.oninput=()=>{
  beginMove();jumpTo=+scrub.value;tip(jumpTo);$('vcurrent').textContent=fmt(jumpTo);
  qa('#segments b').forEach((piece,i)=>piece.style.width=clamp((jumpTo-clips[i].offset)/clips[i].length,0,1)*100+'%');
 };
 scrub.onchange=scrub.onpointercancel=scrub.onblur=commit;
 window.addEventListener('pointerup',commit);
 scrub.onpointermove=e=>{if(moving||e.pointerType!=='mouse')return;const r=scrub.getBoundingClientRect();tip(clamp((e.clientX-r.left)/r.width,0,1)*route.total)};
 scrub.onpointerleave=()=>{if(!moving)$('vtip').hidden=true};
 document.addEventListener('keydown',e=>{
  if(!visible()||modal.open||e.altKey||e.metaKey||e.ctrlKey||e.target.matches('input,textarea,select')||e.target.isContentEditable)return;
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();toggleVideo()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();jumpToTime(curr().offset+offset+(e.key==='ArrowLeft'?-5:5),playing||wants)
  }
  if(e.key.toLowerCase()==='l')$('vloop').click()
 });
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&visible()){halt();stopStudy()}
 });
 window.addEventListener('pagehide',()=>{interrupt();persist()});
 // A separate synthesized practice take. The teacher pauses before a student plays.
 const take=new Audio();take.preload='metadata';take.setAttribute('playsinline','');
 let studyFrame=0,studyStart=0,studyEnd=0,studyMode='',studySeq=0,pluckTimer=0;
 const isTheory=()=>currentSong==='deal'&&curr().id==='m_IiyJu60-c'&&curr().start===215&&focus()===0;
 const pentatonic=[[0,3,2],[0,3,4],[0,2,2],[0,2,5],[0,1,2]];
 const caps=()=>qa('#chordLine button');
 function highlightChord(i){
  caps().forEach((b,n)=>b.classList.toggle('sounding',n===i));
 }
 function stopStudy(){
  studySeq++;cancelAnimationFrame(studyFrame);clearTimeout(pluckTimer);take.pause();
  if(!studyMode)return;
  studyMode='';highlightChord(-1);studyButton();
 }
 function studyButton(){
  const btn=$('slowLoop');
  btn.innerHTML=studyMode?icon('pause')+'Stop':isTheory()?icon('play')+'Compare endings':icon('loop')+'Loop at 75%';
  btn.setAttribute('aria-pressed',String(!!studyMode));
 }
 function startTake(first,count,repeating){
   halt();stopStudy();studyMode=repeating?'loop':'single';
   const serial=++studySeq;
   studyStart=bt(first);studyEnd=bt(first+count);studyButton();
   function tick(){
    if(serial!==studySeq)return;
    if(take.currentTime>=studyEnd-.025||take.ended){
      if(!repeating){stopStudy();return}
      take.currentTime=studyStart;if(take.paused)take.play().catch(()=>stopStudy());
    }
    highlightChord(atBar(take.currentTime)-bar());studyFrame=requestAnimationFrame(tick);
   }
   playTrack(take,'study',studyStart,.75,()=>serial===studySeq).then(tick).catch(()=>{if(serial===studySeq){stopStudy();notice('Practice audio unavailable. Try opening the tab.')}});
 }
 function compare(){
   halt();stopStudy();studyMode='compare';studyButton();
   const order=[3,1,2,3,0,null,3,1,2,3,4];
   let i=0;
   function next(){
    const n=order[i++];if(n===undefined){stopStudy();return}
    if(n!==null){highlightChord(n);pluck(pentatonic[n],true)}else highlightChord(-1);
    pluckTimer=setTimeout(next,i===5||i===11?970:355);
   }
   next();
 }
 function drawStudy(){
  const c=curr(),target=C.phrases[c.focus],start=target.bar,theory=isTheory();
  $('bridgeName').textContent=theory?'Two ways home':c.start===104&&c.id==='EMOfLGeErv8'&&focus()===0?'Hear the pull to F♯ minor':c.start===282&&c.id==='E9KvrpEmU2c'&&focus()===0?'Three notes, three chords':target.title;
  $('bridgeText').textContent=c.tip||target.cue;
  const line=$('chordLine');line.replaceChildren();
  line.setAttribute('aria-label',theory?'Five notes of A major pentatonic':'Practice bars '+(start+1)+' to '+(start+4));
  for(let j=0;j<(theory?5:4);j++){
    const n=start+j,b=bars[n],btn=document.createElement('button');
    const txt=theory?['A','B','C♯','E','F♯'][j]:[b[1],b[2]].filter(Boolean).map(chord).join('  ');
    const label=theory?['G2','G4','B2','B5','E2'][j].replace(/^(.)(\d+)$/,(m,s,f)=>(s==='E'?'High E':s)+' string<br>fret '+f):'Bar '+(n+1);
    btn.innerHTML='<small>'+label+'</small><b>'+txt+'</b>';
    btn.setAttribute('aria-label',theory?'Play '+txt+' on the '+label.replace('<br>',', '):'Hear bar '+(n+1)+', '+txt);
    btn.onclick=()=>{
     if(theory){halt();stopStudy();studyMode='note';highlightChord(j);pluck(pentatonic[j],true);pluckTimer=setTimeout(stopStudy,690)}
     else startTake(n,1,false);
    };
    line.append(btn);
  }
  studyButton();
 }
 $('slowLoop').onclick=()=>studyMode?stopStudy():isTheory()?compare():startTake(bar(),4,true);
 function leave(){
  if(!visible())return;
  $('planCard').hidden=true;
  interrupt();$('watch').hidden=true;$('studio').hidden=false;selected($('watchMode'),false);
 }
 // The navigation opens the tab plainly at this chapter's phrase. Only the
 // chapter's own Open tab button starts the slow loop, and the status line says so.
 function tab(slow=false){
  const first=bar(),from=curr().title;leave();resetPlayer();enterLesson();setView('tab');go(bt(first));
  if(slow===true){changeSpeed(.75);setLoop(true,[bt(first),bt(first+4)],from)}
  reflow();
  $('learn').scrollIntoView({block:'nearest'});
 }
 function practice(){
  const which=focus();
  if(window.transfer?.suggested())return window.transfer.begin();
  leave();resetPlayer();enterPractice(which,true);
 }
 // Back and forward return to the chapter the address names, in the default order only.
 function follow(q){
  if(own)return;
  const n=/^\d{1,2}$/.test(q.get('chapter')||'')?+q.get('chapter')-1:0;
  if(n!==idx&&n>=0&&n<clips.length)choose(n);
 }
 function show(){
  if(visible())return;
  pause();stopSamples();closeMenus();$('studio').hidden=true;$('watch').hidden=false;
  selected($('watchMode'),true);selected($('lessonMode'),false);selected($('practiceMode'),false);
  window.transfer?.refresh();controls();syncAddress();$('watchMode').scrollIntoView({block:'nearest'});
 }
 function credits(){
  openPanel('Chapter sources','Watch the full lessons',`
   <p>Chapters use the original YouTube player. Open any chapter directly on the creator’s channel below.</p>
   <div id="sourceList">${clips.map((c,i)=>'<a target="_blank" rel="noopener" href="'+C.url(c)+'"><span class="srcStep">'+(i+1)+'</span><span><b>'+escapeText(c.channel)+'</b><span>'+escapeText(c.work)+'</span><small>'+fmt(c.start)+'–'+fmt(c.end)+'</small></span>'+icon('link')+'</a>').join('')}</div>
   <p class="fine">${isBrown?'The concert film comes from '+BrownLesson.film.channel+' and shows the band at the '+BrownLesson.film.venue+' on '+BrownLesson.film.date+'. Amarguitar studies John Mayer’s 2016 performance with Dead &amp; Company. Marty Music demonstrates E major pentatonic. Riftbook’s practice loops are original studies.':'Marty Music’s segment teaches a scale concept. Riftbook applies it to “Deal.” The concert cue is approximate. The practice loops use synthesized instruments.'}</p>
   <p class="fine">Noncommercial study by Ryan Merrill at Spellbooks. No affiliation or endorsement is implied. Videos stream from YouTube, subject to the creators’ playback settings.</p>
   <div class="actions"><button class="cta" id="sourceFilm">${icon('film')}Concert film</button><button class="subBtn" id="musicNotes">Study credits</button></div>`);
  $('sourceFilm').onclick=()=>showConcert();
  $('musicNotes').onclick=showCredits;
 }
 function replace(list){
   const key=C.key(curr()),previous=offset;
   interrupt();profile.playlist=list;own=custom(list);route=C.timeline(list);clips=route.cuts;
   const restore=clips.findIndex(c=>C.key(c)===key);
   queue();choose(Math.max(0,restore),restore>=0?previous:0);return save();
 }
 $('showExercise').onclick=()=>{
  halt();$('bridge').scrollIntoView({block:'center'});$('slowLoop').focus({preventScroll:true});
 };
 $('goTab').onclick=()=>tab(true); $('watchMode').onclick=show;$('references').onclick=credits;
 queue();paint();
 return {api,leave,show,follow,interrupt,practice,tab,focus,credits,replace,get chapter(){return own?0:idx},get list(){return profile.playlist||C.defaults}};
})();
window.videoLesson=VideoSession;
