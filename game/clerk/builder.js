// The sentence-builder: a rule as one sentence whose words can be tapped and swapped, and the search that keeps every swap a law.
// The worker calls choices() and change() with able(runs, translate, facts); the page calls sentence() to print the words (ui/tiles.js).
// A slot is { key, text, tile } and, for the printer: lead (plain words before it), end (a mark after it), faint (not chosen yet).
import { measure, objs, parts, validateRule } from './rules.js';
import { ACT, OBJ, PLACE, STATE, THAT, TOWARDS, WHO, WIDE } from './words.js';

const list = (s) => s.trim().split(/\s+/), set = (s) => new Set(list(s)), clone = (x) => structuredClone(x);
const NUM = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '), num = (n) => NUM[n] ?? `${n}`;
const cap = (s) => s && s[0].toUpperCase() + s.slice(1), uncap = (s) => s[0].toLowerCase() + s.slice(1),
  join = (l, w = 'and') => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${w} ${l.at(-1)}`;
/** The same value, whatever order its keys were written in. */
const text = (x) => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((q) => [q, v[q]])) : v) ?? 'null';
const same = (a, b) => text(a ?? null) === text(b ?? null);

// ---- the clerk's own words, borrowed from parts() so that the sentence and the reading can never say different things ----------------
const HOST = { do: 'ban', act: 'work' }, BARE = parts(HOST).law.length - 1;
const scope = (s) => parts({ ...HOST, ...s }).law.slice(BARE, -1).trim();                                // "in the market", "on Sundays"
const except = (s) => parts({ ...HOST, unless: [].concat(s) }).law.slice(BARE + ', except '.length, -1);
const people = (r) => r.who?.join() === 'household' && !r.is
  ? 'households' : uncap(parts({ ...HOST, who: r.who, is: r.is }).law.replace(/ may not work\.$/, ''));
const sum = (a) => parts({ do: 'tax', act: 'work', amt: a }).law.replace(/^.*? pays the town /, '').slice(0, -1);
const towards = (to) => parts({ do: 'tax', act: 'work', to, amt: { n: 1,
  unit: 'coin' } }).law.replace(/^Anyone working pays | one shilling\.$/g, '');
const penalty = (pen) => parts({ ...HOST, pen }).fine.slice(0, -1);
const MONEY = set('coin sixpence'), FIG = { price: 'price', wage: 'wage', hours: 'hours' }, PRICE = set('sell buy swap rent raise');
/** An amount without "more than" or its period: "two shillings", "half today’s price", "ten". */
function figure(r) {
  const a = r.amt, m = measure(r.act, a.unit);
  if (a.of) {
    const host = { do: 'cap', act: r.act === 'rent' ? 'rent' : 'sell', obj: r.act === 'rent' ? 'house' : 'bread',
      amt: { n: a.n, unit: a.unit, of: a.of } };
    return parts(host).law.replace(/^.*? for more than /, '').slice(0, -1).replace(/ price$/, m === 'price'
      ? '$&' : ` ${FIG[m] ?? 'amount'}`);
  }
  if (a.unit === 'item' && !a.good) return num(a.n);
  if (a.unit === 'time') return a.n === 1 ? 'once' : a.n === 2 ? 'twice' : `${num(a.n)} times`;
  if (a.unit === 'person' && r.act === 'live') return num(a.n);
  if (a.unit === 'person') return a.n === 1 ? 'one person' : `${num(a.n)} people`;
  if (a.unit === 'hour' || a.unit === 'day') return `${num(a.n)} ${a.unit}${a.n === 1 ? '' : 's'}`;
  return sum({ n: a.n, unit: a.unit, ...(a.good && { good: a.good }) });
}

// ---- slots: what each one holds in a rule ------------------------------------------------------------------------------------------
const everybody = (r) => (!r.who || r.who.includes('everyone')) && !r.is, shared = (r) => everybody(r) && r.amt?.each
  && r.amt.each !== 'person';
export const KEYS = list('do who act obj to for about amt per each at hours until days sky if after unless pen reward weeks');
const bare = (o) => { const x = Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)); return Object.keys(x).length
  ? x : null; };
function get(r, key) {
  switch (key) {
    case 'who': return everybody(r) ? shared(r) ? { each: r.amt.each } : null : bare({ who: r.who, is: r.is });
    case 'obj': return r.that ? bare({ obj: r.obj, that: r.that }) : r.obj ?? null;
    case 'act': return r.act === 'custom' ? { act: 'custom', words: r.words } : r.act ?? null;
    case 'amt': return r.amt ? bare({ n: r.amt.n, unit: r.amt.unit, of: r.amt.of, good: r.amt.good }) : null;
    case 'per': return r.amt?.per ?? null;
    case 'each': return shared(r) ? null : r.amt?.each ?? null;
    case 'hours': return r.when?.hours?.[0] ?? null;
    case 'until': return r.when?.hours?.[1] ?? null;
    case 'days': return r.when?.days ?? null;
    case 'sky': return bare({ season: r.when?.season, weather: r.when?.weather });
    default: return r[key] ?? null;
  }
}
/** The rule with one slot set, right or wrong. `hours` takes [from, to] or { days }; `do` and `act` may bring a receiver, { act, to }. */
function put(r0, key, v) {
  const r = clone(r0), put1 = (o, k, x) => { if (x === null || x === undefined) delete o[k]; else o[k] = clone(x); };
  const when = (o) => { r.when = { ...r.when, ...o }; for (const k of Object.keys(r.when)) if (r.when[k] === null) delete r.when[k];
    if (!Object.keys(r.when).length) delete r.when; };
  switch (key) {
    case 'who': if (shared(r)) delete r.amt.each; put1(r, 'who', v?.who); put1(r, 'is', v?.is);
      if (v?.each) r.amt = { ...r.amt, each: v.each }; break;
    case 'obj': { const o = v && typeof v === 'object' && !Array.isArray(v); put1(r, 'obj', o ? v.obj : v);
      put1(r, 'that', o ? v.that : null); break; }
    case 'do': r.do = v?.do ?? v; if (v?.to) r.to = clone(v.to); break;
    case 'act': put1(r, 'act', v?.act ?? v); put1(r, 'words', v?.words); if (v?.to) r.to = clone(v.to); break;
    case 'amt': if (!v) delete r.amt; else r.amt = { ...clone(v), ...(r.amt?.per && { per: r.amt.per }),
      ...(r.amt?.each && { each: r.amt.each }) }; break;
    case 'per': case 'each': if (r.amt) put1(r.amt, key, v); break;
    case 'hours': if (v?.days) when({ days: clone(v.days) }); else when({ hours: v && clone(v) }); break;
    case 'until': if (r.when?.hours) r.when.hours[1] = v; break;
    case 'days': when({ days: v && clone(v) }); break;
    case 'sky': when({ season: v?.season ?? null, weather: v?.weather ?? null }); break;
    default: put1(r, key, v);
  }
  return r;
}

// ---- the sentence ------------------------------------------------------------------------------------------------------------------
const LETS = set('house shop land boat'), BARELY = set('evict insult hire teach help'),
  PENAL = set('ban require cap floor ration schedule license');
/** Words of the action that come after the thing: "bring in [gin] by sea". */
const TRAIL = { import: ' by sea', mislabel: ' under a false name' };
const PER = { item: 'each', sale: 'on each sale', person: 'for each person' };
const actText = (r, form) => {
  const o = objs(r), a = ACT[r.act], w = a?.[form].replace(' %', '');
  if (r.act === 'custom') return `“${r.words}”`;
  if (form === 'done') return w;
  if (r.act === 'raise' && o.length === 1 && LETS.has(o[0])) return form === 'ing' ? 'raising the rent of' : 'raise the rent of';
  if (r.act === 'loiter' && r.at) return form === 'ing' ? 'being' : 'be';
  if (r.act === 'open' && o.length) return form === 'ing' ? 'opening' : 'open';
  if (TRAIL[r.act]) return w.replace(TRAIL[r.act], '');
  return r.to || r.amt?.unit === 'person' ? w.replace(/ (anyone|a tenant|tenants|in a group|in groups)$/, '') : w;
};
const thing = (r, names) => `${r.that ? `${THAT[r.that].say} ` : ''}${names}`;
const things = (r, w) => thing(r, objs(r).length ? join(objs(r).map((o) => OBJ[o].many), w) : 'things');
/** "two [loaves of bread]", "one [rat]", "two [bread or cake]" */
const units = (r, n) => objs(r).length === 1 && n !== 0 ? thing(r, OBJ[objs(r)[0]].unit[n === 1 ? 0 : 1]) : things(r);

const hoursTile = (r) => r.when?.hours ? `hours:${r.when.hours.join('-')}` : 'hours:any';
function tileOf(r, key) {
  const v = get(r, key);
  switch (key) {
    case 'who': return v?.each ?? r.who?.[0] ?? r.is?.[0] ?? 'everyone';
    case 'do': return `do:${v}`;
    case 'act': return r.act ?? 'have';
    case 'obj': return objs(r)[0] ?? r.that ?? 'goods';
    case 'to': return r.to?.[0] ?? 'town';
    case 'at': return r.at?.[0] ?? 'town';
    case 'hours': case 'until': return hoursTile(r);
    case 'days': return `days:${v?.[0] ?? 'any'}`;
    case 'amt': return v ? `figure:${v.of ? `${v.n}%` : v.unit === 'pct' ? `${v.n}%` : v.unit === 'sixpence' ? v.n === 1
      ? '6d' : `${v.n / 2}`.replace('.5', '½') : v.n}` : 'nothing';
    case 'pen': { const p = [].concat(v ?? [])[0]; return p?.kind === 'fine' ? `figure:${p.n}` : p?.kind ?? 'nothing'; }
    case 'weeks': return v ? `figure:${v}` : 'never';
    case 'reward': return v ? `figure:${v.n ?? v}` : 'nothing';
    case 'unless': return v ? tileOfScope(v[0]) : 'nothing';
    case 'per': case 'each': return v ?? 'nothing';
    default: return typeof v === 'string' ? v : v?.ev ?? v?.weather ?? v?.season ?? v?.[0]?.obj ?? v?.[0]?.k ?? 'nothing';
  }
}
const tileOfScope = (s) => s.who?.[0] ?? s.is?.[0] ?? objs(s)[0] ?? s.that ?? s.to?.[0] ?? s.at?.[0]
  ?? (s.when?.hours ? hoursTile(s) : s.when?.days ? `days:${s.when.days[0]}` : s.if?.[0].k ?? 'nothing');

/** The law as a sentence. Every part of the rule is in some slot, so nothing can be enacted that the page did not print. */
export function sentence(r) {
  const S = [], a = r.amt, o = objs(r), m = a && measure(r.act, a.unit), custom = r.act === 'custom', all = everybody(r),
    lone = r.who?.join() === 'household' && !r.is;
  const add = (key, t, more) => { S.push({ key, text: t, tile: tileOf(r, key), ...more }); },
    stop = (mark) => { S.at(-1).end = (S.at(-1).end ?? '') + mark; };
  const who = (no, one = 'everyone', more) => add('who', shared(r) ? `${no ? 'no' : 'each'} ${a.each}` : all ? no ? 'no one' : one : lone
    && no ? 'no household' : people(r), more);
  const may = (all || lone) ? 'may' : 'may not', paid = r.act === 'pay' || r.act === 'hire';
  const act = (form, lead) => add('act', actText(r, form),
    { lead: [lead, custom && (form === 'ing' ? 'doing this:' : 'do this:')].filter(Boolean).join(' ') || undefined });
  const obj = (w = 'and', none = 'anything') => {
    if (o.length || r.that) add('obj', things(r, w).replace(/^anything$/, none), r.act === 'fish' ? { lead: 'for' } : {});
    else if (ACT[r.act]?.goods === '' && r.act !== 'fish' && r.act !== 'open') add('obj', none, { faint: true });
    if (TRAIL[r.act]) stop(TRAIL[r.act]);
  };
  const bits = () => {
    if (r.to && r.do !== 'tax' && r.do !== 'award') add('to', towards(r.to), BARELY.has(r.act) ? {} : { lead: 'to' });
    if (r.for) add('for', OBJ[r.for].many, { lead: r.act === 'pay' ? 'in' : 'in exchange for' });
    if (r.about) add('about', parts({ do: 'ban', act: 'report', about: r.about }).law.replace(/^No one may report /, '').slice(0, -1));
  };
  const near = ['enter', 'leave', 'patrol'].includes(r.act),
    into = () => { if (near) add('at', r.at ? join(r.at.map((x) => PLACE[x].say.replace(/^(in|at|on) /, '')), 'or')
    : { enter: 'any place', leave: 'town', patrol: 'the whole town' }[r.act], { faint: !r.at }); };
  const deed = (form, w, none, lead) => { act(form, lead); obj(w, none); into(); bits(); };
  const each = () => { if (a?.each && !shared(r)) add('each', `for each ${a.each}`); };
  const per = (none) => { if (a.per) add('per', PER[a.per] ?? `a ${a.per}`); else if (none) add('per', none, { faint: true }); each(); };
  const amt = (limit, lead) => add('amt', a.n === 0 && !a.of ? { item: 'any', coin: 'anything at all', sixpence: 'anything at all',
    person: 'any people' }[a.unit] ?? 'at all'
    : [limit, figure(r)].filter(Boolean).join(' '), { lead });
  const time = () => {
    if (!near || !r.act) add('at', r.at ? scope({ at: r.at }) : 'anywhere', { faint: !r.at }); if (!near && !r.at) stop(',');
    const w = r.when; let only = r.do === 'schedule' ? 'only' : undefined; const once = () => { const x = only; only = undefined;
      return { lead: x }; };
    if (w?.hours) { const [from, to] = scope({ when: { hours: w.hours } }).split(' to '); add('hours', from, once());
      add('until', `to ${to}`); }
    else add('hours', w?.days ? 'at any hour' : 'at any time', { faint: true });
    if (w?.days) add('days', scope({ when: { days: w.days } }), once()); else if (w?.hours) add('days', 'on any day', { faint: true });
    if (w?.season || w?.weather) add('sky', scope({ when: { ...(w.season && { season: w.season }),
      ...(w.weather && { weather: w.weather }) } }), once());
    if (r.if) add('if', scope({ if: r.if }));
    if (r.after) add('after', scope({ after: r.after }));
  };
  const comma = () => { if (S.at(-1).faint && S.at(-2)?.end === ',') stop(','); };          // closes the comma after 'anywhere'
  const no = () => { who(true); add('do', may); },
    must = () => { who(false, paid ? 'employers' : r.act === 'evict' || r.act === 'rent' && r.for ? 'landlords' : 'everyone');
    add('do', 'must'); };

  switch (r.do) {
    case 'ban': no(); deed('say', 'or', 'anything'); time(); break;
    case 'schedule': who(false); add('do', 'may'); deed('say'); time(); break;
    case 'license': who(true); add('do', `${may}, without a licence,`); deed('say', 'or'); time(); break;
    case 'first': who(false); add('do', all ? 'goes first' : 'go first'); deed('ing', 'and', 'anything', 'when'); time(); break;
    case 'award': add('obj', things(r)); time(); comma(); add('do', /(s|geese)$/.test(things(r)) ? 'belong' : 'belongs');
      add('to', towards(r.to).replace('finds it', 'finds one'), { lead: 'to' }); if (!all) who(false, '', { lead: 'among' }); break;
    case 'ration': no(); amt('more than', 'have'); add('obj', units(r, a.n)); per(); time(); break;
    case 'tax': who(false, 'anyone'); deed('ing', 'or'); time(); comma(); add('do',
      `${all || shared(r) ? 'pays' : 'pay'}${r.to ? '' : ' the town'}`); if (r.to) add('to', towards(r.to)); amt();
      if (a.unit === 'pct' && a.good) S.at(-1).text = `${a.n} percent, in ${OBJ[a.good].many}`; per('each time'); break;
    case 'subsidise': {
      const goods = a.unit === 'item' && !a.good; add('do', a.unit === 'item' ? 'the town gives' : 'the town pays');
        who(false, ['hire', 'pay', 'dismiss'].includes(r.act) ? 'employers' : 'everyone'); amt();
      if (goods) add('obj', units(r, a.n)); per();
      if (r.act && goods) { act('ing', 'for'); into(); bits(); } else if (r.act) deed('ing', 'and', 'anything', a.unit === 'pct'
        ? 'of the cost of' : 'for');
      else if (!goods && (o.length || r.that)) add('obj', things(r), { lead: a.unit === 'pct' ? 'of the cost of' : 'towards' });
      time(); break; }
    case 'bounty':
      add('do', a.unit === 'item' ? 'the town gives' : 'the town pays'); who(false, 'anyone'); amt(); per();
      if (o.length && !custom) { add('obj', thing(r, join(o.map((x) => OBJ[x].unit[0]), 'or')), { lead: 'for every' }); act('done'); into();
        bits(); }
      else deed('ing', 'or', 'anything', a.per ? 'for' : 'each time for');
      time(); break;
    default: {                                                                                           // require, cap, floor
      const up = r.do === 'cap', lim = up ? 'more than' : r.do === 'floor' && PRICE.has(r.act) ? 'less than' : 'at least';
      const wait = m === 'wait' && r.do !== 'require' && (!up || r.act === 'evict');
      if (wait) { if (up) no(); else must(); amt(up ? 'more than' : 'at least', 'wait'); per(); deed('ing', 'and', 'anything', 'before');
        time(); break; }
      if (lim === 'at least' || m === 'wait') must(); else no();
      if (!a) deed('say', 'and', 'everything');
      else if (m === 'wait') { deed('say', 'and', 'everything'); amt('', 'within'); per(); }
      else if ((m === 'hold' || m === 'count') && a.unit === 'item') { act('say'); amt(lim); if (a.of) stop(' of');
        add('obj', units(r, a.of ? 0 : a.n)); if (TRAIL[r.act]) stop(TRAIL[r.act]); into(); bits(); per(); }
      else if (m === 'wage') { add('act', { pay: 'pay wages of', hire: 'hire anyone for', earn: 'earn' }[r.act]); amt(lim);
        if (o.length || r.that) obj(); into(); bits(); per(); }
      else if (MONEY.has(a.unit) && ['hold', 'count'].includes(m)) { act('say'); amt(lim);
        if (o.length || r.that) add('obj', things(r), { lead: 'in' }); into(); bits(); per(); }
      else {
        deed('say', 'or');
        const lead = m === 'price' ? r.act === 'raise' ? 'by' : 'for' : m === 'hours' ? 'for' : a.unit === 'pct' ? 'at' : m === 'crowd'
          && !['hire', 'live', 'help'].includes(r.act) ? 'in groups of' : undefined;
        amt(lim, a.n === 0 && !a.of && lead === 'for' && m === 'hours' ? undefined : lead);
          if (m === 'crowd' && r.act === 'live') stop(' to a house'); per();
      }
      time();
    }
  }
  stop(r.unless ? ',' : '.');
  if (r.unless) add('unless', `except ${except(r.unless)}`, { end: '.' });
  if (r.do === 'license') add('amt', a ? figure(r) : 'nothing', { lead: 'The licence costs', faint: !a, end: '.' });
  if (r.do === 'license' && a?.per) { delete S.at(-1).end; per(); stop('.'); } else if (r.do === 'license') each();
  if (r.pen) { const [, lead, t] = penalty(r.pen).match(/^(Fine: |Penalty: |)(.*)$/);
    add('pen', t, { lead: lead.trim() || undefined, end: '.' }); }
  else if (PENAL.has(r.do)) add('pen', 'none written', { lead: 'Fine:', faint: true, end: '.' });
  if (r.reward) add('reward', parts({ ...HOST, reward: r.reward, pen: r.pen }).informer.replace(/^Whoever reports it earns /, '').slice(0,
    -1), { lead: 'Whoever reports it earns', end: '.' });
  if (!r.unless) add('unless', 'no exceptions', { faint: true, end: '.' });                  // what nobody wrote comes last
  add('weeks', r.weeks ? `${num(r.weeks)} week${r.weeks === 1 ? '' : 's'}` : 'no end date', r.weeks
    ? { lead: 'It ends after', end: '.' } : { faint: true, end: '.' });
  S.forEach((s, i) => { if (!s.lead && (!i || /[.]$/.test(S[i - 1].end ?? ''))) s.text = cap(s.text);
    for (const k of ['lead', 'faint', 'end']) if (!s[k]) delete s[k]; });
  return { slots: S };
}
/** The whole sentence as plain text, for a live region or a test. */
export const spoken = ({ slots }) => slots.map((s) => `${s.lead ? `${s.lead} ` : ''}${s.text}${s.end ?? ''}`).join(' ');

// ---- keeping it a law --------------------------------------------------------------------------------------------------------------
/**
 * What runs() cannot know: a rule may need nothing the engine lacks and still come to no law at all ("No one may sell roofs"), or lose a
 * part on the way. This asks translate() too. left: what the clerk would have to say about it; [] for a law that does all it says.
 */
export const able = (runs, translate, facts) => (r) => {
  const x = runs(r); if (!x.ok) return { ...x, left: [] };
  const t = translate(r, { id: 'new', facts }); return { ok: t.laws.length > 0 || !!t.absent, missing: [],
    left: [...t.left, ...(t.absent ? [t.absent] : [])] };
};
/** A new law may keep a fault the old one had ("There are no horses"), but no tap may add one. */
const noWorse = (runs, ...old) => { const had = new Set(old.flatMap((r) => (validateRule(r).length ? [] : runs(r).left ?? [])));
  return (r) => { const x = runs(r); return { ...x, ok: x.ok && (x.left ?? []).every((n) => had.has(n)) }; }; };
const good = (r, runs) => !validateRule(r).length && runs(r).ok, GONE = set('school beach mill lighthouse well town');
const here = (o) => o !== 'person' && o !== 'street' && !(OBJ[o].goods && !OBJ[o].goods.length), OBJS = Object.keys(OBJ).filter(here);
const KINDS = ['rat cat chicken goose pig animal', 'bread cake fish flour grain food', 'ale gin cordial drink',
  'wood cloth bucket water luxury coin goods', 'house shop boat roof'].map(list);
const DEEDS = ['sell buy swap give make', 'own hoard breed catch kill surrender release', 'import export smuggle', 'open work music noise',
  'pay hire dismiss earn',
  'rent raise evict live', 'steal hide lend borrow return mislabel cheat', 'enter leave loiter gather attend sleep',
    'drink fight gossip insult gamble beg'].map(list);
const nearest = (x, groups, rest) => { const g = groups.find((l) => l.includes(x)) ?? [];
  return [...new Set([...g, ...groups.flat(), ...rest])].filter((y) => y !== x); };
const NEXT = { ban: 'cap schedule license require', require: 'floor ban cap', tax: 'license ban bounty', subsidise: 'bounty tax',
  bounty: 'subsidise tax', cap: 'floor ban ration', floor: 'cap require',
  ration: 'cap ban', schedule: 'ban license', license: 'ban schedule tax', award: 'ban', first: 'ban' };
const HOLD = set('own hoard carry');
/** Amounts that might suit this law and action, the old one first. */
function amounts(d, act, old) {
  if (['ban', 'schedule', 'first', 'award'].includes(d)) return [undefined];
  const n = old && MONEY.has(old.unit) ? { n: old.n || 1, unit: old.unit } : null, coin = n
    ?? { n: d === 'cap' || d === 'floor' ? 3 : 1, unit: 'coin' }, item = { n: old?.unit === 'item' && old.n || 2, unit: 'item' };
  const plain = old && { n: old.n || 1, unit: old.unit, ...(old.per && { per: old.per }) },
    some = (...l) => [...(old ? [old, plain] : []), ...l];
  switch (d) {
    case 'require': return old ? some(undefined) : [undefined, { n: 1, unit: 'time', per: 'week' }];
    case 'license': return some(n ?? { n: 5, unit: 'coin' }, undefined);
    case 'tax': return some({ ...coin, ...(HOLD.has(act) && { per: 'week' }) }, { n: 10, unit: 'pct' });
    case 'bounty': return some(coin);
    case 'subsidise': return some({ ...coin, ...(!act && { per: 'week' }) }, { n: 10, unit: 'pct' });
    case 'ration': return [...some(), { ...item, per: 'week' }];
    default: {
      const by = { coin, item: HOLD.has(act) ? item : { ...item, per: 'week' }, hour: { n: 8, unit: 'hour', per: 'day' },
        person: { n: 10, unit: 'person' }, day: { n: 7, unit: 'day' }, time: { n: 1, unit: 'time', per: 'week' } };
      return some(by.coin, by.item, by.hour, by.person, by.day, by.time, { n: 10, unit: 'pct' });
    }
  }
}
/** Bare laws that hold the word just chosen, those most like the old one first. */
function* cores(w, key, value) {
  const extra = { act: undefined, words: undefined }, thing = [].concat(w.obj)[0], trade = key === 'obj' && thing
    && !KINDS[0].includes(thing) ? ['sell', 'make'] : [];
  for (const d of key === 'do' || !NEXT[w.do] ? [w.do] : [w.do, ...list(NEXT[w.do])]) {
    const none = d === 'ration' || d === 'award'; if (none && key === 'act') continue;
    for (const act of none ? [undefined] : key === 'act' ? [w.act] : d === 'subsidise'
      ? [w.act, undefined] : [...new Set([w.act, ...trade, ...nearest(w.act, DEEDS, Object.keys(ACT))])]) {
      if (act === 'custom' && !w.words || act && !ACT[act]) continue;
      const A = ACT[act], kinds = nearest(thing, KINDS, OBJS).filter((o) => !A?.takes || A.takes.has(o));
      const had = { obj: w.obj, that: w.that }, plain = { obj: w.obj };
      const O = key === 'obj' ? [had] : A?.goods === '-' ? [{}] : [had, ...(w.that ? [plain] : []),
        ...[].concat(w.obj ?? []).map((obj) => ({ obj })), ...(A?.goods === 'n' || !A ? [] : [{}]), ...kinds.map((obj) => ({ obj })), {}];
      for (const ob of O) for (const amt of key === 'amt' ? [w.amt, { ...value, per: 'week' }, { ...value }] : amounts(d, act, w.amt)) {
        const r = { ...extra, do: d, act, ...ob, amt, ...(act === 'custom' && { words: w.words }) };
        if (d === 'award') { r.that ??= 'loose'; r.to = key === 'to' ? w.to : w.to?.length === 1 ? w.to : ['finder']; }
        if (d === 'first' && !w.who && !w.is) r.who = ['poor']; else if (d === 'first') { r.who = w.who; r.is = w.is; }
        if (d === 'schedule') r.when = w.when ?? { hours: [8, 18] };
        for (const k of Object.keys(r)) if (r[k] === undefined) delete r[k];
        yield ['do', 'act', 'obj', 'amt', 'law'].includes(key) ? r : put(r, key, value);
      }
    }
  }
}
/** Put back all of the old law that the new one can bear, a piece at a time. */
function dress(core, w, key, runs) {
  let r = clone(core); const on = (k, v) => { const c = put(r, k, v); if (good(c, runs)) { r = c; return true; } return false; };
  const some = (k, l, wrap = (x) => x) => { if (key === k || !l || on(k, wrap(l))) return; const kept = [];
    for (const x of l) if (on(k, wrap([...kept, x]))) kept.push(x); };
  if (key !== 'who' && !everybody(w)) { if (!on('who', get(w, 'who'))) { if (w.who) some('who', w.who, (who) => ({ who }));
    if (w.is) some('who', w.is, (is) => ({ who: r.who, is })); } }
  else if (key !== 'who' && shared(w)) on('who', get(w, 'who'));
  if (key !== 'obj' && w.that && !r.that && r.obj) on('obj', { obj: r.obj, that: w.that });
  some('at', w.at);
  if (key !== 'hours' && key !== 'until' && w.when?.hours) on('hours', w.when.hours);
  some('days', w.when?.days); if (key !== 'sky' && get(w, 'sky')) on('sky', get(w, 'sky'));
  some('to', w.to); for (const k of ['for', 'about', 'after']) if (key !== k && w[k]) on(k, w[k]);
  some('if', w.if); some('unless', w.unless);
  for (const k of ['per', 'each']) if (key !== k && r.amt && same(get(r, 'amt'), get(w, 'amt')) && !get(r, k) && get(w, k)) on(k,
    get(w, k));
  if (PENAL.has(r.do)) { if (key !== 'pen' && w.pen) [w.pen, ...[].concat(w.pen)].some((p) => on('pen', p));
    if (key !== 'reward' && w.reward) on('reward', w.reward); }
  if (key !== 'weeks' && w.weeks) on('weeks', w.weeks);
  return r;
}
const FIRM = set('do act obj amt law'), LAST = [{ do: 'ban', act: 'breed', obj: 'rat' }, { do: 'ban', act: 'sell', obj: 'gin' },
  { do: 'cap', act: 'own', obj: 'rat', amt: { n: 2, unit: 'item' } }];
/** The nearest law that runs, holding the word just chosen if any law can. */
function nearestLaw(w, key, value, runs, tries) {
  for (const c of cores(w, key, value)) { if (!tries--) return null; if (good(c, runs)) return dress(c, w, key, runs); }
  return null;
}
/**
 * One word changed. What comes back is always a law that runs; `moved` names every slot that is not what was asked for.
 * The slot 'law' takes a whole rule, which is how the page puts back the sentence as it was.
 */
export function change(rule, slotKey, value, engine) {
  const runs = noWorse(engine, rule, ...(slotKey === 'law' ? [value] : []));
  const want = slotKey === 'law' ? clone(value) : put(rule, slotKey, value);
  let r = good(want, runs) ? want : nearestLaw(want, slotKey, value, runs, FIRM.has(slotKey) ? 4000 : 250);
  if (!r) r = good(rule, runs) ? clone(rule) : nearestLaw(rule, 'law', null, runs, 20000) ?? clone(LAST.find((x) => good(x, runs)) ?? rule);
  if (slotKey === 'do' && !PENAL.has(r.do) && (r.pen || r.reward)) { const c = clone(r); delete c.pen; delete c.reward;
    if (good(c, runs)) r = c; }
  if (PENAL.has(r.do) && !r.pen) { const c = { ...r, pen: { kind: 'fine', n: 6 } }; if (good(c, runs)) r = c; }
  return { rule: r, moved: KEYS.filter((k) => !same(get(r, k), get(want, k))) };
}

// ---- the tray ----------------------------------------------------------------------------------------------------------------------
const DO_SAY = { ban: 'may not', require: 'must', schedule: 'may only at set hours', license: 'needs a licence to',
  cap: 'may, up to a limit', floor: 'must, at least so much', ration: 'gets a ration of',
  tax: 'pays the town for', bounty: 'is paid by the town for each', subsidise: 'gets help from the town with', award: 'belongs to somebody',
    first: 'goes first when' };
const NONE = { at: 'anywhere in town', hours: 'at any time', days: 'on any day', unless: 'no exceptions', weeks: 'no end date',
  per: 'each time', each: 'for each person alone', to: 'to anyone', for: 'for anything',
  about: 'anything', sky: 'in any weather', if: 'in every case', after: 'at all times', reward: 'nothing', amt: 'nothing', obj: 'anything',
    who: 'everyone' };
const coins = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30, 50, 100, 200], FEW = [1, 2, 3, 4, 5, 6, 8, 10, 12, 20, 50, 100];
const FIGURES = { hour: [2, 4, 6, 8, 10, 12], person: [1, 2, 3, 4, 5, 6, 8, 10, 12, 20, 50], time: [1, 2, 3, 4, 6, 12],
  day: [1, 2, 3, 5, 7, 10, 14, 28], item: FEW };
/** "Who have no work" would stand beside "people without work". */
const STATES = Object.keys(STATE).filter((s) => s !== 'idle');
/** Every value worth putting in the tray, before any test. */
function values(r, key) {
  const limit = r.do === 'cap' || r.do === 'floor', a = r.amt, o = objs(r)[0];
  switch (key) {
    case 'do': return [...Object.keys(DO_SAY), { do: 'tax', to: ['poor'] }, { do: 'tax', to: ['victim'] }];
    case 'who': return [null, ...(a ? ['household', 'street', 'firm'].map((each) => ({ each })) : []),
      ...Object.keys(WHO).filter((w) => w !== 'everyone' && WHO[w].trade).map((w) => ({ who: [w] })),
      ...STATES.map((s) => ({ is: [s] }))];
    case 'act': return [...nearest(r.act, DEEDS, Object.keys(ACT)).filter((x) => x !== 'custom'), { act: 'sell', to: ['drunk'] },
      { act: 'sell', to: ['visitor'] }, { act: 'give', to: ['poor'] }];
    case 'obj': return [...(OBJ[o] ? KINDS.find((k) => k.includes(o)) ?? [] : []), ...KINDS.flat(),
      ...(o === 'bread' || o === 'cake' ? [['bread', 'cake']] : []), ...(o === 'goose' || o === 'chicken' ? [['goose', 'chicken']] : []),
      ...(o && here(o) ? Object.keys(THAT).map((that) => ({ obj: r.obj, that })) : []),
        ...(ACT[r.act]?.goods === '' || r.do === 'subsidise' && a.unit !== 'item' ? [null] : [])];
    case 'amt': {
      const money = [{ n: 1, unit: 'sixpence' }, { n: 1, unit: 'coin' }, { n: 3, unit: 'sixpence' },
        ...coins.slice(1).map((n) => ({ n, unit: 'coin' }))];
      if (r.do === 'license') return [null, ...money];
      const pct = [5, 10, 20, 25, 50, 75, 100].map((n) => ({ n, unit: 'pct' })), now = limit
        ? [50, 75, 90, 100, 110, 125, 150, 200].map((n) => ({ n, unit: 'pct', of: 'now' })) : [];
      const kind = ['bounty', 'subsidise', 'tax'].includes(r.do) ? ['ale', 'bread', 'cake', 'fish',
        'cordial'].map((good) => ({ n: 1, unit: 'item', good })) : [];
      if (!a) return [];
      if (MONEY.has(a.unit) || a.unit === 'pct' || a.good) return [...money, ...now, ...(limit ? [] : pct), ...kind];
      return FIGURES[a.unit].map((n) => ({ n, unit: a.unit })).concat(now);
    }
    case 'per': return r.do === 'tax' ? [null, 'item', 'sale', 'day', 'week', 'month'] : ['day', 'week', 'month', 'year'];
    case 'each': return [null, 'household', 'street', 'firm'];
    case 'at': return [null, ...Object.keys(PLACE).filter((p) => !GONE.has(p)).map((p) => [p])];
    case 'hours': { const h = r.when?.hours, days = r.when?.days ? [] : ['sun', 'sat', 'weekend', 'weekday',
      'market_day'].map((d) => ({ days: [d] }));
      if (h) return [null, ...Array.from({ length: 12 }, (_, i) => [i * 2, h[1]]).filter(([x, y]) => x !== y)];
      return [null, [6, 12], [12, 18], [18, 0], [20, 0], [22, 0], [20, 6], [22, 6], [0, 6], [8, 18], [12, 0], [0, 12], ...days]; }
    case 'until': { const from = r.when?.hours?.[0] ?? 0; return Array.from({ length: 11 }, (_, i) => (from + 2 * i + 2) % 24); }
    case 'days': return [null, ...list('mon tue wed thu fri sat sun weekday weekend market_day festival holy_day').map((d) => [d])];
    case 'to': return [...(r.do === 'tax' ? [null, ['finder'], ['victim'], ['informer'], ['maker']] : r.do === 'award'
      ? Object.keys(TOWARDS).map((t) => [t]) : [null]),
      ...Object.keys(WHO).filter((w) => WHO[w].trade).map((w) => [w]), ...STATES.map((s) => [s])];
    case 'if': return [null, ...(r.if ?? []).flatMap((c, i) => 'n' in c ? [1, 2, 3, 4, 6, 10, 20,
      50].map((n) => r.if.map((x, j) => j === i ? { ...x, n } : x)) : [])];
    case 'after': return [null, ...(r.after ? [1, 2, 3, 7, 14].map((days) => ({ ...r.after, days })) : [])];
    case 'unless': return excuses(r).map((s) => toggle(r.unless, s));
    case 'pen': return [...[1, 2, 3, 6, 10, 12, 20, 50, 100, 200].map((n) => ({ kind: 'fine', n })), { kind: 'warn' },
      { kind: 'jail', n: 1 }, { kind: 'jail', n: 3 }, { kind: 'jail', n: 7 }, { kind: 'seize' }, { kind: 'shame' },
      { kind: 'labour', n: 3 }, { kind: 'close', n: 3 }, { kind: 'dismiss' }, { kind: 'banish' },
        [{ kind: 'warn' }, { kind: 'fine', n: 6 }], [{ kind: 'warn' }, { kind: 'fine', n: 6 }, { kind: 'jail', n: 3 }]];
    case 'reward': return [null, 1, 2, 3, 5, 10, { n: 50, unit: 'pct' }];
    case 'weeks': return [null, 1, 2, 3, 4, 5];
    case 'for': case 'about': case 'sky': return [null];
    default: return [];
  }
}
/** Exceptions that would still leave something of the law. */
function excuses(r) {
  const one = objs(r).length === 1 && WIDE[objs(r)[0]], any = !r.who || r.who.includes('everyone') || r.who.includes('household');
  return [...(any ? Object.keys(WHO).filter((w) => !['everyone', 'household', 'unemployed'].includes(w) && WHO[w].trade) : ['rich',
    'poor'].filter((w) => !r.who.includes(w))).map((w) => ({ who: [w] })),
    ...STATES.filter((s) => !r.is?.includes(s)).map((s) => ({ is: [s] })),
      ...(one ? one.filter(here).map((obj) => ({ obj })) : []),
    ...(r.at ? [] : Object.keys(PLACE).filter((p) => !GONE.has(p)).map((p) => ({ at: [p] }))),
    ...(r.when?.days ? [] : ['sun', 'sat', 'weekend', 'market_day', 'festival'].map((d) => ({ when: { days: [d] } }))),
    ...(r.do === 'license' || r.do === 'bounty' ? [] : [{ if: [{ k: 'licensed' }] }])];
}
const toggle = (l, s) => { const has = l?.some((x) => same(x, s)), next = has ? l.filter((x) => !same(x, s)) : [...(l ?? []), s];
  return next.length ? next : null; };
/**
 * Tiles for one slot: { value, text, tile, ok }, ok meaning that no other word has to move.
 * Also moves: slotKey[], the words that would, and on: true for what the law says now.
 */
export function choices(rule, slotKey, runs) {
  const now = slotKey === 'hours' ? rule.when?.hours ?? null : get(rule, slotKey), many = slotKey === 'unless', seen = new Set(),
    names = new Set(), out = [];
  const alike = ['do', 'who', 'act', 'obj'].includes(slotKey) && spoken(sentence(rule)), both = slotKey === 'hours' && !!now,
    said = many ? null : say(rule, slotKey, now, both);
  const offer = (value, on, label, tile) => {
    const id = `${many ? label : ''}${text(value)}`; if (seen.has(id)) return; seen.add(id);
    const { rule: r, moved } = on && !many ? { rule, moved: [] } : change(rule, slotKey, value, runs);
    if (r !== rule && !same(put(r, slotKey, value), r) || r.do !== rule.do && slotKey !== 'do') return;
      // it did not land, or it made another law of it
    const name = on && !many ? said : label ?? say(r, slotKey, value, both);
    if (names.has(name) || !on && (name === said || alike && spoken(sentence(r)) === alike)) return;
      // nobody could tell it from another tile
    names.add(name);
    out.push({ value, text: name, tile: tile ?? (value?.days && slotKey === 'hours' ? tileOf(r, 'days') : tileOf(r, slotKey)),
      ok: !moved.length,
      ...(moved.length && { moves: moved }), ...(on && { on: true }) });
  };
  if (many) {
    offer(null, !now, NONE.unless, 'nothing');
    const l = [...(now ?? []), ...excuses(rule).filter((s) => !now?.some((x) => same(x, s)))];
    for (const s of l) { const on = !!now?.some((x) => same(x, s)); offer(toggle(now, s), on, except(s), tileOfScope(s));
      if (now && !on) offer([s], false, except(s), tileOfScope(s)); }     // where the town can let off only one sort, this one instead
  } else {
    const l = values(rule, slotKey); if (!l.some((v) => same(v, now))) offer(now, true);
    for (const v of l) offer(v, same(v, now));
  }
  return slotKey === 'do' ? out : [...out.filter((c) => c.ok), ...out.filter((c) => !c.ok)];
}
/** changing: the law has its hours already, and only the first of them is being chosen. */
function say(r, key, v, changing) {
  if (key === 'do') return v.do ? `pays ${towards(v.to)} for` : DO_SAY[v];
  if (v === null) return key === 'to' && r.do === 'tax' ? 'the town' : NONE[key] ?? 'nothing';
  if (key === 'who') return v.each ? `each ${v.each}` : people(r);
  if (key === 'amt') return v.n === 0 ? 'none' : figure(r);
  if (key === 'hours') { const t = scope({ when: v.days ? v : { hours: v } }); return changing ? t.split(' to ')[0] : t; }
  if (key === 'reward') return parts({ ...HOST, reward: v }).informer.replace(/^Whoever reports it earns /, '').slice(0, -1);
  if (key === 'pen') return penalty(v).replace(/^(Fine|Penalty): /, '');
  if (key === 'weeks') return `${num(v)} week${v === 1 ? '' : 's'}`;
  const s = sentence(r).slots.find((x) => x.key === key); if (!s) return `${v}`;
  const t = s.text.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()), tail = key === 'act' && TRAIL[v];
  return v.to && key === 'act' ? `${t} to ${towards(v.to)}` : tail && !t.endsWith(tail) ? t + tail : t;
}
