import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// See docs/foundations.md for the release and preview checklist.
const vendor = fileURLToPath(new URL('../vendor/foundations', import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

// Accept only the public adapter's single literal. Keep selectors, themes,
// typefaces and all layout decisions inside the songbook.
function selectTokens(css) {
  const match = /^:root\s*\{\s*--foundation-cream\s*:\s*(#[0-9a-fA-F]{6})\s*(?:;\s*)?\}$/.exec(css.trim());
  if (!match) throw Error('Expected only --foundation-cream as six-digit hex in one :root block');
  return ':root{--foundation-cream:' + match[1] + '}';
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

function main([command, dir, digest, ...extra]) {
  if (['verify', 'update'].includes(command) && dir && digest && !extra.length) {
    const { manifest, tokens } = readTokens(dir, digest);
    if (command === 'verify') {
      console.log('Verified v1 cream export');
      return;
    }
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
    throw Error('Usage: node tools/tokens.mjs check | (verify | update) <release-dir> <manifest-sha256>');
  }
  const { contentVersion, commit } = readTokens();
  console.log('Verified', contentVersion, commit);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
