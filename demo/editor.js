'use strict';
(()=>{
 const C=Chapters, api=window.videoLesson, safe=escapeText;
 const presets=[...C.defaults,...C.extras];
 const caret=up=>'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(up?'m6 15 6-6 6 6':'m6 9 6 6 6-6')+'"/></svg>';
 let draft;
 function editor(focusAt=-1){
  const opts=presets.filter(c=>!draft.some(v=>C.key(v)===C.key(c)));
  const total=C.time(C.timeline(draft).total);
  openPanel('Local edits · This browser','Edit chapters',`
  <p>Arrange the lesson in playing order. Select a title to change its timing or practice phrase.</p>
  <div class="editor">
   <div id="editList">${draft.map((c,i)=>`
     <div class="editRow">
     <button class="rowMain" data-action="edit"><b>${i+1}. ${safe(c.title)}</b><small>${safe(c.channel)} · ${C.time(c.start)}–${C.time(c.end)}</small></button>
     <button class="iconBtn" data-action="up" aria-label="Move chapter ${i+1} up" ${!i?'disabled':''}>${caret(true)}</button>
     <button class="iconBtn" data-action="down" aria-label="Move chapter ${i+1} down" ${i===draft.length-1?'disabled':''}>${caret(false)}</button>
     <button class="iconBtn" data-action="remove" aria-label="Remove chapter ${i+1}" ${draft.length<2?'disabled':''}>${icon('x')}</button>
     </div>`).join('')}</div>
   <div class="editFoot"><strong>${total} total</strong><button class="textBtn" id="customClip">+ Add YouTube link</button></div>
   ${opts.length?`<label class="field">More from these teachers<select id="extraSelect"><option value="">Add a chapter…</option>${opts.map((v,i)=>'<option value="'+i+'">'+safe(v.title)+' · '+C.time(v.end-v.start)+' · '+safe(v.channel)+'</option>').join('')}</select></label>`:''}
   <div class="actions" id="editActions"><button class="cta" id="applyList">Save lesson</button><button class="subBtn" id="cancelList">Cancel</button><button class="textBtn" id="resetList">Restore original</button></div>
  </div>`,true);
  const rows=qa('.editRow');
  rows.forEach((row,i)=>{
    qa('button',row).forEach(b=>b.onclick=()=>{
      const action=b.dataset.action;
      if(action==='edit')return form(i);
      if(action==='remove'){draft.splice(i,1);return editor(Math.min(i,draft.length-1))}
      const j=i+(action==='up'?-1:1);
      [draft[i],draft[j]]=[draft[j],draft[i]];editor(j);
    });
  });
  if(focusAt>=0)rows[focusAt]?.querySelector('button').focus();
  if($('extraSelect'))$('extraSelect').onchange=e=>{
    if(e.target.value==='')return;draft.push({...opts[Number(e.target.value)]});editor(draft.length-1);
  };
  $('customClip').onclick=()=>form(-1);
  $('resetList').onclick=()=>{draft=C.defaults.map(v=>({...v}));editor()};
  $('cancelList').onclick=()=>modal.close();
  $('applyList').onclick=()=>{const ok=api.replace(draft);modal.close();notify(ok?'Lesson saved in this browser.':'Changes last until this tab closes.')};
 }
 function form(index){
  const c=draft[index],newClip=!c,fmt=C.time;
  openPanel('Local edits · Chapter editor',newClip?'Add a YouTube chapter':'Edit this chapter',`
   <p>Choose a start and stop time from the original YouTube video. Use minutes and seconds, or include hours for a concert.</p>
   <form class="editor" id="clipForm">
    <label class="field">YouTube link<input id="edUrl" placeholder="https://www.youtube.com/watch?v=…" type="text" inputmode="url" value="${c?safe(C.url(c)):''}" autocomplete="off" required></label>
    <div class="fields nameGrid">
     <label class="field">Chapter title<input id="edName" placeholder="Opening lick" maxlength="55" value="${safe(c?.title||'')}" required></label>
     <label class="field">Channel name<input id="edTeacher" placeholder="YouTube channel" maxlength="55" value="${safe(c?.channel||'')}" required></label>
    </div>
    <div class="fields">
     <label class="field">Start<input id="edStart" value="${c?fmt(c.start):'0:00'}" placeholder="0:00" required></label>
     <label class="field">Stop<input id="edEnd" value="${c?fmt(c.end):''}" placeholder="1:30" required></label>
    </div>
    <label class="field">Practice phrase<select id="edFocus">${sections.map((v,i)=>'<option value="'+i+'" '+(c?.focus===i?'selected':'')+'>'+safe(v.title)+' · Bars '+(C.phrases[i].bar+1)+'–'+(C.phrases[i].bar+4)+'</option>').join('')}</select></label>
    <div id="edAlert" role="alert"></div>
    <p class="fine">Only the link, timing and lesson notes are saved. Playback depends on the channel’s YouTube settings.</p>
    <div class="actions"><button class="cta" type="submit">${newClip?'Add chapter':'Use changes'}</button><button class="subBtn" type="button" id="cancelClip">Cancel</button></div>
   </form>`);
  $('edUrl').oninput=()=>{
   const v=C.fromURL($('edUrl').value);
   if(!v)return;
   $('edStart').value=fmt(v.start);
   if(Number.isFinite(v.end))$('edEnd').value=fmt(v.end);
   const known=presets.find(x=>x.id===v.id);
   if(known)$('edTeacher').value=known.channel;
  };
  $('clipForm').onsubmit=e=>{
   e.preventDefault();
   const error=msg=>$('edAlert').textContent=msg;
   const u=C.fromURL($('edUrl').value);
   if(!u)return error('Paste a YouTube video link with a valid video ID.');
   const start=C.parseTime($('edStart').value),end=C.parseTime($('edEnd').value),title=$('edName').value.trim(),channel=$('edTeacher').value.trim();
   if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end>=86400)return error('Enter a stop time after the start, for example 1:15 to 2:20.');
   if(!title||!channel)return error('Enter a chapter title and the channel name.');
   const known=presets.find(v=>v.id===u.id);
   const v={id:u.id,work:known?.work||title,start,end,title,channel:known?.channel||channel,focus:Number($('edFocus').value)};
   if(draft.some((d,i)=>i!==index&&C.key(d)===C.key(v)))return error('That section is already in your lesson.');
   const tip=presets.find(t=>C.key(t)===C.key(v)&&t.focus===v.focus);
   if(tip)v.tip=tip.tip;
   if(c)draft[index]=v;else draft.push(v);
   editor(c?index:draft.length-1);
  };
  $('cancelClip').onclick=()=>editor(index);
 }
 $('editQueue').onclick=()=>{draft=api.list.map(v=>({...v}));editor()};
})();
