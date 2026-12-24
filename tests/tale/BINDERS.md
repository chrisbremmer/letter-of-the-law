# Binding script lines: one page for the ten writers

You turn each line of `lab/writing/<file>.json` into one function in `game/story/bind/<file>.js`. The function finds every way the line is true this week. CONTRACTS sections 7.3 and 8 are the law here; this page is the short way in.

**Start with the brief.** It prints each line's words, its condition, its records with their fields, the lines it may not stand beside, and samples:

    node tools/pack-lines.mjs --ready bounties       which lines of the file can be bound now, and which wait for a group
    node tools/pack-lines.mjs --show bounties        the brief (or a family, or one line id)

The letter after a record is its build group: 1 is wave 1, then A to E. `--ready` sorts your file by the last group each line waits for. Bind a line only when all its records are built. Lines marked DROPPED are not in the list: skip them.

## Worked example

`release-on-repeal-gossip-01`, records RELEASE and HOLD.

- **Text:** The bounty went on {day}. So did {first}'s {item}, all {count} of them.
- **When:** {day} was the first day without the bounty. {name} released all of the item, at least 3, that same day.

```js
export default {
  'release-on-repeal-gossip-01': (c) => c.each('RELEASE', { good: c.law.good, d: c.week }, (e) => {
    const own = { who: e.who, good: e.good, d: e.d };
    const ended = { k: 'LAW', where: { law: c.law.id, op: ['repeal', 'expire'] }, get: 'last', of: 'd' };
    const freed = { k: 'RELEASE', where: own, get: 'sum', of: 'n' };
    return {
      fills: { day: c.day(ended), first: c.first(e.who), item: c.good(e, 'good', { many: true }), count: c.words(freed) },
      when: [
        c.does('bounty'),                                                            // "the bounty"
        c.is(ended, '==', e.d),                                                      // "the first day without", "that same day"
        c.is(freed, '>=', 3),                                                        // "at least 3"
        c.is({ k: 'HOLD', where: own, get: 'last', of: 'n' }, '==', 0)],             // "all": none left that evening
      refs: [e.id], score: e.n };                    // people: [id] too, if the line involves somebody it does not name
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
7. **Have somebody else read** each `when` beside its code and sign it in `tests/writers/<file>.reviewed.json`. Nobody signs their own. `reviewed.json` is those lists together, and `reviewed.test.mjs` fails if the game could print a line that nobody signed. A line that is bound but cannot be signed goes into `HELD` in its bind file, with the reason: it is tested and never printed.

## Traps

- **"None" is only true if somebody was counting.** Zero rows of a record that is not built looks like proof. Query only LAW and the records in your brief, and report it if you need another.
- Several events can tell one story. Sum over the person and the day, as `freed` does.
- Laws begin and end on Mondays, and dawn decisions are stamped slot 3. Some samples say Friday; the log never will.
- Money in the log is in engine coins, and a coin is sixpence. The printers convert. Compare in coins.
- `LEDGER` also holds `poll`, `relief` and `theft`: the head tax, the poor money, and fines for stealing. They are no laws on the board. Leave them out of "the laws made me".
- WHY is written when a law first turns somebody, not for every act. Count sellers from SALE and releases from RELEASE. A distinct count from WHY is "by our count", or needs "the law has".
- Two records of one hour have no order. The lower id is not "the first".
- `story/paper.js` prints a headline, caption or notice about the last week of a term. "Last week" is then the week before that. A caption stands there without its picture, so only those in its list `ALONE` are used.
- "Because of the law" means a WHY record. "A week" of gain means `weekly()`, which may return nothing: then there is no line.
- `{law}` is the player's text: eight words at most, or the line is dropped.
- `opens` in `LINES[id]` lists slots that begin a sentence. A number there is spelled out, with a capital.
- "I" in a petition, or "the speaker" in gossip, is a person too. Prove who, though no slot names them, and put the id in `people: [id]` beside `refs`. Those a slot names are added for you. The rule of three lines a person counts them all. `--show` marks these lines with "also".
- A law may be amended. `c.does('bounty')` asks what it was in the week the line is about, and the book only knows today.

## The helpers

`binder(log, { law, days, speech })` in `story/claims.js` makes the `c` you get. `speech` spells every number out: use it for gossip and petitions.

- **Data:** `c.week` is `[from, to]` in days. `c.law` is the `LawRecord`, with `good` (engine's word) and `kinds` (`['bounty']`) added. They are what the log says the law did that week, from the field `do` of LAW. Prove a kind with `c.does('bounty')` in `when`, as above. In a query it is `where: { law, do: 'bounty' }`. A repeal says what it ended.
- **Fills:** `money count times words hour day weeks street place good name first role introduce trust bread purse typed`. Each takes a query, or a record and one of its fields: `c.money(e, 'paid')`. The four for people also take an id. A last argument says how to print: `c.count(q, { good: 'rat' })` is "24 rats", `{ unit: 'person' }` "13 people", `c.place(e, 'spot', { at: true })` "on Hook Street".
- **Goods** are printed as things to count, and never "ten bread". See the table below.
- **Capitals** come by themselves where a slot opens a sentence, and a number there is spelled out.
- **Conditions:** `c.is(query, op, value)` with `== != > >= < <=`, and `has` for a field that holds a list. An answer of nothing makes every one of them false except `!=`.
- **The rest:** `c.all(kind, where)`, which is `log.list`: whole records in order of time, table rows too. Never step through a kind with `nth`. Also `c.weekly(why)` and `c.ask(query)`.
- **`c.make(id, candidate)`** gives the checked claim, or null. Call `addFrames(LINES)` once before it. `refs` take ids, refs or whole records; give a table row as the record.

## Goods

`--show` tells you which shape a slot takes.

| The slot reads | Write | bread | cloth | hen |
|---|---|---|---|---|
| the stuff, no number near | `c.good(e, 'good')` | bread | cloth | hens |
| more than one, no number near | `c.good(e, 'good', { many: true })` | loaves | bolts of cloth | hens |
| one, bare: "that {item}" | `c.good(e, 'good', { one: true })` | loaf | bolt of cloth | hen |
| one, with "a" | `c.good(e, 'good', { a: true })` | a loaf | a bolt of cloth | a hen |
| a number and a noun in one slot | `c.count(q, { good: e.good })` | two loaves | two bolts of cloth | two hens |
| the same, with "a" for one | `c.count(q, { good: e.good, a: true })` | a loaf | a bolt of cloth | a hen |

- **`{count} {item}` looks after itself:** a bare `c.count(q)` straight before a `c.good(...)` gives "no loaves", "one loaf", "ten loaves", whatever form you gave. So do "a {item}", "one {item}" and "two {item}" in the fixed words. Anything between the two, as in "{count} of my {item}", needs `many`.
- `{ a }` and `{ one }` say there was one. If a single one matters to the sentence, prove it in `when`.
- Only the noun follows the number. "all {count} of them", "They came" and "are" do not: ask for at least 2 in `when` where one would read wrongly.
- Units are the clerk's: sacks of grain, pints of ale, glasses of gin and cordial, logs, rooms, rooms with board. The samples also say bottles, barrels, jugs and bundles, which the town does not count in.
- The town deals in parts of a loaf. A figure is rounded, and less than half of one reads "less than one loaf". "None" needs `== 0`.
- Coins are money: use `c.money`. "{count} {item}" with coin gives no line.
