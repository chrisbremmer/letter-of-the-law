// The log against the town, written by somebody other than the author of the port: money, food and places must add up from the outside,
// writing it all down must change nothing, and a rat bounty must do what a rat bounty does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { ACTIONS, SAID, SPOTS } from '../../game/sim/data.js';

const BOUNTY = [{ id: 'L0', statute: 'L0', effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] }, amount: 4 }];
const RATS = { id: 'rats', weeks: 9, loose: { rat: 200 }, dials: { room: { rat: 2 } } };
const seed = 4;

/** Three weeks of bounty, then a week without. hand: called at every dawn, before it, with the town. */
function story({ told, was = true, hand }) {
  const t = makeTown({ seed }); t.treasury = 40000; t.credit = 0; let log = null; const hashes = [];
  if (told) t.rec = createRecords(t, { strict: true });
  t.startCrisis(RATS); t.enact(BOUNTY);
  for (let d = 0; d < 28; d++) {
    if (d === 21) t.enact([], was ? [{ law: 'L0', change: 'repeal', laws: BOUNTY }] : []);
    hand?.(t, d); t.run(1 / 7); if (d % 7 === 6) hashes.push(t.hash()); }
  if (told) log = createLog([-2, -1, 0, 1].map((w) => t.rec.week(w)));
  return { t, log, hashes };
}
const chest = [], wildRats = [], breeders = [];
const told = story({ told: true, hand: (t, d) => { chest.push(t.treasury); wildRats.push(t.wild[t.names.indexOf('rat')]); breeders.push(t.R.filter((r) => r.stock[t.names.indexOf('rat')] >= 2).length); } });
chest.push(told.t.treasury);

test('the town is the same whether or not anybody writes it down, or asks about old laws', () => {
  assert.deepEqual(story({ told: false }).hashes, told.hashes);
  assert.equal(story({ told: false, was: false }).hashes.at(-1), told.hashes.at(-1));
});
test('every coin into or out of the chest is in the log', () => {
  for (let d = 0; d < 28; d++) {
    const moved = told.log.list('TREASURY', { d }).filter((e) => e.sum !== undefined).reduce((s, e) => s + e.sum, 0);
    assert.ok(Math.abs(chest[d + 1] - chest[d] - moved) < 1e-6, `day ${d}: the chest moved ${chest[d + 1] - chest[d]}, the log says ${moved}`); }
});
test('ledgers agree with the people, and with the payments', () => {
  const paid = told.log.list('CLAIM', { law: 'L0' }).reduce((s, e) => s + e.paid, 0), sums = told.t.R.reduce((s, r) => s + (r.sums.get('L0') ?? 0), 0);
  assert.ok(paid > 100); assert.ok(Math.abs(paid - sums) < 0.01, `${paid} paid, ${sums} received`);
  for (const r of told.t.R) if (r.sums.has('L0')) assert.ok(Math.abs(told.log.person(r.id).ledger.L0 - r.sums.get('L0')) < 1e-6, r.name);
});
test('everybody sups or goes without, once a day', () => {
  for (const d of [0, 13, 27]) assert.equal(told.log.ask({ k: 'SUPPER', where: { d }, get: 'count' }), 203);
});
test('every record speaks of real people, places, acts and laws', () => {
  for (const x of [-2, -1, 0, 1].map((w) => told.t.rec.week(w))) for (const e of x.events) {
    for (const f of ['who', 'other', 'from', 'to']) if (typeof e[f] === 'number' && !['MOVE', 'FIRM'].includes(e.k)) assert.ok(Number.isInteger(e[f]) && e[f] >= -9 && e[f] < 263, `${e.k} ${f} ${e[f]}`);
    if (e.spot !== undefined && e.spot !== null) assert.ok(SPOTS[e.spot], `${e.k} spot ${e.spot}`);
    if (e.act && e.k !== 'WHY') assert.ok(ACTIONS.includes(e.act) || Object.values(SAID).includes(e.act), `${e.k} act ${e.act}`);
    if (typeof e.law === 'string') assert.ok(['L0', 'theft', 'poll', 'relief'].includes(e.law), `${e.k} law ${e.law}`);
    for (const [f, v] of Object.entries(e)) assert.ok(typeof v !== 'number' || Number.isFinite(v), `${e.k} ${f} ${v}`); }
});
test('under a rat bounty people breed rats; when it ends they let them go, and the log says why', () => {
  assert.ok(breeders[20] >= 15, `${breeders[20]} breeders`); assert.ok(breeders[27] < breeders[20] / 2, `still ${breeders[27]} of ${breeders[20]}`);
  const gone = told.log.list('RELEASE', { d: [21, 27], good: 'rat' }); assert.ok(gone.length >= 15, `${gone.length} released`);
  const why = told.log.list('WHY', { act: 'release', d: [21, 27] }).filter((e) => e.law === 'L0' && e.change === 'repeal');
  assert.ok(why.length >= 0.9 * new Set(gone.map((e) => e.who)).size, `${why.length} of ${gone.length} explained`);
  assert.equal(told.log.list('RELEASE', { d: [0, 20], good: 'rat' }).length, 0);
  assert.ok(wildRats[23] > wildRats[21] + 50, `${wildRats[21]} loose, then ${wildRats[23]}`);
});
