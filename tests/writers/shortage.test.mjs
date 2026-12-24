// node --test "tests/writers/shortage.test.mjs"   Every line bound in story/bind/shortage.js: two small logs in which
// it is true, with the exact sentences, and for each clause of its condition a log in which only that clause fails. The real recorder writes the logs, in strict mode.
//   SHOW=1 node tests/writers/shortage.test.mjs     prints every sentence, for reading aloud
//   WHY=queues-12 node tests/writers/shortage.test.mjs   prints the clauses that fail in the first log of a line
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLog, createRecords } from '../../game/sim/records.js';
import { addFrames, binder, check, failed } from '../../game/story/claims.js';
import { LINES } from '../../game/story/lines.js';
import { fromShort } from '../../game/clerk/rules.js';
import binders, { DROPPED } from '../../game/story/bind/shortage.js';

addFrames(LINES);
const NESSA = 0, ODO = 1, DORCAS = 2, IVO = 3, MAGDA = 4, LUSK = 5, WILF = 6, RUTH = 7, HECTOR = 8, LETTICE = 9, JORY = 10, OTTILIE = 11;
const NED = 12, PEG = 13, LAVINIA = 14, SHIP = -2, GUEST = 100;                         // GUEST: somebody who eats every night
const MON = 21, TUE = 22, WED = 23, THU = 24, FRI = 25, SAT = 26, SUN = 27;               // week 1, which closes on the Sunday
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---- laws -----------------------------------------------------------------------------------------------------------
const COINS = { coin: 2, sixpence: 1 };
/** Rules say chicken where the town says hen. */
const law = (typed, short, d = MON) => { const rules = fromShort(short.replaceAll(' hen ', ' chicken '));
  return { d, record: { id: 'L1', typed, rules, laws: [], history: [], start: { day: d }, end: null },
    event: ['law', { d, s: 0, law: 'L1', op: 'start', do: rules.map((r) => r.do), typed, newText: typed,
      amounts: rules.filter((r) => r.amt).map((r) => r.amt.n * (COINS[r.amt.unit] ?? 1)) }] }; };
const after = (op, d, id = 'L1', more = {}) => ['law', { d, s: 0, law: id, op, ...more }];
const another = (kind, d = MON) => after('start', d, 'L2', { do: [kind], typed: 'Another law', newText: 'Another law' });
const RATION = (n = 2, d = MON) => law(`${n === 2 ? 'Two' : 'Three'} loaves each a day`, `ration - bread amt=${n}i/day`, d);
const BREAD = (pence = 4, d = MON) => law(`No loaf over ${pence * 6} pence`, `cap sell bread amt=${pence}s`, d);
const FISH_CAP = law('No fish over a shilling', 'cap sell fish amt=1c');
const KEEP = (good = 'bread', n = 4, d = MON) => law('Nobody keeps more than that', `cap own ${good} amt=${n}i`, d);
const DUSK = (good = 'bread', words = 'Three each after sunset') => law(words, `cap buy ${good} amt=3i/day h=20-0`);

// ---- records --------------------------------------------------------------------------------------------------------
const sale = (d, slot, seller, buyer, made, n, price = 4, more = {}) =>
  ['sale', { d, slot, seller, buyer, made, named: made, n, price, spot: 10, ...more }];
const supper = (d, who, ate = 1, more = {}) => ['supper', { d, s: 9, who, ate, good: ate ? 'bread' : null, from: ate ? 'self' : null,
  giver: ate ? who : -9, nights: ate ? 0 : 1, ...more }];
const missed = (d, who, nights = 1) => supper(d, who, 0, { nights });
const fedBy = (d, who, giver, more = {}) => supper(d, who, 1, { from: 'friend', giver, ...more });
const hold = (d, who, good, n) => ['hold', { d, s: 11, who, good, n }];
const stock = (d, firm, open, close, soldOutSlot = -1, good = 'bread') => ['stock', { d, firm, good, open, close, soldOutSlot }];
const house = (home, folk, d = 0) => ['house', { d, s: 3, home, folk, beds: 4, owner: DORCAS }];
const street = (home, on) => ['street', { d: 0, s: 3, home, street: on, number: home, next: home + 1 }];
const price = (d, seller, made, p) => ['price', { d, s: 3, seller, made, named: made, price: p }];
const money = (d, who, coins) => ['money', { d, s: 3, who, coins }];
/** order: [who, since, got] each, in line. */
const queue = (d, s, firm, order, turnedAway = []) =>
  ['queue', { d, s, firm, spot: 10, order: order.map(([who, since, got]) => ({ who, since, got })), turnedAway }];
const lend = (d, from, to, good, n, outSlot) => ['lend', { d, s: outSlot, from, to, good, n, outSlot, backDay: d, backSlot: outSlot + 2 }];
const inspect = (d, s, who, items, passed = true) =>
  ['inspect', { d, s, home: who, who, law: 'L1', items: items.map(([good, n]) => ({ good, n, shownAs: good })), passed }];
const fine = (d, s, who, good, sum) => ['fine', { d, s, who, law: 'L1', act: 'keep', good, sum, paid: sum, spot: 3 }];
const ship = (d, grain = 90) => ['ship', { d, s: 4, cargo: { grain }, price: { grain: 3 } }];
const make = (d, firm, n, unitCost, good = 'bread') => ['make', { d, s: 3, firm, good, n, unitCost }];
const larder = (d, baked = 0) => ['larder', { d, s: 11, food: baked ? 'bread' : 'fish', made: baked || 5 }];
const job = (d, firm, who, op) => ['job', { d, s: 3, firm, who, op }];
const takings = (d, who, sum) => ['income', { d, s: 11, who, source: 'takings', sum }];
const hours = (d, firm, from, to) => ['hours', { d, s: 0, firm, mask: range(from, to).reduce((m, s) => m | 1 << s, 0), usual: 0 }];
const offence = (d, who = ODO) => ['offence', { d, s: 5, who, law: 'L1', act: 'sell', good: 'bread', seen: true }];
/** Numbered keys for records that nothing changes one by one. */
const many = (name, list) => Object.fromEntries(list.map((x, i) => [`${name}${i}`, x]));

function logOf({ law: l, rows, fed = range(0, 34) }) {
  const all = [...(l ? [l.event] : []), ...fed.map((d) => supper(d, GUEST)), ...Object.values(rows).filter(Boolean)];
  const rec = createRecords({ day: 0, slot: 0, names: [] }, { strict: true }), at = ([, f]) => f.d * 12 + (f.slot ?? f.s ?? 0);
  all.map((x, i) => [x, i]).sort(([a, i], [b, j]) => at(a) - at(b) || i - j).forEach(([[k, f]]) => rec[k](f));
  return createLog([-2, -1, 0, 1, 2].map((w) => rec.week(w)));
}
/** Every claim that comes out of a scene, checked again as it would be on the page. */
function claims(id, scene) {
  const log = logOf(scene), speech = ['gossip', 'petition'].includes(LINES[id].kind),
    c = binder(log, { law: scene.law?.record ?? null, days: scene.week ?? [MON, SUN], speech });
  const before = failed.n, made = binders[id](c).map((x) => c.make(id, x)).filter(Boolean);
  assert.equal(failed.n, before, `${id}: ${JSON.stringify(failed.last)}`);
  for (const m of made) assert.deepEqual(check(structuredClone(m), log), { ok: true, bad: [] }, id);
  return made;
}
function why(id, scene) {
  const c = binder(logOf(scene), { law: scene.law?.record ?? null, days: scene.week ?? [MON, SUN] }); c.holds = () => true;
  for (const x of binders[id](c)) console.log(id, Object.entries(x.fills).map(([k, f]) => `${k}=${f?.text}`).join(' '),
    x.when.filter((w) => !binder(c.log).holds(w)).map((w) => `\n    ${JSON.stringify(w)} got ${c.ask(w.q)}`).join('')); }
/** A scene with some records changed: null takes one out, a list puts one in, anything else changes fields. */
function changed(scene, { law: l = scene.law, week = scene.week, fed = scene.fed, ...rows }) {
  const out = { ...scene.rows };
  for (const [key, x] of Object.entries(rows)) {
    if (x && !Array.isArray(x)) assert.ok(out[key], `there is no ${key} to change`);
    out[key] = x === null || Array.isArray(x) ? x : [out[key][0], { ...out[key][1], ...x }]; }
  return { ...scene, law: l, week, fed, rows: out };
}
const seen = new Set(), FIRST = new Map();                                                 // the first scene of each line
/** true: [[scene, sentence], ...], two or more. no: { why: changes to the first scene, after which the line says nothing } */
function line(id, yes, no) {
  seen.add(id); FIRST.set(id, yes[0][0]);
  test(id, () => {
    assert.ok(yes.length >= 2);
    for (const [scene, says] of yes) {
      if (process.env.WHY === id) why(id, scene);
      const made = claims(id, scene);
      if (process.env.SHOW) console.log(`${id}\n    ${(made[0]?.text ?? 'NOTHING').replace('\n', '\n    ')}`);
      assert.equal(made[0]?.text, says);
      assert.equal(new Set(yes.map(([, s]) => s)).size, yes.length);
      if (scene.people) assert.deepEqual([...made[0].people].sort((a, b) => a - b), [...scene.people].sort((a, b) => a - b)); }
    const [[first]] = yes, all = { ...no };
    if (first.law && !first.ended) all['the law was struck out at once'] = { ended: after('repeal', first.law.d) };
    if (!id.startsWith('hunger')) {
      all['somebody missed supper'] = many('hungry', range(0, 34).map((d) => missed(d, 99)));
      if (id !== 'hoarding-21') all['nobody was counting suppers'] = { fed: [] }; }                 // hoarding-21 is about suppers itself
    for (const [why, change] of Object.entries(all))
      assert.deepEqual(claims(id, changed(first, change)).map((m) => m.text), [], `${id} must be silent when ${why}`); });
}

// ---- hoarding -------------------------------------------------------------------------------------------------------
{ const scene = (who, a, b) =>
  ({ law: RATION(), rows: { a: sale(MON, 4, ODO, who, 'bread', a), b: sale(MON, 6, ODO, who, 'bread', b), home: house(who, [who]) } });
  const says = (who, n) => `Bread keeps three days. ${who} lives alone, and bought ${n} loaves the day the ration notice went up.`;
  line('hoarding-02', [[scene(HECTOR, 5, 3), says('Hector', 'eight')], [scene(NESSA, 4, 1), says('Nessa', 'five')]], {
    'it was four': { a: { n: 1 } }, 'he bought them on Tuesday': { a: { d: TUE } },
      'two live there': { home: house(HECTOR, [HECTOR, NED]) },
    'a lodger has come': { more: house(HECTOR, [HECTOR, NED], 15) }, 'nobody knows where he lives': { home: null },
    'it is a price': { law: BREAD() }, 'the ration is on fish': { law: law('Two fish each a day', 'ration - fish amt=2i/day') },
      'the ration is a week old': { law: RATION(2, 14) } }); }

{ const scene = (who, good, word, buys) => { const had = (d) => buys.slice(0, Math.max(0, d - 13)).reduce((s, n) => s + n, 0);
    return { law: law(`Three ${word} a day`, `cap buy ${good} amt=3i/day`, 14), ended: true, rows: { end: after('repeal', MON),
      ...many('bought', buys.map((n, i) => sale(14 + i, 5, PEG, who, good, n))),
        ...many('held', range(13, 27).map((d) => hold(d, who, good, had(d)))),
        ...many('town', range(13, 27).map((d) => hold(d, NED, good, 1))) } }; };
  const first = scene(NESSA, 'bucket', 'buckets', [3, 3, 3, 3]);
  line('hoarding-06', [[first, "There's no limit on buckets any more. Nessa has twelve, all bought while there was."],
    [scene(RUTH, 'cloth', 'cloths', [3, 2]), "There's no limit on bolts of cloth any more. Ruth has five, all bought while there was."]], {
    'it still stands': { end: null }, 'it was struck out a week ago': { week: [28, 34],
      ...many('more', range(28, 34).map((d) => hold(d, NESSA, 'bucket', 12))) },
    'she had one before': many('held', range(13, 27).map((d) => hold(d, NESSA, 'bucket', Math.min(13, 1 + 3 * Math.max(0, d - 13))))),
    'she made some': { bought3: null }, 'nobody counted the evening before': { town0: null, held0: null },
      'she bought one since': { late: sale(TUE, 5, PEG, NESSA, 'bucket', 1),
      ...many('held', range(13, 27).map((d) => hold(d, NESSA, 'bucket', Math.min(12, 3 * Math.max(0, d - 13)) + (d >= TUE ? 1 : 0)))) },
    'another law may limit them': { other: another('ration') }, 'it was asleep for a time': { nap: after('suspend', 14),
      woke: after('resume', 14) },
    'it was a price': { law: law('A shilling a bucket', 'cap sell bucket amt=1c', 14) } }); }

{ const scene = (who, d, good, n) =>
  ({ law: RATION(), rows: { a: sale(d, 5, ODO, who, good, n), other: sale(d, 5, ODO, NED, 'bread', 2) } });
  line('hoarding-07', [[scene(MAGDA, MON, 'cake', 8), 'The ration only says bread. Magda bought none on Monday, and eight cakes.'],
    [scene(OTTILIE, THU, 'fish', 4), 'The ration only says bread. Ottilie bought none on Thursday, and four fish.']], {
    'she bought three': { a: { n: 3 } }, 'she bought a loaf': { loaf: sale(MON, 6, ODO, MAGDA, 'bread', 1) },
      'the cakes were loaves': { a: { made: 'bread' } },
    'the ration is on all food': { law: law('Two each a day', 'ration - food amt=2i/day') },
      'a second rule limits cake': { law: law('Two each a day', 'ration - bread amt=2i/day ; ration - cake amt=2i/day') },
    'it is a price': { law: BREAD() } }); }

{ const scene = (typed, short, good, n, from, left) => ({ law: law(typed, short), people: [HECTOR], rows: {
    ...many('buy', range(from, SUN).map((d) => sale(d, 5, ODO, HECTOR, good, n))), held: hold(SUN, HECTOR, good, left) } });
  line('hoarding-10', [[scene('Two loaves each a day', 'ration - bread amt=2i/day', 'bread', 2, WED, 6),
    '"Two loaves each a day." Hector\'s bought exactly that every day for five days, and has six loaves left over.'],
    [scene('Two fish each a day', 'ration - fish amt=2i/day', 'fish', 2, FRI, 4),
      '"Two fish each a day." Hector\'s bought exactly that every day for three days, and has four fish left over.']], {
    'he missed a day': { buy2: null }, 'he bought more on one': { buy3: { n: 3 } }, 'he has three left': { held: { n: 3 } },
      'nobody counted what he has': { held: null },
    'it is by the week': { law: law('Two loaves each a week', 'ration - bread amt=2i/week') },
      'the figure in force is another': { change: after('amend', MON, 'L1', { do: ['ration'], amounts: [3] }) } }); }

{ const scene = (who, d, good, n, limit = 3) => ({ law: law('Shops sell that many', `cap sell ${good} amt=${limit}i/day who=shopkeeper`),
  rows: { a: sale(d, 4, SHIP, who, good, n, 4, { spot: 14 }), call: ship(d), home: hold(d, who, good, n) } });
  line('hoarding-12', [[scene(IVO, TUE, 'hen', 8), "The limit's for shops. Ivo met the ship on Tuesday and walked home with eight hens."],
    [scene(PEG, FRI, 'bucket', 4), "The limit's for shops. Peg met the ship on Friday and walked home with four buckets."]], {
    'he bought three': { a: { n: 3 } }, 'it is within the limit': { law: scene(IVO, TUE, 'hen', 8, 8).law },
      'he bought them from a shop': { a: { seller: ODO } }, 'the ship did not call': { call: null },
    'the limit is for everybody': { law: law('Three hens', 'cap sell hen amt=3i/day') },
      'the limit is on buckets': { law: scene(IVO, TUE, 'bucket', 8).law } }); }

{ const scene = (who, good, limit, had, sum, prices, d = TUE) =>
  ({ law: KEEP(good, limit), rows: { eve: hold(d - 1, who, good, had), then: hold(d, who, good, had), fine: fine(d, 5, who, good, sum),
    ...many('sold', prices.map(([n, p]) => sale(d + 1, 5, who, NED, good, n, p, { spot: 7 }))), day: sale(d, 3, ODO, PEG, 'cake', 1) } });
  line('hoarding-14', [[scene(IVO, 'bread', 4, 12, 4, [[5, 1.5], [3, 1.5]]),
    'Ivo was fined two shillings for eight loaves over the limit, then sold them for six shillings.'],
    [scene(PEG, 'cloth', 2, 4, 4, [[2, 3]], THU),
      'Peg was fined two shillings for two bolts of cloth over the limit, then sold them for three shillings.']], {
    'he sold fewer': { sold1: null }, 'he sold more at once': { sold1: { n: 4 } }, 'he lost by it': { fine: { sum: 13 } },
      'he had more the evening before': { eve: { n: 13 } },
    'he got some that day': { then: { n: 14 } }, 'the fine was for something else': { fine: { good: 'cake' } },
      'the law limits buying': { law: law('Four loaves', 'cap buy bread amt=4i/day') },
    'he sold them first': { sold0: { d: MON }, sold1: { d: MON } } }); }

{ const scene = (good, words, now, was, seller = ODO) =>
  ({ law: DUSK(good, words), rows: { ...many('now', now.map((n, i) => sale(MON, 3 + i, seller, NED + i, good, n))),
  late: sale(MON, 10, seller, NED, good, 50),
    ...many('was', was.map((n, i) => sale(7 * i, 5, seller, NED, good, n))) } });
  line('hoarding-16', [[scene('bread', 'Three each after sunset', [200, 212], [90, 100, 98]),
    'Limit on loaves begins at sunset\nBy sunset on Monday, 412 had been sold. The usual figure is 96.'],
    [scene('fish', 'From dusk, three fish each', [30, 11], [10, 14, 12]),
      'Limit on fish begins at sunset\nBy sunset on Monday, 41 had been sold. The usual figure is twelve.']], {
    'it is not twice as many': { now1: { n: 5 }, now0: { n: 180 } },
      'he wrote another hour': { law: DUSK('bread', 'Three each after eight') },
      'it begins at six': { law: law('Three each after sunset', 'cap buy bread amt=3i/day h=18-0') },
    'there is one Monday to compare': { was0: null, was1: null }, 'the ship bought them': { now0: { buyer: SHIP, seller: SHIP },
      now1: { seller: SHIP } }, 'they came after sunset': { now0: { slot: 10 }, now1: { slot: 11 } } }); }

{ const scene = (who, d, slot, a, b, next, l = RATION()) =>
  ({ law: l, rows: { early: sale(d, slot - 1, ODO, PEG, 'bread', 2), a: sale(d, slot, ODO, who, 'bread', a),
  b: sale(d, slot, ODO, who, 'bread', b),
    line: queue(d, slot, 0, [[who, slot, a + b], [next, slot, 0]], [next]), shop: stock(d, 0, 40, 0, slot) } });
  line('hoarding-17', [[scene(DORCAS, MON, 5, 5, 3, HECTOR),
    'Last eight loaves go to one customer\nDorcas Tull, landlord, was served at ten on Monday. Next in line was Hector Plumb.'],
    [scene(PEG, WED, 7, 3, 1, JORY, BREAD()),
      'Last four loaves go to one customer\nPeg Rudd, weaver, was served at two on Wednesday. Next in line was Jory Bick.']], {
    'it was three': { a: { n: 1 }, b: { n: 2 } }, 'somebody bought one later': { late: sale(MON, 6, ODO, PEG, 'bread', 1) },
      'the next was served': { line: queue(MON, 5, 0, [[DORCAS, 5, 8], [HECTOR, 5, 0]]) },
    'it still had bread': { shop: { close: 4, soldOutSlot: -1 } }, 'nobody was next': { line: queue(MON, 5, 0, [[DORCAS, 5, 8]]) },
      'the law is on fish': { law: FISH_CAP } }); }

{ const scene = (d, shops, homes, l = RATION()) =>
  ({ law: l, rows: { ...many('shop', shops.map((n, i) => stock(d, i, 40, n))), ...many('home', homes.map((n, i) => hold(d, i, 'bread', n))),
  town: hold(d, -1, 'bread', 999) } });
  line('hoarding-18', [[scene(TUE, [0, 0], [400, 211]),
    'Loaves in town: 611\nThe bakeries closed on Tuesday with none of them. Kitchens held 611.'],
    [scene(THU, [8, 4], [600, 40], BREAD()),
      'Loaves in town: 652\nThe bakeries closed on Thursday with twelve of them. Kitchens held 640.']], {
    'the bakeries kept more': { shop0: { close: 130 } }, 'nobody counted the bakeries': { shop0: null, shop1: null },
      'nobody counted the kitchens': { home0: null, home1: null }, 'the law is on fish': { law: FISH_CAP } }); }

{ const lent = (who, good, shown, n, d = WED) =>
  ({ [`lend${who}`]: lend(d, who, GUEST, good, n, 4), [`call${who}`]: inspect(d, 5, who, [[good, shown]]) });
  const scene = (good, over, calm) =>
    ({ law: KEEP(good), rows: { ...Object.assign({}, ...over.map(([who, shown, n]) => lent(who, good, shown, n))),
    ...many('calm', calm.map((who) => inspect(THU, 5, who, [[good, 1]]))) } });
  line('hoarding-19', [[scene('bread', [[NED, 4, 3], [PEG, 3, 2], [JORY, 4, 1]], [RUTH, LUSK]),
    'Nobody found over limit on loaves\nThe constable called on five residents this week. Before the call, three of them lent loaves to a friend.'],
    [scene('hen', [[LETTICE, 4, 9], [JORY, 2, 6]], range(20, 105)),
      'Nobody found over limit on hens\nThe constable called on 88 residents this week. Before the call, two of them lent hens to a friend.']], {
    'one was found over it': { calm0: { passed: false } }, 'only one needed to': { lend12: { n: 0.5, d: MON }, lend13: { n: 1 },
      lend10: { d: MON } }, 'it limits buying': { law: law('Four loaves', 'cap buy bread amt=4i/day') } }); }

{ const scene = (who, good, d, n, was, now, coins) =>
  ({ law: law('That price and no more', `cap sell ${good} amt=${now}s`), rows: { a: sale(d, 5, ODO, who, good, n - 1, was),
  b: sale(d, 6, ODO, who, good, 1, was), eve: price(20, ODO, good, was), now: price(MON, ODO, good, coins ?? now) } });
  line('hoarding-20', [[scene(DORCAS, 'bread', 18, 8, 9, 4),
    'Price of loaves falls to two shillings\nIt was four shillings and sixpence on Friday, when Dorcas Tull, landlord, bought eight.'],
    [scene(PEG, 'cake', 16, 4, 8, 5),
      'Price of cakes falls to two shillings and sixpence\nIt was four shillings on Wednesday, when Peg Rudd, weaver, bought four.']], {
    'she bought three': { a: { n: 2 } }, 'it was no dearer': { a: { price: 4 }, b: { price: 4 } },
      'she bought them a week before': { a: { d: 14 }, b: { d: 14 } }, 'she bought them after': { a: { d: MON }, b: { d: MON } },
    'one asks more than the law allows': { dear: price(MON, LAVINIA, 'bread', 5) }, 'nobody asks a price': { now: null },
      'the cap is on fish': { law: FISH_CAP }, 'the cap is for bakers': { law: law('That price', 'cap sell bread amt=4s who=baker') } }); }

{ const scene = (who, n, d, guests) =>
  ({ law: RATION(), rows: { a: sale(20, 5, ODO, who, 'bread', n), shop0: stock(d, 0, 40, 0, 5), shop1: stock(d, 1, 40, 0, 7),
  other: sale(MON, 5, ODO, NED, 'bread', 1),
    ...many('ate', guests.map((g) => fedBy(d, g, who))) } });
  line('hoarding-21', [[scene(DORCAS, 7, WED, [20, 21, 22, 23, 24]),
    "Dorcas Tull's loaves feed five\nThe landlord bought seven before the ration. On Wednesday, with bakeries empty, five residents had supper from them."],
    [scene(PEG, 3, TUE, [NED, JORY]),
      "Peg Rudd's loaves feed two\nThe weaver bought three before the ration. On Tuesday, with bakeries empty, two residents had supper from them."]], {
    'she bought two': { a: { n: 2 } }, 'more ate than she bought': { a: { n: 4 } }, 'one ate': { ate1: null, ate2: null, ate3: null,
      ate4: null }, 'she bought them earlier': { a: { d: 18 } }, 'a bakery had some': { shop1: { close: 3, soldOutSlot: -1 } },
    'nobody counted the bakeries': { shop0: null, shop1: null },
      'she has bought more since': { more: sale(TUE, 5, ODO, DORCAS, 'bread', 1) },
      'they ate fish': many('ate', range(20, 24).map((g) => fedBy(WED, g, DORCAS, { good: 'fish' }))),
    'it is a price': { law: BREAD() } }); }

{ const scene = (good, was, now) =>
  ({ law: RATION(), rows: { a: sale(15, 5, ODO, NED, good, was), b: sale(TUE, 5, ODO, NED, good, now - 1),
  c: sale(FRI, 5, ODO, PEG, good, 1) } });
  line('hoarding-22', [[scene('cake', 14, 231), 'Bread ration kept by everyone\nSales of cakes went from 14 last week to 231 this week.'],
    [scene('fish', 90, 204), 'Bread ration kept by everyone\nSales of fish went from 90 last week to 204 this week.']], {
    'somebody broke it': { broke: offence(WED) }, 'they did not double': { b: { n: 26 } }, 'none were sold last week': { a: null },
      'they were loaves by another name': { b: { made: 'bread' } },
      'it limits all food': { law: law('Two each', 'ration - food amt=2i/day') } }); }

{ const scene = (who, d, n, shops, l = RATION()) =>
  ({ law: l, rows: { held: hold(d, who, 'bread', n), ...many('shop', shops.map((x, i) => stock(d, i, 40, x))) } });
  line('hoarding-24', [[scene(DORCAS, WED, 8, [0, 0]), "Dorcas Tull's kitchen: eight loaves. The bakery, same evening: none."],
    [scene(PEG, FRI, 5, [3, 1], BREAD()), "Peg Rudd's kitchen: five loaves. The bakery, same evening: four."]], {
    'she has four': { held: { n: 4 } }, 'the bakeries have five': { shop0: { close: 5 } },
      'nobody counted them': { shop0: null, shop1: null }, 'it is another evening': { held: { d: THU } },
      'the law is on fish': { law: FISH_CAP } }); }

{ const scene = (who, friend, good, d, shown, n, had) =>
  ({ law: KEEP(good), rows: { eve: hold(d - 1, who, good, shown + n), eveF: hold(d - 1, friend, good, had),
  then: hold(d, who, good, shown + n), thenF: hold(d, friend, good, had),
    loan: lend(d, who, friend, good, n, 4), call: inspect(d, 5, who, [[good, shown]]), day: sale(d, 3, ODO, PEG, 'cake', 1) } });
  line('hoarding-25', [[scene(MAGDA, JORY, 'bread', TUE, 2, 6, 3), 'Inspection day. Magda Quist has two loaves. Jory Bick has nine.'],
    [scene(LETTICE, OTTILIE, 'hen', THU, 4, 5, 0), 'Inspection day. Lettice Dray has four hens. Ottilie Marsh has five.']], {
    'she lent one': { loan: { n: 1 }, eve: { n: 3 }, then: { n: 3 } }, 'she lent them after the call': { loan: { outSlot: 6 } },
      'she lent them long before': { loan: { outSlot: 2 } }, 'she has one': { eve: { n: 7 }, then: { n: 7 },
      call: inspect(TUE, 5, MAGDA, [['bread', 1]]) },
    'he has fewer than she has': { eve: { n: 6 }, then: { n: 6 }, call: inspect(TUE, 5, MAGDA, [['bread', 4]]), loan: { n: 2 },
      eveF: { n: 1 }, thenF: { n: 1 } }, 'she had more to show': { call: inspect(TUE, 5, MAGDA, [['bread', 3]]) },
    'he bought some that day': { more: sale(TUE, 3, ODO, JORY, 'bread', 1) }, 'he ate some that day': { thenF: { n: 2 } },
      'it limits buying': { law: law('Four loaves', 'cap buy bread amt=4i/day') } }); }

{ const scene = (who, slot, n, good = 'bread') =>
  ({ law: DUSK(good, `Three ${good} each from sunset`), rows: { a: sale(MON, slot, ODO, who, good, 2),
  b: sale(MON, slot - 1, ODO, who, good, n - 2) } });
  line('hoarding-27', [[scene(OTTILIE, 6, 5), 'Ottilie Marsh, noon, with five loaves. The limit starts at sunset.'],
    [scene(NESSA, 6, 8, 'bucket'), 'Nessa Crake, noon, with eight buckets. The limit starts at sunset.']], {
    'she bought four': { b: { n: 2 } }, 'she sold one': { less: sale(MON, 7, OTTILIE, NED, 'bread', 1) },
      'she came after sunset': { a: { slot: 10 } }, 'he wrote another hour': { law: DUSK('bread', 'Three loaves from eight') },
      'it began last week': { law: law('Three from sunset', 'cap buy bread amt=3i/day h=20-0', 14) } }); }

{ const scene = (who, good, d, n, was, now) => ({ law: law('That price and no more', `cap sell ${good} amt=${now}s`), people: [who],
  rows: { a: sale(d, 5, ODO, who, good, n, was), eve: price(20, ODO, good, was), now: price(SUN, ODO, good, now), left: hold(SUN, who, good, 1) } });
  line('hoarding-28', [[scene(DORCAS, 'bread', 18, 8, 9, 4),
    'I bought eight loaves at four shillings and sixpence each, and your law has made them two shillings. I ask for a law that puts mine back.'],
    [scene(NED, 'cloth', 15, 4, 12, 6),
      'I bought four bolts of cloth at six shillings each, and your law has made them three shillings. I ask for a law that puts mine back.']], {
    'he has none left': { left: { n: 0 } }, 'he bought three': { a: { n: 3 } }, 'he bought them a fortnight ago': { a: { d: 13 } },
      'it is no cheaper': { a: { price: 4 } }, 'a seller asks more': { dear: price(SUN, LAVINIA, 'bread', 6) } }); }

{ const scene = (who, good, n, other, l = law('Two buckets each', 'cap buy bucket amt=2i/day')) =>
  ({ law: l, people: [who], rows: { a: sale(SUN, 5, ODO, who, good, n), b: sale(SUN, 5, ODO, NED, good, other),
  c: sale(SUN, 6, ODO, PEG, good, 1) } });
  line('hoarding-29', [[scene(DORCAS, 'bread', 8, 2),
    'I ask that loaves be limited to two for each customer, starting tomorrow. Today I bought eight.'],
    [scene(LUSK, 'cake', 4, 3), 'I ask that cakes be limited to three for each customer, starting tomorrow. Today I bought four.']], {
    'he bought three': { a: { n: 3 } }, 'nobody else bought any': { b: null, c: null },
      'loaves are limited': { law: law('Two loaves each', 'cap buy bread amt=2i/day') },
      'another law may limit them': { other: another('cap') }, 'it was yesterday': { a: { d: SAT } },
    'the law limits nothing': { law: law('No gin', 'ban sell gin') } }); }

{ const scene = (who, good, limit, n, sum) =>
  ({ law: KEEP(good, limit), people: [who], rows: { fine: fine(WED, 5, who, good, sum), eve: hold(TUE, who, good, n),
  then: hold(WED, who, good, n), left: hold(SUN, who, good, 2) } });
  line('hoarding-30', [[scene(HECTOR, 'bread', 4, 8, 4), 'I was fined two shillings for keeping eight loaves. I ask to pay it in loaves.'],
    [scene(LETTICE, 'hen', 2, 5, 6), 'I was fined three shillings for keeping five hens. I ask to pay it in hens.']], {
    'he has none left': { left: { n: 0 } }, 'he had more the evening before': { eve: { n: 9 } },
      'he is within the limit': { law: KEEP('bread', 8) }, 'he had three': { eve: { n: 3 }, then: { n: 3 }, law: KEEP('bread', 2) },
      'it was for hens': { fine: { good: 'hen' } } }); }

{ const scene = (who, n, p) => ({ law: law('Bakers may not ask more', 'cap sell bread amt=4s who=baker'), people: [who],
  rows: { a: sale(TUE, 5, who, NED, 'bread', n - 1, p, { spot: 3 }), b: sale(TUE, 6, who, PEG, 'bread', 1, p, { spot: 3 }) } });
  line('hoarding-31', [[scene(DORCAS, 8, 9),
    'The cap on bread is for bakers. I sold eight loaves at four shillings and sixpence, and ask you to write me down as landlord.'],
    [scene(PEG, 3, 5), 'The cap on bread is for bakers. I sold three loaves at two shillings and sixpence, and ask you to write me down as weaver.']], {
    'she sold two': { a: { n: 1 } }, 'it was within the cap': { a: { price: 4 }, b: { price: 4 } },
      'she is a baker': { a: { seller: ODO }, b: { seller: ODO } }, 'the cap is for everybody': { law: BREAD() } }); }

{ const scene = (who, good, n) =>
  ({ law: law('That many each a day', `cap buy ${good} amt=3i/day`), rows: { held: hold(SUN, who, good, n) } });
  line('hoarding-32', [[scene(DORCAS, 'bread', 8), 'The limit is on buying, and not on keeping. Dorcas Tull is keeping eight loaves.'],
    [scene(OTTILIE, 'bucket', 5), 'The limit is on buying, and not on keeping. Ottilie Marsh is keeping five buckets.']], {
    'she has four': { held: { n: 4 } }, 'it was on Saturday': { held: { d: SAT } },
      'it limits keeping too': { law: law('Three to buy, three to keep', 'cap buy bread amt=3i/day ; cap own bread amt=3i') },
      'it limits keeping only': { law: KEEP() } }); }

{ const scene = (who, good, n, d, was, now) =>
  ({ law: law('Three each a day', `cap buy ${good} amt=3i/day`), rows: { a: sale(d, 5, ODO, who, good, n, was),
  now: price(SUN, who, good, now), held: hold(SUN, who, good, n) } });
  line('hoarding-35', [[scene(IVO, 'bread', 8, TUE, 4, 9),
    'FOR SALE. Eight loaves, bought on Tuesday at two shillings each. Now four shillings and sixpence. Apply to Ivo Sard.'],
    [scene(PEG, 'bucket', 3, FRI, 6, 7),
      'FOR SALE. Three buckets, bought on Friday at three shillings each. Now three shillings and sixpence. Apply to Peg Rudd.']], {
    'he bought two': { a: { n: 2 } }, 'he asks no more': { now: { price: 4 } }, 'he has fewer left': { held: { n: 7 } },
      'he bought them last week': { a: { d: 20 } }, 'he offers nothing': { now: null }, 'the law is on fish': { law: FISH_CAP } }); }

{ const scene = (who, good, n, typed) =>
  ({ law: law(typed, `ration - ${good} amt=${n}i/day`),
  rows: { a: sale(SUN, 4, ODO, who, good, n), back: queue(SUN, 7, 0, [[who, 7, 0]], [who]),
    before: queue(16, 4, 0, [[NED, 4, 1]]), sold: sale(16, 4, ODO, NED, 'bread', 1) } });
  line('hoarding-36', [[scene(DORCAS, 'bread', 2, 'Two loaves a day'),
    "BAKERY. By law, two loaves a day to each customer. Dorcas Tull has been back, and has had today's."],
    [scene(LUSK, 'cake', 3, 'Three cakes a day'),
      "BAKERY. By law, three cakes a day to each customer. Rev. Tobit Lusk has been back, and has had today's."]], {
    'it is one a day': { law: law('One loaf a day', 'ration - bread amt=1i/day'), a: { n: 1 } }, 'she had one': { a: { n: 1 } },
      'she was turned away first': { a: { slot: 8 } }, 'she was served again': { back: queue(SUN, 7, 0, [[DORCAS, 7, 1]]) },
    'it was yesterday': { a: { d: SAT }, back: { d: SAT } },
      'it is by the week': { law: law('Two loaves a week', 'ration - bread amt=2i/week') } }); }

// ---- queues ---------------------------------------------------------------------------------------------------------
const waiting = (d, s, ids, got, since = s) => queue(d, s, 0, ids.map((who, i) => [who, since, got[i] ?? 0]),
  ids.filter((_, i) => !got[i]));
const served = (d, s, ids, got, p = 4, seller = ODO) =>
  many('served', got.map((n, i) => (n ? sale(d, s, seller, ids[i], 'bread', n, p) : null)));
{ const scene = (who, d, close) =>
  ({ law: RATION(), rows: { line: queue(d, 4, 0, [[who, 3, 2], [PEG, 4, 2], [NED, 4, 1]]), ...served(d, 4, [who, PEG, NED], [2, 2, 1]),
  shop: stock(d, 0, 90, close), open: hours(d, 0, 4, 9) } });
  line('queues-01', [[scene(HECTOR, TUE, 31),
    'Hector was outside the bakery two hours early on Tuesday, what with the ration. They shut that night with thirty-one loaves over.'],
    [scene(RUTH, THU, 3), 'Ruth was outside the bakery two hours early on Thursday, what with the ration. They shut that night with three loaves over.']], {
    'two were over': { shop: { close: 2 } }, 'he came as it opened': { line: queue(TUE, 4, 0, [[HECTOR, 4, 2], [PEG, 4, 2], [NED, 4, 1]]) },
      'it had been open': { open: hours(TUE, 0, 3, 9) }, 'nobody noted its hours': { open: null },
    'two people came': { line: queue(TUE, 4, 0, [[HECTOR, 3, 2], [PEG, 4, 2]]) }, 'it is a price': { law: BREAD() } }); }

{ const ids = [HECTOR, PEG, NED], scene = (typed, short, s) =>
  ({ law: law(typed, short), rows: { line: queue(WED, s, 0, ids.map((who) => [who, s - 1, 1])), ...served(WED, s, ids, [1, 1, 1]) } });
  line('queues-02', [[scene('No shop may open before eight', 'ban open at=shop h=0-8', 4),
    '"No shop may open before eight." The queue opened at six.'],
    [scene("Bakers can't open until ten", 'schedule open at=bakery h=10-18', 5),
      '"Bakers can\'t open until ten." The queue opened at eight.']], {
    'they came as it opened': { line: queue(WED, 4, 0, ids.map((who) => [who, 4, 1])) },
      'it opened later': { line: queue(WED, 5, 0, ids.map((who) => [who, 4, 1])), ...served(WED, 5, ids, [1, 1, 1]) },
    'two came': { line: queue(WED, 4, 0, [[HECTOR, 3, 1], [PEG, 3, 1]]) },
      'it is about taverns': { law: law('No tavern before eight', 'ban open at=tavern h=0-8') } }); }

{ const ids = [HECTOR, NED, RUTH], scene = (who, p, d) =>
  ({ law: BREAD(), rows: { line: waiting(d, 4, ids, [1, 1]), ...served(d, 4, ids, [1, 1]),
  back: sale(d, 5, who, JORY, 'bread', 1, p, { spot: 3, covert: 1 }), home: house(40, [who]), door: street(40, 3) } });
  line('queues-04', [[scene(IVO, 9, TUE),
    "It's two shillings at the bakery and there's a queue. It's four shillings and sixpence at Ivo's back door and there isn't."],
    [scene(PEG, 5, FRI), "It's two shillings at the bakery and there's a queue. It's two shillings and sixpence at Peg's back door and there isn't."]], {
    'he asks no more': { back: { price: 4 } }, 'he sold it at the market': { back: { spot: 7 } },
      'he sold cakes': { back: { made: 'cake' } }, 'the bakery had two prices': { more: sale(TUE, 6, LAVINIA, PEG, 'bread', 1, 3) },
    'two waited': { line: waiting(TUE, 4, ids.slice(0, 2), [1, 1]) },
      'he had a queue too': { his: ['queue', { d: TUE, s: 5, firm: 9, spot: 3, order: [], turnedAway: [] }] },
      'the law is a ration': { law: RATION() } }); }

{ const scene = (typed, n, ids) =>
  ({ law: law(typed, `ration - bread amt=${n}i/day`), people: ids,
  rows: { home: house(40, ids), ...served(TUE, 4, ids, ids.map(() => n)) } });
  line('queues-06', [[scene('Two loaves a head', 2, [DORCAS, 20, 21, 22, 23]), '"Two loaves a head." Dorcas brought five heads.'],
    [scene('One loaf per head per day', 1, [OTTILIE, 30, 31]), '"One loaf per head per day." Ottilie brought three heads.']], {
    'he wrote "each"': { law: law('Two loaves each', 'ration - bread amt=2i/day') }, 'two of them came': { served2: null, served3: null,
      served4: null }, 'three came at other hours': { served2: { slot: 5 }, served3: { slot: 6 }, served4: { slot: 7 } },
    'three had less than their share': { served2: { n: 1 }, served3: { n: 1 }, served4: { n: 1 } },
      'they have moved apart': { home2: house(40, [DORCAS, 20], 14) },
      'it is a price': { law: law('Two shillings a head', 'cap sell bread amt=4s') } }); }

{ const scene = (ids, s, was) =>
  ({ law: BREAD(), people: [ids[0]], rows: { line: waiting(WED, s, ids, [2, 1], s - 1), ...served(WED, s, ids, [2, 1]),
  old: price(20, ODO, 'bread', was) } });
  line('queues-07', [[scene(range(20, 50), 3, 8),
    "Nobody queued when a loaf was four shillings. It's two shillings now, by law, and there were thirty-one of us out there by six."],
    [scene([HECTOR, NED, PEG, RUTH], 4, 6),
      "Nobody queued when a loaf was three shillings. It's two shillings now, by law, and there were four of us out there by eight."]], {
    'two waited': { line: waiting(WED, 3, [20, 21], [2, 1], 2) },
      'they came as it opened': { line: waiting(WED, 3, range(20, 50), [2, 1]) }, 'it was no dearer': { old: { price: 4 } },
      'some queued before': { before: queue(16, 4, 0, [[NED, 4, 1]]) },
    'the baker asks less than the cap': { served0: { price: 3 }, served1: { price: 3 } }, 'the law is a ration': { law: RATION() } }); }

{ const scene = (who, next, d, n, l = RATION()) =>
  ({ law: l, rows: { line: queue(d, 5, 0, [[PEG, 5, 1], [who, 5, 1], [next, 5, 0]], [next]), a: sale(d, 5, ODO, PEG, 'bread', 1),
  b: sale(d, 5, ODO, who, 'bread', 1), held: hold(d, next, 'bread', n), shop: stock(d, 0, 40, 0, 5) } });
  line('queues-08', [[scene(HECTOR, DORCAS, TUE, 7),
    'Hector got the last loaf on Tuesday. Dorcas was next in the queue, and went home to seven loaves.'],
    [scene(JORY, OTTILIE, FRI, 3, BREAD()),
      'Jory got the last loaf on Friday. Ottilie was next in the queue, and went home to three loaves.']], {
    'she had two': { held: { n: 2 } }, 'the bakery still had bread': { shop: { close: 4, soldOutSlot: -1 } },
      'she had bought one that day': { early: sale(TUE, 3, ODO, DORCAS, 'bread', 1) },
      'one was sold later': { late: sale(TUE, 6, ODO, NED, 'bread', 1) },
      'she was served': { line: queue(TUE, 5, 0, [[PEG, 5, 1], [HECTOR, 5, 1], [DORCAS, 5, 0]]) },
    'two came': { line: queue(TUE, 5, 0, [[HECTOR, 5, 1], [DORCAS, 5, 0]], [DORCAS]) }, 'the law is on fish': { law: FISH_CAP } }); }

{ const ids = [HECTOR, NED, PEG, RUTH], scene = (d, seller, s, was, now, first = ids) =>
  ({ law: BREAD(), rows: { line: waiting(d, 3, first, [2, 1], 2), ...served(d, 3, first, [2, 1], 4, seller), shop: stock(d, 0, 3, 0, s),
  was: takings(d - 7, seller, was), now: takings(d, seller, now) } });
  line('queues-12', [[scene(TUE, ODO, 4, 18, 12),
    "Odo's bakery has never had such a queue. It sold out by eight, and took three shillings less than before the cap."],
    [scene(FRI, LAVINIA, 6, 13, 12, ids.slice(0, 3)),
      "Lavinia's bakery has never had such a queue. It sold out by noon, and took sixpence less than before the cap."]], {
    'there was a longer one before': { old: waiting(9, 3, [20, 21, 22, 23, 24], [1], 2), oldSale: sale(9, 3, ODO, 20, 'bread', 1) },
      'there was one as long since': { old: waiting(THU, 3, ids, [1], 2), oldSale: sale(THU, 3, ODO, HECTOR, 'bread', 1) },
      'it had some left': { shop: { close: 2, soldOutSlot: -1 } }, 'it took more': { now: { sum: 19 } },
    'nobody counted that day': { now: null }, 'nobody counted before the cap': { was: null }, 'the law is a ration': { law: RATION() } }); }

{ const ids = [HECTOR, NED, PEG, RUTH, LUSK], scene = (d, all, got) =>
  ({ law: BREAD(), rows: { line: waiting(d, 4, all, got), ...served(d, 4, all, got), shop0: stock(d, 0, got.reduce((x, y) => x + y, 0), 0, 4),
  shop1: stock(d, 1, 0, 0) } });
  line('queues-14', [[scene(TUE, range(20, 113), [6, 4, 2]),
    'Every loaf sold at the lawful price\nOn Tuesday the bakeries had twelve. They had 94 customers.'],
    [scene(FRI, ids, [2, 1]), 'Every loaf sold at the lawful price\nOn Friday the bakeries had three. They had five customers.']], {
    'a baker broke it': { broke: offence(TUE) }, 'one was sold dearer': { dear: sale(TUE, 6, IVO, JORY, 'bread', 1, 8, { spot: 3 }) },
      'some were left': { shop1: { close: 2 } }, 'nobody counted them': { shop0: null, shop1: null },
    'one was sold as a cake': { cake: sale(TUE, 6, IVO, JORY, 'bread', 1, 4, { spot: 3, named: 'cake' }) },
      'there was a loaf for each': { served0: { n: 90 } }, 'the law is a ration': { law: RATION() } }); }

{ const ids = range(20, 50), scene = (all, was, now) => ({ law: law('No loaf over that', `cap sell bread amt=${was}s`, 14), ended: true,
  rows: { end: after('repeal', MON), line: waiting(20, 4, all, [2, 1]), ...served(20, 4, all, [2, 1], was),
  now: price(SUN, ODO, 'bread', now) } });
  line('queues-17', [[scene(ids, 4, 9),
    'No queue at bakery since Monday\nUnder the cap, 31 people waited for a loaf at two shillings. A loaf is now four shillings and sixpence.'],
    [scene(ids.slice(0, 3), 2, 6),
      'No queue at bakery since Monday\nUnder the cap, three people waited for a loaf at one shilling. A loaf is now three shillings.']], {
    'it still stands': { end: null }, 'somebody has queued since': { more: queue(WED, 4, 0, [[NED, 4, 1]]) },
      'two waited': { line: waiting(20, 4, ids.slice(0, 2), [2, 1]) }, 'it was in the afternoon': { line: waiting(20, 7, ids, [2, 1]),
      ...served(20, 7, ids, [2, 1]) }, 'a loaf is no dearer': { now: { price: 4 } },
    'they waited a day earlier': { line: waiting(19, 4, ids, [2, 1]), ...served(19, 4, ids, [2, 1]) } }); }

{ const scene = (d, open, all, p = 4) =>
  ({ law: BREAD(p), rows: { line: waiting(d, 4, all, [1, 1], 3), ...served(d, 4, all, [1, 1], p),
  shop: stock(d, 0, open, 0, 5) } }), ids = range(20, 113);
  const no = { 'it opened with one': { shop: { open: 1 } }, 'there was one for each': { shop: { open: 94 } },
    'they came later': { line: waiting(TUE, 4, ids, [1, 1]) }, 'it had opened already': { early: queue(TUE, 3, 0, [[NED, 3, 1]]) },
    'it asks less than the cap': { served0: { price: 3 }, served1: { price: 3 } },
    'nobody counted the loaves': { shop: null }, 'the law is a ration': { law: RATION() } };
  line('queues-21', [[scene(TUE, 12, ids), 'On sale at two shillings: twelve loaves. Outside: 94 people.'],
    [scene(FRI, 9, ids.slice(0, 10), 3), 'On sale at one shilling and sixpence: nine loaves. Outside: ten people.']], no);
  const mine = (...a) => ({ ...scene(...a), people: [ODO] });
  line('queues-26', [[mine(TUE, 12, ids.slice(0, 41)),
    'I opened on Tuesday with twelve loaves for forty-one people. The law says what to charge them, and I ask it to say whom.'],
    [mine(FRI, 9, ids.slice(0, 10)),
      'I opened on Friday with nine loaves for ten people. The law says what to charge them, and I ask it to say whom.']],
      { ...no, 'they came later': { line: waiting(TUE, 4, ids.slice(0, 41), [1, 1]) } }); }

{ const scene = (who, next, good, n, l = RATION()) =>
  ({ law: l, rows: { line: queue(TUE, 5, 0, [[PEG, 5, 1], [who, 5, 1], [next, 5, 0]], [next]), a: sale(TUE, 5, ODO, PEG, 'bread', 1),
  b: sale(TUE, 5, ODO, who, 'bread', 1), c: sale(TUE, 5, ODO, next, good, n), shop: stock(TUE, 0, 40, 0, 5) } });
  line('queues-22', [[scene(HECTOR, DORCAS, 'cake', 6), 'Hector Plumb, with the last loaf. Dorcas Tull, with six cakes.'],
    [scene(JORY, OTTILIE, 'fish', 2, BREAD()), 'Jory Bick, with the last loaf. Ottilie Marsh, with two fish.']], {
    'she bought one': { c: { n: 1 } }, 'the bakery still had bread': { shop: { close: 4, soldOutSlot: -1 } },
      'she bought them later': { c: { slot: 6 } }, 'one was sold later': { late: sale(TUE, 6, ODO, NED, 'bread', 1) },
      'two came': { line: queue(TUE, 5, 0, [[HECTOR, 5, 1], [DORCAS, 5, 0]], [DORCAS]) }, 'the law is on fish': { law: FISH_CAP } }); }

{ const scene = (who, on, p) =>
  ({ law: BREAD(p), people: [who], rows: { ...many('line', on.map((d) => queue(d, 4, 0, [[NED, 4, 1], [PEG, 4, 1], [who, 4, 0]], [who]))),
  ...many('sold', on.flatMap((d) => [sale(d, 4, ODO, NED, 'bread', 1, p), sale(d, 4, ODO, PEG, 'bread', 1, p)])),
    ...many('shop', on.map((d) => stock(d, 0, 2, 0, 4))), now: price(SAT, ODO, 'bread', p) } });
  line('queues-25', [[scene(HECTOR, [MON, TUE, WED, THU, FRI], 4),
    'You set bread at two shillings, and I have queued five mornings to pay it. I ask for the bread as well.'],
    [scene(RUTH, [TUE, SAT], 3), 'You set bread at one shilling and sixpence, and I have queued two mornings to pay it. I ask for the bread as well.']], {
    'it was once': { line1: null, line2: null, line3: null, line4: null },
      'he got a loaf one day': { loaf: sale(SAT, 5, ODO, HECTOR, 'bread', 1) }, 'they had not sold out': { shop2: { soldOutSlot: 7 } },
      'nobody asks the lawful price': { now: { price: 3 } }, 'the law is a ration': { law: RATION() } }); }

{ const scene = (friend, a, me, b, d) =>
  ({ law: BREAD(), people: [friend, me], rows: { ...many('theirs', range(4, 3 + a).map((s) => sale(d, s, ODO, friend, 'bread', 1))),
  ...many('mine', range(4, 3 + b).map((s) => sale(d, s, ODO, me, 'bread', 1))), third: sale(d, 4, ODO, NED, 'bread', 1),
    line: queue(d, 4, 0, [[friend, 4, 1], [me, 4, 1], [NED, 4, 1]]) } });
  line('queues-28', [[scene(DORCAS, 4, HECTOR, 3, TUE),
    'I ask that nobody be served twice in a day. Dorcas Tull was served four times on Tuesday, and I was only served three.'],
    [scene(OTTILIE, 3, JORY, 2, FRI),
      'I ask that nobody be served twice in a day. Ottilie Marsh was served three times on Friday, and I was only served two.']], {
    'he was served once': { mine1: null, mine2: null }, 'they were served as often': { theirs3: null },
      'he took two at once': { mine1: { slot: 4 }, mine2: { slot: 4 } },
      'two came': { line: queue(TUE, 4, 0, [[DORCAS, 4, 1], [HECTOR, 4, 1]]) }, 'there is a daily limit': { law: RATION() } }); }

{ const scene = (d, open, short = 'require open at=bakery h=6-16') =>
  ({ law: law('Bakeries open at six', short), rows: { shop: stock(d, 0, open, 0), open: hours(d, 0, 3, 7) } });
  line('queues-31', [[scene(TUE, 0), 'You have said when the bakery must open, and not with what. On Tuesday it opened with no loaves.'],
    [scene(FRI, 5), 'You have said when the bakery must open, and not with what. On Friday it opened with five loaves.']], {
    'it had six': { shop: { open: 6 } }, 'it stayed shut': { open: { mask: 0 } }, 'nobody noted its hours': { open: null },
      'the law sets no hour': { law: law('Bakeries must open', 'require open at=bakery') },
      'the law forbids': { law: law('Shut before six', 'ban open at=bakery h=0-6') } }); }

{ const ids = [NED, PEG], scene = (who, d, n) =>
  ({ law: BREAD(), rows: { line: queue(d, 4, 0, [who, ...ids].map((x, i) => [x, 4, i ? 1 : n])), a: sale(d, 4, ODO, who, 'bread', n),
  b: sale(d, 4, ODO, NED, 'bread', 1), c: sale(d, 4, ODO, PEG, 'bread', 1) } });
  line('queues-32', [[scene(DORCAS, TUE, 8),
    'This sets a price and not a quantity. The first customer on Tuesday was Dorcas Tull, who bought eight loaves.'],
    [scene(OTTILIE, FRI, 4), 'This sets a price and not a quantity. The first customer on Friday was Ottilie Marsh, who bought four loaves.']], {
    'she bought three': { a: { n: 3 } }, 'somebody was before her': { early: sale(TUE, 3, ODO, JORY, 'bread', 1) },
      'two came': { line: queue(TUE, 4, 0, [[DORCAS, 4, 8], [NED, 4, 1]]) },
      'it sets a quantity too': { law: law('Two at two shillings', 'cap sell bread amt=4s ; ration - bread amt=2i/day') },
      'it is a ration': { law: RATION() } }); }

{ const scene = (p, d) => ({ law: BREAD(p), rows: { shop0: stock(SUN, 0, 40, 0, 5), shop1: stock(SUN, 1, 0, 0),
  now: price(SUN, ODO, 'bread', p), ...many('empty', range(28, d - 1).map((x) => stock(x, 0, 0, 0))), next: stock(d, 0, 40, 9) } });
  line('queues-33', [[scene(4, 31), 'BAKERY. Bread is two shillings a loaf, as the law requires. There will be some on Thursday.'],
    [scene(3, 29), 'BAKERY. Bread is one shilling and sixpence a loaf, as the law requires. There will be some on Tuesday.']], {
    'one has bread': { shop1: { close: 2 } }, 'the next week is not known': { next: null },
      'nobody asks the lawful price': { now: { price: 3 } }, 'nobody counted': { shop0: null, shop1: null },
      'the law is a ration': { law: RATION() } }); }

// ---- hunger ---------------------------------------------------------------------------------------------------------
{ const homes = (on, sizes, d = SUN) => { let id = 20;
  return Object.assign({}, ...sizes.map((n, i) => { const folk = range(id, id + n - 1); id += n;
    return { [`home${i}`]: house(40 + i, folk), [`street${i}`]: street(40 + i, on),
      ...many(`none${i}x`, folk.map((who) => missed(d, who))) }; })); };
  const scene = (on, sizes, d) =>
    ({ law: null, rows: { ...homes(on, sizes), had: stock(d, 0, 40, 0, 5),
    ...many('empty', range(d + 1, SUN).map((x) => stock(x, 0, 0, 0))), ...many('food', range(d + 1, SUN).map((x) => larder(x))) } });
  const no = { 'one of them ate': { ate: null, none0x0: { ate: 1 } }, 'they live on two streets': { street0: { street: 5 } },
    'one house was empty': { home0: { folk: [] } }, 'they have moved': { later: house(40, [GUEST], 15) } };
  line('hunger-02', [[scene(3, [2, 1], TUE), "There's been no bread since Tuesday. Last night two houses on Hook Street had no supper."],
    [scene(6, [1, 1, 3], FRI), "There's been no bread since Friday. Last night three houses on Chapel Rise had no supper."]], {
    ...no, 'there was some on Sunday': { last: stock(SUN, 1, 3, 0, 4) }, 'nobody counted on Friday': { empty2: null },
      'it was more than a week ago': { had: { d: 20 }, ...many('empty', range(21, SUN).map((x) => stock(x, 0, 0, 0))) } });
  line('hunger-24', [[scene(4, [1, 2], TUE),
    'COURTHOUSE. Last night two homes on Well Lane had no supper. Anyone with food to spare is asked to take it there today.'],
    [scene(1, range(1, 11).map(() => 1), TUE),
      'COURTHOUSE. Last night eleven homes on Cod Row had no supper. Anyone with food to spare is asked to take it there today.']], no); }

{ const scene = (who, folk, d, good, n) =>
  ({ law: null, rows: { home: house(40, folk), ...many('none', folk.map((x) => missed(d - 1, x))),
  a: sale(d, 4, who, PEG, good, n, 6, { spot: 7 }), b: sale(d, 6, ODO, who, 'bread', 2) } });
  line('hunger-03', [[scene(NED, [NED, 20], TUE, 'bucket', 2),
    "Ned sold two buckets on Tuesday and bought bread. There'd been no supper in that house the night before."],
    [scene(LETTICE, [LETTICE, 30, 31], FRI, 'hen', 1),
      "Lettice sold a hen on Friday and bought bread. There'd been no supper in that house the night before."]], {
    'one of them ate': { none1: { ate: 1 } }, 'he bought bread first': { b: { slot: 3 } }, 'he bought none': { b: null },
      'he sold loaves': { a: { made: 'bread' } }, 'he has moved': { later: house(40, [20], 15) } }); }

{ const scene = (who, was, now) =>
  ({ law: null, rows: { was: price(18, ODO, 'bread', was), sunday: price(20, ODO, 'bread', was), now: price(SUN, ODO, 'bread', now),
  purse: money(SUN, who, 1), none: missed(SUN, who), other: missed(SUN, 99) } });
  line('hunger-04', [[scene(JORY, 4, 9),
    "A loaf was two shillings last week and it's four shillings and sixpence now. Jory hadn't enough, and went without supper."],
    [scene(OTTILIE, 2, 3), "A loaf was one shilling last week and it's one shilling and sixpence now. Ottilie hadn't enough, and went without supper."]], {
    'he could pay it': { purse: { coins: 9 } }, 'nobody knows what he has': { purse: null }, 'he had supper': { none: { ate: 1 } },
      'he was the only one': { other: null }, 'it was as dear last week': { was: { price: 9 } },
      'it is no dearer': { now: { price: 4 } } }); }

{ const scene = (who, d, slot) =>
  ({ law: null, rows: { hired: job(3, 2, who, 'hire'), shop: stock(d, 2, 40, 0, slot), none: missed(d, who), other: missed(d, 99) } });
  line('hunger-06', [[scene(JORY, TUE, 5), 'Jory works at a bakery. It had sold out by ten on Tuesday, and Jory went without supper.'],
    [scene(PEG, FRI, 6), 'Peg works at a bakery. It had sold out by noon on Friday, and Peg went without supper.']], {
    'he left': { left: job(15, 2, JORY, 'quit') }, 'he works at another': { hired: { firm: 1 } },
      'it was a tavern': { shop: { good: 'ale' } }, 'it had not sold out': { shop: { soldOutSlot: -1, close: 4 } },
      'he had supper': { none: { ate: 1 } }, 'he was the only one': { other: null } }); }

{ const scene = (who, nights, giver) =>
  ({ law: null, rows: { none: missed(SAT, who, nights), other: missed(SAT, 99), ate: fedBy(SUN, who, giver) } });
  line('hunger-07', [[scene(JORY, 3, MAGDA), "Jory had supper last night, after three nights without. The food was Magda's."],
    [scene(OTTILIE, 2, LUSK), "Ottilie had supper last night, after two nights without. The food was Tobit's."]], {
    'it was one night': { none: { nights: 1 } }, 'he had supper on Saturday': { none: { ate: 1, nights: 0 } },
      'he had his own': { ate: { from: 'self', giver: JORY } }, 'he missed it again': { ate: { ate: 0 } },
      'he was the only one': { other: null } }); }

{ const scene = (who, on, nights) =>
  ({ law: BREAD(), rows: { ...many('line', on.map((d) => queue(d, 4, 0, [[NED, 4, 1], [who, 4, 0]], [who]))),
  ...many('none', nights.map((d) => missed(d, who))) } });
  line('hunger-08', [[scene(JORY, [MON, TUE, WED, THU, FRI], [MON, TUE, SAT]),
    "Jory's queued five mornings since the bread law, and gone without supper on three nights."],
    [scene(PEG, [TUE, SAT], [TUE, WED]), "Peg's queued two mornings since the bread law, and gone without supper on two nights."]], {
    'he queued once': { line1: null, line2: null, line3: null, line4: null }, 'he missed one supper': { none0: null, none1: null },
      'he was served on another morning': { got: queue(SUN, 4, 0, [[JORY, 4, 1]]) }, 'the law is on fish': { law: FISH_CAP } }); }

{ const scene = (d, last, n) =>
  ({ law: null, rows: { shop0: stock(d, 0, 40, 0, last - 1), shop1: stock(d, 1, 40, 0, last),
  ...many('none', range(20, 19 + n).map((who) => missed(d, who))) } });
  line('hunger-09', [[scene(TUE, 5, 31),
    'Bread runs out on Tuesday\nThe bakeries had sold out by ten. That night 31 residents went without supper.'],
    [scene(FRI, 8, 2), 'Bread runs out on Friday\nThe bakeries had sold out by four. That night two residents went without supper.']], {
    'one had some left': { shop1: { close: 2, soldOutSlot: -1 } }, 'one never sold out': { shop1: { soldOutSlot: -1 } },
      'one resident went without': many('none', [...range(20, 50)].map((who, i) => (i ? null : missed(TUE, who)))),
      'nobody counted the bakeries': { shop0: null, shop1: null } }); }

{ const scene = (n, open) => ({ law: null, rows: { ...many('none', range(20, 19 + n).map((who) => missed(SAT, who, 2))),
  shop: stock(SUN, 0, open, 0), call: ship(TUE) } });
  line('hunger-10', [[scene(31, 0),
    'Second night without supper for 31\nThis morning the bakeries had no loaves to sell. The ship is due on Tuesday.'],
    [scene(2, 40), 'Second night without supper for two\nThis morning the bakeries had 40 loaves to sell. The ship is due on Tuesday.']], {
    'it was the first night': many('none', range(20, 50).map((who) => missed(SAT, who))), 'there was one loaf': { shop: { open: 1 } },
      'nobody counted the bakeries': { shop: null }, 'the ship has not been seen': { call: null } }); }

{ const scene = (d, was, now, n) =>
  ({ law: null, rows: { a: price(16, ODO, 'bread', was), b: price(20, ODO, 'bread', was), now: price(d, ODO, 'bread', now),
  ...many('none', range(20, 19 + n).map((who) => missed(d, who))), ...many('purse', range(20, 19 + n).map((who) => money(d, who, 1))) } });
  line('hunger-11', [[scene(TUE, 4, 8, 22),
    'Loaf rises from two shillings to four shillings\nOn Tuesday, 22 residents could not pay it and went without supper.'],
    [scene(FRI, 2, 4, 2), 'Loaf rises from one shilling to two shillings\nOn Friday, two residents could not pay it and went without supper.']], {
    'it was as dear last week': { a: { price: 9 } }, 'it rose no further': { now: { price: 4 } },
      'they could pay': many('purse', range(20, 41).map((who) => money(TUE, who, 9))),
      'nobody knows what they have': many('purse', range(20, 41).map(() => null)),
      'one could not': many('none', range(20, 41).map((who, i) => (i ? null : missed(TUE, who)))) }); }

{ const scene = (d, p, cost, n) =>
  ({ law: BREAD(p), rows: { baked: make(d, 0, 40, cost), stopped: make(d + 1, 0, 0, cost), ...many('food', range(d + 1, SUN).map((x) => larder(x))), now: price(WED, ODO, 'bread', p),
  ...many('none', range(20, 19 + n).map((who) => missed(SUN, who))) } });
  line('hunger-12', [[scene(TUE, 4, 6, 31),
    'No bread baked since Tuesday\nThe lawful price, two shillings, is less than a loaf costs to make. Last night 31 residents had no supper.'],
    [scene(FRI, 2, 5, 2), 'No bread baked since Friday\nThe lawful price, one shilling, is less than a loaf costs to make. Last night two residents had no supper.']], {
    'one baked on Saturday': { more: make(SAT, 1, 10, 6) }, 'it was a week ago': { baked: { d: 20 } },
      'the price covers it': { baked: { unitCost: 4 }, stopped: { unitCost: 4 } },
      'one went without': many('none', range(20, 50).map((who, i) => (i ? null : missed(SUN, who)))),
      'the law is a ration': { law: RATION() }, 'nobody asks the lawful price': { now: null } }); }

{ const scene = (giver, d, n, without) =>
  ({ law: null, rows: { ...many('ate', range(20, 19 + n).map((who) => fedBy(d, who, giver))),
  ...many('none', range(60, 59 + without).map((who) => missed(d, who))) } });
  line('hunger-13', [[scene(MAGDA, TUE, 6, 14),
    'Magda Quist gives supper to six\nThe tavern keeper fed them on Tuesday. That night 14 residents went without.'],
    [scene(PEG, FRI, 2, 2), 'Peg Rudd gives supper to two\nThe weaver fed them on Friday. That night two residents went without.']], {
    'one was fed': { ate1: null, ate2: null, ate3: null, ate4: null, ate5: null },
      'the town fed them': many('ate', range(20, 25).map((who) => fedBy(TUE, who, -1, { from: 'town' }))),
      'one went without': many('none', range(60, 73).map((who, i) => (i ? null : missed(TUE, who)))) }); }

{ const scene = (was, now, grain, d) =>
  ({ law: null, rows: { ...many('was', range(1, was).map((i) => missed(14 + (i % 7), 19 + i))),
  ...many('now', range(1, now).map((i) => missed(MON + (i % 7), 19 + i))), call: ship(d, grain),
  landed: ['larder', { d, s: 4, food: 'grain', landed: grain }] } });
  line('hunger-14', [[scene(140, 31, 90, TUE),
    'Fewer suppers missed this week\nThere were 140 last week and 31 this week. The ship brought 90 sacks of grain on Tuesday.'],
    [scene(19, 14, 14, FRI), 'Fewer suppers missed this week\nThere were 19 last week and 14 this week. The ship brought 14 sacks of grain on Friday.']], {
    'it fell by less than a quarter': many('more', range(1, 75).map((i) => missed(WED, 60 + i))),
      'one sack came': { landed: { landed: 1 } }, 'the ship did not call': { call: null }, 'nobody counted on one day': { fed: range(0, 15),
      ...many('now', range(1, 31).map((i) => missed(MON, 19 + i))) } }); }

{ const scene = (who, d) => ({ law: null,
  rows: { ate: supper(d, who), ...many('none', range(d + 1, SUN).map((x, i) => missed(x, who, i + 1))), other: missed(SUN, 99) } });
  line('hunger-15', [[scene(JORY, TUE), 'Jory Bick, odd-job man, who last had supper on Tuesday.'],
    [scene(PEG, FRI), 'Peg Rudd, weaver, who last had supper on Friday.']], {
    'he had supper on Sunday': { none4: { ate: 1 } }, 'he had it on Saturday': { none3: { ate: 1 } },
      'one night was not counted': { none1: null }, 'it was a week ago': { ate: { d: 20 }, m: missed(MON, JORY), t: missed(TUE, JORY) },
      'he was the only one': { other: null } }); }

{ const scene = (who, d, giver) => ({ law: null, rows: { none: missed(d - 1, who), other: missed(d - 1, 99), ate: fedBy(d, who, giver) } });
  line('hunger-16', [[scene(JORY, WED, ODO), 'Jory Bick at supper on Wednesday, with food from Odo Pell.'],
    [scene(OTTILIE, SAT, LUSK), 'Ottilie Marsh at supper on Saturday, with food from Rev. Tobit Lusk.']], {
    'he had supper the night before': { none: { ate: 1 } }, 'it was his own': { ate: { from: 'self', giver: JORY } },
      'he was the only one': { other: null } }); }

{ const scene = (who, nights, coins, loaf) =>
  ({ law: null, people: [who], rows: { hired: job(3, 2, who, 'hire'), left: job(19, 2, who, 'dismiss'), none: missed(SUN, who, nights),
  other: missed(SUN, 99), purse: money(SUN, who, coins), now: price(SUN, ODO, 'bread', loaf) } });
  line('hunger-17', [[scene(JORY, 3, 1, 9),
    'A loaf is four shillings and sixpence and I have sixpence, and I have had no supper for three nights. I ask for work, or cheaper bread.'],
    [scene(PEG, 2, 4, 5), 'A loaf is two shillings and sixpence and I have two shillings, and I have had no supper for two nights. I ask for work, or cheaper bread.']], {
    'it was one night': { none: { nights: 1 } }, 'he has work again': { again: job(TUE, 1, JORY, 'hire') },
      'nobody knows whether he works': { hired: null, left: null }, 'he can pay': { purse: { coins: 9 } },
      'he had supper': { none: { ate: 1, nights: 0 } } }); }

{ const scene = (seller, d, n) =>
  ({ law: null, people: [seller], rows: { before: queue(16, 4, 0, [[NED, 4, 1]]), sold: sale(16, 4, seller, NED, 'bread', 1),
  line: queue(d, 4, 0, range(20, 19 + n).map((who) => [who, 4, 0]), range(20, 19 + n)), grain: stock(d, 0, 0, 0, -1, 'grain'),
  a: missed(d, 20), b: missed(d, 21) } });
  line('hunger-18', [[scene(ODO, TUE, 31),
    'I had no grain on Tuesday and turned thirty-one people away. I ask the town to buy some, and I will bake it.'],
    [scene(LAVINIA, FRI, 2), 'I had no grain on Friday and turned two people away. I ask the town to buy some, and I will bake it.']], {
    'he had grain': { grain: { open: 5 } }, 'some came in the day': { grain: { close: 3 } }, 'nobody counted it': { grain: null },
      'he baked': { baked: make(TUE, 0, 10, 4) }, 'he sold some': { other: sale(TUE, 7, ODO, NED, 'bread', 1) },
      'nobody knows whose bakery it is': { before: null },
    'one came': { line: queue(TUE, 4, 0, [[20, 4, 0]], [20]) }, 'nobody missed supper': { a: null, b: null } }); }

{ const scene = (giver, who, on) =>
  ({ law: null, people: [giver, who], rows: { ...many('ate', on.map((d) => fedBy(d, who, giver))), held: hold(SUN, giver, 'cloth', 3),
  others: hold(SUN, PEG, 'bread', 2), a: missed(SUN, 98), b: missed(SUN, 99) } });
  line('hunger-19', [[scene(DORCAS, JORY, [MON, TUE, THU, SUN]),
    'I have given Jory Bick supper on four nights this week. I have no food left for tonight, and I ask the town to help.'],
    [scene(LUSK, OTTILIE, [WED, SAT]),
      'I have given Ottilie Marsh supper on two nights this week. I have no food left for tonight, and I ask the town to help.']], {
    'it was once': { ate1: null, ate2: null, ate3: null }, 'he has a fish': { fish: hold(SUN, DORCAS, 'fish', 1) },
      'nobody counted': { held: null, others: null }, 'nobody missed supper': { a: null, b: null } }); }

{ const scene = (seller, d, p, cost, n) =>
  ({ law: BREAD(p), people: [seller], rows: { before: queue(16, 4, 0, [[NED, 4, 1]]), sold: sale(16, 4, seller, NED, 'bread', 1),
  baked: make(d, 0, 40, cost), now: price(TUE, ODO, 'bread', p), ...many('none', range(20, 19 + n).map((who) => missed(SUN, who))) } });
  line('hunger-20', [[scene(ODO, TUE, 4, 6, 31),
    'I ask you to raise the price from two shillings. A loaf costs me three shillings to make, and last night thirty-one people had no supper.'],
    [scene(LAVINIA, FRI, 3, 5, 2),
      'I ask you to raise the price from one shilling and sixpence. A loaf costs me two shillings and sixpence to make, and last night two people had no supper.']], {
    'he has not stopped': { more: make(SAT, 0, 10, 6) }, 'the price covers it': { baked: { unitCost: 4 } },
      'nobody knows whose bakery it is': { before: null },
      'one went without': many('none', range(20, 50).map((who, i) => (i ? null : missed(SUN, who)))),
      'the law is a ration': { law: RATION() } }); }

// ---- caught by the fact-checker ------------------------------------------------------------------------------------------
// Each of these logs once made the line come out, and the sentence was false. Changes to the first scene of the line.
const two = law, AMENDED = after('amend', MON, 'L1', { do: ['ration'], amounts: [2] });
const amended = (kind, amounts) => after('amend', MON, 'L1', { do: [kind], amounts }), shipPays = (d, p = 1) => price(d, SHIP, 'bread', p);
const firm = (who) => ['firm', { d: 3, s: 3, firm: 1, op: 'front', paper: who, purse: ODO }];
const CAUGHT = [
  // hoarding
  ['hoarding-02', 'a sailor lodges with him', { home: house(HECTOR, [HECTOR, 210]) }],
  ['hoarding-06', 'one was born and one was eaten on the same day', { born: ['source',
    { d: 18, s: 3, who: NESSA, good: 'bucket', born: 1 }] }],
  ['hoarding-06', 'they were banned at the same time', { other: another('ban') }],
  ['hoarding-06', 'the law was about something else when she bought them', { turned: after('amend', 14, 'L1', { do: ['cap'],
    amounts: [3] }) }],
  ['hoarding-07', 'the same law limits what cakes one may keep', { law: two('Two loaves, four cakes',
    'ration - bread amt=2i/day ; cap own cake amt=4i') }],
  ['hoarding-10', 'he had one before, so not all are left over', { held: { n: 11 } }],
  ['hoarding-10', 'the law was changed to two, and he quotes the old one', { change: AMENDED }],
  ['hoarding-10', 'the law also allows a fish', { law: two('Two loaves and a fish each a day',
    'ration - bread amt=2i/day ; ration - fish amt=1i/day') }],
  ['hoarding-12', 'he bought them for a shop, and took none home', { home: { n: 0 } }],
  ['hoarding-12', 'the law limits buyers too', { law: two('Three hens',
    'cap sell hen amt=3i/day who=shopkeeper ; cap buy hen amt=3i/day') }],
  ['hoarding-12', 'another law limits buyers', { other: another('ration') }],
  ['hoarding-14', 'he was fined for buying', { law: two('Four to keep, two to buy', 'cap own bread amt=4i ; cap buy bread amt=2i/day') }],
  ['hoarding-14', 'he sold loaves from a bakery', { sold0: { spot: 10 }, sold1: { spot: 10 } }],
  ['hoarding-16', 'the town sold them to the ship', { now0: { buyer: SHIP }, now1: { buyer: SHIP } }],
  ['hoarding-17', 'he had come back, and the last loaves were two', { a: { n: 6 }, b: null,
    peg: sale(MON, 5, ODO, PEG, 'bread', 1), again: sale(MON, 5, ODO, DORCAS, 'bread', 2), line: queue(MON, 5, 0, [[DORCAS, 5, 6],
    [PEG, 5, 1], [DORCAS, 5, 2], [HECTOR, 5, 0]], [HECTOR]) }],
  ['hoarding-18', 'the two figures do not add up to the third', { shop0: { close: 3.4 }, shop1: { close: 0 }, home0: { n: 400.4 } }],
  ['hoarding-19', 'somebody was fined for keeping more', { fine: fine(FRI, 4, HECTOR, 'bread', 4) }],
  ['hoarding-19', 'he called on more for another law', { more: ['inspect', { d: FRI, s: 5, home: 60, who: 60, law: 'L2', items: [],
    passed: true }] }],
  ['hoarding-20', 'it was as cheap the day before the law', { eve: { price: 4 } }],
  ['hoarding-20', 'it fell by less than a penny', { a: { price: 4.05 }, b: { price: 4.05 }, eve: { price: 4.05 } }],
  ['hoarding-20', 'four coins is what one may spend in a week', { law: two('Two shillings a week on bread', 'cap buy bread amt=4s/week') }],
  ['hoarding-21', 'they were sailors', Object.assign({}, ...range(0, 4).map((i) => ({ [`ate${i}`]: fedBy(WED, 210 + i, DORCAS) })))],
  ['hoarding-22', 'the same law limits what cakes one may keep', { law: two('Two loaves, four cakes',
    'ration - bread amt=2i/day ; cap own cake amt=4i') }],
  ['hoarding-25', 'he had lent his own three away', { lent: lend(TUE, JORY, NED, 'bread', 3, 4) }],
  ['hoarding-28', 'it was as cheap the day before the law', { eve: { price: 4 } }],
  ['hoarding-28', 'he ate those, and bought another since', { more: sale(SAT, 5, ODO, DORCAS, 'bread', 1) }],
  ['hoarding-29', 'the law limits everything', { law: { ...law('Two of anything each', 'cap buy bucket amt=2i/day'),
    record: { ...law('Two', 'cap buy bucket amt=2i/day').record, rules: [{ do: 'cap', act: 'buy', obj: ['goods', 'bucket'],
    amt: { n: 2, unit: 'item' } }] } } }],
  ['hoarding-30', 'he was fined for buying', { law: two('Four to keep, two to buy', 'cap own bread amt=4i ; cap buy bread amt=2i/day') }],
  ['hoarding-31', 'she has signed the register as a baker', { trade: ['trade',
    { d: MON, s: 5, who: DORCAS, from: 'landlord', to: 'baker', law: 'L1' }] }],
  ['hoarding-31', 'a bakery took her on', { shop: stock(MON, 0, 9, 9), job: job(MON, 0, DORCAS, 'hire') }],
  ['hoarding-31', 'a second rule caps everybody', { law: two('Bakers two shillings, all three',
    'cap sell bread amt=4s who=baker ; cap sell bread amt=6s') }],
  ['hoarding-32', 'another law limits keeping', { other: another('cap') }],
  ['hoarding-35', 'he had eaten those, and bought others',
    { m1: sale(FRI, 5, ODO, IVO, 'bread', 2, 5), m2: sale(SAT, 5, ODO, IVO, 'bread', 2, 5) }],
  ['hoarding-35', 'it is a bakery he lends his name to', { paper: firm(IVO) }],
  ['hoarding-36', 'she had them at a back door, and it was her first visit', { a: { seller: IVO, spot: 3 } }],
  ['hoarding-36', 'it is two of any food', { law: two('Two meals a day', 'ration - food amt=2i/day') }],
  // queues
  ['queues-01', 'it had been open at dawn', { open: ['hours', { d: TUE, s: 0, firm: 0, mask: 0b1111110100, usual: 0 }] }],
  ['queues-02', 'the law was changed, and he quotes the old one', { change: amended('ban', []) }],
  ['queues-02', 'they queued elsewhere at four',
    { other: queue(WED, 4, 1, [[RUTH, 2, 1]]), sold: sale(WED, 4, LAVINIA, RUTH, 'bread', 1) }],
  ['queues-04', 'it was in a street where he does not live', { door: { street: 5 } }],
  ['queues-04', 'nobody knows where he lives', { home: null }],
  ['queues-04', 'it is dearer by less than a penny', { back: { price: 4.05 } }],
  ['queues-06', 'the law was changed, and he quotes the old one', { change: AMENDED }],
  ['queues-07', 'it was dearer by less than a penny', { old: { price: 4.05 } }],
  ['queues-07', 'the law was no cap when it began', { change: amended('cap', [4]) }],
  ['queues-08', 'she had sold two that day', { less: sale(TUE, 4, DORCAS, NED, 'bread', 2, 4, { spot: 7 }) }],
  ['queues-12', 'a longer queue once came as it opened',
    { old: waiting(9, 3, range(20, 29), [1]), oldSale: sale(9, 3, ODO, 20, 'bread', 1) }],
  ['queues-14', 'the baker ate three', { shop0: { open: 15 } }],
  ['queues-14', 'more were baked than sold', { baked: make(TUE, 0, 5, 3) }],
  ['queues-14', 'some customers never queued, and came for cake', { cake: sale(TUE, 7, ODO, HECTOR, 'cake', 1) }],
  ['queues-17', 'another baker still asks the old price', { other: price(SUN, LAVINIA, 'bread', 4) }],
  ['queues-17', 'another bakery sold it for less', { less: sale(20, 3, LAVINIA, NED, 'bread', 1, 3) }],
  ['queues-22', 'she had rented two rooms', { c: sale(TUE, 5, DORCAS, DORCAS, 'lodging', 6) }],
  ['queues-28', 'I was served by two bakers in one hour', { more: sale(TUE, 4, LAVINIA, HECTOR, 'bread', 1) }],
  ['queues-32', 'somebody had a cake before her', { early: sale(TUE, 3, ODO, JORY, 'cake', 1) }],
  ['queues-32', 'the law says how many one may be sold', { law: two('Two at two shillings',
    'cap sell bread amt=4s ; cap sell bread amt=2i/sale') }],
  ['queues-33', 'there was some on Wednesday, baked at ten and gone by noon', { empty2: { soldOutSlot: 6 } }],
  ['queues-33', 'the next is a week from today',
    { next: stock(34, 0, 40, 9), more: stock(31, 0, 0, 0), m2: stock(32, 0, 0, 0), m3: stock(33, 0, 0, 0) }],
  // hunger
  ['hunger-02', 'loaves were sold at the market', { some: sale(THU, 5, IVO, NED, 'bread', 1, 9, { spot: 7 }) }],
  ['hunger-02', 'somebody has baked at home', { home: larder(THU, 2) }],
  ['hunger-12', 'somebody has baked at home', { home: larder(FRI, 2) }],
  ['hunger-04', 'he was paid that afternoon, and the bread had gone', { paid: takings(SUN, JORY, 9) }],
  ['hunger-11', 'all but one were paid that afternoon', many('paid', range(20, 40).map((who) => takings(TUE, who, 9)))],
  ['hunger-14', 'the ship had none, and it came some other way', { call: ['ship', { d: TUE, s: 4, cargo: { cloth: 9 } }] }],
  ['hunger-17', 'he has been paid since breakfast', { paid: takings(SUN, JORY, 2) }],
  ['hunger-06', 'he has left since', { left: job(FRI, 2, JORY, 'quit') }],
  ['hunger-08', 'the law was not about bread when it began', { change: amended('cap', [4]) }],
  ['hunger-12', 'grain is cheap again, and it costs less now', { stopped: { unitCost: 3 } }],
  ['hunger-17', 'he has what a loaf costs, to the penny', { purse: { coins: 9 }, now: { price: 9.05 } }],
  ['hunger-19', 'the giver keeps a bakery', Object.assign({ held: hold(SUN, ODO, 'cloth', 3) },
    ...[MON, TUE, THU, SUN].map((d, i) => ({ [`ate${i}`]: fedBy(d, JORY, ODO) })))],
  ['hunger-20', 'grain is cheap again, and it costs less now', { stopped: make(SAT, 0, 0, 3) }],
];
for (const [id, why, change] of CAUGHT) test(`${id}, though ${why}`, () => {
  assert.deepEqual(claims(id, changed(FIRST.get(id), change)).map((m) => m.text), []); });
test('what the ship pays for a loaf is not what a loaf costs', () => {
  for (const [id, rows, text] of [
    ['hunger-04', { s0: shipPays(20), s1: shipPays(SUN, 2) }, FIRST.get('hunger-04')],
    ['hunger-17', { s1: shipPays(SUN, 2) }, FIRST.get('hunger-17')]]) {
    const [plain] = claims(id, text), [made] = claims(id, changed(text, rows)); assert.equal(made?.text, plain.text, id); } });
test('what she ate at supper was in the house when she came home', () => {
  const [made] = claims('queues-08', changed(FIRST.get('queues-08'), { ate: supper(TUE, DORCAS) }));
  assert.match(made.text, /went home to eight loaves/); });

test('every line of the file is bound and tested, or dropped with a reason', () => {
  const ids = Object.keys(LINES).filter((id) => /^(hoarding|queues|hunger)-/.test(id)).sort(), bound = Object.keys(binders).sort();
  assert.deepEqual([...bound, ...Object.keys(DROPPED)].sort(), ids); assert.deepEqual([...seen].sort(), bound);
});
// Not signed: bakers and taverns also land grain on days of their own, and LARDER.landed does not say which of it came off the ship.
const WAITING = ['hunger-14'];
test('every line bound is signed by a second reader, or is known to wait for one', () => {
  const signed = JSON.parse(readFileSync(new URL('./shortage.reviewed.json', import.meta.url), 'utf8'));
  assert.deepEqual([...signed.map((x) => x.id), ...WAITING].sort(), Object.keys(binders).sort()); assert.ok(signed.every((x) => x.by)); });
test('a town with no laws and no records has nothing to say', () => {
  const c = binder(createLog([]), { law: null, days: [MON, SUN], speech: true });
  for (const [id, bind] of Object.entries(binders)) assert.deepEqual(bind(c), [], id);
});
