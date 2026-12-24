// What a law makes the town hand out, what it makes sellers count, and who shares a tax. Hooks of sim/features.js.
//
// Gifts: { effect: 'subsidy', on: { verb: ['dole'], good }, gives: n } hands n of a good to everybody the law covers who comes for it, each
// day or each week. `kind` on a bounty: the same worth in goods. The town takes them from its store, then buys them like anybody else.
// Limits: a ban with `over` and `period` on selling or on opening is a number a shop can count to. It stops when it gets there, or carries
// on if the next sale is worth more than the fine. A tax with `heirs` goes to whoever the law names, shared out the next morning.
import { AX } from './data.js';
import { heirs } from './penalties.js';

const net = (a) => a.money + a.push - a.penalty;
/** The hour when the town's counter opens. */
const COUNTER = 4;

// ---- goods from the town ----------------------------------------------------------------------------------------------------
/** Takes up to n of a good from the store, then from the cheapest shops, paying what they ask. Returns how many came of it. */
function fetch(T, g, n, l, who) {
  let got = Math.min(n, Math.floor(T.store[g])), cost = 0; T.store[g] -= got;
  while (got < n) {
    let f = null; for (const x of T.F) if (x.stock[g] >= 1 && x.mine.some((c) => c.out === g) && (f === null || x.price[g] < f.price[g])) f = x; if (f === null) break;
    const q = Math.min(n - got, Math.floor(f.stock[g]), Math.floor(Math.max(0, T.treasury + T.credit - cost) / Math.max(0.01, f.price[g]))); if (q < 1) break; const sum = q * f.price[g];
    f.stock[g] -= q; f.sold[g] += q; T.R[f.purse].money += sum; got += q; cost += sum; if (T.rec.on) T.rec.income({ who: f.purse, source: 'sales', sum }); }
  if (cost > 0) { T.chest(-cost, 'payment', l.statute, who); T.sum.paid += cost; } return got;
}
/** Whoever the law names may come for it. They do if it is worth the walk to them: to eat, or to sell. */
function dole(T, h) {
  const B = T.book; if (B.broke) return; for (const l of B.by.dole) {
    if (B.asleep(l) || !B.inTime(l, h)) continue; let line = 0; const told = (T.notes.doles ??= new Map()), week = (T.day / 7) | 0;
    for (let i = 0; i < T.R.length; i++) {                                                        // another end of the town comes first each day
      const r = T.R[(i + T.day * 29) % T.R.length]; if (r.jail > 0 || (!l.daily && r.id % 7 !== B.wd) || !B.covers(l, r, B.home(r))) continue;
      let g = -1, best = 0; for (const k of l.goodSet) { const v = T.V(r, k) * (T.store[k] >= l.gives || T.F.some((f) => f.stock[k] >= 1 && f.mine.some((c) => c.out === k)) ? 1 : 0.01); if (v > best) { best = v; g = k; } }
      const gain = best * l.gives - 0.3 - 0.7 * r.sloth; if (g < 0 || gain <= 0) continue; line++;
      const n = fetch(T, g, l.gives, l, r.id), worth = n * T.street[g]; r.stock[g] += n; r.given += worth; if (n > 0) T.account(r, l, worth, false); if (!T.rec.on) continue;
      T.rec.claim({ who: r.id, law: l.statute, good: g, n, act: 'soup', paid: worth, owed: (l.gives - n) * T.street[g], place: line }); if (n > 0) T.rec.gift({ from: -1, to: r.id, good: g, n });
      if (told.get(r.id) !== week) { told.set(r.id, week); T.tellWhy(r, 'soup', g, [{ law: l.statute, instead: 'idle', gain: Math.round(gain * 10) / 10 }], 'once'); }
    } }
}
/** A bounty in goods: the coins that commit() has just paid go back to the chest, and the goods come over the counter. No goods: they keep the coins. */
function inKind(T, r, verb, qty, c) {
  const B = T.book, p = c.payer ?? r, a = B.list(verb, c.label); if (a === undefined || B.broke || c.covert || p.id < 0) return;
  for (const l of a) if (l.kind !== undefined && !B.asleep(l) && B.hits(l, verb, r, c.label, c.slot, c.place, 0)) {
    const g = B.goods.indexOf(l.kind.good), n = Math.floor(qty * l.kind.n); if (n < 1 || p.money < qty * l.amount) continue;
    const each = l.amount / l.kind.n, had = Math.min(n, Math.floor(Math.max(0, T.treasury + T.credit) / each)); T.chest(had * each, 'payment', l.statute, p.id); p.money -= had * each; const got = fetch(T, g, had, l, p.id);
    if (got < had) { p.money += (had - got) * each; T.chest(-(had - got) * each, 'payment', l.statute, p.id); } p.stock[g] += got; if (T.rec.on && got > 0) T.rec.gift({ from: -1, to: p.id, good: g, n: got }); }
}

// ---- limits that a shop can count to --------------------------------------------------------------------------------------------
const PROFIT = 0.35, limited = (l) => l.counts && l.effect === 'ban' && l.over > 0, had = (l, who) => l.used.get(who.id) || 0;
/** How many more of these may be sold today, by what this seller fears and hopes. law: whose limit it is. */
function left(T, o) {
  const B = T.book, a = B.list(o.verb, o.label); let n = Infinity, law = null; if (a === undefined || o.covert) return { n, law };
  for (const l of a) if (limited(l) && !B.asleep(l) && B.hits(l, o.verb, o.who, o.label, T.slot, o.place, 0)) {
    const q = Math.max(0, l.over - had(l, o.who)); if (q >= n) continue;
    const fear = B.fear(B.sting(l, o.who, o.by), o.by, 0.4 * l.enforce * B.load) + 3 * o.by.honesty; if (fear > PROFIT * o.price * 2) { n = q; law = l; } }
  return { n, law };
}
function count(T, offers) {
  for (const o of offers) { if (o.verb === 'import' || !(o.by.id >= 0)) continue; const x = left(T, o); if (x.law === null) continue; if (x.n < o.n) o.n = Math.floor(x.n);
    if (x.n < 1 && T.rec.on && (o.f === null ? o.by.stock[o.g] : o.f.stock[o.g]) >= 1) stopped(T, o.by, 'keep', 'sell', o.g, x.law, PROFIT * o.price * 2); }
}
function stopped(T, r, act, instead, good, l, gain) {
  const list = (T.notes.limits ??= new Map()), k = `${r.id} ${act} ${good}`, week = (T.day / 7) | 0; if (list.get(k) === week) return; list.set(k, week);
  T.tellWhy(r, act, good, [{ law: l.statute, instead, gain: Math.round(gain * 10) / 10 }], 'day');
}
/** For the log: the next batch would be one too many, and it is not worth the fine. */
function full(T, r, q, c) {
  const B = T.book, own = c.payer ?? r; for (const l of B.list('make', c.label) ?? []) if (limited(l) && r.firm >= 0 && !B.asleep(l) && had(l, r) + q > l.over && had(l, r) <= l.over && B.hits(l, 'make', r, c.label, c.slot, c.place, 0))
    stopped(T, own, 'keep', 'make', c.label, l, B.fear(B.sting(l, r, own), own, 0.4 * l.enforce * B.load) + 3 * own.honesty); }
/** H.term, before the first resident looks at what is on offer. */
export function term(T) { const B = T.book, now = T.day * 12 + T.slot; if (!B.limits || B.looked === now) return; B.looked = now; count(T, T.offers); }
/** H.did: another one gone, something to hand over, something to put by. */
export function did(T, r, verb, good, qty, c) {
  const B = T.book; if (B.limits && verb === 'make' && T.rec.on) full(T, r, qty, c); if (B.limits && (verb === 'sell' || verb === 'swap')) count(T, T.offers.filter((o) => o.who === r));
  if (B.kinds && qty > 0) inKind(T, r, verb, qty, c); if (B.heirs.length) putBy(T);
}

/** H.dawn: the doors go back to the hours the owner had in mind. H.slot(0): and are cut down to as many as the law allows, the best ones. */
export function dawn(T) { for (const f of T.F) if (f.meant) { if (f.cut === f.open.join()) f.open = f.meant; f.meant = null; } share(T); }
function hours(T) {
  const B = T.book; for (const l of B.by.operate) {
    if (!limited(l) || B.asleep(l)) continue; for (const f of T.F) {
      const who = T.R[f.paper], own = T.R[f.purse], g = f.mine[0].out; if (T.D.PLACES[f.at].outside) continue;
      const open = [...f.open.keys()].filter((h) => f.open[h] && B.hits(l, 'operate', who, g, h, f.place, f.kind.loud || 0)); if (open.length <= l.over - had(l, who)) continue;
      const keep = B.bits, { each } = T.hours(f); B.bits = keep; const worth = (h) => (Number.isFinite(each[h]) ? each[h] : 0), fear = B.fear(B.sting(l, who, own), own, 0.4 * l.enforce * B.load) + 3 * own.honesty;
      const off = open.sort((a, b) => worth(b) - worth(a) || a - b).slice(Math.max(0, Math.floor(l.over - had(l, who)))).filter((h) => worth(h) < fear); if (!off.length) continue;
      f.meant ??= f.open; f.open = f.open.slice(); for (const h of off) f.open[h] = 0; f.cut = f.open.join(); T.tally(AX.shift, own, 0, 1); if (T.rec.on) stopped(T, own, 'shift', 'open', 0, l, off.reduce((s, h) => s + fear - worth(h), 0));
    } }
}

// ---- taxes that go to somebody --------------------------------------------------------------------------------------------------------
/** What came in under a law since somebody last looked. The town's own books begin again each Monday. */
function putBy(T) { for (const l of T.book.heirs) { const now = T.reckon.get(l.statute)?.taxed ?? 0, seen = l.seen ?? 0; if (now !== seen) { l.pot = (l.pot ?? 0) + Math.max(0, now < seen ? now : now - seen); l.seen = now; } } }
/** The town hands on this morning what came in yesterday. */
function share(T) {
  for (const l of T.book.heirs) if (l.pot > 0) {
    const got = heirs(T, l.heirs, null, null, null, -9), sum = Math.min(l.pot, Math.max(0, T.treasury + T.credit)); l.pot = 0; if (got === null || sum <= 0) continue; const each = sum / got.length; T.chest(-sum, 'payment', l.statute); T.sum.paid += sum;
    for (const x of got) { x.money += each; x.given += each; T.account(x, l, each, false); if (T.rec.on) T.rec.income({ who: x.id, source: 'gift', sum: each }); } }
}
/** H.slot */
export function slot(T, h) { const B = T.book; if (h === 0 && B.limits && B.by.operate !== undefined) hours(T); if (h === COUNTER && B.by.dole !== undefined) dole(T, h); }
