import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validate } from '../engine/lesson.cjs';
import { checkPublication, catalog, guideCredit } from './public-lessons.mjs';
import { inlinePlayer } from './inline-player.mjs';
import { readTokens } from './tokens.mjs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const hash = (data, format = 'hex') => createHash('sha256').update(data).digest(format);

// Only these sources and reviewed media can enter the Worker. Never recursively
// copy a checkout, a user's work directory, or even the whole demo directory.
checkPublication();
const { css } = readTokens();
const files = [
  'positions.js', 'coach.js', 'concert-guide.js',
  'index.html', 'lesson.html', 'make.html', 'book.css', 'concert.css', 'session.css', 'calm.css',
  'brown.js', 'chapters.js', 'concert-score.js', 'concert.js', 'editor.js', 'lesson.js',
  'match-panel.js', 'memory.js', 'panels.js', 'path.js', 'player.js', 'practice.js', 'sample-worklet.js',
  'select.js', 'session.js', 'songbook.js', 'sound-match.js', 'transfer.js', 'words.js'
];
rmSync('dist', { recursive: true, force: true });
for (const dir of ['', 'fonts', 'audio/bew']) mkdirSync('dist/' + dir, { recursive: true });
for (const file of files) writeFileSync('dist/' + file, read('demo/' + file));
writeFileSync('dist/main.css', css + '\n' + read('demo/main.css'));
for (const [file, { sha256: expected }] of Object.entries(json('demo/assets.json'))) {
  if (!/^(?:audio\/(?:bew\/)?[\w-]+\.mp3|fonts\/[\w-]+\.(?:txt|ttf)|(?:deal|cabin)\.webp|pick\.svg|capitol\.bin)$/.test(file)) {
    throw Error('Unexpected asset path');
  }
  const data = readFileSync('demo/' + file);
  if (hash(data) !== expected) throw Error('Review changed asset before shipping: ' + file);
  writeFileSync('dist/' + file, data);
}

// Use the CLI's timing code in the page and the background matcher. Keep the
// chart's private clamp separate from the study player's duration-aware clamp.
writeFileSync('dist/provenance.js', read('engine/provenance.cjs'));
writeFileSync('dist/clock.js', read('engine/clock.cjs'));
writeFileSync('dist/chart.js', '(() => {\n' + read('engine/chart.cjs') + '\nwindow.concertChart = concertChart;\n})();\n');

const hashes = [];
for (const song of Object.keys(catalog)) {
  const [script, name] = song === 'deal' ? ['score', 'SCORE'] : ['brown-score', 'BROWN_SCORE'];
  const file = 'examples/' + song + '.json';
  const { duration, bars, notes, provenance } = validate(json(file));
  const data = { duration, bars, notes, provenance, map: json('demo/maps.json')[song] };
  data.guide = guideCredit(data.map);
  const { wave, practiceWaves } = json('demo/' + song + '-waves.json');
  Object.assign(data, { wave, practiceWaves });
  writeFileSync('dist/' + script + '.js', 'const ' + name + ' = ' + JSON.stringify(data) + ';\n');
  const out = 'dist/engine/' + song;
  execFileSync(process.execPath, ['bin/riftbook.cjs', 'build', file, '-o', out], { stdio: 'inherit' });
  const inline = inlinePlayer(read(out + '/index.html'));
  hashes.push("'sha256-" + hash(inline, 'base64') + "'");
}

// Check the actual entry points, including scripts loaded only by a lesson.
for (const page of ['index.html', 'lesson.html', 'make.html']) {
  for (const [, file] of read('dist/' + page).matchAll(/(?:src|href)="([^"?#]+)[^"]*"/g)) {
    if (file.startsWith('https://') || file === './') continue;
    readFileSync('dist/' + file + (file.endsWith('/') ? 'index.html' : ''));
  }
}

// The offline pages have one inline player each. Authorize their exact
// scripts, without allowing arbitrary inline scripts or third-party uploads.
const policy = [
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
  "script-src 'self' https://www.youtube.com https://s.ytimg.com " + hashes.join(' '),
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "media-src 'self' blob: https://archive.org https://*.archive.org",
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
  "worker-src 'self'", "connect-src 'self'"
];
writeFileSync('dist/_headers', [
  '/*',
  '  Content-Security-Policy: ' + policy.join('; '),
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Permissions-Policy: camera=(), geolocation=(), microphone=(self)',
  '  X-Content-Type-Options: nosniff',
  ''
].join('\n'));
