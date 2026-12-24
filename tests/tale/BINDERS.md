# Binding script lines: one page for the ten writers

You turn each line of `lab/writing/<file>.json` into one function in `game/story/bind/<file>.js`. The function finds every way the line is true this week. CONTRACTS sections 7.3 and 8 are the law here; this page is the short way in.

**Start with the brief.** It prints each line's words, its condition, its records with their fields, the lines it may not stand beside, and samples:

    node tools/pack-lines.mjs --show bounties        (or a family, or one line id)

The letter after a record is its build group: 1 is wave 1, then A to E. Bind a line only when all its records are built. Skip lines marked DROPPED.

## Worked example

`release-on-repeal-gossip-01`, records RELEASE and HOLD.

- **Text:** The bounty went on {day}. So did {first}'s {item}, all {count} of them.
- **When:** {day} was the first day without the bounty. {name} released all of the item, at least 3, that same day.

```js
export default {
  'release-on-repeal-gossip-01': (c) => !c.law.kinds.includes('bounty') ? [] :               // "the bounty"
    c.each('RELEASE', { good: c.law.good, d: c.week }, (e) => {
    const own = { who: e.who, good: e.good, d: e.d };
    const ended = { k: 'LAW', where: { law: c.law.id, op: ['repeal', 'expire'] }, get: 'last', of: 'd' };
    const freed = { k: 'RELEASE', where: own, get: 'sum', of: 'n' };
    return {
      fills: { day: c.day(ended), first: c.first(e.who), item: c.good(e, 'good'), count: c.words(freed) },
      when: [
        c.is(ended, '==', e.d),                                                      // "the first day without", "that same day"
        c.is(freed, '>=', 3),                                                        // "at least 3"
        c.is({ k: 'HOLD', where: own, get: 'last', of: 'n' }, '==', 0)],             // "all": none left that evening
      refs: [e.id], score: e.n };
  }),
};
```

For the repeal in the test's sample log this gives one claim: *The bounty went on Monday. So did Nessa's rats, all twenty-four of them.* Jory let three go and kept one, so "all" fails. Wilf let two go, so "at least 3" fails.

## How to work

1. **Cut the `when` into clauses.** Each becomes one entry in `when`, with the words it proves beside it. Then read the text again: every fixed word needs a clause too. "All", "still", "only", "first" and "nobody" are claims.
2. **Fill every slot from a query.** Never pass bare text or a number you worked out yourself. The samples show the form: full name or first name, singular or plural, `{place}` with or without its "on".
3. **Return the candidate with its clauses** and let `story/claims.js` throw out those that fail. Put the most telling record first in `refs`: a tap opens it. `score` ranks the ways one line can be true.
4. **Leave the choosing to `story/paper.js`.** Rows, plain lines, repeats, and three lines a person are in `story/lines.js` already.
5. **Cannot prove a clause? Drop the line** and list it in your report with the reason. Never loosen a condition, and never replace it with one that is nearly the same.
6. **Test each line twice:** a log where it is true, with the exact sentence expected, and for each clause a log where only that clause fails.
7. **Have somebody else read** each `when` beside its code and sign `tests/writers/reviewed.json`. Nobody signs their own.

## Traps

- **"None" is only true if somebody was counting.** Zero rows of a record that is not built looks like proof. Query only LAW and the records in your brief, and report it if you need another.
- Several events can tell one story. Sum over the person and the day, as `freed` does.
- Laws begin and end on Mondays, and dawn decisions are stamped slot 3. Some samples say Friday; the log never will.
- Money in the log is in engine coins, and a coin is sixpence. The printers convert. Compare in coins.
- "Because of the law" means a WHY record. "A week" of gain means `weekly()`, which may return nothing: then there is no line.
- `{law}` is the player's text: eight words at most, or the line is dropped.
- `opens` in `LINES[id]` lists slots that begin a sentence. A number there is spelled out, with a capital.
- "I" in a petition, or "the speaker" in gossip, is a person too. Prove who, though no slot names them.

## The helpers

`binder(log, { law, days, speech })` in `story/claims.js` makes the `c` you get. `speech` spells every number out: use it for gossip and petitions.

- **Data:** `c.week` is `[from, to]` in days. `c.law` is the `LawRecord`, with `good` (engine's word) and `kinds` (`['bounty']`) added. The log does not hold what kind of law it was, so test `kinds` in code, as above.
- **Fills:** `money count times words hour day weeks street place good name first role introduce trust bread purse typed`. Each takes a query, or a record and one of its fields: `c.money(e, 'paid')`. The four for people also take an id. A last argument says how to print: `c.count(q, { good: 'rat' })` is "24 rats", `{ unit: 'person' }` "13 people", `c.place(e, 'spot', { at: true })` "on Hook Street".
- **Capitals** come by themselves where a slot opens a sentence, and a number there is spelled out.
- **Conditions:** `c.is(query, op, value)` with `== != > >= < <=`. An answer of nothing makes every one of them false except `!=`.
- **The rest:** `c.all(kind, where)`, `c.weekly(why)`, `c.ask(query)`.
- **`c.make(id, candidate)`** gives the checked claim, or null. Call `addFrames(LINES)` once before it. `refs` take ids, refs or whole records; give a table row as the record.
