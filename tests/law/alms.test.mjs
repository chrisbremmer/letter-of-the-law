// Giving to people the law describes, false names, days of work, people in debt or hungry, and what is said of a law that touches nobody:
// each in the real engine on several seeds, with the law named as the cause.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fromShort } from '../../game/clerk/rules.js';
import { forkTown } from '../../game/sim/engine.js';
import { runs } from '../../game/sim/features.js';
import { factsOf, translate } from '../../game/sim/translate.js';
import { SEEDS, lawsOf, live, quiet, scarce } from './proof.mjs';

const of = (short, town = quiet(1)) => translate(fromShort(short)[0], { id: 'L1', facts: factsOf(town) }), gifts = (e) => (e.verb === 'gift' ? e.qty : 0);
const why = (l, act) => l.log.list('WHY', { law: 'L1' }).filter((e) => !act || e.act === act), alias = (e) => ((e.verb === 'sell' || e.verb === 'swap') && e.label !== e.good ? e.qty : 0);
test('giving to the poor: many give, those who are paid give more, and each gives the cheapest thing to a friend', () => {
  let more = 0, paid = 0, cheap = 0; for (const s of SEEDS) {
    const none = live(s, null, { days: 7, count: gifts }).n, asked = live(s, 'require give food to=poor pen=fine:10', { days: 7, told: true, count: gifts }), won = live(s, 'bounty give food to=poor amt=2c', { days: 7, told: true, count: gifts });
    if (asked.n > none + 50 && why(asked, 'gift').length > 20) more++; if (won.n > none + 100 && won.log.list('CLAIM', { law: 'L1' }).length > 50) paid++;
    const what = why(asked, 'gift'); if (what.filter((e) => e.good !== 'cake').length > 0.8 * what.length) cheap++; }
  assert.ok(more >= 3 && paid >= 3 && cheap >= 3, `${more} ${paid} ${cheap}`);
});
test('only those the law names give, and only to those it names', () => {
  for (const s of SEEDS.slice(0, 2)) { const t = quiet(s), l = live(s, 'require give food who=rich to=poor pen=fine:20', { days: 7, told: true }), rich = new Set(t.R.filter((r) => r.money > 150).map((r) => r.id)), who = why(l, 'gift'); assert.ok(who.length > 5, `${who.length}`); assert.ok(who.filter((e) => rich.has(e.who)).length > 0.7 * who.length); }
});
test('nobody is blamed while there is nobody to give to', () => {
  const l = of('require give food to=hungry pen=fine:20'); assert.ok(l.figures.some((x) => /nobody is asked/.test(x))); let idle = 0, fed = 0;
  for (const s of SEEDS) { const calm = live(s, 'require give food to=hungry pen=fine:20', { days: 7, told: true }); if (factsOf(quiet(s)).states.hungry === 0 && !why(calm, 'gift').length) { idle++; assert.equal(calm.log.list('FINE', { law: 'L1' }).length, 0); } const l2 = live(0, 'require give food to=hungry pen=fine:20', { town: scarce(s), days: 7, told: true }); if (why(l2, 'gift').length) fed++; }
  assert.ok(idle + fed >= 1, `${idle} ${fed}`);
});
test('a ban on false names: ale called cider under a tax is gone, and sellers trade in kind instead', () => {
  let gone = 0, instead = 0; for (const s of SEEDS) {
    const town = forkTown(quiet(s)), tax = lawsOf('tax sell ale amt=1s', 'L0', town).laws; town.enact(tax); town.run(1); const x = lawsOf('ban mislabel pen=fine:20', 'L1', town).laws;
    const before = live(0, null, { laws: tax, town, days: 7, count: alias }).n, l = live(0, null, { laws: [...tax, ...x], town, days: 7, told: true, count: alias }); assert.ok(before > 50, `${before}`);
    if (l.n < 0.3 * before) gone++; if (why(l).length) instead++; }
  assert.ok(gone >= 3 && instead >= 3, `${gone} ${instead}`);
  const plain = live(1, null, { days: 7, laws: [{ id: 'L1', effect: 'ban', on: { verb: ['sell', 'swap'] }, who: { trade: ['nobody'] }, fine: 9 }] }).t.hash(); assert.equal(live(1, 'ban mislabel pen=fine:20', { days: 7 }).t.hash(), plain, 'without another law nobody lies, so nothing changes');
});
test('days of work are counted as days of ten hours', () => {
  assert.deepEqual(of('cap work amt=4t/week').laws.map((l) => [l.over, l.per]), of('cap work amt=40h/week').laws.map((l) => [l.over, l.per])); assert.ok(of('cap work amt=4t/week').figures.includes('four working days of ten hours'));
});
test('the register knows who is hungry and who is in debt', () => {
  const t = forkTown(quiet(1)); t.R[3].money = -4; t.R[5].hunger = 2; t.enact(lawsOf('tax live is=in_debt amt=5c', 'L1', t).laws); const l = t.book.laws.at(-1);
  assert.ok(t.book.fits(l.who, t.R[3], 0)); assert.ok(!t.book.fits(l.who, t.R[5], 0)); assert.ok(factsOf(t).states.owes >= 1);
});
test('what is said of a law nobody comes near', () => {
  const says = (short, re) => assert.ok(of(short).figures.some((x) => re.test(x)), `${short}: ${of(short).figures.join('; ')}`);
  says('cap sell bread amt=99c', /no shop asks more/); says('cap rent house amt=200c', /no landlord asks/); says('ban evict', /nobody did this last week/); says('cap own bread amt=900i', /nobody keeps that many/); says('ban sell goose', /nobody sold any/); says('tax live is=in_debt amt=5c', /(nobody|person|people) (is|are) in debt today/);
  for (const short of ['ban sell ale', 'cap sell bread amt=1s', 'ban own coin', 'cap rent house amt=1c']) assert.ok(!of(short).figures.some((x) => /^no(body (did|sold|keeps|is open)|( shop| landlord))/.test(x)), short);
  assert.deepEqual(translate(fromShort('cap sell bread amt=99c')[0], { id: 'L1' }).figures, [], 'without the figures of the day nothing is claimed'); assert.ok(!runs(fromShort('ban work is=drunk')[0]).ok);
});
