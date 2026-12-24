// Wilf's walk (CONTRACTS.md 6.3): off unless asked for, the same every time, nothing to a town without laws, and the reason one person is
// caught and another is not. tests/town/walk.mjs prints the figures over more towns.
import { landed } from './eye.mjs';
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { makeTown, forkTown } = await import('../../game/sim/engine.js'), { H } = await import('../../game/sim/features.js');
const { createRecords } = await import('../../game/sim/records.js'), { default: DATA } = await import('../../game/sim/data.js');
const { walk, beat, chance } = await import('../../game/sim/constable.js');

const law = (id, effect, verb, { good, ...o } = {}) => ({ id, statute: id, effect, on: { verb, ...(good && { good }) }, fine: 25, ...o });
const CAT = law('L1', 'require', ['hold'], { good: ['cat'], limit: 1 }), HOOK = law('L1', 'ban', ['work'], { spots: 1 << 3, fine: 20 });
const LATE = law('L2', 'ban', ['roam'], { when: { from: 22, to: 4 } }), BELL = law('L3', 'ban', ['gather'], { spots: 1 << 5 });
const WILF = DATA.CAST.WILF, calm = [1, 2, 3].map((seed) => makeTown({ seed }).run(1)), plainHooks = { ...H };
const live = (town, laws, weeks = 1, on = true) => { walk(on); const t = forkTown(town); t.enact(laws); return t.run(weeks); };
/** Every breach of the magistrate's laws in a week: who, where, when, and whether they were caught. */
function breaches(town, laws, on = true, before = () => {}) {
  walk(on); const t = forkTown(town), out = []; t.enact(laws); before(t); t.rec = { ...t.rec, on: true };
  t.tellBreach = (r, verb, good, a, caught) => { if (t.book.law(a.key).i >= t.book.base) out.push({ who: r.id, slot: t.day % 7 * 12 + t.slot, caught, p: a.p }); };
  t.run(1); return { t, out }; }
afterEach(() => walk(false));

test('off until the switch is thrown, and gone when it is thrown back', () => {
  assert.deepEqual({ ...H }, plainHooks); walk(true); walk(true); assert.equal(typeof H.eye, 'function'); walk(false); assert.deepEqual({ ...H }, plainHooks);
  assert.equal(calm[0].R[WILF].beat, undefined); assert.ok(landed.length === 0 || landed.length === 2, 'one of the two files has the edit and the other has not');
});
test('a town without laws is the same town, whether he walks or not', () => {
  for (const t of calm) { const a = live(t, [], 1, false).hash(), b = live(t, [], 1, true); assert.equal(b.hash(), a); assert.equal(b.R[WILF].beat.live, false); }
});
test('the same seed, the same week; writing it down changes nothing; a copy in midweek goes the same way', () => {
  for (const c of calm.slice(0, 2)) {
    const a = live(c, [HOOK, LATE]); walk(true); const b = forkTown(c); b.rec = createRecords(b, { base: 7, strict: true }); b.enact([HOOK, LATE]); b.run(3 / 7); const f = forkTown(b);
    b.run(4 / 7); f.run(4 / 7); assert.equal(b.hash(), a.hash()); assert.equal(f.hash(), a.hash()); assert.notEqual(a.hash(), live(c, [HOOK, LATE], 1, false).hash());
    const rows = b.rec.week(1).events.filter((e) => e.k === 'PATROL'); assert.equal(rows.length, 84); assert.deepEqual(rows.map((e) => e.spot), [...b.R[WILF].beat.spots]);
    assert.deepEqual(rows.map((e) => (e.d - 7) * 12 + e.s), rows.map((e, i) => i)); assert.ok(rows.some((e) => e.checked > 0)); assert.ok(rows.every((e) => e.spot >= 0 || e.checked === 0)); }
});
test('eight blocks of twelve; the newest law first, the older ones what is left, and sometimes nothing', () => {
  const t = forkTown(calm[0]), statutes = (laws) => { t.enact(laws); return t.book.statutes.filter((s) => s.news); }, share = (b, x) => [...b].filter((s) => s === x).length;
  for (const laws of [[], [CAT], [HOOK], [CAT, LATE, BELL]]) { const b = beat(t, statutes(laws)); assert.equal(b.length, 84); for (let d = 0; d < 7; d++) assert.equal([...b.slice(d * 12, d * 12 + 12)].filter((s) => s >= 0).length, 8); assert.deepEqual(beat(t, statutes(laws)), b); }
  assert.ok(share(beat(t, statutes([HOOK])), 3) > 2 * share(beat(t, statutes([])), 3));
  const night = beat(t, statutes([LATE])); for (let i = 0; i < 84; i++) if ([11, 0, 1].includes(i % 12)) assert.ok(night[i] > 0, 'out every night'); const day = beat(t, statutes([HOOK])); assert.equal(day[1], -1);
  // BELL is newest and L2 has the night, so an old law about one street gets fewer of his hours than when it was new
  const old = forkTown(calm[0]); old.enact([HOOK]); old.run(1); old.enact([HOOK, LATE, BELL]); const b = beat(old, old.book.statutes.filter((s) => s.news)); assert.ok(share(b, 3) < share(day, 3)); assert.ok(share(b, 5) > share(b, 3));
  walk(true); const five = Array.from({ length: 6 }, (_, i) => law('M' + i, 'ban', ['gather'], { spots: 2 << i })); old.enact(five); old.run(1 / 7); const his = new Set(old.R[WILF].beat.laws); assert.ok(his.has('M5')); assert.ok(!his.has('M0'), 'no time for the first');
});
test('better in his street than in his quarter, there than elsewhere, and worst asleep; the average stays near 0.4', () => {
  for (const laws of [[CAT], [HOOK], [CAT, LATE, BELL]]) {
    const t = live(calm[0], laws, 1 / 7), b = t.R[WILF].beat; let sum = 0, all = 0;
    for (let h = 0; h < 12; h++) { const at = b.spots[h], p = [1, 2, 3, 4, 5, 6].map((s) => chance(t, s, h)); if (at < 0) { assert.equal(new Set(p).size, 1); continue; }
      const q = (s) => (s < 3 ? 0 : s < 5 ? 1 : 2); if (at <= 6) for (let s = 1; s <= 6; s++) if (s !== at) { assert.ok(p[at - 1] > p[s - 1]); if (q(s) !== q(at)) for (let r = 1; r <= 6; r++) if (r !== at && q(r) === q(at)) assert.ok(p[r - 1] > p[s - 1]); } }
    for (let i = 0; i < 84; i++) for (const x of t.H) { const w = 1 - 0.95 * DATA.SLEEPY[i % 12]; sum += w * b.odds[i * (b.odds.length / 85) + x.street]; all += w; } assert.ok(sum / all > 0.2 && sum / all < 0.5, `${sum / all}`); }
});
test('who is caught depends on where he walks', () => {
  let here = 0, near = 0, away = 0, far = 0, swapped = 0;
  for (const c of calm) {
    const { t, out } = breaches(c, [CAT]), spots = t.R[WILF].beat.spots; assert.ok(out.length > 40);
    for (const e of out) { if (e.who === WILF) continue; const s = t.R[e.who].street; if (spots[e.slot] === s) { near++; here += e.caught; } else if (spots[e.slot] < 0 || Math.ceil(spots[e.slot] / 2) !== Math.ceil(s / 2)) { far++; away += e.caught; } }
    // The same town and the same law, but on Monday he is sent the other way round: other people are caught.
    const names = (x) => [...new Set(x.out.filter((e) => e.caught).map((e) => e.who))].sort((a, b) => a - b).join(), old = H.dawn; H.dawn = (T) => { old(T); if (T.day % 7 === 0) { const b = T.R[WILF].beat, n = b.odds.length / 85, odds = b.odds.slice(); for (let i = 0; i < 85; i++) for (let s = 1; s <= 6; s++) odds[i * n + s] = b.odds[i * n + 7 - s]; T.R[WILF].beat = Object.freeze({ ...b, odds }); } };
    if (names(breaches(c, [CAT])) !== names({ out })) swapped++; H.dawn = old; }
  assert.equal(swapped, 3); assert.ok(near > 10 && far > 30, `${near} ${far}`); assert.ok(here / near > 2 * away / far, `caught ${here} of ${near} in his street, ${away} of ${far} elsewhere`);
});
test('people who know his beat break the law behind his back, and the rest do not know when that is', () => {
  let more = 0; for (const c of calm) {
    const flat = breaches(c, [HOOK], false).out.length, { t, out } = breaches(c, [HOOK]), spots = t.R[WILF].beat.spots; if (out.length > flat) more++;
    const seen = out.filter((e) => spots[e.slot] === 3).length, watched = [...spots].filter((s) => s === 3).length / 84; assert.ok(out.length > 5); assert.ok(seen / out.length < watched, `${seen} of ${out.length} under his nose, though he is there ${watched} of the time`); }
  assert.equal(more, 3);
  walk(true); const t = forkTown(calm[0]); t.enact([HOOK]); t.run(1 / 7); const B = t.book, place = 1 | 11 << 2 | 3 << 7, b = t.R[WILF].beat, risk = (r, h) => B.assess('work', r, 0, 1, 3, h, place, 0, 0).risk;
  const there = [...b.spots.slice(0, 12)].indexOf(3), quick = { ...t.R[20], wit: 1, wary: 0 }, slow = { ...quick, wit: 0, street: 6 }; assert.ok(there > 0); assert.ok(risk(quick, 1) < 0.7 * risk(slow, 1)); assert.ok(risk(quick, there) > risk(slow, there)); assert.ok(Math.abs(risk(slow, 1) - risk(slow, there)) < 1e-9);
});
test('he is on his feet when he should be, eats, and reports himself', () => {
  walk(true); const t = forkTown(calm[1]); t.enact([CAT]); let slept = 0, idle = 0, duty = 0;
  for (let i = 0; i < 168; i++) { t.stepSlot(); const r = t.R[WILF], on = r.beat.spots[i % 84] >= 0; if (r.jail > 0) continue; if (on) { duty++; assert.ok(['idle', 'buy', 'queue'].includes(r.doing), r.doing); if (r.doing === 'idle') idle++; } else if (r.doing === 'sleep') slept++; }
  assert.ok(idle > 0.7 * duty, `${idle} of ${duty}`); assert.ok(slept > 45, `${slept}`); assert.ok(t.R[WILF].hunger < 2); t.R[WILF].stock.fill(0); const a = t.book; a.telling = true; const p = a.assess('hold', t.R[WILF], t.names.indexOf('cat'), 0, 1, 5, a.home(t.R[WILF]), 0, 0).p; a.telling = false; assert.ok(p > 0.95 * a.load);
});
test('it names no good or trade, uses safe sums only, and rolls no dice', () => {
  const s = readFileSync(new URL('../../game/sim/constable.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1'), strings = [...s.matchAll(/'([^'\n]*)'/g)].map((m) => m[1]);
  assert.deepEqual([...Object.keys(DATA.GOODS), ...DATA.FIRMS.flatMap((f) => [f.kind, f.trade])].filter((w) => strings.includes(w)), []);
  assert.deepEqual([...new Set([...s.matchAll(/Math\.(\w+)/g)].map((m) => m[1]))].filter((f) => !['floor', 'min', 'max'].includes(f)), []); assert.ok(!/\*\*|\bDate\b|performance|\.rnd\(|reseed/.test(s));
});
