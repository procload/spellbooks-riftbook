'use strict';
// The YouTube player exposes time, not PCM. A user can explicitly match a
// short speaker sample, mark a musical event, or use a local copy.
const FilmSync=(()=>{
 const html=(local,tape)=>`
 <section id="soundPanel" aria-label="Match the performance">
  <div class="syncIntro">
   <strong>${tape?'Concert recording':local?'Local file':'Match this film'}</strong>
   <span id="syncStatus" role="status"></span>
  </div>
  ${tape?'':`<div class="syncControls">
   <button id="listenMatch">${icon('lines')}<span id="listenText">${local?'Match file':'Listen for 8 seconds'}</span></button>
   <span>${local?'Riftbook compares the soundtrack with the April 25 show on this device.':'Play the film through speakers at 1×. Allow the mic for one short sample. No audio leaves your device.'}</span>
  </div>
  <div class="syncCue">
   <span>Mark a cue by ear</span>
   <select id="syncEvent" aria-label="Musical cue">
    <option value="0.920">Opening riff</option>
    <option value="102.527" selected>Solo I · first note</option>
    <option value="124.397">Solo II · first note</option>
    <option value="190.607">Bridge · B minor</option>
    <option value="301.215">Ending · F♯ minor</option>
   </select>
   <button id="stampNow">Set here</button>
   <button id="clearMap" hidden>Clear matches</button>
  </div>`}
 </section>`;
 function setup({local,tape,file,getTime,playing,rate,apply,current,freezeLoop}){
  let worker=null,ctx=null,stream=null,node=null,countdown=0,sequence=0,busy=false;
  function message(s){$('syncStatus').textContent=s}
  function refresh(){
   const points=current(),n=points.length;
   const title=tape?'Concert audio aligned':n>1?'Timing aligned':n===1?'One timing match':'Match film';
   $('matchLabel').textContent=title;
   $('matchTools').classList.toggle('aligned',!!n);
   if(!tape)$('clearMap').hidden=!n;
   if(!n)message(local?'Match your recording or mark a cue below.':'Timing is estimated. Match once near the solo, then again later to correct drift.');
   else if(n===1){
    const offset=points[0][1]-points[0][0];
    message('Offset '+(offset>=0?'+':'')+offset.toFixed(2)+' s. Match at least 20 seconds away to measure drift.');
   }
   else message(n+' timing points · '+(points.at(-1)[1]-points[0][1]-(points.at(-1)[0]-points[0][0])>=0?'+':'')+
     (points.at(-1)[1]-points[0][1]-(points.at(-1)[0]-points[0][0])).toFixed(2)+' s of drift across '+Math.round(points.at(-1)[0]-points[0][0])+' s.');
  }
  function release(){
   if(countdown)clearTimeout(countdown);
   countdown=0;
   if(node){node.port.onmessage=null;node.disconnect();node=null}
   stream?.getTracks().forEach(t=>t.stop());stream=null;
   if(ctx)ctx.close().catch(()=>{});ctx=null;
  }
  function stop(destroy=false){
   sequence++;release();worker?.terminate();worker=null;busy=false;
   if(destroy||tape)return;
   $('listenText').textContent=local?'Match file':'Listen for 8 seconds';
   $('stampNow').disabled=false;
  }
  function error(s){stop();message(s)}
  function accept(points,replace=false){
   if(!points.length){error('No clear match. Try a louder phrase or mark the first solo note by ear.');return}
   const [at,pos]=points[0],previous=replace?[]:current().filter(([x])=>Math.abs(x-at)>=20);
   const next=SongClock.robust(previous.concat(points));
   if(next.length!==previous.length+points.length||(!local&&Math.abs(at-pos)>24)){
    error('These cues disagree. Check the selected section or clear matches and try again.');return;
   }
   stop();const saved=apply(next);refresh();
   if(!saved)message('Matched for this session. Storage is unavailable.');
  }
  function compare(chunks,id,replace){
   if(id!==sequence)return;
   try{
    worker=new Worker('sound-match.js');
    worker.onerror=()=>{if(id===sequence)error('Matching is unavailable here. Mark a cue below.')};
    worker.onmessage=({data})=>{
     if(id!==sequence)return;
     if(data.error){error(data.error);return}
     if(data.points)accept(data.points,replace);
     else message('Comparing the recording · '+data.progress+' matches');
    };
    worker.postMessage({chunks},chunks.map(c=>c.pcm.buffer));
   }catch{error('Couldn’t start the matcher. Use a cue below.')}
  }
  async function matchFile(id){
   message('Reading the soundtrack on this device…');
   try{
    // A bounded offline decoder prevents long concert files from exhausting
    // phone memory. Longer recordings can still use the musical cues.
    if(file.size>220*1024*1024)throw Error('long');
    const data=await file.arrayBuffer();
    if(id!==sequence)return;
    const decoder=new OfflineAudioContext(1,8000,8000);
    const audio=await decoder.decodeAudioData(data);
    if(id!==sequence)return;
    const length=audio.duration,hz=audio.sampleRate,pcm=audio.getChannelData(0);
    const width=Math.min(length-.1,8);
    if(width<3.5)throw Error('short');
    const n=Math.min(19,Math.max(1,Math.floor(length/11))),chunks=[];
    for(let j=0;j<n;j++){
     const t=(length-width)*(j+.5)/n,lo=Math.round(t*hz);
     chunks.push({pcm:pcm.slice(lo,lo+Math.round(width*hz)),hz,t});
    }
    message('Comparing the soundtrack…');compare(chunks,id,true);
   }catch(e){
    if(id===sequence)error(e.message==='long'?'This file is too large to analyze here. Use a cue below.':'Couldn’t decode the soundtrack. Use a cue below.');
   }
  }
  async function listen(id){
   if(!playing()||rate()!==1){error('Start the film at normal speed, then tap Listen.');return}
   if(!navigator.mediaDevices?.getUserMedia){error('Microphone access is unavailable. Mark a cue by ear instead.');return}
   freezeLoop();
   message('Waiting for microphone access…');
   try{
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const active=ctx;
    await active.resume();
    if(id!==sequence)return;
    await active.audioWorklet.addModule('sample-worklet.js');
    if(id!==sequence)return;
    const mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
    if(id!==sequence){mic.getTracks().forEach(t=>t.stop());return}
    stream=mic;
    const hz=active.sampleRate,pcm=new Float32Array(hz*8),clock=[];
    let first=null,used=0,second=-1;
    node=new AudioWorkletNode(active,'rift-sample');
    node.port.onmessage=({data:{block,start}})=>{
     if(id!==sequence)return;
     if(first===null)first=start;
     if(!playing()||rate()!==1||Math.abs(start-first-used/hz)>.04){
      error('Playback changed. Keep the film playing at 1× while matching.');return;
     }
     const at=getTime();
     if(!Number.isFinite(at)){error('The film clock is unavailable.');return}
     // Estimate media time at the first input frame from the median of
     // clock observations, not from the wall clock at permission prompt.
     const estimate=at-(active.currentTime-first);
     if(clock.length&&Math.abs(estimate-clock[0])>.4){error('The film moved during matching. Try again without seeking.');return}
     clock.push(estimate);
     const n=Math.min(block.length,pcm.length-used);
     pcm.set(block.subarray(0,n),used);used+=n;
     const remain=Math.ceil((pcm.length-used)/hz);
     if(remain!==second){second=remain;message('Listening · '+remain+' seconds left')}
     if(used===pcm.length){
      release();message('Checking the recording…');clock.sort((a,b)=>a-b);
      compare([{pcm,hz,t:clock[Math.floor(clock.length/2)]}],id,false);
     }
    };
    active.createMediaStreamSource(mic).connect(node);
    // The worklet emits silence, never the microphone signal.
    node.connect(active.destination);
    countdown=setTimeout(()=>{if(id===sequence)error('No sound received. Try matching the first solo note by ear.')},12000);
   }catch(e){
    if(id===sequence)error('Couldn’t use the microphone. Mark a cue by ear or choose a local film.');
   }
  }
  function run(){
   if(busy){stop();refresh();return}
   busy=true;const id=++sequence;
   $('listenText').textContent='Cancel';$('stampNow').disabled=true;
   if(local)matchFile(id);else listen(id);
  }
  refresh();
  if(!tape){
   $('listenMatch').onclick=run;
   $('stampNow').onclick=()=>{
    const t=getTime();
    if(!Number.isFinite(t)){message('Play the film first, then pause at the chosen cue.');return}
    accept([[+$('syncEvent').value,t]]);
   };
   $('clearMap').onclick=()=>{stop();apply([]);refresh()};
  }
  function hide(){if(busy&&!local){stop();refresh()}}
  function stopIfHidden(){if(document.hidden)hide()}
  document.addEventListener('visibilitychange',stopIfHidden);
  return {run,hide,setStart:t=>accept([[0,t]],true),close(){stop(true);document.removeEventListener('visibilitychange',stopIfHidden)}};
 }
 return {html,setup};
})();
