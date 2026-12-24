// The counter: "only wild ones" and "so many from each", what they stop, and the next way round. sim/counter.js, and the mends of sim/guilt.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromShort, parts } from '../../game/clerk/rules.js';
import { AX } from '../../game/sim/data.js';
import { forkTown } from '../../game/sim/engine.js';
import { runs } from '../../game/sim/features.js';
import { guilty, patches } from '../../game/sim/guilt.js';
import { breeders, lawsOf, live, quiet } from '../law/proof.mjs';

const PLAIN = 'bounty surrender rat amt=2c', WILD = 'bounty surrender rat that=loose amt=2c', FIVE = `${WILD};cap surrender rat amt=5i/week`, HOUSE = `${FIVE}#household`;
const SEEDS = [1, 2, 3], own = [breeders, quiet], people = (log, act, good = 'rat') => new Set(log.list('WHY', { act, good }).filter((e) => !e.change).map((e) => e.who)).size;
const lives = new Map(), week = (short, seed) => { const k = `${short} ${seed}`; if (!lives.has(k)) lives.set(k, live(0, short, { town: own[0](seed), days: 14, told: true })); return lives.get(k); };
const sum = (short, act) => SEEDS.reduce((s, seed) => s + people(week(short, seed).log, act), 0);
const record = (typed, short, town) => { const x = lawsOf(short, 'L1', town); return { id: 'L1', typed, via: 'typed', rules: x.rules, laws: x.laws, facts: x.used, start: { day: town.day } }; };
const why = (act, good) => ({ k: 'WHY', d: 8, s: 4, who: 3, act, good, law: 'L1', change: null, instead: 'keep', gain: 3, per: 'once', scheme: 1 });

test('paid for wild ones only: few breed, some pass off bred ones, and some of those are caught and fined', () => {
  assert.ok(runs(fromShort(WILD)[0]).ok); assert.ok(sum(WILD, 'breed') * 3 < sum(PLAIN, 'breed'), `${sum(WILD, 'breed')} of ${sum(PLAIN, 'breed')}`);
  assert.ok(sum(WILD, 'passoff') >= 10); assert.equal(sum(PLAIN, 'passoff'), 0);
  let seen = 0, not = 0; for (const s of SEEDS) for (const e of week(WILD, s).log.list('OFFENCE', { act: 'passoff' })) if (e.seen) seen++; else not++;
  assert.ok(seen > 0 && not > 0, `${seen} caught, ${not} not`);
});
test('five from each in a week: the counter takes no more, and a friend or a buyer hands in the rest', () => {
  for (const s of SEEDS) { const n = new Map(); for (const e of week(FIVE, s).log.list('CLAIM', { good: 'rat' })) { const k = `${e.who} ${Math.floor(e.d / 7)}`; n.set(k, (n.get(k) ?? 0) + e.n); } assert.ok(n.size > 50); assert.ok(Math.max(...n.values()) <= 5 + 1e-9, `${Math.max(...n.values())}`); }
  assert.ok(sum(FIVE, 'proxy') >= 3); assert.ok(sum(FIVE, 'resell') > sum(HOUSE, 'resell') * 2);
});
test('five from each house: the whole house shares one limit', () => {
  const t = forkTown(breeders(1)); t.enact(lawsOf(HOUSE, 'L1', t).laws); const g = t.names.indexOf('rat'), h = t.H.find((x) => x.folk.length > 1), [a, b] = h.folk.map((i) => t.R[i]);
  assert.deepEqual(lawsOf('cap surrender rat who=household amt=5i/week', 'L1', t).laws, lawsOf('cap surrender rat amt=5i/week#household', 'L1', t).laws);
  assert.equal(t.book.quota(a, g).n, 5); t.book.use('surrender', a, g, 3, 5, t.counter[g], 0); assert.equal(t.book.quota(b, g).n, 2);
});
test('the bred are counted: never more than there are, a copy keeps its own, and the honest own up', () => {
  const t = forkTown(breeders(2)); t.enact(lawsOf(WILD, 'L1', t).laws); t.run(1); const c = forkTown(t); c.run(1); t.run(1); assert.equal(c.hash(), t.hash()); assert.notEqual(c.R[0].bred, t.R[0].bred);
  for (const r of t.R) for (const g of t.lives) assert.ok(t.tame(r, g) >= 0 && t.tame(r, g) <= r.stock[g]);
  const g = t.names.indexOf('rat'), r = t.R.find((x) => !x.know[AX.passoff * t.NG + g]); r.stock[g] = 4; r.bred[g] = 4; assert.equal(t.cashIn(r, g, 4, 5), null); r.bred[g] = 0; assert.equal(t.cashIn(r, g, 4, 5).sham, 0);
});
test('being written down changes nothing, and the week stays within its time', () => {
  for (const s of [WILD, HOUSE]) { const a = live(0, s, { town: breeders(1), days: 7 }), b = live(0, s, { town: breeders(1), days: 7, told: true }); assert.equal(a.t.hash(), b.t.hash()); assert.ok(a.ms < 900, `${a.ms}`); }
});
test('every gap leads to the next: wild, a fine, how many, per house, and no word that the player wrote already', () => {
  const t = quiet(1), gap = (typed, short, act, good = 'rat') => guilty(why(act, good), record(typed, short, t))?.omitted ?? null;
  assert.equal(gap('Two shillings for every rat.', PLAIN, 'breed'), 'wild'); assert.equal(gap('Two shillings for every wild rat.', WILD, 'passoff'), 'a fine');
  assert.equal(gap('Two shillings for every wild rat.', WILD, 'breed'), 'how many'); assert.equal(gap('x', `${WILD.replace('2c', '2c pen=fine:30')}`, 'passoff'), 'how many');
  for (const act of ['proxy', 'resell']) assert.equal(gap('Two shillings a wild rat, at most five each.', FIVE, act), 'per house');
  // the clerk once wrote this sentence down as a plain reward and a ban on breeding, and two cards said "did not say wild"
  for (const act of ['breed', 'resell']) assert.notEqual(gap('Two shillings for every wild rat.', `${PLAIN};ban breed rat`, act), 'wild');
  assert.equal(gap('Four shillings for every bucket.', 'bounty surrender bucket amt=4c', 'resell', 'bucket'), 'buy'); assert.equal(gap('Sixpence for every loaf sold.', 'bounty sell bread amt=1s', 'circle', 'bread'), 'by bakers');
  for (const act of ['gather', 'surrender', 'passoff', 'relabel']) assert.equal(guilty(why(act, 'rat'), { ...record('x', FIVE, t), rules: fromShort('cap surrender rat amt=5i/week') }), null);
});
test('a mend runs as it is offered, and the limit goes on the sheet together with its reward', () => {
  const t = breeders(1), rec = record('Two shillings for every rat.', PLAIN, t), e = week(PLAIN, 1).log.list('WHY', { act: 'breed' })[0], [m] = patches(t, e, rec);
  assert.equal(m.sheet.rules[0].that, 'loose'); assert.ok(m.now * 2 <= m.was); assert.ok(m.sheet.rules.every((r) => runs(r).ok && lawsOf(WILD, 'L2', t).laws.length));
  const monday = forkTown(t), five = record('x', FIVE, t); monday.enact(five.laws); monday.run(1); const last = [...week(FIVE, 1).log.list('WHY', { act: 'resell' })].filter((x) => x.d >= monday.day).at(-1);
  for (const x of patches(monday, last, five)) { assert.ok(x.now < x.was); if (x.sheet.rules.some((r) => r.do === 'cap')) assert.ok(x.sheet.rules.some((r) => r.do === 'bounty')); }
  const e2 = [...week(FIVE, 1).log.list('WHY', { act: 'passoff' })].filter((x) => x.d < monday.day)[0]; // a harder fine must not cost the player the limit
  for (const x of patches(t, e2, five)) if (x.sheet.rules.some((r) => r.do === 'bounty')) assert.ok(x.sheet.rules.some((r) => r.do === 'cap'), x.text);
  assert.equal(parts(lawsOf('cap surrender rat amt=5i/week', 'L1', t).rules[0]).fine, '');
});
test('hours: whoever opens earlier went round the law, whoever stays shut on Sunday obeyed it, and the mend shuts them', () => {
  const t = quiet(1), short = 'ban noise h=20-0 pen=fine:100', rec = record('No noise after eight at night.', short, t), e = live(1, short, { days: 7, told: true }).log.list('WHY', { act: 'shift' })[0];
  assert.equal(guilty(e, rec).field, 'when'); const [m] = patches(t, e, rec); assert.equal(m.sheet.rules[0].when, undefined); assert.equal(m.now, 0); assert.ok(m.was > 1);
  assert.equal(guilty(e, record('No drink on Sundays.', 'ban sell drink d=sun', t)), null);
});
test('a changed law: the place is given in the words in force, not in the words first typed', () => {
  const t = quiet(1), rec = { ...record('Two shillings for every rat.', PLAIN, t), text: 'Half a crown for every rat.' }, g = guilty(why('breed', 'rat'), rec);
  assert.equal(g.from, null); assert.equal(g.now.text, rec.text); assert.equal(rec.text.slice(g.now.from, g.now.from + 3), 'rat'); assert.equal(g.omitted, 'wild');
});
test('what another law in the book forbids is not missing from this one', () => {
  const t = quiet(1), rec = record('No one may sell cakes.', 'ban sell cake', t), swap = { id: 'L2', rules: fromShort('ban swap cake') };
  assert.equal(guilty(why('swap', 'cake'), rec).wouldCover.act, 'swap'); assert.equal(guilty(why('swap', 'cake'), rec, [rec, swap]), null);
});
test('a mend that would empty the chest is not offered while a cheaper one helps', () => {
  const t = breeders(1), rec = record('Two shillings for every rat.', PLAIN, t), e = week(PLAIN, 1).log.list('WHY', { act: 'breed' })[0], had = t.treasury;
  for (const x of patches(t, e, rec)) assert.ok(Number.isFinite(x.purse.was) && Number.isFinite(x.purse.now));
  t.treasury = 400; const poor = patches(t, e, rec), lasts = (x) => 2 * x.purse.now >= 400; assert.ok(poor.length > 0 && (poor.every(lasts) || !poor.some(lasts))); t.treasury = had;
});
test('a tax on every house is paid once by the house', () => {
  const t = quiet(1), [l] = lawsOf('tax live who=household amt=5c/week', 'L1', t).laws; assert.deepEqual(l.on.verb, ['dwell']); assert.equal(l.flat, true);
  const [each] = lawsOf('tax live amt=5c/week', 'L1', t).laws; assert.deepEqual(each.on.verb, ['reside']);
});
test('a fine on a reward for reports: fewer false ones, and some are found out', () => {
  const count = (short) => SEEDS.reduce((s, seed) => { const { log } = live(0, short, { town: quiet(seed), days: 14, told: true }); return { lies: s.lies + log.list('REPORT', {}).filter((e) => e.true === false).length, fined: s.fined + log.list('FINE', {}).length }; }, { lies: 0, fined: 0 });
  const free = count('bounty report amt=5s'), sworn = count('bounty report amt=5s pen=fine:10'); assert.ok(free.lies > 30, `${free.lies}`); assert.ok(sworn.lies * 2 < free.lies, `${sworn.lies} of ${free.lies}`);
  assert.equal(guilty(why('falseReport', null), record('Half a crown for every report.', 'bounty report amt=5s', quiet(1))).omitted, 'a fine');
});
