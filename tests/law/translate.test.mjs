// From the clerk's rules to the engine's laws: every rule shape the project has written down either runs, touches nobody, or says why not.
import test from 'node:test';
import assert from 'node:assert/strict';
import DATA, { GOODS, spotMask } from '../../game/sim/data.js';
import { LawBook, MAX_PARTS, validate } from '../../game/sim/laws.js';
import { runs } from '../../game/sim/features.js';
import { fromShort, validateRule } from '../../game/clerk/rules.js';
import { factsOf, keepFacts, translate, translateAll } from '../../game/sim/translate.js';
import { devLaws, everyShape, labRules } from './rules.mjs';

const F = { day: 21, wage: 3, rent: { now: 24, usual: 22, last: 23 }, blocks: { bakery: 5, tavern: 4, farm: 5, boat: 4, weaver: 5,
  smithy: 5, woodyard: 5 },
  price: Object.fromEntries(Object.keys(GOODS).filter((k) => !GOODS[k].coin
    && !GOODS[k].service).map((k) => [k, { now: GOODS[k].base + 1, usual: GOODS[k].base, last: GOODS[k].base }])) };
const T = (short, facts = F) => translate(fromShort(short)[0], { id: 'L1', facts }), J = JSON.stringify;
const bare = (short) => T(short).laws.map(({ id, statute, ...l }) => l);
const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
freeze(F);

/** What must hold for any rule at all. */
function sound(rule, from) {
  const at = `${from}: ${J(rule)}`, t = translate(freeze(rule), { id: 'L1', facts: F });
  assert.deepEqual(Object.keys(t).sort(), ['absent', 'figures', 'laws', 'left', 'rule', 'used'], at);
  assert.ok(t.laws.length || t.absent || t.left.length, `dropped in silence: ${at}`);
  assert.ok(t.laws.length <= MAX_PARTS, at); assert.deepEqual(validateRule(t.rule), [], `the rule handed back is not a rule: ${at}`);
  t.laws.forEach((l, k) => { assert.deepEqual(validate(l, DATA), [], at); assert.equal(l.statute, 'L1');
    assert.equal(l.id, `L1.${k + 1}`); });
  assert.ok(!t.left.includes('I cannot put that into the book.'), `our own mistake: ${at}`);
  // Monday's translation has only the kept figures, and what is printed is what runs
  assert.equal(J(translate(rule, { id: 'L1', facts: t.used }).laws), J(t.laws), `needs more than it kept: ${at}`);
  assert.equal(J(translate(t.rule, { id: 'L1', facts: F }).laws), J(t.laws), `the read-back is another law: ${at}`);
  for (const s of [...t.left, t.absent].filter(Boolean)) assert.match(s, /^[A-Z][^]*\.$/, at);
  for (const s of t.figures) assert.match(s, /^[^A-Z][^]*[^.]$/, at);
  assert.ok(!/undefined|NaN|\[object| % /.test(J([t.left, t.figures, t.absent])), `${at} ${J(t.left)}`); return t;
}

test('every rule in lab/clerk', () => {
  const l = labRules(); let laws = 0; for (const { from, rule } of l) if (sound(rule, from).laws.length) laws++;
  assert.ok(l.length > 1000 && laws > 400, `${laws} of ${l.length}`);
});
test('the 600 labelled laws', () => {
  const l = devLaws(), n = { can: 0, ok: 0 }; assert.equal(l.length, 600);
  for (const { id, accept } of l) for (const rules of accept) { rules.forEach((r) => sound(r, id));
    const t = translateAll(rules, { id: 'L1', facts: F });
    assert.ok(t.laws.length <= MAX_PARTS); assert.equal(new Set(t.laws.map((x) => x.id)).size, t.laws.length);
    assert.equal(t.rules.length, rules.length);
    if (rules.every((r) => runs(r).ok)) { n.can++; if (t.laws.length || t.absent) n.ok++; } }
  assert.ok(n.ok / n.can > 0.85, J(n));
});
test('every verb with every act, thing and amount', () => {
  const l = everyShape(), seen = {}; for (const { rule } of l) { const t = sound(rule, 'shape');
    if (t.laws.length) seen[t.laws[0].effect] = (seen[t.laws[0].effect] ?? 0) + 1; }
  assert.ok(l.length > 10000); assert.deepEqual(Object.keys(seen).sort(),
    ['ban', 'cap', 'floor', 'license', 'ration', 'require', 'subsidy', 'tax']);
});
test('the law book takes them', () => {
  const B = new LawBook(DATA), all = labRules().flatMap(({ rule }, k) => translate(rule, { id: `S${k}`, facts: F }).laws);
  for (let i = 0; i < all.length; i += 30) assert.doesNotThrow(() => B.set(all.slice(i, i + 30), 0, 0));
});

test('the table in CONTRACTS 5.5', () => {
  const fine = 12, on = (verb, ...good) => ({ verb: [verb].flat(), ...(good.length && { good }) });
  assert.deepEqual(bare('ban sell gin'), [{ effect: 'ban', on: on('sell', 'gin'), fine }]);
  assert.deepEqual(bare('cap sell bread amt=3s'), [{ effect: 'cap', on: on('sell', 'bread'), amount: 3, fine }]);
  assert.deepEqual(bare('floor sell bread amt=3c'), [{ effect: 'floor', on: on('sell', 'bread'), amount: 6, fine }]);
  assert.deepEqual(bare('ration - bread amt=2i/day'), [{ effect: 'ration', on: on('buy', 'bread'), limit: 2, period: 'day', fine }]);
  assert.deepEqual(bare('license sell ale amt=5c'), [{ effect: 'license', on: on('sell', 'ale'), amount: 10, fine }]);
  assert.deepEqual(bare('bounty surrender rat amt=2c'), [{ effect: 'subsidy', on: on('surrender', 'rat'), amount: 4 }]);
  assert.deepEqual(bare('bounty kill rat amt=2c'), bare('bounty surrender rat amt=2c'));
  assert.deepEqual(bare('ban kill cat'), [{ effect: 'ban', on: on(['gather', 'surrender'], 'cat'), fine }]);
  assert.deepEqual(bare('subsidise buy bread amt=50%'), [{ effect: 'subsidy', on: on('buy', 'bread'), percent: 50 }]);
  const week = (s) => bare(s)[0].amount;
  assert.equal(week('tax own goose amt=1c/day'), 14); assert.equal(week('tax own goose amt=1c/week'), 2);
  assert.equal(week('tax own goose amt=1c/month'), 0.5);
  assert.equal(week('tax own goose amt=26c/year'), 1); assert.equal(week('tax rent house amt=1c/day'), 14);
  assert.equal(week('tax live amt=1c/day'), 14);
  assert.equal(week('tax open amt=2c/day who=tavernkeeper'), 1); assert.equal(week('floor pay amt=5c/day who=tavernkeeper'), 2.5);
  assert.deepEqual(bare('schedule sell ale h=8-18'), [{ effect: 'ban', on: on('sell', 'ale'), when: { from: 18, to: 8 }, fine }]);
  const half = T('cap rent house amt=50%@now'); assert.equal(half.laws[0].amount, 12);
  assert.deepEqual(half.rule.amt, { n: 6, unit: 'coin' }); assert.equal(half.figures.length, 1);
  assert.deepEqual(half.used, { day: 21, rent: F.rent });
  for (const s of ['ban own dog', 'ban sell gin who=miller', 'ban work who=child', 'ban sell bread at=beach']) { const t = T(s);
    assert.equal(t.laws.length, 0, s); assert.match(t.absent, /^(There (are|is) no|No one).*full compliance\.$/, s);
    assert.deepEqual(t.left, [], s); }
});
test('hours, days, places and people', () => {
  const night = bare('ban sell gin h=22-6 d=sat').map((l) => [l.when, l.days]);
  assert.deepEqual(night, [[{ from: 22, to: 24 }, [5]], [{ from: 0, to: 6 }, [6]]]);
  const open = (d, h) => !bare('schedule open h=8-18 d=weekday').some((l) => (!l.days || l.days.includes(d))
    && (!l.when || (h >= l.when.from && h < l.when.to)));
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h += 2) assert.equal(open(d, h), d < 5 && h >= 8 && h < 18, `${d} ${h}`);
  assert.deepEqual(bare('ban sell ale at=docks')[0].place, 'quay'); assert.equal(bare('ban sell ale at=tavern')[0].spots,
    spotMask(['tavern']));
  assert.deepEqual(bare('ban loiter h=20-6')[0].on, { verb: ['roam'] });
  const two = bare('tax sell ale amt=1c who=baker,poor'); assert.deepEqual(two[0].who, { trade: ['baker'] });
  assert.deepEqual(two[1].exempt, { trade: ['baker'] });
  assert.deepEqual(bare('ban sell food un.obj=bread')[0].on.good.includes('bread'), false);
  assert.deepEqual(bare('require own cat amt=1i#household')[0].each, 'household');
  assert.deepEqual(bare('ban steal un.who=poor')[0].exempt, { moneyUnder: 60 });
});
test('what is left out is named, and what cannot be left out stops the law', () => {
  for (const s of ['ban sell ale to=sailor', 'ban work is=drunk', 'ban own cat amt=1i#street'])
    { let r; try { r = fromShort(s); } catch { continue; } if (validateRule(r[0]).length) continue; const t = T(s);
      assert.equal(t.laws.length, 0, s); assert.equal(t.left.length, 1, s); }
  const jail = T('ban steal pen=jail'); assert.deepEqual(jail.laws[0].pen, [{ kind: 'jail', n: 3 }]); assert.deepEqual(jail.left, []);
  assert.deepEqual(jail.rule.pen, { kind: 'jail', n: 3 }); const none = T('ban work pen=seize'); assert.equal(none.laws[0].fine, 12);
  assert.match(none.left[0], /nothing to take/); assert.deepEqual(none.rule.pen, { kind: 'fine', n: 6 });
  const some = T('ban sell gin who=child,baker'); assert.deepEqual(some.rule.who, ['child', 'baker']); assert.deepEqual(some.left, []); assert.match(some.figures.join(), /no children/);
});
test('one typed law of several rules', () => {
  const rules = fromShort('ban sell gin ; ban sell ale ; tax import goods amt=10%'), t = translateAll(rules, { id: 'L4', facts: F });
  assert.deepEqual(t.laws.map((l) => l.id), ['L4.1', 'L4.2', 'L4.3']); assert.ok(t.laws.every((l) => l.statute === 'L4'));
  const six = translateAll(fromShort('cap sell food amt=100%@usual ; cap sell food amt=100%@now'), { id: 'L5', facts: F });
  assert.equal(six.laws.length, 6); assert.match(six.left.join(), /I can write eight/);
  const later = keepFacts(T('cap sell bread amt=100%@now').used, { ...F, day: 28,
    price: { ...F.price, bread: { now: 40, usual: 4, last: 40 } } });
  assert.equal(later.price.bread.now, F.price.bread.now); assert.equal(later.price.ale.now, F.price.ale.now);
});
test('the figures of a town', () => {
  const names = Object.keys(GOODS), g = names.indexOf('bread'), w = { price: { bread: 4 }, street: { rat: 1 }, rents: 6 },
    price = names.map(() => 0); price[g] = 5;
  const f = factsOf({ day: 14, names, weeks: [w, { price: { bread: 4.5 }, street: { rat: 2 }, rents: 12 }], street: names.map(() => 3),
    wage: 3.333, treasury: 99.5,
    F: [{ kind: { kind: 'bakery' }, open: [0, 1, 1, 1, 0], mine: [{ out: g }], price }],
      H: [{ owner: 1, folk: [2], ask: 24, beds: 2 }, { owner: 3, folk: [3], ask: 9, beds: 1 }, { owner: -1, folk: [], ask: 0, beds: 1 }] });
  assert.deepEqual(f.price.bread, { now: 5, usual: 4, last: 4.5 }); assert.deepEqual(f.price.rat, { now: 3, usual: 1, last: 2 });
  assert.equal(f.price.coin, undefined);
  assert.equal(f.rent.now, 24); assert.equal(f.blocks.bakery, 3); assert.equal(f.wage, 3.33); assert.equal(f.chest, 99);
  assert.equal(f.day, 14);
});
