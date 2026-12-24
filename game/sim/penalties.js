// What each penalty is worth avoiding, and what it does to somebody: jail, forfeits, the stocks, town work, a shut shop, a lost job,
// banishment, warnings, fines by share or in kind, who is paid, and rewards for telling. Hooks of sim/features.js; laws.js asks dread().
// A single plain fine to the town never comes here: it is the engine's own business. Everything else is a list of steps, law.pen:
// { kind, sum (coins), pct (of the sum in hand), n (days, or how many), goods, to: 'victim' 'informer' 'constable' or a list of facts }.
// The law punishes the name it sees. Whoever trades under another's name fears for that name far less than for their own.
import { OBJ, WHO } from '../clerk/words.js';
import { AX, NIGHT, PLACES } from './data.js';

const list = (s) => new Set(s.split(' '));
export const PENALTIES = ['fine', 'warn', 'jail', 'seize', 'banish', 'shame', 'labour', 'close', 'dismiss'];
/** How many days, where the law does not say. */
export const TERM = { jail: 3, labour: 3, close: 7 };

// ---- which penalties can bite under which rule: for runs() and translate.js ------------------------------------------
/** Acts with something in hand that can be taken; acts of a shop; acts with somebody at the other end whom the town can find. */
const IN_HAND =
  list('own hoard sell buy swap make breed catch release import export smuggle steal give raise rent open noise fish drink kill surrender');
const SHOPS = list('sell make open work hire dismiss noise pay swap raise'), WRONGED = list('steal rent pay');
const LETS = list('house shop boat land');
/** Has this penalty anything to take hold of? If not, translate.js puts six shillings and says so. */
export function suits(r, p) {
  if (p.kind === 'seize' && r.act !== 'rent' && [].concat(r.obj).some((o) => LETS.has(o))) return false;
  if (p.kind === 'seize') return r.do === 'ration' || (r.do !== 'require' && IN_HAND.has(r.act));
  if (p.kind === 'close') return SHOPS.has(r.act) && !(r.act === 'raise' && [].concat(r.obj).some((o) => LETS.has(o)));
  return p.unit !== 'item' || (OBJ[p.good].goods?.length > 0 && !OBJ[p.good].goods.includes('*'));
}
/** Can the town find whoever is to have the fine, or the goods? roles: the words of features.js for what people are to each other. */
export function reaches(r, to, roles) {
  if (to === 'town' || to === 'informer' || to === 'finder' || to === 'guard') return true;
  if (to === 'victim') return WRONGED.has(r.act);
  if (to in WHO) return roles.includes(to) || (WHO[to].trade !== null && WHO[to].trade?.[0] !== '!') || to === 'unemployed';
  return ['idle', 'homeless', 'hungry', 'in_debt'].includes(String(to));
}

// ---- what a penalty is worth avoiding -----------------------------------------------------------------------------------
const OUT = PLACES.findIndex((p) => p.outside), GANG = [3, 7], STAND = [3, 8], within = (h, [a, b]) => h >= a && h <= b;
/** Verbs with no sum of money in them: a share is then a share of the purse. */
const SUMLESS = new Set(['operate', 'hire', 'dismiss', 'report', 'evict', 'gift', 'reside', 'dwell', 'employ', 'roam']);
const cap = (x, a, b) => Math.max(a, Math.min(b, x));
const SHIPPED = new Set(['import', 'export']), JUST = new Set(['buy', 'gather', 'steal']);
/** Strangers have no record: every offence is their first. */
const nth = (l, r) => r.caught?.get(l.statute) ?? 0, stepOf = (l, n) => l.pen[Math.min(l.pen.length - 1, n)];
/** A day's earnings, roughly. An owner's shop goes on without them, but not so well. */
const earns = (T, r) => (r.job >= 0 ? T.F[r.job].wage * 4 : r.firm >= 0 ? 16 : 0);
/** The shop that goes by this name, or, for what is done at work, the one this person works in. */
const shopIn = (T, r, verb) => T.F.find((f) => f.paper === r.id) ?? (verb === 'work' && r.job >= 0 ? T.F[r.job] : null);
const shopDay = (f) => { let s = 0; for (const c of f.mine) s += f.dem[c.out] * f.price[c.out]; return 6 + 0.35 * s; };
/** What an offence was about, in coins: the price of what changed hands. Where nothing did, what is in the purse. */
function sumOf(l, c, r) {
  const each = c.price > 0 ? c.price : l.effect === 'floor' ? l.amount : 0;
  return each > 0 && c.qty > 0 && !SUMLESS.has(c.verb) ? c.qty * each : Math.max(0, r.money);
}
function crowded(T) {
  let n = 0; for (const r of T.R) if (r.jail > 0) n++; for (const s of T.strangers) if (s.cell && s.away >= T.day) n++;
  return n >= T.D.TOWN.cells;
}
/** What it costs to send somebody else on town work. The law says who owes the work, not whose hands do it. */
const NEEDY = 60, handsFor = (T, n) => n * (GANG[1] - GANG[0] + 1) * T.wage * 0.8;
/** Days already owed are no worse for being owed twice. */
const drudgery = (T, r, n) => cap(T.day + n - r.toil, 0, n) * (0.9 * earns(T, r) + 2 + 4 * r.sloth);

const FEARED = {
  /** Lost wages, and the shame, less a bed and a supper: to the cold and hungry that is no punishment. Full cells frighten nobody. */
  jail: (T, r, n) => n * (earns(T, r) + 2 + 3 * r.honesty + 0.5 * r.friends.length - (r.house < 0 ? 6 : 0)
    - (r.hunger > 0 || r.money < 6 ? 5 : 0)) * (T.book.full ? 0.2 : 1),
  /**
   * Nothing more to lose for whoever is to stand there anyway. Worst for the respectable, who have friends to look away.
   * It drives custom from a shop, but fills a house people drink in.
   */
  shame(T, r) {
    if (r.stocks >= T.day) return 0; const f = shopIn(T, r, ''), trade = f === null || !f.retail ? 0 : f.kind.venue ? -20 : 1.5 * f.pot;
    return (4 + 7 * r.friends.length * (0.3 + r.honesty) + trade) / (1 + r.shamed);
  },
  labour(T, r, n) { const own = drudgery(T, r, n), paid = handsFor(T, n); return r.money > 2 * paid ? Math.min(own, paid) : own; },
  banish: (T, r) => (r.exile ? 8 : 40 + 21 * earns(T, r) + 10 * r.friends.length + (r.house >= 0 ? 20 : 0)),
  /** An owner has no job to lose. For the rest it depends on how soon there is another. */
  dismiss: (T, r) => (r.job < 0 ? 0 : earns(T, r) * (2 + 25 * T.idle / T.n) + 10 * Math.max(0, T.bond(T.R[T.F[r.job].purse], r))),
  /** Nobody can shut a shop somebody has not got. Whoever knows about names over doors is half open again already. */
  close(T, r, n, brain, verb) {
    const f = shopIn(T, r, verb); if (f === null) return 0; if (f.paper !== r.id) return Math.min(n, 14) * earns(T, r);
    return Math.min(n, 60) * shopDay(f) * (brain.know?.[AX.front * T.NG] ? 0.4 : 1);
  } };
/** Strangers have a purse, a thirst and a ship. */
const ABROAD = { jail: (n) => 6 * Math.min(n, 7), labour: (n) => 6 * Math.min(n, 7), shame: () => 8, banish: () => 50 };

/** The goods an offence was about: on the shelf of the shop where it happened, or in a private cupboard (f null). */
function shelf(T, r, p, g, place) {
  const f = T.F.find((x) => x.paper === r.id && x.place === place) ?? null, of = f ?? p;
  if (T.G[g].coin) return { f: null, g, n: Math.max(0, p.money) };
  for (const k of [g, ...T.kin[g]]) if (of.stock[k] >= 1) return { f, g: k, n: Math.floor(of.stock[k]) }; return { f, g, n: 0 };
}
const cheapest = (T, goods) => goods.map((k) => T.names.indexOf(k)).reduce((a, k) => (T.street[k] < T.street[a] ? k : a));
/** What is over a limit, for goods that are kept; what changed hands, for goods just come by; else all there is of it. */
const forfeit = (l, c) => (c.verb === 'hold' ? Math.ceil(c.qty - (l.over || 0)) : JUST.has(c.verb) ? c.qty : 1e9);
function dreadSeizure(B, T, l, who, brain) {
  if (SHIPPED.has(B.verb)) return 0;                              // the goods are at stake in any case: laws.js has counted them
  if (B.verb === 'let') return 8 * B.price; if (B.good < 0) return 0;
  const n = forfeit(l, B), v = 0.8 * T.street[B.good]; if (n < 1e9) return Math.max(0, n) * v;
  return v * (brain.stock ? Math.max(B.qty, shelf(T, who, brain, B.good, B.at).n) : B.qty);
}
/** What the penalty of law l is worth avoiding, in coins, before the odds. The act is in the book: verb, good, qty, price, side, at. */
export function dread(B, l, who, brain) {
  const T = B.town; if (T === null) return l.fine; const r = B.side === 1 ? brain : who;
  const s = stepOf(l, nth(l, r)), n = s.n ?? TERM[s.kind] ?? 1;
  if (s.kind === 'warn') return 0;
  if (s.kind === 'seize') return dreadSeizure(B, T, l, who, brain);
  if (s.goods) {
    const g = cheapest(T, s.goods), has = brain.stock ? Math.min(n, brain.stock[g]) : 0; return T.street[g] * (n - 0.6 * has); }
  if (s.kind === 'fine') return s.pct === undefined ? s.sum : s.pct / 100 * sumOf(l, B, brain);
  if (r.id < 0) return ABROAD[s.kind]?.(n) ?? 0;
  if (r.id !== brain.id && s.kind !== 'close') return 3 + 12 * Math.max(0, T.bond(brain, r));
  return Math.max(-8, FEARED[s.kind](T, r, n, brain, B.verb));
}

// ---- the sentence -------------------------------------------------------------------------------------------------------
/** Being punished makes people careful, and cross; their friends take it badly too. weight: the fine that would have hurt as much. */
function sore(T, x, weight, law, by, why) {
  x.wary = Math.min(2.5, (x.wary || 0) + Math.min(1, weight / 20)); if (x.id < 0) return;
  T.feel(x, -Math.min(8, 1 + weight / 9) * (1 + 0.15 * x.wary), why, { law, other: by });
  for (const j of x.friends) T.feel(T.R[j], -Math.min(0.8, weight / 60), `${why} friends`, { law, other: x.id });
}
const letHouse = (T, lord, c) => {
  const mine = T.H.filter((x) => x.owner === lord.id && x.folk.length && !x.folk.includes(lord.id) && T.doorOf(x) === c.place);
  return mine.find((x) => x.rhour === c.slot) ?? mine[0] ?? null; };
function wronged(T, r, p, c) {
  if (c.verb === 'work') return [r]; if (c.verb === 'let') return letHouse(T, p, c)?.folk.map((i) => T.R[i]) ?? [];
  const f = T.F.find((x) => x.place === c.place); return f === undefined ? [] : [T.R[f.purse]];
}
/** Whoever is to have it: who was wronged, who told, the constable, or all of a kind. Nobody: null, and the town has it. */
export function heirs(T, to, r, p, c, by) {
  if (to === undefined) return null; const B = T.book;
  const l = to === 'constable' ? [T.R[T.constable]] : to === 'informer' ? (by >= 0 ? [T.R[by]] : [])
    : to === 'victim' ? wronged(T, r, p, c) : T.R.filter((x) => to.some((f) => B.fits(f, x, B.home(x))));
  const got = l.filter((x) => x.id >= 0 && x !== p); return got.length ? got : null;
}
/** Goods go to the town store, or one at a time to whoever the law names. */
function share(T, g, n, got) {
  if (got === null) { if (T.G[g].coin) T.chest(n, 'fine'); else T.store[g] += n; return; }
  const start = (T.rnd() * got.length) | 0, each = Math.floor(n / got.length), more = n % got.length;
  for (let i = 0; i < got.length; i++) {
    const x = got[(start + i) % got.length], q = each + (i < more ? 1 : 0); if (q < 1) break;
    T.move(x, g, q); if (T.rec.on) T.rec.gift({ from: -1, to: x.id, good: g, n: q }); }
}
/** Money out of a purse. What is not there cannot be had, and a big debt is worked off in the cells. */
function collect(T, r, p, l, sum, got) {
  const take = Math.min(sum, Math.max(0, p.money)), rest = sum - take, law = l.statute, told = T.rec.on, X = T.D.TOWN; let days = 0;
  p.money -= take; T.sum.fines += take; T.account(p, l, -take, true); if (told) T.rec.income({ who: p.id, source: 'fine', sum: -take });
  if (got === null) T.chest(take, 'fine', law, p.id); else if (take > 0) for (const x of got) {
    x.money += take / got.length; if (told) T.rec.income({ who: x.id, source: 'gift', sum: take / got.length }); }
  if (r.id >= 0 && p.id >= 0 && rest >= X.lockup / 2 && !(p.jail > 0) && !crowded(T)) {
    days = Math.min(5, Math.ceil(rest / X.lockup)); p.jail = days; T.tally(AX.jail, p, 0, days); }
  return { take, days };
}
/** Up to n of a good out of a cupboard, a purse or a shop, and off any stall it stands on. Returns how many. */
function carryOff(T, p, g, n, f) {
  const coin = T.G[g].coin, of = f ?? p, q = Math.min(n, Math.floor(coin ? Math.max(0, p.money) : of.stock[g]));
  if (!(q >= 1)) return 0;
  if (coin) p.money -= q; else of.stock[g] -= q; if (f !== null || coin) return q;
  for (const o of T.offers) if (o.by === p && o.g === g && o.f === null) {
    const left = Math.min(o.n, Math.floor(p.stock[g])); o.n0 -= o.n - left; o.n = left; }
  return q;
}
/** The goods are taken. Returns what they were worth. */
function seize(T, r, p, l, c, here, got) {
  if (SHIPPED.has(c.verb)) {                                                   // caught on the gangway: the town has them already
    if (!here) return 0; const n = Math.min(Math.floor(c.qty), Math.floor(T.store[c.good]));
    if (got !== null && n > 0) { T.store[c.good] -= n; share(T, c.good, n, got); }
    return c.qty * c.price; }
  if (c.verb === 'let') {
    const x = letHouse(T, p, c); if (x === null) return 0; x.owner = got === null ? -1 : got[(T.rnd() * got.length) | 0].id; x.arrears = 0;
    T.countHomes(); return 8 * x.ask; }
  let left = Math.max(0, forfeit(l, c)), worth = 0; const { f, g } = shelf(T, r, p, c.good, c.place);
  for (const k of c.verb === 'hold' ? T.kin[c.good].filter((k) => (p.tag?.[k] ?? k) === c.good) : [g]) {
    const n = left > 0 ? carryOff(T, p, k, left, f) : 0; if (n < 1) continue; left -= n; worth += n * T.unit(k); share(T, k, n, got); }
  return worth;
}
/** A fine in kind: from the cupboard, then from the shop. Returns what it was worth, and the price of what is missing. */
function inKind(T, p, s, got) {
  const shop = p.stock ? [null, ...T.F.filter((f) => f.purse === p.id)] : []; let left = s.n, worth = 0;
  for (const g of s.goods.map((k) => T.names.indexOf(k))) for (const f of shop) {
    const n = left > 0 ? carryOff(T, p, g, left, f) : 0; if (n < 1) continue; left -= n; worth += n * T.unit(g); share(T, g, n, got); }
  return { worth, owed: left * T.street[cheapest(T, s.goods)] };
}
function lose(T, r) {
  if (r.job < 0) return false; const f = T.F[r.job]; f.staff = f.staff.filter((i) => i !== r.id); r.job = -1;
  T.feel(r, -4, 'lost work', { other: T.constable });
  if (T.rec.on) T.rec.job({ firm: f.id, who: r.id, op: 'dismiss', why: 'law' }); return true;
}
/** Past the stone, where no law reaches: no house, no job, and nobody may take them on. What they own they still own. */
function putOut(T, r) { lose(T, r); T.moveTo(r, -1); r.home = OUT; r.street = 0; r.post = true; }

/** What happens to the body, or the shop, of whoever bears it. Returns how much it hurt, and the days in the cells if any. */
const DOES = {
  jail(T, r, n) {
    if (crowded(T)) return { weight: 1 }; const weight = Math.max(2, FEARED.jail(T, r, n));
    r.jail = Math.max(r.jail, n); T.tally(AX.jail, r, 0, n); T.book.full = crowded(T); return { days: n, weight };
  },
  /** Today, if there is daylight left; else tomorrow. */
  shame(T, r) {
    if (r.stocks >= T.day) return { weight: 0 }; const weight = Math.max(2, FEARED.shame(T, r));
    r.stocks = T.slot < 5 ? T.day : T.day + 1; return { weight };
  },
  /** Whoever can pay sends somebody who has no work and needs the money: a calling is no use on an empty purse. */
  labour(T, r, n) {
    const pay = handsFor(T, n), own = drudgery(T, r, n); let who = null;
    if (r.money > 2 * pay && own > pay) for (const x of T.R)
      if (x !== r && x.job < 0 && x.firm < 0 && x.id !== T.constable && !(x.jail > 0) && !(x.toil >= T.day) && !x.exile && T.bond(x, r) >= 0
        && drudgery(T, x, n) < pay && x.money < (who?.money ?? NEEDY)) who = x;
    if (who === null) { r.toil = Math.max(r.toil, T.day + n); return { weight: Math.max(2, own) }; }
    who.toil = T.day + n; r.money -= pay; who.money += pay; T.warm(who, r, 0.1, 'hired');
    if (T.rec.on) { T.rec.income({ who: who.id, source: 'wages', sum: pay }); T.rec.income({ who: r.id, source: 'cost', sum: -pay }); }
    return { weight: Math.max(2, pay / 2) };
  },
  banish(T, r, n, key) { const weight = Math.min(60, FEARED.banish(T, r)); r.exile = key; putOut(T, r); return { weight }; },
  dismiss(T, r) { const w = FEARED.dismiss(T, r); return { weight: lose(T, r) ? Math.max(4, w) : 0 }; },
  /** Every door inside the boundary with that name over it. */
  close(T, r, n, key, c) {
    const f = shopIn(T, r, c.verb); if (f === null) return { weight: 0 }; const x = T.R[f.paper], w = Math.min(60, n * shopDay(f));
    x.shutTill = Math.max(x.shutTill, T.day + n + 1); x.shutBy = key;
    for (const y of T.F) if (y.paper === x.id && !PLACES[y.at].outside) y.open.fill(0);
    if (x !== r) sore(T, x, w, T.book.law(key).statute, T.constable, 'punished'); return { weight: x === r ? w : 4 };
  } };
/** Somebody off a ship does his time with an empty purse: nothing spent ashore until it is over. */
function detain(T, s, kind, n, key) {
  if (kind === 'jail' && crowded(T)) return { weight: 1 }; if (ABROAD[kind] === undefined) return { weight: 0 };
  if (kind === 'banish') s.exile = key; else s.away = Math.max(s.away ?? 0, T.day + n); s.cell = kind === 'jail';
  s.kept = (s.kept || 0) + Math.max(0, s.money); s.money = Math.min(0, s.money); return { weight: 10, days: s.cell ? n : 0 };
}

/** The town pays whoever told, if it has the money. */
function thank(T, l, by, taken) {
  if (l.reward === undefined || by < 0) return; const w = T.R[by], due = l.reward.sum ?? l.reward.pct / 100 * taken;
  const x = Math.min(due, Math.max(0, T.treasury + T.credit)); if (!(x > 0)) return;
  T.chest(-x, 'payment', l.statute, by); w.money += x; w.given += x; T.account(w, l, x, false); T.sum.paid += x; if (!T.rec.on) return;
  T.rec.claim({ who: by, law: l.statute, good: 0, n: 1, act: 'report', paid: x, owed: due - x, place: 1 });
  T.rec.income({ who: by, source: 'bounty', sum: x });
}
/** H.sentence, from punish(): everything but a plain fine. r: the name on it, p: whose purse, step: how often r was caught before. */
export function sentence(T, r, p, l, step) {
  const B = T.book; if (l.pen === undefined && l.reward === undefined) return false;
  const here = B.now !== null && B.now.key === l.key && B.now.who === r.id;
  const told = here ? -9 : B.teller, by = told >= 0 ? told : T.constable;
  const plain = { verb: l.on.verb[0], good: 0, qty: 0, price: 0, place: B.home(r), slot: -1, side: 0 };
  const c = here ? B.now : l.counts && l.effect === 'require' ? plain : l.cases.get(r.id) ?? plain; B.now = null;
  if (l.pen === undefined) { thank(T, l, told, Math.min(l.fine, Math.max(0, p.money))); return false; }
  const x = c.side === 1 ? p : r;                                              // short wages carry the hand's name, but the owner did it
  if (x !== r && r.caught && x.caught) { r.caught.set(l.statute, step); step = nth(l, x); x.caught.set(l.statute, step + 1); }
  const s = stepOf(l, step), got = heirs(T, s.to, r, p, c, told), spot = T.spotOf(c.place), act = T.say(c.verb), law = l.statute;
  let sum = 0, o = { take: 0, days: 0 }, worth = 0, weight = 0; const n = s.n ?? TERM[s.kind];
  if (s.kind === 'fine') {
    if (s.goods) { const k = inKind(T, p, s, got); worth = k.worth; sum = k.owed; } else sum = s.sum ?? s.pct / 100 * sumOf(l, c, p);
    if (sum > 0 || !s.goods) o = collect(T, r, p, l, sum, got); weight = worth + sum; worth += o.take;
  } else if (s.kind === 'seize') weight = worth = seize(T, r, p, l, c, here, got);
  else if (s.kind !== 'warn') {
    const d = x.id < 0 ? detain(T, x, s.kind, n, l.key) : DOES[s.kind](T, x, n, l.key, c); weight = d.weight; o.days = d.days ?? 0; }
  if (x !== p && x.id >= 0 && s.kind !== 'fine' && s.kind !== 'seize' && weight > 1) blame(T, x, p);
  thank(T, l, told, worth);
  if (T.rec.on) {
    if (sum > 0) T.rec.fine({ who: r.id, law, act, good: c.good, sum, paid: o.take, spot, by, payer: p.id, days: o.days });
    if (T.rec.sentence !== undefined && (s.kind !== 'fine' || s.goods))                    // section 7.3 has no such record yet
      T.rec.sentence({ who: x.id, law, act, good: c.good, kind: s.kind, n: n ?? 0, worth, spot, by, payer: p.id }); }
  const why = s.kind === 'fine' ? 'fined' : 'punished', purse = s.kind === 'fine' || s.kind === 'seize';
  if (weight > 0) for (const y of purse && x !== p ? [x, p] : [x]) sore(T, y, weight, law, by, why); return true;
}
/** Somebody lent a name, and has paid for it with more than ink. A friend no longer takes the sign back in silence. */
function blame(T, x, p) {
  T.warm(x, p, -0.35, 'took the blame'); if (!(T.bond(x, p) < 0)) return;
  for (const f of T.F) if (f.paper === x.id && f.purse === p.id) { f.paper = p.id; f.fee = 0; if (T.rec.on) T.tellFirm(f, 'back', -1); }
}

// ---- sentences being served ---------------------------------------------------------------------------------------------
const HELD = Object.freeze({ gain: -1000, pen: 0, bit: 0 }), INDOORS = new Set([AX.sleep, AX.idle, AX.home, AX.make]);
/** H.term: in the stocks nobody does anything, nor on town work. An exile stays outside, unless a friend has a bed and it is dark. */
export function term(T, r, act, good, h, place) {
  if (r.stocks === T.day && within(h, STAND)) return HELD; if (r.toil >= T.day && within(h, GANG)) return HELD;
  if (!r.exile) return null; return (place & 3) === OUT || INDOORS.has(act) || (r.house >= 0 && NIGHT(h)) ? null : HELD;
}
/** What the gang brings in, two hours at a time: whichever wild thing the town most wants gathered, for the soup or off the street. */
function toil(T) {
  let hands = 0; for (const r of T.R) if (r.toil >= T.day && !(r.jail > 0)) hands++;
  for (; hands > 0; hands--) {
    let b = -1, bv = 0, q = 0; for (const g of T.wilds) {
      const G = T.G[g], y = Math.min(G.wild.take * Math.min(2.5, T.wild[g] / G.wild.k), T.wild[g] - 8);
      const v = y * (T.street[g] * (G.food ? 2 : 0.5) + 3 * (G.pest || 0)); if (v > bv) { bv = v; b = g; q = y; } }
    if (b < 0) return; T.wild[b] -= q; T.store[b] += q; if (T.rec.on) T.tellFood(b, 'made', q); }
}
/**
 * Where people wait for the shop to open: a morning's entertainment, and free. Those who never liked the sinner enjoy it most,
 * and the upright think less of them.
 */
function gape(T, r) {
  const here = T.shopDoor() & 3; r.shamed++;
  for (const x of T.R) if (x !== r && x.home === here && !(x.jail > 0)) x.bored = Math.max(0, x.bored - 2);
  for (const [j, a] of [...r.ties]) {
    const x = T.R[j]; if (a < 0) T.feel(x, 1.5, 'punished rivals', { other: r.id });
    else if (a < 0.6 && x.honesty > 0.5) T.warm(x, r, -0.15 * x.honesty, 'the stocks'); }
  const f = shopIn(T, r, ''); if (f !== null && f.retail) f.pot *= f.kind.venue ? 1.3 : 0.7;
}
const EVERY = new Int32Array(5).fill(-1);
/** An exile comes home when the law is struck out. Until then a friend, or whoever lets rooms and asks nothing, may have a bed. */
function exile(T, r) {
  if (T.book.keys.get(r.exile) === undefined) { r.exile = ''; r.post = r.stipend > 0; return; }
  if (r.house >= 0 && T.rnd() < 0.3) { T.tally(AX.caught, r, 0, 1); putOut(T, r); }
  if (r.house < 0) { r.called = T.day; r.asks = EVERY; }                       // and no inspector goes looking for them
}
/** Each morning: strangers who are not to spend anything, and shops that are shut. Is there another name for the door? */
function morning(T) {
  const B = T.book; for (const r of T.R) if (r.exile) exile(T, r);
  for (const s of T.strangers) {
    if (s.exile && B.keys.get(s.exile) === undefined) s.exile = '';
    if (s.exile || s.away >= T.day) { if (s.money > 0) { s.kept = s.money; s.money = 0; } }
    else if (s.kept > 0) { s.money = Math.max(s.money, s.kept); s.kept = 0; s.cell = false; } }
  for (const f of T.F) {
    const x = T.R[f.paper], own = T.R[f.purse];
    if (!(x.shutTill > T.day) || PLACES[f.at].outside || x !== own || T.day % 7 === f.id % 7) continue;
    T.setPaper(f, own, B.active); if (f.paper !== f.purse) T.setHours(f, own, B.active); }
}
/** Everything a sentence needs doing, first thing in each block. */
export function serve(T, h) {
  if (h === 0) morning(T); if (T.book.penal) T.book.full = crowded(T);
  if (h === 5) for (const r of T.R) if (r.stocks === T.day && !(r.jail > 0)) gape(T, r); if (within(h, GANG)) toil(T);
  if (h !== 9) return; let n = 0; for (const s of T.strangers) if (s.cell && s.away >= T.day) n++;
  if (n) { T.chest(-T.D.TOWN.gruel * n, 'gaol'); T.sum.gaol += T.D.TOWN.gruel * n; }
}
export function found(T) { for (const r of T.R) { r.toil = r.stocks = r.shutTill = -1; r.shutBy = r.exile = ''; r.shamed = 0; } }
/** Who told, for the sentence that may follow at once. */
export function did(T, r, verb) { if (verb === 'report') { T.book.now = null; T.book.teller = r.id; } }
