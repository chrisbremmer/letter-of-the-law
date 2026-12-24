// Every rule shape the project has written down, for the translator's tests: the re-expressed laws, the wishes, the reader's own gold list,
// the accepted readings of the 600 practice laws, and one rule for every pairing of verb, act and amount that the validator lets through.
import { readFileSync, readdirSync } from 'node:fs';
import { fromShort, upgrade, validateRule } from '../../game/clerk/rules.js';
import { WISHES } from '../../game/clerk/wishes.js';
import { V, ACT, OBJ } from '../../game/clerk/words.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'),
  lines = (p) => read(p).split('\n').filter((l) => l.trim());
const valid = (r) => validateRule(r).length === 0;
/** [{ from, rule }] */
export function labRules() {
  const out = []; for (const f of ['reexpress.txt', 'reexpress-held.txt']) for (const l of lines(`lab/clerk/${f}`)) {
    if (l[0] === '#') continue; const [id, v, short] = l.split('|').map((x) => x.trim());
    if ('=~h'.includes(v)) out.push(...fromShort(short).map((rule) => ({ from: id, rule })));
  }
  for (const w of WISHES) for (const o of w.offers) out.push(...o.rules.map((rule) => ({ from: `wish ${w.id}`, rule })));
  // shorthand quoted in the notes, the tests and the reader's lists
  for (const f of ['lab/clerk/test.mjs', 'lab/clerk/live.md', 'lab/clerk/prompt.mjs', 'lab/clerk/offline/gold2.txt',
    'lab/clerk/offline/more.txt', 'lab/clerk/offline/laws.mjs'])
    for (const m of read(f).matchAll(/(?:^|['"`|;(])\s*((?:ban|require|tax|subsidise|bounty|cap|floor|ration|schedule|license|award|first) [^'"`|;\n)]*)/gm)) {
      try { out.push(...fromShort(m[1].trim()).filter(valid).map((rule) => ({ from: f, rule }))); } catch { /* prose, not a rule */ }
    }
  return out;
}
/** The practice laws: [{ id, text, accept: Rule[][] }]. */
export function devLaws() {
  const dir = 'lab/laws/dev/'; return readdirSync(new URL(`../../${dir}`,
    import.meta.url)).filter((f) => /^dev-\d\.jsonl$/.test(f)).sort().flatMap((f) => {
    const by = new Map(lines(dir + f.replace('.jsonl', '.labels.jsonl')).map((l) => JSON.parse(l)).map((x) => [x.id, x.accept ?? []]));
    return lines(dir + f).map((l) => JSON.parse(l)).map((x) => ({ id: x.id, text: x.text,
      accept: by.get(x.id).map((a) => [].concat(a).map(upgrade)) }));
  });
}
/** Every verb with every act, thing and amount the language allows together, and each other part once on top of a plain rule. */
export function everyShape() {
  const out = [], put = (r) => { if (valid(r)) out.push({ from: 'shape', rule: r }); }, S = structuredClone;
  const things = [undefined, 'bread', 'rat', 'coin', 'house', 'shop', 'boat', 'dog', 'food', ['bread', 'cat'], ['dog', 'cat'], 'fire',
    'goods'];
  const amts = [undefined]; for (const unit of V.unit) for (const per of [undefined, ...V.per]) amts.push({ n: 4, unit,
    ...(per && { per }) });
  for (const of of V.of) amts.push({ n: 50, unit: 'pct', of }, { n: 1, unit: 'coin', of });
  for (const each of V.each) amts.push({ n: 1, unit: 'item', each }, { n: 1, unit: 'coin', each, per: 'week' });
  amts.push({ n: 2, unit: 'item', good: 'bread' });
  for (const d of V.do) for (const act of [undefined, ...V.act]) for (const obj of things) for (const amt of amts)
    put({ do: d, ...(act && { act }), ...(act === 'custom' && { words: 'walk on the left' }), ...(obj && { obj: S(obj) }),
      ...(amt && { amt: S(amt) }), ...(d === 'schedule' && { when: { hours: [8, 18] } }), ...(d === 'first' && { who: ['poor'] }),
      ...(d === 'award' && { that: 'loose', to: ['finder'] }) });
  const base = [{ do: 'ban', act: 'sell', obj: 'ale' }, { do: 'ban', act: 'own', obj: 'goose' }, { do: 'ban', act: 'work' },
    { do: 'tax', act: 'sell', obj: 'ale', amt: { n: 1, unit: 'coin' } },
    { do: 'require', act: 'own', obj: 'cat' }, { do: 'cap', act: 'rent', obj: 'house', amt: { n: 9, unit: 'coin' } },
      { do: 'subsidise', amt: { n: 2, unit: 'coin' } }, { do: 'license', act: 'open' }];
  const when = [{ hours: [22, 6] }, { hours: [9, 13] }, { hours: [22, 6], days: ['sat'] }, ...[...V.day].map((x) => ({ days: [x] })),
    ...[...V.season].map((season) => ({ season })), ...[...V.weather].map((weather) => ({ weather }))];
  const ifs = [...V.cond].flatMap((k) => ['gt', 'gte', 'lt',
    'lte'].map((op) => [{ k, op, n: 3, ...(k === 'stock' && { obj: 'grain' }) }])).concat([[{ k: 'owns', obj: 'cat' }],
    [{ k: 'licensed' }]]);
  const scopes = [...[...V.who].map((x) => ({ who: [x] })), { who: ['baker', 'poor', 'worker'] }, { who: ['miller', 'baker'] },
    { who: ['child', 'baker'] }, ...[...V.is].map((x) => ({ is: [x] })), ...[...V.at].map((x) => ({ at: [x] })),
    { at: ['market', 'docks'] }, { at: ['tavern', 'square'] }, ...when.map((x) => ({ when: x })), ...ifs.map((x) => ({ if: x })),
      ...[...V.that].map((x) => ({ that: x })), { to: ['sailor'] }, { after: { ev: 'theft' } }];
  for (const b of base) {
    for (const s of scopes) { put({ ...S(b), ...S(s) }); put({ ...S(b), unless: [S(s)] }); }
    for (const x of [{ kind: 'warn' }, { kind: 'jail', n: 3 }, { kind: 'seize' }, { kind: 'fine', n: 50, unit: 'pct' },
      { kind: 'fine', n: 2, unit: 'item', good: 'ale' }, { kind: 'fine', n: 7, unit: 'sixpence', to: 'poor' },
      [{ kind: 'warn' }, { kind: 'fine', n: 9 }], [{ kind: 'warn' }, { kind: 'jail' }]]) put({ ...S(b), pen: x });
    put({ ...S(b), reward: 2 }); put({ ...S(b), weeks: 2 }); put({ ...S(b), unless: [{ obj: 'cordial' }] });
    put({ ...S(b), unless: [{ obj: 'ale', who: ['sailor'], when: { days: ['fri'], hours: [18, 0] } }, { at: ['tavern'] }] });
  }
  for (const k of OBJ ? Object.keys(OBJ) : []) for (const act of Object.keys(ACT)) put({ do: 'ban', act, obj: k });
  return out;
}
