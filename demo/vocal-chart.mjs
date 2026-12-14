// A reviewer gets a link with the chart key in the fragment. Only the
// encrypted score goes to the static host. Never put a fragment in a request.
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

export async function unlock({ iv, data }, fragment) {
  if (!/^[\w-]{43}$/.test(fragment)) throw Error('Invalid review link');
  const key = await crypto.subtle.importKey('raw', bytes(fragment), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, key, bytes(data.join('')));
  return JSON.parse(new TextDecoder().decode(plain));
}

const strings = ['', 'e', 'B', 'G', 'D', 'A', 'E'];
const pitches = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export function chart(score) {
  const { bars, duration, sections } = score;
  const notes = score.notes.map(([t, s, fret, flag, , end], i) => {
    const midi = [0, 64, 59, 55, 50, 45, 40][s] + fret;
    const pitch = pitches[midi % 12] + (Math.floor(midi / 12) - 1);
    const label = pitch + ' · ' + strings[s] + ' string · ' + (fret ? 'fret ' + fret : 'open');
    return { t, end, s, fret, flag, i, pitch, label, hz: 440 * 2 ** ((midi - 69) / 12) };
  });
  const lines = bars.map(([t], i) => {
    const end = bars[i + 1]?.[0] ?? duration;
    const section = sections.findLast(s => s.bar <= i);
    const last = sections.find(s => s.bar > i)?.bar ?? bars.length;
    const events = notes.filter(n => n.t >= t && n.t < end);
    const number = i - section.bar + 1;
    return { i, t, end, section, number, count: last - section.bar, events };
  });
  const at = t => lines.findLast(line => t >= line.t) ?? lines[0];
  const active = t => notes.find(n => n.t <= t && t < n.end);
  return { sections, lines, notes, at, active, duration };
}

// Reserve an equal minimum width per attack for touch and readability. Divide
// the remaining room proportionally. Warp the cursor with the same anchors.
export function spacing({ t, end, events }) {
  const room = Math.min(.78, events.length * .065);
  const anchors = [[t, 0], ...events.map((note, i) => [
    note.t, (note.t - t) / (end - t) * (1 - room) + room * (i + .5) / events.length
  ]), [end, 1]];
  return time => {
    if (time < t) return 0;
    if (time >= end) return 1;
    const i = anchors.findLastIndex(([a]) => a <= time);
    const [a, left] = anchors[i], [b, right] = anchors[i + 1];
    return left + (time - a) / (b - a) * (right - left);
  };
}
