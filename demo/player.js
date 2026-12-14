'use strict';
const audio=$('trackAudio'),clip=$('smallAudio'),narrow=matchMedia('(max-width: 620px)');
const mixes=isWind?{study:'Guitar + rhythm',guitar:'Guitar only',band:'Rhythm only'}:{study:'Full mix',guitar:'Solo guitar',band:'Backing only'};
const rates=[.5,.65,.75,.85,1];
let speed=1,mix='study',loop=false,mode='lesson',view='tab',pos=0,sel=0,frame=0,drag=false,rolling=false;
let page=-1,lastNote=-2,lastChord='',cached=[],lastWave=-1,infoTimer=0,loopBounds=null;
const groupStarts=[...new Set(notes.map(n=>n[0]))];
const seek=$('seek');
audio.src=recording("study");
let latestPlay=0;
function setPlayback(on){
 if(rolling===on)return;
 rolling=on;$('play').innerHTML=icon(on?'pause':'play');
 $('play').setAttribute('aria-label',(on?'Pause ':'Play ')+(isWind?'melody':'solo'));
}
function stopShort(){clip.pause();if(clip.readyState)clip.currentTime=0;qa('.sample.live').forEach(b=>{b.classList.remove('live');b.querySelector('.sampleIcon').innerHTML=icon('play')})}
function pause(){latestPlay++;audio.pause();setPlayback(false);cancelAnimationFrame(frame)}
function go(t){
 pos=clamp(t);
 if(audio.readyState||audio.src){try{audio.currentTime=pos}catch{}}
 if(mode==='lesson')updateSection(locate(pos));
 render();
}
async function play(){
 stopShort();if(mode==='practice'&&(pos<sections[sel].start||pos>=sections[sel].end-.015))go(sections[sel].start);if(pos>=D-.025)go(loop?range()[0]:0);
 const ver=++latestPlay;
 audio.playbackRate=speed;
 if(Math.abs(pos-audio.currentTime)>.02)audio.currentTime=pos;
 try{await audio.play()}catch(e){if(ver===latestPlay&&e.name!=='AbortError'){setPlayback(false);notify('Playback paused. Press play to try again.')}}
}
function toggle(){if(rolling||!audio.paused)pause();else play()}
function range(){return loopBounds||[sections[sel].start,sections[sel].end]}
function tick(){
 if(audio.paused||drag)return;
 pos=clamp(audio.currentTime);
 if(loop&&pos>=range()[1]-.014){pos=range()[0];audio.currentTime=pos}
 if(!loop&&mode==='practice'&&pos>=sections[sel].end-.013){pause();go(sections[sel].start);return}
 if(!loop&&mode==='lesson')updateSection(locate(pos));
 render();frame=requestAnimationFrame(tick);
}
audio.addEventListener('playing',()=>{setPlayback(true);cancelAnimationFrame(frame);tick()});
audio.addEventListener('pause',()=>{setPlayback(false);cancelAnimationFrame(frame)});
audio.addEventListener('loadedmetadata',()=>{if(Math.abs(audio.currentTime-pos)>.05)audio.currentTime=pos;audio.playbackRate=speed});
audio.addEventListener('ended',()=>{if(loop){go(range()[0]);play()}else if(mode==='practice')go(sections[sel].start);else{pos=D;render()}});
audio.addEventListener('error',()=>{pause();notify('The study audio could not load. Please reload this page.')});
$('play').onclick=toggle;
function changeMix(k,resume=true){
 const running=!audio.paused&&resume;pause();stopShort();mix=k;
 audio.src=recording(k);audio.load();audio.playbackRate=speed;audio.currentTime=pos;
 refreshMenus();if(running)play();
}
function changeSpeed(s){speed=s;audio.defaultPlaybackRate=s;audio.playbackRate=s;refreshMenus()}
function setLoop(yes,bounds=null){
 loop=yes;loopBounds=yes?bounds:null;
 selected($('loop'),yes);$('loop').title=yes?'Stop looping (L)':'Loop this phrase (L)';
 $('loop').setAttribute('aria-label',yes?'Stop looping':'Loop selected phrase');
 showCue();
}
function showCue(){
 const c=$('cuebar');c.replaceChildren();
 if(mix==='study'&&!loop&&!audio.muted){c.hidden=true;return}
 c.hidden=false;let s=[];
 if(audio.muted)s.push('Muted');
 if(mix!=='study')s.push(mixes[mix]);
 if(loop)s.push(loopBounds?(isWind?'Looping lines ':'Looping bars ')+(atBar(loopBounds[0])+1)+'–'+(atBar(loopBounds[1]-.01)+1):'Looping “'+sections[sel].title+'”');
 const label=document.createElement('span');label.textContent=s.join('   ·   ');c.append(label);
 const reset=document.createElement('button');reset.innerHTML=icon('restart')+' Reset player';reset.onclick=resetPlayer;c.append(reset);
}
function resetPlayer(){if(mix!=='study')changeMix('study');audio.muted=clip.muted=false;if(!audio.volume){audio.volume=clip.volume=1;$('level').value=1}setLoop(false);changeSpeed(1);volumeIcon()}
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
 $('progress').textContent=profile.done.length?profile.done.length+' / 6 practiced':'';
}
function cue(s=sel){
 $('lessonHeading').textContent=sections[s].title;
 $('lessonCue').textContent=profile.cues[s]||sections[s].cue;
 $('signed').textContent=profile.teacher?'With '+profile.teacher:'';$('signed').hidden=!profile.teacher;
}
function updateSection(n){
 if(sel===n)return;
 sel=n;cue();highlightList();showCue();
}
$('phraseList').innerHTML=sections.map((s,i)=>'<button class="phraseRow" data-index="'+i+'"><span class="rowSign"></span><span>'+s.title+'</span><small></small></button>').join('');
qa('.phraseRow').forEach((b,i)=>b.onclick=()=>{jumpSection(i);if(innerWidth<820){$(mode==='practice'?'practice':'learn').scrollIntoView({block:'nearest'})}});
function modePage(newMode){
 if(!$('watch').hidden)window.videoLesson?.leave();
 $('planCard').hidden=true;
 mode=newMode;lastWave=-1;
 selected($('lessonMode'),mode==='lesson');selected($('practiceMode'),mode==='practice');
 $('learn').hidden=mode!=='lesson';$('practice').hidden=mode!=='practice';
 highlightList();
}
function enterLesson(){stopShort();modePage('lesson');updateSection(locate(pos));cue();page=-1;render();showCue()}
$('lessonMode').onclick=()=>{if(!$('watch').hidden)window.videoLesson.tab();else if(mode!=='lesson')enterLesson()};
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
function menu(key){const v=$(key+'Pop'),opened=v.hidden;closeMenus();if(opened){v.hidden=false;$(key==='speed'?'rate':'mix').setAttribute('aria-expanded','true')}}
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
const pageWidth=()=>narrow.matches||isWind&&$('learn').clientWidth<750?1:2;
function changePage(dir){
 const n=pageWidth();let target=clamp((Math.floor(atBar(pos)/n)+dir)*n,0,bars.length-n);
 seekTo(bt(target));
}
$('barPrev').onclick=()=>changePage(-1);$('barNext').onclick=()=>changePage(1);
function setView(v){view=v;selected($('tabBtn'),v==='tab');selected($('neckBtn'),v==='neck');$('tabSurface').hidden=v!=='tab';$('neckSurface').hidden=v!=='neck';page=-1;render()}
$('tabBtn').onclick=()=>setView('tab');$('neckBtn').onclick=()=>setView('neck');
function drawTab(first,total){
 const area=$('tabSurface');
 area.replaceChildren();cached=[];
 const labels=document.createElement('div');labels.className='stringNames';
 labels.innerHTML=['e','B','G','D','A','E'].map(x=>'<span>'+x+'</span>').join('');area.append(labels);
 const staff=document.createElement('div');staff.className='staff';area.append(staff);
 for(let j=0;j<6;j++){const line=document.createElement('div');line.className='wire';line.style.top=(j*20)+'%';staff.append(line)}
 const tech={'bend +1':'½b','bend +2':'b','release':'r','hold':'~','hammer':'h','slide':'s','pull':'p','vibrato':'~'};
 for(let i=first;i<first+total;i++){
  const ix=i-first, a=bt(i),b=bt(i+1);
  const group=notes.filter(n=>n[0]>=a&&n[0]<b);
  const times=[...new Set(group.map(n=>n[0]))];
  const start=100*ix/total;
  const bar=document.createElement('div');bar.className='measure';bar.style.left=start+'%';bar.style.width=100/total+'%';
  staff.append(bar);
  for(let j=0;j<2;j++){
    const k=bars[i][j+1];if(!k)continue;
    const name=document.createElement('button');name.className='chord';name.style.left=j?'52%':'4%';name.textContent=isWind?'Line '+(i+1):chord(k);
    name.title='Go to '+name.textContent;name.onclick=()=>seekTo(a+(b-a)*j*.5);bar.append(name);
  }
  const px=staff.clientWidth/total;
  const margin=Math.max(.045,13/px), gap=Math.min((1-margin*2)/Math.max(1,times.length-1),Math.max(.068,Math.min(29/px,.13)));
  const columns=[];let prev=margin-gap;
  for(let k=0;k<times.length;k++){
   const place=(times[k]-a)/(b-a)*.76+.24*(k+.25)/(times.length-.4);
   const z=clamp(margin+place*(1-2*margin),prev+gap,1-margin-gap*(times.length-k-1));
   columns.push(z);prev=z
  }
  for(const n of group){
    const x=columns[times.indexOf(n[0])];const btn=document.createElement('button');
    btn.className='tabNote';btn.style.left=100*x+'%';btn.style.top=(n[1]-1)*20+'%';btn.textContent=n[2];
    if(n[3]==='check')btn.classList.add('uncertain');
    if(tech[n[3]]){const sup=document.createElement('sup');sup.textContent=tech[n[3]];btn.append(sup)}
    btn.setAttribute('aria-label',noteLabel(n));btn.title=noteLabel(n);btn.onclick=()=>touchNote(n);
    bar.append(btn);cached.push({t:n[0],end:n[5],x:(ix+x)/total,btn});
  }
 }
 const cursor=document.createElement('div');cursor.id='cursor';staff.append(cursor);
 const map=[{t:bt(first),x:.007},...cached,{t:bt(first+total),x:.997}];
 staff.onpointerdown=e=>{
  if(e.target.closest('button'))return;
  const {left,width}=staff.getBoundingClientRect();
  const x=clamp((e.clientX-left)/width,0,1);
  const best=map.reduce((q,p)=>Math.abs(p.x-x)<Math.abs(q.x-x)?p:q);
  seekTo(best.t)
 };
 area.map=map;
}
function placeCursor(){
 const map=$('tabSurface').map;if(!map)return;
 const j=Math.max(0,map.findLastIndex(n=>n.t<=pos+.00001)),n=map[j],v=map[j+1]||n;
 const f=clamp((pos-n.t)/(v.t-n.t||1),0,1);
 $('cursor').style.left=(100*(n.x+f*(v.x-n.x)))+'%';
 const time=map[j].t;
 for(const q of cached)q.btn.classList.toggle('sounding',q.t===time&&pos<(q.end??q.t+.6))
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
  head.textContent=(isWind?'Vocal melody':chord(cc))+(target?'   ·   '+(curr.length?'':'Next  ')+noteName(target,cc)+'   ·   '+stringNames[target[1]]+' string, fret '+target[2]:'');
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
 const count=pageWidth(),current=atBar(pos),first=Math.floor(current/count)*count;
 if(first!==page){
  page=first;lastNote=-2;$('barLabel').textContent=count===1?(isWind?'Line ':'Bar ')+(first+1):(isWind?'Lines ':'Bars ')+(first+1)+'–'+(first+2);
  $('barPrev').disabled=first===0;$('barNext').disabled=first+count>=bars.length;
  if(view==='tab')drawTab(first,count);else drawNeck(first,count)
 }
 if(view==='tab'){placeCursor();return}
 const id=groupStarts.findLastIndex(v=>v<=pos+.00001),b=bars[current];
 const state=isWind&&notes[id]&&pos>=notes[id][5]?'rest'+id:id;
 const cc=b[2]&&pos>=(b[0]+bt(current+1))/2?b[2]:b[1];
 if(state!==lastNote||cc!==lastChord){lastNote=state;lastChord=cc;$('neckSurface').show(id,cc)}
}
function reflow(){lastWave=-1;page=-1;render();if(mode==='practice')miniWaves()}
window.addEventListener('resize',reflow);document.fonts.ready.then(reflow);
document.addEventListener('keydown',e=>{
 if(!$('watch').hidden||$('modal').open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'){closeMenus();return}
 if(e.target.matches('input,select,textarea')||e.target.isContentEditable)return;
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();toggle()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  const t=e.key==='ArrowLeft'?groupStarts.findLast(t=>t<pos-.015)??0:groupStarts.find(t=>t>pos+.015)??D;
  e.preventDefault();seekTo(t)
 }
 if(e.key.toLowerCase()==='l')$('loop').click();
});
highlightList();refreshMenus();cue();render();
