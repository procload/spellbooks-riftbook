'use strict';
// Each song keeps its own progress. A plan carries six listening skills forward.
const Memory=(()=>{
 const keys={deal:'riftbook.deal.sessions.v1',brown:'riftbook.brown.sessions.v1'};
 const deal=['The opening rake','The B7 bend','Walking down','The climb','Up the neck','Coming home'];
 const fresh=['Two ways home','Bend to the third','Walk into A','The five-note climb','Anticipate B','Slide back to E'];
 const skills=['Landing on the root','Bend accuracy','Passing notes','Pentatonic shapes','Changing positions','Resolving a phrase'];
 const next=['land on E over the second chord','bend F♯ a whole step to G♯','walk into A on the first beat','climb the E major pentatonic scale','reach B before the chord arrives','slide from D♯ into E'];
 const related=[[0,3,5],[1,0,4],[2,4,5],[3,0,4],[4,2,3],[5,2,0]];
 function read(id){
  try{const x=JSON.parse(localStorage.getItem(keys[id])||'{}');return x&&typeof x==='object'?x:{}}catch{return {}}
 }
 function status(p,i){
  const a=p.attempts?.[i];
  if(a?.review)return 'review';
  if(a?.needsFret)return 'guided';
  if(a?.earOnly)return 'ear';
  // A slower take the page chose is not a hint the learner asked for.
  if(p.done?.includes(i))return a?.help?'guided':a?.slow?'slow':'independent';
  return 'new';
 }
 // A three-phrase practice is finished once each of its phrases has been found since it began.
 // Found since a moment: a later miss on a phrase found earlier writes a new time, but is not a find.
 const foundSince=(dest,i,since)=>{const a=dest?.attempts?.[i];return !!dest?.done?.includes(i)&&!!a&&!a.review&&!a.needsFret&&(Number(a.at)||0)>=(Number(since)||0)};
 function planDone(dest){
  const pl=dest?.plan;
  // Once the three have been found the practice stays finished, whatever is missed afterwards.
  if(pl?.done===true&&Array.isArray(pl.sequence)&&pl.sequence.length>0)return true;
  return !!pl&&Array.isArray(pl.sequence)&&pl.sequence.length>0&&pl.sequence.every(i=>foundSince(dest,i,pl.at));
 }
 // The three phrases remembered in this song, while they are well formed.
 function kept(dest,count=6){
  const q=dest?.plan?.sequence;
  return Array.isArray(q)&&q.length===3&&new Set(q).size===3&&q.every(n=>Number.isInteger(n)&&n>=0&&n<count)?q:null;
 }
 function path(){return {name:'Deal',lines:deal,source:read('deal'),next,key:'E'}}
 function plan(source,dest,route={name:'Deal',lines:deal,next}){
  const state=i=>status(source,i),here=i=>status(dest,i);
  const seen=deal.map((_,i)=>i).filter(i=>state(i)!=='new');
  const value=i=>({review:0,guided:1,ear:2,independent:3})[state(i)];
  seen.sort((a,b)=>value(a)-value(b)||(source.attempts?.[b]?.at||0)-(source.attempts?.[a]?.at||0));
  const available=seen.filter(i=>here(i)!=='independent');
  const root=available[0]??seen[0]??0;
  const ordered=[...new Set([root,...available, ...related[root],...seen,0,1,2,3,4,5])];
  // Three phrases already under way stay the same three until they are found, whatever is found on the side.
  const underway=planDone(dest)?null:kept(dest);
  const sequence=underway||ordered.filter(i=>here(i)!=='independent').concat(ordered.filter(i=>here(i)==='independent')).slice(0,3);
  const met=i=>foundSince(dest,i,dest.plan?.at);
  const since=underway?sequence.filter(met).length:0,first=since?sequence.find(i=>!met(i)):sequence[0];
  const level=state(root),assisted=['review','guided'].includes(level);
  const where='“'+route.lines[root]+'” in '+route.name;
  const from={review:where+' is worth another listen.',guided:'You found '+where+' with a hint.',ear:'You heard the right take on '+where+'.',independent:'You found '+where+' by ear.'}[level]||'';
  const needsHelp=here(root)==='review'||(assisted&&here(root)==='new');
  let message=from+' '+(needsHelp?'Start with two slow notes, then ':'Now ')+route.next[root]+'.';
  if(root!==sequence[0])message='You’ve already applied “'+route.lines[root]+'” here. Next, '+route.next[sequence[0]]+'.';
  if(since)message='You have found '+since+' of the three phrases. Next, '+route.next[first]+'.';
  else if(sequence.every(i=>here(i)==='independent'))message='All six ear and fretboard checks are complete. Take another pass with just the backing track.';
  // Once the three phrases are found, say so and point at the next one still open in this song.
  const finished=planDone(dest),found=dest.done?.length||0,open=[0,1,2,3,4,5].find(i=>!dest.done?.includes(i));
  const nextOpen=finished&&open!==undefined?open:null;
  if(finished&&!sequence.every(i=>here(i)==='independent'))message='Three-phrase practice complete. '+found+' of 6 phrases found here.'+(nextOpen!==null?' Next, '+route.next[nextOpen]+'.':' Come back to any of them by ear alone when you like.');
  return {active:!!seen.length,root,level,assisted,sequence,from,message,first,finished,nextOpen};
 }
 // Six quiet dots: filled once a phrase is found, ringed once it has been tried.
 function dots(p,count=6){
  let out='';
  for(let i=0;i<count;i++){const s=status(p,i);out+='<i class="'+(p.done?.includes(i)?'found':s==='new'?'':'tried')+'"></i>'}
  return out;
 }
 // Someone who has not practised yet, or is part-way through the first steps, and has not closed them.
 function newcomer(p){
  const touched=[...(p.done||[]),...Object.keys(p.attempts||{})].map(Number);
  // Part-way through the first steps counts, until another phrase has been practised.
  return !p.path?.closed&&(!touched.length||(!!p.path?.started&&touched.every(i=>i===0)));
 }
 // The place a learner left, if the stored value still names a real phrase.
 function resume(p,count=6){
  const last=p.last;
  if(!last||!['tab','practice'].includes(last.view)||!Number.isInteger(last.phrase)||last.phrase<0||last.phrase>=count)return null;
  // A phrase already found in Practice is not a place to pick up: offer the next one still open.
  if(last.view==='practice'&&p.done?.includes(last.phrase)){
   for(let n=1;n<count;n++){const i=(last.phrase+n)%count;if(!p.done.includes(i))return {view:'practice',phrase:i}}
   return {view:'tab',phrase:last.phrase};
  }
  return {view:last.view,phrase:last.phrase};
 }
 // The query for a view and phrase. Watch is the plain address. A walkthrough is written as the tab.
 function address({song,view,phrase,make,rehearsal,plan,chapter}={}){
  const q=new URLSearchParams(),v=rehearsal&&view==='practice'?'tab':view;
  if(song)q.set('song',song);
  if(v==='tab'||v==='practice'){q.set('view',v);q.set('phrase',phrase+1)}
  else if(Number.isInteger(chapter)&&chapter>0)q.set('chapter',chapter+1);
  if(plan&&v==='practice')q.set('plan','1');
  if(make)q.set('make','1');
  const text=q.toString();
  return text?'?'+text:'';
 }
 // The view and phrase an address asks for, kept inside the song.
 function place(search,count=6){
  const q=new URLSearchParams(search),v=q.get('view'),n=parseInt(q.get('phrase'),10);
  return {view:v==='tab'||v==='practice'?v:'watch',phrase:Math.min(count-1,Math.max(0,(Number.isFinite(n)?n:1)-1))};
 }
 return {read,keys,deal,fresh,skills,next,status,plan,planDone,kept,path,dots,newcomer,resume,address,place}
})();
if(typeof module==='object')module.exports=Memory;
