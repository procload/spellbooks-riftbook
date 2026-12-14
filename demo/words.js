'use strict';
// Shared wording. A position is always spelled out, so "D11" can never be
// read as a chord name, and progress is described by what was found.
const Words=(()=>{
 const spot=/(?<![\w♯♭])(high E|High E|low E|Low E|[EADGB])(\d{1,2})(?![\w♯♭°]|\s+chord)/g;
 // A name followed by “chord” stays a chord.
 // Only for exercise text (line, explain, win, detail), where a letter and a number are a string and a fret.
 const positions=text=>String(text).replace(spot,(_,string,fret)=>
  fret==='0'?(/^[Hh]igh|^[Ll]ow/.test(string)?string.replace(/^([HhLl])/,(m,c)=>'open '+c.toLowerCase()):'open '+string):string+' string '+fret);
 const strings={'high e':1,b:2,g:3,d:4,a:5,'low e':6,e:1};
 // "D11 · 10 · 9, A12" becomes [[4,11],[4,10],[4,9],[5,12]] as [string, fret].
 function shape(line){
  const out=[];let string=0;
  for(const part of String(line).split(/[·,]/)){
   const m=/^\s*(?:(high E|low E|[EADGB])\s*)?(\d{1,2})\b/i.exec(part);
   if(!m)continue;
   if(m[1])string=strings[m[1].toLowerCase()];
   if(string)out.push([string,+m[2]]);
  }
  return out;
 }
 const status={new:'Not yet',independent:'Found by ear',guided:'Found with a hint',slow:'Found by ear, slower take',review:'Worth another listen',ear:'Heard it'};
 const finish=(help,slow)=>help?'Found with a hint. Come back when you want to try it by ear alone.':slow?'Found by ear on the slower take. The full phrase is here when you want it.':'Found by ear, both times.';
 return {positions,shape,status,finish};
})();
if(typeof module==='object')module.exports=Words;
