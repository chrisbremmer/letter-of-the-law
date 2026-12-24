// Law books as a player might write them, and what each looks like once its gap is closed. Used by schemes.test.mjs and schemes-books.mjs.
import { makeTown, forkTown } from '../../game/sim/engine.js';
import { createRecords, createLog } from '../../game/sim/records.js';
import { translateAll, factsOf } from '../../game/sim/translate.js';
import { fromShort } from '../../game/clerk/rules.js';

/** [what was typed, the clerk's shorthand for it], and with `mend` the same law with the gap closed, as laws for the engine. */
const law = (typed, short) => [typed, short];
const also = (verb, ...good) => (laws) => laws.map((l) => ({ ...l, on: { ...l.on, verb: [...new Set([...l.on.verb, ...verb])],
  ...(good.length && { good: [...new Set([...(l.on.good ?? []), ...good])] }) } }));
/** The same law, and one more beside it. */
const and = (...more) => (laws) => [...laws, ...more.map((l, i) => ({ id: `M${i}`, statute: laws[0].statute, ...l }))];
export const BOOKS = {
  loafCap: { laws: [law('A loaf may not cost more than a shilling.', 'cap sell bread amt=1c')], mend: also([], 'cake') },
  noDrink: { laws: [law('Nobody may sell ale or gin.', 'ban sell ale,gin pen=fine:20')], mend: also([], 'cordial') },
  noGin: { laws: [law('Nobody may sell gin.', 'ban sell gin')], mend: also([], 'ale', 'cordial') },
  cakeBan: { laws: [law('Nobody may sell cake.', 'ban sell cake')], mend: also([], 'bread') },
  drinkTax: { laws: [law('A shilling tax on every ale.', 'tax sell ale amt=1c')], mend: also([], 'gin', 'cordial') },
  licence: { laws: [law('Nobody may sell drink without a licence. Licences are 20 shillings.', 'license sell drink amt=20c')], mend: also(['swap']) },
  rentCap: { laws: [law('No rent above six shillings.', 'cap rent house amt=6c')], mend: also([], 'board') },
  rentHalf: { laws: [law('Half of every rent goes to the town.', 'tax rent house amt=50%')], mend: also([], 'board') },
  noGoose: { laws: [law('Nobody may keep a goose.', 'ban own goose')], mend: and({ effect: 'ban', on: { verb: ['lend'], good: ['goose'] }, fine: 60 }) },
  oneLog: { laws: [law('No house may keep more than one log.', 'cap own wood amt=1i#household')], mend: and({ effect: 'ban', on: { verb: ['lend'], good: ['wood'] }, fine: 60 }) },
  twoLoaves: { laws: [law('Nobody may keep more than two loaves.', 'cap own bread amt=2i')], mend: and({ effect: 'ban', on: { verb: ['lend'], good: ['bread'] }, fine: 60 }) },
  coin: { laws: [law('Nobody may keep more than forty shillings.', 'cap own coin amt=40c')], mend: and({ effect: 'ban', on: { verb: ['lend'] }, fine: 60 }) },
  ratPay: { laws: [law('Two shillings for every rat.', 'bounty surrender rat amt=2c')], mend: () => [] },
  ratBoth: { laws: [law('Two shillings for every rat.', 'bounty surrender rat amt=2c'), law('No house may keep a rat.', 'ban own rat')], mend: () => [] },
  loafPay: { laws: [law('Pay sixpence for every loaf sold.', 'bounty sell bread amt=1s')], mend: () => [] },
  report: { laws: [law('Half a crown for reporting.', 'bounty report amt=5s'), law('Nobody may sell gin.', 'ban sell gin')], mend: () => [] },
  labour: { laws: [law('Three shillings a week to every labourer.', 'subsidise amt=3c/week who=labourer')], mend: () => [] },
  bakerTax: { laws: [law('Bakers pay a shilling for every loaf they sell.', 'tax sell bread amt=1c who=baker')], mend: (laws) => laws.map(({ who, ...l }) => ({ ...l, on: { ...l.on, good: ['bread', 'cake'] } })) },
  noise: { laws: [law('No noise after eight at night. Fine: 100 shillings.', 'ban noise h=20-0 pen=fine:100')], mend: () => [] },
  landlord: { laws: [law('Landlords pay five shillings for every house.', 'tax own house amt=5c/week')], mend: (laws) => laws.map(({ each, limit, ...l }) => ({ ...l, on: { verb: ['let'], good: ['lodging', 'board'] } })) },
  // Nothing here is worth getting round, so she should say so.
  bucket: { laws: [law('Every house must own a bucket.', 'require own bucket amt=1i#household')], none: true },
  quayTavern: { laws: [law('No tavern may open on the quay.', 'ban open who=tavernkeeper at=harbour pen=fine:40')], none: true },
  hireGrant: { laws: [law('Five shillings for every new hire.', 'subsidise hire amt=5c')], none: true },
};

/** The LawRecords of a book, as far as Ottilie and the binder need them. */
export function recordsOf(book, town) {
  const facts = factsOf(town);
  return book.laws.map(([typed, short], i) => { const x = translateAll(fromShort(short), { id: `L${i + 1}`, facts }); return { id: `L${i + 1}`, typed, rules: x.rules, laws: x.laws }; });
}
/** Two quiet weeks, then a Monday under this book, in a copy of the town. The recorder keeps week 0 (the last quiet days) out of the way. */
export function tuesday(calm, records, laws = records.flatMap((r) => r.laws)) {
  const t = forkTown(calm); t.rec = createRecords(t, { base: t.day }); for (const r of records) t.rec.law({ law: r.id, op: 'start', typed: r.typed, do: r.rules.map((x) => x.do) });
  t.enact(laws); t.run(1 / 7); return t;
}
export const logOf = (t, ...weeks) => createLog(weeks.map((w) => t.rec.week(w)));
export const calmTown = (seed, weeks = 2) => makeTown({ seed }).run(weeks);
