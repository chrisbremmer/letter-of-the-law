// The sentence-builder: whatever is tapped, in whatever order, what comes back is a law that runs and a sentence that says all of it.
// node --test tests/clerk/builder.test.mjs     DEEP=20 for twenty times as many rules
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, able, change, choices, sentence, spoken } from '../../game/clerk/builder.js';
import { createClerk } from '../../game/clerk/clerk.js';
import { fromShort, needs, settle, validateRule } from '../../game/clerk/rules.js';
import { V } from '../../game/clerk/words.js';
import { runs as built } from '../../game/sim/features.js';
import { translate } from '../../game/sim/translate.js';

const DEEP = Number(process.env.DEEP) || 1, J = JSON.stringify, law = (s) => settle(fromShort(s)[0]).rule;
const having = (...have) => { const h = new Set(have); return (r) => { const missing = needs(r).filter((x) => !h.has(x));
  return { ok: !missing.length, missing }; }; };
const PRICES = 'bread cake grain fish ale gin cordial wood cloth bucket rat cat pig hen goose'.split(' ');
const FACTS = { day: 8, price: Object.fromEntries(PRICES.map((g, i) => [g, { now: 3 + i, usual: 4 + i, last: 3 + i }])),
  rent: { now: 24, usual: 20, last: 22 }, wage: 6, blocks: {}, chest: 1800 };
/** Five towns: the real one, as the worker asks about it; features alone; the engine with nothing added,
 * with wave 2's first features, and with everything the language can say. */
const TOWNS = { real: able(built, translate, FACTS), built, today: having(),
  soon: having('scope', 'each', 'duty', 'relative', 'state', 'sentence', 'gauge', 'streets', 'kind',
  'other'), all: () => ({ ok: true, missing: [] }) };
const BASE = `ban breed rat|ban sell cake who=baker at=market h=12-0 pen=fine:10|bounty surrender rat amt=2c
require own cat amt=1i#household|license open who=tavernkeeper h=20-0 amt=10c|ban noise h=20-0
cap rent house amt=50%@now|cap sell bread amt=3c|floor sell bread amt=3s|floor pay amt=3c/day|cap make bread amt=10i/week
cap own rat amt=0i|cap work amt=8h/day|cap gather amt=10p|cap live amt=6p|floor evict amt=7d|cap return amt=3d
schedule sell bread h=8-18|ration - bread amt=2i/week|award goose that=loose to=finder|first buy bread who=poor|tax sell bread amt=1c
tax own goose amt=1s/week|tax make cake amt=10%|subsidise - bread amt=2c/week who=poor|subsidise make bread amt=1c
subsidise - bread amt=2i/week who=poor|bounty give food amt=1c|bounty surrender rat amt=1i~ale
ban custom words="walk on the left" at=square|require custom words="bow twice" amt=2t/day
ban sell ale to=drunk un.who=landlord un.at=docks&d=sun
ban raise house pen=warn,fine:6,jail:3 rew=5 exp=2|ban enter at=granary h=18-6|ban loiter at=square h=20-6
ban export grain if=price:bread>2|ban steal|ban import gin|require help to=homeless|ban sell bread aft=theft/3 w=rain|cap lend amt=5%
require pay amt=3d
ban rent house for=fish|floor work amt=6h/day|cap steal amt=1t/week|ban report about=drunk|ban evict to=widow|cap own coin amt=10c
bounty surrender rat amt=1c who=everyone`.split(/[|\n]/).map(law);

function maker(seed) {
  let s = seed; const rnd = (k) => (s = (s * 48271) % 2147483647) % k, pick = (x) => { const a = [...x]; return a[rnd(a.length)]; },
    may = (pc, fn) => (rnd(100) < pc ? fn() : undefined);
  const when = () => may(30, () => ({ hours: may(70, () => [rnd(12) * 2, rnd(24)]), days: may(40, () => [pick(V.day)]),
    season: may(5, () => pick(V.season)), weather: may(5, () => pick(V.weather)) }));
  const scope = () => ({ who: may(35, () => [pick(V.who)]), is: may(12, () => [pick(V.is)]),
    at: may(30, () => (rnd(4) ? [pick(V.at)] : [pick(V.at), pick(V.at)])), when: when() });
  const wild = () => JSON.parse(J({ do: pick(V.do), act: may(92, () => pick(V.act)),
    obj: may(60, () => (rnd(6) ? pick(V.obj) : [pick(V.obj), pick(V.obj)])), ...scope(), that: may(5, () => pick(V.that)),
    to: may(8, () => [pick(V.to)]),
    amt: may(55, () => ({ n: rnd(130), unit: pick(V.unit), per: may(40, () => pick(V.per)), of: may(15, () => pick(V.of)),
      each: may(8, () => pick(V.each)), good: may(5, () => pick(V.obj)) })),
    if: may(8, () => [{ k: pick(V.cond), op: pick(V.op), n: rnd(60), obj: may(50, () => pick(V.obj)) }]),
      after: may(6, () => ({ ev: pick(V.ev), days: may(50, () => 1 + rnd(9)) })), unless: may(15, () => [scope()]),
    pen: may(40, () => (rnd(4) ? { kind: 'fine', n: 1 + rnd(90) } : { kind: pick(V.pen) })), reward: may(10, () => 1 + rnd(9)),
      weeks: may(15, () => 1 + rnd(9)) }));
  /** A valid rule that runs in this town: half of them a known law with some parts swapped for random ones. */
  const rule = (runs) => { for (;;) { const m = wild(); let r = m;
    if (rnd(4)) { r = structuredClone(pick(BASE)); for (const k of Object.keys(m)) if (k !== 'do' && rnd(4) === 0) r[k] = m[k];
      if (!rnd(5)) r.do = m.do; }
    if (!validateRule(r).length) { r = settle(r).rule; if (!validateRule(r).length && runs(r).ok) return r; } } };
  return { rule, pick, rnd };
}
const slotFor = { that: 'obj', words: 'act', is: 'who' };
/** Every part of the rule is printed, in words, once. */
function reads(rule, why) {
  const { slots } = sentence(rule), keys = slots.map((s) => s.key), t = spoken({ slots });
  for (const k of Object.keys(rule)) if (k !== 'when') assert.ok(keys.includes(slotFor[k] ?? k),
    `${why}: ${k} is not in the sentence\n${J(rule)}\n${t}`);
  for (const [k, slot] of [['hours', 'hours'], ['hours', 'until'], ['days', 'days'], ['season', 'sky'],
    ['weather', 'sky']]) if (rule.when?.[k]) assert.ok(keys.includes(slot), `${why}: when.${k}\n${J(rule)}\n${t}`);
  if (rule.amt?.per) assert.ok(keys.includes('per'), `${why}: per\n${J(rule)}\n${t}`);
  assert.equal(new Set(keys).size, keys.length, `${why}: a slot twice\n${t}`); for (const k of keys) assert.ok(KEYS.includes(k));
  assert.ok(slots.every((s) => s.text && s.tile), `${why}: an empty slot\n${J(slots)}`);
  assert.ok(!/undefined|null|NaN|\[object|%|  | [.,]|\.\.|,,/.test(t) && /^[A-Z“]/.test(t) && t.endsWith('.'),
    `${why}: badly printed\n${J(rule)}\n${t}`);
  return t;
}
/** was: the law it came from, whose own faults are forgiven it. */
const lawful = (r, runs, why, was) => { const e = validateRule(r); assert.ok(!e.length && runs(r).ok,
  `${why}\n${J(r)}\n${e} ${runs(r).missing}`); const had = was && !validateRule(was).length ? runs(was).left ?? [] : [];
  assert.deepEqual((runs(r).left ?? []).filter((x) => !had.includes(x)), [], `${why}\nthe town cannot do all of ${J(r)}`);
  assert.deepEqual(settle(r).rule, r, `${why}\nthe clerk would settle it differently`); };

for (const [town, runs] of Object.entries(TOWNS)) test(`every tile of every slot of random laws, ${town}`, () => {
  const { rule } = maker(town.length * 7919), n = Math.round(10 * DEEP); let taps = 0;
  for (let i = 0; i < n; i++) {
    const r = rule(runs), was = J(r), before = reads(r, 'before');
    for (const { key } of sentence(r).slots) {
      const tray = choices(r, key, runs); assert.equal(J(r), was, 'choices changed the rule it was given');
      assert.ok(tray.length && tray.some((c) => c.on), `${key} has no tile for what the law says now\n${was}`);
      assert.equal(new Set(tray.map((c) => c.text)).size, tray.length,
        `${key}: two tiles read the same\n${was}\n${tray.map((c) => c.text)}`);
      for (const c of tray) {
        const why = `${was}\n${key} -> ${J(c.value)}`, out = change(r, key, c.value, runs), t = reads(out.rule, why); taps++;
        lawful(out.rule, runs, why, r); assert.equal(J(r), was, 'change changed the rule it was given');
        assert.ok(c.text && c.tile && !/undefined|null/.test(c.text + c.tile), why); assert.equal(c.ok, !(c.moves ?? []).length, why);
        if (!c.on) { assert.notEqual(t, before, `${why}\nthe sentence did not change`);
          assert.equal(J(out.moved), J(c.moves ?? []), `${why}\nthe tile did not say what would move`); }
        assert.ok(!out.moved.includes(key), `${why}\nthe word asked for did not stay`);
      }
    }
  }
  assert.ok(taps > 900 * DEEP, `only ${taps} taps`);
});

test('forty taps in a row, always on a law, and any of them can be put back', () => {
  for (const [town, runs] of Object.entries(TOWNS)) for (let seed = 1; seed <= DEEP; seed++) {
    const { rule, pick } = maker(seed * 101 + town.length); let r = rule(runs);
    for (let i = 0; i < 40; i++) {
      const slot = pick(sentence(r).slots).key, c = pick(choices(r, slot, runs)), next = change(r, slot, c.value, runs).rule;
      lawful(next, runs, `${town} ${seed}: ${slot}`, r); reads(next, `${town} ${seed}`);
      assert.deepEqual(change(next, 'law', r, runs), { rule: r, moved: [] }); r = next;
    }
  }
});

test('nonsense asked for, and laws that do not run, still end in a law', () => {
  for (const [town, runs] of Object.entries(TOWNS)) {
    const { rule } = maker(31337), wild = maker(77).rule;
    for (let i = 0; i < 25 * DEEP; i++) {
      const r = rule(runs), odd = wild(TOWNS.all), v = pickField(odd);
      for (const key of ['do', 'act', 'obj', 'at', 'who', 'amt', 'pen']) if (v[key] !== undefined) lawful(change(r, key, v[key], runs).rule,
        runs, `${town}: ${key} from ${J(odd)}`, r);
      lawful(change(odd, 'at', null, runs).rule, runs, `${town}: starting from a law that may not run`, odd);
      { const l = change(r, 'law', odd, runs).rule; lawful(l, runs, `${town}: a whole law`, runs(odd).ok ? odd : r); }
    }
    for (const bad of [{}, { do: 'ban' }, { do: 'fly' }, { do: 'ban', act: 'sell', obj: 'dragon' }]) lawful(change(bad, 'who',
      { who: ['baker'] }, runs).rule, runs, J(bad));
  }
});
const pickField = (r) => ({ do: r.do, act: r.act, obj: r.obj, at: r.at, who: r.who && { who: r.who }, amt: r.amt
  && { n: r.amt.n, unit: r.amt.unit }, pen: r.pen });

test('the sentence in DESIGN can be built by hand from the week\'s first law', () => {
  const runs = TOWNS.today; let r = law('ban breed rat');
  const tap = (key, words) => { const c = choices(r, key, runs).find((x) => x.text === words);
    assert.ok(c, `${key}: no tile says ${words}: ${choices(r, key, runs).map((x) => x.text).join(' | ')}`);
    r = change(r, key, c.value, runs).rule; };
  tap('act', 'sell'); tap('obj', 'cake'); tap('who', 'bakers'); tap('at', 'in the market'); tap('hours', 'from noon to midnight');
    tap('pen', 'ten shillings');
  assert.deepEqual(r, { do: 'ban', act: 'sell', obj: 'cake', who: ['baker'], at: ['market'], when: { hours: [12, 0] },
    pen: { kind: 'fine', n: 10 } });
  assert.equal(reads(r),
    'Bakers may not sell cake in the market from noon to midnight on any day. Fine: ten shillings. No exceptions. No end date.');
});

test('a word that no longer fits moves to its nearest, and is named', () => {
  const runs = TOWNS.today, a = change(law('ban breed rat'), 'obj', 'bread', runs); assert.equal(a.rule.obj, 'bread');
    assert.equal(a.rule.act, 'sell'); assert.deepEqual(a.moved, ['act']);
  const b = change(law('ban breed rat'), 'do', 'bounty', runs); assert.equal(b.rule.act, 'breed');
    assert.deepEqual(b.moved, ['amt', 'pen']); assert.ok(!b.rule.pen);
  const c = change(law('ban sell bread who=baker at=market h=8-12 exp=2'), 'do', 'cap', runs).rule;
    assert.deepEqual([c.who, c.at, c.when, c.weeks], [['baker'], ['market'], { hours: [8, 12] }, 2]);
  const d = change(law('tax sell bread amt=1c'), 'do', 'ban', runs); assert.deepEqual(d.rule.pen, { kind: 'fine', n: 6 });
    assert.ok(d.moved.includes('pen'));
});

test('the clerk reads back the very law that was tapped', () => {
  const runs = TOWNS.real, clerk = createClerk({ runs: built, translate, facts: () => FACTS }), { rule } = maker(4242);
  // the clerk turns "at most no rats" into a ban before anybody sees it, so no sentence starts there
  const fair = (x) => x.amt?.n !== 0 && runs(x).ok && !runs(x).left.length;
  for (const r of [...BASE.filter(fair).slice(0, 12), ...Array.from({ length: 6 * DEEP }, () => rule(runs)).filter(fair)])
    for (const { key } of sentence(r).slots)
    for (const c of choices(r, key, runs)) { const next = change(r, key, c.value, runs).rule,
      read = clerk.fromRules([next], [], 'x', 'builder', {});
    assert.deepEqual(read.sheet?.rules, [next], `${J(r)}\n${key} -> ${c.text}`); assert.deepEqual(read.left, [], J(next));
    assert.equal(read.absent, '', J(next)); }
});

test('a tap does not lead to a law that does nothing', () => {
  const text = (s, key) => choices(law(s), key, TOWNS.real).filter((c) => c.ok).map((c) => c.text);
  const none = (s, key, words) => { const l = text(s, key);
    assert.ok(l.length > 1, `${s} ${key}`); for (const w of words) assert.ok(!l.includes(w), `${s}: ${key} offers ${w}`); };
  none('ban sell bread', 'obj', ['roofs', 'shops', 'boats', 'houses']);
  none('ban breed rat', 'who', ['constables', 'people who have no work']);
  none('ban breed rat', 'hours', ['from noon to midnight']); none('bounty surrender rat amt=2c', 'at', ['at home']);
  none('cap own rat amt=2i', 'amt', ['none']);
  // one sort let off can be swapped for another in one tap, and "brought in" stands among "sold" and "kept"
  const off = choices(law('ban sell ale un.who=landlord'), 'unless', TOWNS.real).find((c) => c.text === 'bakers');
  // added beside the first where the town can run two exceptions, swapped for it where it cannot
  assert.ok(off?.value.some((s) => s.who?.includes('baker')), 'bakers are let off'); assert.ok(TOWNS.real({ ...law('ban sell ale'), unless: off.value }), 'and the law still runs');
  assert.ok(text('bounty sell ale amt=1c', 'act').includes('brought in by sea'));
  // a law with a fault already may keep it, and every other word can still be changed
  const horses = law('ban own horse'), out = change(horses, 'who', { who: ['baker'] }, TOWNS.real); assert.equal(out.rule.obj, 'horse');
    assert.deepEqual(out.moved, []);
});

test('the tray shows only what the town can do', () => {
  const text = (s, key, runs) => choices(law(s), key, runs).map((c) => c.text);
  assert.ok(!text('ban sell bread', 'at', TOWNS.today).includes('in Cod Row'));
    assert.ok(text('ban sell bread', 'at', TOWNS.all).includes('in Cod Row'));
  for (const x of ['horses', 'swords', 'people']) assert.ok(!text('ban sell bread', 'obj', TOWNS.all).includes(x));
  for (const x of ['carpenters', 'teachers']) assert.ok(!text('ban sell bread', 'who', TOWNS.all).includes(x));
  assert.ok(text('ban sell ale', 'act', TOWNS.all).some((x) => /drunk/.test(x)));
});
