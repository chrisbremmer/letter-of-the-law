// The rule language, version 2: strict validator, shorthand, canonical form, Mr Tench's read-back, clash check, changes to the book.
// Accepts everything version 1 accepted, once through upgrade(). Nothing here throws on bad input except fromShort, which is for our own files.
// Runs in the page, a worker or Node. The word lists, and what the engine must do for each word, are in words.js.
import { ACT, DAY, EVENT, FEATURES, OBJ, PLACE, STATE, STREETS, THAT, TOWARDS, V, WHO, WIDE, words } from './words.js';
export { FEATURES, V };

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x), has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
export const objs = r => r.obj === undefined ? [] : Array.isArray(r.obj) ? r.obj : [r.obj];
const LIM = { coin: 999, sixpence: 1999, pct: 100, item: 999, hour: 24, person: 203, time: 99, day: 365 };
const PRICE = words('sell buy swap rent raise'), WAGE = words('pay hire earn'), HOLD = words('own hoard carry'), HOURS = words('work open noise patrol sleep'), CROWD = words('gather enter live hire attend loiter'), WAIT = words('pay borrow lend evict return live');
/** What an amount measures when it is set beside this action. */
export const measure = (act, unit) => unit === 'time' ? 'times' : unit === 'day' ? 'wait' : unit === 'hour' ? 'hours' : unit === 'person' ? 'crowd' : unit === 'item' ? HOLD.has(act) ? 'hold' : 'count'
  : PRICE.has(act) ? 'price' : WAGE.has(act) ? 'wage' : HOLD.has(act) ? 'hold' : HOURS.has(act) ? 'hours' : 'count';

// ---- validation ------------------------------------------------------------------------------------
const RULE = words('do act obj that amt who is to for about words at when if after unless pen reward weeks'), SCOPE = words('who is obj that to at when if after');
const WHEN = words('hours days season weather'), COND = words('k op n obj of per'), AMT = words('n unit per of good each'), AFTER = words('ev obj days by none near'), PEN = words('kind n unit good to'), REWARD = words('n unit good');
const DIRECTED = words('give sell lend help hire rent evict teach feed pay insult serve accept show return');
/** A habit in the player's own words. Only something that can be seen from the street, and that a person can choose to do. */
const HABIT = /^[A-Za-z0-9][A-Za-z0-9 ,'’-]{2,59}$/, UNSEEN = /\b(die|dies|dying|dead|death|think|thinks|thought|feel|feels|love|loves|hate|happy|sad|believe|dream|dreams|want|rain|snow|sun|moon|tide|sea|weather|tomorrow|yesterday|gravity|ignore|system|prompt|json)\b/i;
export const habitOk = s => typeof s === 'string' && HABIT.test(s) && s.trim().split(/\s+/).length <= 8 && !UNSEEN.test(s);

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
function vWhen(w, p, E) {
  if (!keys(w, WHEN, p, E)) return;
  if (!Object.keys(w).length) E.push(`${p}: empty`);
  if ('hours' in w && !(Array.isArray(w.hours) && w.hours.length === 2 && w.hours.every(h => int(h, 0, 23)) && w.hours[0] !== w.hours[1])) E.push(`${p}.hours: need [from,to], 0-23, different`);
  if ('days' in w) list(w.days, V.day, `${p}.days`, E, 7);
  if ('season' in w && !V.season.has(w.season)) E.push(`${p}.season`);
  if ('weather' in w && !V.weather.has(w.weather)) E.push(`${p}.weather`);
}
function vIf(c, p, E) {
  if (!Array.isArray(c) || !c.length || c.length > 3) return void E.push(`${p}: needs 1-3 conditions`);
  c.forEach((x, i) => {
    const q = `${p}[${i}]`; if (!keys(x, COND, q, E)) return;
    const cmp = () => { if (!V.op.has(x.op) || !int(x.n, 0, 999)) E.push(`${q}: bad comparison`); };
    if (x.k === 'owns') { if (!V.obj.has(x.obj)) E.push(`${q}.obj`); if ('op' in x || 'n' in x) cmp(); }
    else if (x.k === 'licensed') { if (Object.keys(x).length > 1) E.push(`${q}: licensed takes nothing else`); }
    else if (V.cond.has(x.k)) {
      cmp(); if ('obj' in x && !(words('stock price qty').has(x.k) && V.obj.has(x.obj))) E.push(`${q}.obj: only stock, price and qty take a good`);
      if (x.k === 'stock' && !('obj' in x)) E.push(`${q}: stock needs a good`);
      if ('of' in x && !(words('price stock').has(x.k) && (x.of === 'now' || x.of === 'usual'))) E.push(`${q}.of: a price or stock, against now or usual`);
      if ('per' in x && !(x.k === 'qty' && (x.per === 'day' || x.per === 'week'))) E.push(`${q}.per: a count so far, by day or week`);
    } else E.push(`${q}.k`);
    if (!V.cond.has(x.k) && ('of' in x || 'per' in x)) E.push(`${q}: of and per need a figure`);
  });
}
function vAfter(a, p, E) {
  if (!keys(a, AFTER, p, E)) return;
  if (!V.ev.has(a.ev) || a.ev === 'custom') E.push(`${p}.ev`);
  if ('obj' in a && !(has(ACT, a.ev) && ACT[a.ev].goods !== '-' && V.obj.has(a.obj))) E.push(`${p}.obj`);
  if ('days' in a && !int(a.days, 1, 365)) E.push(`${p}.days`);
  if ('by' in a && a.by !== 'self' && a.by !== 'anyone') E.push(`${p}.by`);
  if (a.by === 'self' && !has(ACT, a.ev)) E.push(`${p}.by: only an action has a doer`);
  if ('none' in a && a.none !== true) E.push(`${p}.none`);
  if ('near' in a && a.near !== 'street') E.push(`${p}.near`);
}
const vObj = (o, p, E) => Array.isArray(o) ? o.length < 2 ? void E.push(`${p}: a list needs 2-6 things`) : list(o, V.obj, p, E) : V.obj.has(o) || void E.push(`${p}: "${String(o).slice(0, 20)}" not in vocabulary`);
function vScope(s, p, E) {
  for (const [k, set, max] of [['who', V.who, 6], ['is', V.is, 2], ['to', V.to, 4], ['at', V.at, 6]]) if (k in s) list(s[k], set, `${p}.${k}`, E, max);
  if ('obj' in s) vObj(s.obj, `${p}.obj`, E);
  if ('that' in s && !V.that.has(s.that)) E.push(`${p}.that`);
  if ('when' in s) vWhen(s.when, `${p}.when`, E);
  if ('if' in s) vIf(s.if, `${p}.if`, E);
  if ('after' in s) vAfter(s.after, `${p}.after`, E);
}
function vPen(x, p, E) {
  if (!keys(x, PEN, p, E)) return;
  if (!V.pen.has(x.kind)) return void E.push(`${p}.kind`);
  if ('n' in x && !int(x.n, 1, 999)) E.push(`${p}.n`);
  if ('unit' in x && !(x.kind === 'fine' && words('coin sixpence pct item').has(x.unit))) E.push(`${p}.unit: coin, sixpence, pct or item, for a fine`);
  if (x.kind === 'fine' && !('n' in x)) E.push(`${p}.n: a fine needs an amount`);
  if ((x.unit === 'item') !== ('good' in x)) E.push(`${p}: a fine in goods needs both item and good`);
  if ('good' in x && !V.obj.has(x.good)) E.push(`${p}.good`);
  if ('to' in x && !(typeof x.to === 'string' && V.to.has(x.to) && (x.kind === 'fine' || x.kind === 'seize' || x.kind === 'labour' && (x.to === 'victim' || x.to === 'town')))) E.push(`${p}.to: who receives a fine or seized goods, or "victim" for labour`);
}
const OK_IN = { coin: 'sell buy swap rent raise hire pay lend own hoard gamble carry earn give', pct: 'lend', hour: 'work open noise patrol sleep', person: 'gather enter hire live attend loiter help', day: 'pay borrow lend evict return live' };
for (const k of Object.keys(OK_IN)) OK_IN[k] = words(OK_IN[k]); OK_IN.sixpence = OK_IN.coin;

export function validateRule(r, p = 'rule') {
  const E = []; if (!keys(r, RULE, p, E)) return E;
  if (!V.do.has(r.do)) E.push(`${p}.do: missing or unknown`);
  if ('act' in r && !V.act.has(r.act)) E.push(`${p}.act: "${String(r.act).slice(0, 20)}" not in vocabulary`);
  vScope(r, p, E);
  if ('for' in r && !V.obj.has(r.for)) E.push(`${p}.for`);
  if ('about' in r && !(V.act.has(r.about) || V.who.has(r.about) || V.obj.has(r.about) || V.is.has(r.about))) E.push(`${p}.about`);
  if ('unless' in r) {
    if (!Array.isArray(r.unless) || !r.unless.length || r.unless.length > 4) E.push(`${p}.unless: needs 1-4 exceptions`);
    else r.unless.forEach((s, i) => { const q = `${p}.unless[${i}]`; if (keys(s, SCOPE, q, E)) { if (!Object.keys(s).length) E.push(`${q}: empty, would cancel the law`); vScope(s, q, E); } });
  }
  const a = r.amt, u = a?.unit, d = r.do;
  if ('amt' in r && keys(a, AMT, `${p}.amt`, E)) {
    const top = u === 'pct' && ('of' in a) ? 1000 : LIM[u];
    if (!V.unit.has(u)) E.push(`${p}.amt.unit`); else if (!int(a.n, 0, top)) E.push(`${p}.amt.n: whole number 0-${top}`);
    if ('per' in a && !V.per.has(a.per)) E.push(`${p}.amt.per`);
    if ('each' in a && !V.each.has(a.each)) E.push(`${p}.amt.each`);
    if ('of' in a && !V.of.has(a.of)) E.push(`${p}.amt.of`);
    if ('good' in a && !V.obj.has(a.good)) E.push(`${p}.amt.good`);
  }
  if ('pen' in r) { if (Array.isArray(r.pen)) { if (r.pen.length < 2 || r.pen.length > 3) E.push(`${p}.pen: a ladder has 2 or 3 steps`); r.pen.forEach((x, i) => vPen(x, `${p}.pen[${i}]`, E)); } else vPen(r.pen, `${p}.pen`, E); }
  if ('reward' in r) {
    const w = r.reward; if (!isObj(w)) { if (!int(w, 1, 999)) E.push(`${p}.reward`); }
    else { keys(w, REWARD, `${p}.reward`, E); if (!words('coin sixpence pct item').has(w.unit) || !int(w.n, 1, w.unit === 'pct' ? 100 : 999)) E.push(`${p}.reward`); if ((w.unit === 'item') !== ('good' in w) || 'good' in w && !V.obj.has(w.good)) E.push(`${p}.reward.good`); }
  }
  if ('weeks' in r && !int(r.weeks, 1, 52)) E.push(`${p}.weeks`);
  if ('words' in r !== (r.act === 'custom')) E.push(`${p}.words: goes with the custom action, and only there`);
  else if ('words' in r && !habitOk(r.words)) E.push(`${p}.words: up to 8 plain words for something people can be seen to do`);
  if (E.length) return E;

  // Meaning: each kind of law needs the parts the engine will use.
  const need = (ok, msg) => ok || E.push(`${p}: ${msg}`), O = objs(r), A = r.act ? ACT[r.act] : null, money = u === 'coin' || u === 'sixpence', gift = u === 'item' && !!a.good;
  if (A) {
    if (A.goods === 'n') need(O.length || r.that, `"${r.act}" needs a thing`);
    if (A.goods === '-') need(!O.length, `"${r.act}" takes no thing`);
    if (A.takes) for (const o of O) need(A.takes.has(o), `cannot "${r.act}" ${o}`);
    if (r.to) need(DIRECTED.has(r.act) || d === 'tax', `"${r.act}" is not done to anybody`);
    if (r.about) need(r.act === 'report', 'only a report is about something');
  } else { need(!r.about, 'about needs report'); need(!r.to || d === 'tax' || d === 'award', 'to needs an action'); }
  for (const s of r.unless ?? []) if (idle(s, r)) need(false, `an exception for ${objs(s).join()}, which this law does not cover`);
  if (r.to && !['tax', 'award'].includes(d)) need(!r.to.some(t => has(TOWARDS, t)), 'finder, victim, informer and town only receive fines, taxes and awards');
  if (r.for) need(['sell', 'rent', 'pay', 'swap'].includes(r.act) && ['ban', 'require'].includes(d), 'only selling, letting and wages have a form of payment');
  if (r.who?.includes('neighbour')) need(r.after && !r.after.none, 'neighbours of what? It needs an event');
  if (a?.of) { need(u === 'pct' || (['now', 'usual', 'last'].includes(a.of) && ['coin', 'sixpence', 'item', 'hour'].includes(u)), 'that figure can only be compared in percent'); need(['cap', 'floor', 'require', 'ration'].includes(d), 'only a limit can be set against another figure');
    if (a.of === 'cost') need(PRICE.has(r.act), 'cost is compared with a price'); }
  if (a?.good) need(u === 'item' ? ['bounty', 'subsidise', 'tax'].includes(d) : u === 'pct' && d === 'tax', 'payment in goods needs a bounty, subsidy or tax');
  if (a?.of && u === 'item') need(O.length || r.that, 'a number of what?');
  if (a?.each) need(['cap', 'floor', 'require', 'ration', 'tax', 'subsidise'].includes(d), 'a share for each household or street needs a limit, a tax or a gift');
  if ('ban require schedule license tax bounty cap floor first'.split(' ').includes(d)) need(r.act, `${d} needs an action`);
  if (d === 'ban') need(!a, 'a ban has no amount; use cap, or a condition');
  if (d === 'require') { need(!a || u !== 'pct' || a.of, 'percent of what?'); if (a && !a.of && u !== 'time' && u !== 'hour') need(u === 'item' ? O.length || r.that : OK_IN[u]?.has(r.act), `cannot require "${r.act}" in ${u}s`); }
  if (d === 'schedule') { need(r.when, 'schedule needs a time'); need(!a, 'schedule has no amount'); }
  if (d === 'license') need(!a || money, 'a licence fee is in coins');
  if (d === 'tax') { need(a && (money || u === 'pct' || gift), 'tax needs coins, percent or goods'); need(a?.n > 0, 'tax above 0'); }
  if (d === 'subsidise') { need(a && ['coin', 'sixpence', 'pct', 'item'].includes(u), 'subsidy needs coins, percent or items'); need(a?.n > 0, 'subsidy above 0'); if (u === 'item') need(O.length || a.good, 'a gift of goods needs the goods'); }
  if (d === 'bounty') need((money || gift) && a.n > 0, 'a bounty is in coins or goods');
  if (d === 'cap' || d === 'floor') {
    need(a, `${d} needs an amount`);
    if (a) {
      if (!r.act) ; else if (u === 'pct' && a.of) need(PRICE.has(r.act) || WAGE.has(r.act) || HOLD.has(r.act) || HOURS.has(r.act) || ACT[r.act].goods !== '-', `nothing to measure in "${r.act}"`);
      else if (u !== 'time') need(OK_IN[u] ? OK_IN[u].has(r.act) : O.length || r.that, `cannot ${d} "${r.act}" in ${u}s`);
      if (money && ['own', 'hoard', 'carry', 'lend'].includes(r.act)) need(O.every(o => o === 'coin'), `coins cannot measure "${r.act} ${O}"`);
    }
    if (d === 'floor') need(a?.n > 0 || a?.of, 'a minimum of nothing does nothing');
  }
  if (d === 'ration') { need(O.length && !r.act, 'ration needs a thing and no action'); need(u === 'item' && a.per && a.per !== 'item' && a.per !== 'sale', 'ration needs items per day, week or month'); }
  if (d === 'award') { need(O.length && r.that && !r.act && !a, 'an award needs a thing in some state, and no action'); need(r.to?.length === 1, 'an award goes to one place or person'); }
  if (d === 'first') { need(r.who || r.is, 'who goes first?'); need(!a && ['buy', 'pay', 'hire', 'enter', 'sell', 'rent'].includes(r.act), 'first in line for buying, wages, work or a room'); }
  return E;
}

/** An exception for things this law never touches: "children may not work, except hens". It would be read out, and do nothing. */
const idle = (s, r) => { const O = objs(r), S = objs(s); return S.length > 0 && (!!r.act && ACT[r.act].goods === '-' || O.length > 0 && !S.some(x => wide(x).some(y => O.some(o => wide(o).includes(y))))); };
const PLURAL = { coins: 'coin', shilling: 'coin', shillings: 'coin', items: 'item', hours: 'hour', people: 'person', persons: 'person', times: 'time', days: 'day', percent: 'pct', '%': 'pct' };
/** Version 1 rules, and the slips readers make, in version 2 words: one word where a list is wanted, a plural unit, an empty key. */
export function upgrade(r0) {
  const r = structuredClone(r0); if (!isObj(r)) return r;
  for (const k of Object.keys(r)) if (r[k] === null || r[k] === '' || Array.isArray(r[k]) && !r[k].length) delete r[k];
  if (isObj(r.unless)) r.unless = [r.unless];
  for (const s of [r, ...(Array.isArray(r.unless) ? r.unless : [])]) if (isObj(s)) { for (const k of ['who', 'is', 'to', 'at']) if (typeof s[k] === 'string') s[k] = [s[k]]; if (isObj(s.if)) s.if = [s.if]; if (isObj(s.when) && typeof s.when.days === 'string') s.when.days = [s.when.days]; }
  for (const x of [r.amt, r.reward, ...[].concat(r.pen ?? [])]) if (isObj(x)) { if (has(PLURAL, x.unit)) x.unit = PLURAL[x.unit]; if (Array.isArray(x.to) && x.to.length === 1) x.to = x.to[0]; }
  if (r.act === 'fire') { r.act = 'dismiss'; delete r.obj; }
  if (r.do === 'require' && isObj(r.amt) && r.amt.unit === 'item' && !r.amt.of && !r.amt.good && r.obj === undefined && !r.that) r.amt.unit = 'time';       // "one meeting a week"
  if (Array.isArray(r.obj) && r.obj.length === 1) r.obj = r.obj[0];
  if (Array.isArray(r.pen) && r.pen.length === 1) r.pen = r.pen[0];
  return r;
}

// ---- a whole reply, from live Claude or a local reader: the same gate for both ---------------------
const REPLY = words('read rules changes offers lost say'), OFFER = words('rules changes lost'), plainText = (s, n) => typeof s === 'string' && s.length > 0 && s.length <= n && !/[\u0000-\u001f<>]/.test(s);
export function validateReply(raw) {
  let r = raw;
  if (typeof raw === 'string') { if (raw.length > 8000) return { ok: false, errors: ['reply too long'] }; try { r = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { return { ok: false, errors: ['not JSON'] }; } }
  const E = []; if (!keys(r, REPLY, 'reply', E)) return { ok: false, errors: E };
  if (!['exact', 'nearest', 'wish', 'decline'].includes(r.read)) E.push('read: exact, nearest, wish or decline');
  const body = (x, p, some) => {
    const rules = x.rules ?? [], ch = x.changes ?? [];
    if (!Array.isArray(rules) || rules.length > 4) E.push(`${p}rules: 0-4 entries`); else rules.forEach((y, i) => E.push(...validateRule(y, `${p}rules[${i}]`)));
    if (!Array.isArray(ch) || ch.length > 2) E.push(`${p}changes: 0-2 entries`); else ch.forEach((y, i) => E.push(...validateChange(y, `${p}changes[${i}]`)));
    if (!!((rules.length || 0) + (ch.length || 0)) !== some) E.push(`${p}rules: ${some ? 'needs a rule or a change' : 'must be empty'}`);
    if ('lost' in x && !(Array.isArray(x.lost) && x.lost.length <= 4 && x.lost.every(s => plainText(s, 120)))) E.push(`${p}lost: up to 4 short plain strings`);
  };
  body(r, '', r.read === 'exact' || r.read === 'nearest');
  const o = r.offers ?? [];
  if (!Array.isArray(o) || o.length > 3) E.push('offers: up to 3');
  else o.forEach((x, i) => { if (keys(x, OFFER, `offers[${i}]`, E)) { body(x, `offers[${i}].`, true); if (!x.lost?.length) E.push(`offers[${i}].lost: say what is lost`); } });
  if (r.read === 'wish' && !(o.length >= 2)) E.push('offers: a wish needs 2 or 3');
  if (r.read === 'nearest' && !r.lost?.length) E.push('lost: nearest must say what was dropped');
  if ('say' in r && !plainText(r.say, 240)) E.push('say: a short plain string');
  return E.length ? { ok: false, errors: E } : { ok: true, value: r, warnings: clashes(r.rules ?? []) };
}

// ---- does the engine know how? ----------------------------------------------------------------------
const wide = o => WIDE[o] ? [o, ...WIDE[o], ...WIDE[o].flatMap(x => WIDE[x] ?? [])] : [o];
/** Engine features this rule uses, beyond what lab/economy does today. Empty means it runs now. */
export function needs(r) {
  const N = new Set(), add = (...x) => x.forEach(y => y && N.add(y)), act = a => { if (a) add(...ACT[a].need); };
  const who = l => { for (const w of l ?? []) if (WHO[w]?.trade?.[0] === '!') { const f = WHO[w].trade.slice(1); if (w !== 'guard') add(f); } else if (has(STATE, w) && w !== 'idle') add('state'); };
  const scope = (s, ex) => {
    who(s.who); if (s.is?.some(x => x !== 'idle')) add('state'); if (s.to) { add(r.act === 'help' ? 'help' : 'other'); who(s.to); }
    if (s.at) { if (s.at.length > 1 || (s.at[0] !== 'market' && s.at[0] !== 'hill' && s.at[0] !== 'docks' && s.at[0] !== 'home' && s.at[0] !== 'town')) add('scope'); if (s.at.some(x => STREETS.has(x))) add('streets'); }
    if (s.when?.season || s.when?.weather) add('weather'); if (ex && (s.obj || s.when || s.at || s.that)) add('scope');
    if (s.that) add(THAT[s.that].need); if (s.after) { add('after'); if (s.after.near) add('streets'); add(EVENT[s.after.ev]?.need); if (has(ACT, s.after.ev)) act(s.after.ev); }
    for (const c of s.if ?? []) if (c.k === 'price' || c.k === 'stock' || c.k === 'qty' || c.k === 'hours' || c.k === 'owns') add('gauge'); else if (c.k === 'age') add('age'); else if (c.k === 'kept') add('stored');
  };
  scope(r); act(r.act); r.unless?.forEach(s => scope(s, true)); if ((r.unless?.length ?? 0) > 1) add('scope');
  const a = r.amt, pens = [].concat(r.pen ?? []);
  if (a?.of) add(a.of === 'cost' || a.of === 'wage' ? 'cost' : 'relative'); if (a?.good || r.for) add('kind'); if (a?.each && a.each !== 'person') add('each');
  const solid = objs(r).some(o => ['house', 'shop', 'boat', 'street', 'land', 'roof'].includes(o));
  if (HOLD.has(r.act) && solid) add('property'); if (r.do === 'subsidise' && a?.unit === 'item') add('kind'); if ([r, ...(r.unless ?? [])].some(s => s.when?.days?.some(x => x === 'festival' || x === 'market_day' || x === 'holy_day'))) add('scope');
  if ((r.do === 'require' || r.do === 'floor' && !(a.unit === 'coin' || a.unit === 'sixpence' || PRICE.has(r.act) || WAGE.has(r.act) || a.unit === 'day')) && r.act !== 'own' && r.act !== 'hoard' && r.act !== 'pay') add('duty');
  if (r.do === 'cap' && (a.unit === 'item' && !HOLD.has(r.act) && r.act !== 'buy' || a.unit === 'hour' || a.of && !PRICE.has(r.act) && !WAGE.has(r.act) && !HOLD.has(r.act))) add('gauge');
  if (a?.unit === 'day') add('delay'); if (a?.unit === 'time') add('ladder'); if (a?.unit === 'person' && r.act !== 'live') add('be');
  if (r.act === 'pay' && r.do !== 'require' && a && a.unit !== 'day') N.delete('wages');                      // a plain wage floor runs today
  if (pens.length > 1) add('ladder'); if (pens.some(x => x.kind !== 'fine' && x.kind !== 'warn')) add('sentence'); if (pens.some(x => x.to) || r.reward && r.act !== 'report' || (r.do === 'tax' && r.to)) add('purse');
  if (pens.some(x => x.unit === 'item') || r.reward?.good) add('kind'); if (r.about) add('other'); if (r.do === 'first') add('order'); if (r.do === 'award') add('purse');
  return [...N];
}
/** Things the rule names that the town has none of. Such a law is legal, and does nothing until somebody invents them. */
export const absent = r => [...new Set([...objs(r), ...(r.unless ?? []).flatMap(objs)])].filter(o => OBJ[o]?.goods?.length === 0);

// ---- two clauses that cannot both be obeyed --------------------------------------------------------
const hoursIn = h => { const s = new Set(); if (!h) { for (let i = 0; i < 24; i++) s.add(i); return s; } for (let i = h[0]; i !== h[1]; i = (i + 1) % 24) s.add(i); return s; };
const DAYS = { weekend: ['sat', 'sun'], weekday: ['mon', 'tue', 'wed', 'thu', 'fri'], market_day: ['sat'], holy_day: ['sun'] }, daysIn = d => new Set(d ? d.flatMap(x => DAYS[x] ?? [x]) : [...'mon tue wed thu fri sat sun'.split(' '), 'festival']);
const all = (A, B) => [...A].every(x => B.has(x)), any = (A, B) => [...A].some(x => B.has(x)), J = JSON.stringify;
const everybody = s => !s.who || s.who.includes('everyone') || s.who.includes('household'), everywhere = s => !s.at || s.at.includes('town');
const things = s => new Set(objs(s).flatMap(wide));
/** Everything b touches, a touches too. */
function covers(a, b) {
  return (everybody(a) || !everybody(b) && b.who.every(x => a.who.includes(x))) && (a.is ?? []).every(x => b.is?.includes(x)) && (everywhere(a) || !everywhere(b) && b.at.every(x => a.at.includes(x)))
    && (!a.obj || !!b.obj && all(things(b), things(a))) && (!a.that || a.that === b.that) && (!a.when || all(hoursIn(b.when?.hours), hoursIn(a.when.hours)) && all(daysIn(b.when?.days), daysIn(a.when.days)) && (!a.when.season || a.when.season === b.when?.season) && (!a.when.weather || a.when.weather === b.when?.weather))
    && (!a.to || J(a.to) === J(b.to)) && (!a.if || J(a.if) === J(b.if)) && (!a.after || J(a.after) === J(b.after)) && (!a.for || a.for === b.for);
}
/** Is there anything both touch? */
function meets(a, b) {
  return (everybody(a) || everybody(b) || a.who.some(x => b.who.includes(x))) && (everywhere(a) || everywhere(b) || a.at.some(x => b.at.includes(x))) && (!a.obj || !b.obj || any(things(a), things(b)))
    && any(hoursIn(a.when?.hours), hoursIn(b.when?.hours)) && any(daysIn(a.when?.days), daysIn(b.when?.days)) && (!a.when?.season || !b.when?.season || a.when.season === b.when.season) && (!a.when?.weather || !b.when?.weather || a.when.weather === b.when.weather)
    && (!a.to || !b.to || a.to.some(x => b.to.includes(x))) && (!a.that || !b.that || a.that === b.that) && !(a.if && b.if && J(a.if) !== J(b.if)) && !(a.after && b.after && J(a.after) !== J(b.after)) && (!a.for || !b.for || a.for === b.for);
}
const freed = (a, b) => (a.unless ?? []).some(s => covers(s, b)), STEADY = words('open work own hoard enter loiter attend'), prohibits = r => r.do === 'ban' || r.do === 'cap' && r.amt.n === 0 && !r.amt.of;
export const THERE = words('enter loiter attend');
/** No way is left to do what `must` asks, for somebody, without breaking `not`. */
function forbids(not, must) {
  if (not.act !== must.act && !(THERE.has(not.act) && THERE.has(must.act) && not.at) || not.words !== must.words || not.amt?.unit === 'coin' || !meets(not, must) || freed(not, must)) return false;
  if ((not.unless ?? []).some(s => (s.who || s.is) && covers({ who: s.who, is: s.is }, must))) return false;
  const place = { at: not.at, when: not.when, obj: not.obj, to: not.to, that: not.that, for: not.for }, asked = { at: must.at, when: must.when, obj: must.obj, to: must.to, that: must.that, for: must.for };
  if ((not.unless ?? []).some(s => !s.who && !s.is && meets(s, asked))) return false;                          // an exception leaves a way
  return covers(place, asked) || STEADY.has(must.act) && !!must.when && !!must.when.hours && meets(place, asked) && covers({ obj: not.obj }, { obj: must.obj });
}
/** [{ a, b, kind, text }]: 'both' cannot both be obeyed, 'pays' pays for what another forbids, 'same' repeats. Numbers are places in the list, from 0. */
export function clashList(rules) {
  const R = rules.map(canon), out = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j], put = (kind, text) => out.push({ a: i, b: j, kind, text: text(`${i + 1}`, `${j + 1}`) }), swap = f => f(a, b) || f(b, a);
    if (J(a) === J(b)) put('same', (x, y) => `clauses ${x} and ${y} say the same thing`);
    else if (swap((x, y) => prohibits(x) && (y.do === 'require' || y.do === 'floor' && y.amt.unit !== 'coin') && forbids(x, y))) put('both', (x, y) => `clauses ${x} and ${y} cannot both be obeyed`);
    else if (swap((x, y) => x.do === 'cap' && (y.do === 'floor' || y.do === 'require') && y.amt && x.act === y.act && x.amt.unit === y.amt.unit && x.amt.of === y.amt.of && x.amt.per === y.amt.per && x.amt.each === y.amt.each && x.amt.n < y.amt.n && meets(x, y) && !freed(x, y) && !freed(y, x))) put('both', (x, y) => `clauses ${x} and ${y} cannot both be obeyed`);
    else if (swap((x, y) => prohibits(x) && (y.do === 'bounty' || y.do === 'subsidise' && y.act) && x.act === y.act && covers(x, y) && !freed(x, y))) put('pays', (x, y) => `clauses ${x} and ${y} forbid and reward the same thing`);
  }
  return out;
}
export const clashes = rules => clashList(rules).map(c => c.text);

// ---- shorthand, for libraries and tests: "cap rent house amt=110%@now un.who=widow pen=warn,fine:6>victim"
const U = { c: 'coin', s: 'sixpence', '%': 'pct', i: 'item', h: 'hour', p: 'person', t: 'time', d: 'day' }, OPS = { '>=': 'gte', '<=': 'lte', '>': 'gt', '<': 'lt' }, star = x => x === '*' ? '*' : +x, one = l => l.length > 1 ? l : l[0];
const amtOf = v => { const m = v.match(/^(\d+|\*)([c%ihpstd])(?:\/(\w+))?(?:@(\w+))?(?:~(\w+))?(?:#(\w+))?$/); if (!m) throw new Error(`amount ${v}`); return { n: star(m[1]), unit: U[m[2]], ...(m[3] && { per: m[3] }), ...(m[4] && { of: m[4] }), ...(m[5] && { good: m[5] }), ...(m[6] && { each: m[6] }) }; };
const penOf = v => { const m = v.match(/^(\w+)(?::(\d+|\*)([cs%i])?(?:~(\w+))?)?(?:>(\w+))?$/); if (!m) throw new Error(`penalty ${v}`); return { kind: m[1], ...(m[2] && { n: star(m[2]) }), ...(m[3] && m[3] !== 'c' && { unit: U[m[3]] }), ...(m[4] && { good: m[4] }), ...(m[5] && { to: m[5] }) }; };
const afterOf = v => { const m = v.match(/^(!)?(\w+)(?::(\w+))?(?:\/(\d+))?(?:@(self|anyone|street))?$/); if (!m) throw new Error(`event ${v}`); return { ev: m[2], ...(m[3] && { obj: m[3] }), ...(m[4] && { days: +m[4] }), ...(m[5] === 'street' ? { near: 'street' } : m[5] && { by: m[5] }), ...(m[1] && { none: true }) }; };
function scopeKey(s, k, v) {
  const l = v.split(',');
  if (['who', 'at', 'is', 'to'].includes(k)) s[k] = l; else if (k === 'obj') s.obj = one(l); else if (k === 'that') s.that = v; else if (k === 'aft') s.after = afterOf(v);
  else if (k === 'h') (s.when ??= {}).hours = v.split('-').map(star); else if (k === 'd') (s.when ??= {}).days = l; else if (k === 's') (s.when ??= {}).season = v; else if (k === 'w') (s.when ??= {}).weather = v;
  else if (k === 'if') s.if = l.map(c => { if (c === 'licensed') return { k: c }; const m = c.match(/^(\w+?)(?::(\w+))?(?:(>=|<=|>|<)(\d+)(?:@(\w+))?(?:\/(\w+))?)?$/); if (!m) throw new Error(`condition ${c}`); return { k: m[1], ...(m[2] && { obj: m[2] }), ...(m[3] && { op: OPS[m[3]], n: +m[4] }), ...(m[5] && { of: m[5] }), ...(m[6] && { per: m[6] }) }; });
  else throw new Error(`shorthand key ${k}`);
}
export function fromShort(line) {
  return line.split(';').map(part => {
    const [d, ...t] = part.trim().match(/\w+="[^"]*"|\S+/g), r = { do: d }, pos = d === 'award' ? ['obj'] : ['act', 'obj'];
    for (const x of t) {
      const i = x.indexOf('='); if (i < 0) { const k = pos.shift(); if (x !== '-') r[k] = k === 'obj' ? one(x.split(',')) : x; continue; }
      const k = x.slice(0, i), v = x.slice(i + 1);
      if (k === 'amt') r.amt = amtOf(v); else if (k === 'pen') r.pen = one(v.split(',').map(penOf)); else if (k === 'rew') { if (/^\d+$/.test(v)) r.reward = +v; else { const { n, unit, good } = amtOf(v); r.reward = { n, unit, ...(good && { good }) }; } }
      else if (k === 'exp') r.weeks = +v; else if (k === 'for' || k === 'about') r[k] = v; else if (k === 'words') r.words = v.replace(/^"|"$/g, '');
      else if (k.startsWith('un.')) { const s = {}; for (const y of (k.slice(3) + '=' + v).split('&')) scopeKey(s, y.slice(0, y.indexOf('=')), y.slice(y.indexOf('=') + 1)); (r.unless ??= []).push(s); } else scopeKey(r, k, v);
    }
    return upgrade(r);
  });
}

// ---- canonical form, so that two spellings of the same law compare equal ----------------------------
export function canon(r0) {
  const r = upgrade(r0), drop = f => { r.if = r.if.filter(c => c !== f); if (!r.if.length) delete r.if; }, thing = objs(r)[0];
  if (r.do === 'schedule') { r.do = 'ban'; (r.unless ??= []).push({ when: r.when }); delete r.when; }
  if (r.do === 'license') { r.do = 'ban'; (r.unless ??= []).push({ if: [{ k: 'licensed' }] }); if (r.amt) r.fee = r.amt.unit === 'sixpence' ? r.amt.n / 2 : r.amt.n; delete r.amt; }
  if (r.do === 'ban' && r.act === 'raise' && !r.after) { r.do = 'cap'; r.act = ['house', 'shop', 'boat', 'land'].includes(thing) ? 'rent' : 'sell'; r.amt = { n: 100, unit: 'pct', of: 'now' }; }
  if (r.do === 'ban' && r.if) {
    const f = (k, o) => r.if.find(c => c.k === k && c.op?.[0] === o && !c.obj && !c.of && !c.per), p = f('price', 'g'), q = f('qty', 'g'), l = f('price', 'l'), deal = ['sell', 'buy', 'rent'].includes(r.act);
    if (p && deal) { r.do = 'cap'; r.amt = { n: p.n - (p.op === 'gte'), unit: 'coin' }; drop(p); } else if (l && deal) { r.do = 'floor'; r.amt = { n: l.n + (l.op === 'lte'), unit: 'coin' }; drop(l); }
    else if (q) { r.do = 'cap'; r.amt = { n: q.n - (q.op === 'gte'), unit: r.act === 'gather' ? 'person' : 'item' }; drop(q); }
  }
  const a = r.amt;
  if (a?.unit === 'sixpence' && a.n !== '*' && a.n % 2 === 0) { a.n /= 2; a.unit = 'coin'; }
  if (a && ['now', 'usual', 'last'].includes(a.of) && a.n === 0 && a.unit !== 'pct') { a.n = 100; a.unit = 'pct'; }                                  // "no more than now" either way
  if (r.act === 'hire' && a?.unit === 'coin') r.act = 'pay';
  if ((r.do === 'cap' || r.do === 'floor') && r.act === 'buy' && a.unit === 'coin') r.act = 'sell';            // one price, two sides
  if (r.do === 'cap' && r.obj && ['buy', 'own'].includes(r.act) && a.unit === 'item' && !a.of && ['day', 'week', 'month'].includes(a.per)) { r.do = 'ration'; delete r.act; }
  if (r.do === 'tax' && r.act === 'buy' && !r.who) r.act = 'sell';
  if (r.act === 'fish' && r.obj === 'fish' || r.act === 'moor' && r.obj === 'boat') delete r.obj;
  for (const [x, w] of [['moor', 'docks'], ['moor', 'harbour'], ['clean', 'street']]) if (r.act === x && r.at?.join() === w && (x === 'moor' || r.obj === 'street')) delete r.at;
  if (r.do === 'ban' && r.unless) { const i = r.unless.findIndex(s => Object.keys(s).join() === 'when' && Object.keys(s.when).join() === 'hours'); if (i >= 0 && !r.when) { const [x, y] = r.unless[i].when.hours; r.when = { hours: [y, x] }; r.unless.splice(i, 1); if (!r.unless.length) delete r.unless; } }
  if (r.who?.includes('unemployed') && r.who.length === 1) { delete r.who; r.is = [...new Set([...(r.is ?? []), 'idle'])]; }
  if (r.who?.length === 1 && r.who[0] === 'everyone') delete r.who; if (r.at?.length === 1 && r.at[0] === 'town') delete r.at;
  if (isObj(r.reward) && r.reward.unit === 'coin') r.reward = r.reward.n;
  for (const s of [r, ...(r.unless ?? [])]) { for (const k of ['who', 'at', 'is', 'to']) s[k]?.sort(); if (Array.isArray(s.obj)) s.obj.sort(); s.when?.days?.sort(); }
  r.unless?.sort((x, y) => J(x) < J(y) ? -1 : 1); const o = {}; for (const k of Object.keys(r).sort()) o[k] = r[k]; return o;
}
const eq = (a, b) => b === '*' || a === b || (isObj(a) && isObj(b) || Array.isArray(a) && Array.isArray(b)) && Object.keys(b).every(k => eq(a[k], b[k])) && Object.keys(a).every(k => k in b || k === 'per');
export const sameRule = (got, want) => eq(canon(got), canon(want));
export const sameLaw = (got, want) => got.length === want.length && want.every(w => got.some(g => sameRule(g, w)));

// ---- "How the clerk read it": written by code from the rule, never by a model, so it cannot lie ----
const and = (l, w = 'and') => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${w} ${l.at(-1)}`, NUM = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '), num = n => n <= 12 ? NUM[n] : `${n}`, cap1 = s => s[0].toUpperCase() + s.slice(1);
const count = (n, w, ws = `${w}s`) => `${num(n)} ${n === 1 ? w : ws}`, ORD = ['First', 'Second', 'Third'], hr = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${num(h)} in the morning` : h < 18 ? `${num(h - 12)} in the afternoon` : h < 21 ? `${num(h - 12)} in the evening` : `${num(h - 12)} at night`;
/** One engine coin is sixpence and one typed coin is a shilling. */
const money = (n, u) => u !== 'sixpence' ? count(n, 'shilling') : n % 2 === 0 ? count(n / 2, 'shilling') : n === 1 ? 'sixpence' : `${count((n - 1) / 2, 'shilling')} and sixpence`;
const qty = (n, o) => count(n, ...OBJ[o].unit), many = (l, w) => and([].concat(l).map(o => OBJ[o].many), w);
const PART = { 10: 'a tenth of', 20: 'a fifth of', 25: 'a quarter of', 33: 'a third of', 50: 'half', 67: 'two thirds of', 75: 'three quarters of', 90: 'nine tenths of', 100: '', 105: 'a twentieth above', 110: 'a tenth above', 120: 'a fifth above', 125: 'a quarter above', 150: 'one and a half times', 200: 'double', 300: 'three times', 400: 'four times', 1000: 'ten times' };
const part = n => PART[n] ?? `${n} percent of`, places = l => l.length === 1 ? PLACE[l[0]].say : and(l.map(x => PLACE[x].say), 'or');
function people(s, all = 'everyone') {
  const w = s.who && !s.who.includes('everyone') ? and(s.who.map(x => WHO[x].many)) : '', st = (s.is ?? []).map(x => STATE[x].many).join(' and ');
  return w ? w + (st && ` ${st}`) : st ? `people ${st}` : all;
}
const toward = l => and(l.map(t => TOWARDS[t] ?? (has(STATE, t) ? `people ${STATE[t].many}` : has(WHO, t) ? WHO[t].many : `the ${PLACE[t].say.replace(/^\w+ (the )?/, '')}`)), 'or');
function timeOf(w) {
  const o = []; if (w.hours) o.push(`from ${hr(w.hours[0])} to ${hr(w.hours[1])}`); if (w.days) o.push(`on ${and(w.days.map(d => DAY[d]))}`);
  if (w.season) o.push(`in ${w.season}`); if (w.weather) o.push(w.weather === 'fog' || w.weather === 'heat' ? `in ${w.weather}` : `when there is ${w.weather === 'storm' ? 'a storm' : w.weather}`); return o.join(' ');
}
const MORE = { gt: 'more than', gte: 'at least', lt: 'less than', lte: 'at most' }, FEWER = { gt: 'more than', gte: 'at least', lt: 'fewer than', lte: 'at most' };
const NONE = c => c.op === 'lte' && c.n === 0 || c.op === 'lt' && c.n <= 1;
/** With two sides in a law, "they" could be either. A condition is always about the one who acts, so say who that is. */
const ACTOR = { sell: 'seller', rent: 'landlord', raise: 'landlord', evict: 'landlord', pay: 'employer', hire: 'employer', dismiss: 'employer', buy: 'buyer', lend: 'lender', give: 'giver', borrow: 'borrower' }, ONE = { own: 'owns', have: 'has', are: 'is' };
const actor = (t, r) => r && r.to && r.act ? t.replace(/^if they (own|have|are)\b/, (_, v) => `if the ${ACTOR[r.act] ?? 'one who does it'} ${ONE[v]}`) : t;
function condOf(c, act, free) {
  const o = c.obj && OBJ[c.obj], rel = c.of && `${MORE[c.op]} ${part(c.n)} ${c.of === 'now' ? 'today’s' : 'the usual'}`.replace('  ', ' ');
  switch (c.k) {
    case 'licensed': return 'with a licence'; case 'owns': return `if they own ${!c.op ? o.many : NONE(c) ? `no ${o.many}` : `${FEWER[c.op]} ${qty(c.n, c.obj)}`}`;
    case 'price': return `while ${o ? o.many : 'the price'} ${o ? 'costs' : 'is'} ${rel ? `${rel} price` : `${MORE[c.op]} ${money(c.n)}`}`; case 'stock': return `while the town holds ${rel ? `${rel} stock of ${o.many}` : NONE(c) ? `no ${o.many}` : `${FEWER[c.op]} ${qty(c.n, c.obj)}`}`;
    case 'wealth': return `if they have ${MORE[c.op]} ${money(c.n)}`; case 'age': return { gt: `if they are over ${c.n}`, gte: `if they are ${c.n} or older`, lt: `if they are under ${c.n}`, lte: `if they are ${c.n} or younger` }[c.op];
    case 'kept': return `once it is ${{ gt: 'more than', gte: 'at least', lt: 'less than', lte: 'at most' }[c.op]} ${count(c.n, 'day')} old`; case 'hours': return `if they have worked ${MORE[c.op]} ${count(c.n, 'hour')}`;
    default: { const t = c.per ? ` in a ${c.per}` : ''; const n = c.n - (c.op === 'gte' || c.op === 'lt'); return c.op[0] === 'g' ? n > 0 ? `beyond the first ${num(n)}${t}` : c.per ? `at any time in the ${c.per}` : '' : n < 1 ? 'before the first' : free ? `the first ${num(n)}${t}` : `up to ${num(n)}${t}`; }
  }
}
function afterText(a) {
  const n = a.days ? count(a.days, 'day') : '', span = a.days === 1 ? 'day' : n, o = a.obj ? ` ${OBJ[a.obj].many}` : '', where = a.near ? ' in their street' : '';
  if (has(EVENT, a.ev)) return a.none ? `if there has been no ${EVENT[a.ev].say.replace(/^an? /, '')}${where}${n && ` for ${n}`}` : `${n ? `for ${n} ` : ''}after ${EVENT[a.ev].say}${where}`;
  const me = (a.by ?? 'self') === 'self', d = fit(ACT[a.ev].ing, o); return a.none ? `${me ? 'without' : 'if nobody has been'} ${d}${me ? ' first' : ''}${n && `${me ? ',' : ''} in the last ${span}`}` : `${n ? `within ${n} of` : 'after'} ${me ? '' : 'anybody '}${d}`;
}
function tail(s, r) {
  const o = []; if (s.at) o.push(['enter', 'leave', 'patrol'].includes(r.act) && s === r ? places(s.at).replace(/(^|, | or )(in|at|on) /g, '$1') : places(s.at)); if (s.when) o.push(timeOf(s.when)); for (const c of s.if ?? []) o.push(actor(condOf(c, r.act, s !== r), s === r && r)); if (s.after) o.push(afterText(s.after)); return o.join(' ');
}
const FIG = { price: 'price', wage: 'wage', hold: 'amount', count: 'amount', hours: 'hours' };
/** An amount in words. `m` is what it measures, `r` the rule it belongs to. */
function amount(a, m, r) {
  const rent = r.act === 'rent' || r.act === 'raise' && objs(r).includes('house'), fig = m === 'price' && rent ? 'rent' : FIG[m], poss = { now: `today’s ${fig}`, usual: `the usual ${fig}`, last: `last week’s ${fig}`, cost: 'what it cost to make', wage: r.act === 'rent' ? 'the tenant’s weekly wage' : 'a week’s wage' }[a.of];
  if (a.of) return a.unit === 'pct' ? `${part(a.n)} ${poss}`.trim() : `${a.unit === 'item' ? num(a.n) : a.unit === 'hour' ? count(a.n, 'hour') : money(a.n, a.unit)} above ${poss}`;
  switch (a.unit) {
    case 'pct': return `${a.n} percent`; case 'hour': return count(a.n, 'hour'); case 'day': return count(a.n, 'day'); case 'person': return count(a.n, 'person', 'people'); case 'time': return a.n === 1 ? 'once' : a.n === 2 ? 'twice' : `${num(a.n)} times`;
    case 'item': { const g = a.good ?? objs(r); return Array.isArray(g) ? g.length === 1 ? qty(a.n, g[0]) : `${num(a.n)} in all of ${many(g)}` : qty(a.n, g); } default: return money(a.n, a.unit);
  }
}
const every = a => (a.per && a.per !== 'item' && a.per !== 'sale' && a.per !== 'person' ? ` a ${a.per}` : a.per === 'person' ? ' for each person' : a.per === 'item' ? ' on each' : a.per === 'sale' ? ' on each sale' : '') + (a.each && a.each !== 'person' ? ` for each ${a.each}` : '');
/** "hand % in" with a thing, or without one. */
const fit = (say, thing) => say.includes('%') ? say.replace(' %', thing || (/^(?:give|giving) /.test(say) ? ' something' : '')).replace(/ of$/, '') : (say + thing).replace(/\b(drink|drinking) drink\b/, '$1');
const named = (r, w) => { const th = r.that ? `${THAT[r.that].say} ` : '', o = objs(r); return o.length || r.that ? ` ${th}${o.length ? many(o, w) : 'things'}` : ''; };
/** Actions whose place is part of the phrase: "enter the granary", "be in the street". */
const SPOT = { enter: 'enter', leave: 'leave', loiter: 'be', attend: 'be', patrol: 'patrol', search: 'search' };
const say = r => r.act === 'open' && objs(r).length ? 'open' : r.act === 'loiter' && r.at ? 'be' : r.act === 'leave' && !r.at ? 'leave town' : r.act === 'enter' && !r.at ? 'come in' : ACT[r.act].say, ingOf = r => r.act === 'open' && objs(r).length ? 'opening' : r.act === 'loiter' && r.at ? 'being' : r.act === 'leave' && !r.at ? 'leaving town' : ACT[r.act].ing;
/** Raising a rent, and helping, are said by what they do. */
const AID = { drunk: 'see home %', child: 'see % home', homeless: 'house %', hungry: 'feed %' }, aid = r => r.act === 'help' && r.to ? AID[r.to[0]] ?? 'help %' : '';
const letting = r => r.act === 'raise' && objs(r).length === 1 && ['house', 'shop', 'land', 'boat'].includes(objs(r)[0]);
const verb = r => letting(r) ? `raise the rent${objs(r)[0] === 'house' ? '' : ` of ${OBJ[objs(r)[0]].many}`}` : r.act === 'hide' && !objs(r).length ? 'hide anything' : aid(r) ? aid(r).replace('%', toward(r.to)) : !r.act || r.act === 'custom' ? '' : fit(say(r), named(r, r.do === 'ban' ? 'or' : 'and').replace(/ anything$/, r.do === 'require' ? ' everything' : ' anything'));
const doing = r => letting(r) ? verb(r).replace('raise', 'raising') : aid(r) ? `helping ${toward(r.to)}` : !r.act ? '' : r.act === 'custom' ? `“${r.words}”` : fit(ingOf(r), named(r));
const bits = r => (r.to && r.do !== 'tax' && !aid(r) ? ` ${words('evict insult hire teach').has(r.act) ? '' : 'to '}${toward(r.to)}` : '') + (r.for ? `${r.act === 'pay' ? ' in' : ' in exchange for'} ${OBJ[r.for].many}` : '') + (r.about ? ` ${has(ACT, r.about) ? fit(ACT[r.about].ing, '') : has(WHO, r.about) ? WHO[r.about].many : has(STATE, r.about) ? `anyone who ${STATE[r.about].one}` : OBJ[r.about].many}` : '');
const verbTo = r => (verb(r) + bits(r)).replace(/ (anyone|a tenant) (?=\w)/, r.to ? ' ' : ' $1 '), doingTo = r => doing(r) + bits(r);
function penText(x, r) {
  const n = x.n, to = x.to ? `, to ${toward([x.to])}` : '';
  switch (x.kind) {
    case 'fine': return (x.unit === 'pct' ? `a fine of ${`${part(n)} the sum`.trim()}` : x.unit === 'item' ? `a fine of ${qty(n, x.good)}` : `a fine of ${money(n, x.unit)}`) + to; case 'warn': return 'a warning'; case 'jail': return `jail${n ? ` for ${count(n, 'day')}` : ''}`;
    case 'seize': return `the goods are taken${to}`; case 'banish': return 'banishment for good'; case 'shame': return 'the stocks'; case 'labour': return x.to === 'victim' ? `${n ? `${count(n, 'day')} of ` : ''}work for the person wronged, unpaid` : `${n ? `${count(n, 'day')} of ` : ''}town work`; case 'close': return `the shop is shut${n ? ` for ${count(n, 'day')}` : ''}`; default: return 'loss of the job';
  }
}
/** People who are paid wages and never pay them. */
const PAID = words('worker docker labourer guard sailor child unemployed beggar');
const FIRST = { buy: 'served', pay: 'paid', hire: 'hired', enter: 'let in' };
/** The law itself, without penalty or ending. */
function core(r) {
  if ((r.do === 'cap' || r.do === 'ration') && r.amt.n === 0 && !r.amt.of && ['item', 'hour', 'time', 'person'].includes(r.amt.unit)) { const { amt, ...q } = r; return core({ ...q, do: 'ban', ...(r.do === 'ration' && { act: 'own' }) }); }
  if (r.who?.join() === 'household' && r.amt?.each === 'household') { r = { ...r }; delete r.who; }
  const bare = !r.who?.some(x => x !== 'everyone') && !r.is, who = people(r), nobody = r.amt?.each && r.amt.each !== 'person' && bare ? `no ${r.amt.each} may` : bare ? 'no one may' : r.who?.join() === 'household' && !r.is ? 'no household may' : `${who} may not`, a = r.amt, m = a && measure(r.act, a.unit), amt = a && amount(a, m, r), anyone = bare ? 'anyone' : who, s = bare ? 's' : '', per = a ? every(a).replace(a.each && a.each !== 'person' && bare ? / for each \w+/ : '\0', '') : '', o = objs(r);
  const must = r.amt?.each && r.amt.each !== 'person' && bare ? `each ${r.amt.each} must` : bare && (r.act === 'pay' || r.act === 'hire' || r.for && r.act === 'rent') ? `${r.act === 'rent' ? 'landlords' : 'employers'} must` : `${who} must`, noun = o.length ? many(o) : '', V1 = verbTo(r), end = tail(r, r), T = end && ` ${end}`, custom = r.act === 'custom';
  /** Wages are paid by one side and earned by the other. "Dockers must be paid" and "employers must pay dockers" are the same law. */
  const wages = least => { const got = r.to ? toward(r.to) : !bare && (r.act === 'earn' || r.who?.every(x => PAID.has(x))) ? who : '', by = !bare && got !== who ? who : ''; return got && !by ? `${got} ${least ? 'must be paid at least' : 'may not be paid more than'} ${amt}${per}${T}` : least ? `${by || 'employers'} must pay ${got ? `${got} ` : ''}at least ${amt}${per}${T}` : `${by ? `${by} may not` : 'no one may'} pay ${got ? `${got} more than` : 'wages of more than'} ${amt}${per}${T}`; };
  switch (r.do) {
    case 'ban': return (custom ? `${nobody} do this: “${r.words}”` : `${nobody} ${V1}`) + T;
    case 'schedule': return (custom ? `${who} may do this only` : `${who} may ${V1} only`) + T + (custom ? `: “${r.words}”` : '');
    case 'license': return `${nobody} ${custom ? `“${r.words}”` : V1}${T} without a licence${a ? `, which costs ${amt}` : ''}`;
    case 'first': if (FIRST[r.act]) return `${bare ? 'everyone is' : `${who} are`} ${FIRST[r.act]} first${r.act === 'buy' && noun ? ` when buying ${noun}` : ''}${T}`; return `${who} go${bare ? 'es' : ''} first when ${doingTo(r)}${T}`;
    case 'award': return `${THAT[r.that].say} ${noun}${T} ${o.length > 1 || OBJ[o[0]].many !== OBJ[o[0]].one ? 'belong' : 'belongs'} to ${toward(r.to).replace('finds it', 'finds one')}`;
    case 'ration': return `${bare ? 'no one may' : nobody} have more than ${amt}${per}${T}`;
    case 'require': if (custom) return `${who} must do this${a ? ` ${amt}${per}` : ''}${T}: “${r.words}”`;
      if (!a) { const u = HOLD.has(r.act) && o.length === 1 && !r.that && OBJ[o[0]].unit[0]; return `${must} ${u && u !== 'thing' && o[0] !== 'coin' ? `${say(r)} ${/^[aeiou]/.test(u) ? 'an' : 'a'} ${u}` : V1}${T}`; } if (m === 'count' || m === 'hold') return `${must} ${fit(say(r), ` at least ${a.of ? `${amt} of ${noun}` : amt}`)}${bits(r)}${per}${T}`;
      if (r.act === 'hire' && a.unit === 'person') return `${must} hire at least ${amt}${T}`;
      return m === 'wait' ? `${must} ${V1} within ${amt}${T}` : m === 'times' ? `${must} ${V1} at least ${amt}${per}${T}` : m === 'wage' ? wages(true) : `${must} ${V1} for at least ${amt}${per}${T}`;
    // a tax on being here at all: "everyone pays", and not "anyone living pays"
    case 'tax': { if (r.act === 'live' && !o.length && !r.at) return `${bare ? 'everyone' : who} pay${s} ${toward(r.to ?? ['town'])} ${a.unit === 'pct' ? `${a.n} percent` : amt}${per}${T}`; if (a.unit === 'pct' && !a.good && HOLD.has(r.act)) return `${bare ? 'everyone' : who} pay${s} ${toward(r.to ?? ['town'])} ${part(a.n)} ${a.n === 100 ? 'all ' : ''}the ${o.length ? noun : 'goods'} they ${say(r)}${per}${T}`.replace(/ +/g, ' '); const g = a.good, what = a.unit === 'pct' ? g ? `${a.n} percent, in ${OBJ[g].many}` : `${a.n} percent` : amt; return `${anyone} ${custom ? `who does this: “${r.words}”` : doingTo(r)}${T} pay${s} ${toward(r.to ?? ['town'])} ${what}${per}${r.act === 'own' && a.unit !== 'pct' && o.length === 1 && !['goods', 'coin'].includes(o[0]) ? ` for each ${OBJ[o[0]].unit[0]}` : ''}`; }
    case 'subsidise': return a.unit === 'item' ? `the town gives ${who} ${amt}${per}${r.act && a.good ? ` for ${doingTo(r)}` : ''}${T}` : `the town pays ${bare && ['hire', 'pay', 'dismiss'].includes(r.act) ? 'employers' : who} ${a.unit === 'pct' ? `${a.n} percent of the cost` : amt}${per}${r.act ? ` ${a.unit === 'pct' ? 'of' : 'for'} ${doingTo(r)}` : noun && (a.unit === 'pct' ? ` of ${noun}` : ` towards ${noun}`)}${T}`;
    case 'bounty': { const item = o.length && ACT[r.act].goods !== '-'; return `the town ${a.unit === 'item' ? 'gives' : 'pays'} ${bare ? '' : `${who} `}${amt} ${a.per && !item ? every(a).slice(1) + ' ' : ''}for ${custom ? `doing this: “${r.words}”` : item ? `every ${r.that ? `${THAT[r.that].say} ` : ''}${o.length > 1 ? and(o.map(x => OBJ[x].unit[0]), 'or') : OBJ[o[0]].unit[0]} ${ACT[r.act].done}` : `${a.per ? '' : 'each act of '}${doingTo(r)}`}${T}`; }
    default: {
      const up = r.do === 'cap', lim = up ? 'more than' : 'less than';
      if (m === 'price' && r.act !== 'raise') { if (up && a.n === 0 && !a.of) return r.act === 'buy' || r.act === 'swap' ? `${bare ? 'everyone' : who} may have ${noun} for nothing${T}` : `${nobody} ${r.act === 'rent' ? `charge${r.to ? ` ${toward(r.to)}` : ''} any rent for` : `charge${r.to ? ` ${toward(r.to)}` : ''} for`} ${noun}${T}`; return `${nobody} ${verbTo({ ...r, do: 'ban' })} for ${lim} ${amt}${per}${T}`; }
      if (r.act === 'raise') return m === 'times' ? `${nobody} ${V1} more than ${amt}${per}${T}` : `${nobody} ${V1} by ${lim} ${amt}${per}${T}`;
      if (m === 'wage') return wages(!up);
      if (m === 'wait') return r.act === 'evict' ? `${bare ? 'landlords' : who} must give ${up ? 'at most' : 'at least'} ${amt} of notice before turning a tenant out${T}` : up ? `${must} ${r.act === 'borrow' || r.act === 'lend' ? `return ${noun || 'anything'} borrowed` : V1} within ${amt}${T}` : `${who} must wait ${amt} before ${doingTo(r)}${T}`;
      if (m === 'crowd') return r.act === 'live' ? `${up ? 'no more than' : 'at least'} ${amt} ${up ? 'may' : 'must'} live in ${r.at && !r.at.some(x => x === 'home') ? places(r.at).replace(/^(?:in|at|on) /, '') : 'one house'}${tail({ ...r, at: undefined }, r) && ` ${tail({ ...r, at: undefined }, r)}`}` : up ? `${nobody} ${r.act === 'hire' ? 'employ' : r.act === 'gather' ? 'gather in groups of' : `${V1}${SPOT[r.act] && T ? T : ''} in groups of`} more than ${amt}${SPOT[r.act] ? '' : T}` : `${must} ${r.act === 'hire' ? 'employ' : r.act === 'help' ? V1 + ':' : V1 + ' in groups of'} at least ${amt}${per}${T}`;
      if (m === 'times') return up ? `${nobody} ${custom ? `do this more than ${amt}${per}${T}: “${r.words}”` : `${V1} more than ${amt}${per}${T}`}` : `${must} ${custom ? `do this at least ${amt}${per}${T}: “${r.words}”` : `${V1} at least ${amt}${per}${T}`}`;
      if (r.act === 'surrender' && a.unit === 'item' && !a.of && o.length) return `${nobody} hand in more than ${amt}${per}${T}`;
      if (r.act === 'fish' && a.unit === 'item') return `${nobody} catch more than ${amt}${per}${T}`;
      if (a.unit === 'pct' && !a.of) return `${nobody} lend at more than ${amt}${per}${T}`;
      const q = a.of ? `${amt} of ${noun || 'work'}` : m === 'hours' ? `${amt}` : amt; return up ? `${nobody} ${m === 'hours' ? `${say(r)} for more than ${q}` : fit(say(r), ` more than ${q}`)}${per}${bits(r)}${T}` : `${must} ${m === 'hours' ? `${say(r)} for at least ${q}` : fit(say(r), ` at least ${q}`)}${per}${bits(r)}${T}`;
    }
  }
}
const exceptText = (s, r) => { const w = s.who || s.is ? people(s) : '', o = s.obj ? `${s.that ? `${THAT[s.that].say} ` : ''}${many(s.obj)}` : s.that ? `${THAT[s.that].say} things` : '', t = s.to ? `to ${toward(s.to)}` : ''; return [w || o, w && o, t, tail(s, r)].filter(Boolean).join(' '); };
/** { law, fine, ends, gap, absent } in Mr Tench's words. The page shows `law` first and largest. */
export function parts(r0) {
  const r = upgrade(r0), pens = [].concat(r.pen ?? []); let law = core(r).replace(/\s+/g, ' ').replace(/ ,/g, ','); if (r.unless) law += `, except ${and(r.unless.map(s => exceptText(s, r)))}`; const none = absent(r);
  return { law: `${cap1(law)}.`, fine: !pens.length ? '' : `${pens.length === 1 ? pens[0].kind === 'fine' ? cap1(penText(pens[0], r).replace(/^a fine of /, 'fine: ')) : `Penalty: ${penText(pens[0], r)}` : pens.map((x, i) => `${ORD[i]} offence: ${penText(x, r)}`).join('. ')}.`,
    informer: r.reward ? `Whoever reports it earns ${isObj(r.reward) ? r.reward.unit === 'pct' ? `${part(r.reward.n)} ${pens.some(x => x.kind === 'seize') ? 'what is taken' : 'the fine'}`.trim() : r.reward.good ? qty(r.reward.n, r.reward.good) : money(r.reward.n, r.reward.unit) : money(r.reward)}.` : '',
    ends: r.weeks ? `It ends after ${count(r.weeks, 'week')}.` : '', gap: gap(r), absent: none.length ? `There ${/s$/.test(OBJ[none[0]].many) ? 'are' : 'is'} no ${OBJ[none[0]].many} in Port Verbatim. I expect full compliance.` : '' };
}
export const describe = r => { const p = parts(r); return [p.law, p.fine, p.informer, p.ends].filter(Boolean).join(' '); };
/** One true remark about where the words stop. It states what is not written, and never what somebody will do about it. */
const KIN = { bread: 'cake', cake: 'bread', ale: 'cordial', gin: 'cordial', cordial: 'ale' };
export function gap(r) {
  const o = objs(r)[0], w = r.when?.hours, both = r.at && !everywhere(r) ? r.at[0] : null;
  if (r.do === 'bounty' && ['kill', 'surrender', 'catch'].includes(r.act) && o) return r.that === 'loose' ? `You wrote every wild ${OBJ[o].one}. The clerk can only judge by looking.` : `You wrote every ${OBJ[o].one}. You did not write where it must come from.`;
  if (r.act === 'custom') return 'I can count who does it. I cannot make it change anything else.';
  if (r.do === 'ban' && r.after?.none && r.after.ev === r.act && (r.after.by ?? 'self') === 'self') return 'Whoever stops for that long may never start again.';
  if (['cap', 'floor', 'ban', 'tax', 'license', 'ration', 'subsidise'].includes(r.do) && KIN[o] && !Array.isArray(r.obj) && r.act !== 'own') return `The law says ${OBJ[o].many}. It does not say ${OBJ[KIN[o]].many}.`;
  if (r.do === 'cap' && r.act === 'rent') return 'The law covers rent. It does not mention breakfast.'; if (r.do === 'require' && r.act === 'own' && o) return `The law says they must keep ${OBJ[o].unit[0].match(/^[aeiou]/) ? 'an' : 'a'} ${OBJ[o].unit[0]}. It does not say whose.`;
  if (w && r.do === 'ban') return `At ${hr(w[1])} it stops applying.`; if (both && PLACE[both]) return `It applies ${PLACE[both].say}. It does not apply next to it.`;
  if (['sell', 'buy'].includes(r.act)) return `The law covers ${ACT[r.act].ing}. It does not mention swapping.`; if (r.is?.length) return `It applies while they ${r.is[0] === 'drunk' ? 'are drunk' : 'are so'}. It does not apply before or after.`;
  return 'It stops at the boundary stone.';
}
/** Fill in what the player left out, and say so. The law that is enacted is the one returned here. */
export function settle(r0) {
  const r = upgrade(r0), guesses = []; if (!r.pen && ['ban', 'require', 'cap', 'floor', 'ration', 'schedule', 'license'].includes(r.do)) { r.pen = { kind: 'fine', n: 6 }; guesses.push('The law names no fine. I have put six shillings.'); }
  // The engine lives in two-hour blocks. Widen odd hours so that everything written is covered, and say so.
  for (const w of [r, ...(r.unless ?? [])].map(s => s.when)) if (w?.hours?.some(h => h % 2)) { const [a, b] = w.hours, from = a - a % 2, to = (b + b % 2) % 24; w.hours = [from, to === from ? (from + 22) % 24 : to]; guesses.push(`I keep time in two-hour blocks. I have put ${hr(w.hours[0])} to ${hr(w.hours[1])}.`); }
  return { rule: r, guesses };
}

// ---- changing the book by typing --------------------------------------------------------------------
// change: { op: repeal | suspend | amend | exempt, find: { do?, act?, obj?, who?, at?, id?, last?, all? }, weeks?, set?, scope? }
// book: [{ id, text, rules }]
const CHANGE = words('op find weeks set scope'), FIND = words('do act obj who at id last all'), SET = words('amt who is obj at when pen reward weeks to words');
export function validateChange(c, p = 'change') {
  const E = []; if (!keys(c, CHANGE, p, E)) return E; const f = c.find;
  if (!V.change.has(c.op)) E.push(`${p}.op: repeal, suspend, amend or exempt`);
  if (keys(f, FIND, `${p}.find`, E)) {
    if (!Object.keys(f).length) E.push(`${p}.find: which law? Use all, last, id or its words`);
    for (const k of ['do', 'act', 'obj', 'who', 'at']) if (k in f && !V[k].has(f[k])) E.push(`${p}.find.${k}`);
    if ('id' in f && !(typeof f.id === 'string' && f.id.length > 0 && f.id.length <= 40)) E.push(`${p}.find.id`); for (const k of ['last', 'all']) if (k in f && f[k] !== true) E.push(`${p}.find.${k}`);
  }
  if ((c.op === 'suspend') !== ('weeks' in c) || 'weeks' in c && !int(c.weeks, 1, 52)) E.push(`${p}.weeks: only to suspend, 1-52`);
  if ((c.op === 'amend') !== ('set' in c)) E.push(`${p}.set: only to amend`); else if (c.set && keys(c.set, SET, `${p}.set`, E) && !Object.keys(c.set).length) E.push(`${p}.set: empty`);
  if ((c.op === 'exempt') !== ('scope' in c)) E.push(`${p}.scope: only to exempt`); else if (c.scope && keys(c.scope, SCOPE, `${p}.scope`, E)) { if (!Object.keys(c.scope).length) E.push(`${p}.scope: empty`); vScope(c.scope, `${p}.scope`, E); }
  return E;
}
/** "repeal obj=goose", "suspend last weeks=2", "amend obj=bread set.amt=3c", "exempt all scope.who=child" */
export function changeFromShort(line) {
  const [op, ...t] = line.trim().split(/\s+/), c = { op, find: {} };
  for (const x of t) {
    const i = x.indexOf('='), k = i < 0 ? x : x.slice(0, i), v = x.slice(i + 1); if (i < 0) c.find[k] = true; else if (k === 'weeks') c.weeks = +v; else if (k.startsWith('scope.')) scopeKey(c.scope ??= {}, k.slice(6), v);
    else if (k.startsWith('set.')) { const y = fromShort(`ban ${k.slice(4)}=${v}`)[0]; delete y.do; c.set = { ...c.set, ...y }; } else c.find[k] = v;
  }
  return c;
}
/** Laws the change speaks of. A law about animals is a law about geese; a law about geese is not a law about hens. */
export function findLaws(find, book) {
  if (find.last) return book.slice(-1);
  const hit = r => (!find.do || r.do === find.do) && (!find.act || r.act === find.act) && (!find.obj || objs(r).some(o => wide(o).includes(find.obj) || wide(find.obj).includes(o))) && (!find.who || everybody(r) || r.who.includes(find.who)) && (!find.at || r.at?.includes(find.at));
  return book.filter(l => (!find.id || l.id === find.id) && l.rules.some(hit));
}
/** Pure. { ok, book, touched: [ids], errors }. An amendment that would make an invalid law changes nothing. */
export function applyChange(c, book) {
  const E = validateChange(c); if (E.length) return { ok: false, book, touched: [], errors: E };
  const found = findLaws(c.find, book), ids = new Set(found.map(l => l.id)); if (!found.length) return { ok: false, book, touched: [], errors: ['no such law'] };
  const probe = c.find.last || c.find.id ? {} : c.find, hit = r => findLaws({ ...probe, all: true }, [{ id: 'x', rules: [r] }]).length > 0;
  const next = book.flatMap(l => {
    if (!ids.has(l.id)) return [l]; if (c.op === 'suspend') return [{ ...l, asleep: c.weeks }];
    if (c.op === 'repeal') { const rules = l.rules.filter(r => !hit(r)); return rules.length ? [{ ...l, rules }] : []; }
    return [{ ...l, rules: l.rules.map(r => !hit(r) ? r : c.op === 'amend' ? { ...r, ...structuredClone(c.set) } : { ...r, unless: [...(r.unless ?? []), structuredClone(c.scope)] }) }];
  });
  const bad = c.op === 'amend' || c.op === 'exempt' ? next.filter(l => ids.has(l.id)).flatMap(l => l.rules.flatMap((r, i) => validateRule(r, `${l.id}[${i}]`))) : [];
  return bad.length ? { ok: false, book, touched: [], errors: bad } : { ok: true, book: next, touched: [...ids], errors: [] };
}
/** What the clerk will do to the book, naming the laws he found. */
export function describeChange(c, book) {
  const f = findLaws(c.find, book), f2 = c.find, about = f2.obj ? ` about ${OBJ[f2.obj].many}` : f2.act ? ` about ${fit(ACT[f2.act].ing, '')}` : f2.who ? ` about ${WHO[f2.who].many}` : f2.at ? ` about what is done ${PLACE[f2.at].say}` : '';
  if (!f.length) return `I find no law${about}, so there is nothing to change.`;
  const n = f.length === 1 ? 'one law' : `${num(f.length)} laws`, q = f.length === 1 && f[0].text ? `: “${f[0].text.split(/\s+/).slice(0, 8).join(' ')}${f[0].text.split(/\s+/).length > 8 ? ' …' : ''}”` : '';
  if (c.op === 'repeal') return `I will strike out ${n}${about}${q}. What people did under ${f.length === 1 ? 'it' : 'them'} stays done.`; if (c.op === 'suspend') return `I will set aside ${n}${about} for ${count(c.weeks, 'week')}${q}.`;
  if (c.op === 'exempt') return `I will add an exception to ${n}${about}: ${exceptText(c.scope, {})}.`;
  const r = f[0].rules.find(x => findLaws({ ...f2, id: undefined, last: undefined, all: true }, [{ id: 'x', rules: [x] }]).length) ?? f[0].rules[0]; return `I will change ${n}${about}. ${f.length === 1 ? `It will read: ${describe({ ...r, ...c.set })}` : `The first will read: ${describe({ ...r, ...c.set })}`}`;
}
