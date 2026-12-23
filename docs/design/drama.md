# Nether Quay: a drama-led design

**Pitch.** You replace a magistrate who has just been rowed out of town. Twelve people you come to know will obey, dodge and betray you, for reasons you can always look up. In the last week they vote on whether you get the same boat.

**Principle: drama is found, not inserted.** The simulation never creates an event because the story needs one. A *director* reads the log and points the camera. It never changes state.

Numbers are starting values for tuning.

## 1. The opening (15 seconds)

A recorded simulation run, so it is true. Any tap skips it.

- **0-3s** Dusk. A notice is hammered up. People nod. **TWO CROWNS FOR EVERY RAT'S TAIL.**
- **3-6s** Fenn Sallow hands in three tails and is paid. *It worked on Monday.*
- **6-10s** Down an alley, through a cellar window: lamplit hutches. Fenn is feeding the rats. *By Thursday, Fenn had expanded.*
- **10-13s** The camera rises. Eleven more cellars glow. The square's shadows are moving.
- **13-15s** The old magistrate is rowed away, sitting on his trunk. A pen lands on paper. *You're the new one. The law still stands.*

## 2. The first 60 seconds

- **0:15** The rat law slides up: "What should it say instead?" Pencilled in the margin: *Only pay for wild rats. Stop paying for rats. Fine anyone who keeps rats.* Tap or type.
- **0:35** The clerk, Hester Finch, reads it back in one sentence. A confident local match is used first, so nobody waits on a model.
- **0:40** Press and hold the seal. Wax, thump.
- **0:43** No slow Monday. The camera cuts to whoever's plans changed most. After a repeal, that is Fenn, looking at 140 rats he now feeds for nothing. He opens the door.
- **0:55** The first cause card (section 7).

Every town starts here. The town code decides who else is breeding and what follows.

## 3. The week, moment by moment (about 2:40)

1. **The knock (15s).** The week's problem arrives in person. The *shock* is fixed by the town code. The *petitioner* is whichever named resident it hurts most, and someone who profits from it objects. Your law is your only answer.
2. **The pen (30-50s).** One action: a new law, an amendment or a repeal. Tapping someone puts their name or trade into the sentence.
3. **The clerk (3-20s).** Hester reads the law back with each part underlined: who, what, how much, where, when, except, penalty. Tap a part to change it, or reword it all. If she can't express it, she says so and offers the nearest enforceable reading. During a slow live reading she paces, consults a very large book and passes on true gossip.
4. **The seal (3s).** Hold.
5. **The week (60s).** Seven days with real light and weather. The director follows two or three people. Drag to look, tap anyone, hold to fast-forward.
6. **Sunday (25s).** The bell rings. Cause cards, then the change in coin, bread and trust, then a line from someone whose opinion of you changed. Next week's shock appears on the horizon.

**Rising stakes.** Week 1 nuisance, week 2 money, week 3 *divided loyalties* (two named residents want opposite things), week 4 survival, week 5 the vote, under pressure.

## 4. Residents

Each of the 200 has a home, trade, purse, stores, four needs (food, sleep, warmth, company), friends, debts, and these traits from 0 to 10: **Greed, Honesty, Nerve, Reach** (how many people listen to them).

They choose the available action with the best score:

> need relief + coin × greed − chance of being caught × penalty − *if illegal:* honesty × their trust in you

Two consequences carry the game:

- **Honesty prevents crimes, not loopholes.** The most upright man in town can be your worst problem.
- **Trust is enforcement.** People who like you break fewer laws. Betrayal means need finally outweighed regard.

**The ledger.** Each resident remembers what every law gained or cost them, with event ids. Trust moves only through the ledger, their needs, and gossip from friends.

**Four bonds** make unscripted stories:

- **Debt:** a debtor is reluctant to report a creditor.
- **Friendship:** friends share schemes and cover for each other.
- **Grudge:** makes reporting someone who cost you money easier.
- **Secret:** anyone who witnesses a crime may report it, keep quiet, or ask to be paid. Blackmail comes free.

The director looks for **turns**:

- *Betrayal:* someone with trust above 65 breaks your law, or a friend informs on a friend.
- *Loyalty:* someone passes up a profitable crime because they trust you. The engine scored it, so it can say: "Dorrit could have made 14 crowns. She didn't."
- *Ruin or departure:* a purse empties, a household takes the boat.

### The twelve

Traits are G/H/N/R, then what they want.

- **Hester Finch**, clerk (3/9/4/5). Sleep, and a pay rise. Copies out every law you pass. The hours go in her ledger.
- **Ivo Stamp**, constable (5/6/3/4). His wages on time. The only enforcement you have. Unpaid, he can be bought.
- **Fenn Sallow**, ratcatcher (8/4/7/4). Never to be poor again. Needs the problem he is paid to solve.
- **Dorrit Pell**, baker (3/8/4/8). To clear her oven loan. Feeds people on credit. Owes Osric 60 crowns.
- **Osric Vane**, landlord and lender (9/9/2/6). More, lawfully. Has never broken a law. Has read all of them.
- **Dr Sunniva Vane**, physician (2/8/7/7). Nobody hungry. Osric's daughter. Engaged to Bram.
- **Bram Oduya**, dock foreman (4/7/8/9). Fair pay for his crew. Can empty the docks. His crew rent from Osric.
- **Mags Tully**, tavern keeper (7/5/7/9). A full house. Hears everything, repeats it at a profit.
- **Toby Rook**, fisherman (6/3/8/5). A bigger boat. Married to Mags. Owns the quietest oars in the harbour.
- **Agnes Crail**, 81 (2/10/9/8). To be consulted. Watches the square from her window. Reports what she sees.
- **Billy Crail**, 11 (7/6/8/6). A bicycle. Agnes's granddaughter. Runs errands. Not covered by laws about adults.
- **Crispin Loam**, sexton (2/7/2/4). Eight hours' sleep. Rings the bell. Lives beside the tavern.

Only starting positions are authored; the town code varies some.

## 5. Problems and likely exploits

These use only generic actions: *breed, buy, sell, store, dump, move, hire, swap trade, register a household, lend, gift, tie two sales together, open or close, sleep, watch, report, bribe, campaign.* They need animals with upkeep, substitute and complementary goods, and alterable property.

| Shock | Tempting law | Likely to follow | Family |
|---|---|---|---|
| Rats in the granary | Bounty per tail | Breeding. After repeal, dumping. | Manufacture the problem |
| Grain ship late | Two loaves each per day | Paid queuers, Billy above all | Proxies |
| Bread price doubles | Cap the price | Baking stops at a loss; buns, uncapped, thrive | Substitution |
| Rents rise | Freeze rents | The room is the same price. The compulsory chair is new. | Tied sales |
| Tavern noise | No music after ten | Opens at four in the morning | Time shifting |
| Smuggling | Reward for informers | Friends report each other and split it | Collusion |
| Treasury low | Tax windows | Bricked windows, dark streets, fewer witnesses | Destroy the taxed thing |
| Storm breaks the sea wall | Everyone works a day | The rich hire Bram's crew; the docks stand empty | Hired substitutes |
| Fish scarce | One fish per household | Married couples become two households | Splitting |
| Dockers strike | Minimum day wage | Fewer, much longer days | Redefining the unit |
| Festival crowds | Traders need a licence | Early licensees hire theirs out | Resale of permission |
| Any coming tax | Announced start date | Everyone stocks up first | Beating the clock |

The lawyer (Claude, or stock scheme shapes) proposes longer chains. Residents adopt one only if the engine finds it legal and profitable. Accepted schemes are recorded as inputs, so runs replay exactly.

## 6. Resources, trust, winning and losing

Three visible objects, with numbers on tap: the **strongbox** (400 crowns, ten pennies each; running costs 60 a week), the **granary** (three weeks of bread) and the **square** (trust, 0 to 100, starting at 55).

**Losing**

- *Bankruptcy:* the strongbox is empty on two Sundays running.
- *Famine:* a quarter of residents go hungry three days running.
- *Run out of town:* trust below 15 on a Sunday, or losing the vote.

The first empty Sunday or hungry day brings a warning and its cause. Doing nothing loses because shocks compound and unanswered petitioners lose patience.

**The vote.** On the last Sunday the boat waits at the dock. Residents walk to *Keep*, by the courthouse, or *Boat*, by the water. Four step forward first, chosen for the largest ledgers, and each states one fact: "The window tax cost me nine crowns and my view of the harbour." A simple majority of those who turn up decides. Anyone asleep, at sea or ill misses it, possibly because of your own laws.

To win you need the vote, a solvent strongbox and a fed town.

It feels earned because every vote is five weeks of ledger with a face.

## 7. Making causes visible

**The cause card.** Three lines, with the camera on the actual event:

> **The law said** two loaves per person per day.
> **So Billy Crail** queued for nine households at a penny each.
> **Now** she has lent the constable four crowns.
> *PERFECTLY LEGAL*

The two stamps teach the game:

- **PERFECTLY LEGAL:** a loophole. Fix the *words*.
- **AGAINST THE LAW:** a crime. Fix the *enforcement*: penalty, wages, or trust.

**The gap.** The card opens the statute with the weak part circled. The engine finds it by testing which single change would have covered this action.

**The ink line.** Tap any oddity, such as a queue, and ink runs through the streets from law to person to result.

**The person.** Tap anyone: what they want, what they are doing and why, the law they are dodging, and how they would vote today. Unwitnessed crimes show as "Something is off. Nobody has said anything," until Sunday.

**Nothing is lost.** Sunday lists every dodge by name. The biggest one to three, by effect and by how well the player knows the person, get full cards.

## 8. Amending and repealing

The statute book is physical. Amendments go over the original in a second ink, old words struck through, so your thinking stays embarrassingly legible.

- **Amend:** starts from the circled gap. The cards then follow the *same person* to see what they do next. This is the central duel.
- **Repeal:** ends the rule at dawn on Monday, but not what people built around it. Hutches, loans and grudges remain, and worthless stock with daily upkeep gets dumped.

## 9. The ending

**The front page** of *The Nether Quay Intelligencer* fills one phone screen, ready to screenshot.

- **Headline** from the run's most consequential turn.
- **An engraving:** the real 3D moment, re-rendered as cross-hatched ink.
- **The lead story:** three sentences naming law, person, result.
- **The vote,** with the most surprising voter on each side.
- **Corrections:** what you meant, against what you wrote. "The magistrate's law on fish referred to 'households'. It should have referred to 'shame'."
- **Small ads:** real leftover stock. "CATS. Forty. Owner overextended. Apply O. Vane."

Inside: the statute book, crossings-out included, and *Where they are now*, one true line for each of the twelve. Tapping any claim replays its source event.

**Copy for a friend:**

> 38 WEDDINGS, ONE HADDOCK
> I limited fish to one per household. Thirty-five couples separated to get a second one.
> Kept in office, 148 to 39.
> Your turn, same town: [link]#town-4417

It is worth sending because it admits a specific, stupid mistake. The last button is "Try the same town again".

## 10. The ten-week term: the Opposition

Ten weeks, with winter in weeks 6 to 8 and an opponent the town chooses. After week 3, the highest-reach resident who would vote against you may *campaign*, a generic action that costs working hours and spreads their real grievance. It could be Dorrit. It is worse when it is Dorrit.

- **Week 5:** a vote of confidence. Losing doesn't end the term, but shows exactly who has left you.
- **Counterplay:** laws only. Fix the grievance, or lose to it.
- **Week 10:** you against a named person with a named reason.

## 11. Phone

- Portrait, one thumb. Town in the top 60%, paper in the bottom 40%. The paper rises with the keyboard, leaving a strip of living town above.
- Cards are swiped away. The camera frames the person above the card.
- Targets are at least 44 px. Named residents have distinct outlines, hats and walks.
- The run saves after every step. Sound is optional, reduced motion uses cuts, and everything also works by keyboard.

## 12. Signed-out players

They get the same game and still type freely: the page matches against the compiled library, then fills in amounts, groups, places and times locally. If confidence is low, Hester says "I have most of it" and opens the sentence-builder with those parts filled in. Nobody mentions signing in.

All writing comes from lines indexed by event type, trait and bond, filled from the log. Tested scheme shapes replace the live lawyer.

With live Claude, one call per law returns the reading and up to three schemes; one call when the player opens Sunday's report writes richer prose. If either is late or fails, the local version is used silently.

## 13. Three example runs

Written by hand from the rules above, not simulation output.

### Run A: "Magistrate Survives as Voters Sleep In" (first-timer, narrow win)

1. **Rats.** Amends: *only pay licensed ratcatchers.* Licences are free. Osric, who has never touched a rat, takes one, buys tails at one crown and sells at two. PERFECTLY LEGAL.
2. **Grain ship late.** *Two loaves each per day.* Billy queues for nine households. By Friday she has lent Constable Stamp four crowns, and he is notably relaxed about queues.
3. **Rents.** *Rents may not rise.* They don't. Every room now comes with a compulsory chair at nine crowns a week. Dorrit has three chairs and nowhere to stand. Sunniva stops speaking to her father.
4. **Sea wall.** *Everyone must work one day on it.* The rich hire Bram's dockers to go instead. The wall is superb. Nobody unloads the fish. The town can smell the achievement.
5. **Festival noise.** *No music after ten.* Mags obeys, and opens at four in the morning. Crispin rings the bell for the noon vote. Much of his congregation has just gone to bed.

**Vote:** Keep 71, Boat 58, asleep 71. Mags had never meant to help.

### Run B: "Town Dark, Broke; Rats Up" (bankrupt in week 4)

1. **Rats.** Repeals the bounty. Fenn's 140 rats now cost him money. On Tuesday night they become everyone's.
2. **Treasury low.** *One crown per window.* Windows are bricked up by Wednesday, and the lamplit town goes out street by street. Agnes Crail pays for hers and resents every pane.
3. **Smuggling.** With no windows there are no witnesses. *Ten crowns for reporting a smuggler.* The fine is three. Toby and Fenn report each other nightly and split the difference. The strongbox is empty on Sunday. Stamp isn't paid.
4. **Hungry gap.** Amends: *fine smugglers twenty crowns.* Now Toby pays Stamp five. Stamp had trusted you, at 68, until the wages stopped. AGAINST THE LAW, and a betrayal. Agnes, through the last window in the street, sees it and reports it, to Stamp.

**Second empty Sunday.** The boat. Hester carries your trunk. *Where they are now:* "F. Sallow has expanded."

### Run C: "38 Weddings, One Haddock" (thoughtful, signed out, on a phone)

1. **Rats.** Amends: *pay the ratcatcher five crowns for each day the granary has no rats.* The granary is spotless. Fenn has moved the rats into the bakery.
2. **Flour dear, and now nibbled.** Amends: *no rats in the granary or the bakery.* Fenn moves them to the nearest unlisted cellar, which is Osric's. Trust rises four points.
3. **Rents.** *No rent rise for anyone who keeps a cat.* Osric buys every cat on the island on Monday and hires them out at three crowns a week. The cats eat most of the rats. Fenn is paid for a clean granary he did nothing to clean.
4. **Fish scarce.** *One fish per household per day.* Mags and Toby, married nineteen years, register as two households for a second haddock. Thirty-four couples copy them. Each new household is a new tenancy, and so needs a cat. Osric raises the price of cats. Dorrit, offered smuggled fish at half price, declines: a loyalty card.
5. **Festival.** *A free supper for every couple who marry this week.* Thirty-eight couples do. Thirty-five were married to each other last month. Three had barely met, but had smelled the supper.

**Vote:** Keep 148, Boat 39, absent 13. The clerk votes Boat: "Thirty-eight certificates. By hand." She has a point.

## 14. Build needs, in order

1. Every event stores its actor, its causes, the relevant law and whether it was legal.
2. The best rejected option is logged, for loyalty and motive.
3. The gap test (section 7).
4. The director. Bot target: at least two turns involving named residents in 90% of first terms.
5. The vote, with 200 people physically choosing sides.

**Main risk:** with weak bonds, the twelve become labels on a spreadsheet. Test: after one term, can a fresh player name three and say what each did?
