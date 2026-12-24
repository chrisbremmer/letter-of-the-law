// node tools/heavy.mjs node lab/economy/hunt/2-4/story.mjs <law id> <seed> [weeks] > file   the whole log of one town in words, plus the hiring ledger. Search the file for a name.
import { LAWS } from './laws.mjs'; import { go, read } from './lib.mjs';
const [id, seed, weeks = 6] = process.argv.slice(2), t = go({ seed: +seed, laws: LAWS.find(l => l[0] === id)?.[2] || [], weeks: +weeks }), nm = i => i === undefined || i < 0 ? 'the town' : t.R[i].name, say = x => x ? Object.entries(x).filter(([, v]) => v != null && v !== true).map(([k, v]) => k === 'act' ? v : k + ' ' + v).join(' ') : '';
for (const r of t.R) console.log('PERSON', r.id, r.name, r.trade, r.firm >= 0 ? 'owns ' + r.firm : 'job ' + r.job, 'money', Math.round(r.money), 'honesty', r.honesty.toFixed(2), 'daring', r.daring.toFixed(2), 'wit', r.wit.toFixed(2), 'permits', [...r.permits].join());
const ev = [...t.x.crew.map((e, i) => ({ ...e, crew: 1, i })), ...t.log.map((e, i) => ({ ...e, i }))].sort((a, b) => a.day - b.day || a.i - b.i);
for (const e of ev) { if (e.crew) { console.log(`d${e.day} CREW ${nm(e.own)} ${e.act} ${nm(e.who)} (firm ${e.firm} ${t.F[e.firm].kind.kind})`); continue; }
  const { day, slot, kind, who, other, from, by, laws, did, i, payer, ...rest } = e;
  console.log(`d${day} h${slot * 2} ${kind} ${who !== undefined ? nm(who) : ''} ${say(did)} ${other !== undefined ? 'other ' + nm(other) : ''} ${from !== undefined ? 'from ' + nm(from) : ''} ${payer !== undefined ? 'paid by ' + nm(payer) : ''} ${say(rest)}${laws ? ' BECAUSE ' + laws.map(l => `${l.law}: else ${say(l.instead)} gain ${l.gain}`).join('; ') : ''}`); }
console.log('READ', JSON.stringify(read(t)));
