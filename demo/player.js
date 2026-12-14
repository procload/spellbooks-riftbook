'use strict';
const audio=$('trackAudio'),clip=$('smallAudio'),narrow=matchMedia('(max-width: 620px)');
const mixes={study:'Full mix',guitar:'Solo guitar',band:'Backing only'};
const rates=[.5,.65,.75,.85,1];
let speed=1,mix='study',loop=false,mode='lesson',view='tab',pos=0,sel=0,frame=0,drag=false,rolling=false;
let page=-1,lastNote=-2,lastChord='',cached=[],lastWave=-1,infoTimer=0,loopBounds=null;
const groupStarts=[...new Set(notes.map(n=>n[0]))];
const seek=$('seek');
// Static hosts can return a complete 200 response to a range request. In
// Chromium that can pin currentTime to zero. Share one seekable object URL
// per small, first-party practice mix for the lifetime of this document.
const practiceTracks=new Map();
function warmTrack(name){
 if(portable)return;
 if(!practiceTracks.has(name)){
  const track={};
  track.ready=fetch(recording(name)).then(response=>{
   if(!response.ok)throw Error('Study track unavailable');
   return response.blob();
  }).then(blob=>{track.url=URL.createObjectURL(blob)})
    .catch(()=>practiceTracks.delete(name));
  practiceTracks.set(name,track);
 }
 return practiceTracks.get(name);
}
async function playTrack(media,name,start,rate,current){
 const track=warmTrack(name);
 function startAt(src,t){
  if(media.src!==src)media.src=src;
  media.defaultPlaybackRate=media.playbackRate=rate;
  if(Math.abs(t-media.currentTime)>.02)media.currentTime=t;
  return media.play();
 }
 // Start synchronously in the tap handler, even if the fetch is still pending.
 const src=track?.url||new URL(recording(name),location.href).href;
 await startAt(src,start);
 if(!track||src===track.url||!current()||media.paused)return;
 const ranges=media.seekable;
 if(ranges.length&&ranges.end(ranges.length-1)>start)return;
 // Some static hosts do not serve byte ranges. Do not let an unseekable
 // native stream reset a later phrase to zero while its local copy loads.
 if(start<=.05)return;
 media.pause();
 await track.ready;
 if(!current())return;
 if(!track.url)throw Error('This track is not seekable');
 await startAt(track.url,start);
}
let latestPlay=0,starting=0;
function followPlayback(){
 if(audio.paused||audio.dataset.track!==mix)return;
 setPlayback(true);cancelAnimationFrame(frame);tick();
}
// Native resume, e.g. a headset button. Initial play waits for the requested
// position to be seekable before following the media clock.
audio.addEventListener('playing',()=>{if(!starting)followPlayback()});
function setPlayback(on){
 if(rolling===on)return;
 rolling=on;$('play').innerHTML=icon(on?'pause':'play');
 $('play').setAttribute('aria-label',(on?'Pause ':'Play ')+'solo');
}
function stopShort(){clip.pause();if(clip.readyState)clip.currentTime=0;qa('.sample.live').forEach(b=>{b.classList.remove('live');b.querySelector('.sampleIcon').innerHTML=icon('play')})}
function pause(){latestPlay++;starting=0;audio.pause();setPlayback(false);cancelAnimationFrame(frame)}
function go(t,allowRestart=true){
 pos=clamp(t);
 if(audio.src&&audio.dataset.track===mix){
  try{audio.currentTime=pos}catch{}
  if(allowRestart&&!audio.paused&&Math.abs(audio.currentTime-pos)>.05)play();
 }
 if(mode==='lesson')updateSection(locate(pos));
 render();
}
async function play(){
 stopShort();if(mode==='practice'&&(pos<sections[sel].start||pos>=sections[sel].end-.015))go(sections[sel].start,false);if(pos>=D-.025)go(loop?range()[0]:0,false);
 const ver=++latestPlay;starting=ver;cancelAnimationFrame(frame);
 audio.dataset.track=mix;
 try{
  await playTrack(audio,mix,pos,speed,()=>ver===latestPlay);
  if(ver===latestPlay)followPlayback();
 }catch(e){if(ver===latestPlay&&e.name!=='AbortError'){setPlayback(false);notify('Playback paused. Press play to try again.')}}
 finally{if(starting===ver)starting=0}
}
function toggle(){if(rolling||!audio.paused)pause();else play()}
function range(){return loopBounds||[sections[sel].start,sections[sel].end]}
function tick(){
 if(audio.paused||drag)return;
 pos=clamp(audio.currentTime);
 if(loop&&pos>=range()[1]-.014){pos=range()[0];audio.currentTime=pos;window.firstSteps?.wrapped()}
 window.firstSteps?.tick();
 if(!loop&&mode==='practice'&&pos>=sections[sel].end-.013){pause();go(sections[sel].start);return}
 if(!loop&&mode==='lesson')updateSection(locate(pos));
 render();frame=requestAnimationFrame(tick);
}
audio.addEventListener('pause',()=>{if(audio.paused){setPlayback(false);cancelAnimationFrame(frame)}});
audio.addEventListener('ended',()=>{if(loop){go(range()[0],false);play()}else if(mode==='practice')go(sections[sel].start);else{pos=D;render()}});
audio.addEventListener('error',()=>{pause();notify('The study audio could not load. Please reload this page.')});
$('play').onclick=toggle;
function changeMix(k,resume=true){
 const running=!audio.paused&&resume;pause();stopShort();mix=k;
 warmTrack(k);
 refreshMenus();if(running)play();
}
function changeSpeed(s){speed=s;audio.defaultPlaybackRate=s;audio.playbackRate=s;refreshMenus()}
function setLoop(yes,bounds=null,source=''){
 loop=yes;loopBounds=yes?bounds:null;loopSource=yes?source:'';
 selected($('loop'),yes);$('loop').title=yes?'Stop looping (L)':'Loop this phrase (L)';
 $('loop').setAttribute('aria-label',yes?'Stop looping':'Loop selected phrase');
 showCue();markLoop();
}
// One line that is always there and always true: what is playing, how fast,
// and where a slow loop came from. It never appears or disappears.
let loopSource='';
function statusText(){
 const whole=isBrown?'The whole study':'The whole solo';
 const s=[loop?(loopBounds?'Bars '+(atBar(loopBounds[0])+1)+'–'+(atBar(loopBounds[1]-.01)+1):'“'+sections[sel].title+'”')+' on a loop':whole];
 s.push(speed===1?'full speed':Math.round(speed*100)+'% speed');
 if(mix!=='study')s.push(mixes[mix].toLowerCase());
 if(audio.muted||!audio.volume)s.push('muted');
 return s.join(' · ')+(loop&&loopSource?' · from “'+loopSource+'”':'');
}
function showCue(){
 const c=$('cuebar');c.hidden=false;
 if(!c.firstChild){
  const label=document.createElement('span');label.id='nowLine';c.append(label);
  const reset=document.createElement('button');reset.id='resetPlayer';reset.innerHTML=icon('restart')+' Reset player';reset.onclick=resetPlayer;c.append(reset);
 }
 // Written only when it changes, so a screen reader hears it once.
 const now=statusText();if($('nowLine').textContent!==now)$('nowLine').textContent=now;
 const plain=mix==='study'&&!loop&&speed===1&&!audio.muted&&audio.volume>0;
 $('resetPlayer').style.visibility=plain?'hidden':'visible';
}
function resetPlayer(){if(mix!=='study')changeMix('study');audio.muted=clip.muted=false;if(!audio.volume){audio.volume=clip.volume=1;$('level').value=1}loopSource='';setLoop(false);changeSpeed(1);volumeIcon()}
$('loop').onclick=()=>{if(mode==='practice'&&!loop&&(pos<sections[sel].start||pos>=sections[sel].end))go(sections[sel].start);setLoop(!loop)};
function jumpSection(i,autoplay=true){
 const ix=clamp(i,0,sections.length-1);
 if(mode==='practice'){enterPractice(ix);return}
 stopShort();if(loopBounds)setLoop(false);
 go(sections[ix].start);
 if(autoplay)play();
}
function stepSection(direction){
 if(direction<0&&pos-sections[sel].start>1.9&&mode==='lesson')jumpSection(sel,!audio.paused);
 else jumpSection((sel+direction+sections.length)%sections.length,!audio.paused)
}
$('prev').onclick=()=>stepSection(-1);$('next').onclick=()=>stepSection(1);
function highlightList(){
 qa('.phraseRow').forEach((b,i)=>{
  b.classList.toggle('chosen',i===sel);if(i===sel)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
  b.querySelector('.rowSign').innerHTML=icon(i===sel?'lines':profile.done.includes(i)?'check':'openPlay');
  b.querySelector('small').textContent=format(Math.round(sections[i].start));
  b.setAttribute('aria-label',(mode==='practice'?'Practice ':'Play ')+sections[i].title+(profile.done.includes(i)?', completed':''));
 });
 $('progress').textContent=profile.done.length?profile.done.length+' of 6 found':'';
 $('songDots').innerHTML=Memory.dots(profile,sections.length);
 $('songDots').setAttribute('aria-label',profile.done.length+' of '+sections.length+' phrases found');$('songDots').title=profile.done.length+' of '+sections.length+' phrases found';
}
function cue(s=sel){
 $('lessonHeading').textContent=sections[s].title;
 $('lessonCue').textContent=profile.cues[s]||sections[s].cue;
 $('signed').textContent=profile.teacher?'With '+profile.teacher:'';$('signed').hidden=!profile.teacher;
}
function updateSection(n){
 if(sel===n)return;
 sel=n;cue();highlightList();showCue();markLoop();syncAddress();
}
$('phraseList').innerHTML=sections.map((s,i)=>'<button class="phraseRow" data-index="'+i+'"><span class="rowSign"></span><span>'+s.title+'</span><small></small></button>').join('');
qa('.phraseRow').forEach((b,i)=>b.onclick=()=>{jumpSection(i);if(innerWidth<820){$(mode==='practice'?'practice':'learn').scrollIntoView({block:'nearest'})}});
// The address names the view and the phrase, so reload, back and bookmarks land
// where the learner was. The same place is remembered for the songbook.
let addressReady=false,lastView='watch',applying=false,rehearsing=false;
const currentView=()=>!$('watch').hidden?'watch':mode==='practice'?'practice':'tab';
function syncAddress(){
 if(!addressReady||applying)return;
 // A maker's walkthrough is never a place to return to: a reload must not turn it into scored practice.
 const v=rehearsing&&currentView()==='practice'?'tab':currentView();
 // A three-phrase practice stays in the address, so a reload keeps its place in the three.
 const planned=v==='practice'&&!!trial?.plan?.includes(sel);
 const url=location.pathname+Memory.address({song:request.get('song'),view:v,phrase:sel,make:request.has('make'),plan:planned,chapter:window.videoLesson?.chapter});
 try{
  if(v!==lastView)history.pushState(null,'',url);
  else if(url!==location.pathname+location.search)history.replaceState(null,'',url);
 }catch{}
 lastView=v;
 profile.last={view:v,phrase:sel};save();
}
function applyAddress(q=new URLSearchParams(location.search),history=false){
 const {view:v,phrase:n}=Memory.place(q,sections.length);
 applying=true;
 try{
  if(v==='practice'){
   if(!$('watch').hidden)window.videoLesson.leave();
   const kept=q.has('plan')&&window.transfer?.kept(n);
   enterPractice(n,true,false,kept||null);
  }
  else if(v==='tab'){if(!$('watch').hidden)window.videoLesson.leave();pause();enterLesson();setView('tab');go(sections[n].start)}
  else{if(history)window.videoLesson.follow(q);window.videoLesson.show()}
 }finally{applying=false}
 lastView=currentView();
}
window.addEventListener('popstate',()=>{if($('modal').open)$('modal').close();applyAddress(undefined,true)});
function modePage(newMode){
 if(!$('watch').hidden)window.videoLesson?.leave();
 $('planCard').hidden=true;
 mode=newMode;lastWave=-1;
 selected($('lessonMode'),mode==='lesson');selected($('practiceMode'),mode==='practice');
 $('learn').hidden=mode!=='lesson';$('practice').hidden=mode!=='practice';
 $('studio').classList.toggle('practising',mode==='practice');
 highlightList();syncAddress();
}
function enterLesson(){warmTrack(mix);stopShort();modePage('lesson');updateSection(locate(pos));cue();invalidate();render();showCue()}
$('lessonMode').onclick=()=>{if(!$('watch').hidden)window.videoLesson.tab(false);else if(mode!=='lesson')enterLesson()};
$('practiceMode').onclick=()=>{if(!$('watch').hidden)window.videoLesson.practice();else if(mode!=='practice')enterPractice(sel)};
$('try').onclick=()=>enterPractice(sel,true);
function seekTo(t){
 if(mode==='practice'&&(t<sections[sel].start||t>=sections[sel].end))enterLesson();
 if(loop&&(t<range()[0]||t>=range()[1]))setLoop(false);
 go(t)
}
let wasPlaying=false;
seek.onpointerdown=()=>{wasPlaying=!audio.paused;drag=true;pause();stopShort()};
seek.oninput=()=>{seekTo(+seek.value);bubble(+seek.value/D)};
function finishSeek(){if(!drag)return;drag=false;if(wasPlaying)play();$('bubble').hidden=true}
seek.onpointerup=seek.onpointercancel=finishSeek;window.addEventListener('pointerup',finishSeek);
seek.onblur=()=>{$('bubble').hidden=true};seek.onkeydown=()=>{$('bubble').hidden=true};
function bubble(f){const el=$('bubble');el.hidden=false;el.style.left=clamp(f*100,5,95)+'%';el.textContent=format(Math.round(D*f))}
seek.onpointermove=e=>{if(drag||e.pointerType==='mouse'){const r=seek.getBoundingClientRect();bubble(clamp((e.clientX-r.left)/r.width,0,1))}};
seek.onpointerleave=()=>{$('bubble').hidden=true};
function menu(key){
 const v=$(key+'Pop'),opened=v.hidden;closeMenus();
 if(!opened)return;
 v.classList.remove('below');v.hidden=false;$(key==='speed'?'rate':'mix').setAttribute('aria-expanded','true');
 // Open upward over the cover when it fits, otherwise downward, so no option is ever off screen.
 if(v.getBoundingClientRect().top<8)v.classList.add('below');
}
function closeMenus(){for(const id of ['speedPop','mixPop'])$(id).hidden=true;for(const id of ['rate','mix'])$(id).setAttribute('aria-expanded','false')}
$('rate').onclick=()=>menu('speed');$('mix').onclick=()=>menu('mix');
document.addEventListener('click',e=>{if(!e.target.closest('.popWrap'))closeMenus()});
function refreshMenus(){
 $('rateLabel').textContent=speed+'×';$('rate').setAttribute('aria-label','Playback speed '+speed+'×');
 qa('#speeds button').forEach((b,i)=>selected(b,rates[i]===speed));
 qa('#mixes button').forEach(b=>selected(b,b.dataset.mix===mix));showCue();
}
$('speeds').innerHTML=rates.map(s=>'<button>'+s+'×'+icon('check')+'</button>').join('');
qa('#speeds button').forEach((b,i)=>b.onclick=()=>{changeSpeed(rates[i]);closeMenus();$('rate').focus()});
$('mixes').innerHTML=Object.entries(mixes).map(([k,v])=>'<button data-mix="'+k+'">'+v+icon('check')+'</button>').join('');
qa('#mixes button').forEach(b=>b.onclick=()=>{changeMix(b.dataset.mix);closeMenus();$('mix').focus()});
function volumeIcon(){const muted=audio.muted||!audio.volume;$('mix').innerHTML=$('mute').innerHTML=icon(muted?'mute':'speaker');$('mute').setAttribute('aria-label',muted?'Unmute':'Mute');showCue()}
$('mute').onclick=()=>{audio.muted=clip.muted=!audio.muted;if(!audio.volume){audio.muted=clip.muted=false;audio.volume=clip.volume=1;$('level').value=1}volumeIcon()};
$('level').oninput=e=>{audio.volume=clip.volume=+e.target.value;audio.muted=clip.muted=+e.target.value===0;volumeIcon()};
const noteLabel=n=>stringNames[n[1]]+' string, fret '+n[2]+(n[3]?' · '+n[3]:'')+' · '+noteName(n,bars[atBar(n[0])][1]);
function touchNote(n){
 const running=!audio.paused;seekTo(n[0]);
 if(!running)pluck(n);
 const info=$('noteInfo');info.hidden=false;info.textContent=noteLabel(n);clearTimeout(infoTimer);infoTimer=setTimeout(()=>info.hidden=true,2050)
}
let ac;
function pluck(n,watchExercise=false){
 try{
 const Context=window.AudioContext||window.webkitAudioContext;ac=ac||new Context();ac.resume();
 const t=ac.currentTime+.005,p=tuning[n[1]]+n[2];
 const freq=440*Math.pow(2,(p-69)/12);
 for(const [h,g] of [[1,.22],[2,.095],[3,.04],[4,.02]]){
 const o=ac.createOscillator(),v=ac.createGain();o.type='sine';o.frequency.setValueAtTime(h*freq,t);
 if(n[4])o.frequency.exponentialRampToValueAtTime(h*freq*Math.pow(2,(n[4]-n[2])/12),t+.18);
 v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.007);v.gain.exponentialRampToValueAtTime(.0001,t+1/h);
 o.connect(v);v.connect(ac.destination);if(watchExercise||!audio.muted){v.gain.cancelScheduledValues(t);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g*(watchExercise?1:audio.volume)+.0001,t+.006);v.gain.exponentialRampToValueAtTime(.0001,t+1/h);o.start(t);o.stop(t+1.05)}}
 }catch{}
}
// The tab is one strip that glides under the playhead, so the next bars are
// always in view. Each bar is as wide as its notes need. With reduced motion
// the strip steps a bar at a time and the playhead does the moving.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let strip=null,lastBar=-1,lastAt=-2;
function invalidate(){page=-1;strip=null;lastBar=-1}
function stepBar(dir){
 const now=atBar(pos);
 seekTo(bt(clamp(dir<0&&pos-bt(now)>.4?now:now+dir,0,bars.length-1)));
}
$('barPrev').onclick=()=>stepBar(-1);$('barNext').onclick=()=>stepBar(1);
function setView(v){view=v;selected($('tabBtn'),v==='tab');selected($('neckBtn'),v==='neck');$('tabSurface').hidden=v!=='tab';$('neckSurface').hidden=v!=='neck';invalidate();render()}
$('tabBtn').onclick=()=>setView('tab');$('neckBtn').onclick=()=>setView('neck');
function drawTab(){
 const area=$('tabSurface');
 area.replaceChildren();cached=[];strip=null;
 const labels=document.createElement('div');labels.className='stringNames';
 labels.innerHTML=['e','B','G','D','A','E'].map(x=>'<span>'+x+'</span>').join('');area.append(labels);
 const staff=document.createElement('div');staff.className='staff';area.append(staff);
 const view=staff.clientWidth;if(!view)return;
 for(let j=0;j<6;j++){const line=document.createElement('div');line.className='wire';line.style.top=(j*20)+'%';staff.append(line)}
 const reel=document.createElement('div');reel.className='reel';staff.append(reel);
 const roll=document.createElement('div');roll.className='roll';reel.append(roll);
 const tech={'bend +1':'½b','bend +2':'b','release':'r','hold':'~','hammer':'h','slide':'s','pull':'p','vibrato':'~'};
 const groups=bars.map((_,i)=>notes.filter(n=>n[0]>=bt(i)&&n[0]<bt(i+1)));
 const beats=groups.map(g=>[...new Set(g.map(n=>n[0]))]);
 // About four bars across a desktop and two on a phone, never tighter than the digits allow.
 const step=view<430?23:26,want=(view<430?2:view<640?3:4);
 const natural=beats.map(b=>Math.max(92,28+b.length*step));
 const scale=Math.max(1,view/want/(natural.reduce((a,b)=>a+b,0)/natural.length));
 const left=[];let total=0;
 const map=[];
 bars.forEach((bar,i)=>{
  const a=bt(i),b=bt(i+1),px=natural[i]*scale,times=beats[i];
  left.push(total);
  const el=document.createElement('div');el.className='measure';el.dataset.bar=i;el.style.left=total+'px';el.style.width=px+'px';roll.append(el);
  for(let j=0;j<2;j++){
    const k=bar[j+1];if(!k)continue;
    const name=document.createElement('button');name.className='chord';name.style.left=j?'52%':'4%';name.textContent=chord(k);
    name.title='Go to '+name.textContent;name.onclick=()=>seekTo(a+(b-a)*j*.5);el.append(name);
  }
  const margin=Math.max(.045,13/px), gap=Math.min((1-margin*2)/Math.max(1,times.length-1),Math.max(.068,Math.min((step+3)/px,.16)));
  const columns=[];let prev=margin-gap;
  for(let k=0;k<times.length;k++){
   const place=(times[k]-a)/(b-a)*.76+.24*(k+.25)/(times.length-.4);
   const z=clamp(margin+place*(1-2*margin),prev+gap,1-margin-gap*(times.length-k-1));
   columns.push(z);prev=z
  }
  map.push({t:a,x:total+px*.007});
  times.forEach((time,k)=>map.push({t:time,x:total+px*columns[k]}));
  for(const n of groups[i]){
    const x=columns[times.indexOf(n[0])];const btn=document.createElement('button');
    btn.className='tabNote';btn.style.left=100*x+'%';btn.style.top=(n[1]-1)*20+'%';btn.textContent=n[2];
    if(tech[n[3]]){const sup=document.createElement('sup');sup.textContent=tech[n[3]];btn.append(sup)}
    btn.setAttribute('aria-label',noteLabel(n));btn.title=noteLabel(n);btn.onclick=()=>touchNote(n);
    el.append(btn);cached.push({t:n[0],end:n[5],x:total+px*x,y:(n[1]-1)/5,btn,n});
  }
  total+=px;
 });
 map.push({t:D,x:total-1});map.sort((a,b)=>a.t-b.t||a.x-b.x);
 roll.style.width=total+'px';
 const cursor=document.createElement('div');cursor.id='cursor';staff.append(cursor);
 strip={view,total,left,map,roll,cursor,offset:0,height:staff.clientHeight};
 // A tap within a finger's width of a fret number counts as that number. Anywhere else moves the playhead.
 staff.onpointerdown=e=>{
  if(e.target.closest('button'))return;
  const box=staff.getBoundingClientRect(),x=e.clientX-box.left+strip.offset,y=e.clientY-box.top;
  let near=null,best=16;
  for(const q of cached){const d=Math.hypot(q.x-x,q.y*box.height-y);if(d<best){best=d;near=q}}
  if(near){touchNote(near.n);return}
  seekTo(map.reduce((q,p)=>Math.abs(p.x-x)<Math.abs(q.x-x)?p:q).t)
 };
 markLoop();lastAt=-2;
}
function xAt(time){
 const map=strip.map,j=Math.max(0,map.findLastIndex(n=>n.t<=time+.00001)),n=map[j],v=map[j+1]||n;
 return {x:n.x+clamp((time-n.t)/(v.t-n.t||1),0,1)*(v.x-n.x),at:n.t};
}
function markLoop(){
 if(!strip)return;
 const [a,b]=loop?range():[1,0];
 for(const el of strip.roll.children)el.classList.toggle('looped',bt(+el.dataset.bar)>=a-.001&&bt(+el.dataset.bar)<b-.001);
}
function placeCursor(){
 const s=strip;if(!s)return;
 const {x,at}=xAt(pos),max=Math.max(0,s.total-s.view),lead=s.view*.22;
 let target=s.offset;
 if(calm.matches){target=s.left[atBar(pos)]-10;if(x-target>s.view*.92)target=x-s.view*.5}
 else if(rolling)target=x-lead;
 else if(x-s.offset<s.view*.06||x-s.offset>s.view*.86)target=x-lead;
 target=clamp(target,0,max);
 const d=target-s.offset;
 s.offset=rolling&&!calm.matches&&Math.abs(d)>.5&&Math.abs(d)<s.view*1.5?s.offset+d*.14:target;
 s.roll.classList.toggle('gliding',rolling);
 s.roll.style.transform='translate3d('+(-s.offset).toFixed(1)+'px,0,0)';
 s.cursor.style.left=(x-s.offset).toFixed(1)+'px';
 const key=at+'|'+(pos<at+.6);
 if(key===lastAt)return;lastAt=key;
 for(const q of cached)q.btn.classList.toggle('sounding',q.t===at&&pos<(q.end??q.t+.6))
}
function drawNeck(first,count){
 const area=$('neckSurface');area.replaceChildren();
 const block=notes.filter(n=>n[0]>=bt(first)&&n[0]<bt(first+count)),frets=block.map(n=>n[2]).filter(Boolean);
 const lo=frets.length?Math.min(...frets):1,hi=frets.length?Math.max(...frets):1,num=Math.max(hi-lo+2,narrow.matches?6:9);
 const begin=clamp(Math.floor((hi+lo-num)/2)+1,1,23-num);
 const head=document.createElement('div');head.id='neckInfo';area.append(head);
 const neck=document.createElement('div');neck.className='neck';area.append(neck);
 const xFor=f=>f===0?0:100*(f-begin+.5)/num;
 for(let i=0;i<=num;i++){
  const f=i+begin;
  const bar=document.createElement('div');bar.className='frets';bar.style.left=(i/num)*100+'%';neck.append(bar);
  if(i<num){
    const lab=document.createElement('span');lab.className='fretNum';lab.textContent=f;lab.style.left=xFor(f)+'%';neck.append(lab);
    if([3,5,7,9,12,15,17,19,21].includes(f))for(const p of f===12?[30,70]:[50]){
      const dot=document.createElement('div');dot.className='inlay';dot.style.top=p+'%';dot.style.left=xFor(f)+'%';neck.append(dot)}
  }
 }
 for(let i=0;i<6;i++){
  const s=document.createElement('div');s.style.top=(i*20)+'%';s.className='neckString';s.style.height=(1+i*.36)+'px';
  s.innerHTML='<span>'+['e','B','G','D','A','E'][i]+'</span>';neck.append(s)
 }
 const dots=document.createElement('div');dots.id='dots';neck.append(dots);
 area.show=function(id,cc){
  const curr=notes.filter(n=>n[0]===groupStarts[id]&&n[0]>=bt(first)&&pos<(n[5]??n[0]+.85));
  const nxt=notes.filter(n=>n[0]===groupStarts[id+1]&&n[0]<bt(first+count));
  const target=curr[0]||nxt[0];
  head.textContent=chord(cc)+(target?'   ·   '+(curr.length?'':'Next  ')+noteName(target,cc)+'   ·   '+stringNames[target[1]]+' string, fret '+target[2]:'');
  dots.replaceChildren();
  for(const n of [...nxt,...curr]){
    if(nxt.includes(n)&&curr.some(b=>b[1]===n[1]&&b[2]===n[2]))continue;
    const b=document.createElement('button');b.className='marker'+(curr.includes(n)?' now':'');
    b.setAttribute('aria-label',noteLabel(n));b.style.left=xFor(n[2])+'%';b.style.top=(n[1]-1)*20+'%';b.textContent=n[2];b.onclick=()=>touchNote(n);dots.append(b);
  }
 };
}
function render(){
 const t=pos>=D-.012?Math.round(D):pos;
 if(seek.value!==String(pos))seek.value=pos;
 const time=format(t);
 if($('elapsed').textContent!==time){$('elapsed').textContent=time;seek.setAttribute('aria-valuetext',time+' of '+format(Math.round(D)))}
 const pix=Math.round(pos/D*$('wave').clientWidth);
 if(lastWave!==pix){lastWave=pix;makeWave($('wave'),scoreData.wave,pos/D)}
 if(mode==='practice')return;
 const current=atBar(pos);
 if(current!==lastBar){
  lastBar=current;$('barLabel').textContent='Bar '+(current+1)+' of '+bars.length;
  $('barPrev').disabled=pos<=.01;$('barNext').disabled=current>=bars.length-1;
 }
 // Nothing to draw while the tab is out of sight or has no width, such as during Watch.
 if(view==='tab'){if(!strip&&$('tabSurface').clientWidth>60)drawTab();placeCursor();return}
 const count=narrow.matches?1:2,first=Math.floor(current/count)*count;
 if(first!==page){page=first;lastNote=-2;drawNeck(first,count)}
 const id=groupStarts.findLastIndex(v=>v<=pos+.00001),b=bars[current];
 const cc=b[2]&&pos>=(b[0]+bt(current+1))/2?b[2]:b[1];
 if(id!==lastNote||cc!==lastChord){lastNote=id;lastChord=cc;$('neckSurface').show(id,cc)}
}
function reflow(){lastWave=-1;invalidate();render();if(mode==='practice')miniWaves()}
window.addEventListener('resize',reflow);document.fonts.ready.then(reflow);
document.addEventListener('keydown',e=>{
 if(!$('watch').hidden||$('modal').open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){closeMenus();return}
 if(e.target.matches('input,select,textarea')||e.target.isContentEditable)return;
 if(mode==='practice'){
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();$('practice').querySelector('.sample')?.click()}
  return
 }
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggle()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  const t=e.key==='ArrowLeft'?groupStarts.findLast(t=>t<pos-.015)??0:groupStarts.find(t=>t>pos+.015)??D;
  e.preventDefault();seekTo(t)
 }
 if(e.key.toLowerCase()==='l')$('loop').click();
});
highlightList();refreshMenus();cue();render();
