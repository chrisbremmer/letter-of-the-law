# Letter of the Law: the comedy-led design

**Port Verbatim, population 203.** You write the law. The town does what it says.

**The promise:** after every week, the player can finish the sentence "So I made a law that said ___, and then *this one woman* ___."

## 1. How the comedy works

1. **The law sets up the joke and the town delivers it.**
2. **People, not crowds.** "Rat numbers rose" is a statistic. "Nessa Crake is feeding rats with a spoon" is a story.
3. **Three beats.** Someone clever finds the gap, a neighbour copies it, then someone respectable is caught doing it. Copying between friends produces this order.
4. **Nothing is undone.** Rats, bricks, bathtubs and grudges outlive the law that made them.
5. **Everyone keeps a straight face.** Captions are short, exact and polite. No exclamation marks, puns, comedy sound effects or explaining the joke.

**The director.** The simulation is deterministic, so the worker computes the whole week on enactment and the page plays it back. The camera therefore knows the week's three best incidents and arrives early, ranking them by gain, closeness to the law's wording, the culprit's respectability, links to earlier weeks and novelty. It chooses what to *show*, never what *happens*. With no dodge, it shows the law's oddest honest effect.

## 2. The opening

A recorded run of the real engine, so it is true.

| Seconds | On screen |
|---|---|
| 0–3 | Golden hour, harbour, gulls. A notice is nailed up: **TWO SHILLINGS FOR EVERY DEAD RAT.** |
| 3–6 | A tidy queue at the courthouse, everyone holding a rat. The tally flips: 6, 41, 188. |
| 6–10 | Night. One lit window. Inside are hutches, floor to ceiling. Nessa Crake is feeding the rats with a spoon. |
| 10–13 | Morning. She is first in the queue, with a wheelbarrow. Caption: *The law was a complete success.* |
| 13–15 | The old magistrate rows quietly out to sea. A pen lands on your desk. *You are the new magistrate.* |

Any tap skips to the pen.

**To 60 seconds.** The bounty is *still in force*, so week 1 is the mess you just watched. The desk says: "This law costs us 40 shillings a day. Change it, scrap it, or write another." The cursor is in the paper. By 35 seconds the player has typed something like "stop paying for rats". The clerk answers instantly (week 1 always uses local matching). Stamp. By 50 seconds Nessa, whose rats are now worthless and still hungry, opens the hutches. It is the player's own fault, inside a minute, and it taught repeal without a tutorial.

## 3. The week, moment by moment (2 to 3 minutes)

1. **Petition, 15 s.** The camera drops to the trouble. One resident with a stake speaks, in under 35 words.
2. **Suggestions.** Three residents each offer a tappable law that would suit *them*. Nessa always favours a larger bounty. Sharp players learn to ask who is asking.
3. **Write, 30 s.** Pen scratch, paper, the town moving behind.
4. **How the clerk read it, 10 s.** Mr Tench restates the law as who, what, where, when and penalty. Each part is underlined and tappable. He adds one true observation about its edges: *"This covers taverns. It does not cover anything else. I merely mention it."* Then **Reword** or **Enact**. Enact is a brass stamp: thunk, pigeons leave.
5. **Station the constable, 5 s, optional.** Tap one person, building or hour for Wilf to watch. It changes his real patrol, and doubles as a bet on who will cheat.
6. **The week runs, 50 s.** When a dodge pays, an inked **raised eyebrow** appears over the culprit with one woodblock knock. Tapping it slows time and opens the case card (section 7). Up to three incidents get a camera move, a one-second hold, then the caption.
7. **Reckoning, 15 s.** Three lines: *What you wrote. What you got. Who did best out of it.* Then coin, bread, trust and one headline.

## 4. The people

### One model for all 203

- **Life:** home, job, skills, money, belongings, friends, rivals, debts.
- **Needs:** food, rest, company, standing.
- **Temperament, 0 to 1:** greed, nerve, cleverness, respect for law, spite.
- **One attachment** they give up last: a goat, a good name.

Twice a day each resident picks the best available action: gain and need, minus effort, shame and expected penalty. Clever residents plan two or three steps ahead. Others copy a friend's profitable trick, and the log records who taught whom.

Belongings carry plain properties (floats, holds a person, loud, edible, size, price). Laws match on properties, so a bathtub can be a boat because it floats and holds a person.

### Fourteen generic dodges

*Breed or make* the rewarded thing. *Retime. Relocate. Split. Resize. Swap* to an uncovered kind. *Bundle* a fee with a capped price. *Front:* pay someone exempt or poor to do it. *Pass along* one item to satisfy many inspections. *Go round:* trade in a circle. *Qualify* for the exemption. *Collude* on rewards. *Discard* the taxed thing. *Pay the fine* as a fee.

### The twelve

Same code, hand-set values. An unnamed resident who starts a craze joins the recurring cast for that run.

| Resident | Values that make them funny |
|---|---|
| **Nessa Crake**, rat catcher | Clever, greedy, good with animals. Professionally opposed to a solution. |
| **Odo Pell**, baker | Attached to his bread. Obeys price laws, sorrowfully, by altering the loaf. |
| **Dorcas Tull**, owns nine houses | Highest standing, high greed. Never breaks a law; has never needed to. |
| **Ivo Sard**, harbourmaster | Owns boats, no shame. Regards "land" and "sea" as matters of opinion. |
| **Magda Quist**, keeps the Drowned Clerk tavern | High nerve. Will open at any hour not specifically forbidden. |
| **Rev. Tobit Lusk**, vicar | Respectable, broke, extremely loud bells. |
| **Wilf Garrow**, constable | Respect for law: 1.0. Fines everyone, including himself. |
| **Ruth Garrow**, 81, his mother | Cleverest person in town. Buys whatever is about to be compulsory. |
| **Hector Plumb**, retired surveyor | Obeys everything, exactly, at ruinous cost. The town's safety test. |
| **Lettice Dray**, goatherd | Attached to all forty goats. Will move them anywhere except away. |
| **Jory Bick**, 19, odd jobs | Poor, obliging, in love. His name ends up on every document. |
| **Ottilie Marsh**, lawyer | Sells tested schemes for a fee. Never her own idea, she says. |

Wilf's enforcement is itself simulated: his whistle is a loud noise, so a noise ban catches him.

## 5. Weekly problems

Chosen from the town's state and seed, favouring problems where two or more named residents have a stake. The right-hand column is a prediction, not a script. Bots must confirm it.

| Problem | Tempting law | Likely exploit |
|---|---|---|
| **Inherited rat bounty** | Scrap it / pay per tail | Stock released / tails taken, rats kept for breeding |
| **Bread is dear** | Cap the price of a loaf | Tiny loaves; "cake"; loaf sold only with a fish |
| **Rents double** | Cap rent | Rent 5s, compulsory doorknob hire 6s; rooms split in two |
| **Empty houses** | Tax houses nobody sleeps in | Jory sleeps in seven, one night each |
| **Festival nobody can sleep through** | No noise after ten | Tavern opens at 4 am; party moves to a boat; vicar's bells fined |
| **Market thieves** | Reward for reporting one | Friends rob each other by appointment |
| **Fish running out** | Limit per boat | Bathtubs go to sea |
| **Fire risk** | A bucket at every door | One bucket travels a house ahead of the constable |
| **Goats in the gardens** | Fine goats in the street | Goats on the roofs |
| **Not enough work done** | Everyone must have a job | Neighbours employ each other to watch each other |
| **The young are leaving** | Grant for every wedding | Marry, part, remarry by Thursday |
| **Brandy smuggling** | Duty per barrel | One barrel the size of a cottage |
| **Treasury nearly empty** | Tax chimneys | Chimneys come down; supper is cold |

A good law exists for each. Its reward is watching Nessa try four things and fail.

## 6. Coin, bread, trust

Three meters, always visible. Bots tune the figures.

- **Coin:** starts at 600s. Bounties, grants and wages out; taxes, duties and fines in.
- **Bread:** days of food, starts at 9. Rats, weather, prices and idle bakers move it.
- **Trust:** 0 to 100, starts at 55. The average of 203 private opinions, each formed by what happened to *that person*: hunger, fines, cold, a rival getting away with it. Tap it to hear the angriest and happiest say why.

**Losing.** *Bankruptcy:* below zero at two week-ends running. *Famine:* three days without bread. *Run out of town:* trust below 15 at a week's end. The crowd escorts you to the same rowing boat from the opening.

**Winning.** Finish with coin at zero or more, three days of bread and trust of 40. Verdicts, best first: *Missed*, *Tolerated*, *Survived*.

**First-term mercy.** Trust falls at most 15 a week. Once, if coin runs out, the richest resident offers a loan in return for exemption from one law. Accepting is usually the funniest mistake available.

Ignored problems worsen weekly, so doing nothing loses. Ridicule costs little trust; unfairness costs a lot.

## 7. Making causes visible

**The case card** always has the same five lines:

> **WHO** Magda Quist, tavern keeper  
> **YOUR WORDS** "No noise after **ten at night**"  
> **HOW** Closed at ten. Opened at four in the morning.  
> **GAINED** 31 shillings  
> **WHO PAID** Everyone on Hook Street, in sleep. Hector Plumb, twice.  

- **Red pencil.** On the law itself, the words that let them through are ringed. Tapping the ring starts an amendment there.
- **Thread.** Red thread crosses the town from notice to culprit to copycats to victims.
- **Marks on the town.** Roof goats and tub fleets remain; tapping one names its law.
- **The ledger.** Any meter opens into named causes: "Coin −280: 140 tails, Nessa Crake."

Every line comes from logged events. An untraceable cause is never claimed.

## 8. Amending and repealing

One act each week: new law, amendment or repeal.

- **Amend:** edit your own sentence. Old words stay visible, struck through. The clerk lists what changed.
- **Repeal:** a red stamp. First the clerk states who depends on it: *"Eleven people now make their living from this law. One of them has hutches."*
- **Aftermath:** those who invested lose out and act on it. Stock is dumped, prices swing, opinions sour. New exemptions are new things to qualify for.

Repairing an old law leaves the new petition unanswered. That is the central choice.

## 9. The ending

*The Verbatim Echo* rolls off the press, filling the screen.

- **Headline and photograph:** the run's best incident, captured from this town, in newsprint dots.
- **Lead story:** cause and effect, every name and figure from the event log.
- **Corrections:** "The *Echo* described the bread as small. It has asked us to say it was legal."
- **Classifieds,** from leftover belongings: "FOR SALE. 340 rats, some answering to names. N. Crake."
- **Statute book:** every law, crossings-out included, with its chief beneficiary.

**Why send it:** it is short, specific, true, and the sender is to blame. Copied text:

> **CONSTABLE HIRED TO BREAK SILENCE HE ENFORCES**  
> I governed Port Verbatim for 5 weeks. 140 rats lost their tails. I was Tolerated.  
> Same town, your turn: [link]#town-1234

The front page fits a phone screenshot without cropping. Buttons: **Copy**, **Same town again**, **New town**, **Full term**, **How Claude built this**.

## 10. The ten-week term

- **Different inheritance.** The town code picks one of six old laws to start with, not always rats.
- **Consequences become petitions.** Too many goats makes goats the problem.
- **Week 4: Ottilie opens her office.** Schemes now combine two laws.
- **Week 7: the mainland inspector.** For one day every law on the book is fully enforced.
- **Week 10: two problems, one law.**
- No mercy rules.

## 11. Phone and keyboard

Portrait first. The town fills the top 60%; a paper sheet holds everything else at thumb height. With the keyboard open, only a one-line petition, the paper and **Read it to the clerk** remain. Incidents also appear as faces in an edge tray, so nobody taps a tiny moving person. Targets are at least 48 px. Case cards rise from below, leaving the culprit in view. Tab moves between incidents, Enter opens, Escape closes. Reduced motion replaces camera moves with cuts.

## 12. Without live Claude

The same simulation, dodges, cards and newspaper, with no sign that anything is missing.

- Typed laws match the built-in library; the local parser fills in amounts, places, times and groups.
- If nothing fits well, Mr Tench says: *"I cannot enforce that. I could enforce this,"* and offers his nearest reading and a fill-in form.
- Ottilie's schemes come from an engine search over the generic dodges. (Live ones arrive with the clerk's reading, so the engine can test them before the week is computed.)
- Writing comes from a large stock keyed to dodge, person and history, never repeating a line within a run.

From week 2, a player may let the clerk consult Claude, told once that it uses their allowance. While waiting, he sharpens a quill, opens a larger book and sighs. The town carries on.

## 13. Three runs

Hand-written targets, not simulator output. Each uses only generic dodges or plain model effects.

### A. Five weeks, won: "Constable hired to break silence he enforces"

1. **Rats.** *"Pay only for tails, so we can count them."* Nessa hands in 140 tails. The rats, otherwise in good health, go back to breeding. Coin −280.
2. **Bread is dear.** *"No loaf may cost more than 2 shillings."* Odo's loaf now fits in a waistcoat pocket. Hector, buying supper lawfully, needs eleven.
3. **Festival.** *"No noise after ten at night."* Magda closes at ten and opens at four. Wilf whistles at a late fiddler. The whistle is louder than the fiddle. He fines himself 3s and issues a receipt.
4. **Rents are doubling,** but the player amends instead: *"No noise from ten until seven, except the constable."* Magda hires the constable to play the fiddle. It is legal, it pays, and he knows one tune.
5. **Rents again.** *"No rent above 5 shillings."* Dorcas charges 5 exactly, plus 6 for hire of the doorknob. Tenants carry their doorknobs to court.

Coin 45, bread 4 days, trust 47. **Tolerated.** Classified: "Fiddle lessons. One tune. Apply to the constable."

### B. Five weeks, lost: "Magistrate leaves by sea, assisted"

1. **Rats.** *"Stop the bounty."* Nessa opens sixty hutches. Four hundred rats stroll to the granary. Bread 9 days to 5.
2. **The young are leaving.** *"Pay 10 shillings to every couple who marry."* By Friday there have been 31 weddings among 12 couples. Jory has had four wives, all still friends. The vicar charges 2s a ceremony and has bought a hat. Coin −310.
3. **Amended:** *"Only people who have never been married."* This turns out to include Ruth Garrow, 81. Wilf, her son, witnesses the certificate without comment. The groom is Hector, who understood the notice to be an instruction.
4. **Coin is nearly gone.** *"Every house with a chimney pays 3 shillings."* Seventy-one chimneys come down overnight. Ruth buys the bricks. Nobody can cook, so everyone needs Odo, and bread doubles.
5. *"Every house must have a chimney."* Ruth sells the bricks back at four times the price. Trust 12.

**Run out of town.** Two hundred people walk you to the rowing boat. Someone has packed lunch, and charges for it.

### C. Ten weeks, just won: "Same two shillings employs twenty-three"

1. **Inherited:** a bucket at every door. *"Fine any house without one 5 shillings."* There are 40 buckets and 88 houses. The buckets travel one door ahead of Wilf, who commends the street.
2. **Fish.** *"No boat may land more than 20 fish."* The fleet grows from 9 to 41. Thirty-two are bathtubs.
3. **Amended:** *"A boat must be over eight feet long."* Ivo nails two bathtubs together.
4. **Goats.** *"No goats in the street."* Lettice puts all forty on the roofs. Dorcas, who owns the roofs, begins charging them rent.
5. **Leaks,** from hooves. *"Landlords must mend their roofs."* On Ottilie's advice, Dorcas sells her four worst houses to Jory for a shilling. He is delighted, then it rains.
6. **Thieves.** *"5 shillings for reporting a thief."* Nessa and Magda steal the same hat from each other fourteen times.
7. **The inspector calls.** The player repeals the reward, too late to look tidy: 163 of 203 residents are in breach of something. Fines save the treasury. Trust falls to 31.
8. **Idleness.** *"Everyone must have a job."* Ivo employs Jory. Jory's job is employing Ivo.
9. **Amended:** *"A job must pay 2 shillings a day."* One pair of shillings leaves the harbour at dawn, pays 23 people in turn, and is home by dusk.
10. **Empty treasury and hungry workers.** *"Tax every wage sixpence, and spend it on bread."* By the second employer, the two shillings are no longer two shillings. The ring collapses, honest wages feed the town, and for once the loophole was the player's.

Coin 12, bread 3 days, trust 41. **Survived.**

## 14. Proof it is funny

- **Retell test:** after each playtest, ask what happened. Pass if the tester names a person, a law and a dodge.
- **Bots:** at least 80% of careless weeks contain a named, profitable dodge; no dodge family leads more than a fifth of headlines.

**Main risk:** residents who optimise dully. The remedy is richer belongings and stronger attachments, never scripted jokes.
