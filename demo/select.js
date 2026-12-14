'use strict';
const request=new URLSearchParams(location.search);
const isBrown=request.get('song')==='brown-eyed-women';
const currentSong=isBrown?'brown':'deal';
// An address for a song we don't have still opens Deal, and says so.
if(request.has('song')&&!isBrown&&request.get('song')!=='deal')document.getElementById('noSong').hidden=false;
// Instructor and chapter editing tools appear only when asked for, or once someone has used them.
if(request.has('make'))document.body.classList.add('maker');
const scoreData=isBrown?BROWN_SCORE:SCORE;
const songAudio=isBrown?'audio/bew/':'audio/';
if(isBrown){
 document.body.classList.add('bew');
 const film=BrownLesson.film;
 const title='Brown-Eyed Women';
 const artist='Grateful Dead';
 const live=document.getElementById('liveFilm');
 live.title='Watch '+artist+' at '+film.venue;
 document.title=title+' · Riftbook';
 document.querySelector('.ticket').innerHTML=film.venue.toUpperCase()+' <span>✦</span> '+film.ticket;
 document.querySelectorAll('h1').forEach(h=>h.innerHTML='Brown-Eyed <br>Women');
 document.querySelectorAll('.byline,.artist').forEach(el=>el.textContent=artist);
 document.getElementById('watch').setAttribute('aria-label',title+' video lesson');
 document.querySelector('.record').setAttribute('aria-label',title+' practice player');
 document.querySelector('.phraseHead h2').textContent='Study phrases';
 document.querySelector('.details>span').lastChild.textContent='E major';
 document.querySelector('.details>span:nth-child(2)').lastChild.textContent='100 BPM';
 document.getElementById('sources').firstChild.textContent=film.venue+' '+film.year+' ';
 document.getElementById('seek').max=scoreData.duration;
 const seconds=Math.round(scoreData.duration);
 document.querySelector('.scrub>span:last-child').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}
