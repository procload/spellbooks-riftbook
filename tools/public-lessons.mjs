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

// Extra query parameters and their order do not change a performance cue.
function filmCue(ref) {
  const url = new URL(ref.url);
  const id = url.searchParams.get('v'), start = url.searchParams.get('t') ?? '0';
  if (url.hostname !== 'www.youtube.com' || !/^\/watch\/?$/.test(url.pathname) ||
      !/^[\w-]{11}$/.test(id || '') || !/^\d+s?$/.test(start)) return null;
  return { id, seconds: Number.parseInt(start, 10) };
}

export function validatePublicLesson(slug, study, map, score, now = Date.now()) {
  // All study tabs need credit. Only a transcription claims to reproduce a
  // particular performance. An exercise may never supply concert fingerings.
  const tab = Provenance.validate(study.provenance);
  if (tab.kind === 'map' || Provenance.validate(map).kind !== 'map') throw Error('Wrong kind of credit');
  if ([...study.notes, ...score.notes].some(n => n[3] === 'check')) throw Error('Keep estimated notes private');
  // A date-only credit can be local to any checker, including UTC+14.
  // Keep the standalone CLI deterministic and check recency at publication.
  const latest = new Date(now + 14 * 3600_000).toISOString().slice(0, 10);
  if ([tab, map].some(record => record.checked?.date > latest)) throw Error('Check date is in the future');
  const film = filmCue(map.sources[0]);
  if (!film || film.seconds !== score.base || !score.bars.length || !score.parts.length)
    throw Error('Expected a timed concert film');
  const creditsFilm = tab.sources.some(ref => {
    const cue = filmCue(ref);
    return cue?.id === film.id && cue.seconds === film.seconds;
  });
  if (score.notes.length && ((tab.kind !== 'transcription' && !existingAdaptation(slug, study, score)) ||
      !creditsFilm)) throw Error('Missing concert tab credit for this performance');
}

export function guideCredit(map) {
  return Provenance.validate({
    kind: 'exercise', writtenBy: 'Riftbook',
    description: 'Concert exercises follow the timed chord changes. Riftbook suggests the notes and fingerings. Hear it plays a synthesized example.',
    sources: map.sources, informedBy: [], checked: null
  });
}

export function credits() {
  const entries = [];
  for (const [slug, id] of Object.entries(catalog)) {
    const study = JSON.parse(read('examples/' + slug + '.json'));
    validatePublicLesson(slug, study, maps[slug], scores[id]);
    entries.push('### ' + study.title);
    for (const r of [study.provenance, maps[slug], guideCredit(maps[slug])]) {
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
