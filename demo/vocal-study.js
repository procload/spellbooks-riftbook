import { chart, spacing, unlock } from './vocal-chart.mjs';

const archive = 'https://archive.org/download/phoffman2026-04-08.litz.neumannU89i.flac16/phoffman2026-04-08t21.mp3';
const $ = id => document.getElementById(id);
const stamp = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const exact = t => stamp(Math.round(t * 100) / 100) + '.' + String(Math.round(t * 100) % 100).padStart(2, '0');
const percent = n => n * 100 + '%';
function add(parent, name, style, text) {
  const el = document.createElement(name);
  if (style) el.className = style;
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}

function message(text = '') {
  $('notice').hidden = !text;
  $('notice').textContent = text;
}

// The guide is synthesized in the browser. A single damped voice follows
// the current event, so a seek or loop never leaves a scheduled note behind.
let context, ringing;
function soundOn() {
  context ??= new AudioContext();
  if (context.state !== 'running') void context.resume();
}
function damp() {
  if (!ringing) return;
  const { volume, tone } = ringing;
  const now = context.currentTime;
  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(0, now, .007);
  tone.stop(now + .04);
  ringing = null;
}
function pluck(note, length) {
  damp();
  const tone = context.createOscillator();
  const volume = context.createGain();
  const now = context.currentTime;
  tone.setPeriodicWave(context.createPeriodicWave(new Float32Array(7),
    Float32Array.of(0, 1, .49, .21, .12, .08, .035)));
  tone.frequency.value = note.hz;
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(.24, now + .006);
  volume.gain.exponentialRampToValueAtTime(.10, now + Math.min(.2, length * .8));
  volume.gain.exponentialRampToValueAtTime(.0001, now + length + .09);
  tone.connect(volume).connect(context.destination);
  tone.start(now);
  tone.stop(now + length + .1);
  ringing = { tone, volume };
}

const strings = ['e', 'B', 'G', 'D', 'A', 'E'];
function makeStrings(surface) {
  strings.forEach((name, i) => {
    const row = add(surface, 'div', 'wire');
    row.style.top = percent(i / 5);
    row.style.height = 1 + Math.floor(i / 2) + 'px';
    add(row, 'span', '', name);
  });
}
function makeNeck() {
  const neck = $('neck');
  makeStrings(neck);
  for (let f = 0; f <= 5; f++) {
    const cell = add(neck, 'div', 'fret');
    cell.style.left = percent(f / 6);
    add(cell, 'span', '', f === 0 ? 'Open' : f);
    if (f === 3 || f === 5) add(cell, 'i', 'inlay');
  }
  return add(neck, 'div', 'finger');
}

function makeTab(target, line, audition) {
  const pos = spacing(line);
  const field = add(target, 'div', 'staff');
  makeStrings(field);
  const buttons = new Map();
  for (const note of line.events) {
    const { t, end, flag, label, s, fret } = note;
    const bar = add(field, 'div', 'hold');
    bar.style.top = percent((s - 1) / 5);
    bar.style.left = percent(pos(t));
    bar.style.width = percent(pos(end) - pos(t));
    const button = add(field, 'button', 'attack' + (flag ? ' uncertain' : ''), fret);
    button.style.left = bar.style.left;
    button.style.top = bar.style.top;
    button.title = exact(t) + ' · ' + label + (flag ? ' · Check by ear' : '');
    button.setAttribute('aria-label', button.title);
    button.onclick = () => audition(note);
    buttons.set(note, button);
  }
  if (!buttons.size) add(field, 'span', 'rest', 'No vocal here');
  const cursor = add(field, 'div', 'needle');
  let previous;
  return (time, note) => {
    cursor.style.left = percent(pos(time));
    if (previous === note) return;
    buttons.get(previous)?.classList.remove('sounding');
    buttons.get(note)?.classList.add('sounding');
    previous = note;
  };
}

function mount({ duration, lines, sections, notes, at, active }) {
  const audio = $('audio');
  const source = $('source');
  const position = $('position');
  const finger = makeNeck();
  // Browsers can restore select values independently of the new transport.
  source.value = 'concert';
  $('rate').value = '1';
  const first = lines.find(line => line.events.length);
  let time = first.t, line, draw, playing = false, looping = false;
  let speed = 1, offset = 0, frame, local, last, heard, pendingSeek = null;
  let mode = source.value;
  const useFile = () => mode === 'file' || mode === 'duet';
  const guide = () => mode === 'guide';
  const withTab = () => guide() || mode === 'both' || mode === 'duet';
  const clock = () => performance.now() / 1000;
  const resetClock = () => { offset = time - clock() * speed; };
  const heading = l => l.section.title + (l.count > 1 ? ' · Line ' + l.number : '');
  const sectionButtons = new Map();
  const skip = () => lines.find(l => l.i > line.i && l.events.length) ?? first;

  function showLine(next) {
    line = next;
    $('tab').replaceChildren();
    draw = makeTab($('tab'), line, audition);
    $('sectionTitle').textContent = line.section.title;
    $('jump').value = line.section.bar;
    $('line').textContent = line.count > 1 ? 'Line ' + line.number + ' / ' + line.count : 'Rest';
    $('prev').disabled = !line.i;
    $('next').disabled = line.i === lines.length - 1;
    $('cue').textContent = line.section.cue;
    $('time').textContent = stamp(line.t) + ' – ' + stamp(line.end);
    for (const [section, button] of sectionButtons) {
      if (line.section === section) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
    last = undefined;
    if (!line.events.length) {
      const nextLine = skip();
      const button = add($('tab'), 'button', 'skip', 'Go to ' + nextLine.section.title + ' →');
      button.onclick = () => seek(nextLine.t);
    }
  }

  function render() {
    if (line !== at(time)) showLine(at(time));
    const note = active(time);
    draw(time, note);
    $('now').value = stamp(time);
    position.value = time;
    position.setAttribute('aria-valuetext', stamp(time));
    $('blocks').style.setProperty('--played', percent(time / duration));
    if ((note ?? null) !== last) {
      const next = note ?? line.events.find(n => n.t >= time);
      $('pitch').textContent = note?.label ?? (next ? 'Next · ' + next.label : 'Rest');
      finger.hidden = !next;
      if (next) {
        finger.textContent = next.pitch;
        finger.style.left = percent((next.fret + .5) / 6);
        finger.style.top = percent((next.s - 1) / 5);
        finger.classList.toggle('waiting', !note);
      }
      last = note ?? null;
    }
    if (playing && withTab() && note !== heard) {
      if (note && (guide() || (!audio.seeking && !audio.paused && audio.readyState >= 2))) {
        pluck(note, Math.max(.06, (note.end - time) / speed));
        heard = note;
      } else {
        damp();
        heard = null;
      }
    }
  }

  // Seeking before metadata arrives is unreliable on mobile WebKit.
  function align() {
    if (pendingSeek === null || !audio.readyState) return;
    audio.currentTime = pendingSeek;
    pendingSeek = null;
  }
  function seek(t) {
    time = Math.min(duration, Math.max(0, t));
    heard = null;
    damp();
    if (guide()) resetClock();
    else {
      pendingSeek = time;
      align();
    }
    render();
  }
  // For recordings the media clock is authoritative, including network stalls.
  function tick() {
    if (!playing) return;
    const t = guide() ? clock() * speed + offset :
      (audio.seeking || pendingSeek !== null ? time : audio.currentTime);
    if (looping && t >= line.end) seek(line.t);
    else if (t >= duration) {
      pause();
      seek(duration);
      return;
    } else if (guide() && !at(t).events.length && at(t) !== line) {
      const next = lines.find(l => l.t >= t && l.events.length);
      if (next) seek(next.t);
      else { pause(); seek(first.t); return; }
    } else {
      time = t;
      render();
    }
    frame = requestAnimationFrame(tick);
  }

  function controls() {
    $('toggle').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    $('symbol').setAttribute('d', playing ? 'M5 4H10V20H5ZM14 4H19V20H14Z' : 'M6 3 21 12 6 21Z');
  }
  function pause() {
    playing = false;
    audio.pause();
    cancelAnimationFrame(frame);
    damp();
    heard = null;
    controls();
  }
  function fail() {
    pause();
    message(useFile() ? 'Couldn’t play this file. Choose the matching vocal WAV or switch to Tab only.' :
      'The Archive stream is unavailable. Switch to Tab only to play the melody, or try Concert again.');
  }
  function play() {
    if (playing) return;
    message();
    if (withTab()) soundOn();
    if (time >= duration) seek(first.t);
    if (guide() && !line.events.length) seek(skip().t);
    playing = true;
    controls();
    if (guide()) resetClock();
    else {
      if (audio.error || !audio.src) load();
      audio.playbackRate = speed;
      audio.play().catch(error => {
        if (playing && !guide() && error.name !== 'AbortError') fail();
      });
    }
    tick();
  }
  function audition(note) {
    pause();
    soundOn();
    seek(note.t);
    pluck(note, Math.max(.34, (note.end - time) / speed));
  }
  function load() {
    pendingSeek = time;
    audio.src = useFile() ? local : archive;
    audio.load();
  }
  function change() {
    const resume = playing, before = useFile();
    pause();
    message();
    mode = source.value;
    if (!guide() && (before !== useFile() || !audio.src || audio.error ||
      audio.src !== (useFile() ? local : archive))) load();
    seek(time);
    if (resume) play();
  }
  audio.onloadedmetadata = () => {
    if (guide()) return;
    if (useFile() && Math.abs(audio.duration - duration) > .75) {
      pause();
      message('This file has a different duration. Choose the complete 5:28 vocal stem for accurate timing.');
    }
    align();
  };
  audio.onended = () => {
    if (guide()) return;
    pause();
    if (looping) { seek(line.t); play(); }
    else seek(duration);
  };
  audio.onerror = () => { if (!guide()) fail(); };
  audio.onwaiting = () => { if (playing && !guide()) message('Buffering audio…'); };
  audio.onplaying = () => { if (playing) message(); };
  $('toggle').onclick = () => playing ? pause() : play();
  source.onchange = change;
  $('local').onclick = () => $('pick').click();
  $('pick').onchange = event => {
    const file = event.target.files[0];
    if (!file) return;
    if (local) URL.revokeObjectURL(local);
    local = URL.createObjectURL(file);
    for (const option of source.options) option.hidden = false;
    source.value = 'file';
    change();
    event.target.value = '';
  };
  $('rate').onchange = event => {
    speed = Number(event.target.value);
    audio.playbackRate = speed;
    seek(time);
  };
  $('repeat').onclick = () => {
    looping = !looping;
    $('repeat').setAttribute('aria-pressed', looping);
    if (looping) seek(line.t);
  };
  $('prev').onclick = () => seek(lines[line.i - 1].t);
  $('next').onclick = () => seek(lines[line.i + 1].t);
  position.max = duration;
  position.oninput = () => seek(Number(position.value));
  $('duration').textContent = stamp(Math.round(duration));
  for (const section of sections) {
    const t = lines[section.bar].t;
    const button = add($('sections'), 'button', '', section.title);
    add(button, 'span', '', stamp(t));
    button.onclick = () => seek(t);
    sectionButtons.set(section, button);
    add($('jump'), 'option', '', section.title).value = section.bar;
    const block = add($('blocks'), 'i');
    block.style.left = percent(t / duration);
  }
  $('jump').onchange = event => seek(lines[event.target.value].t);
  $('count').textContent = notes.length + ' notes · ' + notes.filter(n => n.flag).length + ' to check';
  $('all').ontoggle = () => {
    if (!$('all').open || $('score').childElementCount) return;
    for (const part of lines.filter(l => l.events.length)) {
      const row = add($('score'), 'div', 'excerpt');
      const button = add(row, 'button', 'goto', heading(part) + ' · ' + stamp(part.t) + ' ↗');
      button.onclick = () => {
        seek(part.t);
        $('deck').scrollIntoView({ block: 'start' });
      };
      makeTab(row, part, audition);
    }
  };
  $('flag').onclick = () => {
    pause();
    const timeAtFlag = time;
    const label = exact(time) + ' · ' + heading(line) + ' · ' + (active(time)?.label ?? 'rest');
    const item = add($('markers'), 'li');
    const jump = add(item, 'button', 'spot', label);
    jump.onclick = () => seek(timeAtFlag);
    const input = add(item, 'input');
    input.placeholder = 'What sounds different?';
    input.setAttribute('aria-label', 'Comment on ' + label);
    const remove = add(item, 'button', 'remove', '×');
    remove.setAttribute('aria-label', 'Remove flag');
    remove.onclick = () => {
      item.remove();
      $('flags').hidden = !$('markers').childElementCount;
      $('copied').textContent = '';
    };
    $('flags').hidden = false;
    $('copied').textContent = '';
    input.focus();
  };
  $('copy').onclick = async () => {
    const list = Array.from($('markers').children, item =>
      item.querySelector('.spot').textContent + ' — ' + item.querySelector('input').value);
    const text = ['Against the Wind · Ardmore', ...list].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      $('copied').textContent = 'Copied. Paste into chat when ready.';
    } catch {
      $('copied').textContent = text;
    }
  };
  document.addEventListener('keydown', event => {
    if (event.code === 'Space' && event.target === document.body) {
      event.preventDefault();
      $('toggle').click();
    }
  });
  window.addEventListener('pagehide', pause);
  $('lesson').hidden = $('deck').hidden = false;
  message();
  render();
  load();
}

window.addEventListener('hashchange', () => location.reload());
if (location.hash) {
  message('Opening the vocal tab…');
  try {
    const response = await fetch('hoffman.review.json');
    if (!response.ok) throw Error('Missing score');
    const score = await unlock(await response.json(), location.hash.slice(1));
    mount(chart(score));
  } catch {
    message('Couldn’t open the score. Try the complete review link again.');
  }
}
