// node tools/heavy.mjs node tests/town/walk.mjs [seeds=4]   What the constable's walk does to a town, and what it costs. The same week under the
// same law with and without it: breaches of the law, how many were caught where, fines, trust. Then CPU, with the walk worked out but ignored,
// so that both towns live the same week (the hash is checked). Too slow for the unit tests.
import './eye.mjs';
const { makeTown, forkTown } = await import('../../game/sim/engine.js'), { H } = await import('../../game/sim/features.js');
const { createRecords } = await import('../../game/sim/records.js'), { walk } = await import('../../game/sim/constable.js');
const law = (id, effect, verb, { good, noise, ...o } = {}) => ({ id, statute: id, effect, on: { verb, ...(good && { good }), ...(noise && { noise }) }, fine: 40, ...o });
const BOOKS = { 'must keep a cat': [law('L1', 'require', ['hold'], { good: ['cat'], limit: 1 })], 'no work on one street': [law('L1', 'ban', ['work'], { spots: 8, fine: 20 })],
  'no noise at night': [law('L1', 'ban', ['operate'], { noise: 1, when: { from: 20, to: 24 } })], curfew: [law('L1', 'ban', ['roam'], { when: { from: 20, to: 4 }, fine: 30 })],
  'three laws': [law('L1', 'require', ['hold'], { good: ['cat'], limit: 1 }), law('L2', 'ban', ['work'], { spots: 8, fine: 20 }), law('L3', 'ban', ['roam'], { when: { from: 20, to: 4 }, fine: 30 })] };
const seeds = Number(process.argv[2] ?? 4), calm = Array.from({ length: seeds }, (_, i) => makeTown({ seed: i + 1 }).run(1)), pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '-');
for (const [name, laws] of Object.entries(BOOKS)) for (const on of [false, true]) {
  walk(on); let n = 0, c = 0, odds = 0, fines = 0, trust = 0; const by = {}, where = { 'his street': [0, 0], elsewhere: [0, 0], asleep: [0, 0] };
  for (const x of calm) {
    const t = forkTown(x); t.enact(laws); t.rec = { ...t.rec, on: true }; t.tellBreach = (r, verb, good, a, caught) => {
      const l = t.book.law(a.key); if (l.i < t.book.base) return; n++; c += caught; odds += a.p; const k = by[l.statute] ??= [0, 0]; k[0]++; k[1] += caught; if (!on) return;
      const at = t.R[t.constable].beat.spots[t.day % 7 * 12 + t.slot], w = where[at < 0 ? 'asleep' : at === (verb === 'work' && t.F[r.job >= 0 ? r.job : r.firm]?.place >> 7 || r.street) ? 'his street' : 'elsewhere']; w[0]++; w[1] += caught; };
    t.run(1); fines += t.weeks.at(-1).fines; trust += t.weeks.at(-1).trust; }
  console.log(`${name.padEnd(22)} ${on ? 'walk' : 'flat'}: ${Math.round(n / seeds)} breaches a week, ${pct(c, n)} caught, mean odds ${(odds / n).toFixed(2)}, fines ${Math.round(fines / seeds)}, trust ${(trust / seeds).toFixed(1)}`
    + (on ? '; caught ' + Object.entries(where).map(([k, [a, b]]) => `${k} ${b}/${a}`).join(', ') : '') + (laws.length > 1 ? '; ' + Object.entries(by).map(([k, [a, b]]) => `${k} ${b}/${a}`).join(', ') : '')); }
walk(false); const ms = { off: [], on: [] }, laws = BOOKS['three laws'];
for (let i = 0; i < 12; i++) for (const k of i % 2 ? ['on', 'off'] : ['off', 'on']) {
  walk(k === 'on'); if (k === 'on') { const { eye, term } = H; H.eye = (a, b, c, d, e, f) => { eye(a, b, c, d, e, f); return 1; }; H.term = (a, b, c, d, e, f) => { term(a, b, c, d, e, f); return null; }; }
  const t = forkTown(calm[i % seeds]); t.rec = createRecords(t, { base: 7 }); t.enact(laws); const a = process.cpuUsage().user; t.run(1); ms[k].push([(process.cpuUsage().user - a) / 1000, t.hash()]); walk(false); }
const mid = (a) => a.map((x) => x[0]).sort((x, y) => x - y)[a.length >> 1]; if (ms.on.map((x) => x[1]).join() !== ms.off.map((x) => x[1]).join()) throw new Error('not the same week');
console.log(`CPU a week, three laws, records on, median of 12: ${mid(ms.off).toFixed(0)} ms without him, ${mid(ms.on).toFixed(0)} ms with him`);
