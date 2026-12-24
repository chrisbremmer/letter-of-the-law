// node tools/heavy.mjs node --test "tests/record/*.test.mjs"   Real weeks under a dozen laws: is what the stage is told what the log says, and nothing more?
import test from 'node:test'; import assert from 'node:assert/strict';
import { ACTIONS, AX, SPOTS, GOODS } from '../../game/sim/data.js';
import { SITES, HOMES } from '../../game/data/sites.js';
import { forkTown } from '../../game/sim/engine.js';
import { buffers, FLAGS as F, playWeek } from '../../game/sim/playback.js';
import { BOUNTY, law, week } from './town.mjs';

const P = 263, names = Object.keys(GOODS), L1 = (...a) => [law('L1', ...a)];
const WEEKS = {
  'the bounty goes on': [BOUNTY], 'stop paying for rats': [[]], 'every house a cat': [L1('require', ['hold'], { good: ['cat'], limit: 1, fine: 25 })],
  'a cap on bread': [L1('cap', ['sell', 'swap'], { good: ['bread'], amount: 3, fine: 60 })], 'no noise at night': [L1('ban', ['operate'], { when: { from: 20, to: 24 }, fine: 60 }), { crisis: { id: 'sailors', weeks: 2, dials: { crowd: 40, purse: 40, revel: 0.6 } } }],
  'gin duty': [L1('tax', ['import'], { good: ['gin'], amount: 4, fine: 60 })], 'no ale': [L1('ban', ['sell'], { good: ['ale'], fine: 40 })], 'crew tax': [L1('tax', ['employ'], { amount: 30, over: 4, fine: 60 })],
  'rent cap': [L1('cap', ['let', 'swap'], { good: ['lodging', 'board'], amount: 2, fine: 90 })], 'grain ban and bad ovens': [L1('ban', ['import'], { good: ['grain'], fine: 90 }), { crisis: { id: 'fear', weeks: 2, dials: { fear: 0.8, luck: { oven: 0.2, trawl: 0.2 } } } }],
  'curfew': [L1('ban', ['roam'], { when: { from: 20, to: 6 }, fine: 30 })], 'no breeding, and fire': [L1('ban', ['breed'], { good: ['rat', 'hen', 'goose'], fine: 40 }), { crisis: { id: 'fire', weeks: 2, dials: { dry: 6 } } }] };
const played = Object.fromEntries(Object.entries(WEEKS).map(([k, [laws, o]]) => [k, week(laws, o)]));
const all = (fn) => { for (const [k, w] of Object.entries(played)) fn(w, k); };
const slotOf = (e) => (e.d - 21) * 12 + e.s, indexOf = (good) => (good ? names.indexOf(good) : 255);
const cells = function* (play, flag) { for (let s = 0; s < 84; s++) for (let who = 0; who < P; who++) { const i = s * P + who; if (!flag || play.flags[i] & flag) yield { i, s, who, act: ACTIONS[play.act[i]] }; } };

test('watching changes nothing, and leaves nothing behind', () => {
  for (const k of ['stop paying for rats', 'every house a cat', 'no noise at night']) { const w = played[k]; assert.equal(week(...WEEKS[k].concat([{}]).slice(0, 1), { ...WEEKS[k][1], told: false }).hash, w.hash, k);
    for (const m of ['act', 'take', 'commit']) assert.ok(!Object.hasOwn(w.t, m)); assert.doesNotThrow(() => forkTown(w.t)); }
});
test('the record has the shape of CONTRACTS 10.1 and stays inside its tables', () => all(({ t, play }, k) => {
  const nf = t.F.length, { firms, homes } = play; assert.deepEqual([play.P, play.slots, play.firstDay], [P, 84, 21]);
  for (const f of ['act', 'spot', 'at', 'good', 'other', 'flags']) assert.equal(play[f].length, 84 * P); for (const f of Object.values(firms)) assert.equal(f.length, 84 * nf);
  for (const f of Object.values(homes)) assert.equal(f.length, 7 * 84); assert.deepEqual([play.money.length, play.loose.length, play.town.length, play.ship.length, play.wilf.length], [7 * P, 420, 336, 84, 84]);
  assert.equal(new Set(buffers(play)).size, 18); assert.ok(buffers(play).reduce((n, b) => n + b.byteLength, 0) < 225e3);
  for (const { i, s, who, act } of cells(play)) {
    const at = play.at[i], spot = play.spot[i]; assert.ok(act && SPOTS[spot] && at >= -1 && at < 256 + nf, `${k}: ${who} at ${s}`);
    if (at >= 256) { const site = SITES[firms.site[s * nf + at - 256]]; assert.ok(site, `${k}: firm ${at - 256} has no door`); if (act === 'work') assert.equal(firms.open[s * nf + at - 256], 1, `${k}: ${who} works in a shut shop`); }
    else if (at >= 0) assert.equal(spot, SITES[HOMES[at].site].spot, `${k}: ${who} ${act} in home ${at}, spot ${spot}`); }
  assert.deepEqual([...play.ship].reduce((l, x, s) => (x ? [...l, s] : l), []), [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62]);
}));
test('every cue is a record, and says no more than the record does', () => all(({ play, log, t }, k) => {
  assert.ok(play.cues.length > 60, k); let last = 0;
  for (const c of play.cues) {
    const e = log.get(c.ref), act = ACTIONS[c.act], say = `${k}: ${act} by ${c.who}, ${JSON.stringify(e)}`; assert.ok(e, `${k}: ${c.ref}`); assert.ok(c.slot >= last); last = c.slot;
    if (e.k === 'QUEUE') { const x = e.order.find((y) => y.who === c.who); assert.ok(x && x.since === e.s && x.got === 0 && c.slot === (e.d - 21) * 12 + e.s, say); continue; }
    assert.equal(c.slot, slotOf(e), say); const n = (x) => assert.ok(Math.abs(c.n - x) < 1e-3, say), who = (x) => assert.equal(c.who, x, say), good = (g) => assert.equal(c.good, indexOf(g), say);
    if (e.k === 'WHY') { who(e.who); good(e.good); assert.equal(act, e.act); }
    if (e.k === 'RELEASE') { who(e.who); good(e.good); n(e.n); assert.equal(act, 'release'); assert.equal(c.at, e.home); assert.equal(c.spot, e.spot); }
    if (e.k === 'SOURCE') { who(e.who); good(e.good); n(e.born); assert.equal(act, 'breed'); }
    if (e.k === 'CLAIM') { who(e.who); good(e.good); n(e.n); assert.equal(act, 'surrender'); assert.ok([12, 13].includes(c.spot), say); }
    if (e.k === 'LEND') { who(e.from); good(e.good); n(e.n); assert.equal(c.other, e.to); }
    if (e.k === 'FINE') { who(e.who); assert.equal(act, 'caught'); assert.equal(c.spot, e.spot); }
    if (e.k === 'JOB') { assert.equal(act, e.op); assert.ok([c.who, c.other].includes(e.who)); }
    if (e.k === 'SUPPER') { who(e.who); assert.equal(act, e.ate ? 'soup' : 'hungry'); }
    if (e.k === 'REPORT') { who(e.who); assert.equal(act, e.true ? 'report' : 'falseReport'); }
    if (e.k === 'HOUSE') { assert.equal(act, 'burnt'); assert.equal(c.at, e.home); }
    if (e.k === 'SALE') { assert.ok([e.seller, e.buyer].includes(c.who), say); good(e.made); if (act === 'relabel') assert.notEqual(e.made, e.named); if (['covert', 'nightrun'].includes(act)) assert.ok(e.covert, say); if (['export', 'import'].includes(act)) assert.ok([e.seller, e.buyer].includes(-2) && !e.covert); } }
  assert.equal(play.cues.filter((c) => ACTIONS[c.act] === 'release').reduce((n, c) => n + c.n, 0), log.ask({ k: 'RELEASE', get: 'sum', of: 'n' })); assert.equal(t.rec.on, true);
}));
test('a flag is a record too: no dodge without its reason, no breach without its offence, no hand on a shoulder without a fine', () => all(({ play, log }, k) => {
  const why = log.list('WHY'), wrong = log.list('OFFENCE'), fines = log.list('FINE'), firsts = new Map();
  for (const { i, s, who, act } of cells(play, F.DODGING)) assert.ok(why.some((e) => e.who === who && e.act === act && !e.change && e.scheme !== null && slotOf(e) <= s + 11), `${k}: ${who} ${act} at ${s} ${i}`);
  for (const { s, who, act } of cells(play, F.LAPSED)) assert.ok(why.some((e) => e.who === who && e.act === act && e.change && Math.floor(slotOf(e) / 12) === Math.floor(s / 12)), `${k}: ${who} ${act} at ${s}`);
  for (const { s, who } of cells(play, F.BREAKING)) assert.ok(wrong.some((e) => e.who === who && slotOf(e) === s), `${k}: ${who} breaks nothing at ${s}`);
  for (const { s, who } of cells(play, F.CAUGHT)) assert.ok(fines.some((e) => e.who === who && slotOf(e) === s), `${k}: ${who} was not fined at ${s}`);
  for (const { i, act, who } of cells(play, F.INVENTOR)) { assert.ok(why.some((e) => e.who === who && e.act === act && e.first), k); const key = `${act} ${play.good[i]}`; assert.ok(!firsts.has(key), `${k}: two inventors of ${key}`); firsts.set(key, who); }
}));
test('who buys or drinks at a shop is in its books, and purses are what they were at breakfast', () => all(({ play, log, t }, k) => {
  const sales = new Set(log.list('SALE').concat(log.list('SWAP').map((e) => ({ ...e, buyer: e.b }))).map((e) => `${slotOf(e)} ${e.buyer}`)); let n = 0;
  for (const { i, s, who, act } of cells(play)) if (['visit', 'buy', 'resell'].includes(act) && play.at[i] >= 256 && play.good[i] !== 255) { assert.ok(sales.has(`${s} ${who}`), `${k}: ${who} ${act} at ${s}`); n++; }
  assert.ok(n > log.list('SALE').length / 4, `${k}: only ${n} seen at a counter`); for (const e of log.list('MONEY').filter((x) => x.s === 3)) assert.equal(play.money[(e.d - 21) * P + e.who], Math.fround(e.coins));
  assert.ok(t.strangers.length === 0 || [...cells(play)].some((c) => c.who > 202 && c.act === 'visit'), 'sailors who never drink');
}));
test('the counters move when the log says so', () => {
  const chest = []; const w = week([], { watch: (t) => chest.push([t.treasury, t.trust(), t.wild[names.indexOf('rat')]]) }), { play, log } = w;
  for (let s = 0; s < 84; s++) if (s % 12 > 2) { assert.ok(Math.abs(play.town[s * 4] - chest[s][0]) < 0.01); assert.ok(Math.abs(play.town[s * 4 + 2] - chest[s][1]) < 0.01); assert.equal(play.loose[s * 5], Math.round(chest[s][2])); }
  assert.equal(play.town[0], 1600, 'nothing is paid before daybreak'); const upkeep = log.list('TREASURY').find((e) => e.why === 'upkeep'); assert.equal(slotOf(upkeep), 3); assert.ok(play.town[3 * 4] < 1300);
  const freed = log.ask({ k: 'RELEASE', where: { good: 'rat', d: 21 }, get: 'sum', of: 'n' }), jump = play.loose[3 * 5] - play.loose[2 * 5]; assert.ok(Math.abs(jump - freed) <= 2, `${freed} let go, ${jump} more loose`);
});
test('on the Monday the bounty ends, those who bred rats are at their doors at daybreak', () => {
  const { play, log } = played['stop paying for rats'], free = play.cues.filter((c) => c.act === AX.release && c.slot === 3); assert.ok(free.length >= 20);
  for (const c of free) { const i = 3 * P + c.who; assert.equal(play.act[i], AX.release); assert.equal(play.good[i], names.indexOf('rat')); assert.ok(play.flags[i] & F.LAPSED); assert.ok(!(play.flags[i] & F.DODGING)); }
  assert.equal(free.filter((c) => play.flags[3 * P + c.who] & F.INVENTOR).length, 1); const one = free.find((c) => play.flags[3 * P + c.who] & F.INVENTOR);
  assert.equal(log.list('RELEASE', { good: 'rat' })[0].who, one.who, 'the first in the log wears the ribbon');
  const under = played['the bounty goes on'].play; assert.ok([...under.homes.state].filter((x) => x & 8).length > 50, 'hutches while it pays');
});
test('the same week plays the same', () => { const w = week(WEEKS['a cap on bread'][0]), a = played['a cap on bread'].play; assert.deepEqual(w.play, a); });
test('playWeek tells each day as it ends', () => { const days = [], t = forkTown(played['stop paying for rats'].t); const p = playWeek(t, (d) => days.push(d)); assert.deepEqual(days, [1, 2, 3, 4, 5, 6, 7]); assert.equal(p.firstDay, 28); assert.equal(p.cues.length, 0, 'no log, no cues'); });
