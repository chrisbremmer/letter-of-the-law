// Hand-made fixtures of wave 1: the week after "Stop paying for rats." in town 1234. qa replaces them with real ones (CONTRACTS 3).
// Every call builds fresh objects, because the worker transfers `play` and callers may change what they get.
// Used by the stubs in game/, by interface work, and by tests. The numbers agree with the log below; nothing here was simulated.
import { ACTIONS } from '../../game/sim/data.js';
import { fromShort } from '../../game/clerk/rules.js';

export const NAMES = ['Nessa Crake', 'Odo Pell', 'Dorcas Tull', 'Ivo Sard', 'Magda Quist', 'Rev. Tobit Lusk', 'Wilf Garrow', 'Ruth Garrow', 'Hector Plumb', 'Lettice Dray', 'Jory Bick', 'Ottilie Marsh'];
const P = 263, SLOTS = 84, FIRMS = 21, MON = 21, WEEK = [21, 27];
// Who let rats go on Monday, how many, and from which street. 13 people, 41 rats. The recorder stamps dawn as slot 3.
const FREED = [[0, 24, 18], [10, 3, 4], [6, 2, 4], [31, 2, 1], [44, 2, 1], [52, 1, 2], [67, 1, 2], [80, 1, 3], [95, 1, 3], [110, 1, 4], [128, 1, 1], [143, 1, 2], [160, 1, 3]];
const HOME = { 18: 46, 1: 3, 2: 18, 3: 30, 4: 49 };

/** A Claim as in section 8.1. Each fill is [text, as, value, query]. */
export const claim = (line, text, fills = {}, refs = [], when = []) => ({
  line, text, when, refs, fills: Object.fromEntries(Object.entries(fills).map(([k, [t, as, value, q]]) => [k, { text: t, as, value, q }])) });
const rats = (get, of) => ({ k: 'RELEASE', where: { good: 'rat', d: WEEK }, get, of });
const person = (id) => [NAMES[id], 'name', id, { get: 'person', of: 'name', where: { who: id } }];
const paid = { k: 'LEDGER', where: { who: 0, law: 'L0' }, get: 'last', of: 'total' };

export function logSlice() {
  const events = [
    { id: 1040, k: 'LAW', d: MON, s: 0, law: 'L0', op: 'repeal', typed: 'Stop paying for rats.', toWit: null, oldText: 'Two shillings for every rat.',
      newText: '', fine: null, amounts: [], supplied: {}, endDay: MON },
    { id: 1041, k: 'LOOSE', d: MON, s: 0, good: 'rat', n: 188, when: 'lawEnd', law: 'L0' },
    ...FREED.map(([who, n, spot], i) => ({ id: 1042 + i, k: 'RELEASE', d: MON, s: 3, who, good: 'rat', n, spot, home: HOME[spot] })),
    ...FREED.map(([who], i) => ({ id: 1055 + i, k: 'WHY', d: MON, s: 3, who, act: 'release', good: 'rat', law: 'L0', change: 'repeal', instead: 'keep',
      gain: 1.5, per: 'once', joint: false, first: i === 0, scheme: null })),
    ...[1600, 1588, 1590, 1594, 1597, 1601, 1606].map((balance, i) => ({ id: 1068 + i, k: 'TREASURY', d: MON + i, s: 3, balance })),
    { id: 1075, k: 'TRUST', d: 24, s: 9, who: 9, delta: 2, why: 'fed', law: null, other: null },
    { id: 1076, k: 'LEDGER', d: 27, s: 11, who: 0, law: 'L0', sum: 0, total: 118 },
    { id: 1077, k: 'LEDGER', d: 27, s: 11, who: 10, law: 'L0', sum: 0, total: 14 },
    { id: 1078, k: 'TRUST', d: 27, s: 11, who: 0, old: 61, new: 57 }];
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => MON + i), col = (v) => days.map((_, i) => (Array.isArray(v) ? v[i] : v));
  return { week: 1, events, tables: {
    LOSS: { n: 7, d: col(days), good: col('grain'), amount: col([14, 19, 17, 16, 15, 14, 13]), why: col('vermin') },
    LARDER: { n: 7, d: col(days), food: col('bread'), made: col(150), landed: col(0), eaten: col([146, 149, 151, 148, 150, 152, 150]), handed: col(0) },
    SUPPER: { n: 2, d: [24, 25], who: [10, 10], ate: [0, 1], good: ['', 'bread'], from: ['', 'friend'], giver: [-9, 9], nights: [1, 0] } } };
}

const cause = (text, who, amount, ref) => ({ text, who, amount, claim: claim('cause', text, {}, [ref]) });
const counters = (purse, bread, trust) => ({ purse, bread, trust, causes: {
  purse: [cause('Rents and tolls', -1, 30, 'E1074'), cause('Watching the law', -1, -12, 'E1069'), cause('No rats bought', -1, 0, 'E1040')],
  bread: [cause('Baked', -1, 1050, 'LARDER:1:0'), cause('Eaten', -1, -1046, 'LARDER:1:0'), cause('Eaten by rats', -1, -108, 'LOSS:1:0')],
  trust: [cause('Nessa Crake lost her living', 0, -4, 'E1078'), cause('Lettice Dray was fed', 9, 2, 'E1075'), cause('Jory Bick missed supper', 10, -1, 'SUPPER:1:0')] } });

/** The inherited bounty, struck out this Monday. */
export const lawRecord = () => ({ id: 'L0', n: 0, typed: 'Two shillings for every rat.', toWit: null, via: 'inherited', rules: fromShort('bounty surrender rat amt=2c'),
  facts: {}, week: -1, start: { day: 7 }, end: { day: MON, why: 'repeal' }, asleep: null, engine: ['L0.1'], bit: 0,
  laws: [{ id: 'L0.1', effect: 'subsidy', on: { verb: ['surrender'], good: ['rat'] }, amount: 4 }],
  history: [{ week: 1, op: 'repeal', oldText: 'Two shillings for every rat.', newText: '', oldRules: fromShort('bounty surrender rat amt=2c'), newRules: [], text: 'Stop paying for rats.' }],
  guilty: [] });

export function stops() {
  const words = { text: 'Stop paying for rats.', from: null, to: null, omitted: null };
  const base = { law: 'L0', change: 'repeal', legal: true, guilt: null, day: MON, slot: 3 };
  const who = (id, role, ref) => claim('card.who', `${NAMES[id]}, ${role}`, { who: person(id) }, [ref]);
  const freed = (id, n, word, ref) => claim('card.did', `Let ${word} go at daybreak.`, { n: [word, 'count', n, { k: 'RELEASE', where: { who: id, good: 'rat', d: WEEK }, get: 'sum', of: 'n' }] }, [ref]);
  return [
    { ...base, id: 'S1', kind: 'inventor', who: 0, spot: 18, gag: 'single file', spreadCount: null, others: [], thread: 'red',
      card: { who: who(0, 'rat catcher', 'E1042'), words, did: freed(0, 24, '24 rats', 'E1042'), paidBy: null,
        up: claim('card.up', '59 shillings, while you paid', { sum: ['59 shillings', 'money', 118, paid] }, ['E1076']) } },
    { ...base, id: 'S2', kind: 'spread', who: 10, spot: 4, gag: 'single file', spreadCount: [1, 3, 13], others: FREED.slice(2).map((f) => f[0]), thread: 'red',
      card: { who: who(10, 'odd jobs', 'E1043'), words, paidBy: null, up: claim('card.up', '7 shillings, while you paid', { sum: ['7 shillings', 'money', 14, { ...paid, where: { who: 10, law: 'L0' } }] }, ['E1077']),
        did: claim('card.did', 'Thirteen people let 41 rats go.', { count: ['Thirteen people', 'count', 13, rats('distinct', 'who')], total: ['41', 'count', 41, rats('sum', 'n')] }, FREED.map((_, i) => `E${1042 + i}`)) } },
    { ...base, id: 'S3', kind: 'oddity', who: 6, spot: 4, gag: null, spreadCount: null, others: [], thread: 'grey',
      card: { who: who(6, 'constable', 'E1044'), words, did: freed(6, 2, 'two rats', 'E1044'), up: null, paidBy: null } }];
}

const set = (list) => (name) => { const i = list.indexOf(name); if (i < 0) throw new Error(`no action ${name}`); return i; };
export function playRecord() {
  const act = set(ACTIONS), n = SLOTS * P, cell = (slot, who) => slot * P + who;
  const p = { P, slots: SLOTS, firstDay: MON, act: new Uint8Array(n), spot: new Uint8Array(n), at: new Int16Array(n).fill(-1), good: new Uint8Array(n).fill(255),
    other: new Int16Array(n).fill(-9), flags: new Uint16Array(n), money: new Float32Array(7 * P).fill(40), ship: new Uint8Array(SLOTS), wilf: new Uint8Array(SLOTS), cues: [],
    firms: { open: new Uint8Array(SLOTS * FIRMS), site: new Uint8Array(SLOTS * FIRMS), sign: new Uint8Array(SLOTS * FIRMS), queue: new Uint8Array(SLOTS * FIRMS) },
    homes: { folk: new Uint8Array(7 * 84).fill(2), state: new Uint8Array(7 * 84), animals: new Uint8Array(7 * 84) }, loose: new Uint16Array(SLOTS * 5), town: new Float32Array(SLOTS * 4) };
  for (let s = 0; s < SLOTS; s++) {
    const h = s % 12, day = (s - h) / 12, asleep = h < 3 || h === 11, work = h >= 4 && h <= 8;
    p.ship[s] = day === 1 || day === 4 ? 1 : 0; p.wilf[s] = asleep ? 4 : 1 + (s % 6);
    for (let f = 0; f < FIRMS; f++) { p.firms.open[s * FIRMS + f] = work ? 1 : 0; p.firms.site[s * FIRMS + f] = f; }
    p.loose.set([188 + (s >= 3 ? 41 : 0), 6, 0, 0, 50], s * 5); p.town.set([1600 + day, 5, 60 - day * 0.3, asleep ? 0 : 0.3], s * 4);
    for (let who = 0; who < P; who++) {
      const i = cell(s, who), stranger = who > 202, home = who % 84, street = 1 + (who % 6);
      if (asleep || stranger) { p.act[i] = act('sleep'); p.flags[i] = 1 | 2; p.spot[i] = stranger ? 0 : street; if (!stranger) p.at[i] = home; } else if (work) {
        p.act[i] = act('work'); p.spot[i] = 11; p.at[i] = 256 + (who % FIRMS); } else { p.act[i] = act(h === 10 ? 'visit' : 'idle'); p.spot[i] = h === 10 ? 9 : street; }
    }
  }
  FREED.forEach(([who, count, spot], k) => {
    const i = cell(3, who); p.act[i] = act('release'); p.spot[i] = spot; p.at[i] = HOME[spot]; p.flags[i] = 512 | (k ? 0 : 32);
    p.cues.push({ slot: 3, act: act('release'), who, spot, at: HOME[spot], good: 8, other: -9, n: count, ref: `E${1042 + k}` }); });
  return p;
}

export const weekResult = () => ({ week: 1, days: [...WEEK], hash: '0f1c2e3d', play: playRecord(), log: logSlice(), book: [lawRecord()], stops: stops(),
  before: counters(1600, 5, 60), after: counters(1606, 4.9, 58),
  daily: { purse: Float32Array.of(1600, 1588, 1590, 1594, 1597, 1601, 1606), bread: Float32Array.of(5, 5, 4.9, 4.9, 4.9, 4.9, 4.9), trust: Float32Array.of(60, 60, 59, 59, 58, 58, 58) },
  over: null, ms: 240 });

// ---- the messages around a week ----------------------------------------------------------------------
export const TICKETS = [['Stop paying for rats.', ['repeal obj=rat'], 5], ['Pay one shilling, not two.', ['amend obj=rat set.amt=1c'], 8],
  ['Stop paying. Every house must keep a cat.', ['repeal obj=rat', 'require own cat amt=1i#household'], 9]];
export const facts = () => ({ day: MON, price: { bread: { now: 4, usual: 4, last: 4 }, rat: { now: 4, usual: 0.4, last: 4 } }, rent: { now: 24, usual: 24, last: 24 }, wage: 3,
  blocks: { bakery: 5, tavern: 4, farm: 5, boat: 4, weaver: 5, smithy: 5, woodyard: 5 } });
export const startOfTerm = () => ({ simVersion: 'fixture', have: [], weeks: [], prologue: [{ week: -1, tables: {}, events: [{ id: 1, k: 'LAW', d: 7, s: 0, law: 'L0', op: 'start',
  typed: 'Two shillings for every rat.', toWit: null, oldText: '', newText: 'Two shillings for every rat.', fine: null, amounts: [4], supplied: {}, endDay: null }] }] });
export const about = (who = 0) => ({ id: who, name: NAMES[who] ?? `Resident ${who}`, role: who ? 'odd jobs' : 'rat catcher', trade: 'labourer', home: { street: 3, number: 19 }, age: 34,
  wants: 'coin', money: 131, trust: 61, friends: [10, 11], rivals: [6], jail: 0, named: who < 12 });
export const endingOf = (how = 'survived') => ({ how, week: 5, counters: counters(420, 3.1, 44) });
export const countersNow = () => counters(1600, 5, 60);
