# What the simulation must log for the writing

600 lines in ten files. A line may be shown only when its `when` is true, word for word. This page lists the records those conditions need, so that the event log can be designed from it. Numbers and limits inside each `when` are binding and are not repeated here.

`node lab/writing/check.mjs` fails if a line is missing from this page, or if this page names a line that is gone.

- **In part** means the record is there without everything a line needs. This was judged by reading parts of the `lab/economy` code, not by running it.
- 208 of the @@N@@ lines need no record that is wholly missing. They still need the partial ones finished.
- If a fact cannot be supplied, leave the line out. Do not loosen its condition.

## Records

Every record needs a day and a two-hour block. Every line needs LAW. WHY is needed wherever a `when` says "because of".

| Record | Must hold | In `lab/economy` now? | Lines |
|---|---|---|---|
| LAW | id, the words typed, start day and hour, end day, fine, amounts, any hour or fine the clerk supplied; on a change, the old words, the new words and the day | in part. Laws, start day and expiry exist. Wordings and repeals do not. | 600 |
| DRAFT | the law being written, read into the same fields before it is signed, with its goods, places, hours and numbers | **no**. The compiler has this, not the engine. | 37 |
| WHY | who, act, law, what they would have done instead, gain a week | yes. `cause`, `discover` and `copy`. Checked once a week for each person and kind of act, so some are missed. | 99 |
| IDEA | scheme, who, day, learned from whom, order of adoption, who still does it | yes. `discover`, `copy` and `schemes`. | 20 |
| LEDGER | per person and law: money gained and lost so far, and this week | **no**. `cause` gives one gain at the time of choosing, not a running total. | 32 |
| INCOME | per person and day: takings, wages, bounties, feed and other costs, by source | **no** | 15 |
| MONEY | per person: coin held at the start of the term, when each law began, each breakfast, and now | in part. Only the present sum is held. | 9 |
| TREASURY | balance each day; each sum in or out, with the law it belongs to | in part. Weekly balance only. | 24 |
| TAX | who paid, law, goods, amount, day | in part. Weekly total only. | 13 |
| CLAIM | who, law, goods and number handed in or act rewarded, sum paid or still owed, day, hour, place in line | **no**. Weekly totals only. | 39 |
| FINE | who, law, act, goods, sum, day, hour, place, fined by whom, paid or not | in part. `caught` has who, act, goods, fine, day and hour. It lacks the law and the place. | 82 |
| OFFENCE | every breach, seen or not: who, law, act, day | **no**. `sins` is thrown away each morning. | 44 |
| REPORT | who, about whom, act, day, reward paid, true or false | in part. `report` covers true reports. A false one names its target only the first time. | 38 |
| SAW | who saw whose breach and told nobody, and the reward they left | in part. `shelter`, but only for witnesses honest enough to have reported a stranger. | 5 |
| PATROL | where the constable was in each two-hour block, and each check made | **no**. There is no constable walking about. | 7 |
| INSPECT | whose house, day, hour, each thing shown and what it was declared as, passed or not | **no**. Inspections happen and are not logged. | 25 |
| LEND | from, to, goods or coin, number, hour out, hour back | **no**. `kept` records only loans that were not returned. | 10 |
| ITEM | an identity for a single thing that is lent or sold round, with its chain of holders | **no**. Goods are counts, so nothing says it was the same bucket. | 31 |
| SALE | seller, buyer, goods as made, goods as named, number, price, day, hour, place, open or quiet | **no**. Kept for a week inside each person and then dropped. | 121 |
| SWAP | as SALE, with the goods given on both sides | **no**. The engine prices a swap in coin and has no second good. | 17 |
| SOURCE | for each person and animal or bounty good: how many were born at home, caught, bought and stolen, since each law began | **no** | 11 |
| RELEASE | who, goods, number, day, place | yes. `release`. Place is the home. | 12 |
| LOOSE | number of each wild kind outdoors, each morning and at the start and end of each law | in part. Weekly. | 9 |
| HOLD | what each person owns now, when each law began, and each evening; town totals | in part. Only the present holding, and weekly totals. | 56 |
| SHIP | day, cargo by kind, price, number sold, buyers in order, hour sold out | in part. Weekly numbers sold. | 13 |
| LANDING | who, goods, number, day, hour, declared or not, duty due | in part. First night run for each person each week. | 13 |
| MAKE | firm, goods, number made, day, and what one cost to make | **no** | 11 |
| STOCK | each shop: stock at opening and closing, and hour sold out | **no** | 24 |
| PRICE | each seller: price and name of goods, each day; what the ship pays | in part. Weekly average. | 32 |
| QUEUE | shop, day, who waited, from what hour, order served, what each got, who was turned away | **no**. Only a count of queuers. | 24 |
| HOURS | each firm: blocks open each day, and usual hours before each law | in part. Logged when a law changes them. The weekly record has the last day only. | 49 |
| VISIT | who was in which tavern or shop in each block, and where they were in the block before | **no** | 14 |
| SLEEP | who was asleep in each block | **no** | 5 |
| WOKEN | who, day, hour, home, and which firm made the noise | **no** | 8 |
| HOUSE | people, beds, owner, rent asked, empty, shut and why, burnt; who has no roof | in part. Held as state. `evicted` and `taken in` are logged. | 43 |
| MOVE | who, from which house and part of town, to which, day, cost, who already lived there | in part. `rehouse` and `share` give the part of town, not the house left. | 26 |
| RENT | house, landlord, payer, form (rent, board, goods, quiet), asked, paid, owed, day | in part. Only the asking rent and arrears. | 22 |
| STREET | a named street of about ten to thirty houses for every home, and which house is next door | **no**. The engine has the quay, the market and the hill, and no order of houses. | 21 |
| JOB | hires and departures with firm, worker and day; staff each day; days worked, start hour and wage | in part. `dismissed`, and hires a law caused. Ordinary hires are not logged. | 46 |
| FIRM | owner on paper, who takes the profit, weekly sum paid for the name, place, staff, split from which firm, moved when | in part. Splits, fronts and moves are logged as schemes. Going back is not. | 35 |
| LICENCE | who bought which licence, day, price, how many are left | in part. `licence`. | 9 |
| TRADE | each change on the trade register: who, from, to, day, hour | in part. Logged as a scheme when a law caused it. | 6 |
| SUPPER | each night, who ate, from whose store, and who went without | in part. Weekly count, and a private tally of nights. | 75 |
| THEFT | thief, owner, goods, number, day, whether it was taking back | **no** | 6 |
| GIFT | who gave what to whom, day | **no**. Nobody in the prototype ever chose to give. | 1 |
| HEAR | who first heard of each law, change or repeal, when and from whom | **no**. Everyone knows every law at once. | 9 |
| PETITION | who, day, what they asked for, about whom or which goods, and which law answered it | **no**. Not in the engine. | 29 |
| TRUST | each opinion at each week-end, and each change with its reason, law and person | in part. Reasons are added up for the whole town. | 27 |
| BOND | friends and rivals each day, and the day a bond turned | in part. Present bonds only. | 5 |
| LOAN | lender, sum, day, the law the lender is excused from | **no**. Not in the engine. | 3 |
| END | how the term ended, day, weeks served, days of bread left | in part. `over`. A win is not named. | 21 |
| BOAT | who walked the magistrate to the boat, arrival hours, and the day it was arranged | **no**. Not in the engine. | 6 |
| RERUN | the same week without one law, for one person or the whole town | **no**. `because()` repeats one choice, not a week. | 2 |

### What to build first

Each step adds one wholly missing record. The count assumes the partial records are finished too.

1. SALE: 272 lines ready
2. DRAFT: 305 lines ready
3. OFFENCE: 334 lines ready
4. CLAIM: 360 lines ready
5. LEDGER: 382 lines ready
6. PETITION: 403 lines ready
7. ITEM: 417 lines ready
8. STOCK: 432 lines ready
9. QUEUE: 452 lines ready
10. INSPECT: 465 lines ready
11. SWAP: 482 lines ready
12. STREET: 496 lines ready

DRAFT already exists in the law compiler. Its lines are shown while the player is writing, so they must be ready before the week is run.

## Decisions needed

1. **Money.** The engine counts in coins and calls them pence. Most lines are written in shillings, with a loaf at about two shillings. **One coin shown as sixpence** gives a loaf at two shillings, a room at 12 and a new treasury of 800, close to `docs/design/comedy.md`. The bread fills in `shortage.json` (fourpence, ninepence) and the cost of moving a shop in `borders.json` (27 shillings) assume pence. They are samples only.
2. **Streets.** The engine has the quay, the market and the hill. Net Lane, Hook Street and Cod Row need the STREET record. Without it, keep out every line that lists STREET.
3. **Losing mark.** These lines say 15, from `comedy.md`. The engine uses 25.
4. **Who the constable is.** Wilf Garrow must be a resident with a house, a purse and a patrol. The engine has only a chance of being caught.

## Slots

The five `fills` are samples. They also show the form each slot takes in that line.

| Slot | Form |
|---|---|
| `{name}` `{friend}` | Full name outside gossip. In gossip, as the fills show. "Rev. Tobit Lusk" counts as three words. |
| `{first}` | First name of `{name}`, or of someone else if the `when` says so |
| `{trade}` | Bare noun that takes a plain "s": baker, landlord, tavern keeper, fisher |
| `{place}` | Either a phrase with its own "on" or "in" ("on the hill") or a bare name ("the bakery"). Never both within one line, so read it from the first fill. |
| `{law}` | As typed, eight words at most, no final full stop. Display only. |
| `{gain}` `{cost}` `{fine}` | Carry their unit: "two shillings" |
| `{weeks}` | Carries its unit: "three weeks", "a week" |
| `{hour}` | An even hour, noon or midnight |
| `{item}` | Singular, plural or with an article, as the fills show |
| `{count}` `{total}` `{before}` `{after}` | As the fills show. `{before}` and `{after}` may be goods, sums, hours or days. |

- Gossip and petitions spell numbers out. Everything else uses figures from 13.
- A slot that opens a sentence takes a capital, and a number there is spelled out.
- Check the length again after filling. Drop the line if it is too long; never cut it.

## Choosing lines

- Show each line once in a run, and one line for each event in an edition.
- Name nobody in more than three lines of one edition. Publicans own most late-hours stories, so Magda Quist needs this limit most.
- Lines with `lead` in the id are front-page stories of up to 80 words. Never use them as ordinary headlines.
- **Plain lines.** If any of these can run, show no comic line beside it: all of `hunger` and `famine`, and `rent-headline-05` `rent-petition-05` `work-lay-offs-headline-03` `work-lay-offs-petition-03`.

### Never two from one row in the same edition

Rows marked * share a joke rather than an event. Allow one from the row in a whole run.

| Shared point | Lines |
|---|---|
| One breeder's stock | `breeding-for-bounty-gossip-05` `breeding-for-bounty-gossip-06` `breeding-for-bounty-headline-02` `breeding-for-bounty-caption-02` `breeding-for-bounty-caption-04` |
| One release | `release-on-repeal-gossip-01` `release-on-repeal-headline-01` `release-on-repeal-caption-01` `release-on-repeal-caption-02` |
| How many are loose | `breeding-for-bounty-headline-05` `release-on-repeal-headline-03` `release-on-repeal-clerk-03` |
| Bought for a law that ended * | `release-on-repeal-gossip-09` `release-on-repeal-notice-01` `repealed-caption-01` `repealed-petition-01` `win-gossip-04` |
| Goods under a new name | `renamed-goods-gossip-04` `renamed-goods-gossip-10` `renamed-goods-headline-01` `renamed-goods-caption-01` `renamed-goods-notice-01` |
| Asked for cheap goods, bought renamed ones | `renamed-goods-gossip-06` `renamed-goods-petition-01` |
| Board instead of rent * | `renamed-goods-gossip-09` `renamed-goods-headline-08` `rent-petition-01` `rent-clerk-01` `rent-notice-01` |
| No sales, many swaps | `barter-headline-01` `barter-headline-02` `barter-headline-06` `barter-caption-02` `barter-clerk-01` |
| Many sales, few goods * | `circular-sales-gossip-02` `circular-sales-headline-02` `circular-sales-caption-03` |
| Bought before the price fell | `hoarding-20` `hoarding-28` |
| More people than loaves | `queues-14` `queues-21` `queues-26` |
| The last loaf | `hoarding-17` `queues-08` `queues-22` |
| The constable is a customer * | `leaving-town-limits-gossip-09` `barter-gossip-08` `law-obeyed-gossip-01` |
| Shut at one hour, open at another | `sh-gossip-01` `sh-headline-01` `sh-caption-02` `sh-notice-01` |
| Woken by the new hour | `sh-gossip-06` `sh-petition-02` `sh-headline-03` `sh-notice-03` |
| A queue before opening | `queues-02` `night-trade-headline-02` `night-trade-notice-01` |
| Breaking it costs less * | `ff-gossip-04` `ff-gossip-05` `ff-headline-04` `ff-caption-03` `ff-petition-02` `law-obeyed-petition-01` `trust-falling-gossip-05` `trust-falling-caption-01` |
| The higher fine worked | `ff-headline-06` `ff-caption-06` |
| Ale pays the fine | `ff-gossip-09` `ff-notice-02` |
| One person paid all of it * | `ff-headline-02` `ff-notice-01` `law-obeyed-gossip-07` |
| The last shop in town | `leaving-town-limits-headline-01` `leaving-town-limits-caption-01` `leaving-town-limits-petition-02` |
| Customer or rival turns informer * | `smuggling-headline-04` `smuggling-headline-07` `night-trade-headline-04` `ff-gossip-06` |
| The asker is caught by the answer * | `law-obeyed-clerk-02` `amended-gossip-04` `trust-falling-headline-03` `leaving-town-limits-gossip-02` `leaving-town-limits-gossip-11` `first-day-petition-02` |
| The asker does well out of it * | `moving-house-headline-04` `circular-sales-gossip-11` `release-on-repeal-gossip-08` |
| Asked for it, then against it | `law-obeyed-headline-03` `week-opening-gossip-06` |
| Please leave my law alone * | `smuggling-petition-01` `win-petition-01` `week-opening-petition-03` `sh-petition-04` `ff-petition-05` `work-licences-petition-02` |
| Forbid it now that I have finished * | `hoarding-29` `week-opening-petition-02` `moving-house-petition-01` |
| More people than beds | `crowding-gossip-01` `crowding-caption-01` `crowding-notice-02` |
| The lodger becomes the owner | `crowding-caption-05` `crowding-petition-03` |
| The landlord moves in | `crowding-gossip-18` `crowding-caption-02` |
| A house shut by the rent law | `rent-headline-04` `rent-caption-02` |
| One bucket, many houses * | `lend-gossip-01` `lend-gossip-12` `lend-headline-01` `lend-headline-04` `lend-headline-05` `lend-petition-03` |
| The lender is fined | `lend-headline-06` `lend-petition-01` |
| Many reports, few offences | `false-gossip-02` `false-headline-03` `false-notice-01` |
| The reward ended | `false-gossip-09` `false-headline-05` |
| One innocent person | `false-headline-06` `false-clerk-02` `false-petition-02` |
| A false report still pays | `false-gossip-04` `false-petition-03` |
| Saw it and said nothing * | `inform-gossip-04` `inform-gossip-13` `inform-headline-05` `inform-petition-02` |
| The constable fines himself * | `first-day-headline-01` `inform-headline-07` `crowding-headline-03` |
| One person hired again and again * | `work-hire-and-sack-gossip-01` `work-hire-and-sack-gossip-05` `work-hire-and-sack-headline-01` `work-hire-and-sack-caption-02` `work-hire-and-sack-petition-01` |
| Hired many, kept few | `work-hire-and-sack-headline-04` `work-hire-and-sack-clerk-02` |
| The staff that is left | `work-lay-offs-caption-03` `work-lay-offs-notice-01` |
| Owner in name only | `work-paper-firms-gossip-02` `work-paper-firms-headline-05` `work-paper-firms-notice-01` `work-licences-gossip-04` `work-licences-caption-01` |
| Nobody told them * | `repealed-gossip-01` `repealed-clerk-01` `amended-clerk-02` |
| The loan | `bankrupt-gossip-04` `bankrupt-headline-03` `bankrupt-petition-02` |

## Lines by family

Each list gives the records a line needs besides LAW. The sentence above it is what must be true for the whole family; the line's own `when` adds the rest.

### bounties.json

#### breeding-for-bounty (20)

A law pays for each of an animal that breeds. Two or more in every count. "Breeds it for the bounty" means the choice changes with that law switched off.

- CLAIM, SOURCE, HOLD: `breeding-for-bounty-gossip-05` `breeding-for-bounty-gossip-12` `breeding-for-bounty-gossip-13` `breeding-for-bounty-caption-02` `breeding-for-bounty-clerk-02`
- IDEA, HOLD: `breeding-for-bounty-gossip-03` `breeding-for-bounty-petition-03`
- LOOSE, HOLD: `breeding-for-bounty-gossip-06` `breeding-for-bounty-headline-05`
- WHY, IDEA: `breeding-for-bounty-gossip-09` `breeding-for-bounty-headline-04`
- IDEA: `breeding-for-bounty-gossip-08`
- INCOME: `breeding-for-bounty-gossip-10`
- CLAIM, LOOSE, HOLD: `breeding-for-bounty-headline-01`
- CLAIM, SOURCE: `breeding-for-bounty-headline-02`
- WHY, HOLD: `breeding-for-bounty-caption-04`
- INCOME, HOLD: `breeding-for-bounty-petition-01`
- CLAIM, HOLD: `breeding-for-bounty-petition-04`
- DRAFT: `breeding-for-bounty-clerk-01`
- DRAFT, WHY, IDEA, HOLD: `breeding-for-bounty-clerk-03`

#### importing-for-bounty (15)

A law pays for each of a thing the ship or a neighbour sells. The bounty is higher than the price paid. Ship cargo of ten or more. A home always keeps one bucket, cat, hen, pig or goose, so "owns none" means rats or cloth.

- SHIP: `importing-for-bounty-gossip-07` `importing-for-bounty-headline-02` `importing-for-bounty-caption-01` `importing-for-bounty-petition-01`
- CLAIM, SHIP: `importing-for-bounty-headline-01` `importing-for-bounty-caption-03`
- CLAIM, SOURCE, HOLD: `importing-for-bounty-gossip-05`
- CLAIM, SOURCE: `importing-for-bounty-gossip-06`
- CLAIM, LOOSE, HOLD: `importing-for-bounty-gossip-11`
- CLAIM, SALE: `importing-for-bounty-caption-04`
- CLAIM, STOCK: `importing-for-bounty-petition-03`
- DRAFT, SHIP: `importing-for-bounty-clerk-01`
- CLAIM: `importing-for-bounty-clerk-02`
- TREASURY, SHIP: `importing-for-bounty-notice-01`
- TREASURY, CLAIM: `importing-for-bounty-notice-02`

#### release-on-repeal (18)

A bounty has ended. Animals are let go at daybreak, at the owner's home, two or more at a time. Lasting goods bought for it are still held.

- RELEASE, HOLD: `release-on-repeal-gossip-01` `release-on-repeal-gossip-03` `release-on-repeal-caption-01`
- RELEASE, LOOSE: `release-on-repeal-headline-01` `release-on-repeal-headline-06` `release-on-repeal-petition-02`
- SALE, RELEASE: `release-on-repeal-gossip-02`
- CLAIM, RELEASE: `release-on-repeal-gossip-05`
- IDEA, RELEASE: `release-on-repeal-gossip-07`
- RELEASE, PETITION: `release-on-repeal-gossip-08`
- SOURCE, HOLD: `release-on-repeal-gossip-09`
- SOURCE, RELEASE: `release-on-repeal-gossip-11`
- MONEY, SALE: `release-on-repeal-gossip-12`
- CLAIM, LOOSE, SUPPER: `release-on-repeal-headline-03`
- RELEASE: `release-on-repeal-caption-02`
- DRAFT, HOLD: `release-on-repeal-clerk-02`
- DRAFT, LOOSE: `release-on-repeal-clerk-03`
- SOURCE, HOLD, PRICE: `release-on-repeal-notice-01`

### prices.json

#### renamed-goods (21)

A law covers goods by one name and not by another that the same goods could go by. The log must hold both names for every sale: as made and as sold.

- SALE: `renamed-goods-gossip-10` `renamed-goods-gossip-11` `renamed-goods-gossip-13` `renamed-goods-headline-01` `renamed-goods-caption-01` `renamed-goods-petition-02`
- SALE, PRICE: `renamed-goods-gossip-03` `renamed-goods-notice-01`
- SALE, PETITION: `renamed-goods-gossip-06` `renamed-goods-petition-01`
- RENT: `renamed-goods-gossip-09` `renamed-goods-headline-08`
- IDEA, SALE: `renamed-goods-gossip-04`
- STOCK, PRICE: `renamed-goods-gossip-05`
- INSPECT, STREET: `renamed-goods-gossip-08`
- SALE, MAKE: `renamed-goods-headline-03`
- FINE, SALE: `renamed-goods-headline-04`
- INSPECT: `renamed-goods-caption-02`
- INSPECT, THEFT: `renamed-goods-petition-04`
- DRAFT: `renamed-goods-clerk-01`
- DRAFT, SALE: `renamed-goods-clerk-02`

#### barter (18)

A cap or tax covers sales for coin and not swaps. Sales fall by more than half, or swaps are at least twice the sales.

- SALE, SWAP: `barter-gossip-05` `barter-gossip-06` `barter-gossip-10` `barter-headline-01` `barter-headline-05` `barter-caption-02` `barter-caption-03` `barter-notice-01`
- INSPECT, SWAP: `barter-gossip-08` `barter-headline-06`
- MONEY, SWAP: `barter-gossip-01`
- SALE, SWAP, STOCK: `barter-gossip-02`
- TAX, SALE, SWAP: `barter-headline-02`
- SWAP, PRICE: `barter-headline-03`
- TAX, SWAP: `barter-petition-02`
- SALE, SWAP, HOLD: `barter-petition-03`
- SALE: `barter-clerk-01`
- DRAFT, SWAP: `barter-clerk-02`

#### circular-sales (18)

A law pays for each sale. Two people pass the same goods back and forth, two or more of them, or one thing two or more times.

- ITEM, SALE: `circular-sales-gossip-02` `circular-sales-gossip-06` `circular-sales-gossip-12` `circular-sales-caption-01` `circular-sales-caption-03` `circular-sales-petition-01`
- ITEM, SALE, HOLD: `circular-sales-gossip-09` `circular-sales-caption-04` `circular-sales-notice-01`
- ITEM, SALE, HOUSE: `circular-sales-gossip-03`
- CLAIM, SALE: `circular-sales-gossip-04`
- ITEM, SALE, PETITION: `circular-sales-gossip-11`
- SALE, HOLD: `circular-sales-headline-02`
- CLAIM, ITEM, SALE, PRICE: `circular-sales-headline-03`
- SALE, MAKE: `circular-sales-headline-05`
- CLAIM, ITEM, SALE, SUPPER: `circular-sales-petition-02`
- CLAIM, ITEM, SALE: `circular-sales-clerk-01`
- DRAFT, CLAIM, MAKE: `circular-sales-clerk-03`

### shortage.json

#### hoarding (24)

A limit, price or ration on goods is signed or in force, or has just ended. Counts of four or five and up. **Runs only on a day when nobody in town missed supper.**

- SALE, SUPPER: `hoarding-07` `hoarding-16` `hoarding-27` `hoarding-29`
- SALE, HOLD, SUPPER: `hoarding-06` `hoarding-10` `hoarding-13`
- SALE, PRICE, SUPPER: `hoarding-20` `hoarding-31` `hoarding-35`
- SALE, QUEUE, SUPPER: `hoarding-17` `hoarding-36`
- HOLD, STOCK, SUPPER: `hoarding-18` `hoarding-24`
- SALE, HOUSE, SUPPER: `hoarding-02`
- SHIP, SUPPER: `hoarding-12`
- FINE, SALE, SUPPER: `hoarding-14`
- INSPECT, LEND, SUPPER: `hoarding-19`
- SALE, STOCK, SUPPER: `hoarding-21`
- OFFENCE, SALE, SUPPER: `hoarding-22`
- INSPECT, LEND, HOLD, SUPPER: `hoarding-25`
- SALE, HOLD, PRICE, SUPPER: `hoarding-28`
- FINE, HOLD, SUPPER: `hoarding-30`
- HOLD, SUPPER: `hoarding-32`

#### queues (17)

A law on bread, its price or a shop's hours. More people wait than there are loaves, or three or more wait. **Runs only on a day when nobody in town missed supper.**

- STOCK, QUEUE, SUPPER: `queues-01` `queues-21` `queues-25` `queues-26`
- PRICE, QUEUE, SUPPER: `queues-04` `queues-07` `queues-17`
- SALE, QUEUE, SUPPER: `queues-22` `queues-28` `queues-32`
- STOCK, SUPPER: `queues-31` `queues-33`
- QUEUE, SUPPER: `queues-02`
- SALE, HOUSE, SUPPER: `queues-06`
- SALE, HOLD, QUEUE, SUPPER: `queues-08`
- INCOME, STOCK, QUEUE, SUPPER: `queues-12`
- OFFENCE, STOCK, QUEUE, SUPPER: `queues-14`

#### hunger (20)

Two or more people went without supper last night, or on a named night. Told plainly. No comic line may stand beside one of these.

- SUPPER: `hunger-07` `hunger-13` `hunger-15` `hunger-16`
- MONEY, PRICE, SUPPER: `hunger-04` `hunger-11`
- MAKE, PRICE, SUPPER: `hunger-12` `hunger-20`
- STOCK, HOUSE, SUPPER: `hunger-02`
- SALE, HOUSE, SUPPER: `hunger-03`
- STOCK, JOB, SUPPER: `hunger-06`
- QUEUE, SUPPER: `hunger-08`
- STOCK, SUPPER: `hunger-09`
- SHIP, STOCK, SUPPER: `hunger-10`
- SHIP, SUPPER: `hunger-14`
- MONEY, PRICE, JOB, SUPPER: `hunger-17`
- MAKE, QUEUE, SUPPER: `hunger-18`
- HOLD, SUPPER: `hunger-19`
- SUPPER, RERUN: `hunger-21`
- HOUSE, SUPPER: `hunger-24`

### hours.json

#### shifted-hours (30)

A law bans opening, selling or noise in certain hours. A firm now opens in an hour the law does not cover, and would not if the law were switched off. All hours are even.

- WHY, HOURS: `sh-gossip-10` `sh-gossip-15` `sh-headline-01` `sh-caption-01` `sh-caption-02` `sh-notice-01`
- HOURS, VISIT: `sh-gossip-04` `sh-gossip-13` `sh-headline-05`
- WHY, HOURS, WOKEN: `sh-gossip-06` `sh-headline-08` `sh-notice-03`
- HOURS: `sh-gossip-01` `sh-caption-05`
- WHY, IDEA, HOURS: `sh-gossip-05` `sh-headline-06`
- WHY, PRICE, HOURS: `sh-gossip-12` `sh-notice-02`
- WHY, HOURS, VISIT: `sh-gossip-02`
- WHY, HOURS, VISIT, SLEEP: `sh-gossip-03`
- WHY, OFFENCE, HOURS, WOKEN: `sh-headline-03`
- WHY, SALE, HOURS: `sh-headline-04`
- PATROL, HOURS: `sh-headline-09`
- WHY, HOURS, VISIT, JOB: `sh-headline-11`
- WHY, IDEA, INCOME, HOURS: `sh-petition-01`
- WHY, HOURS, SLEEP, WOKEN, PETITION: `sh-petition-02`
- HOURS, VISIT, JOB: `sh-petition-03`
- WHY, SALE, HOURS, VISIT: `sh-petition-04`
- DRAFT, WHY, HOURS: `sh-clerk-02`
- WHY, OFFENCE, HOURS: `sh-clerk-04`

#### fine-as-fee (26)

Somebody has broken one law again and again and paid each time. Takings from the offence are more than the fine. Two or more fines, three or more where the line counts them.

- FINE, OFFENCE: `ff-headline-02` `ff-petition-01` `ff-petition-07` `ff-clerk-02`
- FINE, HOURS: `ff-headline-06` `ff-caption-01` `ff-caption-05` `ff-caption-06`
- FINE: `ff-gossip-13` `ff-caption-02` `ff-notice-01`
- INCOME, FINE: `ff-headline-04` `ff-caption-03`
- IDEA, INCOME, FINE: `ff-gossip-04`
- FINE, RERUN: `ff-gossip-05`
- FINE, REPORT, VISIT: `ff-gossip-06`
- FINE, PRICE, VISIT: `ff-gossip-09`
- FINE, VISIT: `ff-gossip-12`
- FINE, REPORT, SALE: `ff-gossip-15`
- MONEY, FINE: `ff-headline-08`
- FINE, SALE: `ff-headline-11`
- INCOME, FINE, HOURS: `ff-petition-02`
- FINE, HOLD: `ff-petition-05`
- INCOME, FINE, WOKEN: `ff-petition-06`
- DRAFT, INCOME, FINE: `ff-clerk-04`
- FINE, OFFENCE, PRICE: `ff-notice-02`

### borders.json

#### leaving-town-limits (19)

A law made at least one firm move past the boundary stone. The move costs one fixed sum, so its price is always the same.

- WHY, SALE, FIRM: `leaving-town-limits-gossip-09` `leaving-town-limits-headline-02` `leaving-town-limits-petition-01`
- WHY, FIRM: `leaving-town-limits-caption-02` `leaving-town-limits-petition-02` `leaving-town-limits-petition-03`
- OFFENCE, FIRM: `leaving-town-limits-headline-01` `leaving-town-limits-caption-01`
- WHY, FINE, FIRM: `leaving-town-limits-gossip-01`
- WHY, SALE, FIRM, PETITION: `leaving-town-limits-gossip-02`
- STOCK, PRICE, FIRM: `leaving-town-limits-gossip-04`
- WHY, HOURS, HOUSE, FIRM: `leaving-town-limits-gossip-06`
- SALE, FIRM: `leaving-town-limits-gossip-08`
- WHY, FIRM, PETITION: `leaving-town-limits-gossip-11`
- TAX, FIRM: `leaving-town-limits-headline-03`
- FINE, SALE, FIRM: `leaving-town-limits-headline-06`
- DRAFT, FIRM: `leaving-town-limits-clerk-01`
- DRAFT, SALE, FIRM: `leaving-town-limits-clerk-02`
- WHY, PRICE, FIRM: `leaving-town-limits-notice-01`

#### smuggling (19)

A duty, or a ban on landing or sending out. Goods land between ten and midnight. Two or more in each load.

- LANDING: `smuggling-gossip-10` `smuggling-gossip-11` `smuggling-caption-01`
- FINE, LANDING: `smuggling-headline-03` `smuggling-petition-02`
- SALE, LANDING: `smuggling-gossip-01`
- TAX, LANDING: `smuggling-gossip-04`
- SALE, MAKE, STOCK: `smuggling-gossip-07`
- INCOME, LANDING: `smuggling-gossip-08`
- TAX, SALE, MAKE: `smuggling-headline-02`
- FINE, REPORT, LANDING: `smuggling-headline-04`
- REPORT: `smuggling-headline-07`
- IDEA, LANDING: `smuggling-caption-04`
- INCOME, TAX, LANDING: `smuggling-petition-01`
- TAX, SALE, PRICE: `smuggling-petition-03`
- REPORT, LANDING: `smuggling-petition-04`
- DRAFT, LANDING: `smuggling-clerk-01`
- DRAFT, TAX, SALE: `smuggling-clerk-02`
- TAX, FINE: `smuggling-notice-01`

#### night-trade (16)

A law made a shop sell at night, or quietly. Two or more customers. The hour is ten, midnight, two or four.

- SALE: `night-trade-gossip-09` `night-trade-gossip-12` `night-trade-headline-03` `night-trade-caption-03`
- SALE, HOURS: `night-trade-headline-01` `night-trade-caption-04`
- DRAFT: `night-trade-clerk-01` `night-trade-clerk-03`
- SALE, SLEEP: `night-trade-gossip-04`
- OFFENCE, QUEUE, HOURS: `night-trade-headline-02`
- REPORT, SALE: `night-trade-headline-04`
- WHY, HOURS: `night-trade-headline-06`
- WHY, QUEUE, HOURS, SLEEP: `night-trade-caption-02`
- WHY, INCOME, HOURS: `night-trade-petition-02`
- WHY, QUEUE, HOURS, STREET: `night-trade-petition-03`
- QUEUE, HOURS: `night-trade-notice-01`

### homes.json

#### crowding (22)

A tax on each house, a tax on sharing, or a limit on people in a house. Someone moved in or out because of it. More people than beds where the line gives both.

- WHY, HOUSE, MOVE: `crowding-gossip-02` `crowding-gossip-17` `crowding-caption-02` `crowding-caption-05` `crowding-caption-06` `crowding-petition-03`
- HOUSE: `crowding-headline-01` `crowding-headline-07` `crowding-caption-01` `crowding-petition-01` `crowding-notice-02`
- DRAFT, HOUSE: `crowding-clerk-01` `crowding-clerk-02` `crowding-clerk-03`
- FINE, HOUSE: `crowding-gossip-15` `crowding-headline-03`
- LEDGER, HOUSE: `crowding-gossip-01`
- HOUSE, STREET: `crowding-gossip-05`
- WHY, HOLD, HOUSE, MOVE: `crowding-gossip-11`
- WHY, HOUSE, MOVE, RENT: `crowding-gossip-18`
- INSPECT, HOUSE: `crowding-petition-02`
- WHY, HOUSE, MOVE, STREET: `crowding-petition-05`

#### moving-house (15)

A tax on living in one part of town. Someone moved because of it. Falls of a quarter or more. Two or more others.

- WHY, MOVE: `moving-house-gossip-05` `moving-house-petition-01`
- DRAFT, WHY, MOVE: `moving-house-clerk-01` `moving-house-clerk-02`
- WHY, HOUSE, MOVE: `moving-house-notice-01` `moving-house-notice-02`
- WHY, LEDGER, MOVE: `moving-house-gossip-03`
- WHY, IDEA, MOVE: `moving-house-gossip-06`
- WHY, LEDGER, WOKEN, MOVE: `moving-house-gossip-07`
- HOUSE, MOVE, RENT: `moving-house-gossip-08`
- WHY, MOVE, JOB: `moving-house-gossip-09`
- HOUSE, MOVE: `moving-house-headline-01`
- WHY, TAX, MOVE: `moving-house-headline-02`
- WHY, LEDGER, MOVE, PETITION: `moving-house-headline-04`
- WHY, LEDGER, HOLD, MOVE, STREET: `moving-house-caption-01`

#### rent (22)

A cap on rent, or a ban on putting tenants out. Landlords have two or more houses or tenants. Where a house was shut, nobody lost their roof, except in the two plain lines.

- RENT: `rent-gossip-03` `rent-gossip-09` `rent-gossip-12` `rent-headline-02` `rent-headline-07` `rent-petition-03`
- WHY, HOUSE: `rent-headline-05` `rent-caption-02` `rent-petition-05`
- WHY, HOUSE, RENT: `rent-headline-04` `rent-notice-01`
- HOUSE, RENT: `rent-petition-02` `rent-petition-04`
- WHY, RENT: `rent-gossip-02`
- WHY, HOUSE, MOVE: `rent-gossip-07`
- INSPECT, RENT: `rent-gossip-08`
- FINE, RENT: `rent-gossip-11`
- LEDGER, HOUSE, RENT: `rent-headline-03`
- WHY, INSPECT, RENT: `rent-petition-01`
- DRAFT, WHY, RENT: `rent-clerk-01`
- DRAFT, HOUSE: `rent-clerk-02`
- DRAFT, RENT: `rent-clerk-03`

### work.json

#### hire-and-sack (15)

A law pays for each hire. Two or more hires, and staff no larger than before.

- JOB: `work-hire-and-sack-gossip-01` `work-hire-and-sack-gossip-05` `work-hire-and-sack-gossip-07` `work-hire-and-sack-gossip-09` `work-hire-and-sack-headline-01` `work-hire-and-sack-headline-04` `work-hire-and-sack-caption-02` `work-hire-and-sack-petition-02` `work-hire-and-sack-notice-01`
- CLAIM, JOB: `work-hire-and-sack-gossip-04` `work-hire-and-sack-gossip-08` `work-hire-and-sack-headline-03` `work-hire-and-sack-petition-01`
- DRAFT, JOB: `work-hire-and-sack-clerk-01` `work-hire-and-sack-clerk-02`

#### lay-offs (14)

A wage floor, a charge for each worker, or a fine for letting people go. Staff has fallen, or nobody is hired. Whoever was let go has eaten.

- WHY, JOB: `work-lay-offs-gossip-02` `work-lay-offs-gossip-03` `work-lay-offs-headline-03` `work-lay-offs-caption-03` `work-lay-offs-petition-01` `work-lay-offs-petition-02` `work-lay-offs-petition-03`
- JOB, SUPPER: `work-lay-offs-gossip-06` `work-lay-offs-headline-01`
- JOB: `work-lay-offs-headline-02`
- WHY, QUEUE, JOB, SUPPER: `work-lay-offs-caption-02`
- DRAFT, JOB: `work-lay-offs-clerk-01`
- DRAFT, WHY, JOB: `work-lay-offs-clerk-02`
- WHY, HOURS, JOB: `work-lay-offs-notice-01`

#### paper-firms (13)

A law charges firms by size, or only some people may own one. A firm trades in one person's name and pays another.

- JOB, FIRM: `work-paper-firms-headline-02` `work-paper-firms-headline-04` `work-paper-firms-caption-02` `work-paper-firms-petition-02`
- WHY, FIRM: `work-paper-firms-gossip-02` `work-paper-firms-gossip-09` `work-paper-firms-notice-01`
- FIRM: `work-paper-firms-gossip-01` `work-paper-firms-petition-03`
- WHY, JOB, FIRM: `work-paper-firms-headline-05` `work-paper-firms-caption-03`
- WHY, SALE, FIRM: `work-paper-firms-petition-01`
- DRAFT, FIRM: `work-paper-firms-clerk-01`

#### licences (15)

A law requires a licence, limits how many there are, or favours one trade.

- SALE, LICENCE: `work-licences-gossip-01` `work-licences-gossip-09` `work-licences-headline-01`
- FIRM, LICENCE: `work-licences-gossip-04` `work-licences-caption-01` `work-licences-petition-02`
- HOLD, LICENCE: `work-licences-petition-01` `work-licences-notice-01`
- WHY, TRADE: `work-licences-gossip-07`
- FINE, LICENCE: `work-licences-gossip-08`
- MAKE, TRADE: `work-licences-headline-04`
- SALE: `work-licences-headline-06`
- WHY, JOB, TRADE: `work-licences-caption-02`
- DRAFT: `work-licences-clerk-02`
- DRAFT, TRADE: `work-licences-clerk-03`

### inspection.json

#### lending-before-inspection (23)

A law requires a thing in every house, or bans or taxes keeping one. The same thing, or the same coin, was in one house for the call and in another before or after. Three or more houses for the street lines.

- INSPECT, ITEM: `lend-gossip-04` `lend-caption-01` `lend-caption-03` `lend-caption-04`
- INSPECT, ITEM, STREET: `lend-gossip-01` `lend-gossip-12` `lend-headline-01`
- LEND, ITEM, SALE: `lend-gossip-07` `lend-gossip-14`
- INSPECT, LEND, ITEM: `lend-gossip-03`
- INSPECT, ITEM, SALE: `lend-gossip-05`
- INSPECT, LEND: `lend-gossip-09`
- LEND, ITEM: `lend-gossip-13`
- INSPECT, HOLD: `lend-headline-04`
- INSPECT, SALE: `lend-headline-05`
- FINE, LEND, ITEM, STREET: `lend-headline-06`
- MONEY, INSPECT, LEND: `lend-headline-07`
- WHY, FINE, INSPECT, ITEM: `lend-petition-01`
- ITEM, SALE, MAKE, STREET: `lend-petition-03`
- INSPECT, ITEM, HOLD: `lend-petition-04`
- DRAFT: `lend-clerk-01`
- DRAFT, PRICE: `lend-clerk-03`
- LEND, ITEM, STREET: `lend-notice-02`

#### false-reports (15)

A law pays for reports. The log knows which were false. False ones are more than half of those counted.

- OFFENCE, REPORT: `false-gossip-02` `false-gossip-03` `false-headline-03` `false-headline-05` `false-headline-06` `false-caption-04` `false-petition-02` `false-clerk-02`
- FINE, REPORT: `false-gossip-04` `false-petition-03`
- OFFENCE, REPORT, BOND: `false-gossip-07`
- REPORT: `false-gossip-09`
- REPORT, BOND: `false-gossip-13`
- DRAFT, REPORT: `false-clerk-01`
- FINE, OFFENCE, REPORT: `false-notice-01`

#### informers (17)

A law pays for reports, and the reports are true. Or somebody saw a breach and said nothing.

- FINE, REPORT: `inform-headline-01` `inform-headline-04` `inform-headline-07` `inform-caption-04`
- REPORT, SAW: `inform-gossip-04` `inform-gossip-13` `inform-petition-02`
- REPORT: `inform-headline-08` `inform-clerk-02` `inform-notice-02`
- REPORT, RENT: `inform-gossip-03`
- REPORT, SAW, BOND: `inform-gossip-05`
- IDEA, REPORT: `inform-gossip-06`
- REPORT, BOND: `inform-gossip-08`
- FINE, REPORT, SAW: `inform-headline-05`
- REPORT, STREET: `inform-caption-03`
- DRAFT, REPORT: `inform-clerk-01`

### quiet.json

#### law-obeyed (14)

A law in force with no breach this week, or with one keeper or one breaker who stands out.

- FINE, SALE: `law-obeyed-gossip-01`
- FINE: `law-obeyed-gossip-04`
- OFFENCE, PATROL, VISIT, STREET: `law-obeyed-gossip-06`
- TAX: `law-obeyed-gossip-07`
- JOB, THEFT: `law-obeyed-gossip-08`
- SALE, HOLD: `law-obeyed-gossip-09`
- FINE, OFFENCE: `law-obeyed-headline-01`
- TREASURY, FINE: `law-obeyed-headline-02`
- OFFENCE, PETITION: `law-obeyed-headline-03`
- OFFENCE, PRICE, SUPPER: `law-obeyed-headline-04`
- HOURS, VISIT: `law-obeyed-caption-01`
- INCOME, FINE, OFFENCE: `law-obeyed-petition-01`
- OFFENCE, PATROL: `law-obeyed-petition-02`
- OFFENCE, PATROL, PETITION: `law-obeyed-clerk-02`

#### law-does-nothing (11)

A law that nobody has changed any choice for. Two weeks old or more where the line gives its age.

- HOLD, STREET, SUPPER: `law-does-nothing-gossip-01`
- HEAR: `law-does-nothing-gossip-02`
- HOLD: `law-does-nothing-gossip-04`
- CLAIM, SALE: `law-does-nothing-gossip-07`
- FINE, PATROL: `law-does-nothing-headline-01`
- TAX, SALE: `law-does-nothing-headline-02`
- OFFENCE, STREET, THEFT: `law-does-nothing-headline-03`
- HOURS: `law-does-nothing-caption-02`
- WHY, OFFENCE, PETITION: `law-does-nothing-petition-01`
- OFFENCE: `law-does-nothing-clerk-01`
- PRICE, HEAR: `law-does-nothing-clerk-02`

#### amended (13)

The player changed a law this week or last. The log must hold both wordings, word for word.

- TRADE: `amended-gossip-03` `amended-petition-02`
- WHY, LEDGER: `amended-gossip-02`
- FINE, PETITION: `amended-gossip-04`
- IDEA, FINE, HEAR: `amended-gossip-05`
- OFFENCE: `amended-gossip-06`
- IDEA, LEDGER: `amended-gossip-07`
- LEDGER: `amended-headline-02`
- HOLD: `amended-caption-01`
- WHY, SALE: `amended-petition-01`
- DRAFT, LEDGER: `amended-clerk-01`
- HEAR: `amended-clerk-02`
- FINE: `amended-notice-01`

#### repealed (10)

The player scrapped a law. Someone is still living by it, or stocked up for it, or was better off with it.

- WHY, SALE, HOLD: `repealed-caption-01` `repealed-petition-01`
- WHY, SALE, HEAR: `repealed-gossip-01`
- WHY, SALE: `repealed-gossip-02`
- HOURS: `repealed-gossip-03`
- FINE, PETITION: `repealed-gossip-07`
- LEDGER, PETITION: `repealed-headline-03`
- FINE: `repealed-petition-02`
- LEDGER, HEAR: `repealed-clerk-01`
- LAW alone: `repealed-notice-01`

#### first-day (11)

The first day a law is in force, up to the next morning.

- FINE, HEAR: `first-day-gossip-02` `first-day-caption-01` `first-day-petition-01`
- FINE: `first-day-gossip-03` `first-day-headline-01`
- SALE: `first-day-gossip-04`
- OFFENCE, SLEEP: `first-day-headline-02`
- FINE, PATROL, STREET: `first-day-headline-03`
- OFFENCE: `first-day-caption-02`
- INCOME, PETITION: `first-day-petition-02`
- LAW alone: `first-day-notice-01`

#### ordinary-life (13)

No player law is in force, or none on the subject. Everything else is as in any week.

- JOB: `ordinary-life-headline-01` `ordinary-life-caption-01`
- PETITION: `ordinary-life-headline-03` `ordinary-life-notice-01`
- THEFT: `ordinary-life-caption-03` `ordinary-life-petition-02`
- PATROL, STREET: `ordinary-life-gossip-03`
- THEFT, PETITION: `ordinary-life-gossip-06`
- QUEUE: `ordinary-life-gossip-08`
- OFFENCE: `ordinary-life-headline-02`
- PRICE, JOB, SUPPER, PETITION: `ordinary-life-headline-05`
- HOURS, VISIT, PETITION: `ordinary-life-petition-01`
- TREASURY, FINE: `ordinary-life-clerk-02`

### endings.json

#### win (11)

The term is over with the treasury at zero or more, enough bread and enough trust.

- LEDGER, END: `win-headline-02` `win-petition-01`
- TREASURY, FINE, END: `win-gossip-02`
- HOLD, END: `win-gossip-04`
- LEDGER, FINE, TRUST, END: `win-gossip-06`
- LEDGER, MONEY, TREASURY, END: `win-headline-01`
- PRICE, PETITION, END: `win-headline-05`
- LEDGER, TREASURY, PETITION, END: `win-lead-01`
- OFFENCE, END: `win-caption-02`
- END: `win-clerk-01`
- FINE, END: `win-notice-01`

#### bankrupt (15)

The treasury is empty or below zero. The lead needs that at two week-ends running.

- TREASURY, CLAIM: `bankrupt-gossip-01` `bankrupt-gossip-02` `bankrupt-gossip-06` `bankrupt-caption-02` `bankrupt-petition-01` `bankrupt-notice-01`
- TREASURY, LOAN: `bankrupt-headline-03` `bankrupt-petition-02`
- TREASURY, FINE, LOAN: `bankrupt-gossip-04`
- TREASURY, TAX, CLAIM: `bankrupt-gossip-05`
- TREASURY, FINE, OFFENCE: `bankrupt-headline-02`
- MONEY, TREASURY: `bankrupt-headline-04`
- TREASURY, CLAIM, OFFENCE, END: `bankrupt-lead-01`
- TREASURY: `bankrupt-clerk-01`
- TREASURY, OFFENCE: `bankrupt-clerk-02`

#### famine (9)

People are going without supper and bakeries have no bread. Told plainly. No comic line may stand beside one of these.

- SALE, SHIP, SUPPER: `famine-gossip-03` `famine-headline-03`
- HOLD, GIFT: `famine-gossip-01`
- MOVE, SUPPER: `famine-gossip-05`
- SALE, STOCK, SUPPER: `famine-headline-01`
- MAKE, PRICE, SUPPER, END: `famine-lead-01`
- SALE, STOCK: `famine-caption-01`
- STOCK, STREET, SUPPER: `famine-petition-01`
- HOLD, STOCK: `famine-clerk-01`

#### run-out-of-town (8)

Trust ended below the losing mark, which these lines take to be 15.

- LEDGER, TRUST, END, BOAT: `run-out-of-town-gossip-03` `run-out-of-town-headline-02`
- FINE, TRUST, END, BOAT: `run-out-of-town-gossip-04` `run-out-of-town-headline-01`
- TRUST, END: `run-out-of-town-caption-01` `run-out-of-town-clerk-01`
- LEDGER, FINE, TRUST, END, BOAT: `run-out-of-town-lead-01`
- TRUST, END, BOAT: `run-out-of-town-petition-01`

#### week-opening (15)

Monday, before the player has signed anything. Lines about a new magistrate run only in week one.

- LEDGER: `week-opening-gossip-03` `week-opening-petition-01` `week-opening-petition-03` `week-opening-clerk-02`
- PETITION: `week-opening-gossip-06` `week-opening-headline-01` `week-opening-notice-01`
- SALE: `week-opening-gossip-01`
- CLAIM: `week-opening-gossip-02`
- HOLD, STREET, PETITION: `week-opening-gossip-04`
- LEDGER, FINE: `week-opening-headline-02`
- SALE, PETITION: `week-opening-headline-03`
- LEDGER, TREASURY, PETITION: `week-opening-lead-01`
- SALE, HOLD: `week-opening-petition-02`
- TREASURY, CLAIM: `week-opening-clerk-01`

#### trust-rising (9)

Town trust is higher than at the last week-end.

- FINE, TRUST: `trust-rising-gossip-01` `trust-rising-headline-03`
- TRUST: `trust-rising-headline-02` `trust-rising-clerk-01`
- WOKEN, JOB, TRUST: `trust-rising-gossip-03`
- OFFENCE, TRUST: `trust-rising-gossip-04`
- SALE, PRICE, TRUST: `trust-rising-gossip-06`
- LEDGER, OFFENCE, TRUST: `trust-rising-headline-04`
- FINE, TRUST, BOND: `trust-rising-petition-01`

#### trust-falling (9)

Town trust is lower than at the last week-end. The clerk's line needs it within ten of the losing mark.

- LEDGER, OFFENCE, TRUST: `trust-falling-gossip-05` `trust-falling-headline-01`
- LEDGER, TRUST: `trust-falling-gossip-01`
- FINE, STREET, PETITION, TRUST: `trust-falling-headline-03`
- IDEA, LEDGER, TRUST: `trust-falling-lead-01`
- LEDGER, FINE, TRUST: `trust-falling-caption-01`
- IDEA, FINE, TRUST: `trust-falling-caption-02`
- IDEA, STREET, TRUST: `trust-falling-petition-02`
- TRUST: `trust-falling-clerk-01`
