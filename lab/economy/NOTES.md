# Economy: notes

Grew out of `proto/emergence`. Same idea: residents choose by self-interest, laws match events, nothing in the engine names a good, trade, place, crisis or law.

- `node test.mjs --full`: all checks, 100 determinism runs (1 to 3 minutes)
- `node experiments.mjs 4 6 401`: 35 laws against the same towns without them. `--bare` removes the dodge actions.
- `node crisis-check.mjs 3 401`, `node term.mjs 5 401`: crises alone, and whole terms
- `node run.mjs "rat bounty"`: one law, with its causes printed

## Files

| File | Holds |
|---|---|
| `data.mjs` | goods, trades, places, town money, the dials a crisis may turn |
| `crises.mjs` | ten crises, pure data |
| `laws.mjs` | rule language, validator, what a law makes of one event |
| `engine.mjs` | time, prices, nature, log, `because()` |
| `people.mjs`, `firms.mjs`, `homes.mjs` | decisions of residents, firms and landlords; fire |
| `talk.mjs` | ties, ideas, copying, reporting, trust, `about(id)` for the page |

## Using it

`makeTown(data, { seed, standing })`, then `enact(laws)` with the **whole** book, `startCrisis(c)`, and `stepSlot()` (2 hours) or `run(weeks)`. Read `weeks`, `log`, `schemes`, `over`, `about(id)`.

- Give every law a stable `id`. It carries the start day, licences and ration cards across changes.
- To save a game, store seed, laws and crises by week, and replay. There is no snapshot.
- At most 30 laws at once, standing order and crisis duties included.

## Measured

After the repair of 23 December. "Before" is the engine the eight hunters tested.

**No law, no crisis.** 20 seeds, 12 weeks: no supper missed (before: 0.2%), 97.8% in work, worst week 87.5%, 20 people hired or let go a week, loaf price moving 17% within a run, trust 56 to 62, treasury 1,236 to 1,928 at the end. No run ended early. The calm town now has more food to spare than before, so it is duller.

**Laws.** Seeds 401 to 404, 33 real laws and two controls (run just before the debt rules below were last changed). 26 got the expected response on all four seeds (before: 29); the controls did nothing. Weaker:

- noise ban with a fine of 400 leading to odd hours, hunger under a cap on every baked deal, the back door under that cap, and speakeasies: 3 of 4
- a bread cap answered with another name: 2 of 4. Dismissal ban leading to less hiring: 2 of 4
- one drink licence leading to fronts: 1 of 4. Most publicans now close, move out or let people drink at home

**Without the dodge actions** (`--bare`, 2 seeds) the seven chains graded A still appear on both seeds, and so do 11 of the 14 grade B responses. Speakeasies and fronts vanish; the dismissal ban works on 1 of 2.

**Spread.** Rat bounty, seed 301: one inventor on day 22, then 3, 15 and 48 followers after 3, 7 and 14 days, 151 by the end; 146 learned it from somebody already doing it.

**Determinism.** 100 of 100 runs gave one hash in Node. The browser check (`hash.html`) has not been repeated since the repair.

**Speed. One test fails.** With four laws a week costs about 320 ms of CPU against a target of 250, at a load average of 89. No law 186 ms, rat bounty 233 ms. Side by side on the same busy machine the old engine took about 340 ms and the new one about 380, so roughly 12% slower. **Warm the worker with a throwaway town that has laws.** Not tested on a phone.

## What the repair changed

General rules, none of which knows a law, a good or a trade:

- **One assessment per question.** `assess()` returns a fresh object. Sharing one had wiped penalties, which is why heavy fines did not deter theft.
- **True lots.** Fines, flat fees and licences are weighed against the real size of a load, sale or batch, not a fixed divisor.
- **Counting laws.** Ration cards and counted duties are marked only where, when and for whom the law applies. `period` makes any law add up a day or a week.
- **Two sides to a wage.** The payer answers for the pay, the worker for the shift. Grants and taxes on work reach the worker and move the going wage.
- **Customers' laws count.** Sellers see what a law does to buyers. Rationing now makes a black market instead of a famine.
- **Quiet prices follow risk**, not a fixed 1.8 times.
- **Lost chances rankle.** People remember what a law cost them, including shifts they could not work. That is what makes them buy a licence or change trade.
- **Nothing from nowhere.** Before an inspection people buy only from somebody who has it, or borrow. Hidden cash no longer escapes living costs.
- **Goods handed in go to a town store**, which feeds the hungry. Goods caught at the gangway are forfeit to it.
- **Unpaid fines are worked off** in the lock-up. A person once caught is warier for a while.
- **Constables have a limit.** When everybody breaks a law, fewer are caught.
- **Debt is real.** The town may owe up to `credit`; then grants stop. It is bankrupt after `grace` week-ends of debt that does not shrink.
- **Failed owners** lose the firm to somebody who can pay. If nobody will, relatives still help, and that money comes from nowhere.
- **Inspectors come when the law says**, rent day can move, and a firm that cannot open waits a week before sacking anyone.
- **A shut shop learns nothing.** It used to cut its prices daily until it never reopened.
- **Rumour works.** The `fear` dial of the hoarding crisis was never read by the old engine.
- Hours are rounded outward to two-hour blocks. `hoursRead()` says when that happened, so the clerk can tell the player.
- New verb `roam` (being out of doors) and new fact `homeless`.

Before and after, two seeds, five weeks:

| Law | Before | After |
|---|---|---|
| Three pieces of food a week | famine twice, 551 missed suppers a week, no black market | 3 missed, about 1,290 loaves and fish a week sold quietly |
| Nobody may pay over 2 for food | famine twice | bread falls from 4.1 to 3.8 |
| Licence to work, 10 pence | nobody buys it, no work | nearly everybody buys it in the first week |
| Weavers may not work | famine twice, nobody re-registers | sheds change trade, no famine |
| Wage cap of 2 | bread 3.8 to 9.3 | bread 4.1 to 3.7, work goes on |
| Dock ban on a day with no ship (control) | sackings double | no change |
| Export ban on lodging (control) | cloth smuggled by night | nothing |
| Export ban with no enforcement | fines through informers | ignored |
| Licence to keep a pig | about 100 caught a week, mostly without a pig | nobody caught |
| 10 pence for board | nothing | about 25 beds a week become board |

## Causes

`because()` repeats a decision with one law off and logs `{ law, instead, gain }`. Gain is in pence, against doing the alternative under today's laws. If several laws each suffice, it switches them all off and marks the entry `joint`.

Kinds: `seized`, `ruin` (an owner loses the firm), `account` (what a law paid or cost one person that week), `released`, `moved in`, `discover`, `copy` (with `from`), `cause`, `caught`, `report`, `shelter`, `evicted`, `taken in`, `dismissed`, `licence`, `kept`, `release`, `blaze`, `bill`, `expired`, `crisis`, `crisis over`.

`first: true` marks the first time anybody did an ordinary thing because of a law. `caught` names both the person on the sign and the one who paid.

**Not every change is logged.** New actions and firm decisions are checked once a week per person and kind. Ordinary hours (sleep, work, shopping, the tavern) are sampled every other day, so some abstentions are missed. Night supplies bought by firms list the laws that touched the deal without a re-run.

## Crises and balance

All ten worsen their own numbers and lower trust. The hoarding crisis was made stronger in data (`luck` 0.6 to 0.4) and the Crown's gin bill lighter (0.25 to 0.16), after seeing their effect. A sensible law can still backfire: rat, goose and import rewards all put the town in debt within four weeks.

The `woken` count misleads: more people in bed means more people woken. Do not read it as lost sleep.

Ten-week terms, a crisis a week, seeds 401 to 405:

| Magistrate | Survived ten weeks | Still standing after week 5 |
|---|---|---|
| No laws | 0 of 5 | 2 of 5 |
| One plain law per crisis | 0 of 5 | 1 of 5 |
| One careful law per crisis | 0 of 5 (before: 4 of 5) | 4 of 5 |

**This got harder, and is too hard.** Rewards used to stop at zero for free, and fines used to pour in. The careful laws were also written for the old engine. Tune `treasury`, `upkeep`, `credit`, `grace` and `trust` in `data.mjs`, and crisis lengths in `crises.mjs`, with real bots.

## Know before trusting this

- Seeds 201, 306 to 308, 311, 312, 401 to 405 and 701 were used while repairing. Only the before-and-after laws were repeated on fresh seeds (801, 802), with the same picture.
- I changed two tests. The dismissal ban must cut sackings by 20%, not 40%: it cuts them by about a third, because some owners prefer to risk the fine of 150. "Friends shelter, others report" now uses a food price cap and a wood ban, because the drink ban no longer produces enough reports to count.
- Earlier, the strict curfew fine went from 120 to 400 because publicans simply paid 120.
- The rents crisis raises rent and arrears but caused no evictions in 3 seeds.
- Weavers employ about half the town. Good for wages, dull for a harbour.
- **Easy money remains.** Five weeks of a 40% wage tax leave about 20,000 in the treasury, "three foods a week" about 15,000, impossible laws ("must own and may not own a bucket") about 12,000 and "ten may live here" about 11,000. Each costs 9 to 20 points of trust, more than before, and a hoard above `plenty` a head now annoys people. Still probably too good.
- A cloth export ban with a fine of 500 still ended one town in two in famine.
- An import licence is rarely bought at 40 pence. People land the gin by night instead.
- Still purpose-built, so do not call them unscripted: renaming, barter, quiet sales, hiding, lending, fronts, paper firms, re-registering, false reports, and splitting a load into parcels. `--bare` removes the first nine, not parcels. Goods from inspections, borrowing and private dealing now go through ordinary buying, lending and selling.
- Bugs found and fixed: a person moving house on inspection day was inspected twice and crashed the run; borrowed drink could be drunk before its return, leaving negative stock. The random-law test (60 towns, four laws each) covers both.
- The rule format is this folder's own. `proto/compiler` uses another, so a translator is needed.
