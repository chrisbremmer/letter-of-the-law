# What the simulation must add for rule language 2

Written by reading `lab/economy`, not by building any of this. Sizes are estimates: S is under 40 lines, M is 40 to 120. Nothing below was run in the engine.

`needs(rule)` in `rules.mjs` returns the feature codes a rule relies on. An empty list means it runs today, once translated. **Offer or enact a rule only when every code it needs is built.** Otherwise it would be read back, sealed, and do nothing.

## The main finding

A wider language is not the bottleneck. **Of 304 dev laws version 1 could already say, only 93 run in today's engine** (counted with version 2's `needs`, taking each law's easiest accepted reading). The same count over 448 dev laws, old and new, gives this order. Each step is the feature that lets most laws run, given those before it:

| Step | Feature | Laws that run | Size |
|---|---|---|---|
| | today | 122 | |
| 1 | `scope` | 148 | S |
| 2 | `duty` | 175 | M |
| 3 | `custom` | 227 | M |
| 4 | `be` | 251 | M |
| 5 | `age` | 275 | S |
| 6 | `gauge` | 297 | S |
| 7 | `sentence` | 315 | M |
| 8 | `name` | 334 | S |
| 9 | `weather` | 345 | M |
| 10 | `state` | 353 | M |
| 11 | `relative` | 361 | S |

Everything after that adds 3 to 7 laws each. Tier 1 is steps 1 to 7 with `state`, `relative` and `raise`, because players ask for drunks and rent rises by name. `weather` ranks ninth, but the design cut it.

Rerun the table with `node lab/clerk/reexpress.mjs --all`.

## Faults that would make a read-back untrue today

1. **`require` is judged only when its event happens.** "Bakers must bake" never catches a baker who does not. Only `hold`, checked at the weekly inspection, works. See `duty`.
2. **`lend` and `queue` are in `VERBS` but nothing ever assesses them.** A law on either passes and does nothing.
3. **Hours are halved, so odd hours slip.** "After 21" starts at 22. `settle()` widens to even hours and says so.
4. **One place and one exemption for each law.** Lists need several laws, and the book holds 30 (`1 << l.i` allows no more than 31).
5. **`subsidy` pays only coin,** and a gift of goods has no event.
6. **The only penalty is a fine,** 500 engine coins at most, which is 250 shillings. The language allows 999.
7. **`ration` limits buying only.** "At most eight hours of work" and "at most 20 loaves baked" are not limited.

## Translation rules

- **Money:** a typed coin is a shilling, which is two engine coins. `sixpence` is one.
- **Time:** inspection, poll and rent are weekly. An amount "a day" there is 7 times, "a month" a quarter. `operate` and `work` fire for each two-hour block, so divide "a day" by the blocks open.
- **Goods:** `OBJ[x].goods` in `words.mjs` lists the engine's goods. An empty list means the town has none: the law is legal, `parts().absent` says so, and nothing is sent to the engine.
- **`kill` and `surrender`** both become `surrender` for a bounty. A ban on killing becomes a ban on `gather` and `surrender`.
- **Expiry, fines, prices, taxes, bounties, wages by the block, noise, hiring and evictions** map one to one.
- **Read back the translated rule,** not the reader's.

## Tier 1: build first

- **`scope`** (S). Let `place` be a list and `exempt` a list of scopes, each with `good`, `when`, `days` and `place` as well as people. Add facts `employer`, `shopkeeper`, `worker`, `tenant`, `owner`, worked out from `firm`, `job` and `H`. Fix market day, festival and holy day in the calendar. In `assess`, loop over exemptions. Cost: small, only for laws that use it.
- **`duty`** (M). For each person and `require` law keep a count since the last reckoning. Reckon at dawn ("a day") or on inspection day ("a week"): short of the limit is a breach, found with the usual chance. `choose()` must add the avoided penalty to the value of the required act, shared over the blocks left. Without that, people are fined for what they never considered. Cost: one counter for each person and law, and one more term in `choose()`.
- **`custom`** (M). A habit in the player's words, at most eight. The words are shown, never read. Keeping it costs a little patience and time (start with a tenth of a block); breaking it risks the penalty. It applies only where and when the law says, so people may stay at home that day without a script. For a **ban**, give the habit to a fixed one person in five, by a hash of law and person, and print the number. Log `kept` and `broken` with the place. It must change nothing else, and the clerk says so.
- **`be`** (M). Commit an event for each waking block with the person's place: home, street, market, tavern, courthouse, granary, docks, hill. Work, shopping and the tavern already imply a place. `choose()` adds the penalty of the place to any act there. This gives curfews, tolls, closed places and crowds. Cost: about 2,400 more assessments a day, only while such a law stands. Measure it: a week already takes over 100 ms.
- **`age`** (S). An age at founding. Children hold no jobs, live with an adult and eat. Drama can wait. Check hunger and wages again, because fewer people work.
- **`gauge`** (S). Evaluate `if` once a block for prices and stocks, and for each person for counts so far today or this week (`r.worked`, the ration card's `used`). Caps on work, output and sales use the same card as `ration`.
- **`sentence`** (M). Jail: off the streets for n days, wages lost, fed by the town. Seizure: the goods in question go to the chest or to `to`. Banishment: gone for the run. Stocks: a day in the square and a loss of standing. Town work: n blocks unpaid. Closing: `f.open` emptied. Dismissal: `r.job = -1`. Each needs a rough price in pence, so that `breach` can weigh it. Build jail, seizure and stocks first.
- **`relative`** (S). On the day a law starts, store the figure it is measured against for each seller and good (`now`), and keep figures from the calm first week (`usual`) and from last week (`last`). Turn percentages into coins there, and print them. "Halve the rent" is a cap at 50 percent of `now`.
- **`state`** (M). `drunk`: strong drink in the last two blocks, wearing off. `in_debt`: `arrears` above zero. `idle` runs today. `on_duty`: working this block. `homeless`: no house. `hungry`: `hunger` above zero. `fined`: caught before. `unpaid` waits for `wages`; `armed` has no weapon to test and can stay unbuilt.
- **`raise`** (S). Keep each seller's last price for each good and landlord's last rent. A higher price is an event of its size. `deal()` and `rentDay()` treat a ban as a cap at the last price.

## Tier 2

- **`name`** (S). Commit `relabel`, `hide`, `lend` and covert deals as events of their own. They exist as choices already. It lets a player close a loophole by name.
- **`strays`** (M). Kept animals get out by chance; loose ones keep an owner for a day. `release` covers letting them out. `award` makes the finder the owner. Watch for owners who "find" their own.
- **`each`** (S). Count by `r.house`, street or firm. **Until it is built, fall back to each person and say so.** "One bucket each household" is the likeliest law to need it.
- **`other`** (M). Pass the second person into `assess`, so a law can speak of the buyer, tenant, worker or receiver. "No ale to drunks" needs this and `state`.
- **`purse`** (S). Where taxes, fines and seizures go: a group (shared equally), the person wronged, the informer, the finder or a place.
- **`kind`** (S). Pay and collect in goods. The town buys them at the street price, or gives from what it holds; with neither, it owes. Never create goods.
- **`ladder`** (S). A count for each person and law, picking the first, second or third penalty. Also "at most once a year".
- **`property`** (S). Houses, shops and boats in the weekly `hold` check.
- **`wages`** (M). Pay on a set day instead of every block, so an owner can be late. The worker holds a debt with a date. It also gives the unpaid work crisis real debts.
- **`delay`** (S). A queue of acts with a day: notice before eviction, loans due, late pay.
- **`after`** (S). The last day of each event, for the town and each street, and each person's last day for each act (`r.did` nearly has it).
- **`patrol`** (M). The design already gives the constable a walk. Let a law set his hours and places. Searches are inspections of boats and houses.

## Tier 3: only if time allows

- **`measure`** (M). A seller may give nine tenths and charge for ten. Good value: it is a new dodge for every price cap.
- **`help`** (M). A block spent seeing a drunk home, housing or feeding somebody.
- **`order`** (S). Sort the queue, hiring and payday by group. `r.prio` exists.
- **`cost`** (S). `margin()` has the cost of making. The tenant's wage is `f.wage` times blocks worked.
- **`leftover`** (S). Stock at closing; weeks a house has stood empty.
- **`streets`** (S). Comes free with the design's six streets.
- **`moor`** (M), **`stored`** (M, ages for goods), **`weather`** (M), **`family`** (M). Leave out unless something else needs them.

## Proof before a feature counts as built

1. The same town with and without the law, four seeds: the act it names changes on at least three.
2. The law's `because()` entry names it.
3. A law that needs the feature but cannot touch anybody changes nothing: same hash, apart from the law itself.
4. Warm weeks stay inside the time the game allows, with four such laws.
