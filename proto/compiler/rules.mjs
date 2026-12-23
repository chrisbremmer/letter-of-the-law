// The rule language: vocabulary, strict validator, shorthand, canonical form, plain-English read-back.
// No dependencies; runs in the page, a worker or Node. Nothing here throws on bad input: it returns errors.

const words = s => new Set(s.trim().split(/\s+/).filter(Boolean));
export const V = {
  do: words('ban require tax subsidise bounty cap floor ration schedule license'),
  act: words(`sell buy make own breed kill hoard import export carry wear dump steal give build repair clean rent feed
    fish work open noise drink gamble gather enter leave loiter beg marry fight evict lend borrow hire fire music insult
    gossip sleep light report attend teach smuggle earn pray petition moor inherit`),
  obj: words(`bread flour grain fish meat ale wine food milk cheese salt wood stone cloth rope tool candle medicine rat cat dog
    gull pig chicken goat horse animal boat house shop weapon bell hat net rubbish goods luxury coin land lamp street well`),
  who: words(`everyone baker fisher merchant tavernkeeper landlord tenant guard farmer sailor miller carpenter smith priest
    musician physician teacher butcher beggar child adult elder visitor rich poor unemployed worker parent single
    married newcomer shopkeeper employer magistrate widow smuggler thief household`),
  at: words(`market tavern granary courthouse docks church school bakery square street harbour beach hill home mill lighthouse shop
    well town`),
  day: words('mon tue wed thu fri sat sun weekend weekday market_day festival holy_day'),
  season: words('spring summer autumn winter'),
  weather: words('rain storm fog snow heat'),
  unit: words('coin pct item hour person'),
  per: words('item sale person day week month year'),
  cond: words('price qty wealth age stock hours'),           // numeric conditions
  has: words('owns licensed member'),                        // reserved for the engine; `owns` takes an obj
  op: words('gt gte lt lte'),
  pen: words('fine jail seize banish shame labour')
};
const NEEDS_OBJ = words('sell buy make own breed kill hoard import export carry wear build feed');
const NO_OBJ = words('noise gamble gather enter leave loiter beg marry fight gossip sleep attend earn pray petition music insult');
const ANIMAL = 'rat cat dog gull pig chicken goat horse animal';
// What each action can sensibly be done to. Anything not listed takes any thing.
const TAKES = Object.fromEntries(Object.entries({ rent: 'house shop boat land horse', hire: '', fire: '', open: 'shop', kill: ANIMAL + ' fish', breed: ANIMAL, feed: ANIMAL,
  wear: 'hat cloth bell luxury weapon', drink: 'ale wine milk medicine', fish: 'fish', light: 'lamp candle', report: '', moor: 'boat', work: '', teach: '', evict: '', smuggle: 'ale wine goods food luxury weapon cloth salt grain',
  clean: 'street house shop well boat rubbish', repair: 'house shop boat street net well tool', build: 'house shop boat street well', lend: 'coin', borrow: 'coin', dump: 'rubbish fish food' }).map(([k, v]) => [k, words(v)]));
const LIM = { coin: 999, pct: 100, item: 999, hour: 24, person: 200 };
const RULE_KEYS = words('do act obj amt who at when if unless pen reward weeks');

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

function keys(o, allowed, path, E) {
  if (!isObj(o)) { E.push(`${path}: not an object`); return false; }
  for (const k of Object.keys(o)) if (!allowed.has(k)) E.push(`${path}.${k.slice(0, 20)}: unknown key`);
  return true;
}
function list(a, set, path, E, max = 6) {
  if (!Array.isArray(a) || !a.length || a.length > max) return void E.push(`${path}: needs 1-${max} entries`);
  for (const x of a) if (typeof x !== 'string' || !set.has(x)) E.push(`${path}: "${String(x).slice(0, 20)}" not in vocabulary`);
  if (new Set(a).size !== a.length) E.push(`${path}: repeats`);
}
const WHEN = words('hours days season weather'), SCOPE = words('who at when if'), COND = words('k op n obj'), AMT = words('n unit per');
function vWhen(w, p, E) {
  if (!keys(w, WHEN, p, E)) return;
  if (!Object.keys(w).length) E.push(`${p}: empty`);
  if ('hours' in w && !(Array.isArray(w.hours) && w.hours.length === 2 && w.hours.every(h => int(h, 0, 23)) && w.hours[0] !== w.hours[1]))
    E.push(`${p}.hours: need [from,to], 0-23, different`);
  if ('days' in w) list(w.days, V.day, `${p}.days`, E, 7);
  if ('season' in w && !V.season.has(w.season)) E.push(`${p}.season`);
  if ('weather' in w && !V.weather.has(w.weather)) E.push(`${p}.weather`);
}
function vIf(c, p, E) {
  if (!Array.isArray(c) || !c.length || c.length > 3) return void E.push(`${p}: needs 1-3 conditions`);
  c.forEach((x, i) => {
    const q = `${p}[${i}]`;
    if (!keys(x, COND, q, E)) return;
    if (x.k === 'owns') {
      if (!V.obj.has(x.obj)) E.push(`${q}.obj`);
      if ('op' in x !== 'n' in x) E.push(`${q}: op and n go together`);
      if ('op' in x && (!V.op.has(x.op) || !int(x.n, 0, 999))) E.push(`${q}: bad comparison`);
    } else if (x.k === 'licensed') {
      if ('op' in x || 'n' in x || 'obj' in x) E.push(`${q}: licensed takes nothing else`);
    } else if (V.cond.has(x.k)) {
      if (!V.op.has(x.op) || !int(x.n, 0, 999)) E.push(`${q}: bad comparison`);
      if ('obj' in x && !(x.k === 'stock' && V.obj.has(x.obj))) E.push(`${q}.obj: only stock takes a good`);
      if (x.k === 'stock' && !('obj' in x)) E.push(`${q}: stock needs a good`);
    } else E.push(`${q}.k`);
  });
}
function vScope(s, p, E) {
  if ('who' in s) list(s.who, V.who, `${p}.who`, E);
  if ('at' in s) list(s.at, V.at, `${p}.at`, E);
  if ('when' in s) vWhen(s.when, `${p}.when`, E);
  if ('if' in s) vIf(s.if, `${p}.if`, E);
}

export function validateRule(r, p = 'rule') {
  const E = [];
  if (!keys(r, RULE_KEYS, p, E)) return E;
  if (!V.do.has(r.do)) E.push(`${p}.do: missing or unknown`);
  if ('act' in r && !V.act.has(r.act)) E.push(`${p}.act: "${String(r.act).slice(0, 20)}" not in vocabulary`);
  if ('obj' in r && !V.obj.has(r.obj)) E.push(`${p}.obj: "${String(r.obj).slice(0, 20)}" not in vocabulary`);
  vScope(r, p, E);
  if ('unless' in r) {
    if (!Array.isArray(r.unless) || !r.unless.length || r.unless.length > 4) E.push(`${p}.unless: needs 1-4 exceptions`);
    else r.unless.forEach((s, i) => {
      if (keys(s, SCOPE, `${p}.unless[${i}]`, E)) {
        if (!Object.keys(s).length) E.push(`${p}.unless[${i}]: empty, would cancel the law`);
        vScope(s, `${p}.unless[${i}]`, E);
      }
    });
  }
  const a = r.amt;
  if ('amt' in r && keys(a, AMT, `${p}.amt`, E)) {
    if (!V.unit.has(a.unit)) E.push(`${p}.amt.unit`);
    else if (!int(a.n, 0, LIM[a.unit])) E.push(`${p}.amt.n: whole number 0-${LIM[a.unit]}`);
    if ('per' in a && !V.per.has(a.per)) E.push(`${p}.amt.per`);
  }
  if ('pen' in r && keys(r.pen, words('kind n'), `${p}.pen`, E)) {
    if (!V.pen.has(r.pen.kind)) E.push(`${p}.pen.kind`);
    if ('n' in r.pen && !int(r.pen.n, 1, 999)) E.push(`${p}.pen.n`);
    if (r.pen.kind === 'fine' && !('n' in r.pen)) E.push(`${p}.pen.n: a fine needs an amount`);
  }
  if ('reward' in r && !int(r.reward, 1, 999)) E.push(`${p}.reward`);
  if ('weeks' in r && !int(r.weeks, 1, 52)) E.push(`${p}.weeks`);
  if (E.length) return E;

  // Meaning checks: each kind of law needs the parts the engine will use.
  const u = a?.unit, need = (ok, msg) => ok || E.push(`${p}: ${msg}`);
  const d = r.do;
  if (r.act && NEEDS_OBJ.has(r.act)) need(r.obj, `"${r.act}" needs a thing`);
  if (r.act && NO_OBJ.has(r.act)) need(!r.obj, `"${r.act}" takes no thing`);
  if (r.act && r.obj && TAKES[r.act]) need(TAKES[r.act].has(r.obj), `cannot "${r.act}" ${r.obj}`);
  if ('ban require schedule license tax bounty cap floor'.split(' ').includes(d)) need(r.act, `${d} needs an action`);
  if (d === 'ban') need(!a, 'a ban has no amount; use cap, or a condition');
  if (d === 'require') need(!a || u === 'item' || u === 'hour' || u === 'coin', 'require takes items, hours or coins');
  if (d === 'schedule') { need(r.when, 'schedule needs a time'); need(!a, 'schedule has no amount'); }
  if (d === 'license') need(!a || u === 'coin', 'a licence fee is in coins');
  if (d === 'tax') { need(a && (u === 'coin' || u === 'pct'), 'tax needs coins or percent'); need(a?.n > 0, 'tax above 0'); }
  if (d === 'subsidise') { need(a && u !== 'hour' && u !== 'person', 'subsidy needs coins, percent or items'); need(a?.n > 0, 'subsidy above 0');
    if (u === 'item') need(r.obj, 'a gift of goods needs the goods'); }
  if (d === 'bounty') { need(u === 'coin' && a.n > 0, 'bounty is in coins'); }
  if (d === 'cap' || d === 'floor') {
    need(a, `${d} needs an amount`);
    if (a) need({ coin: words('sell buy rent hire lend own hoard gamble carry earn'), pct: words('lend'), hour: words('work open'), person: words('gather enter hire') }[u]?.has(r.act)
      ?? !!r.obj, `cannot ${d} "${r.act}" in ${u}s`);
    if (u === 'coin' && ['own', 'hoard', 'carry', 'lend'].includes(r.act)) need(!r.obj || r.obj === 'coin', `coins cannot measure "${r.act} ${r.obj}"`);
    if (d === 'floor') need(a?.n > 0, 'a minimum of nothing does nothing');
  }
  if (d === 'ration') { need(r.obj && !r.act, 'ration needs a thing and no action'); need(u === 'item' && a.per && a.per !== 'item' && a.per !== 'sale', 'ration needs items per day, week or month'); }
  return E;
}

// A whole reply, from live Claude or from the offline reader. Same gate for both.
const REPLY_KEYS = words('read rules lost say');
export function validateReply(raw) {
  let r = raw;
  if (typeof raw === 'string') {
    if (raw.length > 6000) return { ok: false, errors: ['reply too long'] };
    const m = raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    try { r = JSON.parse(m); } catch { return { ok: false, errors: ['not JSON'] }; }
  }
  const E = [];
  if (!keys(r, REPLY_KEYS, 'reply', E)) return { ok: false, errors: E };
  if (!['exact', 'nearest', 'decline'].includes(r.read)) E.push('read: exact, nearest or decline');
  const rules = r.rules ?? [];
  if (!Array.isArray(rules) || rules.length > 4) E.push('rules: 0-4 entries');
  else {
    if (r.read === 'decline' ? rules.length : !rules.length) E.push('rules: must be empty for decline and present otherwise');
    rules.forEach((x, i) => E.push(...validateRule(x, `rules[${i}]`)));
  }
  const text = (s, n) => typeof s === 'string' && s.length <= n && !/[\u0000-\u001f<>]/.test(s);
  if ('lost' in r && !(Array.isArray(r.lost) && r.lost.length <= 4 && r.lost.every(s => text(s, 120)))) E.push('lost: up to 4 short plain strings');
  if ('say' in r && !text(r.say, 240)) E.push('say: a short plain string');
  if (r.read === 'nearest' && !r.lost?.length) E.push('lost: nearest must say what was dropped');
  return E.length ? { ok: false, errors: E } : { ok: true, value: r, warnings: clashes(rules) };
}

// Two clauses that cannot both be obeyed. Legal, and funny, but the clerk must say so.
export function clashes(rules) {
  const out = [], over = (a, b) => !a || !b || a.includes('everyone') || b.includes('everyone') || a.some(x => b.includes(x));
  rules.forEach((a, i) => rules.slice(i + 1).forEach(b => {
    const pair = [a.do, b.do].sort().join('+');
    if (['ban+require', 'cap+floor'].includes(pair) && a.act === b.act && a.obj === b.obj && over(a.who, b.who) &&
      (pair === 'ban+require' || (a.do === 'cap' ? a.amt.n < b.amt.n : b.amt.n < a.amt.n))) out.push(`clauses ${i + 1} and ${rules.indexOf(b) + 1} cannot both be obeyed`);
  }));
  return out;
}

// ---- shorthand: "cap sell bread amt=3c un.d=market_day". Used for the library (small) and for tests.
const U = { c: 'coin', '%': 'pct', i: 'item', h: 'hour', p: 'person' }, UR = Object.fromEntries(Object.entries(U).map(([a, b]) => [b, a]));
const OPS = { '>=': 'gte', '<=': 'lte', '>': 'gt', '<': 'lt' }, OR = Object.fromEntries(Object.entries(OPS).map(([a, b]) => [b, a]));
const star = x => x === '*' ? '*' : +x;
function scopeKey(s, k, v) {
  const l = v.split(',');
  if (k === 'who') s.who = l; else if (k === 'at') s.at = l;
  else if (k === 'h') (s.when ??= {}).hours = v.split('-').map(star);
  else if (k === 'd') (s.when ??= {}).days = l;
  else if (k === 's') (s.when ??= {}).season = v;
  else if (k === 'w') (s.when ??= {}).weather = v;
  else if (k === 'if') s.if = l.map(c => {
    if (c === 'licensed') return { k: 'licensed' };
    const m = c.match(/^(\w+?)(?::(\w+))?(?:(>=|<=|>|<)(\d+))?$/);
    return { k: m[1], ...(m[2] && { obj: m[2] }), ...(m[3] && { op: OPS[m[3]], n: +m[4] }) };
  });
  else throw new Error(`shorthand key ${k}`);
}
export function fromShort(line) {
  return line.split(';').map(part => {
    const [d, ...t] = part.trim().split(/\s+/), r = { do: d }, pos = ['act', 'obj'];
    for (const x of t) {
      const i = x.indexOf('=');
      if (i < 0) { const k = pos.shift(); if (x !== '-') r[k] = x; continue; }
      const k = x.slice(0, i), v = x.slice(i + 1);
      if (k === 'amt') { const m = v.match(/^(\d+|\*)([c%ihp])(?:\/(\w+))?$/); r.amt = { n: star(m[1]), unit: U[m[2]], ...(m[3] && { per: m[3] }) }; }
      else if (k === 'pen') { const [kind, n] = v.split(':'); r.pen = { kind, ...(n && { n: +n }) }; }
      else if (k === 'rew') r.reward = +v; else if (k === 'exp') r.weeks = +v;
      else if (k.startsWith('un.')) { const s = {}; scopeKey(s, k.slice(3), v); (r.unless ??= []).push(s); }
      else scopeKey(r, k, v);
    }
    return r;
  });
}

// ---- canonical form, so that two spellings of the same law compare equal
export function canon(r0) {
  const r = structuredClone(r0);
  const drop = f => { r.if = r.if.filter(c => c !== f); if (!r.if.length) delete r.if; };
  if (r.do === 'ban' && r.if) {
    const p = r.if.find(c => c.k === 'price' && c.op[0] === 'g'), q = r.if.find(c => c.k === 'qty' && c.op[0] === 'g');
    const l = r.if.find(c => c.k === 'price' && c.op[0] === 'l');
    if (p && 'sell buy rent'.includes(r.act)) { r.do = 'cap'; r.amt = { n: p.n - (p.op === 'gte'), unit: 'coin' }; drop(p); }
    else if (l && 'sell buy rent'.includes(r.act)) { r.do = 'floor'; r.amt = { n: l.n + (l.op === 'lte'), unit: 'coin' }; drop(l); }
    else if (q) { r.do = 'cap'; r.amt = { n: q.n - (q.op === 'gte'), unit: r.act === 'gather' ? 'person' : 'item' }; drop(q); }
  }
  if ((r.do === 'cap' || r.do === 'floor') && r.act === 'buy' && r.amt.unit === 'coin') r.act = 'sell';   // one price, two sides
  if (r.do === 'cap' && r.obj && ['buy', 'own'].includes(r.act) && r.amt.unit === 'item' && ['day', 'week', 'month'].includes(r.amt.per)) { r.do = 'ration'; delete r.act; }
  if (r.do === 'tax' && r.act === 'buy' && !r.who) r.act = 'sell';                                       // a tax on a sale, whoever hands it over
  if (r.act === 'fish' && r.obj === 'fish' || r.act === 'moor' && r.obj === 'boat') delete r.obj;        // says the same thing twice
  for (const [a, w] of [['moor', 'docks'], ['moor', 'harbour'], ['clean', 'street']]) if (r.act === a && r.at?.join() === w && (a === 'moor' || r.obj === 'street')) delete r.at;
  if (r.do === 'schedule') { r.do = 'ban'; (r.unless ??= []).push({ when: r.when }); delete r.when; }
  if (r.do === 'ban' && r.unless) {                          // "only 9 to 5" is "not 5 to 9"
    const i = r.unless.findIndex(s => Object.keys(s).join() === 'when' && Object.keys(s.when).join() === 'hours');
    if (i >= 0 && !r.when) { const [a, b] = r.unless[i].when.hours; r.when = { hours: [b, a] }; r.unless.splice(i, 1); if (!r.unless.length) delete r.unless; }
  }
  if (r.do === 'license') { r.do = 'ban'; (r.unless ??= []).push({ if: [{ k: 'licensed' }] }); if (r.amt) r.fee = r.amt.n; delete r.amt; }
  if (r.who?.length === 1 && r.who[0] === 'everyone') delete r.who;
  if (r.at?.length === 1 && r.at[0] === 'town') delete r.at;
  for (const s of [r, ...(r.unless ?? [])]) { s.who?.sort(); s.at?.sort(); s.when?.days?.sort(); }
  r.unless?.sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
  return r;
}
// Same law? `want` may hold "*" for a value the text leaves open. Units of time on an amount count only if `want` names them.
const eq = (a, b) => b === '*' || a === b || (isObj(a) && isObj(b) || Array.isArray(a) && Array.isArray(b)) &&
  Object.keys(b).every(k => eq(a[k], b[k])) && Object.keys(a).every(k => k in b || k === 'per');
export const sameRule = (got, want) => eq(canon(got), canon(want));
export const sameLaw = (got, want) => got.length === want.length && want.every(w => got.some(g => sameRule(g, w)));

// ---- "How the clerk read it": always written by code from the rule, never by a model, so it cannot lie.
const PL = { rat: 'rats', cat: 'cats', dog: 'dogs', gull: 'gulls', pig: 'pigs', chicken: 'chickens', goat: 'goats', horse: 'horses', animal: 'animals', boat: 'boats', house: 'houses', shop: 'shops', weapon: 'weapons', bell: 'bells', hat: 'hats', net: 'nets', candle: 'candles', tool: 'tools', lamp: 'lamps', street: 'streets', well: 'wells', luxury: 'luxuries', coin: 'coins' };
const WP = { everyone: 'everybody', rich: 'the rich', poor: 'the poor', unemployed: 'people without work', single: 'the unmarried', married: 'married people', child: 'children', thief: 'thieves', household: 'every household', magistrate: 'the magistrate', guard: 'the watch' };
const DN = { mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays', sun: 'Sundays', weekend: 'weekends', weekday: 'weekdays', market_day: 'market day', festival: 'festival days', holy_day: 'holy days' };
const AT = { sell: 'sell', open: 'keep open', noise: 'make noise', music: 'play music', gather: 'gather in groups', light: 'light', kill: 'kill', moor: 'moor', dump: 'dump', fire: 'dismiss workers', hire: 'hire workers', loiter: 'loiter', earn: 'earn money', insult: 'insult anyone', fight: 'fight', gossip: 'gossip', petition: 'petition', fish: 'fish', attend: 'attend' };
const and = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`;
const hr = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} in the morning` : h < 18 ? `${h - 12} in the afternoon` : `${h - 12} at night`;
const whoT = l => and(l.map(w => WP[w] ?? `${w}s`)), th = o => PL[o] ?? o;
const ing = a => ({ sell: 'selling', buy: 'buying', make: 'making', own: 'keeping', rent: 'renting out', kill: 'killing', import: 'importing', export: 'exporting', earn: 'earnings', open: 'opening', gamble: 'gambling', moor: 'mooring', inherit: 'inheriting', drink: 'drinking' }[a] ?? `${a.replace(/e$/, '')}ing`);
const coins = n => `${n} coin${n === 1 ? '' : 's'}`;
function scopeT(s) {
  const o = [];
  if (s.at) o.push(`at the ${and(s.at)}`);
  const w = s.when;
  if (w?.hours) o.push(`between ${hr(w.hours[0])} and ${hr(w.hours[1])}`);
  if (w?.days) o.push(`on ${and(w.days.map(d => DN[d]))}`);
  if (w?.season) o.push(`in ${w.season}`);
  if (w?.weather) o.push(`in ${w.weather}`);
  for (const c of s.if ?? []) {
    const cmp = { gt: 'above', gte: 'at least', lt: 'below', lte: 'at most' }[c.op];
    o.push(c.k === 'licensed' ? 'with a licence' : c.k === 'owns' ? `for those who own ${cmp ? `${cmp} ${c.n} ` : ''}${th(c.obj)}` : `when ${c.k === 'stock' ? `the town's ${c.obj}` : { qty: 'the number', hours: 'the hours worked' }[c.k] ?? `the ${c.k}`} is ${cmp} ${c.n}`);
  }
  return o.join(' ');
}
export function describe(r) {
  const who = whoT(r.who ?? ['everyone']), one = !r.who || r.who.includes('everyone') || r.who.join() === 'household', o = r.obj && !(r.act === 'fish' && r.obj === 'fish') ? ` ${th(r.obj)}` : '', a = r.amt;
  const amt = !a ? '' : (a.unit === 'coin' ? coins(a.n) : a.unit === 'pct' ? `${a.n}%` : a.unit === 'hour' ? `${a.n} hours` : a.unit === 'person' ? `${a.n} people` : `${a.n}`) + (a.per ? ` per ${a.per}` : '');
  const v = r.act ? `${AT[r.act] ?? r.act}${o}` : '', g = r.act ? `${ing(r.act)}${o}` : o.trim();
  const nobody = !r.who || r.who.includes('everyone') ? 'nobody may' : `${who} may not`;
  let t = {
    ban: `${nobody} ${v}`, require: `${who} must ${v}${amt && ` (at least ${amt})`}`, schedule: `${who} may ${v} only`,
    tax: `${who} pay${one ? 's' : ''} the town ${amt} on ${g}`, subsidise: a?.unit === 'item' ? `the town gives ${who} ${amt.replace(/^\d+/, `$& ${r.obj}`)}` : `the town pays ${who} ${amt}${g && ` towards ${g}`}`,
    bounty: `the town pays ${who} ${amt.replace(' per item', '')} for each act of ${g}`, license: `${who} need${one ? 's' : ''} a licence${a ? ` costing ${amt}` : ''} to ${v}`,
    cap: a?.unit === 'coin' && r.act === 'sell' ? (a.n ? `${nobody} sell${o} above ${coins(a.n)}` : `${who} must sell${o} for nothing`) : `${who}: ${g} is limited to at most ${amt}`, floor: a?.unit === 'coin' && r.act === 'sell' ? `${nobody} sell${o} below ${coins(a.n)}` : `${who}: ${r.act === 'hire' ? 'wages paid' : g} must be at least ${amt}`, ration: `${who} may have at most ${amt.replace(/^\d+/, `$& ${r.obj}`)}`
  }[r.do];
  const s = scopeT(r); if (s) t += ` ${s}`;
  for (const x of r.unless ?? []) t += `, except ${[x.who && `for ${whoT(x.who)}`, scopeT(x)].filter(Boolean).join(' ')}`;
  if (r.weeks) t += `, for ${r.weeks} week${r.weeks > 1 ? 's' : ''}`;
  if (r.pen) t += `. Penalty: ${{ fine: `a fine of ${coins(r.pen.n)}`, jail: `jail${r.pen.n ? ` for ${r.pen.n} days` : ''}`, seize: 'the goods are seized', banish: 'banishment', shame: 'public shaming', labour: 'town labour' }[r.pen.kind]}`;
  if (r.reward) t += `. Informers earn ${coins(r.reward)}`;
  return t[0].toUpperCase() + t.slice(1) + '.';
}
