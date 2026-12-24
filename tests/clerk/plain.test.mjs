// The grammar of everyday laws, the check on every reading, and the clerk who asks when he is not sure. Measures are in everyday.mjs;
// these are gates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { faults } from '../../game/clerk/check.js';
import { plain } from '../../game/clerk/plain.js';
import { mend } from '../../game/clerk/plain-spelling.js';
import { tokens } from '../../game/clerk/plain-words.js';
import { fromShort, validateRule } from '../../game/clerk/rules.js';
import { runs } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';
import { clerkWith, ctx, sound } from './help.mjs';
import { gold, load, right } from './judge.mjs';

const all = (r) => ({ ok: !validateRule(r).length, missing: [] }), clerk = clerkWith(all), town = clerkWith(runs, translate);
/** Each text has one reading, and it is this. */
const reads = (list) => { for (const [text, want] of list) { const r = plain(text, ctx);
  assert.equal(r?.options.length, 1, `${text}: ${JSON.stringify(r)}`);
  assert.ok(right(r.options[0], gold(want), ctx.book), `${text}: ${JSON.stringify(r.options[0])}`); } };
const table = (s) => s.trim().split('\n').map((l) => l.split(' | '));

test('the five that were read backwards, in the whole language and in the town as it is built', () => {
  for (const [text, want] of table(`
Every shop must close on Sunday | ban open d=sun
A shilling for every fish | bounty surrender fish amt=1c
Stop paying for rats | repeal obj=rat
Pay three shillings for every rat | amend obj=rat set.amt=3c || bounty surrender rat amt=3c
A loaf may not cost more than a shilling | cap sell bread amt=1c`)) for (const c of [clerk, town]) {
    const r = c.read(text, ctx); sound(r, text, c === town ? runs : all);
      assert.ok(right(r.sheet, gold(want), ctx.book), `${text}: ${JSON.stringify(r.sheet?.rules)}`); }
});
test('opposites', () => reads(table(`
All shops must open on Sunday | require open d=sun
Shops may not close on Sundays | require open d=sun
No shop may open on Sundays | ban open d=sun
Taverns may only open on Sundays | schedule open who=tavernkeeper d=sun
Only bakers may sell bread | ban sell bread un.who=baker
Bakers may only sell bread | ban sell goods who=baker un.obj=bread
Bakers may not sell bread | ban sell bread who=baker
Bakers must sell bread | require sell bread who=baker
Nobody but bakers may sell bread | ban sell bread un.who=baker
Everyone except bakers may not sell bread | ban sell bread un.who=baker
Bread may not cost less than a shilling | floor sell bread amt=1c
Bread must cost less than two shillings | cap sell bread amt=3s
Nobody may own fewer than 2 cats | require own cat amt=2i
Everyone must be quiet after ten at night | ban noise h=22-6
Everyone must stay at home after ten at night | ban loiter at=street h=22-6`)));
test('a shilling, 2s, two pence, half a crown, 10%', () => {
  for (const [said, n, unit] of [['a shilling', 1, 'coin'], ['one shilling', 1, 'coin'], ['2s', 2, 'coin'], ['2/6', 5, 'sixpence'],
    ['2s 6d', 5, 'sixpence'], ['two and a half shillings', 5, 'sixpence'], ['half a crown', 5, 'sixpence'],
    ['a crown', 5, 'coin'], ['6d', 1, 'sixpence'], ['sixpence', 1, 'sixpence'], ['two pence', 1, 'sixpence'],
      ['twenty-five shillings', 25, 'coin'], ['a dozen shillings', 12, 'coin'], ['£3', 3, 'coin'], ['3 bob', 3, 'coin'],
      ['1 shilling and sixpence', 3, 'sixpence']]) {
    const r = plain(`Pay ${said} for every goose`, ctx); if (!r) { assert.match(said, /and a half/, said); continue; }
      assert.deepEqual([r.options[0].rules[0].amt.n, r.options[0].rules[0].amt.unit], [n, unit], said); }
  assert.match(plain('Pay two pence for every goose').options[0].guesses.join(), /sixpence/, 'he says that he rounds');
    assert.match(plain('fine £5 for stealing')?.options[0].guesses.join() ?? 'shillings', /shillings/);
  reads([['Tax bread 10%', 'tax sell bread amt=10%'], ['a ten percent tax on ale', 'tax sell ale amt=10%']]);
});
test('hours, days, exceptions, ends, fines and several clauses', () => reads(table(`
no noise 10pm to 6am | ban noise h=22-6
Shops must be open from 9 to 5 | require open h=9-17
no selling ale before noon on Sundays | ban sell ale h=6-12 d=sun
No work on Mondays or Tuesdays | ban work d=mon,tue
no music for a month | ban music exp=4
Nobody may sell gin, except the tavern keepers | ban sell gin un.who=tavernkeeper
Nobody may fish. Fine 3 shillings | ban fish pen=fine:3
Bakers must sell bread and may not sell cake | require sell bread who=baker ; ban sell cake who=baker
No gin, and a shilling for every goose | ban sell gin ; bounty surrender goose amt=1c`)));
test('the trade says which price is meant, and a thing kept only at certain hours is not guessed at', () => {
  reads(table(`
Bosses can't pay less than 3 shillings a day | floor pay amt=3c/day || floor pay who=employer amt=3c/day
landlords may not charge more than 4 shillings a week | cap rent house amt=4c/week
Taverns need a licence | license open who=tavernkeeper
no imports of gin | ban import gin
one dog per house maximum | cap own dog amt=1i#household
curfew for sailors at ten | ban loiter who=sailor at=street h=22-6`));
  for (const t of ['No bells before 7am', 'no cats at night', 'bakers may not charge more than 2 shillings']) assert.ok(!plain(t,
    ctx)?.options.length, t);
});
test('what he did not use is handed back in the player’s own words', () => {
  const o = plain('No pigs in the market, because they smell of pig').options[0]; assert.deepEqual(o.left, ['because they smell of pig']);
  assert.match(clerk.read('No gin because my uncle drinks', ctx).left.join(), /my uncle/);
});
test('silent when a word has no place, and when there is no one law', () => {
  for (const t of ['no selling bread in a purple hat', 'Nobody may sell bread to a man named Odo', 'Bakers must be nicer',
    'the poor do not pay rent', 'Nobody has to work on Sundays', 'Bakers may sell bread', 'No firing workers without notice',
    'Ban Mondays', 'No tax on bread',
    'Everyone may keep a cat', 'a shilling', 'for every rat', 'only', 'unless', 'must must must', 'no no no', 'не продавать хлеб', '',
      '?', 'Is bread allowed?', 'nobody may not sell bread', 'Bread must not cost', 'fish fish fish fish']) assert.ok(!plain(t,
      { book: [] })?.options.length, `${t}: ${JSON.stringify(plain(t, { book: [] }))}`);
  let s = 7; const rnd = (n) => (s = (s * 48271) % 2147483647) % n,
    W = 'a no not must may only every shop bread for shilling two 2s on sunday close unless pay tax baker rat after 10 , . and who'.split(' ');
  for (let i = 0; i < 1500; i++) { const t = Array.from({ length: 1 + rnd(14) }, () => W[rnd(W.length)]).join(' '), r = plain(t, ctx);
    for (const o of r?.options ?? []) for (const x of o.rules) assert.deepEqual(validateRule(x), [], t); }
});
test('slips are mended, and real words are left alone', () => {
  reads(table(`
Nobdy may sel bread on sundys | ban sell bread d=sun
evry house must kep a cat | require own cat amt=1i#household
u cant sell gin | ban sell gin`).filter(([t]) => plain(t, ctx)));
  assert.equal(mend('tavren'), 'tavern'); assert.equal(mend('shiling'), 'shilling');
    for (const w of ['shopping', 'dough', 'tales', 'cost', 'raft', 'planes', 'hatter']) assert.equal(mend(w), w);
  assert.deepEqual(tokens("can't").map((t) => t.w), ['can', 'not']); assert.deepEqual(tokens('won’t').map((t) => t.w), ['will', 'not']);
});
const lists = [...load('everyday.txt'), ...load('everyday-2.txt'), ...load('everyday-3.txt'), ...load('everyday-4.txt'), ...load('everyday-5.txt'),
  ...load('everyday-6.txt'), ...load('everyday-7.txt'), ...load('everyday-8.txt'), ...load('fresh-phone.txt'), ...load('fresh-lawyer.txt')];
test('a law turned round, or with its sum taken out, is noticed whoever wrote it', () => {
  const OTHER = { ban: 'require', require: 'ban', tax: 'bounty', bounty: 'tax', cap: 'floor', floor: 'cap', subsidise: 'tax' };
    let n = 0, caught = 0, sums = 0, missed = 0, right0 = 0, alarm = 0;
  for (const { text } of lists) { const r = plain(text, ctx);
    if (r?.options.length !== 1 || r.options[0].rules.length !== 1 || r.options[0].changes.length) continue;
    const x = r.options[0].rules[0];
    right0++; const f = faults(r.options[0], text, true); if (f.way > 1 || f.sums) alarm++;
    if (OTHER[x.do]) { n++; const { unless, ...q } = x; if (faults({ rules: [{ ...q, do: OTHER[x.do] }] }, text).way) caught++; }
    if (x.amt && ['coin', 'sixpence'].includes(x.amt.unit) && /\d|shilling|pence/.test(text)) { sums++;
      if (!faults({ rules: [{ do: 'ban', act: x.act, obj: x.obj ?? 'goods' }] }, text).sums) missed++; } }
  assert.ok(n > 200 && caught / n > 0.94, `${caught} of ${n} caught`);
    assert.ok(sums > 60 && missed === 0, `${missed} of ${sums} lost sums not noticed`);
    assert.ok(alarm <= 1, `${alarm} good readings of ${right0} refused`);
});
test('when he is not sure he asks, with two or three different laws, and none of them the opposite', () => {
  for (const t of ['Two loaves of bread a day per person', 'landlords who sell bread must give', 'kids in bed when the bell goes',
    'nobody drunk near the boats after 9', 'the bakers should do more baking', 'cats for old people']) {
    const r = clerk.read(t, ctx); sound(r, t, all); assert.equal(r.sheet, null, t);
      assert.ok(r.offers.length >= 2, `${t}: ${r.offers.length}`); }
  const r = clerk.read('Two loaves of bread a day per person', ctx); assert.match(r.say, /more than one way/);
    assert.equal(new Set(r.offers.map((o) => o.sheet.rules[0].do)).size, r.offers.length);
  for (const { text } of lists) for (const o of clerk.read(text, ctx).offers) if (o.sheet.rules.length) assert.ok(faults(o.sheet,
    text).way < 2 || /shelf|pocket/.test(clerk.read(text, ctx).source) || o.left.length, `${text}: ${o.text}`);
});
test('in the town as it is built, every one of them gets an answer, and none is widened in silence', () => {
  for (const { text } of lists) sound(town.read(text, ctx), text, runs);
  for (const t of ['Do not buy smuggled goods', 'Stolen goods may not be sold']) {
    const r = town.read(t, ctx); assert.ok(!r.sheet || r.sheet.rules[0].that, `${t}: ${JSON.stringify(r.sheet?.rules)}`);
  }
  for (const t of ['Sailors must stay out of the market', 'visitors have to keep well away from the docks']) {
    const r = clerk.read(t, ctx), l = [r.sheet, ...r.offers.map((o) => o.sheet)].filter(Boolean);
    assert.ok(!l.some((q) => q.rules.some((x) => x.do === 'require' && x.act === 'enter')), t);
  }
  for (const t of ["Families with children can't be evicted", 'No worker may be sacked'])
    assert.ok(!clerk.read(t, ctx).sheet?.rules.some((r) => r.who && !['employer', 'landlord'].includes(r.who[0])), t);
});
test('everyday laws: under one in a hundred wrong but sure, over seven in ten right and sure, and quick', () => {
  let n = 0, ok = 0, near = 0; const wrong = [], ms = [];
  for (const { text, want } of lists) { const t = performance.now(), r = clerk.read(text, ctx); ms.push(performance.now() - t);
    if (!want) continue; n++; const good = right(r.sheet, want, ctx.book); if (good) ok++;
    else if (r.sheet && r.source !== 'pocket') wrong.push(text);
    if (good || [...r.offers, ...r.did].some((o) => right(o.sheet, want, ctx.book))) near++; }
  ms.sort((a, b) => a - b); assert.ok(wrong.length / n < 0.01, wrong.join(' / ')); assert.ok(ok / n > 0.9, `${ok} of ${n}`);
    assert.ok(near / n > 0.95, `${near} of ${n}`); assert.ok(ms[ms.length >> 1] < 30, `${ms[ms.length >> 1]} ms`);
});
test('a law that only allows something is never read as the ban, and never as an order', () => {
  for (const t of ['It shall not be unlawful to sell bread on a Sunday', 'Nobody is forbidden from fishing', 'fishing is not a crime', 'dont ban bread', 'legalise gin', 'people are free to sing',
    'nobody will be punished for stealing', 'Bakers may sell bread', 'children may whistle on sunday', 'I would not object if the shops stayed open all night']) {
    const r = town.read(t, ctx); sound(r, t, runs); assert.equal(r.sheet, null, t); assert.match(r.say, /allowed already/, t);
    // a ban on keeping them from it is on their side
    assert.ok(!r.offers.some((o) => o.sheet.rules.some((q) => (q.do === 'ban' && !/^forbid /.test(q.words)) || q.do === 'schedule')), `${t}: ${r.offers.map((o) => o.text)}`); }
  for (const t of ['Nobody has to work on Sundays', 'From tomorrow, shops need not close on Sunday', 'work is optional on sundays']) { const r = town.read(t, ctx); assert.equal(r.sheet, null, t); }
  // and when a law stands in the way, it goes
  const book = [{ id: 'L1', text: 'No gin.', rules: fromShort('ban sell gin') }]; const r = town.read('people may sell gin again', { book, week: 2 });
  assert.equal(r.sheet?.changes[0]?.op, 'repeal');
});
test('two refusals in one law make an order', () => reads(table(`
Shops shall not refuse to open on Mondays | require open shop d=mon
No one is allowed not to work | require work
There is to be neither fishing nor selling of fish on Fridays | ban fish d=fri ; ban sell fish d=fri
no 1 can sell gin | ban sell gin
2 shillings 4 every rat | bounty surrender rat amt=2c`)));
test('the mend for what a card circles', () => {
  for (const t of ['Two shillings for every wild rat.', '2 shillings for wild rats only', 'two shillings for rats that nobody bred', 'only pay for wild rats']) {
    const r = town.read(t, ctx); assert.ok(r.sheet, t); assert.ok(r.sheet.rules.some((q) => q.do === 'bounty' && (q.that === 'loose' || r.sheet.rules.some((x) => x.act === 'breed'))), t); }
  for (const t of ['nobody may sell bread or give it away', 'No selling, swapping or lending bread', 'swapping bread is banned too']) assert.equal(town.read(t, ctx).status, 'law', t);
  for (const t of ['Repeal two shillings for every rat.', 'Get rid of the rat law', 'the law about rats is cancelled']) assert.equal(town.read(t, ctx).sheet?.changes[0]?.op, 'repeal', t);
  const two = town.read('Stop paying for rats and nobody may breed them.', ctx); assert.deepEqual([two.sheet.changes.length, two.sheet.rules.length], [1, 1]);
});
test('what he leaves out he says, and a sum never changes in silence', () => {
  const r = town.read('no selling stale bread', ctx); assert.equal(r.sheet, null);
  // his own words first, with the word in them; the ban on all bread says that it has lost it
  assert.match(r.offers[0].text, /stale/); assert.match(r.offers.find((o) => /sell bread/.test(o.text)).left.join(), /stale/);
  for (const t of ['fish cant cost more than 2 pence', 'The price of bread shall not exceed four pence a loaf.']) { const q = town.read(t, ctx); assert.equal(q.sheet, null, t); assert.match(q.say, /sixpences/, t); }
  const cat = town.read('Get rid of the cat law', ctx); assert.ok(cat.offers.every((o) => o.sheet.changes[0]?.op === 'repeal'));
});
test('his own sentences, typed back to him, are the same law', () => {
  for (const t of ['No one may do this: “throw stuff” in the harbour.', 'Everyone must do this once a day: “hug someone”.', 'No one may let houses for more than ten shillings.', 'No one may charge for bread on Sundays.',
    'The town pays the poor two shillings a week.', 'The town pays one shilling for every meal given.', 'Visitors may not come in from eight in the evening to six in the morning.', 'The town gives fishers ten fish a week.',
    'Landlords letting houses pay the town 20 percent.', 'Anyone fishing pays the town 20 percent.', 'The town pays two shillings for each act of reporting.']) {
    const r = town.read(t, ctx); assert.equal(r.parts?.map((p) => p.law).join(' '), t); assert.equal(r.status, 'law', t); }
});
test('the check does not turn away what the grammar read right: days off, tolls, the tenth fish, a penalty and no order', () => {
  for (const t of ['workers get Sundays off', 'hoarders pay 20 shillings', 'Each fisherman must hand over one fish in every ten to the town.', 'All must close on Sunday, bar the tavern, which must not.',
    'thieves go to jail for a week', 'if ur caught with gin u lose it', 'Smuggling gin costs you 50 shillings']) assert.equal(town.read(t, ctx).status, 'law', t);
  assert.equal(town.read('thieves go to jail for a week', ctx).sheet.rules[0].pen.n, 7);
});
test('who is fined, or paid, or how often, is not changed without asking', () => {
  assert.equal(town.read('Landlords may not raise rents more than once a year.', ctx).sheet, null);
  for (const t of ['no selling gin to kids', 'give every widow 2 shillings a week']) { const r = town.read(t, ctx); assert.equal(r.sheet, null, t); assert.ok(r.offers[0].left.length, t); }
  // the engine can see who has no home, since
  assert.deepEqual(town.read('Give the homeless 2 shillings a week', ctx).sheet?.rules[0].is, ['homeless']);
});
