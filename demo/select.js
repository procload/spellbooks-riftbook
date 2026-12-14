'use strict';
const request=new URLSearchParams(location.search);
const isBrown=request.get('song')==='brown-eyed-women';
const isWind=request.get('song')==='against-the-wind';
const currentSong=isWind?'wind':isBrown?'brown':'deal';
// An address for a song we don't have still opens Deal, and says so.
if(request.has('song')&&!isBrown&&!isWind&&request.get('song')!=='deal')document.getElementById('noSong').hidden=false;
// Instructor and chapter editing tools appear only when asked for, or once someone has used them.
if(request.has('make'))document.body.classList.add('maker');
const scoreData=isWind?vocalGuide(WIND_SCORE,WindLesson.sections):isBrown?BROWN_SCORE:SCORE;
const songAudio=isBrown?'audio/bew/':'audio/';
if(isBrown||isWind){
 document.body.classList.add(isWind?'wind':'bew');
 const film=(isWind?WindLesson:BrownLesson).film;
 const title=isWind?'Against the Wind':'Brown-Eyed Women';
 const artist=isWind?'Paul Hoffman':'Grateful Dead';
 const live=document.getElementById('liveFilm');
 live.title=(isWind?'Hear ':'Watch ')+artist+' at '+film.venue;
 document.title=title+' · Riftbook';
 document.querySelector('.ticket').innerHTML=film.venue.toUpperCase()+' <span>✦</span> '+film.ticket;
 document.querySelectorAll('h1').forEach(h=>h.innerHTML=isWind?'Against <br>the Wind':'Brown-Eyed <br>Women');
 document.querySelectorAll('.byline,.artist').forEach(el=>el.textContent=artist);
 document.getElementById('watch').setAttribute('aria-label',title+' video lesson');
 document.querySelector('.record').setAttribute('aria-label',title+' practice player');
 document.querySelector('.phraseHead h2').textContent=isWind?'Vocal phrases':'Study phrases';
 document.querySelector('.details>span').lastChild.textContent=isWind?'G major':'E major';
 document.querySelector('.details>span:nth-child(2)').lastChild.textContent=isWind?'≈113 BPM':'100 BPM';
 document.getElementById('sources').firstChild.textContent=film.venue+' '+film.year+' ';
 document.getElementById('seek').max=scoreData.duration;
 const seconds=Math.round(scoreData.duration);
 document.querySelector('.scrub>span:last-child').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 if(isWind){
  live.querySelector('i').dataset.icon='speaker';
  live.lastChild.textContent='Concert audio';
  const button=document.getElementById('film');
  button.setAttribute('aria-label','Concert audio');
  button.querySelector('span').lastChild.textContent='audio';
  document.getElementById('play').setAttribute('aria-label','Play melody');
  document.getElementById('seek').setAttribute('aria-label','Melody position');
  document.getElementById('barPrev').setAttribute('aria-label','Previous line');
  document.getElementById('barNext').setAttribute('aria-label','Next line');
 }
}
