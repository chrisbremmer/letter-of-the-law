// node lab/economy/hunt/2-7/facts.mjs   questions put to the stored logs
import { existsSync, readdirSync } from 'node:fs'; import { load } from './story.mjs'; import { SEEDS } from './hunt.mjs'; import { TRIALS } from './laws.mjs';
const all = TRIALS.flatMap(([id]) => SEEDS.filter(s => existsSync(`tmp/hunt-2-7/${id}-${s}.json.gz`)).map(s => [id, s]));
let shelterFed = 0, shelterAll = 0, repFed = 0, repAll = 0; const shows = [], beyond = {}, fines = {};
for (const [id, s] of all) {
  const t = load(id, s), nm = i => t.people[i]?.name;
  // silence and suppers: had the witness lately been fed by the culprit?
  for (const e of t.log) if (e.kind === 'shelter' || e.kind === 'report') { const fed = t.share.filter(([d, giver, taker]) => giver === e.other && taker === e.who && d < e.day && d >= e.day - 28).length; if (e.kind === 'shelter') { shelterAll++; if (fed) { shelterFed++; shows.push(`${id} ${s} d${e.day} ${nm(e.who)} kept quiet about ${nm(e.other)} (${e.act} ${e.good || ''}), who had fed them ${fed} times`); } } else { repAll++; if (fed) repFed++; } }
  for (const e of t.log) if (e.kind === 'theft') { const k = beyond[id] ||= { beyond: 0, town: 0 }; k[e.place === 'beyond' ? 'beyond' : 'town']++; }
  const caughtAway = t.fines.filter(f => f.verb === 'steal').length; (fines[id] ||= []).push(caughtAway);
}
console.log('kept quiet', shelterAll, 'of whom lately fed by the culprit', shelterFed, '| reported', repAll, 'of whom lately fed', repFed); console.log(shows.slice(0, 25).join('\n'));
console.log('thefts first noted that week, beyond the boundary / in town', Object.entries(beyond).filter(([, v]) => v.beyond).map(([k, v]) => `${k} ${v.beyond}/${v.town}`).join('; '));
