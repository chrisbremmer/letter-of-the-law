// node tools/heavy.mjs node lab/economy/hunt/2-1/dump.mjs <out folder> <seeds,> <ids,>   Saves the engine's own event log with names, so stories can be read without running the town again.
import { writeFileSync } from 'node:fs'; import { HUNT } from './laws.mjs'; import { town } from './hunt.mjs';
const [dir, seeds, ids] = process.argv.slice(2);
for (const id of ids.split(',')) for (const seed of seeds.split(',')) { const h = HUNT.find(h => h.id === id), t = town({ seed: +seed, laws: h.laws, crisis: h.crisis, check: false }), n = i => i === undefined ? undefined : i < 0 ? 'a stranger' : t.R[i].name;
  const log = t.log.filter(e => e.day >= 14).map(e => ({ ...e, who: n(e.who), other: n(e.other), from: n(e.from), payer: n(e.payer), folk: e.folk?.map(n), firmId: e.firmId }));
  writeFileSync(`${dir}/${id}-${seed}.json`, JSON.stringify({ log, folk: t.R.map(r => ({ name: r.name, trade: r.trade, honesty: Math.round(r.honesty * 100), daring: Math.round(r.daring * 100), money: Math.round(r.money), trust: Math.round(r.trust), friends: r.friends.map(n), firm: r.firm })), schemes: [...t.schemes.values()].map(s => ({ ...s, by: n(s.by), followers: s.followers.length })) })); }
