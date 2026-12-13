// Workers Builds runs ci:build first. Its deployment token can publish this
// Worker, but need not list or edit DNS. Provision the domain once with Wrangler.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
if (process.env.WORKERS_CI !== '1' || process.env.WORKERS_CI_BRANCH !== 'main') {
  throw Error('Production deployment requires a main build in Cloudflare Workers Builds.');
}
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
if (config.name !== 'spellbooks-riftbook') throw Error('Unexpected Worker name');
const file = '.wrangler-release-' + randomUUID() + '.json';
writeFileSync(file, JSON.stringify({ ...config, routes: [] }), { flag: 'wx', mode: 0o600 });
try {
  execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--config', file],
    { stdio: 'inherit' });
} finally {
  rmSync(file, { force: true });
}
