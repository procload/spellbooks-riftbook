'use strict';
const request=new URLSearchParams(location.search);
const isBrown=request.get('song')==='brown-eyed-women';
const currentSong=isBrown?'brown':'deal';
const scoreData=isBrown?BROWN_SCORE:SCORE;
const songAudio=isBrown?'audio/bew/':'audio/';
if(isBrown){
 document.body.classList.add('bew');
 const film=BrownLesson.film;
 const live=document.getElementById('liveFilm');
 live.title='Watch the Grateful Dead at the '+film.venue;
 document.title='Brown-Eyed Women · Riftbook';
 document.querySelector('.ticket').innerHTML=film.venue.toUpperCase()+' <span>✦</span> '+film.ticket;
 document.querySelectorAll('h1').forEach(h=>h.innerHTML='Brown-Eyed<br>Women');
 document.getElementById('watch').setAttribute('aria-label','Brown-Eyed Women video lesson');
 document.querySelector('.record').setAttribute('aria-label','Brown-Eyed Women practice player');
 document.getElementById('lessonMode').textContent='Study tab';
 document.querySelector('.phraseHead h2').textContent='Study phrases';
 document.querySelector('.details>span').lastChild.textContent='E major';
 document.querySelector('.details>span:nth-child(2)').lastChild.textContent='100 BPM';
 document.getElementById('sources').firstChild.textContent=film.venue+' '+film.year+' ';
 document.getElementById('seek').max=scoreData.duration;
 document.querySelector('.scrub>span:last-child').textContent='0:58';
}
document.getElementById('trackAudio').src=songAudio+'study.mp3';
