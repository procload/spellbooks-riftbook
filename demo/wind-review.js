'use strict';
// Corrections live only in this tab. Keep them across local/Archive switches.
const WindReview=(()=>{
 const flags=[];
 function controls(local){
  const name=local?'Local file':'Concert';
  return '<section class="vocalReview">'+
    '<div class="vocalActions"><select id="cGuide" aria-label="Concert mix"><option value="recording">'+name+'</option>'+
    '<option value="both">'+name+' + tab</option><option value="guide">Tab only</option></select>'+
    '<button class="textBtn" id="flag">Flag this spot</button></div>'+
    '<div id="flags" hidden><p>Copy your notes into chat before closing the page.</p><ol id="markers"></ol>'+
    '<button class="subBtn" id="copy">Copy feedback</button> <span id="copied" role="status"></span></div>'+
    '<details id="all"><summary>Full guitar tab · '+scoreData.notes.length+' notes</summary><div id="score"></div></details></section>';
 }
 function mount({media,chart,tabMarkup,score,now,jump,halt,previewNote}){
  const guide=$('cGuide');
  guide.onchange=()=>{
   media.muted=guide.value==='guide';
   if(guide.value!=='recording'){
    ac??=new AudioContext();
    void ac.resume();
   }
  };
  function visit(t,hear=false){
   halt();jump(t);
   if(hear)previewNote();
   $('cTab').scrollIntoView({block:'center'});
  }
  $('all').ontoggle=()=>{
   if(!$('all').open||$('score').childElementCount)return;
   for(const m of chart.list.filter(m=>m.lead)){
    const row=document.createElement('div');
    row.className='vocalLine';
    row.innerHTML=tabMarkup([m]);
    row.onclick=event=>{
     const button=event.target.closest('[data-time]');
     if(button)visit(+button.dataset.time,button.classList.contains('cGroup'));
    };
    $('score').append(row);
   }
  };
  function list(){
   $('markers').replaceChildren();
   $('flags').hidden=!flags.length;
   $('copied').textContent='';
   for(const flag of flags){
    const item=document.createElement('li');
    item.innerHTML='<button class="spot textBtn"></button><input placeholder="What sounds different?"><button class="remove iconBtn" aria-label="Remove flag">×</button>';
    const [button,comment,remove]=item.children;
    button.textContent=flag.label;
    button.onclick=()=>visit(flag.t);
    comment.setAttribute('aria-label','Comment on '+flag.label);
    comment.value=flag.comment;
    comment.oninput=()=>{flag.comment=comment.value;$('copied').textContent=''};
    remove.onclick=()=>{flags.splice(flags.indexOf(flag),1);list()};
    $('markers').append(item);
   }
  }
  list();
  $('flag').onclick=()=>{
   halt();
   const t=Math.round(now()*100)/100, {m,active}=chart.read(t), note=active?.notes[0];
   const label=format(t)+'.'+String(Math.round(t*100)%100).padStart(2,'0')+' · '+score.parts[m.part][1]+' · '+(note?noteLabel(note):'Rest');
   flags.push({t,label,comment:''});list();
   $('markers').lastElementChild.querySelector('input').focus();
  };
  $('copy').onclick=async()=>{
   const text=['Against the Wind · Ardmore',...flags.map(f=>f.label+' — '+f.comment)].join('\n');
   try{await navigator.clipboard.writeText(text);$('copied').textContent='Copied. Paste into chat when ready.'}
   catch{$('copied').textContent=text}
  };
 }
 return {controls,mount};
})();
