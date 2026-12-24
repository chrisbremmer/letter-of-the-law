// The places where the simulation calls sim/features.js (CONTRACTS.md 6.8). Each hook is called with what features.js says it gets, and one
// that changes nothing leaves the town as it was.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { H } from '../../game/sim/features.js';

const kept = { ...H }, calm = makeTown({ seed: 6 }).run(1); afterEach(() => { Object.assign(H, kept); });
const LAWS = [{ id: 'L0', statute: 'L0', effect: 'ban', on: { verb: ['hold'], good: ['wood'] }, fine: 40 }, { id: 'L1', statute: 'L1', effect: 'require', on: { verb: ['buy'], good: ['ale'] }, limit: 2, period: 'week', fine: 9 }];
const week = () => { const t = forkTown(calm); t.enact(LAWS); return t.run(8 / 7); };
const plain = week().hash();

test('every hook is reached, with people, places and hours that exist, and one that does nothing changes nothing', () => {
  const seen = {}, note = (k, back, check) => (...a) => { seen[k] = (seen[k] ?? 0) + 1; assert.ok(a[0].R.length === 203, k); check?.(...a); return back; }, body = (t, r) => assert.ok(r && typeof r.id === 'number'), place = (p) => assert.ok(Number.isInteger(p) && p >= 0, `place ${p}`);
  H.dawn = note('dawn'); H.slot = note('slot', undefined, (t, h) => assert.equal(h, t.slot)); H.term = note('term', null, (t, r, act, g, h, p) => { body(t, r); place(p); assert.ok(h >= 0 && h < 12 && Number.isInteger(act) && g >= 0); });
  H.did = note('did', undefined, (t, r, verb, g, q, c) => { body(t, r); assert.equal(typeof verb, 'string'); place(c.place); body(t, c.payer); assert.ok(c.slot >= 0 && 'label' in c && 'price' in c && 'covert' in c && q >= 0); });
  const price = (t, who, g, ask) => { seen.price = (seen.price ?? 0) + 1; if (g === 0) seen.wage = 1; assert.ok(ask >= 0); return ask; }; H.price = price;
  const verbs = new Set(); H.other = note('other', undefined, (t, verb, a, b) => { verbs.add(verb); body(t, a); body(t, b); }); H.sentence = note('sentence', false, (t, r, p, law, step) => { body(t, r); body(t, p); assert.ok(law.statute && Number.isInteger(step)); }); H.duty = note('duty', false, (t, l) => assert.equal(l.effect, 'require'));
  assert.equal(week().hash(), plain); for (const k of ['dawn', 'slot', 'term', 'did', 'price', 'wage', 'other', 'sentence', 'duty']) assert.ok(seen[k] > 0, k + ' was never called'); assert.equal(seen.slot, 96); assert.equal(seen.dawn, 8); for (const v of ['buy', 'let']) assert.ok(verbs.has(v), v);
  let founded = 0; H.found = (t) => { founded++; assert.equal(t.H.length, 84); }; makeTown({ seed: 6 }); assert.equal(founded, 1);
});
test('commit reports what is done even where no law asks', () => { const t = forkTown(calm); let n = 0; H.did = () => { n++; }; t.enact([]); t.run(1 / 7); assert.ok(n > 300, `${n} acts in a day`); });
test('a hook may handle a sentence, and may raise a price', () => {
  H.sentence = () => true; let t = week(); assert.equal(t.weeks.at(-1).laws.L0?.fines ?? 0, 0); H.sentence = null;
  H.price = (town, who, g, ask) => (g ? ask * 1.5 : ask); t = forkTown(calm); t.run(1); assert.ok(t.weeks.at(-1).n.hungry === undefined || t.weeks.at(-1).n.hungry < 200); assert.ok(t.weeks.at(-1).money !== undefined);
});
