import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Provenance from '../engine/provenance.cjs';
import scores from '../demo/concert-score.js';
import maps from '../demo/maps.json' with { type: 'json' };

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
export const catalog = { deal: 'deal', 'brown-eyed-women': 'brown' };
const links = refs => refs.map(({name,url}) => '[' + name + '](' + url + ')').join(' · ');

// The credited Buffalo reconstruction predates the transcription policy.
// Pin that exact adaptation. New concert notes require a checked transcription.
const buffaloAdaptation = '3834a4b0221a43157689cdaacb2f03b03af8a551ba3acf8bd7c49c38c28b2ba8';
function existingAdaptation(slug, study, score) {
  if (slug !== 'deal' || study.title !== 'Deal' || study.provenance.kind !== 'adaptation') return false;
  const data = [slug, study.provenance, study.bars, study.notes, score.base, score.bars, score.notes];
  return createHash('sha256').update(JSON.stringify(data)).digest('hex') === buffaloAdaptation;
}

export function validatePublicLesson(slug, study, map, score) {
  // All study tabs need credit. Only a transcription claims to reproduce a
  // particular performance. An exercise may never supply concert fingerings.
  const tab = Provenance.validate(study.provenance);
  if (tab.kind === 'map' || Provenance.validate(map).kind !== 'map') throw Error('Wrong kind of credit');
  if ([...study.notes, ...score.notes].some(n => n[3] === 'check')) throw Error('Keep estimated notes private');
  const film = new URL(map.sources[0].url);
  if (film.hostname !== 'www.youtube.com' || !/^[\w-]{11}$/.test(film.searchParams.get('v') || '') ||
      Number((film.searchParams.get('t') || '0').replace(/s$/, '')) !== score.base ||
      !score.bars.length || !score.parts.length) throw Error('Expected a timed concert film');
  if (score.notes.length && ((tab.kind !== 'transcription' && !existingAdaptation(slug, study, score)) ||
      !tab.sources.some(ref => ref.url === film.href))) throw Error('Missing concert tab credit for this performance');
}

export function credits() {
  const entries = [];
  for (const [slug, id] of Object.entries(catalog)) {
    const study = JSON.parse(read('examples/' + slug + '.json'));
    validatePublicLesson(slug, study, maps[slug], scores[id]);
    entries.push('### ' + study.title);
    for (const r of [study.provenance, maps[slug]]) {
      entries.push('**' + Provenance.line(r) + '**\n\n' + r.description + '\n\nSource · ' + links(r.sources) +
        (r.informedBy.length ? '\n\nInformed by · ' + links(r.informedBy) : ''));
    }
  }
  return entries.join('\n\n');
}

export function checkPublication() {
  if (!read('docs/attribution.md').includes('<!-- credits -->\n' + credits() + '\n<!-- /credits -->'))
    throw Error('Update docs/attribution.md with the output of node tools/public-lessons.mjs');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(credits());
