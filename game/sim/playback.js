// The week as the stage needs it: who was where, doing what, in every two hours (CONTRACTS 10.1). sim/term.js runs the week through this.
//
//   const play = playWeek(town)                  Monday to Sunday, one after the other. Or, to give way in between:
//   const tape = createPlayback(town); for (84 times) tape.step(); const play = tape.finish();
//   buffers(play)                                what the worker may transfer. The log shares nothing with it.
//
// Start on a Monday at slot 0, after enact(), with a real recorder in town.rec. Nothing here draws a random number or writes to the town:
// it stands in the doorway of act(), take() and commit() to see where a person went, and it hears every record as it is written.
//
// WHAT IS TRUE OF IT
// - A cue is made only from a record, and `ref` is that record. What the log does not hold is not staged.
// - A cell is what the person did in those two hours. A cue takes its place if a law made them do it; then if it was against the law or on
//   the quiet; then if it was a misfortune (no supper, a fire, ruin); and an ordinary errand only if they were otherwise asleep or idle.
// - DODGING: a law in force made them do it, by an idea they had to have or to hear of (WHY has a `scheme`). Obeying is no dodge, nor is
//   taking a reward that was read out. LAPSED: they did it because a law ended or changed. INVENTOR: the first of either, at that moment.
//   The town asks for a reason once a week for each person and act. A dodge done again later in that week, under the same book, keeps its
//   flag. Every other reason stands for its own moment only.
// - What was decided at dawn happens at slot 3. Until then the chest, trust, loose animals, homes and shops stand as they were at midnight.
import { ACTIONS, AX, NIGHT, ROUGH, CELLS, SAID } from './data.js';

const P = 263, SLOTS = 84, HOMES = 84, LOCALS = 203, BEASTS = ['rat', 'cat', 'hen', 'pig', 'goose'];
export const FLAGS = { INSIDE: 1, ASLEEP: 2, COVERT: 4, DODGING: 8, BREAKING: 16,
  INVENTOR: 32, CAUGHT: 64, QUEUE: 128, CARRYING: 256, LAPSED: 512 };
// FEW: this many animals, bred and kept, are hutches.
const F = FLAGS, STATE = { SHUT: 1, BURNT: 2, LET: 4, HUTCHES: 8 }, FEW = 3;
const set = (words) => new Set(words.split(' ').map((w) => AX[w]));
// The act of a cell, and the verb it is committed under.
const SEEN = { gather: 'gather', surrender: 'surrender', export: 'export', steal: 'steal', queue: 'queue', make: 'make' };
// What people do all day. A reason for one of these is a reason for that hour alone.
const PASSIVE = set('sleep idle work buy visit queue home'), SPARE = set('sleep idle home'), HARD = set('hungry soup burnt ruin rough');
// Sentences served out of doors: in the stocks, before the courthouse, and on town work, whose yield goes to the Granary. The hours are
// those of STAND and GANG in sim/penalties.js. An exile without a bed is past the boundary stone by day.
const COURT = 13, GRANARY = 12, BEYOND = 0, within = (h, a, b) => h >= a && h <= b;
const QUIET = set('caught covert nightrun steal');
const AT_HOME = set('sleep idle home make hide breed release hungry gift share circle let');
const AT_SHOP = set('buy resell visit covert queue steal');
const AT_FIRM = set('shift hire dismiss underpay split front relocate ruin'), TRADE = set('sell relabel covert swap');
const LINES = set('queue surrender register permit soup');
const LADEN = set('resell surrender export import nightrun parcel lend gift share circle hoard gather');
// The law's word for an act, where the stage has another one for what was seen.
const ALSO = { sell: ['covert', 'relabel', 'circle'], buy: ['covert', 'resell', 'hoard', 'visit', 'circle'],
  import: ['nightrun', 'buy', 'resell'],
  export: ['nightrun', 'parcel'], gift: ['circle', 'share'], swap: ['circle'], let: ['covert', 'relabel', 'swap'] };
// These words of the law are about what somebody has or runs, not about an act of the same name:
// sharing a house, employing, running a shop.
const NO_ACT = new Set(Object.values(SAID));

/** Food in homes, shops and the town store, in days for the whole town (CONTRACTS 6.4). Live animals do not count. */
export function breadDays(town) {
  let s = 0; town.G.forEach((g, i) => { if (!g.food || g.live) return;
    let n = town.store[i]; for (const r of town.R) n += r.stock[i]; for (const f of town.F) n += f.stock[i]; s += n * g.food; });
  return s / town.n;
}

export function createPlayback(town) {
  const T = town, n = SLOTS * P, firstDay = T.day;
  const index = new Map(T.names.map((k, i) => [k, i])), numberOf = (good) => index.get(good) ?? 255;
  const p = { P, slots: SLOTS, firstDay, act: new Uint8Array(n), spot: new Uint8Array(n), at: new Int16Array(n).fill(-1),
    good: new Uint8Array(n).fill(255), other: new Int16Array(n).fill(-9), flags: new Uint16Array(n), firms: null,
    money: new Float32Array(7 * P), ship: new Uint8Array(SLOTS),
    homes: { folk: new Uint8Array(7 * HOMES), state: new Uint8Array(7 * HOMES), animals: new Uint8Array(7 * HOMES) },
    loose: new Uint16Array(SLOTS * BEASTS.length), town: new Float32Array(SLOTS * 4), wilf: new Uint8Array(SLOTS), cues: [] };
  // shops: a row for each slot, { open, site, sign } of every firm. bred: who has ever bred what, for homes with hutches.
  const cues = [], adding = new Map(), whys = [], wrongs = [], shops = [], bred = new Set(), ruled = new Set(), strangers = new Map();
  const fined = new Set(), turnout = new Map();          // turnout: whom a law had come to a place in these two hours, and where
  const beasts = BEASTS.map((b) => T.names.indexOf(b)), pending = { chest: [], trust: [], loose: BEASTS.map(() => []) };
  let slot = 0, acting = null, place = -1, shopping = null, visits = new Map(), went = new Map(), did = new Map(), larder = new Map();
  let slept = T.R.map((r) => r.house), stood = T.F.map((f) => f.site);

  // ---- places ------------------------------------------------------------------------------------------------------
  const spotOfHome = (h) => (h >= 0 ? T.H[h].spot : ROUGH);
  const maker = (who, good) => T.F.find((f) => f.purse === who && f.mine.some((c) => c.out === good)) ?? null;
  const firmOf = (who) => T.F.find((f) => f.purse === who) ?? null;
  const atFirm = (f) => ({ at: 256 + f.id, spot: T.spotOf(f.place) });
  const atHome = (h) => ({ at: h, spot: spotOfHome(h) }), out = (spot) => ({ at: -1, spot });
  /** Where somebody does a thing for which the record names no place. */
  function whereabouts(act, who, good) {
    const f = AT_FIRM.has(act) ? firmOf(who) : TRADE.has(act) ? maker(who, good) : null;
    if (f) return atFirm(f); if (TRADE.has(act)) return out(T.spotOf(T.stalls));
    if (act === AX.register || act === AX.permit || act === AX.report || act === AX.falseReport) return out(T.spotOf(T.desk));
    if (act === AX.nightrun || act === AX.export || act === AX.import || act === AX.parcel) return out(T.spotOf(T.quay));
    return atHome(who < LOCALS ? T.R[who].house : -1);
  }

  // ---- what the log says, as it is written ----------------------------------------------------------------------------
  /** f: { at, spot, good, other, n }. key: the cue of this slot that it adds to, if there is one. */
  function cue(act, who, d, s, ref, f, key = null) {
    const t = (d - firstDay) * 12 + s; if (!(who >= 0) || t < 0 || t >= SLOTS) return;
    const old = key && adding.get(key = `${t} ${key}`); if (old) return void (old.n += f.n ?? 1);
    const c = { slot: t, act, who, spot: f.spot, at: f.at, good: f.good ?? 255, other: f.other ?? -9, n: f.n ?? 1, ref, bits: 0,
      seq: cues.length };
    cues.push(c); if (key) adding.set(key, c); }
  const home = (r) => atHome(T.R[r]?.house ?? -1);
  const HEAR = {
    WHY(e, ref, d, s) {
      const a = AX[e.act], again = e.scheme !== null, here = e.per === 'block', bit = e.change ? F.LAPSED : again ? F.DODGING : 0;
      if (a === undefined || !(e.who >= 0)) return;
      const bits = bit && e.first && (again || !here) ? bit | F.INVENTOR : bit;
      whys.push({ slot: (d - firstDay) * 12 + s, act: a, who: e.who, good: numberOf(e.good), bits, ref, d, s, here, again,
        where: e.instead === 'keep' ? home(e.who) : whereabouts(a, e.who, index.get(e.good)) }); },
    OFFENCE(e, ref, d, s) { wrongs.push({ slot: (d - firstDay) * 12 + s, who: e.who, act: e.act }); },
    RELEASE(e, ref, d, s) {
      const k = BEASTS.indexOf(e.good);
      if (k >= 0 && T.G[index.get(e.good)].wild) pending.loose[k].push([(d - firstDay) * 12 + s, e.n]);
      cue(AX.release, e.who, d, s, ref, { at: e.home, spot: e.spot, good: numberOf(e.good), n: e.n }); },
    SOURCE(e, ref, d, s) {
      if (!e.born) return; bred.add(`${e.who} ${e.good}`);
      cue(AX.breed, e.who, d, s, ref, { ...home(e.who), good: numberOf(e.good), n: e.born }); },
    CLAIM(e, ref, d, s) {
      if (e.act !== 'surrender') return;
      cue(AX.surrender, e.who, d, s, ref, { at: -1, spot: T.spotOf(place), good: numberOf(e.good), n: e.n }); },
    LEND(e, ref, d, s) { cue(AX.lend, e.from, d, s, ref, { ...home(e.from), good: numberOf(e.good), other: e.to, n: e.n }); },
    GIFT(e, ref, d, s) {
      cue(T.slot === slot % 12 ? AX.share : AX.circle, e.from, d, s, ref,
        { ...home(e.from), good: numberOf(e.good), other: e.to, n: e.n }); },
    THEFT(e, ref, d, s) {
      if (e.back || !(e.n > 0)) return; const f = firmOf(e.owner), where = went.get(e.who) ?? (f ? atFirm(f) : out(ROUGH));
      cue(AX.steal, e.who, d, s, ref, { ...where, good: numberOf(e.good), other: e.owner, n: e.n }); },
    FINE(e, ref, d, s) {
      fined.add(`${(d - firstDay) * 12 + s} caught ${e.who} ${e.law} ${e.act}`);
      cue(AX.caught, e.who, d, s, ref, { at: -1, spot: e.spot, good: numberOf(e.good), other: e.by }); },
    // A fine for the same breach has shown the hand on the shoulder already.
    SENTENCE(e, ref, d, s) {
      const key = `caught ${e.who} ${e.law} ${e.act}`; if (fined.has(`${(d - firstDay) * 12 + s} ${key}`)) return;
      cue(AX.caught, e.who, d, s, ref, { at: -1, spot: e.spot, good: numberOf(e.good), other: e.by }, key); },
    REPORT(e, ref, d, s) {
      cue(e.true ? AX.report : AX.falseReport, e.who, d, s, ref, { ...whereabouts(AX.report), other: e.about }); },
    JOB(e, ref, d, s) { const f = T.F[e.firm]; if (!e.op || !f) return; const quit = e.op === 'quit';
      cue(AX[e.op], quit ? e.who : f.purse, d, s, ref, { ...atFirm(f), other: quit ? f.purse : e.who }); },
    FIRM(e, ref, d, s) {
      const a = { split: AX.split, front: AX.front, move: AX.relocate, ruin: AX.ruin }[e.op], ruin = e.op === 'ruin';
      if (a === undefined) return; const other = e.op === 'front' ? e.paper : ruin ? e.purse : -9;
      cue(a, ruin ? e.from : e.purse, d, s, ref, { ...atFirm(T.F[e.firm]), other }); },
    MOVE(e, ref, d, s) { cue(AX.rehouse, e.who, d, s, ref, { ...atHome(e.to), other: e.already[0] ?? -9 }); },
    TRADE(e, ref, d, s) { cue(AX.register, e.who, d, s, ref, whereabouts(AX.register)); },
    LICENCE(e, ref, d, s) { cue(AX.permit, e.who, d, s, ref, whereabouts(AX.permit)); },
    RENT(e, ref, d, s) { cue(AX.let, e.landlord, d, s, ref, { ...atHome(e.home), other: e.payer }, `let ${e.home}`); },
    HOUSE(e, ref, d, s) { if (!e.burnt || e.why !== 'fire') return;
      for (const r of T.R) if (slept[r.id] === e.home && r.house < 0) cue(AX.burnt, r.id, d, s, ref, { ...atHome(e.home) }); },
    SUPPER(e, ref, d, s) {
      if (!e.ate) cue(AX.hungry, e.who, d, s, ref, home(e.who));
      else if (e.from === 'town' && e.good) {
        const g = index.get(e.good); cue(AX.soup, e.who, d, s, ref, { ...out(T.spotOf(T.counter[g])), good: g }); } },
    QUEUE(e, ref, d, s) {
      const f = T.F[e.firm];
      // whoever is served in that hour has a sale to show, and whoever was turned away before has their cue already
      for (const who of e.turnedAway) cue(AX.queue, who, d, s, ref, { ...atFirm(f), good: f.mine[0].out, n: 0 }); },
    SWAP(e, ref, d, s) { deal(e.a, e.b, e.gaveGood, e.gaveGood, e.gaveN, e.covert, AX.swap, ref, d, s, e.spot); },
    SALE(e, ref, d, s) {                                                         // inside: agreed at dawn, for a later hour
      const sea = e.seller === -2, inside = T.slot !== slot % 12, good = numberOf(e.made), n = e.n;
      if (e.buyer === -2 || (sea && (e.covert || inside))) {
        const who = sea ? e.buyer : e.seller, a = e.covert ? AX.nightrun : sea ? AX.import : AX.export;
        cue(a, who, d, s, ref, { ...out(e.spot), good, n }, `${a} ${who} ${e.made}`); }
      else if (e.made !== 'lodging') deal(e.seller, e.buyer, e.made, e.named, n, e.covert, inside && s === 6 ? AX.circle : -1, ref, d, s,
        e.spot);
      else { if (e.named !== e.made) deal(e.seller, e.buyer, e.made, e.named, n, e.covert, -1, ref, d, s, e.spot); return; }
      // What the law makes them fetch before the inspector comes.
      if (acting === null && !inside && shopping && e.buyer >= 0) cue(AX.buy, e.buyer, d, s, ref, { ...shopping, good, n });
      if (acting?.id !== e.buyer) return;
      const more = { ...(went.get(e.buyer) ?? out(e.spot)), good, n };
      if (acting.act === AX.resell) cue(AX.resell, e.buyer, d, s, ref, more, `resell ${e.buyer}`);
      if (acting.act !== AX.buy || !T.larder(good)) return;
      const all = larder.get(e.buyer) ?? { n: 0, ref, more }; all.n += n; larder.set(e.buyer, all); },
    LANDING(e, ref) {
      const c = e.declared ? null : cues.findLast((x) => x.act === AX.nightrun && x.who === e.who && x.good === numberOf(e.good));
      if (c && c.ref[0] !== 'E') c.ref = ref; },
    TREASURY(e, ref, d, s) { if (e.sum !== undefined) pending.chest.push([(d - firstDay) * 12 + s, e.sum]); },
    TRUST(e, ref, d, s) {
      if (e.delta === undefined) return; if (Math.abs(e.delta) >= 1) pending.trust.push([(d - firstDay) * 12 + s, e.delta / T.n]);
      if (!(e.other >= 0)) return; const left = T.R[e.who]?.left;
      if (e.why === 'eviction') cue(AX.evict, e.other, d, s, ref, { ...atHome(left), other: e.who }, `evict ${left}`);
      if (e.why === 'brawls') {
        const f = T.F.find((x) => x.purse === e.other && x.kind.venue);
          if (f) cue(AX.brawl, e.other, d, s, ref, atFirm(f), `brawl ${f.id}`); } },
    MONEY(e, ref, d) { p.money[(d - firstDay) * P + e.who] = e.coins; },
    PATROL(e, ref, d, s) { p.wilf[(d - firstDay) * 12 + s] = e.spot > 0 ? e.spot : spotOfHome(T.R[T.constable].house); } };
  /** A private deal between friends, a sale under another name, payment in goods, or a sale at the back door.
   *  kind: which of them, where the record cannot say. */
  function deal(seller, buyer, made, named, amount, covert, kind, ref, d, s, where) {
    const a = kind >= 0 ? kind : named !== made ? AX.relabel : covert ? AX.covert : -1;
    if (a < 0 || !(seller >= 0) || seller >= LOCALS) return;
    // a shopkeeper may have a stall in the market as well: the record says where it was
    let spot = a === AX.circle ? home(seller) : made === 'lodging' ? home(buyer) : whereabouts(a, seller, index.get(made));
    if (spot.at >= 256 && where > 0 && spot.spot !== where) spot = out(where);
    cue(a, seller, d, s, ref, { ...spot, good: numberOf(made), other: buyer, n: amount }, `${a} ${seller} ${made} ${spot.spot}`);
  }

  // ---- seeing where they went ------------------------------------------------------------------------------------------
  // One of the town's own methods, watched for a week. They are laid over this town alone, so a fork never has them.
  const watch = (name, around) => { const f = T[name]; T[name] = function (...a) { return around(f, a); }; };
  watch('act', (f, a) => { acting = a[0]; f.apply(T, a); acting = null; });
  watch('take', (f, a) => {
    const [r, o] = a, shop = o.f ? atFirm(o.f) : out(T.spotOf(o.place)); if (acting === r && !went.has(r.id)) went.set(r.id, { ...shop });
    shopping = r.id >= 0 ? shop : null; const got = f.apply(T, a); shopping = null; if (!got) return got;
    if (o.f) called(r.id < 0 ? LOCALS - 10 - r.id : r.id, o.f.id);
    if (acting !== r && r.id < 0) strangers.set(r.id, { ...shop, good: o.g, food: !!T.G[o.g].food });
    if (acting === r) {
      const m = went.get(r.id); if (!m.got) Object.assign(m, shop, { good: o.g, got, covert: a[3] !== undefined || o.covert }); }
    return got; });
  const called = (who, firm) => { if (!visits.has(who)) visits.set(who, new Set()); visits.get(who).add(firm); };
  const seen = (r, verb) => (r.act === AX.nightrun ? verb === 'import' || verb === 'export' : verb === SEEN[ACTIONS[r.act]]);
  watch('commit', (f, a) => {
    const [verb, r, good, , , , where, covert] = a, was = place; if (verb === 'attend') turnout.set(r.id, T.spotOf(where));
    place = where; const paid = f.apply(T, a); place = was;
    if (acting !== r || r.id < 0 || !seen(r, verb)) return paid;
    const old = did.get(r.id); if (!old || paid > old.paid) did.set(r.id, { place: where, good, paid, covert }); return paid; });
  T.rec.listen((k, e, ref, d, s) => { const f = HEAR[k]; if (f !== undefined) f(e, ref, d, s); });

  // ---- two hours at a time -------------------------------------------------------------------------------------------------
  const quarters = T.D.PLACES.map((q, i) => (q.outside ? -1 : i)).filter((i) => i >= 0);
  /** What a list holds for later today, which the town has already counted. */
  const later = (list) => {
    while (list.length && list[0][0] < slot) list.shift(); return list.reduce((sum, [t, x]) => (t > slot ? sum + x : sum), 0); };
  function step() {
    const h = T.slot, day = (slot - h) / 12; went = new Map(); did = new Map(); larder = new Map();
    for (const m of [strangers, visits, turnout]) m.clear();
    if (h === 0) { slept = T.R.map((r) => r.house); stood = T.F.map((f) => f.site); }
    T.stepSlot();
    for (const [who, x] of larder) if (x.n > 3) cue(AX.hoard, who, firstDay + day, h, x.ref, { ...x.more, n: x.n });
    const watched = T.book.any('roam'); for (const r of T.R) cell(r, h, watched);
    for (let i = LOCALS; i < P; i++) stranger(i, T.strangers[i - LOCALS]);
    tell(firstDay + day, h);
    shops.push(T.F.map((f, i) => { const g = f.mine[0].out, o = T.offers.find((x) => x.f === f && x.g === g), was = shops.at(-1)?.[i];
      return { open: f.open[h], site: h < 3 ? stood[i] ?? f.site : f.site, sign: o ? o.label : was?.sign ?? g }; }));
    if (h === 0) breakfast(day);
    const loose = (g, k) => Math.max(0, Math.min(65535, Math.round(T.wild[g] - later(pending.loose[k]))));
    p.loose.set(beasts.map(loose), slot * beasts.length);
    const noise = quarters.filter((i) => T.noisy[i]).length / quarters.length;
    p.town.set([T.treasury - later(pending.chest), breadDays(T), T.trust() - later(pending.trust), noise], slot * 4);
    p.ship[slot] = T.D.TOWN.shipDays.includes((h <= 2 ? day + 6 : day) % 7) ? 1 : 0;
    if (!p.wilf[slot]) p.wilf[slot] = p.spot[slot * P + T.constable] || spotOfHome(T.R[T.constable].house);
    slot++;
  }
  /**
   * VISIT and SLEEP: who was a customer in which shop, and who was asleep where. Written here because nobody else knows where people stood.
   * Whoever went in and came out with nothing is a visit too. Strangers visit, but where they sleep is not known. fromSpot: where they
   * were in the two hours before, or -1 at the start of the week and for strangers fresh ashore.
   */
  function tell(d, h) {
    for (const [who, x] of went) if (x.at >= 256 && !visits.has(who)) called(who, x.at - 256);
    const was = (slot - 1) * P, from = (who) => (slot && (who < LOCALS || p.act[was + who] !== AX.sleep) ? p.spot[was + who] : -1);
    for (const [who, firms] of visits) for (const firm of firms) T.rec.visit({ who, firm, d, slot: h, fromSpot: from(who) });
    for (const r of T.R) if (r.act === AX.sleep && !serving(r, h))
      T.rec.sleep({ who: r.id, d, slot: h, spot: spotOfHome(h < 3 ? slept[r.id] : r.house) });
  }
  /** The sentence somebody is serving in these two hours, or the place where a law wants them, if that leaves them nothing else to do. */
  const serving = (r, h) => (!SPARE.has(r.act) || r.jail > 0 ? null : turnout.has(r.id) ? [AX.idle, turnout.get(r.id)]
    : r.stocks === T.day && within(h, 3, 8) ? [AX.idle, COURT]
    : r.toil >= T.day && within(h, 3, 7) ? [AX.work, GRANARY] : null);
  /** What one resident was doing, before any cue. */
  function cell(r, h, watched) {
    const i = slot * P + r.id, a = r.act, house = h < 3 ? slept[r.id] : r.house, seen = did.get(r.id), shop = went.get(r.id);
    let act = a, bits = 0, spot = AT_HOME.has(a) ? atHome(house) : out(spotOfHome(house)), good = 255;
    if (AT_SHOP.has(a) && shop) {
      spot = shop; good = shop.good ?? 255; if (shop.covert) bits |= F.COVERT; if (shop.got && a !== AX.visit) bits |= F.CARRYING; }
    else if (a === AX.work) { const f = T.F[r.job >= 0 ? r.job : r.firm]; if (f) spot = atFirm(f); }
    else if (a === AX.jail) spot = out(CELLS);
    else if (a === AX.sell) { const o = r.stall?.[0]; spot = out(T.spotOf(T.stalls)); good = o?.g ?? 255; if (o?.covert) bits |= F.COVERT; }
    else if (seen) {
      good = seen.good; if (seen.covert) bits |= F.COVERT;
      const f = a !== AX.queue ? null : T.F.find((x) => x.place === seen.place && x.mine[0].out === T.daily);
      if (!AT_HOME.has(a)) spot = f ? atFirm(f) : out(T.spotOf(seen.place, r)); }
    const held = serving(r, h); if (held !== null) { act = held[0]; spot = out(held[1]); }
    else if (a === AX.sleep) { if (house < 0) act = AX.rough; else bits |= F.INSIDE; bits |= F.ASLEEP; }
    // By day people idle on the doorstep. Where a law watches the streets, they do it indoors.
    else if (house < 0 && r.exile && AT_HOME.has(a)) spot = out(BEYOND);
    else if (AT_HOME.has(a) && house >= 0 && (a !== AX.idle || NIGHT(h) || watched)) bits |= F.INSIDE;
    if (LINES.has(a)) bits |= F.QUEUE; if (LADEN.has(a)) bits |= F.CARRYING; if (a === AX.nightrun) bits |= F.COVERT;
    p.act[i] = act; p.spot[i] = spot.spot; p.at[i] = spot.at; p.good[i] = good; p.flags[i] = bits;
  }
  /** Strangers are seen only where they spend. Otherwise they are out of the picture, which staging takes from spot 0. */
  function stranger(id, x) {
    const i = slot * P + id, s = x && strangers.get(x.id);
    if (!s) { p.act[i] = AX.sleep; p.flags[i] = F.INSIDE | F.ASLEEP; return; }
    p.act[i] = s.food ? AX.buy : AX.visit; p.spot[i] = s.spot; p.at[i] = s.at; p.good[i] = s.good;
  }
  function breakfast(day) {
    for (const x of T.strangers) p.money[day * P + LOCALS - 10 - x.id] = x.money;
    const lives = T.lives; for (const x of T.H) {
      const i = day * HOMES + x.id; let all = 0, hutch = false;
      for (const g of lives) {
        let sum = 0, own = false;
        for (const j of x.folk) { sum += T.R[j].stock[g]; own ||= bred.has(`${j} ${T.names[g]}`) || T.R[j].did[AX.breed * T.NG + g] > -99; }
        all += sum; hutch ||= own && sum >= FEW; }
      const empty = !x.folk.length && x.owner >= 0 && !x.shut && !(x.burnt > 0);
      p.homes.folk[i] = Math.min(255, x.folk.length); p.homes.animals[i] = Math.min(255, Math.floor(all));
      p.homes.state[i] = (x.shut ? STATE.SHUT : 0) | (x.burnt > 0 ? STATE.BURNT : 0) | (empty ? STATE.LET : 0)
        | (hutch ? STATE.HUTCHES : 0); }
  }

  // ---- the end of the week ------------------------------------------------------------------------------------------------------
  /** The reasons and the breaches find the acts they belong to. A reason whose act left no record of its own is itself the cue. */
  function join() {
    const byWho = new Map(), put = (w, c) => { if (!byWho.has(w)) byWho.set(w, []); byWho.get(w).push(c); };
    const list = (c) => { put(c.who, c); if (c.act === AX.lend && c.other >= 0) put(c.other, c); }; cues.forEach(list);
    for (const y of whys) {
      const own = byWho.get(y.who) ?? [], day = y.slot - y.slot % 12;
      const end = y.again ? SLOTS : y.here ? y.slot + 1 : day + 12;
      // A stall holds more than the good it was opened for.
      const same = (good) => good === 255 || y.good === 255 || good === y.good || y.act === AX.sell;
      const fits = (c) => c.act === y.act && same(c.good) && c.slot >= (y.here ? y.slot : day) && c.slot < end;
      if (PASSIVE.has(y.act)) {
        const i = y.slot * P + y.who, c = own.find((x) => x.act === y.act && x.slot === y.slot && same(x.good));
        if (c) { c.law = true; c.bits |= y.bits; }
        else if (p.act[i] === y.act) { p.flags[i] |= y.bits; if (!SPARE.has(y.act)) ruled.add(i); }
        continue; }
      const mine = own.filter(fits), soon = mine.filter((c) => c.slot < day + 12), first = soon.find((c) => c.slot === y.slot) ?? soon[0];
      let found = first !== undefined; for (const c of mine) { c.law = true; mark(c, y.who, y.bits & ~F.INVENTOR); }
      if (first) mark(first, y.who, y.bits);
      // What they do for two hours at a time is in the cells already.
      for (let t = y.slot; t < end; t++) {
        const i = t * P + y.who; if (p.act[i] !== y.act || !same(p.good[i])) continue;
        p.flags[i] |= found ? y.bits & ~F.INVENTOR : y.bits; if (t === y.slot && y.good !== 255) p.good[i] = y.good;
        ruled.add(i); if (t < day + 12) found = true; }
      if (found || (y.act === AX.sell && y.where.at >= 256)) continue;           // a shop that keeps to the law looks like any shop
      cue(y.act, y.who, y.d, y.s, y.ref, { ...y.where, good: y.good }); const c = cues.at(-1);
      if (c?.ref === y.ref) { list(c); c.law = true; mark(c, y.who, y.bits); }
    }
    for (const x of wrongs) {
      const i = x.slot * P + x.who; if (x.slot < 0 || x.slot >= SLOTS || !(x.who >= 0)) continue;
      if (x.act === SAID.roam) { if (!(p.flags[i] & F.INSIDE)) p.flags[i] |= F.BREAKING; continue; }
      if (NO_ACT.has(x.act)) continue; const is = (a) => ACTIONS[a] === x.act || ALSO[x.act]?.includes(ACTIONS[a]);
      if (is(p.act[i])) p.flags[i] |= F.BREAKING;
      for (const c of byWho.get(x.who) ?? []) if (c.slot === x.slot && c.who === x.who && is(c.act)) c.bits |= F.BREAKING; }
  }
  const mark = (c, who, bits) => { if (c.who === who) c.bits |= bits; else c.mate = (c.mate ?? 0) | bits; };
  /** How much a cue has to say, against what the person was doing anyway. */
  function rank(c, i) {
    if (c.law) return 4; if (c.bits & F.BREAKING || QUIET.has(c.act)) return 3; if (HARD.has(c.act)) return 2; const a = p.act[i];
    return SPARE.has(a) || a === c.act || (a === AX.buy && (c.act === AX.hoard || (c.act === AX.queue && p.at[i] < 0))) ? 1 : 0;
  }
  function settle() {
    const best = new Map(); for (const c of cues) {
      const put = (who, mate) => {
        const i = c.slot * P + who, r = rank(c, i); if (r > (best.get(i)?.r ?? 0)) best.set(i, { r, c, mate }); };
      put(c.who, false); if (c.act === AX.caught) p.flags[c.slot * P + c.who] |= F.CAUGHT;
      if (c.act === AX.lend && c.mate !== undefined && c.other >= 0) put(c.other, true); }       // whoever asked for the loan is in it too
    for (const [i, { r, c, mate }] of best) {
      if (ruled.has(i) && r < 4) continue; if (p.act[i] === AX.jail && r < 4) continue;
      const bits = (p.flags[i] & (p.act[i] === c.act ? 0xffff : F.CAUGHT)) | (mate ? c.mate : c.bits), who = i % P;
      const spot = mate ? home(who) : c, quiet = c.act === AX.covert || c.act === AX.nightrun;
      p.act[i] = c.act; p.spot[i] = spot.spot; p.at[i] = spot.at;
      p.good[i] = c.good; p.other[i] = mate ? c.who : c.other;
      p.flags[i] = bits | (LINES.has(c.act) ? F.QUEUE : 0) | (LADEN.has(c.act) ? F.CARRYING : 0) | (quiet ? F.COVERT : 0); }
  }
  function finish() {
    T.rec.listen(null); for (const k of ['act', 'take', 'commit']) delete T[k];
    join(); settle();
    // A firm that opened in midweek has no row before that day: shut, and no door until then.
    const nf = T.F.length;
    const col = (f) => Uint8Array.from({ length: SLOTS * nf }, (_, i) => f(shops[Math.floor(i / nf)]?.[i % nf], T.F[i % nf]));
    p.firms = { open: col((x) => x?.open ?? 0), site: col((x) => (x?.site >= 0 ? x.site : 255)),
      sign: col((x, f) => x?.sign ?? f.mine[0].out),
      queue: new Uint8Array(SLOTS * nf) };
    for (let i = 0; i < SLOTS * P; i++) {
      const k = p.at[i] - 256; if (k >= 0 && (p.act[i] === AX.queue || p.act[i] === AX.buy)) p.firms.queue[Math.floor(i / P) * nf + k]++; }
    p.cues = cues.sort((a, b) => a.slot - b.slot || a.seq - b.seq)
      .map(({ slot, act, who, spot, at, good, other, n, ref }) => ({ slot, act, who, spot, at, good, other, n, ref }));
    return p;
  }
  return { step, finish };
}

/** Seven days from Monday, slot 0. onDay is told the day of the week, 1 to 7, after each. */
export function playWeek(town, onDay = null) {
  const tape = createPlayback(town);
  for (let s = 1; s <= SLOTS; s++) { tape.step(); if (s % 12 === 0) onDay?.(s / 12); }
  return tape.finish();
}
/** Every buffer of a record, for postMessage's transfer list. */
export const buffers = (play) => [play, play.firms, play.homes].flatMap((o) => Object.values(o))
  .filter((a) => ArrayBuffer.isView(a)).map((a) => a.buffer);
