import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

export function readTokens(dir = vendor, expected) {
  function read(file) {
    const path = join(dir, file);
    if (!lstatSync(path).isFile()) throw Error('Expected a regular file: ' + file);
    return readFileSync(path);
  }
  const manifest = read('manifest.json');
  if (expected !== undefined && hash(manifest) !== expected) throw Error('Manifest checksum mismatch');
  const data = JSON.parse(manifest);
  const { version, source, files } = data;
  if (Object.keys(data).length !== 3 ||
      typeof version !== 'string' || !/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version) ||
      typeof source !== 'string' || !/^[\w.-]+(?:\/[\w.-]+)?(?:@[\w.-]+)?$/.test(source) ||
      !files || !Object.hasOwn(files, 'tokens.css') ||
      Object.keys(files).some(name => !['tokens.css', 'typography.css'].includes(name))) {
    throw Error('Invalid token manifest');
  }
  const tokens = read('tokens.css');
  if (hash(tokens) !== files['tokens.css']) throw Error('tokens.css checksum mismatch');
  // Typography is optional upstream. Verify its digest on import only, since
  // it stays outside the public checkout and the site uses its own typefaces.
  if (Object.hasOwn(files, 'typography.css') &&
      (typeof files['typography.css'] !== 'string' || !/^[a-f0-9]{64}$/.test(files['typography.css']) ||
        (expected !== undefined && hash(read('typography.css')) !== files['typography.css']))) {
    throw Error('typography.css checksum mismatch');
  }
  return { version, source, manifest, tokens, css: selectTokens(tokens.toString()) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, dir, digest, ...extra] = process.argv.slice(2);
  if (command === 'update' && dir && digest && !extra.length) {
    const { manifest, tokens } = readTokens(dir, digest);
    for (const path of [dirname(vendor), vendor]) {
      const stat = lstatSync(path, { throwIfNoEntry: false });
      if (!stat) mkdirSync(path);
      else if (!stat.isDirectory()) throw Error('Expected a vendor directory');
    }
    for (const file of ['tokens.css', 'manifest.json']) {
      const stat = lstatSync(join(vendor, file), { throwIfNoEntry: false });
      if (stat && !stat.isFile()) throw Error('Expected a regular file: ' + file);
    }
    writeFileSync(join(vendor, 'tokens.css'), tokens);
    writeFileSync(join(vendor, 'manifest.json'), manifest);
  } else if (command !== 'check' || dir !== undefined) {
    throw Error('Usage: node tools/tokens.mjs check | update <release-dir> <manifest-sha256>');
  }
  const { version, source } = readTokens();
  console.log('Verified', source, version);
}
