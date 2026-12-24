# Letter of the Law: the design

**You write the law. The town does what it says.** Every week the player can finish this sentence: "I made a law that said ___, and then *this one person* ___."

This file overrides `docs/design/`. `docs/art/final/STYLE.md` rules the look, `docs/writing/VOICE.md` the words, and `lab/clerk/` the rules (version 2).

1. **One thing to look at, one thing to tap.** Picture, then face, then at most 12 words.
2. **Nothing changes without a visible source.** Every number opens into named causes.
3. **The camera chooses what to show, never what happens.**

## 1. Settled facts

|Question| Answer|
|---|---|
|Place| Port Verbatim, 203 residents, all simulated. **The same people, names, trades and clothes in every town;** the code varies temper, homes, ties and money|
|Clerk, paper, tavern| Mr Tench, *The Verbatim Echo*, The Loophole|
|Money| One engine coin is **sixpence**. Show shillings: "2s 6d", "800s". A loaf is about 2s.|
|Typed money| "Coins", "pounds", "$" and bare numbers mean shillings. Pence round up to sixpence. The clerk says so.|
|Trust| Win at **40**. Lose **below 25 on two Sundays running**; the first is a warning. Script lines saying 15 mean 25.|
|Streets| Quay: Cod Row (16 homes), Net Lane (12). Market: Hook Street (19), Well Lane (9). Hill: Bell Street (19), Chapel Rise (9). 84 homes, numbered along the street.|
|Buildings| 31 modelled houses, up to three households each. Two are new, on Net Lane and Well Lane; so are the church, the lock-up and the boundary stone. Every firm has its own door. `CONTRACTS.md` 4.5 has the table.|
|Outside the law| Past the **boundary stone**, stage left by the windmill|
|Animals| Rats, cats, hens, pigs, and geese, who live here (section 10). No goats.|

**The constable, Wilf Garrow, is a real resident** with a house on Well Lane, a purse, a mother and a walk you can watch. He works 8 of the 12 two-hour blocks. Each Monday his beat moves to the *newest* law's places and hours; older laws get what is left. His chance of catching an open breach is 0.9 in his street, 0.4 in the same part of town, 0.15 elsewhere and 0.05 asleep, scaled so the weekly average stays at today's 0.4.

## 2. The opening: 15 seconds

A recording of the real engine. **The prologue** is one fixed seed: a calm week, then two weeks of rats under a bounty of 2s each.

**It needs its own figures.** With the full plague of 1,400 rats, today's engine empties the chest on the first morning, goes bankrupt, and hardly anyone breeds. With a chest of 1,400s, 200 loose rats and no credit, ten test towns out of ten ended with 14 to 128 shillings left, 16 to 33 breeders, and Trust at 59 or 60. That is the film. It was tried without the named cast: repeat it with them, then search seeds until Nessa Crake breeds first.

**At the pen the books are ruled off.** The new magistrate's chest holds 800s, the store holds bread for five days, and nothing the old one did counts towards losing.

The painted curtain, bearing the title, is the loading screen. No menu.

|Seconds| Shot| On stage|
|---|---|---|
|0–2.5| Gallery, slow push, golden day| A notice is nailed up in the foreground: **engraved rat, arrow, two coins**. "Two shillings for every rat."|
|2.5–5.5| Front row, Granary| A tidy queue, everyone holding a rat by the tail. Mr Tench pays. A counter flips through the logged totals.|
|5.5–9.5| Night, push in on the dark arch under Hook Street| The arch front swings open like a stage flat. Hutches to the ceiling. Nessa feeds rats with a spoon. Two become six become a wall.|
|9.5–12| Morning, Stalls| Nessa is first in the queue with a pram of rats. The town chest is tipped up; one coin rolls out. *The law was a complete success.*|
|12–15| Quay, low| The old magistrate is rowed out to sea in his wig, facing us. His pen drops, huge, on to blank paper.|

Any tap skips to second 15 and unlocks sound; until then it plays silently. Returning players go straight to Monday.

## 3. The first 60 seconds, for someone who reads nothing

The bounty is still in force. The new magistrate brings 800s. This week's tickets all *replace* the old law.

|Seconds| What happens|
|---|---|
|15–18| The notice slides up as a sheet. Behind it the arch stays lit, with Nessa at work.|
|18–25| Three picture tickets are pinned below: **rat, coin crossed out**; **rat, one coin**; **house with a cat**. The cursor sits in the paper.|
|5 s idle| The first ticket lifts, as if in a draught.|
|12 s idle| The pen writes the first ticket in by itself. One tap is now enough.|
|On a tap| The words ink themselves in, and the clerk's reading appears as pictures.|
|Seal| Thump, dust, pigeons. The camera is already moving.|
|+2| Monday, daybreak. The arch opens.|
|+4 to +12| Rats walk out in single file, past Wilf, up the stairs. More doors open. A counter flips. (Repeal made 28 to 45 people let theirs go.)|
|+12| The card: Nessa, a rat, a crossed-out coin. *You stopped paying. Nessa Crake stopped keeping them.*|

The first funny consequence lands within 45 seconds. The other two tickets need openings of their own. Halving the bounty frees no rats: breeding still pays, so the card is Nessa, carrying on for a shilling. The cat ticket also ends the bounty, so the rats walk out first.

**Test:** each ticket, and each of the 50 likeliest typed answers, gives a named consequence within 15 seconds of the seal. Tune the seed, never the outcome.

## 4. The week: about 2 minutes 20

The worker simulates the week at the seal; the page plays it back, so the camera can arrive early.

1. **Monday, the problem (10 s).** The camera flies to the trouble. The petitioner is whoever it hurts most, ideally someone we know. One line.
2. **Writing (30–60 s).** One box takes a law, a change, a repeal or a wish. Tapping a law in the **statute book** changes or scraps it. Or a quiet link, *Leave it alone*. **One sheet a week:** one law, one change, or one of each. A second law waits in the box until Monday.
3. **The clerk's reading (10 s).** The rule largest, your words small above it, then Who, Does, Where, When, Fine, Ends. His guesses are dotted underneath: *"You gave no fine. I have put six shillings."* Then **Left out**, and **Not covered**, one red line stating a gap in the words. He never predicts a trick.
4. **Sealing (3 s).** The crier reads the law and the notice goes up on real walls.
5. **The week plays (45–60 s).** Up to three stops. Drag to look, tap anyone, hold to go faster.
6. **The discovery.** The clock slows, the music tiptoes, and the camera finds the first person round the law *before* they do it. Then the case card lands. Days are skipped at the speed of clockwork, but never more than one nightfall at a time; the day ribbon shows the rest.
7. **Sunday, the reckoning (15 s).** Three lines: **What you wrote. What you got. Who did best out of it.** Tap a counter for its three biggest causes: a name, a law or a plain reason, whichever the log can prove. Hunger has several fathers, so Bread shows food made, landed, eaten by rats and spoiled.
8. **Mend or move on.** Next Monday, if somebody got round a law, the first ticket is *Mend it*: your own sentence with the guilty word in red. But a new problem is waiting, and there is one sheet.

**Hunger** never shares a card or page with a joke. If over 1 person in 20 missed supper on any night, the whole week is told plainly.

## 5. Typing a law

Mr Tench is a helper, not a judge. He says what he cannot do, once, then what he can. **No sheet comes back without a law to seal.**

**The promise.** Tap one is always **Read it to the clerk**. By tap two, the sheet holds a law its author would accept. No Claude is needed.

|He finds| After tap one| Tap two, if wanted|
|---|---|---|
|A law| The reading, seal live| *Not what I meant*: up to three **Did you mean** tickets, the builder beneath|
|Most of a law| The nearest law, seal live. Dropped words go under **Left out**.| The same|
|A wish| One remark, two or three tickets| A ticket becomes the reading|
|A change| The old law, marked up, seal live| Spare a law he should not have touched|
|Nothing he can do| One remark, then tickets about something they named, or else the builder, holding a law for this week| A ticket|

The local reader can be sure and wrong, so every reading is shown. Typed words are never lost.

### Vague wishes

|Typed| Mr Tench| Tickets|
|---|---|---|
|"be nice to each other"| "I cannot inspect kindness. I can inspect loaves."| *A shilling for every meal given.* *No one may turn out a tenant.* *No one may insult anyone.*|
|"make it stop raining"| "The weather has not acknowledged my letters. I can arrange things underneath it."| *The market shuts in the evening.* *A bucket in each house.*|

For a wish or a nearest reading, the notice on the wall shows both lines, and so does the paper:

> **BE NICE TO EACH OTHER**
> *to wit: the town pays one shilling for every meal given*

- Tickets differ in kind, not amount. One touching this week's problem comes first. None is marked best.
- **An offer keeps the thing they named.** Today, "do something about the geese" gets a law about rats.
- Each says what it leaves out: *"It does not ask why it was given."*
- One that pays says what the chest could cover ("800 meals") and ends after a week, unless changed.
- Each needs a named consequence in 3 of 4 test towns.

I tried that shilling a meal in four calm towns. In all four, friends passed food back and forth, over 7,000 loaves in one town's second week, and the chest fell from about 900s to under 35s in two weeks. Banning evictions and paying the poor did nothing visible: replace those.

### What else he can read

- **Changes from today:** "halve the rents". He prints the sum: *from 12 shillings to 6*. It is fixed on the day of the seal, and never halves again.
- **Rewards in kind:** "a free pint for every rat".
- **People** drunk, in debt, on duty or out of work; **exceptions** by goods; **repeat offences**; **wages owed**; **who receives** a fine, gift or stray.
- **Habits:** "walk on the left". Up to eight words, shown, never interpreted. Those who comply perform a small formal flourish. *"I can count who does it. I cannot make it change anything else."*
- **Things the town lacks:** *"There are no horses in Port Verbatim. I expect full compliance."* Beside it, the same law for geese.

**He offers only what the engine can run,** checked by `needs(rule)`. Until ale can be paid out: *"I cannot hand out ale. I have put a shilling."*

### Changing the book by typing

|Typed| What he does|
|---|---|
|"cancel the law about the geese"| Strikes out that clause; the rest stands|
|"make it one shilling"| Changes the newest law|
|"not on the docks"| Adds an exception|
|"no curfew this week"| Sets the law aside for a week|
|"repeal everything"| Lists every law, each with a tap to spare it|

- He names what he found and who lives off it: *"I will strike out one law about geese. What people did under it stays done."* They keep the rats, buckets and grudges.
- Old words stay, struck through, new ones inked above. Changes start on Monday at daybreak.
- A law set aside keeps its licences and its place in the book. A struck-out law stays there, crossed through.
- **A new law on the same act and thing changes the old one.** He says so; *Keep both* is one tap away. Laws that cannot both be obeyed may both stand: *"I can fine for either."*
- No match: he says so and shows the book as tickets.

### The builder, tickets and defaults

**The sentence-builder** is one large sentence of tappable words, always a valid law:

> **[Bakers] [may not] [sell] [cake] [in the market] [after noon]. Fine: [10 shillings].**

A slot opens a tray of picture tiles, showing only what the engine can run. A slot made impossible by another moves to its nearest legal value and blinks red.

**The reading is generated from the rule the engine will run**, after translation, never by a model or the reader. Anything lost goes under Left out.

**Defaults, always stated:** fine six shillings; the whole town, to the boundary stone; two-hour blocks, so odd hours widen; "after ten" ends at midnight, "because the day does"; no end date.

**Pocket book:** first check each problem's 50 likeliest wordings, mapped by hand to tested rules.

**Tickets.** Each problem has three ready-made laws, signed by a resident who wants them. Sharp players ask who is asking.

## 6. Live Claude, as an upgrade

- **Never in week one.** Never mentioned if it is absent or refused.
- From week two, if `claude-bridge.js` is ready, one italic link sits under the reading: *Let Mr Tench consult Claude. It uses your own allowance.* It stays on until switched off.
- The local reading can be sealed at any moment. Mr Tench fetches a larger book and sighs. At 12 seconds the link becomes *Use the clerk's own book*.
- Claude's answer never replaces the sheet under a thumb. It arrives as a slip, **Claude reads it this way**, with *Use this reading*: a law, a change, or offers cut to fit this wish. It passes the same checks and read-back. Any remark holding a name or number is dropped.
- The same call may return up to two **schemes**: one to three (action, goods) pairs from the engine's `ACTIONS`. **Ottilie Marsh** learns them on Tuesday; she and her clients adopt one only if the engine finds it pays. Without Claude, the engine searches for untried profitable actions. Schemes are saved.
- One more call, when the newspaper opens, may rewrite the lead story. A name or number outside the supplied facts means the local story runs.
- With `tts` and sound on, the crier speaks. Otherwise he mimes.

## 7. The problems

I ran almost every ticket for a week in four test towns, without the cast or Wilf's walk. Repeat with both; reword any without a named consequence in 3 of 4.

### The first term: always these five, in this order

|Problem| Tickets| What the test towns did|
|---|---|---|
|**1. Rats**, and the old bounty| *Stop paying for rats.* *Pay one shilling, not two.* *Stop paying. Every house must keep a cat.*| 28 to 45 people let rats go at daybreak. Nobody does; breeding still pays. Rats let go, then one cat lent round within three weeks.|
|**2. Nobody can sleep**| *No noise after eight at night. Fine: 100 shillings.* *No tavern may open on the quay.* *Taverns pay 10 shillings to open after eight.*| Taverns open at noon, by the second week at **six in the morning**; more sleep is lost. Or they carry the tables up to the market.|
|**3. A dry, windy month**| *Every house must own a bucket.* *Four shillings for every bucket brought to the courthouse.* *No house may keep more than one log.*| One bucket, many houses. People resell the smith's buckets to the town; the chest loses three quarters. Logs lodge with friends.|
|**4. The harvest has failed**| *A loaf may not cost more than a shilling.* *Pay sixpence for every loaf sold.* *Nobody may sell cake.*| Bread is sold as cake. About 27 people sell each other the same loaves. Cake is sold as bread, but only in 2 of 4.|
|**5. Two crews ashore**| *Nobody may sell ale or gin.* *One licence to sell drink, at 20 shillings.* *Sixpence tax on every drink.*| Ale becomes "cordial". Back doors open. Drinks are swapped, not sold.|

The first term softens the harvest: `luck.field 0.5`, `world.grain 1.8`, two weeks. At full strength the loaf cap cost 159 to 224 suppers a week; softened, 8 at most, and the cake still appeared.

### The full term: all ten, once each, order from the town code

The five above at full strength, plus:

|Problem| Tickets| What the test towns did|
|---|---|---|
|**Rents are doubling**| *No rent above 12 shillings.* *Every house pays 5 shillings.* *Half of every rent goes to the town.*| The room becomes "board". Families crowd into one house. Rent is paid in kind.|
|**Lights in the cove**| *Half a crown for reporting a smuggler.* *Nobody may sell gin.* *Nothing may be landed after dark.*| False reports. Gin becomes cordial. Dark lanterns on the water, whatever you do.|
|**Stray geese**| *Every house must keep a goose.* *Nobody may keep a goose.* *Six shillings for every goose.*| One goose lent out for inspection. A goose parked with a friend. The bounty drains the chest.|
|**A rumour of empty shelves**| *Nobody may keep more than two loaves.* *Pay sixpence for every loaf sold.* *A loaf may not cost more than a shilling.*| Loaves lodge with friends. The same loaf goes round. Cake again, and real hunger.|
|**Work without wages**| *Firms pay 5 shillings for each worker over four.* *Five shillings for every new hire.* *Three shillings a week to every labourer.*| One shop becomes two. People are hired and let go over 35 times a week. Others re-register as labourers.|

The harvest, the rumour and the unpaid work are never neighbours, and none comes in week 1 or 10. Problems overlap because they outlast their week.

## 8. Purse, Bread, Trust

Three counters, each a real object: the town **chest**, the Granary **sacks**, the crowd's **faces**. Coins, loaves and tempers visibly travel to them.

- **Bread:** days of food in homes, shops and stores. A calm town holds about 5.
- **Trust:** the average of 203 private opinions, 0 to 100, each moved only by logged reasons, such as hunger, rent, fines or lost sleep. A law is blamed only when the record names one. Tap it to hear the angriest and happiest.

|| First term| Full term|
|---|---|---|
|Weeks| 5| 10|
|Purse, Bread| 800s, about 5 days| the same|
|Trust| about 60, left by the prologue| 62|
|Inherited law| the rat bounty| by town code: rat bounty; a bucket, or a goose, in every house; no noise after eight; 5s a house; half a crown a report|
|Problem length| as `crises.mjs`, harvest softened| first setting: 3 weeks at most; rats, rents and unpaid work 4. Bots then tune **lengths only**.|
|Mercy| loan and relief ship| none|

**Win:** on the last Sunday, Purse at zero or more, Bread at 2 days or more, Trust at 40 or more. Verdicts: **Survived** (40), **Tolerated** (46), **Missed** (52). Below a mark, you leave by the scheduled ferry.

**Lose early.** *Bankrupt:* Purse below zero on two Sundays running. *Famine:* a tenth of the town two days unfed on a Sunday. *Run out of town:* Trust below 25 on two Sundays running; the town walks you to the boat from the opening.

**Mercy, once each.** On the first Sunday below zero, Dorcas Tull lends 300s, and landlords are excused from the law that costs them most. The first famine brings 600 loaves instead of an ending.

**Early evidence,** without cast, Wilf or mercy: of 18 five-week terms using only tickets, 11 ended with Trust at 40 or more (61%; target 50 to 75%). Three of doing nothing ended at 34 to 37.

## 9. Making causes visible

**The red thread** is real wool, running from your notice through the streets to the first person, their copiers, and whoever paid. **Green wool** means it worked: "140 people slept." **Grey string** means not your doing.

**The three stops.** *First* the inventor, by name. *Then* the spread, a card flipping **1, 3, 11**. *Last* the most respectable person doing it, or whoever paid. Rank by gain, number affected, closeness to the law's words, familiarity and novelty. No dodge twice in a week. With no dodge, show the law's oddest effect. The camera eases over 2.4 s and arrives before the act.

> **Magda Quist, tavern keeper**
> YOUR WORDS: No noise **after eight** at night
> WHAT SHE DID: Shut at eight. Opened at six in the morning.
> UP: 31 shillings. PAID FOR BY: Hook Street, in sleep.
> **PERFECTLY LEGAL**

**UP** and **PAID FOR BY** come from running the same week again without the law, and counting coins and sleep in each street. Until that is built, UP shows only what the law itself paid, and the last line is left out.

**PERFECTLY LEGAL:** mend the words. **AGAINST THE LAW** (back doors, night boats, hiding things): raise the fine, or let Wilf get to it.

**The guilty word.** The engine relaxes each part of the rule to find what would have covered this act. That word is ringed in red; an omission gets a caret: "every ‸ rat: *didn't say wild*". Tapping it starts a mend, with up to two patches, each tried on the town as it stood before the seal. When the cause was a law you *ended*, the card quotes your repeal, rings nothing and offers no mend: *You stopped paying. She stopped keeping them.* For an offer, the card says THE CLERK'S WORDS, YOUR SEAL.

**Every dodge has a sight gag** that reads with the sound off and lasts as long as its cause:

|Engine action| On stage|
|---|---|
|`breed`, `resell`| Hutches, prams, a glowing cellar; barrows from shop to courthouse|
|`release`| Doors open in turn; animals leave in single file|
|`relabel`| The signboard is repainted, BREAD to CAKE. Same loaf.|
|`lend`| One bucket runs along Cod Row, a house ahead of Wilf|
|`shift`| Tavern lamps at dawn; drinkers in nightcaps|
|`relocate`| Sign, stools and customers in procession|
|`circle`, `swap`| One loaf, or one kindness, back and forth over a wall; payment by the basket|
|`covert`, `nightrun`| A queue at the back door; dark lanterns on the water|
|`split`, `front`| A chalk line down the shop; a new name over the same hands|
|`falseReport`| A queue at Mr Tench's desk, each pointing at the next|
|`rehouse`; `hire` with `dismiss`| Faces at every window; one door, in and out|

**Faces change** at close range: calm, glee, cross, worry, sly.

**The empty stage tells no tales.** No hutch, queue, printed law or swinging sign appears unless this town's log put it there. Weather is scenery, and no text mentions it.

**Tapping a resident** snaps to the nearest within 44 px. Camera follows, clock waits. The card gives name, home, what they wanted on Monday, current action, the law they are dodging and who taught them. It never gives away the end of the week. Culprits collect as faces on a rail.

## 10. The people

These twelve have hand-set temperaments and looks, but no private rules, with one exception: those with a calling (Nessa, Lusk, Wilf, Ruth, Hector, Ottilie) are never hired away from it, and have a small income from outside the town if they need one. Without that, nearly every labourer is a weaver within three weeks. They may still *register* as bakers when a law makes it pay, and the paper then says "the vicar, now a baker". The trade in brackets is what the law sees. An unnamed inventor joins the cast for that run, with a hat ribbon.

- **Nessa Crake**, rat catcher (labourer), lives in the arch under Hook Street: clever, greedy, good with animals
- **Odo Pell**, baker: honest, obeys sorrowfully
- **Dorcas Tull**, landlord of nine houses: greedy, never illegal
- **Ivo Sard**, harbourmaster, owns boats: all nerve
- **Magda Quist**, keeps The Loophole: open at any hour
- **Rev. Tobit Lusk**, vicar (labourer): respectable and broke
- **Wilf Garrow**, constable: perfectly honest, reports himself
- **Ruth Garrow**, 81, his mother (labourer): cleverest in town
- **Hector Plumb**, retired surveyor (labourer): obeys everything, at any cost
- **Lettice Dray**, goose keeper, owns a farm and a dozen geese: will not part with one
- **Jory Bick**, odd jobs (labourer): poor, obliging, many friends
- **Ottilie Marsh**, lawyer (labourer): learns schemes and sells them

**They return.** Each Sunday, one line goes to the person whose opinion of you changed most, with the reason. On the last Sunday the four with the largest ledgers step forward, one fact each.

### The geese

Players type geese unprompted: 37 of our 750 collected laws mention them. So geese live here.

- **About 50 are loose,** and one resident in six keeps a few. The boundary stone and the *Echo*'s masthead print the true count: *Population 203. Geese 97.*
- Tap one for a card: *Goose. Owner: none. Wants: grain.* No goose has a name, a purse or an opinion of you.
- **Geese never dodge. Owners do.** Every goose law lands on a person: owner, finder, or whoever let it loose. "Geese must obey the law" gets *"A goose has no purse. I can fine whoever owns it,"* and three goose tickets.
- They eat grain. Over 72 loose, they annoy people; over 90, they wake a street a night.
- **Must work:** *Geese are banned. One goose for each household. No geese in the market. Strays belong to the finder.*

Today nobody starts with a goose, so banning or taxing them did nothing in four calm towns. With flocks added, geese were parked with friends in all four, under both. Ordered to keep one each, people bought about 150 in a week.

## 11. The ending

***The Verbatim Echo*** rolls off the press on to one phone screen, at most 170 words:

- a headline from the most copied or costliest dodge, over an engraving of that moment, taken when you saw it;
- **You wrote, They did**, in your exact words, with the *to wit* if there was one;
- the lead story, **Who did best**, one correction, two small ads from real leftover stock, and the verdict.

Tap any claim for its event. Overleaf: the **statute book**, crossings-out included, guilty words ringed; then *Where they are now*, one true line for each person you met.

**Copy** gives plain text, or selects it if blocked.

> **TOWN SHARES ONE BUCKET**
> I governed Port Verbatim for 5 weeks. I wrote: "Every house must own a bucket."
> Wilf Garrow has inspected it 31 times. I was Tolerated.
> Same town, your turn: [link]#town-1234

**Town codes.** 1000 to 4999 are five-week towns: 1000 to 2999 share the prologue and open on the rats, and 3000 to 4999 open on another problem. The code seeds everything after the pen lands. 5000 to 9999 are ten-week towns, seeded from the start. An invited newcomer sees the opening, plays it, and keeps first-term mercy; the paper says "with assistance".

The link is the page's own address, written into the game when it is published. **Buttons:** **Copy** (red), *Share* where the viewer has it, *Same town again*, *New town*, *Ten weeks* (once you finish, win or lose), *How Claude built this*. The hook is the paper's last line: the dodge you never fixed, and how many still do it.

## 12. Screens and states

Phone portrait, 390 × 844, comes first: town in the top 60% (`TALL` shots), one paper sheet below. Desktop puts it on the right, 340 px wide; sideways phones do the same, at 45%.

|Screen| On it|
|---|---|
|Curtain, opening| Title, brass progress rail; then full screen, captions, *Skip*|
|Counters| Top strip: Week, Purse, Bread, Trust, menu. Desktop: top left.|
|Problem| Petitioner's face, one line, **Write a law**|
|Writing| Paper, three tickets, one button, statute book|
|Keyboard open| 120 px of town, paper, **Read it to the clerk**; tickets scroll sideways|
|Reading| Your words, rule, picture row, lines, Left out, Not covered, seal|
|Offers| His remark, tickets, *Build it myself* (sentence, tile tray)|
|Change| Old law marked up, who lives off it, seal|
|Letters (warning, loan, ship)| One button|
|Week playing| No sheet; day ribbon, face rail. Desktop adds Gallery, Stalls, Front row.|
|Case, resident, goose cards| Bottom third, subject framed above|
|Statute book| Full sheet; tap a law to change, set aside or scrap it|
|Menu| Statute book, residents, sound, motion, text size, Claude, *Share*, how it was built, *Resign*|

**Also handle:** reload resumes the same screen, half-typed words intact, every past week still there to tap; hidden tab pauses; lost graphics context recovers behind the curtain; changed `#town` asks first; unreadable save starts a new town and says so; blocked storage plays unsaved.

## 13. Access, motion, sound

- **Keyboard:** Tab moves through tickets, slots and culprits; Enter opens; Escape closes; Ctrl or Cmd with Enter reads the law.
- The menu's **Residents** list reaches all 203 people. A live region speaks petitions, readings, cards and counters.
- Targets 44 px, input text 16 px, contrast 4.5 to 1, text to 200%. Never colour alone: threads differ in weave, stamps in words.
- **No flashing:** day turns to night and back at most once in any skip.
- **Reduced motion:** cuts instead of flights, no drift, the thread appears whole, counters change once.
- Captions cover every meaningful sound.

The soundtrack supplies these `play` names: `tap`, `paper`, `page`, `quill` (words inking in), `seal`, `loophole` (first dodge), `scheme` (Ottilie), `fine`, `stamp` (the case card), `decline` (clerk cannot), `newspaper`, `win`, `loss`. `setState` receives hour, trust, trouble (low Purse), dodge, crisis, rain and crowd each block. The band stops for the discovery and returns after the stamp. No comedy noises.

## 14. How Claude built this

Opened from the ending, the menu and the curtain, at `#built` (`seed.js` must leave that hash alone). First line: *"One person wrote the instructions. Then several teams of Claudes argued about them."* Drag a brass rail and grey boxes become the final town. One picture, one number and at most 40 words a stop:

1. Four designs, three judges, three different winners.
2. Five looks, one chosen, then six rounds of it.
3. The town learns to cheat: one rat breeder, then 3 followers, 15, 48, 151 (`lab/economy/NOTES.md`, seed 301). Nobody scripted it.
4. The exam that passed too easily: 81 of 150 laws refused.
5. What went wrong: the person inspected twice, who crashed the town; the concertina on which every note was an error.

`making-of/log.md` adds later stops. Every number names its source in `making-of/story.json`, or the build fails. Last: what is weak or untested.

## 15. What the simulation must add

In order of need, except the last; the first five block the playable week. Each law costs the town 6s a week to watch, however many clauses the engine makes of it.

1. The named cast, 203 people, six streets, house order, a door for every firm, and founding flocks of geese.
2. `reseed(code)` and a clean slate at the pen.
3. A playback record: everyone's place and action in each block.
4. Law records with typed words, *to wit*, old and new wording, start, end, weeks set aside, and the figures a relative law was measured against.
5. The guilty-word test, **the test for laws just ended** (last week's book, asked again), and the translator from `lab/clerk` rules to `lab/economy` rules, with the faults in `ENGINE.md` fixed.
6. **Rule features,** each proved as `ENGINE.md` asks: its Tier 1, then `strays` (with a place for each loose goose), `each`, `purse`, `kind`, `name`, `other`, `ladder`, then `wages` and `delay`.
7. Wilf's walk, with `PATROL`, `INSPECT` and `FINE` records.
8. The other records, in the order `lab/writing/FACTS.md` gives.
9. The loan, the relief ship, Ottilie's schemes.
10. The same week without the law, for UP and PAID FOR BY. Built first of these in wave 2.

The readers and live prompt still speak version 1: rebuild both. `lab/clerk` must also learn to spot a second law on the same thing, and keep the named thing in offers.

**Cut:** seasons and weather that change numbers (they are scenery), rival candidates, town votes, threads between laws, collectable stamps, forecasts.

## 16. How we know it works

- After week one, 9 in 10 fresh players can say who got round their law, and how.
- With all words hidden, 7 in 10 can explain the opening.
- **Every** typed text, junk included, returns a law that can be sealed.
- With and without Claude, at least 85 in 100 unseen laws reach, within two taps, one their author says they would enact. At most 15 in 100 are refused outright. An offer about something they never named counts as a refusal.
- The gates in `SWARM_PROMPT.md` stand unchanged.

**We are not there yet.** Of our 150 exam laws, a perfect reader could run 28 in today's engine, 83 with Tier 1, and 103 with the next seven features. Version 2 has no rule for 35 (23%). These are the language author's own verdicts, and my town trials predate the engine's current fixes. Rerun both.

So a rule that cannot run falls back to the nearest that can, and refusals need a **noun shelf**: two or three tested laws for each animal, good, trade, place and common act. About 20 of the 28 refusals without an offer name one. Whether authors accept these is untested.
