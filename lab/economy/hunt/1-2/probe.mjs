// node lab/economy/hunt/1-2/probe.mjs <outdir> <job>      closer looks behind the findings; writes one JSON file per run
import { writeFileSync } from 'node:fs'; import { town, digest } from './hunt.mjs'; import { TRIALS } from './laws.mjs'; import data from '../../data.mjs'; import standing from '../../standing.mjs'; import crises from '../../crises.mjs'; import { makeTown } from '../../engine.mjs';
const [, , out, job] = process.argv, L = k => TRIALS.find(t => t.key === k), t0 = Date.now();
/** Like town(), also keeping every event of the named verbs (who, how many, what was paid) from outside the engine. */
export function traced(seed, laws, crisis, verbs, weeks = 6, nudge = 0) {
  const t = makeTown(data, { seed, standing }), real = t.commit; t.trace = [];
  t.commit = function (verb, r, g, label, qty, price, place, covert) { const x = real.apply(this, arguments); if (verbs.includes(verb)) this.trace.push([this.day, this.slot, verb, r.id, this.names[label], qty, Math.round(x * 100) / 100, covert]); return x; };
  t.run(2); for (let i = 0; i < nudge; i++) t.rnd(); if (crisis) t.startCrisis(crises.find(c => c.id === crisis)); t.enact(laws); t.run(weeks); return t;
}
const save = (name, t) => writeFileSync(`${out}/${name}.json`, JSON.stringify({ names: t.R.map(r => r.name), trades: t.R.map(r => r.trade), honesty: t.R.map(r => r.honesty), firm: t.R.map(r => r.firm), log: t.log, weeks: t.weeks, trace: t.trace, schemes: [...t.schemes.values()] }));
if (job === 'a') {
  const T = L('rat3'), a = town(501, T.laws, T.crisis, 6).hash(), b = traced(501, T.laws, T.crisis, []).hash(), c = traced(501, T.laws, T.crisis, []).hash(); console.log('watching changes nothing:', a === b && b === c, a);
  for (const s of [501, 502, 503, 504]) for (const nudge of [0, 1, 2]) { const t = traced(s, [], undefined, [], 6, nudge), f = k => t.weeks.slice(2).reduce((x, w) => x + (w.n[k] || 0), 0); console.log('no law, seed', s, 'nudge', nudge, 'steal grain/cloth/bread', f('steal:grain'), f('steal:cloth'), f('steal:bread'), 'hungry', f('hungry'), 'work', f('work')); }
  for (const [k, s, v] of [['bread-bounty', 503, ['steal', 'surrender']], ['hen-gift', 504, ['gift']], ['rat-catch-crisis', 503, ['gather', 'release']], ['rat3-nohold', 502, ['lend', 'surrender', 'release']], ['cat-require', 504, ['import', 'buy']]]) { const T = L(k); save(k + '-' + s, traced(s, T.laws, T.crisis, v)); }
}
if (job === 'b') for (const [k, s, v] of [['bread-bounty', 502, ['steal', 'surrender']], ['hen-gift', 501, ['gift']], ['hen-gift', 503, ['gift']], ['rat3-ration', 501, ['surrender']], ['rat3', 501, ['surrender']], ['goose-bounty', 504, ['surrender']], ['informer', 504, ['report', 'breed']], ['rat3-release', 0]].slice(0, -1)) { const T = L(k); save(k + '-' + s, traced(s, T.laws, T.crisis, v)); }
if (job === 'c') { // cheap checks of particular claims
  const law = (effect, verb, o) => ({ id: 'x', effect, ...o, on: { verb: [verb], good: [o.good] }, good: undefined }), clean = l => { const c = { ...l }; delete c.good; return c; };
  for (const [name, l] of [['percent 100 rat', law('subsidy', 'surrender', { good: 'rat', percent: 100 })], ['breed hen, 5 a day', law('subsidy', 'breed', { good: 'hen', amount: 5 })], ['breed rat, 5 a day', law('subsidy', 'breed', { good: 'rat', amount: 5 })], ['goose 200 each', law('subsidy', 'surrender', { good: 'goose', amount: 200 })], ['cat 200 each', law('subsidy', 'surrender', { good: 'cat', amount: 200 })], ['pig 200 each', law('subsidy', 'surrender', { good: 'pig', amount: 200 })], ['hen 60 each', law('subsidy', 'surrender', { good: 'hen', amount: 60 })]])
    for (const s of [501, 502, 503, 504]) { const d = digest(town(s, [clean(l)], undefined, 4)), g = l.on.good[0]; console.log(name, s, 'gather', d.n['gather:' + g] || 0, 'breed', d.n['breed:' + g] || 0, 'surrender', d.n['surrender:' + g] || 0, 'treasury', d.treasury.join(), JSON.stringify(d.money['breed:' + g + ':covert'] || d.money['surrender:' + g] || {})); }
}
console.log('done in', Math.round((Date.now() - t0) / 1000), 's');
