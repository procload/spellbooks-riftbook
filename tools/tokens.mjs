import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// See docs/foundations.md for the release and preview checklist.
const vendor = fileURLToPath(new URL('../vendor/foundations', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

// The songbook consumes two primitives. Keep selectors, fonts, and every other
// property out of the bundle even when the upstream palette grows.
function selectTokens(css) {
  const root = /^:root\s*\{([^{}]*)\}$/.exec(css.trim());
  if (!root) throw Error('Expected one :root token block');
  const values = new Map();
  for (const line of root[1].split(';')) {
    if (!line.trim()) continue;
    const match = /^(--[a-z][a-z0-9-]*)\s*:\s*([^:]+)$/.exec(line.trim());
    if (!match || values.has(match[1])) throw Error('Invalid or duplicate token');
    values.set(match[1], match[2].trim());
  }
  const cream = values.get('--foundation-cream');
  const radius = values.get('--foundation-radius-lg');
  if (!/^#[\da-f]{6}$/i.test(cream)) throw Error('Expected --foundation-cream in hex');
  if (!/^\d+(?:\.\d+)?px$/.test(radius)) throw Error('Expected --foundation-radius-lg in px');
  return `:root{--foundation-cream:${cream};--foundation-radius-lg:${radius}}`;
}

const stylesheet = 'web/tokens.css';
function checkContents(dir, names) {
  if (!lstatSync(dir).isDirectory()) throw Error('Expected a token directory');
  const entries = readdirSync(dir);
  if (entries.length !== names.length || entries.some(name => !names.includes(name))) {
    throw Error('Expected only manifest.json and web/tokens.css');
  }
}

export function readTokens(dir = vendor, expected) {
  checkContents(dir, ['manifest.json', 'web']);
  checkContents(join(dir, 'web'), ['tokens.css']);
  function read(file) {
    const path = join(dir, file);
    if (!lstatSync(path).isFile()) throw Error('Expected a regular file: ' + file);
    return readFileSync(path);
  }
  const manifest = read('manifest.json');
  if (expected !== undefined && hash(manifest) !== expected) throw Error('Manifest checksum mismatch');
  const data = JSON.parse(manifest);
  const { schemaVersion, contentVersion, commit, files } = data;
  const entry = files?.[stylesheet];
  if (Object.keys(data).length !== 4 || schemaVersion !== 1 ||
      typeof contentVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(contentVersion) ||
      typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit) ||
      !entry || Object.keys(files).length !== 1 || Object.keys(entry).length !== 2 ||
      !Number.isSafeInteger(entry.bytes) || entry.bytes <= 0 || typeof entry.sha256 !== 'string') {
    throw Error('Invalid v1 token manifest');
  }
  const tokens = read(stylesheet);
  if (tokens.length !== entry.bytes) throw Error('tokens.css byte count mismatch');
  if (hash(tokens) !== entry.sha256) throw Error('tokens.css checksum mismatch');
  return { contentVersion, commit, manifest, tokens, css: selectTokens(tokens.toString()) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, dir, digest, ...extra] = process.argv.slice(2);
  if (command === 'update' && dir && digest && !extra.length) {
    const { manifest, tokens } = readTokens(dir, digest);
    for (const path of [dirname(vendor), vendor, join(vendor, 'web')]) {
      const stat = lstatSync(path, { throwIfNoEntry: false });
      if (!stat) mkdirSync(path);
      else if (!stat.isDirectory()) throw Error('Expected a vendor directory');
    }
    for (const file of [stylesheet, 'manifest.json']) {
      const stat = lstatSync(join(vendor, file), { throwIfNoEntry: false });
      if (stat && !stat.isFile()) throw Error('Expected a regular file: ' + file);
    }
    writeFileSync(join(vendor, stylesheet), tokens);
    writeFileSync(join(vendor, 'manifest.json'), manifest);
  } else if (command !== 'check' || dir !== undefined) {
    throw Error('Usage: node tools/tokens.mjs check | update <release-dir> <manifest-sha256>');
  }
  const { contentVersion, commit } = readTokens();
  console.log('Verified', contentVersion, commit);
}
