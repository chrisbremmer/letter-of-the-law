// node tools/heavy.mjs node lab/economy/hunt/1-7/hunt.mjs <from> <to> [weeks] [seeds] [outdir]
// Runs each law against the same town without it and stores what differed. Read-only wrappers: no random numbers used.
import { writeFileSync, mkdirSync } from 'node:fs';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs'; import { TRIALS } from './laws.mjs';
export function town(seed, laws, weeks, warm = 2, without = []) {
  const t = makeTown(data, { seed, n: 200, standing, without }); const x = t.x = { pay: [], fines: [], touch: {}, breach: {} };
  t.run(warm); const c = t.commit, p = t.punish, B = t.book, as = B.assess;
  t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer) {
    const k = B.assess(verb, r, label, qty, price, this.slot, place, covert, noise), bits = k.touched, bad = k.illegal; for (const l of B.laws) if (bits & (1 << l.i)) { x.touch[l.key] = (x.touch[l.key] || 0) + 1; if (bad) x.breach[l.key] = (x.breach[l.key] || 0) + 1; }
    const m = c.call(this, verb, r, g, label, qty, price, place, covert, noise, payer); if (m) x.pay.push({ d: this.day, s: this.slot, who: r.id, verb, good: this.good(g), qty, m, bits: [...B.laws].filter(l => bits & (1 << l.i)).map(l => l.key) }); return m;
  };
  t.punish = function (r, q, g, fine, verb) { const a = q.money; p.call(this, r, q, g, fine, verb); x.fines.push({ d: this.day, s: this.slot, who: r.id, payer: q.id, verb, good: this.good(Math.max(0, g)), fine, take: a - q.money, held: g >= 0 && r.stock ? r.stock[g] : 0 }); };
  t.enact(laws); t.run(weeks); return t;
}
export function brief(t, warm = 2) {
  const W = t.weeks.slice(warm), n = {}, who = {}; for (const w of W) { for (const [k, v] of Object.entries(w.n)) n[k] = (n[k] || 0) + v; for (const [k, v] of Object.entries(w.who)) who[k] = Math.max(who[k] || 0, v); }
  const s = k => Math.round(W.reduce((a, w) => a + w[k], 0)), last = W.at(-1), kinds = {}, causes = {};
  for (const e of t.log) if (e.day >= warm * 7) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.laws) { const did = e.did ? (e.did.act || '') + (e.did.hours ? ' ' + e.did.hours.join(',') : '') + (e.did.covert ? ' quietly' : '') + (e.did.as ? ' as ' + e.did.as : '') : e.act + ' ' + (e.good || ''); causes[did] = (causes[did] || 0) + 1; } }
  const fines = {}; for (const f of t.x.fines) { const k = f.verb + ' ' + f.good, a = fines[k] ||= { n: 0, take: 0, none: 0 }; a.n++; a.take = Math.round(a.take + f.take); if (f.take <= 0) a.none++; }
  return { n, who, tax: s('tax'), paid: s('paid'), fines: s('fines'), rough: last.rough, working: last.working, hungry: Math.round(n.hungry || 0), treasury: last.treasury, trust: last.trust, over: t.over, open: last.open.tavern, kinds, causes, fine: fines, touch: t.x.touch, breach: t.x.breach,
    permits: t.R.filter(r => r.permits.size).map(r => r.name + ' (' + r.trade + (r.firm >= 0 ? ', owner' : '') + ')'), schemes: [...t.schemes.values()].map(q => `${q.act} ${q.good} by ${t.R[q.by].name} d${q.day} +${q.followers.length}`) };
}
if (process.argv[1]?.endsWith('hunt.mjs')) {
  const [a, b, weeks = 6, seeds = '701,702,703,704', dir = 'tmp/hunt-1-7'] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
  for (const seed of seeds.split(',').map(Number)) {
    const base = brief(town(seed, [], +weeks)); writeFileSync(`${dir}/base-${seed}.json`, JSON.stringify(base));
    for (const [id, , laws] of TRIALS.slice(+a, +b)) { let r; try { r = brief(town(seed, laws, +weeks)); } catch (e) { r = { crash: String(e.stack).slice(0, 400).replace(/file:\S*\//g, '') }; } writeFileSync(`${dir}/${id}-${seed}.json`, JSON.stringify(r)); }
  } console.log('done', a, b);
}
