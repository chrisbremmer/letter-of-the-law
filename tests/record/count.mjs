// A week counted twice. One copy of the town is written down by the recorder and playback. Its twin has no recorder at all: here its own methods
// are watched and its state is read, and the two counts are compared, kind by kind. audit(town, book) -> { bad: [text], seen: {KIND: n}, ... }.
// As a program: node tools/heavy.mjs node tests/record/count.mjs 3 8 21     every book below on these seeds
import { pathToFileURL } from 'node:url';
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { createPlayback } from '../../game/sim/playback.js';
import { AX, ROUGH } from '../../game/sim/data.js';

export const L = (effect, verb, { good, noise, id = 'L1', ...o } = {}) => ({ id, statute: id, effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, ...o });
export const BOOKS = {
  nothing: [[]], 'rat bounty': [[L('subsidy', ['surrender'], { good: ['rat'], amount: 4 })], { id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } }],
  'bread cap': [[L('cap', ['sell', 'swap'], { good: ['bread'], amount: 3, fine: 60 })]], 'bread price': [[L('cap', ['sell'], { good: ['bread'], amount: 1, fine: 90 })]],
  'must keep a cat': [[L('require', ['hold'], { good: ['cat'], limit: 1, fine: 25 })]], 'must keep a bucket': [[L('require', ['hold'], { good: ['bucket'], limit: 1, fine: 40 })]],
  'bread sales paid': [[L('subsidy', ['sell'], { good: ['bread'], amount: 3 })]], 'cloth sales paid': [[L('subsidy', ['sell'], { good: ['cloth'], amount: 6 })]],
  'no noise': [[L('ban', ['operate'], { noise: 1, when: { from: 20, to: 24 }, fine: 60 })], { id: 'sailors', weeks: 2, dials: { crowd: 40, purse: 40, revel: 0.6 } }],
  'drink licence': [[L('license', ['sell'], { good: ['ale', 'cordial', 'gin'], amount: 40, limit: 1, fine: 80 })]], 'gin duty': [[L('tax', ['import'], { good: ['gin'], amount: 4, fine: 60 })]],
  'crew tax': [[L('tax', ['employ'], { amount: 30, over: 4, fine: 60 })]], informers: [[L('subsidy', ['report'], { amount: 12 }), L('ban', ['sell'], { id: 'L2', good: ['ale'], fine: 40 })]],
  'fishers paid': [[L('subsidy', ['reside'], { amount: 12, who: { trade: ['fisher'] } })]], 'rent cap': [[L('cap', ['let', 'swap'], { good: ['lodging', 'board'], amount: 2, fine: 90 })]],
  'grain ban': [[L('ban', ['import'], { good: ['grain'], fine: 90 })], { id: 'fear', weeks: 2, dials: { fear: 0.8, luck: { oven: 0.4 } } }], 'theft paid': [[L('subsidy', ['steal'], { amount: 9 })]],
  'one bolt of cloth': [[L('ban', ['hold'], { good: ['cloth'], over: 1, fine: 40 })]], 'two sacks of grain': [[L('ban', ['hold'], { good: ['grain', 'bread'], over: 2, fine: 60 })]], 'must keep a bucket and a cat': [[L('require', ['hold'], { good: ['bucket'], limit: 1, fine: 60 }), L('require', ['hold'], { id: 'L2', good: ['cat'], limit: 1, fine: 60 })]],
  fire: [[], { id: 'fire', weeks: 2, dials: { dry: 6 } }] };

/** The twin's own account of its week. */
function watched(t) {
  const x = { sums: {}, first: new Map(), shelves: new Map(), hours: [], served: new Set(), asleep: new Set(), woken: new Set(), lines: new Set(), counter: [],  made: new Map(), used: new Map(), ship: new Map(), licences: 0, bonds: 0, sins: 0,
    caught: 0, calls: 0, imports: new Map(), early: new Set(), stocks: [], moved: [], staff: [], days: new Uint8Array(t.n), houses: [], roofless: [], trades: 0, gifts: 0, steals: 0, money: t.R.map((r) => r.money) };
  const around = (name, f) => { const old = t[name]; t[name] = function (...a) { return f((...b) => old.apply(this, b), a); }; }, add = (m, k, n) => m.set(k, (m.get(k) ?? 0) + n);
  let lodged = null; const day0 = t.day, at = () => `${t.day} ${t.slot}`; let inShop = false, dawn = false;
  around('commit', (go, a) => { const [verb, r, g, , qty] = a; add((x.sums[verb] ??= new Map()), t.names[g], qty); if (dawn && t.slot === 6 && r.id >= 0) x.early.add(`${t.day} ${r.id} ${g}`); if (verb === 'import' && !a[7]) add(x.imports, `${t.day} ${t.names[g]}`, qty); return go(...a); });
  around('openShops', (go, a) => { go(...a); for (const o of t.offers) { if (!o.f) continue; const k = `${t.day} ${o.f.id} ${t.names[o.g]}`; if (!x.first.has(k)) x.first.set(k, [o.price, t.names[o.label]]); }
    for (const f of t.F) if (f.open[t.slot]) for (const c of f.mine) { const k = `${t.day} ${f.id} ${t.names[c.out]}`; if (!x.shelves.has(k)) x.shelves.set(k, [f.stock[c.out], 0]); } });
  around('take', (go, a) => { const got = go(...a); if (got && a[1].f) x.served.add(`${at()} ${a[0].id < 0 ? 193 - a[0].id : a[0].id} ${a[1].f.id}`); return got; });
  around('shop', (go, a) => { inShop = true; go(...a); inShop = false; });
  around('take', (go, a) => { const got = go(...a), o = a[1]; if (got && o.f) x.counter.push([t.day, t.slot, o.f.id, a[0].id < 0 ? 193 - a[0].id : a[0].id, got]); return got; });
  around('tally', (go, a) => { if (a[0] === AX.queue && inShop) x.lines.add(`${t.day} ${a[1].id}`); return go(...a); });
  around('feel', (go, a) => { if (a[2] === 'sleepless nights') x.woken.add(`${t.day} ${a[0].id}`); return go(...a); });
  around('produce', (go, a) => { const f = a[0], was = Float64Array.from(f.stock); go(...a); f.stock.forEach((n, g) => { if (n > was[g]) add(x.made, `${f.id} ${t.names[g]}`, n - was[g]); else if (n < was[g]) add(x.used, t.names[g], was[g] - n); }); });
  around('license', (go, a) => { x.licences++; return go(...a); }); around('punish', (go, a) => { x.caught++; return go(...a); }); around('sin', (go, a) => { x.sins++; return go(...a); });
  around('warm', (go, a) => { const [p, q] = a, v = t.bond(p, q), out = go(...a), w = t.bond(p, q); if ((v <= 0.15 && w > 0.15) || (v >= -0.15 && w < -0.15)) x.bonds++; return out; });
  around('dawn', (go, a) => { const trade = t.R.map((r) => r.trade); dawn = true; go(...a); dawn = false; x.trades += t.R.filter((r, i) => r.trade !== trade[i]).length; x.hours.push(t.F.map((f) => [f.open, f.usual].map((o) => o.reduce((m, y, h) => (y ? m | 1 << h : m), 0))));
    x.houses.push(t.H.map((h) => h.folk.slice())); x.roofless.push(t.R.filter((r) => r.house < 0).map((r) => r.id)); x.staff.push(t.F.map((f) => f.staff.length)); });
  for (let s = 0; s < 84; s++) {
    const day = t.day, h = t.slot, cargo = Float64Array.from(t.shipStock); if (h === 0) lodged = t.R.map((r) => r.house); t.stepSlot();   // moves are at dawn
    if (h === 3) t.shipStock.forEach((n, g) => { const had = Math.max(n, cargo[g]); if (had >= 1) x.ship.set(`${day} ${t.names[g]}`, had); });
    for (const r of t.R) if (r.act === AX.sleep) { const home = h < 3 ? lodged[r.id] : r.house; x.asleep.add(`${day} ${h} ${r.id} ${home < 0 ? ROUGH : t.H[home].spot}`); }
    for (const f of t.F) if (f.open[h]) for (const c of f.mine) { const e = x.shelves.get(`${day} ${f.id} ${t.names[c.out]}`); if (e) e[1] = f.stock[c.out]; }
    if (h === 11) t.R.forEach((r) => { if (r.worked > 0) x.days[r.id]++; });
    x.stocks.push(t.R.map((r) => Float64Array.from(r.stock))); }
  return { ...x, day0, week: t.weeks.at(-1), t };
}

export function audit(from, [laws, crisis = null], { change = [] } = {}) {
  const real = forkTown(from), twin = forkTown(from), day0 = from.day; real.rec = createRecords(real, { base: day0, strict: true });
  for (const t of [real, twin]) { if (crisis) t.startCrisis(structuredClone(crisis)); t.enact(laws, change); }
  const c0 = process.cpuUsage(), tape = createPlayback(real); for (let s = 0; s < 84; s++) tape.step(); const play = tape.finish(), told = process.cpuUsage(c0), slice = real.rec.week(1), log = createLog([slice]);
  const c1 = process.cpuUsage(), x = watched(twin), plain = process.cpuUsage(c1), bad = [], seen = {}, names = real.names, say = (k, ...a) => bad.push(`${k}: ${a.join(' ')}`);
  for (const e of slice.events) seen[e.k] = (seen[e.k] ?? 0) + 1; for (const [k, t] of Object.entries(slice.tables)) seen[k] = t.n;
  const near = (k, a, b, what, by = 0.05) => { if (!(Math.abs(a - b) <= by)) say(k, what, 'log', +a.toFixed(2), 'town', +b.toFixed(2)); }, sum = (k, of, where = {}) => log.ask({ k, get: 'sum', of, where }) ?? 0, list = (k, w) => log.list(k, w);
  const did = (verb, g) => x.sums[verb]?.get(g) ?? 0, n = (key) => x.week.n[key] ?? 0, all = (act) => Object.entries(x.week.n).reduce((m, [k, v]) => (k === act || k.startsWith(`${act}:`) ? m + v : m), 0);
  const same = (k, a, b) => { const A = new Set(a), B = new Set(b), less = [...B].filter((y) => !A.has(y)), more = [...A].filter((y) => !B.has(y)); if (less.length || more.length) say(k, `log ${A.size}, town ${B.size}; missing`, less.slice(0, 3).join(' | '), 'extra', more.slice(0, 3).join(' | ')); };
  if (real.hash() !== twin.hash()) say('HASH', 'changed');
  for (const g of names.slice(1)) {
    if (g === 'lodging') continue; const sales = list('SALE', { made: g }), inland = sales.filter((e) => e.seller !== -2 && e.buyer !== -2).reduce((m, e) => m + e.n, 0);
    near('SALE', inland, did('sell', g), g); near('SWAP', sum('SWAP', 'gaveN', { gaveGood: g }), did('swap', g), g); near('SALE', sales.filter((e) => e.seller === -2).reduce((m, e) => m + e.n, 0), did('import', g), `${g} off the ship`); near('SALE', sales.filter((e) => e.buyer === -2).reduce((m, e) => m + e.n, 0), did('export', g), `${g} to the ship`);
    if (slice.events.some((e) => e.k === 'LANDING' && e.good === g)) near('LANDING', sum('LANDING', 'n', { good: g }), did('import', g), g);
    near('LEND', sum('LEND', 'n', { good: g }), n(`lend:${g}`), g, 0.06); near('THEFT', sum('THEFT', 'n', { good: g, back: false }), did('steal', g), g); near('GIFT', sum('GIFT', 'n', { good: g }), did('gift', g), g);
    if (real.G[names.indexOf(g)].food) near('LARDER', sum('LARDER', 'used', { food: g }), x.used.get(g) ?? 0, `${g} used`); }
  const prices = list('PRICE').filter((e) => e.seller !== -2), got = new Map(prices.map((e) => { const f = real.F.find((y) => y.purse === e.seller && y.mine.some((c) => names[c.out] === e.made)); return [`${e.d} ${f?.id} ${e.made}`, e]; }));
  // Two shops of one owner, or one that changed hands in the week, cannot be told apart from here.
  if (got.size === prices.length && !slice.events.some((e) => e.k === 'FIRM' && e.op !== 'open')) { same('PRICE', got.keys(), x.first.keys()); for (const [k, [price, label]] of x.first) { const e = got.get(k); if (e && (Math.abs(e.price - price) > 1e-3 || e.named !== label)) say('PRICE', k, e.price, price); } }
  same('STOCK', list('STOCK').map((e) => `${e.d} ${e.firm} ${e.good}`), x.shelves.keys());
  for (const e of list('STOCK')) { const w = x.shelves.get(`${e.d} ${e.firm} ${e.good}`); if (w && (Math.abs(e.open - w[0]) > 1e-3 || Math.abs(e.close - w[1]) > 1e-3 || (e.soldOutSlot >= 0) !== (w[1] < 1))) say('STOCK', e.d, e.firm, e.good, e.open, e.close, e.soldOutSlot, w.join()); }
  for (const e of list('HOURS')) if (x.hours[e.d - day0][e.firm].join() !== `${e.mask},${e.usual}`) say('HOURS', e.d, e.firm); near('HOURS', seen.HOURS, x.hours.reduce((m, y) => m + y.length, 0), 'rows');
  { const now = new Map(), rough = new Set(), rows = list('HOUSE'); for (let d = 0; d < 7; d++) { for (const e of rows.filter((y) => y.d === day0 + d)) if (e.folk) now.set(e.home, e.folk); else if (e.roofless) rough.add(e.who); else rough.delete(e.who);
    x.houses[d].forEach((f, h) => { if (`${now.get(h)}` !== `${f}`) say('HOUSE', d, h, now.get(h), 'town', f); }); same('HOUSE', rough, x.roofless[d]); } }
  { const jobs = list('JOB'), daily = jobs.filter((e) => e.staff !== undefined); for (const e of daily) if (e.staff !== x.staff[e.d - day0][e.firm]) say('JOB', 'staff', e.d, e.firm);
    for (const act of ['hire', 'dismiss', 'quit']) near('JOB', jobs.filter((e) => e.op === act).length, all(act), act); for (const e of jobs) if (e.daysWorked !== undefined && e.daysWorked !== x.days[e.who]) say('JOB', 'days', e.who, e.daysWorked, x.days[e.who]); }
  for (const [act, op] of [['split', 'split'], ['front', 'front'], ['relocate', 'move'], ['ruin', 'ruin']]) near('FIRM', list('FIRM', { op }).length, all(act), op);
  near('RENT', sum('RENT', 'paid'), x.week.rent, 'paid', 0.11); for (const r of twin.R) { const m = list('MOVE', { who: r.id }).at(-1); if (r.house !== from.R[r.id].house && r.house >= 0 && m?.to !== r.house) say('MOVE', r.id, m?.to, r.house); }
  near('OFFENCE', list('OFFENCE', { seen: true }).length, x.caught - list('REPORT', { true: true }).length, 'caught in the act, or after a report', list('REPORT', { true: true }).length); near('OFFENCE', list('OFFENCE', { seen: false }).filter((e) => e.who < 203).length, x.sins, 'not caught', 0);
  near('FINE', list('FINE').length, all('caught'), 'count'); near('FINE', sum('FINE', 'paid'), x.week.fines, 'paid', 0.11);
  near('REPORT', list('REPORT', { true: true }).length, n('report'), 'true'); near('REPORT', list('REPORT', { true: false }).length, all('falseReport'), 'false'); near('SAW', list('SAW').length, n('shelter'), 'count');
  // whoever found no place; and at each of those hours, who was served at that counter, in what order, and how much they got
  same('QUEUE', list('QUEUE').flatMap((e) => e.turnedAway.map((who) => `${e.d} ${who}`)), x.lines);
  for (const e of list('QUEUE')) { const m = new Map(); for (const [d, s, f, who, got] of x.counter) if (d === e.d && s === e.s && f === e.firm) m.set(who, (m.get(who) ?? 0) + got);
    const a = JSON.stringify(e.order.filter((y) => y.got > 0).map((y) => [y.who, y.got])), b = JSON.stringify([...m]); if (a !== b) say('QUEUE', `${e.d} ${e.s} ${e.firm}`, a.slice(0, 90), b.slice(0, 90)); }
  for (const e of list('SHIP')) { near('SHIP', e.brought, x.ship.get(`${e.d} ${e.good}`) ?? 0, `${e.d} ${e.good} brought`, 1); near('SHIP', e.sold, x.imports.get(`${e.d} ${e.good}`) ?? 0, `${e.d} ${e.good} sold`); }
  for (const [k, v] of x.made) { const [firm, good] = k.split(' '); near('MAKE', sum('MAKE', 'n', { firm: +firm, good }), v, k); } near('MAKE', sum('MAKE', 'n'), [...x.made.values()].reduce((a, b) => a + b, 0), 'all');
  near('CLAIM and TAX', sum('CLAIM', 'paid') - sum('TAX', 'sum') - sum('LICENCE', 'price'), x.week.paid - x.week.tax, 'net', 0.21);          // the town nets two laws on one deed
  same('SLEEP', list('SLEEP').map((e) => `${e.d} ${e.slot} ${e.who} ${e.spot}`), x.asleep); same('WOKEN', list('WOKEN').map((e) => `${e.d} ${e.who}`), x.woken);
  { const been = new Set(list('VISIT').map((e) => `${e.d} ${e.slot} ${e.who} ${e.firm}`)), less = [...x.served].filter((k) => !been.has(k)); if (less.length) say('VISIT', 'missing', less.slice(0, 3)); if (been.size !== seen.VISIT) say('VISIT', 'twice'); seen['VISIT empty-handed'] = been.size - x.served.size;
    for (const e of list('VISIT')) { const h = e.slot, i = (e.d - day0) * 12 + h; if (i > 0 && e.who < 203 && !(e.fromSpot >= 0)) say('VISIT', 'from nowhere', e.ref); } }
  near('LICENCE', list('LICENCE').length, x.licences, 'count'); near('TRADE', list('TRADE').length, x.trades, 'count'); near('BOND', list('BOND').length, x.bonds, 'turned');
  // ITEM: never more numbered things than things, at the end of every two hours; and every link has the deal it speaks of.
  // A private deal is stamped noon, but the town settles it at dawn.
  { const links = new Map(); for (const e of list('ITEM')) { const l = links.get(e.item) ?? []; l.push(...(l.length ? e.holders.slice(1) : e.holders).map((h) => ({ ...h, item: e.item }))); links.set(e.item, l); e.holders.forEach((h, i) => { const p = e.holders[i - 1]; if (p && (h.d < p.d || (h.d === p.d && h.s < p.s))) say('ITEM', e.item, 'backwards');
        if (h.how === 'sale' && !list('SALE', { buyer: h.who, made: e.good, d: h.d, slot: h.s, ...(p && { seller: p.who }) }).length) say('ITEM', e.item, 'no such sale', JSON.stringify(h)); if (h.how === 'swap' && !list('SWAP', { a: p?.who, b: h.who, gaveGood: e.good }).length) say('ITEM', e.item, 'no such swap');
        if (h.how === 'loan' && !list('LEND', { from: p?.who, to: h.who, good: e.good, d: h.d, outSlot: h.s }).length) say('ITEM', e.item, 'no such loan'); if (h.how === 'back' && !list('LEND', { from: h.who, to: p?.who, good: e.good, backDay: h.d, backSlot: h.s }).length) say('ITEM', e.item, 'never came back'); }); }
    const goodOf = new Map(list('ITEM').map((e) => [e.item, names.indexOf(e.good)])); if (links.size > 64) say('ITEM', 'too many', links.size); seen['ITEM links'] = [...links.values()].reduce((m, l) => m + l.length, 0); seen['ITEM longest'] = Math.max(0, ...[...links.values()].map((l) => l.length));
    for (let s = 0; s < 84; s++) { const held = new Map(), t = (h, i, l) => (h.how === 'gone' && l[i - 1]?.d === h.d && l[i - 1].s === h.s ? t(l[i - 1], i - 1, l) : (h.d - day0) * 12 + (h.s === 6 && x.early.has(`${h.d} ${l[i - 1]?.who} ${goodOf.get(h.item)}`) ? 0 : h.s)); for (const [id, l] of links) { const i = l.findLastIndex((h, j) => t(h, j, l) <= s), h = l[i], next = l[i + 1]; if (!h || !(h.who >= 0 && h.who < 203) || (next?.how === 'gone' && t(next, i + 1, l) <= ([3, 6].includes(next.s) ? s - s % 12 + (s % 12 === 11 ? 15 : 6) : s + 1))) continue; const k = `${h.who} ${goodOf.get(id)}`; held.set(k, (held.get(k) ?? 0) + 1); }
      for (const [k, m] of held) { const [who, g] = k.split(' ').map(Number); if (m > x.stocks[s][who][g] + 1e-6) say('ITEM', `slot ${s}: ${who} has ${x.stocks[s][who][g]} ${names[g]}, numbered ${m}`); } } }
  // INCOME against the purses. What is left over are the engine's own gaps, which it does not tell.
  const purse = new Float64Array(real.n); for (const e of list('INCOME')) if (e.who >= 0 && e.who < 203) purse[e.who] += e.sum; let gap = 0, gaps = 0; real.R.forEach((r, i) => { const d = r.money - from.R[i].money - purse[i]; gap += d; gaps += Math.abs(d); });
  const paid = list('SALE').filter((e) => e.buyer >= 0 && e.made !== 'lodging').reduce((m, e) => m + e.n * e.price, 0), shopping = -sum('INCOME', 'sum', { source: 'shopping' }); if (shopping > paid + 1) say('INCOME', 'more shopping than sales', shopping, paid);
  const ms = (u) => (u.user + u.system) / 1000, bytes = (o) => Object.values(o).reduce((m, v) => m + (v?.byteLength ?? (v?.at?.byteLength ? v.at.byteLength : 0)), 0);
  return { bad, seen, gap: Math.round(gap), gaps: Math.round(gaps), shopping: Math.round(shopping), told: ms(told), plain: ms(plain), log, play, real, slice, events: slice.events.length, kb: Math.round(JSON.stringify(slice.events).length / 1000), tables: Object.fromEntries(Object.entries(slice.tables).map(([k, t]) => [k, bytes(t)])) };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const seeds = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number), only = process.argv.slice(2).filter((a) => !/^\d+$/.test(a)), total = {}, wrong = new Map(); let weeks = 0, told = 0, plain = 0; const where = {}, kb = [];
  for (const seed of seeds.length ? seeds : [3]) { const from = makeTown({ seed }).run(1); for (const [name, book] of Object.entries(BOOKS)) { if (only.length && !only.includes(name)) continue;
    const first = audit(from, book), next = audit(first.real, [[]], { change: book[0].map((l) => ({ law: l.statute, change: 'repeal', laws: book[0] })) });
    for (const [i, r] of [first, next].entries()) { weeks++; told += r.told; plain += r.plain; kb.push(r.kb + Object.values(r.tables).reduce((a, b) => a + b, 0) / 1000); for (const [k, m] of Object.entries(r.seen)) { total[k] = (total[k] ?? 0) + m; (where[k] ??= new Set()).add(name + (i ? ' ended' : '')); }
      console.log(`${seed} ${name}${i ? ' ended' : ''}: bad ${r.bad.length}, items ${r.seen.ITEM ?? 0} (longest ${r.seen['ITEM longest']}), purse gap ${r.gap} (${r.gaps}), shopping ${r.shopping}, cpu ${Math.round(r.told)}/${Math.round(r.plain)}, events ${r.events} ${r.kb} kB`); for (const b of r.bad.slice(0, 6)) console.log('    ' + b); for (const b of r.bad) wrong.set(b.split(':')[0], (wrong.get(b.split(':')[0]) ?? 0) + 1); } } }
  console.log(weeks, 'weeks; cpu', Math.round(told / weeks), 'ms written down and played,', Math.round(plain / weeks), 'ms the twin; size', Math.round(kb.reduce((a, b) => a + b, 0) / weeks), 'kB, most', Math.round(Math.max(...kb)));
  console.log(Object.entries(total).map(([k, m]) => `${k} ${m} in ${where[k].size}`).join(', ')); console.log('WRONG', JSON.stringify([...wrong]));
}
