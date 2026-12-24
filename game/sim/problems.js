// The ten problems, the prologue's settings, and which town gets what, as data. sim/term.js starts them, and tools/bake-prologue.mjs
// reads PROLOGUE. The engine knows only the kinds of change a crisis is made of (startCrisis, setDials). Nothing here says how a law is
// dodged.
// crisis: dials  values that replace those in data.DIALS while it lasts      loose  so many more of a wild good outdoors, once
//         ship   so many of a good on every call of the ship           duty   the Crown's laws; bill: its share of what is dodged
// first: what replaces parts of the crisis in the five-week term. null: the prologue has already begun it.
// long: the same for the ten-week term, where a crisis is shorter and milder, because two or three of them always overlap.
import { CAST } from '../data/roster.js';

/**
 * One fixed town for every five-week code: a calm week, then two of rats under the old bounty. In seed 136 Nessa breeds first, two days
 * after the bounty, and nobody follows for three more. Also fit for the film: seeds 295 and 342. chest, credit: the old magistrate's.
 */
export const PROLOGUE = { code: null, seed: 136, chest: 3400, credit: 0, loose: { rat: 200 }, room: { rat: 2 }, bounty: 4 };

// ---- who comes to the desk -----------------------------------------------------------------------------------------
/** Whoever has it worst. One of the twelve is preferred if it is nearly as bad for them. */
function worst(town, score) {
  let top = null, one = null;
  for (const r of town.R) {
    const x = r.jail > 0 ? -1 : score(r);
    if (!top || x > top.x) top = { id: r.id, x };
    if (r.named && (!one || x > one.x)) one = { id: r.id, x }; }
  return one && one.x > 0 && one.x >= top.x * 0.6 ? one.id : top.id;
}
const stock = (town, r, good) => r.stock[town.names.indexOf(good)];
const owns = (town, id, kind) => town.F.some((f) => f.purse === id && f.kind.kind === kind);
/** The baker, for as long as he has a bakery. */
const baker = (town) => (owns(town, CAST.ODO, 'bakery') ? CAST.ODO : town.F.find((f) => f.kind.kind === 'bakery')?.purse ?? CAST.RUTH);
const quarter = (n) => (r) => (r.home === n ? 1 : 0);
const tenant = (town, r) => (r.house >= 0 && town.H[r.house].owner >= 0 && town.H[r.house].owner !== r.id ? town.H[r.house].ask : 0);

// ---- the problems ----------------------------------------------------------------------------------------------------
/**
 * tickets: the three that are offered. spare: what takes the place of one that has no meaning under today's book.
 * lines: what is said instead, while a law such as `law` stands, or where `when(town, who)` holds.
 * petitioner(town, log) -> id. line: at most twelve words, and true whoever says it. spot: where the camera goes.
 * signer: who wants that law.
 */
export const PROBLEMS = [
  { id: 'rats', title: 'Rats in the granary', weeks: 6, spot: 12, petitioner: baker, first: null,
    long: { weeks: 3, loose: { rat: 700 }, dials: { room: { rat: 3 } } },
    crisis: { loose: { rat: 1400 }, dials: { room: { rat: 5 } } },
    line: 'There are rats in the flour. I sell the flour.',
    lines: [{ law: 'bounty surrender rat amt=2c', line: 'We pay for rats. I have never seen so many rats.' }],
    tickets: [
      { text: 'Stop paying for rats.', short: ['repeal obj=rat'], signer: CAST.ODO },
      { text: 'Pay one shilling, not two.', short: ['amend obj=rat set.amt=1c'], signer: CAST.HECTOR },
      { text: 'Stop paying. Every house must keep a cat.', short: ['repeal obj=rat', 'require own cat amt=1i#household'],
        signer: CAST.LETTICE }],
    spare: [
      { text: 'Every house must keep a cat.', short: ['require own cat amt=1i#household'], signer: CAST.LETTICE },
      { text: 'Sixpence for every rat.', short: ['bounty surrender rat amt=1s'], signer: CAST.NESSA },
      { text: 'Nobody may breed a rat.', short: ['ban breed rat pen=fine:10'], signer: CAST.HECTOR }] },
  { id: 'noise', title: 'Nobody can sleep', weeks: 6, spot: 9, petitioner: (town) => worst(town, (r) => r.fatigue),
    crisis: { dials: { revel: 1, din: 1 } }, first: { dials: { revel: 1, din: 0.65 } }, other: { dials: { revel: 1, din: 0.8 } }, long: { weeks: 2, dials: { revel: 1, din: 0.5 } },
    line: 'I have not slept. I know all the songs now.',
    tickets: [
      { text: 'No noise after eight at night. Fine: 100 shillings.', short: ['ban noise h=20-0 pen=fine:100'], signer: CAST.HECTOR },
      { text: 'No tavern may open on the quay.', short: ['ban open who=tavernkeeper at=docks'], signer: CAST.LUSK },
      { text: 'Taverns pay 10 shillings to open after eight.', short: ['tax open who=tavernkeeper h=20-0 amt=10c'], signer: CAST.WILF }],
    spare: [
      { text: 'Nobody may sell drink after ten at night.', short: ['ban sell drink h=22-0'], signer: CAST.RUTH },
      { text: 'No smith may open before eight in the morning.', short: ['ban open who=smith h=0-8'], signer: CAST.MAGDA }] },
  { id: 'blaze', title: 'A dry, windy month', weeks: 4, spot: 3,
    petitioner: (town) => worst(town, (r) => (r.house >= 0 && stock(town, r, 'bucket') < 1 ? 1 + stock(town, r, 'wood') : 0)),
    crisis: { dials: { dry: 1 } }, long: { weeks: 2 },
    line: 'Everything is dry. I have a house and no bucket.',
    lines: [{ when: (town, who) => stock(town, town.R[who], 'bucket') >= 1, line: 'Everything is dry. I have a house and one bucket.' },
      { law: 'require own bucket amt=1i#household', line: 'Everything is dry. The law says that I have a bucket.' }],
    tickets: [
      { text: 'Every house must own a bucket.', short: ['require own bucket amt=1i#household'], signer: CAST.RUTH },
      { text: 'Four shillings for every bucket brought to the courthouse.', short: ['bounty surrender bucket amt=4c'], signer: CAST.JORY },
      { text: 'No house may keep more than one log.', short: ['cap own wood amt=1i#household'], signer: CAST.HECTOR }],
    spare: [
      { text: 'Nobody may buy more than one log a day.', short: ['cap buy wood amt=1i/day'], signer: CAST.RUTH },
      { text: 'Two shillings for every bucket sold.', short: ['bounty sell bucket amt=2c'], signer: CAST.JORY }] },
  { id: 'bread', title: 'The harvest has failed', weeks: 4, spot: 10, petitioner: baker,
    crisis: { dials: { luck: { field: 0.15 }, world: { grain: 3.2 } } }, first: { weeks: 2, dials: { luck: { field: 0.5 },
      world: { grain: 1.8 } } }, long: { weeks: 2, dials: { luck: { field: 0.5 }, world: { grain: 1.8 } } },
    line: 'The harvest has failed. I would charge less if you made me.',
    tickets: [
      { text: 'A loaf may not cost more than a shilling.', short: ['cap sell bread amt=1c'], signer: CAST.RUTH },
      { text: 'Pay sixpence for every loaf sold.', short: ['bounty sell bread amt=1s'], signer: CAST.ODO },
      { text: 'Nobody may sell cake.', short: ['ban sell cake'], signer: CAST.LUSK }],
    spare: [
      { text: 'No grain may leave the town.', short: ['ban export grain'], signer: CAST.RUTH },
      { text: 'Sixpence for every sack of grain landed.', short: ['bounty import grain amt=1s'], signer: CAST.IVO }] },
  { id: 'sailors', title: 'Two crews ashore', weeks: 3, spot: 14, petitioner: (town) => worst(town, (r) => quarter(0)(r) * (100 - r.trust)),
    crisis: { dials: { crowd: 60, purse: 60 } }, long: { weeks: 2 },
    line: 'Two crews are ashore. They have wages and one idea.',
    tickets: [
      { text: 'Nobody may sell ale or gin.', short: ['ban sell ale,gin'], signer: CAST.LUSK },
      { text: 'One licence to sell drink, at 20 shillings.', short: ['license sell drink amt=20c'], signer: CAST.MAGDA },
      { text: 'Sixpence tax on every drink.', short: ['tax sell drink amt=1s'], signer: CAST.WILF }],
    spare: [
      { text: 'Nobody may sell drink after eight at night.', short: ['ban sell drink h=20-0'], signer: CAST.RUTH },
      { text: 'No tavern may open on the quay.', short: ['ban open who=tavernkeeper at=docks'], signer: CAST.HECTOR }] },

  // The other five are for the ten-week term.
  { id: 'rents', title: 'Rents are doubling', weeks: 7, spot: 1, petitioner: (town) => worst(town,
    (r) => tenant(town, r) / (20 + Math.max(0, r.money))),
    crisis: { dials: { rentPush: 3 } }, long: { weeks: 3, dials: { rentPush: 2.2 } },
    line: 'My rent is going up. The room is staying where it is.',
    tickets: [
      { text: 'No rent above 12 shillings.', short: ['cap rent house amt=12c'], signer: CAST.JORY },
      { text: 'Every house pays 5 shillings.', short: ['tax - amt=5c#household'], signer: CAST.HECTOR },
      { text: 'Half of every rent goes to the town.', short: ['tax rent house amt=50%'], signer: CAST.WILF }],
    spare: [
      { text: 'No rent above 8 shillings.', short: ['cap rent house amt=8c'], signer: CAST.RUTH },
      { text: 'Nobody may be put out of a house.', short: ['ban evict'], signer: CAST.NESSA }] },
  { id: 'cove', title: 'Lights in the cove', weeks: 5, spot: 15, petitioner: () => CAST.WILF,
    crisis: { ship: { gin: 160 }, dials: { world: { gin: 0.7 } }, bill: 0.16,
      duty: [{ id: 'C1.1', statute: 'C1', effect: 'tax', on: { verb: ['import'], good: ['gin'] }, amount: 5, fine: 20 }] },
        long: { weeks: 3, bill: 0.05 },
    // what the Crown's duty says, for the statute book
    crown: { typed: 'Every glass of gin landed pays the Crown half a crown.', short: 'tax import gin amt=5s pen=fine:10' },
    line: 'There are lights in the cove. None of them are fishing.',
    tickets: [
      { text: 'Half a crown for reporting a smuggler.', short: ['bounty report amt=5s'], signer: CAST.RUTH },
      { text: 'Nobody may sell gin.', short: ['ban sell gin'], signer: CAST.LUSK },
      { text: 'Nothing may be landed after dark.', short: ['ban import goods h=20-6'], signer: CAST.HECTOR }],
    spare: [
      { text: 'A shilling tax on every glass of gin.', short: ['tax sell gin amt=1c'], signer: CAST.WILF },
      { text: 'No gin may be landed.', short: ['ban import gin pen=fine:40'], signer: CAST.LUSK }] },
  { id: 'geese', title: 'Stray geese', weeks: 5, spot: 8, petitioner: (town) => worst(town,
    (r) => (r.id === CAST.LETTICE ? 0 : 100 - r.trust)),
    crisis: { loose: { goose: 260 }, dials: { room: { goose: 6 } } }, long: { weeks: 2, loose: { goose: 160 },
      dials: { room: { goose: 3.5 } } },
    line: 'There are more geese than people. They know it.',
    tickets: [
      { text: 'Every house must keep a goose.', short: ['require own goose amt=1i#household'], signer: CAST.LETTICE },
      { text: 'Nobody may keep a goose.', short: ['ban own goose'], signer: CAST.HECTOR },
      { text: 'Six shillings for every goose.', short: ['bounty surrender goose amt=6c'], signer: CAST.NESSA }],
    spare: [
      { text: 'Nobody may let a goose loose.', short: ['ban release goose'], signer: CAST.HECTOR },
      { text: 'Two shillings for every goose.', short: ['bounty surrender goose amt=2c'], signer: CAST.JORY }] },
  { id: 'hoarding', title: 'A rumour of empty shelves', weeks: 3, spot: 7, petitioner: () => CAST.RUTH,
    crisis: { dials: { fear: 0.9, luck: { oven: 0.4, trawl: 0.4 } } }, long: { weeks: 2, dials: { fear: 0.6, luck: { oven: 0.65,
      trawl: 0.65 } } },
    line: 'They say the shelves will be empty. I have heard it twice.',
    tickets: [
      { text: 'Nobody may keep more than two loaves.', short: ['cap own bread amt=2i'], signer: CAST.LUSK },
      { text: 'Pay sixpence for every loaf sold.', short: ['bounty sell bread amt=1s'], signer: CAST.ODO },
      { text: 'A loaf may not cost more than a shilling.', short: ['cap sell bread amt=1c'], signer: CAST.RUTH }],
    spare: [
      { text: 'No grain may leave the town.', short: ['ban export grain'], signer: CAST.ODO },
      { text: 'Nobody may sell cake.', short: ['ban sell cake'], signer: CAST.LUSK }] },
  { id: 'unpaid', title: 'Work without wages', weeks: 8, spot: 16, petitioner: (town) => worst(town,
    (r) => (r.job >= 0 ? 100 / (10 + Math.max(0, r.money)) : 0)),
    crisis: { dials: { bargain: 0.35 } }, long: { weeks: 2, dials: { bargain: 0.7 } },
    line: 'There is work. There are no wages. I have counted both.',
    tickets: [
      { text: 'Firms pay 5 shillings for each worker over four.', short: ['tax hire who=employer amt=5c if=qty>4'], signer: CAST.JORY },
      { text: 'Five shillings for every new hire.', short: ['bounty hire amt=5c'], signer: CAST.IVO },
      { text: 'Three shillings a week to every labourer.', short: ['subsidise live who=labourer amt=3c/week'], signer: CAST.NESSA }],
    spare: [
      { text: 'Nobody may be dismissed.', short: ['ban dismiss'], signer: CAST.JORY },
      { text: 'No grain may leave the town.', short: ['ban export grain'], signer: CAST.RUTH }] },
];
export const problemOf = (id) => PROBLEMS.find((p) => p.id === id);
/**
 * What each petition is about, so that a law can be seen to answer it or to be about something else: what a rule names (obj, act, who), or a
 * word that was typed. Generous on purpose: rats in bells are an answer to rats.
 */
const SUBJECT = {
  rats: [['rat', 'cat', 'grain'], /\b(rats?|cats?|vermin|mice|granary|flour|grain)\b/i],
  noise: [['noise', 'open', 'tavernkeeper', 'smith'], /\b(nois\w*|sing\w*|songs?|music|sleep\w*|quiet\w*|silen\w*|loud\w*|snor\w*|bed|bells?|taverns?|whistl\w*|drums?|shout\w*)\b/i],
  blaze: [['bucket', 'wood', 'light'], /\b(fires?|buckets?|wood|logs?|burn\w*|candles?|smok\w*|flames?|chimneys?|water|dry)\b/i],
  bread: [['bread', 'cake', 'grain', 'food', 'fish', 'baker', 'farmer'], /\b(bread|loaf|loaves|cakes?|grain|harvest|food|eat\w*|hungry|suppers?|meals?|bak\w+|farm\w*|fish)\b/i],
  sailors: [['ale', 'gin', 'drink', 'cordial', 'sailor', 'tavernkeeper'], /\b(sailors?|strangers?|crews?|ships?|drink\w*|drunk\w*|ale|gin|rum|beer|taverns?|brawl\w*|fight\w*|docks?|quay)\b/i],
  rents: [['house', 'rent', 'evict', 'landlord'], /\b(rents?|landlords?|lodg\w*|tenants?|evict\w*|rooms?|put out|thrown out)\b/i],
  cove: [['gin', 'import', 'export', 'report'], /\b(smuggl\w*|gin|cove|boats?|land(ed|ing)|cargo\w*|ships?|lights?|lanterns?|report\w*)\b/i],
  geese: [['goose'], /\b(goose|geese|gander\w*|feathers?|honk\w*)\b/i],
  hoarding: [['bread', 'cake', 'grain', 'food', 'fish', 'hoard'], /\b(shel(f|ves)|hoard\w*|bread|loaf|loaves|cakes?|grain|food|queue\w*|rumou?rs?|shops?)\b/i],
  unpaid: [['hire', 'dismiss', 'work', 'pay', 'employer', 'labourer'], /\b(wages?|work\w*|hire\w*|dismiss\w*|sack\w*|jobs?|labourers?|employ\w*|unpaid)\b/i],
};
/** Is a sheet about this petition? rules: all it sets down, and those of every law it changes. */
export function answers(id, typed, rules) {
  const [names, words] = SUBJECT[id], p = problemOf(id); if (p.tickets.concat(p.spare).some((t) => t.text === typed.trim())) return true;
  return words.test(typed) || rules.some((r) => [r.act, ...[].concat(r.obj ?? [], r.who ?? [])].some((x) => names.includes(x)));
}
/**
 * Five-week towns from this code on are other towns: another granary, law and order of problems, and no film. 5000: there are none yet.
 * It becomes 3000 in the same step in which main.js and shell/town-code.js know the difference (tmp/requests/w1-join.md).
 */
export const OTHERS_FROM = 3000;
/** The town of the film, with its rats. All of them share one prologue. */
export const isFirstTerm = (code) => code < OTHERS_FROM;
/** Five weeks, with the mercies of a first term. */
export const isShort = (code) => code < 5000;

/** The crisis this problem starts, as the engine takes it, or null if the prologue has begun it already. */
export function crisisOf(p, code) {
  if (isFirstTerm(code) && p.first === null) return null;
  // the other five-week towns are richer than the first, and stand more noise
  const soft = (isFirstTerm(code) ? p.first : isShort(code) && p.other ? p.other : p.long) ?? {};
  return { id: p.id, weeks: p.weeks, ...p.crisis, ...soft };
}

// ---- which town gets what --------------------------------------------------------------------------------------------
/** Chance that belongs to the town code alone, so that asking twice, or asking early, changes nothing. */
function dice(code) {
  let x = (code * 48271 + 11) % 2147483647; for (let i = 0; i < 4; i++) x = x * 48271 % 2147483647;
  return (n) => { x = x * 48271 % 2147483647; return x % n; };
}
const FIRST = ['rats', 'noise', 'blaze', 'bread', 'sailors'], HUNGRY = new Set(['bread', 'hoarding', 'unpaid']);
/** Bread, hoarding and unpaid empty purses and plates: never neighbours, never first and never last. */
const bearable = (list) => list.every((id, i) => !HUNGRY.has(id) || (i > 0 && i < list.length - 1 && !HUNGRY.has(list[i - 1])));
/** The problems of a term, one a week. */
export function orderFor(code) {
  if (isFirstTerm(code)) return FIRST.slice();
  const roll = dice(code), list = PROBLEMS.map((p) => p.id);
  const some = () => (isShort(code) ? list.slice(0, 5) : list), other = () => !isShort(code) || list[0] !== 'rats';
  do for (let i = list.length - 1; i > 0; i--) { const j = roll(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
  while (!bearable(some()) || !other());
  return some();
}

const BOUNTY = { typed: 'Two shillings for every rat.', short: 'bounty surrender rat amt=2c' };
const INHERITED = [BOUNTY,
  { typed: 'Every house must keep a bucket.', short: 'require own bucket amt=1i#household' },
  { typed: 'Every house must keep a goose.', short: 'require own goose amt=1i#household' },
  { typed: 'No noise after eight at night.', short: 'ban noise h=20-0' },
  { typed: 'Every house pays 5 shillings.', short: 'tax - amt=5c#household' },
  { typed: 'Half a crown for every report.', short: 'bounty report amt=5s' }];
/** The law that was here before the player. */
export function inheritedFor(code) {
  if (isFirstTerm(code)) return { ...BOUNTY }; const list = isShort(code) ? INHERITED.slice(1) : INHERITED;
  return { ...list[dice(code + 7)(list.length)] };
}
