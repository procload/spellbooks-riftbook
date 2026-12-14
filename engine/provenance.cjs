'use strict';
// Shared by the standalone player and the public songbook. A local draft may
// omit attribution. Released tabs and maps must carry a complete record.
const Provenance=(()=>{
 const kinds={
  exercise:'Original exercise',adaptation:'Adapted study',
  transcription:'Transcribed by ear',map:'Position map'
 };
 const text=v=>typeof v==='string'&&v.trim().length>0;
 function validate(record){
  if(!record||!Object.hasOwn(kinds,record.kind)||!text(record.writtenBy)||!text(record.description))
   throw Error('Missing or invalid provenance');
  const {sources,informedBy,kind,checked}=record;
  if(!Array.isArray(sources)||!sources.length||!Array.isArray(informedBy)||
    (kind==='adaptation'&&!informedBy.length))throw Error('Missing provenance sources');
  for(const ref of [...sources,...informedBy]){
   if(!text(ref?.name)||!text(ref.url)||!URL.canParse(ref.url)||new URL(ref.url).protocol!=='https:')
    throw Error('Expected a named HTTPS source');
  }
  if(kind==='transcription'||checked!=null){
   const date=checked?.date;
   if(!text(checked?.by)||!text(date)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
     new Date(date).toISOString().slice(0,10)!==date)throw Error('Expected a named checker and date');
  }
  return record;
 }
 function line(r){
  const check=r.checked?'Checked by '+r.checked.by+' · '+r.checked.date:r.kind==='map'?'Suggested fingering':'No performance check recorded';
  return [kinds[r.kind]+' by '+r.writtenBy,r.informedBy[0]?.name??r.sources[0].name,check].join(' · ');
 }
 // What a learner sees closed: what kind of tab this is, who wrote it, what it follows
 // and whether it has been checked. The fuller sentence about the check is inside.
 function headline(r){
  const head=[kinds[r.kind]+' by '+r.writtenBy,r.informedBy[0]?.name??r.sources[0].name];
  if(r.checked)head.push('Checked by '+r.checked.by+' · '+r.checked.date);
  else if(r.kind==='map')head.push('Suggested fingering');
  else if(unchecked(r))head.push('Not yet checked');
  return head.join(' · ');
 }
 // An original exercise follows no performance, so there is nothing to check it against.
 // A study of a performance says plainly when no one has checked it.
 const unchecked=r=>!r.checked&&(r.kind==='adaptation'||r.kind==='transcription');
 const own=r=>!r.checked&&r.kind==='exercise';
 function render(parent,r,open=false){
  const details=document.createElement('details'),summary=document.createElement('summary');
  details.className='provenance';details.open=open;
  summary.textContent=headline(r);
  details.append(summary,document.createTextNode(r.description));
  if(unchecked(r)||own(r)){const note=document.createElement('div');note.className='unchecked';note.textContent=own(r)?'Written for practice. It is not a transcription of the performance.':'No one has yet checked this against the performance by ear and hand.';details.append(note)}
  for(const [title,refs] of [['Source',r.sources],['Informed by',r.informedBy]]){
   if(!refs.length)continue;
   const row=document.createElement('div');
   row.append(title+' · ');
   for(const [i,ref] of refs.entries()){
    const a=document.createElement('a');
    a.textContent=ref.name;a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer';
    if(i)row.append(' · ');
    row.append(a);
   }
   details.append(row);
  }
  parent.replaceChildren(details);
 }
 return {validate,line,headline,unchecked,render};
})();
if(typeof module!=='undefined')module.exports=Provenance;
