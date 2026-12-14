'use strict';
// A movable pattern in standard tuning. No note or fret is inferred from audio.
const Positions=(()=>{
 const pitch={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 const intervals={major:[0,4,7],m:[0,3,7],dim:[0,3,6,9],'7':[0,4,7,10]};
 const degrees=['root','third','fifth','seventh'];
 const scale=[0,2,4,5,7,9,11];
 function pattern(key,chord,first,degree=1){
  const [,letter,sharp,quality]=/^([A-G])(#?)(dim|m|7)?$/.exec(chord);
  const root=pitch[letter]+sharp.length;
  const tones=intervals[quality||'major'].map(step=>(root+step)%12);
  // Spell the third of C♯7 as E♯, even though it shares a fret with F.
  const names=tones.map((pc,i)=>{
   const letters='CDEFGAB',name=letters[(letters.indexOf(letter)+2*i)%7];
   return name+(['','♯','𝄪'][(pc+12-pitch[name])%12]??'♭');
  });
  const dots=[];
  for(const [i,open] of [64,59,55,50,45,40].entries()){
   for(let fret=first;fret<first+5;fret++){
    const pc=(open+fret)%12,tone=tones.indexOf(pc);
    if(tone>=0||scale.includes((pc+12-pitch[key])%12))
     dots.push({string:i+1,fret,tone,name:names[tone]});
   }
  }
  const target=dots.find(d=>d.tone===degree);
  return {dots,names,target,degree:degrees[degree]};
 }
 function draw(board,key,chord,first,degree,string){
  const {dots,names,target:highest}=pattern(key,chord,first,degree);
  const target=string?dots.find(d=>d.tone===degree&&d.string===string):highest;
  const x=f=>54+(f-first)*63,y=s=>14+(s-1)*24;
  let svg='<svg viewBox="0 0 340 166" aria-hidden="true" text-anchor="middle" font-family="DM,monospace" font-size="13" fill="#e8e7d5">';
  for(let i=0;i<6;i++){
   const left=23+i*63,top=y(i+1);
   svg+='<path d="M'+left+' 7v134" stroke="#83988d"/>';
   svg+='<path d="M23 '+top+'H338" stroke="#a1b2a7" stroke-width="'+(.6+i*.2)+'"/>';
   svg+='<text x="9" y="'+(top+4)+'">'+'eBGDAE'[i]+'</text>';
   if(i<5)svg+='<text y="162" x="'+x(first+i)+'">'+(first+i)+'</text>';
  }
  for(const dot of dots){
   const left=x(dot.fret),top=y(dot.string);
   const color=dot===target?'#ffab69':dot.name?'#faf1d8':'#a6c1b3';
   svg+='<circle cx="'+left+'" cy="'+top+'" r="'+(dot.name?11:4)+'" fill="'+color+'"/>';
   if(dot.name)svg+='<text x="'+left+'" y="'+(top+4)+'" font-size="12" fill="#102822">'+dot.name+'</text>';
  }
  board.innerHTML=svg+'</svg>';
  board.setAttribute('aria-label',key+' major, frets '+first+' to '+(first+4)+'. Chord tones '+names.join(', '));
  return target;
 }
 return {pattern,draw};
})();
if(typeof module!=='undefined')module.exports=Positions;
