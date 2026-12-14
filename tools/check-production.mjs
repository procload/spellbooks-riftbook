import { readFileSync, readdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const origin = 'https://riftbook.spellbooks.ai/';
const routes = new Map([
  ['index.html', ''],
  ['against-the-wind.html', 'against-the-wind'],
  ['lesson.html', 'lesson?song=deal'],
  ['make.html', 'make'],
  ['engine/against-the-wind/index.html', 'engine/against-the-wind/'],
  ['engine/deal/index.html', 'engine/deal/'],
  ['engine/brown-eyed-women/index.html', 'engine/brown-eyed-women/']
]);

async function check(file, path = routes.get(file) ?? file) {
  const response = await fetch(new URL(path, origin), {
    redirect: 'error', signal: AbortSignal.timeout(15000), cache: 'no-store'
  });
  if (!response.ok) throw Error(file + ' HTTP ' + response.status);
  if (!readFileSync('dist/' + file).equals(Buffer.from(await response.arrayBuffer()))) {
    throw Error(file + ' differs from the build');
  }
}

// Compare the public files with the current build, including the three example
// players. Allow for edge propagation without repeating successful requests.
const pending = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(f => f.isFile() && f.name !== '_headers')
  .map(f => (f.parentPath + '/' + f.name).slice('dist/'.length));
const total = pending.length;
let lastError;
for (let attempt = 0; pending.length && attempt < 6; attempt++) {
  if (attempt) await wait(5000);
  const batch = pending.splice(0);
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (batch.length) {
      const file = batch.pop();
      try { await check(file); }
      catch (error) { pending.push(file); lastError = error; }
    }
  }));
}
if (pending.length) throw Error(pending.length + ' public files failed verification', { cause: lastError });
await check('lesson.html', 'lesson?song=brown-eyed-women');
await check('lesson.html', 'lesson?song=against-the-wind');
console.log('Verified all three song URLs and ' + total + ' files at ' + origin);
