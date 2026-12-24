// The founding: who lives here, in which house and next to whom, who works where, who keeps geese, and what the twelve are like.
// sim/engine.js calls found() once, when a town is made. Names, trades and looks are the same in every town (data/roster.js), and so are
// the doors (data/sites.js); the seed decides temper, homes, workplaces, ties and money, except where a table below says otherwise.
import { clamp } from './data.js';

/**
 * The twelve. honesty daring sloth wit: 0 to 1. owl: up late. coins: in the purse at the start.
 * post: a calling, so nobody hires them away. stipend: coins a week from outside the town, for those with no other living.
 * owe: how deep in debt creditors let them sink before the firm is sold; 120 for everybody else. Theirs are old firms, and the story needs them.
 * They have no rules of their own: only these numbers.
 */
const TWELVE = {
  NESSA: { honesty: 0.3, daring: 0.7, sloth: 0.05, wit: 0.97, owl: 1, coins: 40, post: true, stipend: 62 },          // clever, greedy, good with animals
  ODO: { honesty: 0.92, daring: 0.15, sloth: 0.2, wit: 0.4, owl: 0, coins: 340, owe: 600 },                                     // honest, obeys sorrowfully
  DORCAS: { honesty: 0.95, daring: 0.1, sloth: 0.05, wit: 0.85, owl: 0, coins: 420 },                                  // greedy, never illegal
  IVO: { honesty: 0.08, daring: 1, sloth: 0.15, wit: 0.75, owl: 1, coins: 240, owe: 600 },                                       // all nerve
  MAGDA: { honesty: 0.35, daring: 0.75, sloth: 0.05, wit: 0.8, owl: 1, coins: 190, owe: 600 },                                   // open at any hour
  LUSK: { honesty: 0.8, daring: 0.2, sloth: 0.3, wit: 0.55, owl: 0, coins: 14, post: true, stipend: 55 },              // respectable and broke
  WILF: { honesty: 1, daring: 0.3, sloth: 0.3, wit: 0.1, owl: 0, coins: 60, post: true, stipend: 72 },                 // perfectly honest
  RUTH: { honesty: 0.4, daring: 0.65, sloth: 0.5, wit: 1, owl: 0, coins: 45, post: true, stipend: 62 },                // cleverest in town
  HECTOR: { honesty: 1, daring: 0, sloth: 0.1, wit: 0.3, owl: 0, coins: 95, post: true, stipend: 76 },                 // obeys everything, at any cost
  LETTICE: { honesty: 0.55, daring: 0.8, sloth: 0.1, wit: 0.5, owl: 0, coins: 280, owe: 600, flock: 12, fondness: 1000 },        // will not part with a goose
  JORY: { honesty: 0.5, daring: 0.5, sloth: 0.35, wit: 0.35, owl: 0, coins: 12, friends: 6 },                          // poor, obliging, many friends
  OTTILIE: { honesty: 0.45, daring: 0.5, sloth: 0.2, wit: 1, owl: 1, coins: 120, post: true, stipend: 76, friends: 6 } };   // learns schemes and sells them
const DORCAS_LETS = 9, EMPTY = 6;

/** One resident, with a temper dealt by the town's own chance. The founding fills in the rest. */
export const person = (T, id, name) => ({ id, name, role: '', post: false, stipend: 0, owe: 120, age: 0, named: false, home: 0, street: 0, house: -1, left: -1, trade: T.D.IDLE_TRADE, job: -1, firm: -1, money: 40 + T.rnd() * 60,
  stock: T.Z(), bred: T.Z(), hunger: 0, fatigue: 3 + T.rnd() * 3, bored: T.rnd() * 6, out: 0, fav: -1, missed: -1, worked: 0, prio: 0, stall: null, tag: null, called: -1, asks: null, fond: -1, fondness: 0,
  honesty: T.rnd(), daring: T.rnd(), sloth: T.rnd(), wit: T.rnd(), owl: T.rnd() < 0.25 ? 1 : 0,
  ties: new Map(), friends: [], trust: T.D.TOWN.trust - 8 + T.rnd() * 16, wary: 0, jail: 0, permits: new Set(), wish: new Map(), itch: 0, asked: -9, leisure: false, taxed: 0, given: 0, lets: 0, sums: new Map(), caught: new Map(),
  know: new Uint8Array(T.codes), from: new Map(), did: new Int16Array(T.codes).fill(-99), mused: new Int16Array(T.codes).fill(-9), told: new Int16Array(T.codes).fill(-9),
  v: new Float64Array(T.NG), vs: new Int32Array(T.NG).fill(-1), ledger: new Map(), old: new Map(), doing: 'sleep', act: 0 });

const shuffled = (T, list) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (T.rnd() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
const pick = (T, list) => list[(T.rnd() * list.length) | 0];

export function found(T) {
  const { ROSTER, CAST } = T.D, folk = ROSTER.slice(0, T.n);
  T.R = folk.map((p, i) => Object.assign(person(T, i, p.name), { role: p.role, trade: p.trade, age: p.age })); T.F = []; T.H = []; T.constable = CAST.WILF;
  for (const [key, t] of Object.entries(TWELVE)) { const r = T.R[CAST[key]], { coins, flock, friends, ...own } = t; Object.assign(r, own, { named: true, money: coins }); }
  cupboards(T); for (const r of T.R) for (const g of T.lives) r.bred[g] = r.stock[g]; workplaces(T, folk); households(T);
  T.befriend(); const tie = (a, b, v) => { if (a !== b) { T.R[a].ties.set(b, v); T.R[b].ties.set(a, clamp(v + (T.rnd() - 0.5) * 0.2, -1, 1)); } };
  for (const [a, b] of couples(CAST)) tie(a, b, 0.9);
  for (const [key, t] of Object.entries(TWELVE)) for (let i = 0; i < (t.friends ?? 0); i++) tie(CAST[key], (T.rnd() * T.n) | 0, 0.4 + T.rnd() * 0.3); T.refriend();
}
/** Who shares a roof in every town: the constable with his mother, and the two after the twelve in the roster, who are man and wife. */
const couples = CAST => [[CAST.WILF, CAST.RUTH], [CAST.OTTILIE + 1, CAST.OTTILIE + 2]];

function cupboards(T) {
  const { CAST } = T.D;
  for (const r of T.R) T.G.forEach((g, i) => {
    if (i === T.daily) r.stock[i] = 2; if (g.live && !g.wild && T.rnd() < 0.18) r.stock[i] = 1 + ((T.rnd() * 3) | 0);
    if (g.douses && T.rnd() < 0.25) r.stock[i] = 1; if (g.burns) r.stock[i] = 1 + ((T.rnd() * 3) | 0);
    if (g.flock) { const t = Object.entries(TWELVE).find(([k, x]) => CAST[k] === r.id && x.flock)?.[1], few = T.rnd() < g.flock, n = 1 + ((T.rnd() * 2) | 0); if (t || few) { r.stock[i] = t ? t.flock : n; r.fond = i; r.fondness = t ? t.fondness : g.base * 1.4; } }
  });
}
/** Firms go to the ids that own one, hands to the ids of that trade, and each firm to a door built for its kind: a landmark first. */
function workplaces(T, folk) {
  for (const k of T.D.FIRMS) {
    const mine = folk.map((p, i) => i).filter(i => folk[i].trade === k.trade), owners = mine.filter(i => folk[i].owner), hands = shuffled(T, mine.filter(i => !folk[i].owner));
    const sites = T.D.SITES.filter(s => s.trade === k.kind).sort((a, b) => (b.kind === 'landmark') - (a.kind === 'landmark') || a.id - b.id);
    owners.forEach((id, i) => { const f = T.addFirm(k, id, sites[i]); T.R[id].money += T.R[id].named ? 0 : 120; for (const j of hands.splice(0, k.crew)) { T.R[j].job = f.id; f.staff.push(j); } });
  }
  for (const f of T.F) f.wage = T.wage;
}
function households(T) {
  const { LETTING: L, SITES, HOMES, CAST } = T.D, lords = T.R.filter(r => r.trade === L.trade).map(r => r.id); for (const i of lords) if (!T.R[i].named) T.R[i].money += 150;
  for (const h of HOMES) { const s = SITES[h.site], x = { id: h.id, at: s.quarter, street: h.street, number: h.number, site: h.site, spot: s.spot, beds: 2, owner: -1, ask: 0, folk: [], arrears: 0, burnt: 0, shut: 0, late: false }; x.rday = T.houseDay(x); x.rhour = T.houseHour(x); T.H.push(x); }
  const arch = T.H.find(x => SITES[x.site].key === 'arch'), [garrows, rudds] = couples(CAST), lane = arch.street + 1;                  // the constable's lane is the next one up
  const theirs = pick(T, T.H.filter(x => x.street === lane)), rest = shuffled(T, T.H.filter(x => x !== arch && x !== theirs)), empty = rest.splice(0, EMPTY), groups = [[arch, [CAST.NESSA]], [theirs, garrows], [rest.shift(), rudds]], placed = new Set(groups.flatMap(g => g[1]));
  const people = shuffled(T, T.R.map(r => r.id).filter(i => !placed.has(i))), sizes = rest.map(() => 1 + ((T.rnd() * 4) | 0)); let sum = sizes.reduce((a, b) => a + b, 0);
  while (sum !== people.length) { const i = (T.rnd() * sizes.length) | 0, d = sum < people.length ? 1 : -1; if (sizes[i] + d >= 1 && sizes[i] + d <= 5) { sizes[i] += d; sum += d; } }
  rest.forEach((x, i) => groups.push([x, people.splice(0, sizes[i])]));
  arch.stone = true;                                                                              // it is a vault under a street: it does not burn
  const let_ = []; for (const [x, ids] of groups) { x.beds = Math.max(2, ids.length); for (const i of ids) { const r = T.R[i]; r.house = r.left = x.id; r.home = x.at; r.street = x.street; x.folk.push(i); } if (x === arch || x === theirs || T.rnd() >= L.share) x.owner = ids[0]; else let_.push(x); }
  for (const x of empty) x.beds = 2 + ((T.rnd() * 3) | 0);
  // Dorcas lives in one of her nine; the other landlords share what is left, and the empty rooms
  const others = lords.filter(i => i !== CAST.DORCAS), own = T.H[T.R[CAST.DORCAS].house], pool = shuffled(T, let_.filter(x => x !== own)); own.owner = CAST.DORCAS; for (const x of pool.splice(0, DORCAS_LETS - 1)) x.owner = CAST.DORCAS;
  for (const x of [...pool, ...empty]) x.owner = pick(T, others); for (const x of T.H) x.ask = x.beds * L.perBed * (0.85 + T.rnd() * 0.3); T.countHomes();
}
