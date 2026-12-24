// node --test "tests/tale/*.test.mjs"   Claims against the real log of sim/records.js: what is true passes, and each kind of lie is caught.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIELDS, createLog } from '../../game/sim/records.js';
import { addFrames, binder, check, claim, failed, fill, rows, tooLong, weekly } from '../../game/story/claims.js';
import { print } from '../../game/story/text.js';
import { LINES } from '../../game/story/lines.js';
import { GOODS } from '../../game/sim/data.js';
import { lawRecord, logSlice, startOfTerm } from '../fixtures/small.mjs';

const WEEK = [21, 27], RATS = { k: 'RELEASE', where: { good: 'rat', d: WEEK } };
const term = (...more) => { const s = logSlice(); s.events.push(...more); return createLog([...startOfTerm().prologue, s]); };
const log = term(), bind = (l = log, o = {}) => binder(l, { law: lawRecord(), days: WEEK, ...o });
const FRAME = '{count} let {total} rats go on {day}. {name} was first.';
const parts = (c) => ({ fills: { count: c.count({ ...RATS, get: 'distinct', of: 'who' }, { unit: 'person' }), total: c.count({ ...RATS, get: 'sum', of: 'n' }),
    day: c.day({ ...RATS, get: 'first', of: 'd' }), name: c.name({ ...RATS, get: 'first', of: 'who' }) },
  when: [c.is({ k: 'LAW', where: { law: 'L0', op: 'repeal', d: WEEK }, get: 'count' }, '>=', 1)], refs: c.all('RELEASE', RATS.where) });

test('the worked example of CONTRACTS 8.2', () => {
  const c = bind(), made = c.make('sunday.got', parts(c), FRAME);
  assert.equal(made.text, 'Thirteen people let 41 rats go on Monday. Nessa Crake was first.');
  assert.equal(made.refs[0], 'E1042'); assert.equal(made.refs.length, 13); assert.equal(made.fills.name.value, 0); assert.equal(made.fills.count.text, 'Thirteen people');
  assert.deepEqual(check(structuredClone(made), log), { ok: true, bad: [] });                     // as it arrives from the worker
  assert.equal(c.make('sunday.got', { ...parts(c), when: [c.is({ ...RATS, get: 'count' }, '>', 99)] }, FRAME), null);
  assert.equal(failed.n, 0, 'a condition that does not hold is not a fault');
});

test('check catches every kind of lie', () => {
  const c = bind(), good = claim('sunday.got', parts(c).fills, parts(c).when, parts(c).refs, FRAME); assert.ok(check(good, log).ok);
  const lie = (change, why) => { const x = structuredClone(good); change(x); const r = check(x, log); assert.equal(r.ok, false, String(why)); assert.match(r.bad.join('\n'), why); };
  lie((x) => { x.fills.total.value = 42; }, /says 42, and the log says 41/);
  lie((x) => { x.fills.total.text = '42'; }, /prints as "41"/);
  lie((x) => { delete x.fills.total.q; }, /no query/);
  lie((x) => { x.text = x.text.replace('41', '42'); }, /not its frame/);
  lie((x) => { x.when[0].value = 2; }, /not so/);
  lie((x) => { x.refs = []; }, /no refs/);
  lie((x) => { x.refs = ['E9']; }, /E9 is not in the log/);
  lie((x) => { delete x.fills.day; }, /\{day\} is not filled/);
  lie((x) => { x.frame = x.frame.replace('was', 'was 1 of the'); }, /hold a figure/);
  lie((x) => { x.fills.name.value = 10; x.fills.name.text = 'Jory Bick'; }, /says 10, and the log says 0/);
  const bare = claim('x', {}, [], ['E1042']); assert.match(check({ ...bare, text: '41 rats' }, log).bad.join(), /outside the fills/);
  const who = { get: 'person', where: { who: 3 }, of: 'name' }; assert.equal(check(claim('x', { a: fill('name', 4, who) }, [], ['E1042'], '{a}.'), log).ok, false);
});

test('nothing recorded is not zero, and a line too long is dropped', () => {
  const c = bind(), none = { k: 'FINE', where: {}, get: 'last', of: 'sum' };
  assert.equal(c.holds(c.is(none, '<=', 0)), false); assert.equal(c.holds(c.is(none, '==', 0)), false);
  assert.equal(c.money(none).text, null); assert.equal(c.make('card.up', { fills: { sum: c.money(none) }, refs: [1042] }, '{sum}'), null);
  assert.equal(c.make('card.did', { fills: {}, refs: [1042] }, 'one word after another until there are more of them than a caption may have'), null);
  assert.match(tooLong({ line: 'card.x', text: 'a '.repeat(13) }), /13 words/); assert.equal(failed.n, 0);
});

test('live Claude may bring no number and no name of its own', () => {
  const c = bind(), f = { f1: c.name(0), f2: c.count({ ...RATS, get: 'sum', of: 'n' }) }, live = (frame) => check(claim('live', f, [], ['E1042'], frame), log);
  assert.deepEqual(live('You stopped paying. {f1} opened the arch, and {f2} rats walked out. Nobody was hurt.').bad, []);
  assert.match(live('{f1} let {f2} rats go, twenty of them grey.').bad.join(), /"twenty" is a number/);
  assert.match(live('{f1} let {f2} rats go and Odo saw it.').bad.join(), /"Odo" is a name/);
  assert.match(live('{f1} let {f2} rats go in 1807.').bad.join(), /figure/);
});

test('a gain becomes a week’s worth only when the log can say how much', () => {
  const why = { k: 'WHY', d: 23, s: 5, who: 0, act: 'surrender', good: 'rat', law: 'L0', gain: 4 };
  const paid = (id, n, d) => ({ id, k: 'CLAIM', d, s: 5, who: 0, law: 'L0', good: 'rat', n, act: 'surrender', paid: n * 4 });
  const l = term(paid(2000, 5, 22), paid(2001, 3, 24), paid(2002, 9, 28)), w = (per, x = l) => weekly({ ...why, per }, x);
  assert.deepEqual([w('week'), w('day'), w('unit'), w('block'), w('once')], [4, 28, 32, 8, null]); assert.equal(w('unit', log), null);
  assert.equal(weekly({ ...why, per: 'day', gain: undefined }, l), null);
});

test('the binders’ worked example runs on these helpers, and each clause can stop it', async () => {
  addFrames(LINES);
  const code = readFileSync(new URL('./BINDERS.md', import.meta.url), 'utf8').match(/```js\n([\s\S]*?)```/)[1], id = 'release-on-repeal-gossip-01';
  const { default: binders } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
  const slice = (change = (e) => e) => { const s = logSlice(); s.events = s.events.map(change);
    const own = { n: 3, d: [21, 21, 21], s: [11, 11, 11], who: [0, 10, 6], good: ['rat', 'rat', 'rat'] }; return { s, own }; };
  const run = ({ change, left = [0, 1, 0], law = lawRecord() } = {}) => {
    const { s, own } = slice((e) => described(change ? change(e) : e, law)); s.tables.HOLD = tableOf(own, left);
    const { prologue } = startOfTerm(); for (const p of prologue) p.events = p.events.map((e) => described(e, law));
    const c = bind(createLog([...prologue, s]), { law, speech: true }); return binders[id](c).map((x) => c.make(id, x)?.text ?? null); };
  assert.deepEqual(run(), ['The bounty went on Monday. So did Nessa\'s rats, all twenty-four of them.']);
  assert.deepEqual(run({ law: { ...lawRecord(), rules: [{ do: 'ban' }] } }), [], 'not a bounty');
  assert.deepEqual(run({ change: (e) => (e.k === 'LAW' ? { ...e, d: 14 } : e) }), [], 'it ended a week earlier');
  assert.deepEqual(run({ change: (e) => (e.id === 1042 ? { ...e, n: 2 } : e) }), [], 'only two');
  assert.deepEqual(run({ left: [1, 1, 0] }), [], 'kept one');
  assert.equal(run({ left: [0, 0, 0] }).length, 2, 'Jory too, had he kept none');
});
/** The fixtures are older than LAW's `do`. */
function described(e, law = lawRecord()) { return e.k === 'LAW' ? { ...e, do: law.rules.map((r) => r.do) } : e; }
/** HOLD has a field called n, which in a packed table is stored beside the number of rows. */
function tableOf(cols, left) { return { ...cols, amount: left }; }

// A log with one RELEASE of n of a good, and the claim that a frame makes of it.
const one = (n, good, d = 21) => createLog([{ week: 1, tables: {}, events: [{ id: 1, k: 'RELEASE', d, s: 3, who: 0, good, n, spot: 18 }] }]);
const saying = (n, good, frame, form, speech) => { const l = one(n, good), c = binder(l, { speech }), [e] = c.all('RELEASE');
  const made = c.make('x', { fills: { count: c.count(e, 'n'), item: c.good(e, 'good', form) }, refs: [e] }, frame);
  if (made) assert.deepEqual(check(structuredClone(made), l), { ok: true, bad: [] }); return made; };

test('a good behind a number is a thing to count, whatever the binder asked for', () => {
  const say = (n, good, form, speech) => saying(n, good, 'She had {count} {item}.', form, speech)?.text;
  assert.deepEqual([0, 1, 2, 13].map((n) => say(n, 'bread')), ['She had no loaves.', 'She had one loaf.', 'She had two loaves.', 'She had 13 loaves.']);
  assert.equal(say(13, 'bread', undefined, true), 'She had thirteen loaves.'); assert.equal(say(0.3, 'bread'), 'She had less than one loaf.');
  for (const good of Object.keys(GOODS).filter((g) => g !== 'coin')) for (const n of [0, 1, 2, 40]) for (const form of [undefined, { many: true }, { one: true }, { a: true }])
    assert.equal(say(n, good, form), `She had ${print('count', n, { good })}.`, `${n} ${good}`);
  assert.equal(saying(1, 'goose', '{count} {item} sold.').text, 'One goose sold.'); assert.equal(saying(0, 'goose', '{count} {item} sold.').text, 'No geese sold.');
  const twice = 'Fined for {count} {item}. I ask to pay in {item}.';
  assert.equal(saying(1, 'bread', twice, { many: true }).text, 'Fined for one loaf. I ask to pay in loaves.'); assert.equal(saying(5, 'bread', twice).text, 'Fined for five loaves. I ask to pay in bread.');
  assert.equal(saying(3, 'cloth', 'She had two {item}, a {item} and {count}.').text, 'She had two bolts of cloth, a bolt of cloth and three.');
  assert.equal(saying(3, 'cloth', '{item} sold out, all {count}.').text, 'Cloth sold out, all three.');
  const l = one(3, 'bread'), made = saying(3, 'bread', 'She had {count} {item}.'), lie = structuredClone(made);
  lie.text = 'She had three bread.'; lie.fills.item.text = 'bread'; assert.equal(check(lie, l).ok, false, 'three bread');
  const before = failed.n; assert.equal(saying(4, 'coin', 'She had {count} {item}.'), null, 'four coins are two shillings'); assert.equal(failed.n, before + 1); failed.n = before;
});

test('people: everyone named, and those involved whom no slot names', () => {
  const c = bind(), made = c.make('sunday.got', { ...parts(c), people: [9, 0] }, FRAME);
  assert.deepEqual(made.people, [0, 9]); assert.deepEqual(c.make('sunday.got', parts(c), FRAME).people, [0]);
  assert.deepEqual(claim('x', { a: c.first(10), b: c.role(3), c: c.name(-1) }, [], [1042], '{a} {b} {c}').people, [10, 3], 'the town is nobody');
  assert.equal('people' in claim('x', {}, [], [1042], 'Rain.'), false);
  assert.match(check({ ...made, people: [9] }, log).bad.join(), /Nessa Crake is named, and is not in people/); assert.match(check({ ...made, people: [0, -1] }, log).bad.join(), /is nobody/);
  assert.ok(check({ ...made, people: undefined }, log).ok, 'a claim made by hand may leave it out');
});

test('what a law was comes from the log, as it stood that week', () => {
  const law = { law: 'L0', s: 0, k: 'LAW' }, amended = createLog([{ week: 1, tables: {}, events: [{ ...law, id: 1, d: 21, op: 'start', do: ['bounty'] }] },
    { week: 2, tables: {}, events: [{ ...law, id: 2, d: 28, op: 'amend', do: ['ban', 'tax'] }] }]);
  const at = (days) => binder(amended, { law: lawRecord(), days }), was = (c, k) => c.holds(c.does(k));
  assert.deepEqual([at([21, 27]).law.kinds, at([28, 34]).law.kinds, at(null).law.kinds], [['bounty'], ['ban', 'tax'], ['ban', 'tax']]);
  assert.deepEqual([was(at([21, 27]), 'bounty'), was(at([28, 34]), 'bounty'), was(at([28, 34]), 'tax')], [true, false, true]);
  assert.equal(bind().holds(bind().does('bounty')), false, 'a log that does not say proves nothing'); assert.deepEqual(bind().law.kinds, ['bounty'], 'but the book may still be asked');
});

test('a tapped claim opens in plain words', () => {
  const r = rows(log, 'E1042');
  assert.deepEqual(r, { title: 'Nessa Crake let 24 rats go', facts: [['When', 'Monday of week 1, daybreak'], ['Where', 'the arch under Hook Street']], spot: 18, who: 0, slot: 3, day: 21 });
  const why = rows(log, 'E1055'); assert.equal(why.title, 'Nessa Crake let rats go');
  assert.deepEqual(why.facts.slice(1), [['Worth', 'ninepence, once'], ['Otherwise', 'kept rats'], ['First to do it', 'yes'], ['The law that was struck out', 'Two shillings for every rat']]);
  assert.deepEqual(rows(log, 'E1040').facts[1], ['Your words', 'Stop paying for rats.']);
  assert.ok(!rows(log, 'E1').facts.some(([label]) => label === 'Your words'), 'nobody typed the inherited law');
  assert.equal(rows(log, 'SUPPER:1:0').title, 'Jory Bick went without supper'); assert.equal(rows(log, 'E99999'), null);
});

test('every record there is has a title and no broken facts, even with half its fields', () => {
  const plain = { who: 3, good: 'rat', law: 'L0', act: 'sell', n: 2, sum: 5, paid: 4, d: 22, s: 4, spot: 3, street: 2, number: 7, old: 60, new: 57, coins: 9, balance: 900, food: 'fish',
    from: 1, other: 4, giver: 2, nights: 1, ate: 0, total: -4, change: 'repeal', instead: 'keep', gain: 2, per: 'unit', first: true, nth: 3, typed: 'No fish.',
    oldText: 'No rats.', newText: 'No fish.', fine: 12, owed: 2, place: 4, made: 'bread', named: 'cake', price: 4, seller: 5, buyer: 6, about: 8, why: 'rent',
    born: 3, bought: 1, landed: 2, eaten: 5, when: 'dawn', op: 'amend' };
  for (const k of Object.keys(FIELDS)) for (const full of [true, false]) {
    const e = { id: 5000, k, d: 22, s: 4 }; if (full) for (const f of FIELDS[k]) if (plain[f] !== undefined) e[f] = plain[f];
    const r = rows({ get: () => e, ask: (q) => log.ask(q) }, 'E5000'); assert.ok(r.title, k);
    if (full) for (const s of [r.title, ...r.facts.flat()]) assert.doesNotMatch(String(s), /undefined|NaN|null|\[object/, `${k}: ${s}`); }
});

test('an age is a fact with a source, and a cost is not put down to a law that cannot have caused it', () => {
  const c = bind(), age = { n: c.count({ get: 'person', where: { who: 0 }, of: 'age' }) }, made = c.make('card.did', { fills: age, refs: c.all('RELEASE', RATS.where) }, 'Is {n}.');
  assert.ok(made); const lie = structuredClone(made); lie.fills.n.value++; assert.equal(check(lie, log).ok, false);
  const bucket = { ...lawRecord(), id: 'L9', laws: [{ id: 'L9.1', statute: 'L9', effect: 'require', on: { verb: ['hold'], good: ['bucket'] } }] }, b = bind(log, { law: bucket });
  const hours = { fills: { n: b.count({ ...RATS, get: 'count' }, { unit: 'hour' }) }, refs: b.all('RELEASE', RATS.where) };
  assert.equal(b.make('card.paid', hours, '{n} of sleep'), null, 'a bucket keeps nobody awake');
  assert.ok(bind(log, { law: { ...bucket, laws: [{ ...bucket.laws[0], when: [0, 5] }] } }).make('card.paid', hours, '{n} of sleep')); });
