// Each law against the same town without it. The wrappers read only: they use no random numbers.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import data from '../../data.mjs'; import standing from '../../standing.mjs'; import { makeTown } from '../../engine.mjs'; import { TRIALS } from './laws.mjs';
export const WARM = 2, SEEDS = [901, 902, 903, 904];
export function town(seed, laws, weeks = 6, without = []) {
  const t = makeTown(data, { seed, n: 200, standing, without }), x = t.x = { fines: [], share: [], pay: [] }; t.run(WARM);
  const p = t.punish, w = t.warm, c = t.commit;
  t.warm = function (a, b, d) { if (d === 0.05) x.share.push([this.day, b.id, a.id]); return w.call(this, a, b, d); };                 // b gave a their supper
  t.punish = function (r, q, g, a, verb) { const had = q.money, stock = g >= 0 && r.stock ? r.stock[g] : 0; p.call(this, r, q, g, a, verb); x.fines.push({ d: this.day, s: this.slot, who: r.id, payer: q.id, verb, good: this.good(Math.max(0, g)), fine: a.fine, take: had - q.money, had, held: stock, jail: q.jail, law: this.book.laws[a.main]?.key }); };
  t.commit = function (verb, r, g, label, qty, price, place, covert, noise, payer, side, mask) { const m = c.call(this, verb, r, g, label, qty, price, place, covert, noise, payer, side, mask); if (m) x.pay.push({ d: this.day, s: this.slot, who: r.id, verb, good: this.good(g), qty, m }); return m; };
  t.enact(laws); t.run(weeks); return t;
}
export function brief(t) {
  const W = t.weeks.slice(WARM), n = {}, laws = {}, kinds = {}, causes = {}, fines = {}, last = W.at(-1);
  for (const w of W) { for (const [k, v] of Object.entries(w.n)) n[k] = (n[k] || 0) + v / W.length; for (const [k, v] of Object.entries(w.laws)) { const a = laws[k] ||= { paid: 0, taxed: 0, fines: 0 }; for (const q in a) a[q] += v[q]; } }
  for (const e of t.log) if (e.day >= WARM * 7) { kinds[e.kind] = (kinds[e.kind] || 0) + 1; if (e.laws) { const d = e.did ? [e.did.act, e.did.hours?.join(','), e.did.good, e.did.covert && 'quietly', e.did.as && 'as ' + e.did.as].filter(Boolean).join(' ') : [e.act, e.good, e.to].filter(Boolean).join(' '), k = d + ' <' + e.laws.map(l => l.law).join('+') + '>'; causes[k] = (causes[k] || 0) + 1; } }
  for (const f of t.x.fines) { const a = fines[f.law + ': ' + f.verb + ' ' + f.good] ||= { n: 0, take: 0, broke: 0, people: new Set() }; a.n++; a.take += f.take; if (f.take < 1) a.broke++; a.people.add(f.who); } for (const a of Object.values(fines)) { a.people = a.people.size; a.take = Math.round(a.take); }
  const bad = []; for (const r of t.R) { if (!Number.isFinite(r.money)) bad.push(r.name + ' money ' + r.money); r.stock.forEach((q, g) => { if (!Number.isFinite(q) || q < -1e-9) bad.push(`${r.name} ${t.names[g]} ${q}`); }); }
  const h = t.R.map(r => [Math.round(r.money * 100), r.house, r.job, r.trade, r.act].join()).join('|');
  const rich = t.R.slice().sort((a, b) => a.money - b.money), q = i => Math.round(rich[i].money);
  return { state: h, n, laws, kinds, causes, fines, bad, treasury: W.map(w => Math.round(w.treasury)), trust: W.map(w => Math.round(w.trust)), working: W.map(w => w.working), rough: last.rough, over: t.over, overWeek: t.over ? 1 : 0, open: last.open.tavern, price: last.price, money: [q(20), q(100), q(180)],
    permits: t.R.filter(r => r.permits.size).length, fronts: t.F.filter(f => f.paper !== f.purse).length, schemes: [...t.schemes.values()].map(s => `${s.act} ${s.good || ''} by ${t.R[s.by].name} d${s.day} +${s.followers.length} <${s.laws.join('+')}>`) };
}
/** Everything a story needs, so that no run has to be repeated: people, fines, suppers given and the whole log. */
export const record = t => ({ people: t.R.map(r => ({ name: r.name, trade: r.trade, honesty: +r.honesty.toFixed(2), daring: +r.daring.toFixed(2), money: Math.round(r.money), firm: r.firm >= 0 ? t.F[r.firm].kind.kind : null, house: r.house, friends: r.friends, permits: [...r.permits], rats: r.stock[t.names.indexOf('rat')] })), fines: t.x.fines, share: t.x.share, pay: t.x.pay.filter(p => p.verb !== 'reside' || Math.abs(p.m) > 14).slice(0, 20000), log: t.log.filter(e => e.day >= WARM * 7) });
if (process.argv[1]?.endsWith('hunt.mjs')) {
  // node tools/heavy.mjs node lab/economy/hunt/2-7/hunt.mjs <seconds> <part 0|1> [ids]   works through what is still missing, then stops
  const [secs = 60, part = 0, ids] = process.argv.slice(2), dir = 'tmp/hunt-2-7', t0 = Date.now(); mkdirSync(dir, { recursive: true }); let n = 0;
  const list = ids ? ids.split(',').map(i => TRIALS.find(t => t[0] === i)) : TRIALS, jobs = [['base', '', []], ...list].flatMap(([id, , l]) => SEEDS.map(s => [id, l, s]));
  for (const [id, laws, s] of jobs) {
    const f = `${dir}/${id}-${s}.json`; if ((+part < 2 && s % 2 !== +part) || existsSync(f)) continue; if (Date.now() - t0 > secs * 1000) { console.log('more', n); process.exit(3); }
    let r; try { const t = town(s, laws); r = brief(t); writeFileSync(f + '.gz', gzipSync(JSON.stringify(record(t)))); } catch (e) { r = { crash: String(e.stack).slice(0, 500).replace(/file:\S*\//g, '') }; } writeFileSync(f, JSON.stringify(r)); n++;
  } console.log('all done', n);
}
