// The only place where a rule from the clerk becomes engine laws (CONTRACTS 5.5). Called by clerk/clerk.js for every reading and by
// sim/term.js every Monday. Pure: the same rule and figures always give the same laws.
// Two promises. The rule handed back says exactly what will run. And whatever cannot run is named in `left`: a part that only softens the
// law is dropped and named; a part whose loss would make the law cover people or cases nobody wrote stops the whole rule, and `laws` is
// empty.
// Whether a rule may be offered at all is features.js's business: this file writes down all that laws.js can express, built or not.
import DATA, { FIRMS, GOODS, LETTING, RECIPES, SPOTS, spotMask } from './data.js';
import { MAX_PARTS, validate } from './laws.js';
import { ROLE_NAMES, childless, ofPeople } from './features.js';
import { TERM, reaches, suits } from './penalties.js';
import { ERRANDS, HABITS, HOMELY as AT_HOME, everyWeek } from './habits.js';
import { ACT, OBJ, PLACE, STATE, STREETS, THAT, WHO } from '../clerk/words.js';
import { objs, parts, settle } from '../clerk/rules.js';
import { count, money } from '../story/text.js';

/** Thrown inside this file only: the rule cannot run, and this is what the clerk says about it. */
class Cannot extends Error {}
const no = (note) => { throw new Cannot(note); };
/** Thrown inside this file only: the law is good and touches nobody. */
class Nobody extends Error {}
const nobody = (why) => { throw new Nobody(`${why} I expect full compliance.`); };

const uniq = (l) => [...new Set(l)], words = (s) => new Set(s.split(' ')), only = (o, ...ks) => Object.keys(o).every((k) => ks.includes(k));
const omit = (o, k) => { const q = { ...o }; delete q[k]; return q; };
const REAL = Object.keys(GOODS).filter((g) => !GOODS[g].coin && !GOODS[g].service), COIN = Object.keys(GOODS).find((g) => GOODS[g].coin);
/** In coins. Each takes in about a tenth of the town in an ordinary week. The town's own relief starts lower, at 20: that is hardly anybody. */
const POOR = 60, RICH = 200;
const SIX = { kind: 'fine', n: 6 };

// ---- money ------------------------------------------------------------------------------------------------------------
const coins = (a) => (a.unit === 'sixpence' ? a.n : a.n * 2), isMoney = (a) => a?.unit === 'coin' || a?.unit === 'sixpence';
/** So many engine coins, as an amount in the rule language. */
const sum = (c) => (c % 2 ? { n: c, unit: 'sixpence' } : { n: c / 2, unit: 'coin' });
const WEEKS = { day: 7, week: 1, month: 1 / 4, year: 1 / 52 }, MOST = 1998;

// ---- what each act is in the engine --------------------------------------------------------------------------------------
const PRICES = words('sell buy swap rent'), WAGES = words('pay earn hire'), HOLDS = words('own hoard');
const STATES = words('hold reside dwell employ'), BLOCKS = words('work operate roam');
/** Decided at daybreak, whatever the hour of a law. */
const DAWN = words('hire dismiss employ breed release report');
/** Done where one lives, so "at home" adds nothing. */
const KEEPS = words('own hoard'), SPOT = words('granary tavern bakery courthouse church shop market square');
/** What the firms make, and so what the town can buy to give away. */
const MADE = new Set(RECIPES.map((c) => c.out));
/** What a report may be about, in the verbs of the law that was broken. */
const ABOUT = { hoard: ['hold'], own: ['hold'], smuggle: ['import', 'export'], steal: ['steal'], sell: ['sell', 'swap'], work: ['work'], open: ['operate'] };
const HOMELY = words('hold reside dwell breed release let evict lend');
/** Nothing changes hands, so there is nothing to take a share of. */
const FREE = new Set([...words('operate hire dismiss report evict gift reside dwell employ roam attend sleep'), ...HABITS]);
/** Not about any one good. */
const PLAIN = new Set([...words('work hire dismiss report reside dwell employ roam evict attend sleep'), ...HABITS]);
/** What a working day counts as, in hours. The figure on the sheet says so. */
const DAY = 10;
const LOUD = Math.min(...FIRMS.filter((f) => f.loud).map((f) => f.loud));
/** Trades with a door on the street: those whose premises stand wherever the firm does, not the fields or the boats. */
const SHOPS = FIRMS.filter((f) => SPOTS[f.spot].quarter < 0).map((f) => f.trade);
/** Can this act be done with this good in this town at all? */
const CAN = {
  make: (g) => RECIPES.some((c) => c.out === g) || !!GOODS[g].wild, gather: (g) => !!GOODS[g].wild,
  breed: (g) => !!GOODS[g].live, release: (g) => !!GOODS[g].live,
  import: (g) => !GOODS[g].coin && !(GOODS[g].food && GOODS[g].shelf < 30), export: (g) => CAN.import(g),
};

// ---- what cannot be seen, in Mr Tench's words -----------------------------------------------------------------------------
const NOTE = {
  after: 'I cannot make a law wait for something to happen.', weather: 'I cannot wait for the weather.',
  to: 'I cannot tell who is at the other end of a bargain.', for: 'I count money. I cannot tell what else is paid.',
  about: 'I count reports. I cannot tell what they are about.', first: 'I cannot tell who is served first.',
  award: 'I cannot hand anything over.', custom: 'I can only enforce what I can count.',
    wages: 'I can see what is paid. I cannot see what is owed.',
  time: 'I do not keep count of how often.', day: 'I cannot make anybody wait a number of days.', goods: 'I can only deal in money.',
  crowd: 'I cannot count a crowd.', within: 'I cannot see who goes into a house.', cost: 'I do not know what it cost to make.',
    stock: 'I know what things cost. I do not know how many there usually are.',
  dawn: 'That is settled at daybreak. I cannot set it by the hour.',
    inside: 'I cannot tell what is done at home from what is done at work.',
  share: 'Nothing is paid for that, so I cannot take a share of it.', house: 'Nothing is let in this town but houses.',
  one: 'I can ask for one kind of thing at a time.', reward: 'I can only reward in money. I have left out the reward for reporting it.',
};
const COND = { price: 'I cannot make a law wait on a price.', stock: 'I cannot make a law wait on a stock.',
  qty: 'I cannot count that far for a condition.',
  owns: 'I cannot make a law depend on what people keep.', licensed: 'I cannot make a law about those who hold a licence.',
  age: 'The register does not give ages.', kept: 'I cannot tell how old a thing is.',
    hours: 'I cannot make a law wait on the hours worked.' };
const unseen = (act) => (act === 'custom' ? NOTE.custom : `I have no way to see ${ACT[act].ing.replace(' %', '')}.`);
const named = (o) => OBJ[o].many;

// ---- figures of the day ------------------------------------------------------------------------------------------------------
const WHOSE = { now: 'today’s average', usual: 'the usual', last: 'last week’s average' };
const PART = { 25: 'a quarter of ', 50: 'half of ', 75: 'three quarters of ', 100: '', 110: 'a tenth above ', 120: 'a fifth above ',
  200: 'double ', 300: 'three times ' };

/** One rule on the desk: the rule as it changes, the figures it reads, and what there is to say about it. */
function desk(rule, facts) {
  const t = { facts, r: rule, left: [], figures: [], used: {}, goods: null, verbs: [], over: null, more: {} };
  t.drop = (note) => { if (!t.left.includes(note)) t.left.push(note); };
  t.figure = (s) => { if (!t.figures.includes(s)) t.figures.push(s); };
  /** Reads one figure and remembers it, so that next Monday's translation needs no other. */
  t.read = (kind, key) => {
    let v = key === undefined ? facts?.[kind] : facts?.[kind]?.[key];
    if (kind === 'blocks' && !(v > 0)) v = FIRMS.find((f) => f.kind === key).slots;
    if (v === undefined) return undefined;
    if (facts?.day !== undefined) t.used.day = facts.day;
    if (key === undefined) t.used[kind] = structuredClone(v); else (t.used[kind] ??= {})[key] = structuredClone(v);
    return v;
  };
  return t;
}
/** How many two-hour blocks the firms this law speaks of are open in a day. */
function blocks(t) {
  const trades = t.r.act === 'open' && t.shops ? SHOPS : (t.r.who ?? []).map((w) => WHO[w].trade),
    some = FIRMS.filter((f) => trades.includes(f.trade));
  const l = (some.length ? some : FIRMS).map((f) => t.read('blocks', f.kind)), n = l.reduce((a, b) => a + b, 0) / l.length;
  const w = t.r.when?.hours, open = w ? ((w[1] - w[0] + 24) % 24) / 2 : 12;
  return Math.max(1, Math.min(n, open));
}

// ---- the penalty ----------------------------------------------------------------------------------------------------------------
/** Who gets a fine or the goods, as sim/penalties.js wants it: nothing for the town, a word, or a list of facts. */
function payee(t, p) {
  const { to } = p; if (!to || to === 'town') return {};
  if (!reaches(t.r, to, ROLE_NAMES)) {
    t.drop(`I cannot ${to === 'victim' ? 'tell who was wronged' : 'find whoever is to have it'}. It goes to the town.`); return {}; }
  if (to === 'victim') return { to }; if (to === 'informer' || to === 'finder') return { to: 'informer' };
  return { to: to === 'guard' ? 'constable' : people(t, STATE[to] ? { is: [to] } : { who: [to] }, true) };
}
/** One step of a penalty: [as the read-back should have it, as the engine wants it]. */
function stepOf(t, p) {
  if (!suits(t.r, p)) {
    t.drop(p.kind === 'fine' ? `I cannot collect ${OBJ[p.good].many}. I have put six shillings.`
      : p.kind === 'close' ? 'There is no shop to shut in that. I have put six shillings.'
        : 'There is nothing to take in that. I have put six shillings.');
    p = SIX; }
  const to = payee(t, p), said = to.to || p.to === 'town' ? p : omit(p, 'to');
  if (p.kind !== 'fine') { const n = p.n ?? TERM[p.kind];
    return TERM[p.kind] ? [{ kind: p.kind, n }, { kind: p.kind, n }] : [said.n ? omit(said, 'n') : said, { kind: p.kind, ...to }]; }
  if (p.unit === 'item') return [said, { kind: 'fine', goods: OBJ[p.good].goods, n: p.n, ...to }];
  if (p.unit !== 'pct') return [said, { kind: 'fine', sum: coins(p), ...to }];
  if (t.verbs.some((v) => FREE.has(v))) t.figure('no money changes hands, so the sum is what is in the purse');
  return [said, { kind: 'fine', pct: p.n, ...to }];
}
/**
 * The penalty of a law. A warning, or one plain fine to the town, is `fine` alone, as the engine has always had it. Anything more is a
 * list of steps in `pen`, and `fine` is then only what a fixed sum in it comes to, for those who reckon with a fine.
 */
function penaltyOf(t) {
  const { r } = t, steps = [].concat(r.pen ?? SIX).map((p) => stepOf(t, p)), pen = steps.map(([, p]) => p), sums = pen.filter((p) => p.sum);
  r.pen = steps.length > 1 ? steps.map(([p]) => ({ ...p })) : { ...steps[0][0] };
  if (pen.length === 1 && pen[0].kind === 'warn') return { fine: 0 };
  if (pen.length === 1 && pen[0].sum !== undefined && !pen[0].to) return { fine: pen[0].sum };
  return { fine: sums[0]?.sum ?? coins(SIX), pen };
}
/** What whoever tells is to have. Rewards in goods are left out, and named. */
function rewardOf(t) {
  const { r } = t, w = r.reward; if (w === undefined) return {}; if (w.good) { delete r.reward; t.drop(NOTE.reward); return {}; }
  return { reward: w.unit === 'pct' ? { pct: w.n } : { sum: typeof w === 'number' ? w * 2 : coins(w) } };
}

// ---- conditions ------------------------------------------------------------------------------------------------------------------
const NOT = { lt: 'gte', lte: 'gt', gt: 'lte', gte: 'lt' };
/** The law holds only while the town holds so much of a thing, or while it costs so much: LawBook.look(). */
function gate(t, c, op) {
  const o = c.obj ?? (objs(t.r).length === 1 ? objs(t.r)[0] : undefined); if (c.of || o === undefined) no(COND[c.k]);
  const { goods } = goodsOf([o], 'sell'); if (!goods?.length || goods.some((g) => GOODS[g].coin)) no(`I keep no count of ${named(o)}.`);
  (t.gate ??= []).push({ k: c.k, goods, op, n: c.k === 'price' ? c.n * 2 : c.n });
  if (c.k === 'price') { const x = goods.map((g) => t.facts?.price?.[g]?.now).filter((v) => v > 0); if (x.length) t.figure(`the price of ${named(o)} is ${money(Math.round(x.reduce((a, b) => a + b, 0) / x.length))} today`); }
  else { const x = goods.map((g) => t.facts?.stock?.[g]); t.figure(x.every((v) => v >= 0) ? `the shops and the granary hold ${Math.round(x.reduce((a, b) => a + b, 0))} today, and nobody counts what is in the cupboards`
    : 'only what is in the shops and the granary is counted'); }
}
/** Something about one person, as the engine knows it. true: so is everybody. false: so is nobody. */
function fact(t, c) {
  const more = c.op?.[0] === 'g', e = c.op?.endsWith('e');
  if (c.k === 'wealth') { const n = c.n * 2, bit = e ? 0.001 : 0; return more ? { moneyOver: n - bit } : { moneyUnder: n + bit }; }
  if (c.k === 'age' && ofPeople(t.r, c)) return more ? { ageOver: c.n - (e ? 1 : 0) } : { ageUnder: c.n + (e ? 1 : 0) };
  if (c.k === 'hours') return more ? { workedOver: c.n / 2 - (e ? 0.01 : 0) } : { workedUnder: c.n / 2 + (e ? 0.01 : 0) };
  if (c.k !== 'owns') no(COND[c.k]); const { goods, odd } = goodsOf([c.obj], 'own'), op = c.op ?? 'gte', n = c.n ?? 1; if (odd.length) no(`I keep no count of ${named(odd[0])}.`);
  if (!goods.length) return more || !c.op ? (n - (op === 'gt' ? 0 : 1) < 0) : true;
  return { owns: [{ goods, op, n: GOODS[goods[0]].coin ? n * 2 : n }] };
}

// ---- being somewhere ------------------------------------------------------------------------------------------------------------
/**
 * To enter, to be about, to gather, to turn up, to sleep. Whoever is out of doors is seen where they are, and that is `roam`. A limit on
 * how many may be in one place counts heads as they come; being made to turn up somewhere, and sleeping, are events of their own.
 */
function going(t) {
  const { r } = t, home = r.at?.includes('home'), lots = r.amt?.unit === 'person';
  if (r.act === 'sleep') { t.verbs = ['sleep'];
    if (r.who?.every((w) => w === 'sailor' || w === 'visitor')) nobody('Sailors sleep aboard their ship.');
    if (r.do === 'cap' || !['ban', 'schedule', 'license', 'require', 'tax'].includes(r.do)) no(unseen('sleep')); return; }
  if (!['enter', 'loiter', 'gather', 'attend'].includes(r.act)) return;
  if (home && r.act === 'gather' && r.do === 'cap' && r.at.length === 1) { r.act = 'live'; delete r.at; t.drop('I count who lives in a house, not who calls.'); return; }
  if (home) no(NOTE.within); const must = r.do === 'require' || (r.act === 'attend' && r.do === 'subsidise');
  if (must) {
    if (r.act === 'gather' || lots) no(NOTE.crowd); if (!r.at || r.at.some((w) => w === 'street' || w === 'town')) no('I must know where they are to be.');
    r.act = 'attend'; t.verbs = ['attend']; return; }
  if (r.act === 'gather' && r.do === 'ban' && !r.amt) { r.do = 'cap'; r.amt = { n: 2, unit: 'person' }; t.figure('three people in one place are a crowd'); }
  if (r.do === 'cap') { if (r.amt.unit !== 'person') no(NOTE.crowd); if (r.amt.n < 1) no('That would be a ban. Say so, and I will write one.'); t.crowd = r.amt.n; t.figure('everybody who is there in the same two hours is counted'); }
  else if (r.do === 'floor' || r.do === 'first') no(NOTE.crowd);
  t.verbs = ['roam'];
}

// ---- the same law in plainer words ---------------------------------------------------------------------------------------------
/** Rewrites that lose nothing: a ban on dear sales is a cap, a licence is a ban with one exception, a curfew is a ban on being out. */
function plainer(t) {
  const { r } = t;
  if (r.act === 'raise') {
    const a = r.amt, up = r.do === 'ban' ? { n: 100, unit: 'pct', of: 'now' } : r.do !== 'cap' ? no(unseen('raise')) : a.of ? a
      : a.unit === 'pct' ? { n: 100 + a.n, unit: 'pct', of: 'now' } : isMoney(a) ? { ...a, of: 'now' } : no(NOTE.time);
    r.do = 'cap'; r.act = objs(r).some((o) => OBJ[o].goods === null && o !== 'goods') ? 'rent' : 'sell'; r.amt = up;
  }
  if (r.do === 'cap' && r.act === 'sell' && r.amt.unit === 'item' && r.amt.per === 'person') { r.act = 'buy'; r.amt = { ...r.amt, per: 'day' }; t.figure('counted by the day, for each customer'); }
  if (r.act === 'pay' && r.do === 'require' && !r.amt) nobody('Whoever works in Port Verbatim is paid already.');
  if (r.act === 'work' && r.is?.includes('unpaid')) nobody('Nobody in Port Verbatim works unpaid.');
  if (r.act === 'drink') { r.act = 'buy'; r.obj ??= 'drink'; }                                // what is drunk is seen when it is bought
  const paid = ['tax', 'subsidise', 'bounty'].includes(r.do), rest = [];
  for (const c of r.if ?? []) {
    const first = c.op === 'gt' ? c.n : c.n - 1, more = c.op?.[0] === 'g';
    if (c.k === 'wealth') { const n = c.n * 2, bit = c.op.endsWith('e') ? 0.001 : 0;
      Object.assign(t.more, both(t.more, more ? { moneyOver: n - bit } : { moneyUnder: n + bit })); rest.push(c); }
    else if (c.k === 'qty' && more && !c.obj && first >= 0 && r.do === 'ban' && !r.amt && r.obj) { r.do = 'cap';
      r.amt = { n: first, unit: 'item', ...(c.per && { per: c.per }) }; }
    else if (c.k === 'qty' && more && !c.obj && first >= 0 && paid) { t.over = { over: first, ...(c.per && { period: c.per }) };
      rest.push(c); }
    else if (c.k === 'price' && !c.obj && !c.of && r.do === 'ban' && !r.amt && PRICES.has(r.act)) {
      r.do = more ? 'cap' : 'floor'; r.amt = sum(c.n * 2 + (c.op === 'gte' ? -1 : c.op === 'lte' ? 1 : 0)); }
    else if (c.k === 'price' && !c.obj && !c.of && paid && PRICES.has(r.act) && r.act !== 'rent') { t.on = { ...t.on, ...(more ? { above: c.n * 2 - (c.op === 'gte' ? 0.01 : 0) } : { below: c.n * 2 + (c.op === 'lte' ? 0.01 : 0) }) }; rest.push(c);
      for (const g of (objs(r).length ? goodsOf(objs(r), r.act).goods ?? [] : []).slice(0, 2)) { const x = t.facts?.price?.[g]?.now; if (x > 0) t.figure(`the price of ${named(NAME(g))} is ${money(Math.round(x))} today`); } }
    else if (c.k === 'price' || c.k === 'stock') { gate(t, c, c.op); rest.push(c); }
    else { const f = fact(t, c); if (f === true) continue; if (f === false) nobody('There is nobody like that in the register.'); Object.assign(t.more, both(t.more, f)); rest.push(c); }
  }
  if (rest.length) r.if = rest; else delete r.if;
  const lets = (r.unless ?? []).findIndex((s) => only(s, 'if') && s.if.length === 1 && (s.if[0].k === 'stock' || s.if[0].k === 'price'));
  if (lets >= 0) { const x = r.unless[lets], c = x.if[0]; gate(t, c, NOT[c.op]); t.gated = x; r.unless = r.unless.filter((s) => s !== x); if (!r.unless.length) delete r.unless; }
  const free = (r.unless ?? []).findIndex((s) => only(s, 'if') && s.if.length === 1 && s.if[0].k === 'licensed');
  if (free >= 0 && r.do === 'ban') { r.do = 'license'; r.unless = r.unless.filter((_, i) => i !== free);
    if (!r.unless.length) delete r.unless; }
  const out = !r.at || r.at.every((w) => w === 'street' || w === 'town'), indoors = r.at?.length === 1 && r.at[0] === 'home';
  if ((r.act === 'loiter' && out) || (r.act === 'enter' && r.at && out) || (r.act === 'leave' && indoors) ||
    (r.act === 'attend' && indoors && r.do === 'require' && !r.amt)) {
    if (r.do === 'require' && r.act === 'attend') r.do = 'ban';
    if (!['ban', 'schedule', 'license'].includes(r.do)) no(unseen('loiter')); r.act = 'loiter'; r.at = ['street']; t.out = true;
  }
  else going(t);
  if (r.do === 'require' && !(r.act === 'give' && r.to) && (isMoney(r.amt) || (r.amt?.of && (PRICES.has(r.act) || WAGES.has(r.act)))) && !HOLDS.has(r.act)) r.do = 'floor';
  if (r.act === 'pay' || r.act === 'earn' || (r.act === 'hire' && (isMoney(r.amt) || r.amt?.of) && (r.do === 'cap' || r.do === 'floor'))) {
    if (r.act === 'hire') r.act = 'pay';
    if (r.act === 'pay' && ['ban', 'schedule', 'require', 'license'].includes(r.do)) no(NOTE.wages);
    // nobody else pays wages, so the word adds nothing; the engine knows a wage by who earns it
    if (r.act === 'pay' && r.who?.length === 1 && r.who[0] === 'employer') delete r.who;
    if (r.act === 'pay' && !paid && r.who && !r.who.includes('everyone')) { r.act = 'earn';
      t.drop('I go by who earns the wage, not by who pays it.'); }
    if (paid && r.act === 'pay') { r.act = 'earn'; t.drop(r.do === 'tax' ? 'I collect it from whoever earns the wage.'
      : 'It goes to whoever earns the wage.'); }
  }
}

// ---- the act and the thing -----------------------------------------------------------------------------------------------------
/** The clerk's word for one of the engine's goods. */
const NAME = (g) => (OBJ[g] ? g : Object.keys(OBJ).find((o) => OBJ[o].goods?.length === 1 && OBJ[o].goods[0] === g));
const ALIAS = Object.fromEntries(Object.keys(OBJ).filter((o) => OBJ[o].goods?.length === 1).map((o) =>
  [o, NAME(OBJ[o].goods[0])]));
/** The engine's goods for these words, or null where no thing is named. Words the town has nothing for are listed in `none`, the rest in
 * `odd`. */
function goodsOf(list, act) {
  if (!list.length) return { goods: null, none: [], odd: [] }; const goods = [], none = [], odd = [];
  for (const o of list) {
    const g = OBJ[o].goods;
    if (o === 'goods') goods.push(...REAL);
    else if (o === 'house' && (act === 'rent' || HOLDS.has(act))) goods.push(LETTING.service);
    else if (g === null) odd.push(o); else if (!g.length) none.push(o); else goods.push(...g);
  }
  return { goods: uniq(goods), none, odd };
}
/** "Every wild rat": paid only for those caught out of doors. The clerk judges by looking, so some bred ones are passed off as wild. */
function wildOnes(t) {
  const { r } = t; if (r.that !== 'loose' || !['bounty', 'subsidise'].includes(r.do) || !['surrender', 'gather'].includes(t.verbs[0]))
    no(`I cannot tell which ones are ${THAT[r.that].say}.`);
  const wild = t.goods?.filter((g) => GOODS[g].live && GOODS[g].wild) ?? []; if (!wild.length) nobody(`There are no wild ${named(objs(r)[0])} in Port Verbatim.`);
  t.goods = wild; if (t.verbs[0] === 'surrender') { t.on = { wild: true }; t.figure('my clerk looks at each one, and can be fooled');
    if (!r.pen) t.figure('passing off a bred one as wild costs six shillings'); }
}
/** Whoever is to have something: any one of these will do. */
const whom = (t, to) => to.flatMap((x) => people(t, STATE[x] ? { is: [x] } : { who: [x] }, true));
/** How many people it is true of this Monday, for a law about what people come to. */
function today(t, key, say) { const n = t.facts?.states?.[key]; if (n !== undefined) t.figure(n === 0 ? `nobody is ${say} today` : `${count(n, 'person')} ${n === 1 ? 'is' : 'are'} ${say} today`); }
/** What only the word itself says, and nobody in the town could: who is at the other end, what is paid, what came before. */
function unsaid(t) {
  const { r } = t; if (r.act === 'report' && r.do === 'bounty' && ABOUT[r.about]) { t.on = { about: ABOUT[r.about] }; t.figure('there is nothing to tell until a law is broken that forbids it'); }
  if (r.act === 'give' && r.to && ['require', 'bounty'].includes(r.do) && !r.at && r.to.every((x) => reaches(r, x, ROLE_NAMES))) { t.needy = whom(t, r.to); if (!t.needy.length) nobody('There is nobody like that in the register.'); t.goods ??= OBJ.food.goods; t.figure('nobody is asked to give while there is nobody to give to'); }
  for (const k of ['to', 'for', 'about', 'after']) if (r[k] !== undefined && !(k === 'to' && (r.do === 'tax' || t.needy)) && !(k === 'about' && t.on?.about)) no(NOTE[k]);
  if (r.that) wildOnes(t);
  if (r.do === 'tax' && r.to) { if (r.to.every((x) => x === 'town')) delete r.to; else if (reaches(r, r.to, ROLE_NAMES)) { t.to = whom(t, r.to); t.figure('shared out the next morning'); } else { t.drop('The money goes to the town.'); delete r.to; } }
}
/** Something people are seen to do that changes nothing else: sim/habits.js. Its things are only words, so nothing need be in the shops. */
function habit(t) {
  const { r } = t, A = r.act, doing = r.do === 'require', near = r.at?.every((w) => w === 'hill' || w === 'town' || STREETS.has(w) || (w === 'street' && A === 'clean'));
  if (A === 'carry') { const { goods, none } = goodsOf(objs(r), A); if (goods.length || !none.length) { if (!doing && goods.length && r.at?.every((w) => EMPTY.has(w))) nobody(`Nobody in Port Verbatim carries ${named(objs(r)[0])} about ${PLACE[r.at[0]].say}.`); no('I cannot see what people carry.'); }
    if (!doing) throw new Nobody(parts({ do: 'ban', act: 'own', obj: none[0] }).absent); }
  if (['floor', 'first'].includes(r.do) || (r.do === 'cap' && !['item', 'time'].includes(r.amt.unit))) no(NOTE.custom);
  if (r.amt?.good || r.amt?.unit === 'pct') no(NOTE.share); unsaid(t);
  t.verbs = [A]; t.goods = null; t.habit = A === 'custom' ? r.words.trim().toLowerCase() : objs(r).join(' ');
  if (r.at?.length > 1 && r.at.includes('home')) { t.twice = r.at; r.at = r.at.filter((w) => w !== 'home'); }
  if (r.at?.join() === 'home') { t.door = true; delete r.at; t.home = true; } else t.door = !t.twice && AT_HOME.has(A) && (!r.at || near);
  t.figure(doing ? 'who does it is counted, and it changes nothing else in the town'
    : `one person in five does this ${everyWeek(A) ? 'about once a week' : 'most days'} now, and it changes nothing else in the town`);
}
function actAndThing(t) {
  const { r } = t, A = r.act;
  if (r.do === 'first' || r.do === 'award') no(NOTE[r.do]); if (HABITS.includes(A)) return habit(t);
  if (r.obj) r.obj = ((l) => (l.length > 1 ? l : l[0]))(uniq(objs(r).map((o) => ALIAS[o] ?? o)));
  // "no dogs in the tavern" needs no eyes: there are no dogs
  if (KEEPS.has(A) && r.do === 'cap' && r.amt.n >= 1 && ['shop', 'boat'].includes(objs(r).join())) nobody(`Nobody in Port Verbatim has more than one ${objs(r)[0]}.`);
  const list = objs(r).filter((o) => !(A === 'open' && o === 'shop')), { goods, none, odd } = goodsOf(list, A);
  const gone = none.length ? parts({ do: 'ban', act: 'own', obj: none[0] }).absent : '';
  if (gone && !goods.length && !odd.length) throw new Nobody(gone);
  if (gone) t.absent = gone;
  t.shops = A === 'open' && objs(r).includes('shop'); t.goods = goods?.length ? goods : null;
  if (r.do === 'ration') t.verbs = ['buy'];
  else if (r.do === 'subsidise' && r.amt.unit === 'item' && !r.amt.good) {
    if (list.length !== 1 || list[0] === 'goods') no('I can hand out one kind of thing at a time.'); t.goods = goods.filter((g) => MADE.has(g) && !GOODS[g].live); if (!t.goods.length) no(`The shops have no ${named(list[0])}. The town cannot give away what it cannot buy.`);
    if (r.at || r.when?.hours || r.amt.each === 'street') no('It is handed out at the town’s own counter, in the morning.'); if (r.amt.each) no(NOTE.goods); r.act = r.act === 'own' || r.act === 'buy' || r.act === 'give' ? undefined : r.act; if (r.act) no(NOTE.goods); delete r.act; t.verbs = ['dole']; unsaid(t); return; }
  else if (!A) { if (goods) { r.act = 'buy'; t.verbs = ['buy']; } else t.verbs = [r.amt.each === 'household' ? 'dwell' : 'reside']; }
  else if (A === 'kill' || A === 'surrender') {
    const both = A === 'kill' && ['ban', 'schedule', 'license', 'cap'].includes(r.do) && !(r.do === 'cap' && r.amt?.unit === 'item'); t.verbs = both ? ['gather', 'surrender']
      : ['surrender'];
    if (!both) r.act = 'surrender';
  } else if (A === 'smuggle') { t.verbs = ['import', 'export']; t.on = { covert: true }; t.figure('nobody smuggles until another law makes it pay');
  } else if (A === 'mislabel') { if (r.do !== 'ban') no(unseen(A)); t.verbs = ['sell', 'swap']; t.on = { alias: true }; t.figure('nobody gives a thing a false name until another law makes it pay');
  } else if (A === 'lend') {
    if (r.amt?.unit === 'pct') nobody('Nobody in Port Verbatim charges interest.'); if (r.do !== 'ban') no(unseen(A));
    if (r.at && !r.at.every((w) => w === 'home' || w === 'town' || QUARTER[w] || STREETS.has(w))) nobody(`Nobody in Port Verbatim lends anything ${PLACE[r.at[0]].say}.`);
    t.verbs = ['lend']; t.figure('people here lend only to get round another law');
  } else if (A === 'fish') { t.goods ??= OBJ.fish.goods; t.verbs = ['gather', 'make']; }
  else if (A === 'music') { r.act = 'noise'; r.who ??= ['tavernkeeper']; t.verbs = ['operate'];
    t.drop('The only music I can hear is in a tavern.'); }
  else if (A === 'live') t.verbs = [r.amt?.unit === 'person' || r.amt?.each === 'household' ? 'dwell' : 'reside'];
  else if (A === 'hire' && r.amt?.unit === 'person') t.verbs = ['employ'];
  else if (A === 'rent') { t.verbs = ['let']; t.goods ??= odd.length ? null : [LETTING.service]; }
  else if (t.out || t.verbs.length) t.verbs = t.out ? ['roam'] : t.verbs;
  else if (!ACT[A].verbs.length || ACT[A].need.some((f) => f !== 'strays' && f !== 'wages')) no(unseen(A));
  else t.verbs = ACT[A].verbs.slice();
  if (odd.length) {
    const note = A === 'rent' ? NOTE.house : `I keep no count of ${named(odd[0])}.`; if (!t.goods) no(note);
    t.drop(note); const l = list.filter((o) => !odd.includes(o)); r.obj = l.length > 1 ? l : l[0];
  }
  if (t.goods && !t.goods.some((g) => t.verbs.some((v) => !CAN[v] || CAN[v](g))))
    nobody(`No one in Port Verbatim can ${ACT[r.act].say.replace('%', named(objs(r)[0]))}${ACT[r.act].say.includes('%') ? ''
      : ` ${named(objs(r)[0])}`}.`);
  unsaid(t);
}

// ---- who, where, when -----------------------------------------------------------------------------------------------------------
/** Two facts about one person, both to be true. */
function both(a, b) {
  const o = { ...a, ...b };
  if (a.moneyOver !== undefined && b.moneyOver !== undefined) o.moneyOver = Math.max(a.moneyOver, b.moneyOver);
  if (a.moneyUnder !== undefined && b.moneyUnder !== undefined) o.moneyUnder = Math.min(a.moneyUnder, b.moneyUnder);
  if (a.owns && b.owns) o.owns = [...a.owns, ...b.owns]; return o;
}
const FACT = { unemployed: { jobless: true }, rich: { moneyOver: RICH }, poor: { moneyUnder: POOR } };
/** The people a scope names, as facts the engine knows: any one of the list will do. exception: nobody may be left out of it. */
function people(t, s, exception, more = {}) {
  let and = { ...more }; const trade = [], role = [], alone = [], gone = [], lost = [], all = !s.who
    || s.who.some((w) => w === 'everyone' || w === 'household');
  for (const x of s.is ?? []) {
    if (x === 'idle') and = both(and, { jobless: true }); else if (x === 'homeless') and = both(and, { homeless: true });
    else if (x === 'hungry') { and = both(and, { hungry: true }); t.figure('the hungry are people who went without supper last night'); today(t, 'hungry', 'hungry'); }
    else if (x === 'in_debt') { and = both(and, { owes: true }); t.figure('to be in debt is to have less than nothing in the purse, or to owe rent'); today(t, 'owes', 'in debt'); }
    else no(`I cannot tell who ${STATE[x].one}.`);
  }
  if (all) return [and];
  for (const w of s.who) {
    if (w === 'magistrate') { gone.push(w); t.figure('the magistrate is you, and you are not in the register'); continue; }
    const e = WHO[w].trade;
    if (FACT[w]) { alone.push(FACT[w]); if (w !== 'unemployed') t.figure(w === 'rich' ? `the rich are people with more than ${money(RICH)}`
      : `the poor are people with less than ${money(POOR)}`); }
    else if (ROLE_NAMES.includes(w)) { role.push(w); if (w === 'merchant') t.figure('the merchants are the people who own a business'); if (w === 'guard') t.figure('the town has one constable'); if (w === 'priest') t.figure('the town has one vicar'); }
    else if (w === 'child') { gone.push(w); t.figure('there are no children in the register'); } else if (e === null) gone.push(w); else if (e[0] === '!') lost.push(w);
    else trade.push(e);
  }
  const note = (w) => `The register has no word for ${WHO[w].many}.`;
  if (lost.length && (exception || lost.length === s.who.length)) no(note(lost[0]));
  for (const w of lost) t.drop(note(w));
  const alts = [...(trade.length ? [{ trade: uniq(trade) }] : []), ...(role.length ? [{ role }] : []), ...alone];
  if (gone.length && !exception) { const say = `There are no ${WHO[gone[0]].many} in the register.`; if (!alts.length) nobody(say);
    t.absent ||= `${say} I expect full compliance.`; }
  // the register has one word for both
  s.who = uniq(s.who.filter((w) => !lost.includes(w)).map((w) => (w === 'docker' ? 'labourer' : w)));
  return alts.map((a) => both(a, and));
}

const QUARTER = { docks: 'quay', market: 'market', hill: 'hill' };
const street = (q) => SPOTS.filter((s) => STREETS.has(s.key)
  && SPOTS[s.id].quarter === DATA.PLACES.findIndex((p) => p.name === q)).map((s) => s.key);
/** Where a law holds: {} for everywhere, a whole quarter, or a set of spots; null where nobody ever goes. */
function where(t, at) {
  if (!at || at.includes('town') || t.out) return {}; const home = t.verbs.some((v) => HOMELY.has(v)),
    kept = t.verbs.some((v) => STATES.has(v));
  if (t.door) return at.includes('hill') ? { place: 'hill' } : at.includes('street') ? {} : { spots: spotMask(at) };
  if (at.includes('home')) return home ? {} : no(NOTE.inside);
  if (t.verbs[0] === 'sleep') { const bed = at.filter((w) => QUARTER[w] || STREETS.has(w) || w === 'street');
    if (!bed.length) nobody(`Nobody in Port Verbatim sleeps ${PLACE[at[0]].say}.`); if (bed.length > 1 && bed.includes('street')) no(NOTE.within); if (bed[0] === 'street') return { spots: ARCH }; at = bed; }
  if (at.length === 1 && QUARTER[at[0]]) return { place: QUARTER[at[0]] };
  if (!home) { const m = spotMask(at); if (m && (t.verbs[0] === 'roam' || t.habit !== undefined) && at.every((w) => EMPTY.has(w))) t.figure('nobody goes there unless another law sends them'); return m ? { spots: m } : null; }
  // what people keep, and where they live, is looked up at their own door: only a street or a quarter says anything about it
  if (at.includes('street') && !kept) return {}; if (at.includes('street') && KEEPS.has(t.r.act) && t.r.do !== 'require') nobody(`Whoever keeps ${t.goods ? named(objs(t.r)[0]) : 'anything'} keeps them at home, not in the street.`);
  const lost = at.find((w) => !STREETS.has(w) && !QUARTER[w]);
  if (lost && KEEPS.has(t.r.act) && ['ban', 'cap', 'tax', 'schedule', 'license'].includes(t.r.do)) { if (at.some((w) => STREETS.has(w) || QUARTER[w])) no(NOTE.within);
    nobody(`Whoever keeps ${t.goods ? named(objs(t.r)[0]) : 'anything'} keeps them at home, not ${PLACE[lost].say}.`); }
  if (lost) no(`I look for it where people live. I cannot tell what is ${PLACE[lost].say}.`);
  return { spots: spotMask(at.flatMap((w) => (STREETS.has(w) ? [w] : street(QUARTER[w])))) };
}

/** Spots where nobody has any business of their own: tried in the real town, a week on two seeds. */
const ARCH = 1 << SPOTS.find((x) => x.key === 'arch').id, EMPTY = words('square granary courthouse church lockup arch');

const WD = { mon: [0], tue: [1], wed: [2], thu: [3], fri: [4], sat: [5], sun: [6], weekend: [5, 6], weekday: [0, 1, 2, 3, 4],
  market_day: [5], holy_day: [6],
  festival: [] };
const FULL = 4095;
/** The week as seven days of twelve blocks. Hours that cross midnight run on into the next day, as "Saturday night" does. */
function week(w) {
  const m = new Array(7).fill(0), days = w?.days ? uniq(w.days.flatMap((d) => WD[d])) : [0, 1, 2, 3, 4, 5, 6];
  const from = w?.hours ? w.hours[0] / 2 : 0, long = w?.hours ? ((w.hours[1] - w.hours[0] + 24) % 24) / 2 : 12;
  for (const d of days) for (let k = from; k < from + long; k++) m[(d + (k >= 12 ? 1 : 0)) % 7] |= 1 << k % 12;
  return m;
}
/** The fewest pairs of hours and days that make up that week. */
function spans(m) {
  const out = []; for (const x of uniq(m)) {
    if (!x) continue; const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => m[d] === x), when = days.length < 7 ? { days } : {};
    if (x === FULL) { out.push(when); continue; }
    const on = (h) => (x >> h) & 1, runs = []; for (let h = 0; h < 12; h++) if (on(h) && (h === 0 || !on(h - 1))) { let e = h;
      while (e < 12 && on(e)) e++; runs.push([h, e]); }
    if (days.length === 7 && runs.length > 1 && runs[0][0] === 0 && runs.at(-1)[1] === 12) { const [, e] = runs.shift();
      runs.at(-1)[1] = e; }
    for (const [a, b] of runs) out.push({ when: { from: a * 2, to: b * 2 }, ...when });
  }
  return out;
}
function when(t, w, outside = false) {
  if (!w) return [{}]; if (w.season || w.weather) no(NOTE.weather);
  if (w.hours && t.verbs.some((v) => DAWN.has(v))) no(NOTE.dawn);
  if (w.days?.includes('festival')) { const say = 'There is no festival in the calendar.'; if (w.days.length === 1 && !outside) nobody(say);
    t.absent ||= `${say} I expect full compliance.`; }
  return spans(outside ? week(w).map((x) => FULL & ~x) : week(w));
}

// ---- exceptions ------------------------------------------------------------------------------------------------------------------
/** Everybody and everything let off, as a list of which any one will do. A plain exception for goods is taken out of the law's own goods.
 * */
function exceptions(t) {
  const out = []; for (const s of t.r.unless ?? []) {
    for (const k of ['to', 'after']) if (s[k]) no(NOTE[k]); if (s.that) no(`I cannot tell which ones are ${THAT[s.that].say}.`);
    let more = {}, none = false; for (const c of s.if ?? []) { const f = fact(t, c); if (f === false) none = true; else if (f !== true) more = both(more, f); }
    if (none) continue;
    let good = null; if (s.obj) {
      if (t.verbs.some((v) => PLAIN.has(v))) no('That law is about no thing, so I cannot leave one out.');
      const x = goodsOf(objs(s), t.r.act); if (x.odd.length) no(`I keep no count of ${named(x.odd[0])}.`); if (!x.goods.length) continue;
      good = x.goods;
      if (only(s, 'obj')) { t.goods = (t.goods ?? REAL).filter((g) => !good.includes(g));
        if (!t.goods.length) no('The exception covers the whole law.'); continue; }
    }
    if (t.habit !== undefined && s.at?.includes('home')) { if (t.door || t.twice) no('The exception covers the whole law.'); if (s.at.length === 1) continue; }
    if (t.out && s.at) { if (s.at.every((w) => w === 'home')) continue; no('I can see who is out. I cannot see where they are going.'); }
    if (t.verbs[0] === 'hold' && only(s, 'at') && s.at.join() === 'home') nobody(`Whoever keeps ${t.goods ? named(objs(t.r)[0]) : 'anything'} keeps it at home already.`);
    if (t.verbs[0] === 'hold' && s.at?.every((w) => SPOT.has(w))) { t.figure(`nobody keeps anything of their own ${PLACE[s.at[0]].say}`); continue; }
    const p = where(t, s.at); if (!p) continue; const place = p.place ? { place: [p.place] } : p,
      who = people(t, s, true, more).filter((f) => f);
    for (const f of who) for (const h of when(t, s.when)) { const e = { ...f, ...place, ...(good && { good }), ...h };
      if (!Object.keys(e).length) no('The exception covers the whole law.'); out.push(e); }
  }
  if (out.length > 12) no('There are too many exceptions for one law.'); return out;
}

// ---- how much ----------------------------------------------------------------------------------------------------------------------
/** A figure set against today's, the usual or last week's becomes a fixed sum, once. One for each kind of thing. */
function against(t) {
  const { r } = t, a = r.amt; if (a.of === 'wage' && r.act !== 'rent') no('I cannot set a price by a wage.');
  const isWage = WAGES.has(r.act), rent = r.act === 'rent'; if (!(PRICES.has(r.act) || isWage)
    || (a.unit !== 'pct' && !isMoney(a))) no(NOTE.stock);
  const say = a.unit === 'pct' ? PART[a.n] ?? `${a.n} percent of ` : `${money(coins(a))} above `, fix = (x) => Math.max(a.n ? 1 : 0,
    Math.min(MOST, Math.round(a.unit === 'pct' ? x * a.n / 100 : x + coins(a))));
  if (isWage) {
    if (a.of !== 'now') t.drop('I know only today’s wage. I have used that.'); const w = t.read('wage');
    if (!(w > 0)) no('I have no wage to go by.');
    const c = fix(w * blocks(t)); t.figure(`${say}today’s average wage is ${money(c)} a day`); r.amt = { ...sum(c), per: 'day' };
    return null;
  }
  if (rent && a.of === 'wage') { const w = t.read('wage'); if (!(w > 0) || a.unit !== 'pct') no('I have no wage to go by.'); const c = fix(w * blocks({ ...t, r: { act: 'work' } }) * 7);
    t.figure(`${say}a week’s wages is ${money(c)} today`); r.amt = sum(c); return null; }
  if (rent) { const x = t.read('rent')?.[a.of]; if (!(x > 0)) no('I have no rent to go by.'); const c = fix(x);
    t.figure(`${say}${WHOSE[a.of]} rent is ${money(c)}`); r.amt = sum(c); return null; }
  const each = []; for (const g of t.goods ?? REAL) {
    const x = a.of === 'cost' ? t.read('cost', g) : t.read('price', g)?.[a.of], many = named(NAME(g)); if (a.of === 'cost' && x > 0) { each.push([g, fix(x)]); t.figure(`${say}what it costs to make ${many} is ${money(fix(x))}`); continue; }
    if (!(x > 0)) { t.drop(`I have no price for ${many} to go by.`); continue; }
    each.push([g, fix(x)]); t.figure(`${say}${WHOSE[a.of]} price of ${many} is ${money(fix(x))}`);
  }
  if (!each.length) no('I have no price to go by.'); if (each.length === 1 && (t.goods?.length ?? 2) === 1) { r.amt = sum(each[0][1]);
    return null; }
  return each.map(([g, amount]) => ({ amount, good: [g] }));
}
/** A count by the month or the year is kept by the week. Returns the count and the period; free: what a count with no period means. */
function counted(t, free) {
  const a = t.r.amt, per = ['item', 'sale', 'person'].includes(a.per) ? undefined : a.per;
  if (per === 'month' || per === 'year') { const n = a.n && Math.max(1, Math.round(a.n * WEEKS[per]));
    t.r.amt = { ...a, n, per: 'week' }; t.figure(`counted by the week, that is ${n}`); return { n, period: 'week' }; }
  if (!per && free) t.r.amt = { ...a, per: free }; return { n: a.n, period: per ?? free };
}
/** Hours, in the blocks of two the town lives by. */
function inBlocks(t, up) {
  const { n, period } = counted(t, 'day'), b = n && Math.max(1, up ? Math.ceil(n / 2) : Math.floor(n / 2));
  if (b * 2 !== n) { t.r.amt = { ...t.r.amt, n: b * 2 }; t.figure(`in blocks of two hours, that is ${b * 2}`); }
  return { n: b, period };
}
/** A bounty in goods: worth what they cost today, and handed over the counter. */
function inKind(t, a) {
  const { goods } = goodsOf([a.good], 'buy'), g = goods?.find((x) => MADE.has(x)); if (t.over || goods?.length !== 1 || g === undefined) no(`The town has no ${named(a.good)} to give.`);
  const x = t.read('price', g)?.now; if (!(x > 0)) no('I have no price to go by.'); t.figure(`that much ${OBJ[a.good].many} is worth ${money(Math.round(x * a.n))} today, and is paid in coins when the shops have none`);
  return { amount: x * a.n, kind: { good: g, n: a.n } };
}
/** What is paid each time, or each week, for a tax, a bounty or a grant. */
function due(t) {
  const { r } = t, a = r.amt, v = t.verbs[0], week = STATES.has(v) || v === 'let';
  if (a.good && r.do === 'bounty' && a.unit === 'item') return inKind(t, a); if (a.good || !(isMoney(a) || a.unit === 'pct')) no(NOTE.goods);
  const rest = t.over ?? {}; if (a.unit === 'pct') { if (FREE.has(v)) no(NOTE.share);
    if (STATES.has(v)) t.figure(r.do === 'tax' ? 'collected once a week' : 'paid once a week'); return { percent: a.n, ...rest }; }
  const c = coins(a), per = ['item', 'sale', 'person'].includes(a.per) ? undefined : a.per;
  if (t.over && !week && (per || BLOCKS.has(v))) no(COND.qty);
  if (week) {
    const flat = (a.per === 'person' && v !== 'reside') || a.each === 'household';
    if (!per) { if (v === 'reside' || v === 'dwell') r.amt = { ...a, per: 'week' };
      else t.figure(r.do === 'tax' ? 'collected once a week' : 'paid once a week'); }
    let amount = c * WEEKS[per ?? 'week']; if (amount > MOST) { amount = MOST; r.amt = { ...a, n: MOST / 2, unit: 'coin', per: 'week' };
      t.drop(`${money(MOST)} a week is the most I can collect.`); }
    return { amount, ...(flat && { flat: true }), ...(t.over && { over: t.over.over }) };
  }
  if (v === 'roam' || v === 'sleep' || v === 'attend') { if (!per) r.amt = { ...a, per: 'day' }; return { amount: c * (per === 'day' || !per ? 1 : WEEKS[per]), flat: true, period: per && per !== 'day' ? 'week' : 'day' }; }
  if (BLOCKS.has(v)) { if (!per) r.amt = { ...a, per: 'day' }; return { amount: c * WEEKS[per ?? 'day'] / 7 / blocks(t) }; }
  if (per === 'day') return { amount: c, flat: true, period: 'day' };
  if (per) return { amount: c * WEEKS[per], flat: true, period: 'week' };
  if (a.per === 'person') { r.amt = { ...a, per: 'week' }; return { amount: c, flat: true, period: 'week' }; }
  return { amount: c, ...((a.per === 'sale' || v === 'evict') && { flat: true }), ...rest };
}
/** A limit from above or below: on a price, a wage, a count, or what is kept. */
function limit(t) {
  const { r } = t, cap = r.do === 'cap', v = t.verbs[0], kinds = t.goods?.length ?? 1;
  if (r.amt?.of) { const each = against(t); if (each) return each.map((x) => ({ effect: r.do === 'cap' ? 'cap' : 'floor', ...x })); }
  const a = r.amt; const least = (n, period) => { const days = r.when?.days && period === 'day'
    ? spans(week(r.when)).flatMap((x) => x.days ?? []).length || 7 : 0;
    return [{ effect: 'require', limit: days ? n * days : n, ...(period && { period: days ? 'week' : period }) }]; };
  const most = (n, period) => [{ effect: 'ban', over: n, ...(period && { period }) }];
  if (HOLDS.has(r.act)) {
    const wide = objs(r).some((o) => (o === 'goods' ? 2 : OBJ[o].goods?.length) > 1);
    if (!cap && kinds > 1 && (wide || a)) no(NOTE.one); if (cap && kinds > 1) t.drop('I count each kind by itself.');
    if (a && a.unit !== 'item' && !isMoney(a)) no(NOTE.stock); const n = !a ? 1 : t.goods?.[0] === COIN ? coins(a) : a.n;
    if (cap) return most(n); return t.goods ? t.goods.map((g) => ({ ...least(n)[0], good: [g] })) : least(n);
  }
  if (t.habit !== undefined) {
    if (!a && !ERRANDS.has(v)) return least(1); if (!a) return least(1, 'week');
    if (!['item', 'time', 'hour'].includes(a.unit)) no(NOTE.custom); const { n, period } = counted(t, 'week');
    if (a.unit === 'hour') t.figure('one turn counts as an hour'); return cap ? most(n, period) : least(n, period); }
  if (t.crowd) return [{ effect: 'ban', crowd: t.crowd }];
  if (v === 'sleep' || v === 'attend') {
    const usual = v === 'sleep' || (r.when?.hours && !r.when.days) ? 'day' : 'week'; if (!a) return least(1, v === 'sleep' && r.when?.hours ? undefined : usual);
    if (!a.per) r.amt = { ...a, per: usual }; if (!['hour', 'time', 'item'].includes(a.unit)) no(unseen(r.act));
    const { n, period } = a.unit === 'hour' ? inBlocks(t, true) : counted(t, usual); return least(n, period); }
  if (!a) return least(1, v === 'reside' ? undefined : r.when?.days || !BLOCKS.has(v) ? 'week' : 'day');
  if (isMoney(a) && t.needy && !cap) { const { period } = counted(t, 'week'); r.obj = 'coin'; t.goods = [COIN]; return least(coins(r.amt), period); }
  if (isMoney(a)) {
    if (WAGES.has(r.act)) { const per = WEEKS[a.per] ? a.per : 'day', b = blocks(t), w = t.read('wage');
      if (a.per !== per) r.amt = { ...a, per };
      if (w > 0 && !t.figures.length) t.figure(`the average wage today is ${money(Math.round(w * b))} a day`);
      return [{ effect: r.do, amount: Math.min(2000, coins(a) * WEEKS[per] / 7 / b) }]; }
    if (!PRICES.has(r.act)) no(NOTE.share); if (v === 'let' && a.per === 'person') no('I count rent by the house, not by the head.');
    const amount = coins(a) * (v === 'let' ? WEEKS[a.per] ?? 1 : 1); if (v !== 'let' && a.per) r.amt = omit(a, 'per');
    return [{ effect: r.do, amount: Math.min(2000, amount) }];
  }
  if (a.unit === 'hour') { if (!BLOCKS.has(v)) no(unseen(r.act)); const { n, period } = inBlocks(t, !cap); return cap ? most(n, period)
    : least(n, period); }
  if (a.unit === 'time' && v === 'work' && cap) { if (!a.per) r.amt = { ...a, per: 'week' }; t.figure(`${count(a.n, 'working day')} of ten hours`); return most(a.n * DAY / 2, 'week'); }
  if (a.unit === 'person') { if (v !== 'dwell' && v !== 'employ') no(NOTE.crowd); return cap ? most(a.n) : least(a.n); }
  if (a.unit === 'item') { const over = cap && v === 'surrender', { n, period } = counted(t, over || !cap ? 'week' : undefined); if (over) return [{ effect: 'ration', limit: n, period }];
    return !cap ? least(n, period) : v === 'buy' && period ? [{ effect: 'ration', limit: n, period }] : most(n, period); }
  return no(NOTE[a.unit] ?? NOTE.share);
}
/** Goods the town hands out: so many to each, by the day or by the week. */
function gift(t) {
  const { r } = t, a = r.amt, days = r.when?.days, per = a.per === 'day' || (days && a.per !== 'week' && a.per !== 'month') ? 'day' : 'week'; if (a.per === 'month' || a.per === 'year') no('I can hand things out by the day or by the week.');
  if (!(a.n >= 1)) no(NOTE.goods); if (!days && a.per !== per) r.amt = { ...a, per }; t.figure('taken from the store, then bought from the shops while there is money');
  return { effect: 'subsidy', gives: a.n, period: per };
}
/** The effect and its figures: one for each kind of thing where the figures differ. */
function effects(t) {
  const { r } = t;
  switch (r.do) {
    case 'ban': case 'schedule': return [{ effect: 'ban' }];
    case 'license': { if (!r.amt) { r.amt = { n: 5, unit: 'coin' }; t.figure('a licence costs five shillings'); }
      else if (r.amt.per) { r.amt = omit(r.amt, 'per'); t.drop('A licence is paid for once.');
        } return [{ effect: 'license', amount: coins(r.amt) }]; }
    case 'ration': { if (!t.goods || t.goods.some((g) => GOODS[g].coin)) no(NOTE.stock); if (r.amt.of) no(NOTE.stock);
      const { n, period } = counted(t, 'week'); return [{ effect: 'ration', limit: n, period }]; }
    case 'tax': return [{ effect: 'tax', ...due(t) }];
    case 'subsidise': if (t.verbs[0] === 'dole') return [gift(t)];                                                       // falls through
    case 'bounty': return [{ effect: 'subsidy', ...due(t) }];
    default: return limit(t);
  }
}

// ---- all of it together ----------------------------------------------------------------------------------------------------------------
/** "Every house pays 5 shillings": once for the house, whoever wrote it, and not once for everybody who sleeps there. */
function byHouse(r) {
  if ((r.do === 'tax' || r.do === 'subsidise') && (!r.act || r.act === 'live') && !r.obj && r.who?.join() === 'household' && isMoney(r.amt ?? {}) && !r.amt.each && r.amt.per !== 'person')
    { delete r.who; r.amt = { ...r.amt, each: 'household' }; }
}
function build(t) {
  const { r } = t; if (childless(r)) nobody('There are no children in the register.'); plainer(t); byHouse(r); actAndThing(t);
  const pays = r.do === 'subsidise' || r.do === 'bounty';
  if (pays && r.reward !== undefined) { delete r.reward; t.drop(NOTE.reward); }
  const oath = pays && t.verbs.join() === 'report' && [].concat(r.pen ?? []).map((p) => p.kind).join() === 'fine', sham = oath || (pays && t.on?.wild === true), turned = r.do === 'cap' && t.verbs.join() === 'surrender';
  if (turned && r.who?.join() === 'household') { delete r.who; r.amt = { ...r.amt, each: 'household' }; }
  if (oath) { t.on = { ...t.on, sworn: true }; t.figure('the fine is for a false report'); }
  if (turned) { delete r.pen; delete r.reward; t.figure('the counter stops there, so nobody is fined'); }
  if (pays && !sham && r.pen) { delete r.pen; t.drop('Nobody can break this law, so I have left out the penalty.'); }
  const fine = turned || (pays && !(sham && r.pen)) ? {} : { ...penaltyOf(t), ...rewardOf(t) }, by = r.amt?.each;
  if (by === 'person') r.amt = omit(r.amt, 'each');
  else if (by && !(by === 'household' && (turned || ['hold', 'dwell'].includes(t.verbs[0])))) {
    if (by !== 'household') no(`I count people and houses. I cannot count by the ${by}.`);
    r.amt = omit(r.amt, 'each'); t.drop('I count each person, not each house.');
  }
  const each = r.amt?.each && (turned || t.verbs[0] === 'hold') ? { each: 'household' } : {};
  const who = people(t, r, false, t.more); if (t.shops && !who.some((f) => f.trade || f.role)) for (const f of who) f.trade = SHOPS;
  const place = where(t, r.at); if (!place) nobody(`No one in Port Verbatim has any business ${PLACE[r.at[0]].say}.`);
  const let_ = exceptions(t), hours = when(t, r.when, r.do === 'schedule'), what = effects(t), laws = [];
  if (!hours.length) no('That leaves no hour when the law applies.');
  if (hours.length > 1 && what.some((x) => x.period)) no('I can count over one stretch of hours, not two.');
  if (t.home) r.at = ['home']; if (t.twice) r.at = t.twice; if (t.gated) r.unless = [...(r.unless ?? []), t.gated];
  const adds = ['tax', 'subsidy', 'license'].includes(what[0].effect);
  for (const { good = t.goods, ...x } of what) who.forEach((f, i) => { for (const h of hours) {
    const free = [...(adds ? who.slice(0, i) : []), ...let_], one = free.length === 1
      && only(free[0], 'trade', 'place', 'moneyOver', 'moneyUnder', 'jobless', 'homeless', 'role');
    laws.push({ effect: x.effect, on: { verb: t.verbs, ...(good && { good }), ...t.on, ...(r.act === 'noise' && { noise: LOUD }) },
      ...(Object.keys(f).length && { who: f }),
      ...(free.length && { exempt: one ? free[0] : free }), ...h, ...place, ...each, ...omit(x, 'effect'), ...fine,
      ...(t.habit !== undefined && { habit: t.habit, ...(t.door && { door: true }) }), ...(t.gate && { gate: t.gate }), ...(t.to && { heirs: t.to }), ...(t.needy && { needy: t.needy }) });
  } });
  if (t.twice) laws.push(...laws.map((l) => ({ ...omit(omit(l, 'spots'), 'place'), door: true })));
  return laws;
}
/**
 * What the town did last week, for a law that forbids: nobody may have done it, or come near the limit. Mr Tench says so and seals it all the
 * same, because people may take it up. Only counts and prices the town keeps are read here, and only when every part of the law is idle.
 */
const SEEN = words('steal evict release breed report gather export surrender import');
function idle(l, F) {
  const { verb, good } = l.on, all = (test) => !!good && good.every(test);
  if (l.on.covert || l.on.alias || l.on.about || l.gate) return null;
  if (l.effect === 'cap' && verb[0] === 'let') return F.top?.rent <= l.amount ? 'no landlord asks that much today' : null;
  if (l.effect === 'cap' && verb.includes('sell')) return all((g) => F.top?.[g] <= l.amount) ? 'no shop asks more than that today' : null;
  if (l.effect !== 'ban') return null;
  if (verb[0] === 'hold') return all((g) => F.most?.[g]?.[l.each ? 1 : 0] <= (l.over ?? 0)) ? `nobody keeps ${l.over ? 'that many' : 'any'} today` : null;
  if (verb[0] === 'operate') { const w = l.when, all = l.who?.trade ?? null, on = Object.entries(F.open ?? {}).filter(([k]) => !all || all.includes(k)), inside = (s) => (w.from < w.to ? s >= w.from / 2 && s < w.to / 2 : s >= w.from / 2 || s < w.to / 2);
    return !l.over && Number.isFinite(w?.from) && !w.days && on.length && on.every(([, h]) => h.every((s) => !inside(s))) ? 'nobody is open at that hour today' : null; }
  if (l.over || !F.did || !verb.every((v) => SEEN.has(v) || (v === 'sell' && good && verb.length === 1))) return null;
  const n = Object.entries(F.did).filter(([k]) => { const [a, g] = k.split(':'); return (verb.includes(a) || (verb[0] === 'sell' && ['buy', 'covert', 'relabel', 'swap', 'resell', 'circle'].includes(a)) || (a === 'nightrun' && (verb.includes('export') || verb.includes('import')))) && (!good || good.includes(g)); });
  return n.some(([, q]) => q > 0) ? null : verb[0] === 'sell' ? 'nobody sold any last week' : 'nobody did this last week';
}

/**
 * One rule as engine laws. from: how many laws the same statute has already, so that ids run on; both it and `facts` may be left out.
 * Returns { laws, rule, left, figures, absent, used }. laws is empty when `absent` says that it touches nobody, or `left` why it cannot
  * run.
 */
export function translate(rule, { id = 'new', facts = {}, from = 0 } = {}) {
  const asked = settle(rule).rule, t = desk(structuredClone(asked), facts),
    stop = (left, absent) => ({ laws: [], rule: asked, left, figures: [], absent, used: {} });
  let laws; try { laws = build(t); } catch (e) {
    if (e instanceof Nobody) return stop([], e.message); if (e instanceof Cannot) return stop([e.message], ''); throw e; }
  if (from + laws.length > MAX_PARTS) return stop([`This would be ${count(from + laws.length, 'law')} in one. I can write eight.`], '');
  laws = laws.map((l, k) => structuredClone({ id: `${id}.${from + k + 1}`, statute: id, ...l }));
  if (laws.some((l) => validate(l, DATA).length)) return stop(['I cannot put that into the book.'], '');
  const quiet = laws.map((l) => idle(l, facts)); if (quiet.length && quiet.every(Boolean)) t.figure(quiet[0]);
  return { laws, rule: t.r, left: t.left, figures: t.figures, absent: t.absent ?? '', used: t.used };
}

/** Figures kept from the day a law was sealed, laid over today's. Kept ones win. */
export function keepFacts(kept = {}, today = {}) {
  const o = { ...today }; for (const [k, v] of Object.entries(kept)) o[k] = v && typeof v === 'object' && k !== 'rent'
    ? { ...o[k], ...v } : v; return o;
}
/** A whole typed law: up to four rules under one id, eight engine laws in all. rules: what will run, in the order given. */
export function translateAll(rules, { id, facts } = {}) {
  const o = { laws: [], rules: [], left: [], figures: [], absent: '', used: {} };
  for (const r of rules) {
    const x = translate(r, { id, facts, from: o.laws.length }); o.laws.push(...x.laws); o.rules.push(x.rule); o.absent ||= x.absent;
    o.left = uniq([...o.left, ...x.left]); o.figures = uniq([...o.figures, ...x.figures]); o.used = keepFacts(x.used, o.used);
  }
  return o;
}

// ---- the town's figures ----------------------------------------------------------------------------------------------------------------
const cents = (x) => Math.round(x * 100) / 100, mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/**
 * What the clerk may measure against, in engine coins. usual: the first week of the town, before anybody wrote a law; last: last week.
 * rent is for a whole house. blocks: how many two-hour blocks a day each kind of firm opens. chest is for "enough for 800 meals".
 */
export function factsOf(town) {
  const first = town.weeks[0], last = town.weeks.at(-1), top = {}, price = {}, blocks = {};
  town.names.forEach((k, g) => {
    if (GOODS[k].coin || GOODS[k].service) return; const makers = town.F.filter((f) => f.mine.some((c) => c.out === g));
    const now = makers.length ? mean(makers.map((f) => f.price[g])) : town.street[g], at = (w) => w && (w.price[k] ?? w.street[k]);
    top[k] = cents(Math.max(town.street[g], ...makers.map((f) => f.price[g]))); price[k] = { now: cents(now), usual: cents(at(first) ?? GOODS[k].base), last: cents(at(last) ?? now) };
  });
  const lived = town.H.filter((x) => x.owner >= 0 && x.folk.length), let_ = lived.filter((x) => !x.folk.includes(x.owner));
  const beds = lived.length ? mean(lived.map((x) => x.ask / x.beds)) : 0, now = let_.length ? mean(let_.map((x) => x.ask))
    : LETTING.perBed * 2;
  // the weekly summary keeps rents by the bed: the same share of today's
  const rent = (w) => cents(w?.rents > 0 && beds > 0 ? now * w.rents / beds : now);
  for (const k of FIRMS) { const l = town.F.filter((f) => f.kind.kind === k.kind).map((f) => f.open.reduce((a, b) => a + b,
    0)).filter((n) => n > 0);
    blocks[k.kind] = l.length ? cents(mean(l)) : k.slots; }
  const stock = Object.fromEntries(town.names.map((k, g) => [k, Math.floor((town.store?.[g] ?? 0) + town.F.reduce((s, f) => s + (f.stock?.[g] ?? 0), 0))]));
  const cost = {}; town.names.forEach((k, g) => { const l = town.F.flatMap((f) => (f.paid ? f.mine.filter((c) => c.out === g).map((c) => f.wage / c.q + c.ins.reduce((s, [i, q]) => s + q * f.paid[i], 0)) : [])); if (l.length) cost[k] = cents(mean(l)); });
  top.rent = cents(Math.max(0, ...let_.map((x) => x.ask))); const R = town.R ?? [], most = town.R && Object.fromEntries(town.names.map((k, g) => [k, [Math.max(...R.map((r) => town.held(r, g))), Math.max(...town.H.map((x) => x.folk.reduce((s, i) => s + town.held(R[i], g), 0)))]]));
  const states = { hungry: R.filter((r) => r.hunger > 0).length, owes: R.filter((r) => r.money < 0 || (r.house >= 0 && town.H[r.house].owner !== r.id && town.H[r.house].arrears > 0)).length };
  const open = {}; for (const f of town.F) f.open.forEach((x, s) => { const h = (open[f.kind.trade] ??= []); if (x && !h.includes(s)) h.push(s); });
  return { day: town.day, stock, top, ...(town.R && { most, states, open }), did: { ...last?.n }, cost, price, rent: { now: cents(now), usual: rent(first), last: rent(last) }, wage: cents(town.wage), blocks,
    chest: Math.floor(town.treasury) };
}
