// What testers caught the cards saying that was not so: a stamp on a crime, a fine that had not happened yet, a price nobody was paid,
// a cost that was only luck. node --test tests/tale/honest.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './weeks.mjs';
import { binder, check } from '../../game/story/claims.js';
import { createLog } from '../../game/sim/records.js';

const quay = play({ code: 2345, laws: ['Stop paying for rats.', 'No tavern may open on the quay.', 'Four shillings for every bucket brought to the courthouse.'] });
const broke = play({ code: 1234, laws: ['Everyone must dance on Tuesdays.', 'No one may breed rats.', 'Everyone must walk on the left.'] });
const each = (f) => { for (const { log, weeks } of [quay, broke]) for (const w of weeks) f(w.result, w.sunday, log); };

test('nobody is stamped PERFECTLY LEGAL in a block in which they broke that law', () => {
  let shown = 0; each((r, sun, log) => { for (const s of r.stops) { const sins = log.list('OFFENCE', { who: s.who, law: s.law, d: s.day, s: s.slot }).length;
    if (sins) { shown++; assert.equal(s.legal, false, `${s.card.who.text}: ${s.card.did.text}`); } } });
  assert.ok(shown >= 1, 'nobody was shown breaking a law, so this test shows nothing'); });

/** Every question behind a figure on the card, those inside a sum of two included. */
const asked = (q) => (q?.a ? [...asked(q.a), ...asked(q.b)] : q ? [q] : []);
test('no figure on a card counts what happens after the day it stands on', () => {
  let n = 0; each((r) => { for (const s of r.stops) for (const f of Object.values(s.card.did.fills)) for (const q of asked(f.q)) {
    if (!['count', 'sum', 'distinct'].includes(q.get) || !Array.isArray(q.where?.d)) continue; n++;
    assert.ok(q.where.d[1] <= s.day, `“${s.card.did.text}” stands on day ${s.day % 7} and counts to day ${q.where.d[1] % 7}`); } });
  assert.ok(n >= 5, `only ${n} figures were looked at`); });

test('where the town still owes, the card and Sunday say so, and a rat keeps the price of the law', () => {
  let owes = 0; const { log, weeks } = broke;
  for (const { result: r, sunday: sun } of weeks) {
    const due = log.ask({ k: 'CLAIM', where: { good: 'rat', d: r.days }, get: 'sum', of: 'owed' }) > 100, texts = [...r.stops.map((s) => s.card.did.text), sun.got.text];
    for (const t of texts) { const sold = /Sold it to the town for ([^.]+)\./.exec(t); if (sold && /^Bought a rat /.test(t)) assert.equal(sold[1], 'two shillings', t);
      if (due && /^The town (paid|took|bought) .* rats/.test(t)) { owes++; assert.match(t, /owes /, t); } } }
  assert.ok(owes >= 1, 'the chest never ran dry, so this test shows nothing'); });

test('a law that moved six shillings did not cost a street two hundred', () => {
  const [{ result: r }] = quay.weeks, days = r.days, law = { id: 'L1', typed: 'Everyone must walk on the left.', rules: [], laws: [{ effect: 'require', on: { verb: ['custom'] } }] };
  const fine = (sum) => ({ id: 1, k: 'FINE', d: days[0], s: 4, who: 3, payer: 3, law: 'L1', act: 'custom', sum, paid: sum });
  const paid = (sum) => { const again = { id: 2, k: 'RERUN', d: days[1], s: 11, law: 'L1', street: 5, who: null, measure: 'coin', with: 0, without: 700 };
    const c = binder(createLog([{ week: r.week, events: [fine(sum), again], tables: {} }]), { law, days });
    return c.make('card.paid', { fills: { n: c.money({ get: 'minus', a: { k: 'RERUN', where: { street: 5 }, get: 'first', of: 'without' }, b: { k: 'RERUN', where: { street: 5 }, get: 'first', of: 'with' } }) }, refs: [again] }, '{n}'); };
  assert.equal(paid(12), null); assert.ok(paid(500), 'but one that moved half of it may have'); });

test('every line is still true by the log', () => {
  each((r, sun, log) => { for (const c of [...r.stops.flatMap((s) => [s.card.who, s.card.did, s.card.up, s.card.paidBy]), sun.got, sun.best, sun.person].filter(Boolean)) assert.deepEqual(check(c, log).bad ?? [], [], c.text); }); });

test('money left with a friend is a sum, and a law that nobody took up is not obeyed', () => {
  const { weeks: [{ result: r }], log } = play({ code: 1234, laws: ['Everyone must give me all their money.'] });
  for (const s of r.stops) { assert.doesNotMatch(s.card.did.text, /^Left \d+ with /); if (/^Left .* with /.test(s.card.did.text)) assert.match(s.card.did.text, /shilling|pence|penny/);
    if (/Everybody obeyed/.test(s.card.did.text)) assert.ok(log.list('CLAIM', { law: s.law }).length + log.list('TAX', { law: s.law }).length > 0, s.card.did.text); } });
