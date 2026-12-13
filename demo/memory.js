'use strict';
// The two studies have separate progress. The indices below pair six transferable skills.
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
  if(p.done?.includes(i))return a?.help?'guided':'independent';
  return 'new';
 }
 function plan(source,dest){
  const state=i=>status(source,i),here=i=>status(dest,i);
  const seen=deal.map((_,i)=>i).filter(i=>state(i)!=='new');
  const value=i=>({review:0,guided:1,ear:2,independent:3})[state(i)];
  seen.sort((a,b)=>value(a)-value(b)||(source.attempts?.[b]?.at||0)-(source.attempts?.[a]?.at||0));
  const available=seen.filter(i=>here(i)!=='independent');
  const root=available[0]??seen[0]??0;
  const ordered=[...new Set([root,...available, ...related[root],...seen,0,1,2,3,4,5])];
  const sequence=ordered.filter(i=>here(i)!=='independent').concat(ordered.filter(i=>here(i)==='independent')).slice(0,3);
  const level=state(root),assisted=['review','guided'].includes(level);
  const premise={review:'You missed the ear check',guided:'You used a hint',ear:'You picked the right take',independent:'You passed both checks without a hint'}[level];
  const from=premise?premise+' on “'+deal[root]+'” in Deal.':'';
  const needsHelp=here(root)==='review'||(assisted&&here(root)==='new');
  let message=from+' '+(needsHelp?'Start with two slow notes, then ':'Now ')+next[root]+'.';
  if(root!==sequence[0])message='You’ve already applied “'+deal[root]+'” here. Next, '+next[sequence[0]]+'.';
  if(sequence.every(i=>here(i)==='independent'))message='All six ear and fretboard checks are complete. Take another pass with just the backing track.';
  return {active:!!seen.length,root,level,assisted,sequence,from,message,first:sequence[0]};
 }
 return {read,keys,deal,fresh,skills,next,status,plan}
})();
if(typeof module==='object')module.exports=Memory;
