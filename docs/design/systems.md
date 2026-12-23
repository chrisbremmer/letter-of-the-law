# Letter of the Law: the systems design

**The bet:** funny things happen because laws are machines with visible weak parts. The town surprises a careless player at once, and a clever one a step later.

All numbers are starting values for the bots to tune. Nothing here has been simulated yet.

## 1. Four rules that create the depth

**Every clause has a natural dodge.** Residents know no exploits by name. They look for a cheaper action the rule does not cover; each clause invites one kind.

| Clause | Its natural dodge |
|---|---|
| Who | Become someone else: marry, resign, register as a chapel |
| What is counted | Manufacture the count: breed it, split it, hand it in twice |
| Which good | Substitute a neighbouring good |
| How much | Shrink the unit, or split it among friends |
| Where | Move next door |
| When | Shift the hour |
| Exemption | Qualify for it, or rent someone who does |
| Enforcement | Risk it, when fine × chance of being caught is less than the gain |
| Expiry | Wait |

**Paper is cheap and gullible; eyes are costly and sleepy.** The constable's team has 60 watch-hours a week. Counting tails at the courthouse uses 4; patrolling a ban uses 15 to 30. Each new ban thins the others, so repealing is a real move.

**Laws ripen.** In its first week a law meets only instinctive, one-step dodges. From its second Monday, Thrupp the solicitor may sell a tested multi-step scheme against it. His lamp burns on Sunday night, with the law's number in his window. Expiry dates therefore matter.

**Laws touch.** If two rules share a good, place, hour or group, red thread joins them in the statute book. Threads warn; they do not predict:

- Curfew + bakers who start at three = no bread.
- "Every house needs a cat" + a catch limit = cats outbidding people for fish.
- Rent cap + rations *per household* = families splitting up on paper. "Household" is the most dangerous word in town.

## 2. The first minute

**0 to 15 seconds.** The replay of a real, fixed simulation run. A tap skips it.

- **0-3:** Dusk, lamps, harbour. Rats cross the granary roof. A pen writes: *"Two crowns for every rat's tail."*
- **3-6:** A cheerful queue at the courthouse. Coins, tails, a rising count.
- **6-11:** The camera slides through a cellar grating. Dorcas Pell is feeding sixty rats in neat hutches, with grain from the town granary.
- **11-13:** Empty treasury. The last magistrate is rowed out to sea, facing backwards.
- **13-15:** The pen drops into the player's hand. The clerk: *"They will do exactly what you write."*

**15 to 60 seconds.**

- **15-20:** The tavern roars at midnight. Windows light up one by one. Petition: *"We have not slept since Thursday."*
- **20-40:** A blank law and a cursor. Three half-sentences can be tapped and edited, such as *"No noise after..."*. The clerk reads it back; the player stamps it.
- **40-50:** The notice is nailed up and the afternoon rushes past. At ten, silence. The clerk: *"Well. That worked."*
- **50-60:** Four in the morning. Every tavern window blazes and the fiddler starts.

First visits use curated seeds that begin with noise. The last beat depends on the law: the whole week is simulated in the worker at the stamp, then played back, so the director can cut to the first consequence. If nobody dodged, it shows whom the law hurt or helped. It never invents a dodge.

## 3. A week, moment by moment (about 2.5 minutes)

1. **The knock (10 s).** The camera flies to the problem. A named resident explains it in two sentences. *Feeling: I can fix that.*
2. **The pen (30-60 s).** Type a law, amend one or repeal one. Rewording is free.
3. **The clerk's reading.** Four plain lines: **Who** it covers, **What I shall count**, **Where and when**, **Who checks** (with lanterns for watch-hours). Tap a line to change that clause. Red threads appear here. *Feeling: wait, "loaf" has no weight.*
4. **Ask Thrupp (optional, from week 2, 20 crowns).** He names the weakest clause, never the scheme. The engine finds it by testing the draft.
5. **The stamp.** A heavy thump and a bell. Laws begin at sunset, so Monday afternoon is a legal rush: hoarding before rations, evictions before rent caps.
6. **The week (45 s).** Seven days pass in the diorama. The director makes three close visits: the first person affected, the first dodger, and the moment it spreads. Tap anyone, hold to slow time, or skip.
7. **Sunday (20 s).** One chain of cause and effect, three changed gauges, and the week's best number: *"Tails paid for: 212. Fewer rats: 0."* *Feeling: laughter, then "right."*

## 4. Problems

Each problem grows if left alone. Seeds fix the order; earlier laws change the severity. The exploits are predictions of what generic actions should find, and each is a bot test.

| Problem and pressure | Tempting laws | Likely exploits |
|---|---|---|
| **Tavern noise:** lost sleep cuts work | Ban noise after ten; close the tavern | Open at four; move to a boat; sing in the exempt chapel |
| **Rats:** breed daily, eat grain | Tail bounty; compulsory cat | Breeding; one cat rented round for inspections |
| **Dear bread:** poor harvest | Price cap; ration; baker subsidy | Smaller loaves; sold rations; subsidised bread fed to goats |
| **Rents double:** few homes | Rent cap; tax on empty homes | Fee for the key; letting by shifts; one paid sleeper per house |
| **Thin shoals:** fish stocks fall | Catch limit per boat; closed season | A fleet of tiny boats; night landings |
| **Drunken fights** | Tax per mug; three-drink limit | Bigger mugs; teetotal friends as buyers |
| **Untaxed cargo** | Dock inspections; reward for informers | Unload at the cove; partners inform on each other and split it |
| **Goats in the market** | Fine owners; ban goats there | Disowned goats; goats one step outside the line |
| **Fever** | Sick pay; coughers stay home | Convenient coughs; a trade in certificates |
| **Fires** | Pay per fire put out; bucket at every door | Small, convenient fires; one travelling bucket |
| **Broken harbour wall:** storm due | Pay per stone; compulsory labour | Tiny stones; hired substitutes |
| **Burglary** | Curfew; reward for returned goods | Everyone becomes a "night worker"; friends lose and find the same candlestick |

## 5. Residents

About 200 people, each with a home, household, job, purse, larder, belongings, five needs (food, sleep, coin, company, pride) and links to kin, friends, rivals, employers and creditors. Four dials set temperament: **greed, nerve, scruple, cunning**.

Three times a day, each picks the best available action: need met + coin gained - effort - expected penalty - conscience, with seeded tie-breaks. Actions come from one catalogue of about 30 verbs:

- **Goods:** buy, sell, make, resize, bundle, store, lend, give, move, hand in, breed, release.
- **Work and life:** work, hire, open, close, fish, sleep, gather, steal.
- **Paper:** register, marry, resign, transfer, certify, inform.

**Dodges spread.** A resident considers an unusual action only if cunning enough to invent it, or after seeing it or hearing of it from a friend. So every dodge has an inventor and a route, and a clever player can watch the tavern to see tomorrow's loophole.

**Twelve recurring residents.** Homes, wealth and friends vary by seed; these positions do not. Nobody has private rules.

| Resident | Why they matter |
|---|---|
| **Nettie Quill**, clerk | Reads your laws back. Literal, loyal, faintly worried |
| **Ambrose Thrupp**, solicitor | Highest cunning; sells tested schemes. Never breaks a law |
| **Dorcas Pell**, chandler | A cellar, eight cousins and no shame. Often invents first |
| **Osk Marrow**, tavern keeper | Hub of the gossip network; can open at any hour |
| **Constable Ivo Stamp** | Honest, slow, asleep by two |
| **Marguerite Vane**, landlady | Owns 31 homes and is hurt that you mention it |
| **Hob Larkin**, baker | Everyone depends on his 3 a.m. start |
| **Tamsin Rook**, captain | Boats: another place, another hour, another jurisdiction |
| **Sister Aldith Crane**, chapel | Holds the bell and the best exemptions; will share for roof money |
| **Dr Edda Moss**, apothecary | Certifies anyone who coughs, at a fee, with regret |
| **Pim Tuttle**, 11, errand boy | Outside most laws written for "men", "workers" or "adults" |
| **Walter Bunn**, net-mender | Obeys every law exactly, however ruinous |

Walter is the town's conscience and best gauge. If even Walter breaks a law, the law is the problem.

## 6. Resources, trust, winning and losing

Three gauges, always visible:

- **Treasury**, in crowns. Starts at 600. Weekly taxes roughly cover wages, not generosity.
- **Food**, in days. Starts at 12.
- **Trust**, the share of residents who would keep you. Starts at 60%.

Trust belongs to individuals and moves for logged reasons: a hungry day (-6), a fine (-4), complying while a neighbour visibly dodges (-3), a problem easing (+5), a hated law repealed (+4). Town trust counts everyone above 50. Cheating is costly even with a full treasury: honest people feel like fools.

**Win:** finish the term with the treasury at zero or above, seven days of food and 50% trust.

**Lose at once:** a second Sunday in debt; 20 people unfed for three days; or trust below 25% on two Sundays running. The first such Sunday brings a town meeting, where residents read their reasons aloud. Finishing below any win mark means leaving quietly, on the scheduled ferry.

**First-term mercy:** one loan and one relief ship, each offered once and reported in the paper. Problems grow more slowly and Thrupp uses two-step schemes at most. Doing nothing should still lose.

Thoughtful players win by counting what they actually want, capping costs, adding expiry dates and keeping watch-hours spare.

## 7. Showing who dodged and how

Every resident decision is scored again with each relevant law removed. If the choice changes, that law caused it. The event log stores actor, action, law, clause, the choice they would have made, gain, and whom they learned it from. The label is then mechanical:

- **Obeyed:** legal, and helped the problem's measure.
- **Dodged:** legal, and gained or avoided cost without helping.
- **Suffered:** legal, paid the cost, helped nothing. Usually Walter.
- **Broke:** illegal, whether caught or not.

The player sees this in four places:

1. **In town:** dodgers carry a small wax seal in the law's colour. Hutches and moved barrels are real objects.
2. **On a person:** *"Dodging Law 2 by selling smaller loaves. Up 14 crowns. Learned it from: nobody. Proud of it."*
3. **Follow the thread:** law, clause, inventor, spread and cost as five short replayed shots.
4. **On Sunday:** that chain in one sentence, with **Meant** beside **Counted**.

Every loss follows the largest harmful thread back to the player's exact words.

## 8. Amending and repealing

Amending reopens the player's sentence and the four lines. Changed clauses glow; unchanged ones keep their known dodges and ripeness. It uses the week's one act, so every repair leaves a new problem waiting.

Nothing is retroactive. End the rat bounty and Dorcas owns sixty rats worth nothing that eat every day. Releasing them is simply her cheapest action. Repeal frees watch-hours and pleases those harmed, but annoys anyone who paid for a licence. Clever players taper: lower a bounty first, then repeal.

## 9. The newspaper

*The Pennywrack Packet* is one portrait page, sized for a single phone screenshot:

- A **headline** from the run's widest gap between Meant and Counted.
- A **photograph** of that moment, rendered from the player's own town.
- The **lead story**: law, inventor, spread, bill.
- **Quotes** chosen by residents' logged gains and grievances.
- **Classifieds** that are secretly evidence: *"Rats, 43. Good homes only. Apply D. Pell, cellar door."*
- **"What Walter Did"**: the price of perfect obedience.

Behind it, the statute book prints each law with the player's wording, its dodgers and a margin note from the clerk. Tapping any claim shows its event.

"Copy" gives the headline, a two-line summary, three numbers (loopholes found, best profit from your laws, final trust) and the town code. It is worth sending because it quotes *your* sentence and names who beat it. A friend opens `#town-1042`, or types the code, and ruins the same town differently.

## 10. The ten-week term

Unlocked by finishing any first term. There are no new screens, only consequences:

- **Weeks 1-3:** single problems, faster growth.
- **Weeks 4-6:** autumn becomes winter; food and fuel tighten. Thrupp chains three steps across threaded laws.
- **Weeks 7-9:** two problems arrive together, still with one act. Landlords, boat owners, the tavern and the chapel petition as blocs, formed from shared losses.
- **Week 10:** a levy to the mainland falls due, announced from week 1.

The hard question becomes which old law to remove.

## 11. Phone

Portrait first. The town fills the top 60%; the lower sheet holds one thing at a time: petition, pen, reading or Sunday card. Gauges sit in one top strip. The keyboard never covers the text field or the clerk's reading. Suggested openings scroll above it. Tap a person for their card; drag to pan; pinch to zoom. The stamp sits within thumb reach. Nothing needs hover. Threads become a list: *"Touches Law 2: fish."* On wide screens the sheet becomes an open statute book.

## 12. Without live Claude

The simulation, one-step dodges, threads, Thrupp's verdict, causes and win rules are local and identical. Three parts have substitutes:

- **Understanding:** the compiled law library and local parser. If unsure, the clerk offers two readings, then the four lines as tappable blanks. *"I can enforce this much of it"* is always honest.
- **Schemes:** a bounded search joins two or three legal actions and keeps those that pay. Live Claude adds stranger proposals, which pass the same test.
- **Writing:** stock lines selected and filled from the log.

Live play uses one call for the law and one at week's end, which writes the page and proposes schemes for ripe laws. A save is the seed, laws and accepted schemes, so reloads and replays are exact.

## 13. Three example runs

Hand-written illustrations, not simulator output. Each becomes a test: do these laws produce something equally good?

### Town 1042, the reasonable magistrate: loses

1. **Noise.** *"No noise in the tavern after ten."* Osk rows the barrels to Rook's boat. Sound carries beautifully over water. Constable Stamp spends six nights guarding an empty tavern.
2. **Bread.** *"A loaf may not cost more than three crowns."* It does not. By Friday it fits in a waistcoat pocket. Larkin reports record loaf sales.
3. **Rats.** *"Every household must keep a cat."* Pim rents out one cat, collected after each inspection. It satisfies the law in 23 homes and is too tired to catch anything.
4. **Fish.** *"No boat may land more than twenty baskets."* Rook registers every dinghy she can find. Catch unchanged; harbour full.
5. **Rents** double, but the player repairs bread: *"A loaf must weigh a pound."* At three crowns that loses money, so Larkin stops baking. Walter Bunn queues all week, as the notice instructs.

**Four days of food; leaves by ferry.** Headline: **TOWN HAS FORTY BOATS, ONE CAT, NO BREAD.**

### Town 1042, a friend with the same code: wins

1. **Noise.** *"Nobody may sell ale anywhere on the island from ten at night until eight. Ends in three weeks."* Osk gives ale away and sells the chairs. Few pay; most people sleep.
2. **Bread.** *"Pay bakers a crown per ten pounds sold to residents, at most five pounds each a week. Ends in three weeks."* Larkin bakes. Dorcas buys unused allowances and feeds a goat extremely well. The cap limits the damage.
3. **Rats.** *"Two crowns a tail, for the first hundred tails, this week only."* It works. Dorcas, who had just finished the hutches, releases thirty unprofitable rats on Sunday. The player foresaw the breeding, but not the eviction.
4. **Fish.** *"Twenty baskets a boat, forty an owner."* Rook sells three boats to Pim for a crown each, and rents them back.
5. **Rents** double. The player amends fish instead: *"...counting every boat an owner sells, rents or crews."* The shoals recover. Tenants grumble; trust ends at 58%.

**Solvent, nine days of food.** Headline: **BOY, 11, RETIRES FROM SHIPPING.**

### Town 2207, the chaos player: run out of town

1. **Goats.** *"Goats are banned from the market."* They now stand on the courthouse steps, one pace outside. Petitioners must queue behind them.
2. **Burglary.** *"Ten crowns to anyone who returns lost or stolen goods."* Dorcas loses a candlestick. A cousin finds it. She loses it eight more times, to eight cousins, and calls it a difficult week.
3. **Drunken fights.** *"Everyone must be happy."* The clerk: *"I cannot inspect the inside of a person. I can require an hour of music at the tavern each night."* Stamped. Attendance is counted at the front door, so a second queue forms at the back. Osk has his best week. The baker, awake for the fiddler, oversleeps. Trust: 22%. Town meeting.
4. **Fever.** *"Anyone who coughs must stay at home."* Everyone with a job they dislike coughs. So, sincerely, does Constable Stamp. With no watch, the only person still attending compulsory music is Walter Bunn. Trust: 19%.

**Rowed out in week four; no law was repealed.** Headline: **MAGISTRATE GONE. MANDATORY FUN CONTINUES.**
