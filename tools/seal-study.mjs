// Run from the repository root. The editable score, key and link live only in
// the ignored workspace. Reuse the link on revisions and always rotate the IV.
import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validate } from '../engine/lesson.cjs';
import { chart, unlock } from '../demo/vocal-chart.mjs';

export function seal(lesson, key) {
  const { duration, bars, sections, notes } = validate(lesson);
  const score = {
    duration, bars: bars.map(([t]) => [t]),
    sections: sections.map(({ bar, title, cue }) => ({ bar, title, cue })),
    notes: notes.map(([t, s, f, flag, , end]) => [t, s, f, flag ? 'check' : null, null, end])
  };
  const book = chart(score);
  if (!notes.length || notes.some(([t, , f, , , end], i) =>
    f > 5 || !end || end > book.at(t).end || end > (notes[i+1]?.[0] ?? duration))) {
    throw Error('Expected one vocal line, frets 0–5 and explicit releases within each phrase');
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(score)), cipher.final(), cipher.getAuthTag()]);
  return { iv: iv.toString('base64'), data: data.toString('base64').match(/.{1,96}/g) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = 'work/against-the-wind';
  const file = dir + '/private/review.key';
  const lesson = JSON.parse(readFileSync(dir + '/lesson.json', 'utf8'));
  mkdirSync(dir + '/private', { recursive: true, mode: 0o700 });
  if (!existsSync(file)) writeFileSync(file, randomBytes(32), { flag: 'wx', mode: 0o600 });
  const key = readFileSync(file);
  const result = seal(lesson, key);
  const fragment = key.toString('base64url');
  const decoded = await unlock(result, fragment);
  if (JSON.stringify(decoded.notes) !== JSON.stringify(lesson.notes)) throw Error('Unexpected note changes');
  writeFileSync(dir + '/review.url', 'https://riftbook.spellbooks.ai/against-the-wind#' + fragment + '\n', { mode: 0o600 });
  writeFileSync('demo/hoffman.review.json', JSON.stringify(result, null, 2) + '\n');
  console.log('Verified', decoded.notes.length, 'notes. Link saved locally in', dir + '/review.url');
}
