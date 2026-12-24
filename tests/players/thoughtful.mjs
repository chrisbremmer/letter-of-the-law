// Somebody who reads the counters and the cards: drops what empties the chest, guards the bread, mends a law that was got round, keeps
// costs down, and otherwise leaves the town in peace. Should win 50 to 75 terms in 100. Its figures are first guesses: nobody has tuned them.
// It works from the words on the screen, as a person would, and remembers only what it did itself.
const PAYS = /\b(?:shillings?|sixpence|pence|coins?|pay|reward|bounty)\b/i, TAKES = /\b(?:tax|fine|licence|must pay|pays? (?:\w+ )*(?:to open|a house)|may not cost|above|more than)\b/i;
/** Does a law with these words spend the town's money? */
export const spends = (typed) => PAYS.test(typed) && !TAKES.test(typed) && !/^(?:stop|no|nobody|scrap)\b/i.test(typed);
// Engine coins, days, points in 100. The town is lost below 0, 2 and 40.
const LOW = { purse: 500, bread: 3, trust: 46 }, RICH = 1000;

export function thoughtful() {
  const used = new Set();
  return { name: 'thoughtful', decide({ problem, counters, book, last, mend }) {
    const standing = book.filter((l) => l.standing), once = (text) => { if (used.has(text)) return null; used.add(text); return { type: 'text', text, pick: 'first' }; };
    const strike = (l) => ({ type: 'short', short: [`repeal id=${l.id}`] });            // what tapping a law in the statute book does
    const costly = standing.filter((l) => spends(l.typed)).at(-1), blamed = standing.find((l) => last?.stops.some((s) => s.law === l.id));
    const ticket = (ok) => { const i = problem.tickets.findIndex((t) => !used.has(t) && ok(t)); if (i < 0) return null; used.add(problem.tickets[i]); return { type: 'ticket', i }; };

    if (counters.purse < LOW.purse) { const d = costly ? strike(costly) : once('A tax of one shilling on every cake.'); if (d) return d; }
    if (counters.bread < LOW.bread) { const d = once('No grain may leave the town.'); if (d) return d; }
    if (counters.trust < LOW.trust) { const d = blamed ? strike(blamed) : once('Nobody may be thrown out of their house.'); if (d) return d; }
    if (mend?.length && blamed) return { type: 'mend', i: 0 };
    return ticket((t) => !spends(t)) ?? (counters.purse > RICH ? ticket(() => true) : null) ?? { type: 'none' };
  } };
}
