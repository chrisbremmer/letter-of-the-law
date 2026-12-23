# Letter of the Law: the clarity design

**The bet:** every joke in this game is a chain: *your words → a person → what they did → what it cost*. Miss a link and the player sees random numbers. So the main feature is **the Red Thread**, which draws that chain through the town and ends on the exact word that let them through.

Three rules follow:

1. **One thing to look at, one thing to tap.** Never two.
2. **Picture first, then a face, then at most 12 words.**
3. **Nothing changes without a visible source.** Coins, loaves and tempers travel from the person who moved them to the counter.

The town is **Proviso**, an island of 200 people who read carefully.

## The first 60 seconds

This replays a real simulation log. The magistrate before you wrote one law, and you inherit it.

| Time | On screen |
|---|---|
| 0-3s | Golden evening over the harbour. A rat drags a loaf out of the granary. |
| 3-5s | A stamp lands on a notice: **"3 coins for every rat."** Pictures: rat, arrow, three coins. |
| 5-8s | Odd Pellow, red cap, hands over a rat and gets three coins. He eyes the coins, then the rat. |
| 8-12s | Cutaway into his cellar: two rats, then six, then thirty in neat labelled crates. He is feeding them the town's bread. |
| 12-15s | A queue of townsfolk with crates. The treasury chest is empty. The old magistrate rows away. His pen drops onto your desk. |

Any tap skips to second 15. No menu; the title sits small on the notice.

| Time | The player's turn |
|---|---|
| 15-20s | Odd's cellar stays in view behind a blank law. **"Your turn. Write a law."** Three examples: *Stop paying for rats. / Ban keeping rats. / Only pay for wild rats.* |
| 20-30s | They type, or tap an example and edit it. |
| 30-35s | The clerk's reading appears as pictures. They press the stamp. Thump, dust, buzz. |
| 35-50s | Monday runs. If they stopped the bounty, Odd's 31 rats now cost feed and earn nothing. He opens the cellar door. Thirty-one rats walk up the high street. |
| 50-60s | The Red Thread runs from their law to Odd to the granary. **"You stopped paying. Odd stopped keeping them."** |

The other examples should backfire too. Ban keeping rats: he moves them to a boat. Pay only for wild ones: he releases them on Tuesday and catches them on Wednesday. Nothing is scripted; the town simply contains a man with 31 rats and a feed bill.

**Test:** the three examples and the 50 likeliest typed answers must each produce a named consequence within 15 seconds of the stamp. Tune the starting town, never the outcome.

## The week

About 130 seconds, so five weeks take 11 minutes plus the ending.

1. **Trouble arrives (10s).** The camera flies to the problem while it happens. A petitioner says one sentence.
2. **Write (about 40s).** The town keeps moving behind the paper. Choose **New law**, **Change a law** or **Scrap a law**. "Leave it alone" is a quiet fourth option.
3. **How the clerk read it (10s).** Four picture slots: **Who / Must, may not, pays, gets / What / When and where**. Anything the player left out is shown as a dotted slot: *"Where: everywhere. You didn't say."* Players learn that dotted slots are where trouble lives. **Stamp it** or **Reword**.
4. **The week runs (about 50s).** Seven five-second days. Up to three times the clock slows, the camera finds one person, and their dodge plays in full before the thread is drawn. Tap anyone; the clock waits.
5. **The reckoning (20s).** Up to three cards slap onto the desk, each a face, a stamp and a price. Tapping one replays it.

The feeling: *proud, suspicious, caught out, itching to fix it.*

## Making causes visible

### Who did it, decided by the engine

When a resident picks an action, the simulation scores it with your laws, then again without each one. If the choice changes, that law caused it. No language model is involved.

Knock-on effects carry a parent event. "Bread is dear" links to "Bettany baked less", which links to your price cap.

### Finding the hole

- **They slipped past a condition.** The engine removes each condition in turn and asks whether the law would now have caught them. The one that matters is the hole, and that word turns red: *"No music **in the town** after ten."*
- **They did exactly what you paid for.** The engine finds the property that shifted most because of the law (rats bred: 0 to 31) and puts a red caret where it is unmentioned: *"3 coins for every ‸ rat"*, with the note *"didn't say wild"*.

Tapping the red word opens Change a law with the cursor there.

### Three threads

- **Red, solid:** someone got round your law.
- **Green, braided:** it worked. "140 people slept." Without this, the game feels rigged.
- **Grey, dotted:** not your doing.

### Choosing the three moments

Rank by coins, bread and people affected, then novelty this run, then whether we know the person. Never show the same dodge twice in a week; say "and 8 others". The rest go in the ledger.

### The dodge stamps

Every dodge gets one of 16 picture stamps, collected across runs:

*Made more of it. Changed the time. Moved it. Split it up. Renamed it. Used something else. Used someone else. Rushed in early. Stopped altogether. Passed on the cost. Bundled it. Did the bare minimum. Qualified on paper. Dumped it. Avoided the meeting. Sold their place.*

Plain lawbreaking gets a black crowbar instead, so *illegal* and *annoyingly legal* never blur.

## The people

Each has a home, job, purse, belongings, friends, and four needs: **food, rest, company, security**. Temperament is four dials: **greed, nerve, spite, loyalty**. Each half-day they take the action that pays best: gain, minus effort, minus the risk of a fine.

Actions are generic: make, buy, sell, move, store, gather, hire, transfer, dump, attend, avoid. Every one carries the properties laws can mention: actor, goods, amount, place, time, price, origin (wild, bred, imported), condition, **and declared name**. Officials see the declared name unless they inspect, which is why renaming works. Ideas spread along friendships, so a dodge visibly travels up a street.

Tap anyone for a card: face, want, current dodge. *"Wants: a bigger boat. Dodging: Law 2, by standing slightly to the left of it."*

The twelve have fixed looks and dials, never fixed behaviour:

| Resident | Read at a glance | Leans towards |
|---|---|---|
| **Odd Pellow**, rat-catcher | Red cap, crates | Patient greed, little nerve |
| **Bettany Crumb**, baker | White apron, huge forearms | Will not sell at a loss |
| **Magnus Tull**, tavern keeper | Barrel shape, lantern | Company at any hour |
| **Widow Sallow**, landlady of nine houses | Black umbrella | Greed, spotless record |
| **Captain Rook**, ferryman | Long coat, own boat | All nerve |
| **Ida Plum**, constable | Very tall hat | Honest, literal, one person |
| **Perpetua Finch**, teacher | Stack of books | Obeys first, protests loudest |
| **Wick Pellow**, Odd's nephew, 11 | Too-big coat | Exempt from most things |
| **Cornelius Grudge**, goatherd | Crook, one bad goat | Spite: reports everyone |
| **Lottie Vane**, sign-painter | Paint-spattered ladder | Paid whenever something is renamed |
| **Juniper Marsh**, fishwife | Yellow oilskin | Many friends, so ideas spread |
| **Araminta Clause**, lawyer | Red briefcase | Sells schemes the engine has proved |

Araminta is the lawyer system made visible: when she knocks on a door, trouble starts there tomorrow. The clerk is **Mr Nib**.

## Coins, bread, people

Three counters, each a real thing:

- **Coins:** the courthouse chest.
- **Bread:** days of food in the granary, visible as sacks.
- **People:** how many of the 200 want you to stay. Each has an actual opinion, changed by things that happened to them. *"112 of 200 want you here"* needs no explaining.

Ida has a fixed number of hours. Each standing law takes a slice, shown by her patrol route. Ten laws means a constable who glances at everything.

- **Win:** finish with coins, bread, and at least 100 people for you. With fewer than 100, you are voted out.
- **Lose early:** the chest runs dry, the granary is empty for two days, or fewer than 60 want you.

In the first term, the first breach brings a rescue: a loan, a grain ship or a last warning. The second ends the run. Losing still earns the newspaper and unlocks the longer term.

## Weekly problems

Each sets two groups against each other. The exploits are predictions about a generic simulation, to be checked by bots.

| Problem | Tempting laws | Likely exploits |
|---|---|---|
| **Rats in the granary** | Bounty; ban keeping rats; everyone must own a cat | Breeding; rats kept offshore; one cat rented door to door |
| **Bread too dear** | Cap the price; ration | Compulsory napkin with each loaf; baker sells cake |
| **Festival nobody can sleep through** | No music after ten; license musicians | Reopening at 4am; band on a boat |
| **Rents doubling** | Cap rent; ban evictions | Fee for the doorknob; landlady cannot be found on rent day |
| **Dark streets** | Every house must hang a lamp; pay lamplighters | Unlit lamps; lamps put out so they can be relit for pay |
| **Fever** | Sick must stay in; pay the sick | Nobody admits it; 84 patients, 9 fevers |
| **Goats in the gardens** | Fine owners; require fences | Goats given to children; ankle-high fences |
| **Empty chest** | Tax windows; tax landings | Windows bricked up; landing on the beach |
| **Too few fish** | Quota per boat; closed days | One boat becomes three rafts; fishing at 00:01 |
| **Harbour rubbish** | Fine dumping; pay per sack collected | Night dumping; sacks filled at home |
| **Travelling merchant undercuts everyone** | Ban foreign goods; license stalls | Local relabelling; one licence, nine tables |

The town code draws the problems.

## Changing and scrapping laws

Changes show on your original paper: old words struck through, new ones inked above. In the clerk's reading, only the altered slot moves.

Scrapping is not undo. People keep the rats, the fences and the forty extra lamps. Before stamping, the clerk states facts, never forecasts: *"Nine households own rats because of this."*

Fixing an old law leaves the new problem unanswered. The button says: **"This uses up your week."**

## The ending: *The Proviso Observer*

The front page lands, built to work as a phone screenshot:

- **Headline** from the run's most expensive or most copied dodge.
- **Picture:** the town posed at that logged moment.
- **"You wrote / They did":** your exact words beside what happened. This sits under the headline.
- **Culprit of the term:** portrait, stamp, profit made.
- **Statute book:** every law in your wording, red holes and green successes marked.

It is worth sending because it quotes *you*. **Copy** gives plain text:

> **LANDLADY FOUND AT SEA ON RENT DAY**
> I wrote: "Landlords can't evict anyone who pays."
> She made sure nobody could pay her.
> 10 weeks, 118 of 200 still want me. Ruin the same town: [link]#town-4417

The code carries only the town. The game never pretends to know the sender's score; friends compare in the chat. The second button is **Same town again**.

## The ten-week term

Same controls, new pressure:

- **Weeks 1-3:** no rescues.
- **From week 4:** unanswered problems grow.
- **Week 5:** residents line up on two sides of the square. Fewer than 80 for you and the chest freezes for a week.
- **Weeks 6-8:** winter. Food matters, and Araminta gets busier.
- **Weeks 9-10:** your oldest law collides with your newest. The camera shows the knot.

## Phone layout

Designed at 390 x 844 first.

- **Top:** three counters. Tap one to see its last three causes.
- **Upper 60%:** the town. Drag, pinch, tap people. Taps snap to the nearest resident.
- **Lower 40%:** one sheet, one thing at a time. The main button never moves.
- **Keyboard open:** the town shrinks to a strip that keeps the problem in frame. Input text is at least 16px, so iOS does not zoom.
- Desktop puts the sheet at the side. Everything works by keyboard, captions cover all sound, and reduced motion replaces camera flights with cuts.

## Without live Claude

Attribution, holes, threads, stamps, cards and headlines all come from the engine.

- **Typing works.** The 3,000-law library finds the match; a local parser fills in amounts, places, times and groups.
- **When unsure,** the clerk offers two readings as pictures: *"Did you mean this, or this?"*
- **When stuck,** the paper becomes tappable words: *[Bakers] [may not] [sell] [bread] [after noon]*.
- **When impossible,** he says so: *"I cannot make people be nicer. I can fine shouting."*
- Araminta uses a stock of scheme patterns, still proved by the engine.

**Proposal:** week 1 always uses the local reading, keeping permission prompts and waits out of the first minute. From week 2, live Claude reads laws for those who allow it, while the clerk deliberates. If it fails, the local reading appears.

## Three example runs

Handwritten targets for tone and causality, not simulation output; the numbers are illustrative. One law may hold two clauses.

### Run A: first-timer on a phone, wins

| Wk | Law | What happened |
|---|---|---|
| 1 | "Stop paying for rats." | Odd opens the cellar. 31 rats leave by the front door. *Dumped it.* |
| 2 | "Bread can't cost more than 2 coins." | Bettany's loaf costs 2 coins and comes with a compulsory napkin, 3 coins. By Friday the town owns 212 napkins. *Bundled it.* |
| 3 | "No music in the town after ten." | Magnus moves the band onto Captain Rook's boat, twenty yards offshore. *Moved it.* |
| 4 | Changes it: "...or within a mile of it." | Green thread: 140 people sleep. Rents, ignored, go up. |
| 5 | "Rent can only go up once a year." | Widow Sallow raises it once. She has included the next six years. *Rushed in early.* |

**Ends:** 108 of 200. **MAGISTRATE LIMITS RENT RISES TO ONE; IT IS ENORMOUS**

### Run B: chaos player, loses

| Wk | Law | What happened |
|---|---|---|
| 1 | "Pay DOUBLE for rats." | Nine households start breeding. Juniper Marsh gives up fish. *Made more of it.* |
| 2 | "Everyone must own a goat." | Cornelius sells his goat to each house just before Ida knocks, then buys it back. Ida counts the same goat 37 times. *Qualified on paper.* |
| 3 | "Tax rats 1 coin each." | Lottie paints RABBITS on the crates. They are rabbits at the tax desk and rats at the bounty desk, on the same afternoon. *Renamed it.* |
| 4 | Chest empty; loan arrives. "Everyone pays the town 5 coins on Friday." | By Thursday everyone has paid their tavern tab a year ahead. Magnus holds the entire economy and is taxed 5 coins. *Rushed in early.* |
| 5 | "Rats are illegal." | The bounty was never scrapped. People hand in illegal rats and are paid for them. The chest empties a second time. |

**Ends:** bankrupt, escorted to the boat. **RAT FARMING NOW ISLAND'S LARGEST EMPLOYER**

### Run C: careful player, ten weeks, signed out, wins

| Wk | Law | What happened |
|---|---|---|
| 1 | "2 coins a rat, at most 5 per household a week. Nobody may keep live rats." | Works. The Pellows register Wick's bedroom as a household. *Split it up.* |
| 2 | "Every house must hang a lamp outside at night." | They hang lamps. Nobody lights one. *Did the bare minimum.* |
| 3 | Changes "lamp" to "lit lamp". | Green thread: the streets glow. Lamp oil doubles in price. |
| 4 | "Tax goods landed at the dock." | Captain Rook lands them on the beach, ten yards to the left. *Moved it.* |
| 5 | Changes "at the dock" to "anywhere on the island". | He pays. The square divides: 121 stand for you. |
| 6 | "The sick get 2 coins a day to stay home." | 84 people are sick. Nine have a fever. *Qualified on paper.* |
| 7 | Adds "with a note from the doctor". | Eleven are paid. Juniper queues at dawn and sells her place. *Sold their place.* |
| 8 | "One loaf each a day." | Magnus buys spare loaves and sells toast. Toast is not mentioned. *Used something else.* |
| 9 | "Landlords can't evict anyone who pays." | Widow Sallow spends rent day in a rowing boat, unpaid and delighted. *Avoided the meeting.* |
| 10 | Adds "Rent left at the courthouse counts." | Green thread: nobody is evicted. |

**Ends:** 118 of 200. **LANDLADY FOUND AT SEA ON RENT DAY**

## How we know it is clear

- Fresh players, asked after week 1 "who got round your law, and how?", answer correctly at least 9 times in 10.
- With all captions hidden, at least 7 in 10 can still explain the opening.
- Every counter change can be traced to a named event in two taps.
