'use strict';
const byId=id=>document.getElementById(id);
const melody=vocalGuide(WIND_SCORE,WindLesson.sections);
const songs={
 deal:{name:'Deal',url:'lesson.html?song=deal',track:'audio/study.mp3',wave:SCORE.wave,full:SCORE.duration,lines:Memory.deal,duration:SCORE.bars[8][0]},
 brown:{name:'Brown-Eyed Women',url:'lesson.html?song=brown-eyed-women',track:'audio/bew/study.mp3',wave:BROWN_SCORE.wave,full:BROWN_SCORE.duration,lines:Memory.fresh,duration:BROWN_SCORE.bars[8][0]},
 wind:{name:'Against the Wind',url:'lesson.html?song=against-the-wind',get track(){return melody.recording('preview')},
  wave:melody.previewWave,lines:WindLesson.sections.map(s=>s.title),duration:melody.previewEnd,full:melody.previewEnd}
};
const preview=byId('previewAudio');
let now=null,anim=0;
const ids=Object.keys(songs),btn=id=>document.querySelector('[data-song="'+id+'"]');
const glyph=playing=>'<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">'+(playing?'<path d="M5 4h5v16H5zm9 0h5v16h-5z"/>':'<path d="M6 3.8Q6 2.4 7.4 3.2L21 11.2Q22.2 12 21 12.8L7.4 20.8Q6 21.6 6 20.2Z"/>')+'</svg>';
function waveform(id,ratio=0){
 const c=byId(id+'Wave'),box=c.getBoundingClientRect(),w=box.width,h=box.height;
 const scale=Math.min(window.devicePixelRatio||1,2),ctx=c.getContext('2d');
 c.width=w*scale;c.height=h*scale;ctx.scale(scale,scale);
 const count=Math.floor(w/3.7),song=songs[id],series=song.wave.slice(0,Math.floor(song.wave.length*song.duration/song.full));
 for(let i=0;i<count;i++){
  const a=series[Math.floor(i*series.length/count)]/100,len=3+(h-6)*a**1.65;
  ctx.fillStyle=i/count<ratio?'#b54a26':id==='brown'?'#476675':id==='wind'?'#95623c':'#5e745d';
  ctx.beginPath();ctx.roundRect(w*i/count,(h-len)/2,2.3,len,1.15);ctx.fill();
 }
}
function drawButtons(){
 for(const id of ids){
  const b=btn(id),label=(now===id?'Stop preview of ':'Preview ')+songs[id].name+' study';
  b.innerHTML=glyph(now===id);b.setAttribute('aria-label',label);b.title=label;
  b.closest('.strip').classList.toggle('previewing',now===id);
  waveform(id);
 }
}
function silence(){cancelAnimationFrame(anim);preview.pause();now=null;drawButtons()}
function tick(){
 if(!now)return;
 const frac=preview.currentTime/songs[now].duration;
 if(frac>=1){silence();return}
 waveform(now,frac);anim=requestAnimationFrame(tick)
}
function listen(id){
 if(now===id){silence();return}
 silence();now=id;drawButtons();
 preview.src=songs[id].track;preview.currentTime=0;
 preview.play().then(()=>{if(now===id)tick()}).catch(e=>{
  if(e.name!=='AbortError'){silence();byId('toast').hidden=false;byId('toast').textContent='Audio unavailable. Try the player inside the lesson.';setTimeout(()=>byId('toast').hidden=true,3500)}
 });
}
for(const id of ids)btn(id).onclick=()=>listen(id);
window.addEventListener('resize',drawButtons);
preview.onended=silence;
window.addEventListener('pagehide',silence);
document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
function sync(){
 const practiced=id=>songs[id].lines.some((_,i)=>Memory.status(Memory.read(id),i)!=='new');
 const dest=practiced('brown')||practiced('wind')?'wind':'brown';
 const route=Memory.path(dest),p=Memory.plan(route.source,Memory.read(dest),route);
 const n=ids.reduce((sum,id)=>sum+(Memory.read(id).done?.length||0),0);
 const total=ids.reduce((sum,id)=>sum+songs[id].lines.length,0);
 byId('countLabel').textContent=ids.length+' songs'+(n?' · '+n+' of '+total+' phrases found':'');
 const link=byId('nextAction');
 byId('carryTitle').textContent=p.active?'From '+route.name+' to '+songs[dest].name:'From one song to the next';
 const fresh=!Memory.read('deal').path?.closed;
 byId('carryBody').textContent=p.active?p.message:fresh?'New here? Take the first phrase of “Deal” in four small steps: hear it, loop it slowly, check it by ear, find it on the neck. What you find carries into the next song.':'Try an ear check in “Deal.” Use the same skill in “Brown-Eyed Women” and follow the voice in “Against the Wind.”';
 link.textContent=p.active?'Practice three phrases':fresh?'Start with the first phrase':'Try the ear check';
 link.href=p.active?songs[dest].url+'&plan=1':fresh?songs.deal.url:songs.deal.url+'&practice=0';
 for(const id of ids){
  const state=Memory.read(id);
  const album=btn(id).closest('.album'),poster=album.querySelector('.poster'),last=state.last;
  const begun=state.watch?.second||state.watched?.length||state.playlist?.length||state.done?.length||Object.keys(state.attempts||{}).length;
  const resume=last&&['tab','practice'].includes(last.view)&&songs[id].lines[last.phrase];
  const label=document.createElement('span');label.textContent=resume?'Pick up at '+resume:begun?'Continue lesson':'Open lesson';album.querySelector('.openBook').replaceChildren(label);
  poster.href=songs[id].url+(resume?'&view='+last.view+'&phrase='+(last.phrase+1):'');
  poster.setAttribute('aria-label',(resume?'Pick up '+songs[id].name+' at '+resume:'Open '+songs[id].name));
  let row=album.querySelector('.dots');
  if(!row){row=document.createElement('span');row.className='dots';row.setAttribute('role','img');album.querySelector('.jacket').append(row)}
  const found=state.done?.length||0;
  row.innerHTML=Memory.dots(state,songs[id].lines.length);row.hidden=!begun;
  row.setAttribute('aria-label',found+' of '+songs[id].lines.length+' phrases found');
 }
 drawButtons();
}
window.addEventListener('pageshow',sync);window.addEventListener('storage',sync);sync();
const box=byId('modal');
function panel(title,html){
 silence();byId('dialogBody').innerHTML='<h2 id="dialogTitle">'+title+'</h2>'+html;box.showModal()
}
byId('dismiss').onclick=()=>box.close();
box.onclick=e=>{if(e.target===box){let b=box.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)box.close()}};
byId('help').onclick=()=>panel('Three songs, six shared skills',`
<p>Choose a cover for video chapters, a playable tab and an ear check for each phrase. The small play buttons preview the synthesized practice tracks.</p>
<h3>How the next lesson adapts</h3>
<p>Try an ear check in Deal. If you need a hint, Brown-Eyed Women opens practice with a slower version of that skill in a new key. Find it by ear and you’ll hear a longer phrase. Practice history shows what carries over.</p>
<p>Riftbook uses your answers. Match film optionally listens to eight seconds of speaker audio on this device. Progress and chapter edits stay in this browser.</p>
<h3>Recording notes</h3><p>Each lesson credits its teachers and links to the original YouTube videos. The Brown-Eyed Women tab is an original exercise over the changes. The Deal tab reconstructs the Buffalo solo. Against the Wind follows the estimated vocal melody from Paul Hoffman’s Ardmore performance.</p>`);
byId('historyBtn').onclick=()=>{
 const labels=Words.status;
 const list=ids.map(id=>{
  const s=songs[id],p=Memory.read(id);
  return '<section class="historyList"><h3>'+s.name+' <small>'+(p.done?.length||0)+' / '+s.lines.length+'</small></h3>'+s.lines.map((line,i)=>{
   const status=Memory.status(p,i);
   return '<a href="'+s.url+'&practice='+i+'"><span>'+line+'</span><small class="state-'+status+'">'+labels[status]+'</small></a>'
  }).join('')+'</section>'
 }).join('');
 panel('Practice history','<p>Each phrase has an ear check and a fretboard question. Pick one to practice it again.</p>'+list+'<p class="fine">Saved in this browser. Use the lesson guide inside each song to reset its progress.</p>');
};
