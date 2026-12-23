# Letter of the Law: the design

**You write the law. The town does what it says.** After every week the player can finish this sentence: "I made a law that said ___, and then *this one person* ___."

This file overrides `docs/design/`. `docs/art/final/STYLE.md` rules the look and `docs/writing/VOICE.md` the words.

1. **One thing to look at, one thing to tap.** Picture, then face, then at most 12 words.
2. **Nothing changes without a visible source.** Every number opens into named causes.
3. **The camera chooses what to show, never what happens.**

## 1. Settled facts

|Question | Answer|
|---|---|
|Place | Port Verbatim, 203 residents, all simulated|
|Clerk, paper, tavern | Mr Tench, *The Verbatim Echo*, The Loophole|
|Money | One engine coin is **sixpence**. Show shillings: "2s 6d", "800s". A loaf is about 2s.|
|Typed money | "Coins", "crowns", "pounds", "$" and bare numbers mean shillings. Pence round up to sixpence. The clerk says so.|
|Losing trust | **Below 25 on two Sundays running.** The first is a warning. Script lines that say 15 now mean 25.|
|Winning trust | **40**|
|Streets | Quay: Cod Row, Net Lane. Market: Hook Street, Well Lane. Hill: Bell Street, Chapel Rise. About 14 homes each, in fixed order.|
|In `layout.js` | `quayW`, `west`, `high`, `mid`, `upper`, `west2`, in that order. One modelled house may hold several households.|
|Outside the law | Past the **boundary stone**, stage left by the windmill|
|Animals | Rats, cats, hens, pigs, geese. No goats: Lettice Dray keeps geese.|

**The constable, Wilf Garrow, is a real resident** with a house on Well Lane, a purse, a mother and a walk you can watch. He works 8 of the 12 two-hour blocks. Each Monday his beat moves to the places and hours of the *newest* law; older laws get what is left. Players move him only by writing laws. His chance of catching an open breach is 0.9 in his street, 0.4 in the same part of town, 0.15 elsewhere and 0.05 asleep, scaled so the weekly average equals today's flat 0.4.

## 2. The opening: 15 seconds

A recording of the real engine, so it is true. **The prologue** is one fixed seed: a calm week, then two weeks of rats under a bounty of 2s each. Search seeds until Nessa Crake is the first breeder. In four test towns this took the chest from about 900s to under 85s, and 8 to 14 people copied the first breeder.

The painted curtain, with the title on it, is the loading screen. No menu.

|Seconds | Shot | On stage|
|---|---|---|
|0–2.5 | Gallery, slow push, golden day | A notice is nailed up in the foreground: **engraved rat, arrow, two coins**. "Two shillings for every rat."|
|2.5–5.5 | Front row, Granary | A tidy queue, everyone holding a rat by the tail. Mr Tench pays. A paper counter flips through the logged totals.|
|5.5–9.5 | Night, push in on the dark arch under Hook Street | The arch front swings open like a stage flat. Hutches to the ceiling. Nessa feeds rats with a spoon. Two become six become a wall.|
|9.5–12 | Morning, Stalls | Nessa is first in the queue with a pram of rats. The town chest is tipped up; one coin rolls out. *The law was a complete success.*|
|12–15 | Quay, low | The old magistrate is rowed out to sea in his wig, facing us. His pen drops, huge, on to blank paper.|

Any tap skips to second 15 and unlocks sound; until then the scene works silently. Returning players go straight to Monday.

## 3. The first 60 seconds, for someone who reads nothing

The bounty is still in force. The new magistrate brings 800s from the mainland. This week's tickets all *replace* the old law.

|Seconds | What happens|
|---|---|
|15–18 | The notice slides up as a sheet, its pictures intact. Behind it the arch stays lit, with Nessa at work.|
|18–25 | Three picture tickets are pinned below: **rat, coin crossed out**; **rat, one coin**; **house with a cat**. The cursor sits in the paper.|
|5 s idle | The first ticket lifts, as if in a draught.|
|12 s idle | The pen writes the first ticket in by itself. The seal glistens. One tap is now enough.|
|On a tap | The words ink themselves in, and the clerk's reading appears as pictures.|
|Seal | Thump, dust, pigeons. The camera is already moving.|
|+2 | Monday, daybreak. The arch opens.|
|+4 to +12 | Rats walk out in single file, past Wilf, up the stairs. The next door opens, then the next. A counter flips.|
|+12 | The card: Nessa, a rat, a crossed-out coin. *You stopped paying. Nessa Crake stopped keeping them.*|

The first funny consequence lands within 45 seconds of the curtain rising. **Test:** each ticket, and each of the 50 likeliest typed answers, gives a named consequence within 15 seconds of the seal. Tune the prologue seed, never the outcome.

## 4. The week: about 2 minutes 20

The worker simulates the whole week at the seal and the page plays it back, so the camera can arrive early.

1. **Monday, the problem (10 s).** The camera flies to the trouble while it happens. The petitioner is whoever it hurts most, preferring someone we have met. One line.
2. **Writing (30–60 s).** **Write a law**, **Change a law**, **Scrap a law**, or a quiet link, *Leave it alone*. One act a week.
3. **The clerk's reading (10 s).** Law first and largest, then Who, Does, Where, When, Fine, Ends. His guesses have a dotted underline: *"You gave no fine. I have put 6 shillings."* Then **Not covered**, one red line stating a gap in the words. He never predicts a trick.
4. **Sealing (3 s).** The crier reads the law and the notice goes up on real walls.
5. **The week plays (45–60 s).** Seven days, up to three stops. Drag to look, tap anyone, hold to go faster.
6. **The discovery.** The clock slows, the music tiptoes, and the camera finds the first person round the law *before* they do it. We watch, then the case card lands.
7. **Sunday, the reckoning (15 s).** Three lines: **What you wrote. What you got. Who did best out of it.** The counters tick. Tap one for its three biggest causes, by name.
8. **Mend or move on.** Next Monday, if somebody got round a law, the first ticket is *Mend it*: your own sentence with the guilty word in red. But a new problem is waiting, and there is one act.

**Changing:** old words stay, struck through, with new ones inked above. It takes effect on Monday at daybreak. **Scrapping:** Mr Tench first states who lives off it. People keep the rats, buckets and grudges.

**Hunger:** a plain hunger line never shares a card or page with a joke. If over 1 person in 20 missed supper on any night, the whole week is told plainly.

## 5. Writing a law with no Claude

The best local reader handles about 74% of strangers' laws, and its "sure" can be wrong. So every reading is shown, with a way out.

**The promise: a fair reading within two taps.** Tap one is always **Read it to the clerk**.

|The reader is | After tap one | Tap two|
|---|---|---|
|Sure | The reading | Seal it, or *Not what I meant*|
|Unsure | The nearest reading, unused words struck through in faded ink. Below, **Did you mean**: up to three tickets, each a plain sentence with its picture. | Tap one and it becomes the reading|
|Stuck | "I cannot enforce that. I could enforce this," above the **sentence-builder, already holding a valid law** made from every word he understood | Change a word, or seal it|

*Not what I meant* opens those tickets with the builder beneath, on one screen. Nobody meets an empty form or an error, and typed words are never lost.

**The sentence-builder** is one large sentence of tappable words:

> **[Bakers] [may not] [sell] [cake] [in the market] [after noon]. Fine: [10 shillings].**

- Slots: who; may not, must, pays, is paid, no more than, needs a licence to; what they do; to what; where; when; how much; fine; end.
- A slot opens a tray of picture tiles, showing only what the engine can run.
- If a choice makes another slot impossible, that slot moves to its nearest legal value and blinks red. The sentence is *always* a valid law.
- Guessed slots are dotted.

**The reading is generated from the rule the engine will run**, after translation, never by a model or from the reader's own rule. Anything lost in translation is printed under Not covered. Test this.

**Defaults, always stated:** fine 6 shillings; the whole town as far as the boundary stone; "after ten" ends at midnight, "because the day does"; no end date.

**Pocket book:** first check a hand-made list of each problem's 50 likeliest wordings, mapped to tested rules.

**Things the town lacks** are legal: *"There are no horses in Port Verbatim. I expect full compliance."* Laws about feelings or thoughts are declined, with the nearest enforceable law in the builder.

**Tickets.** Each problem has three ready-made laws, pinned like small ads and signed by a resident who would like them. They are requests, not answers; nothing is marked right. A tap writes the sentence into the paper. Sharp players ask who is asking.

## 6. Live Claude, as an upgrade

- **Never in week one.** Never mentioned if it is absent or refused.
- From week two, when `claude-bridge.js` reports ready, one italic link sits under the reading: *Let Mr Tench consult Claude. It uses your own allowance.* It then stays on until switched off in the menu.
- The local reading is already there and can be sealed at any moment. Meanwhile Mr Tench fetches a larger book and sighs. At 12 seconds the link becomes *Use the clerk's own book*. No timeouts.
- Claude's answer never replaces the sheet under a thumb. It arrives as a slip, **Claude reads it this way**, with *Use this reading*, after the same validator, translator and read-back.
- The same call may return up to two **schemes**: one to three (action, goods) pairs from the engine's own `ACTIONS`. **Ottilie Marsh**, lawyer, learns them on Tuesday; she and her clients adopt one only if the engine finds it pays. Without Claude, the engine finds her ideas by searching for profitable actions nobody has tried. Schemes are saved, so replays are exact.
- One more call, when the player opens the newspaper, may rewrite the lead story. Any name or number outside the supplied facts means the local story runs.
- With `tts` and sound on, the crier speaks the law. Otherwise he mimes.

## 7. The problems

I ran almost every ticket in four test towns, for one week, without the named cast or Wilf's walk. Repeat this with both, and reword any ticket without a named consequence in 3 of 4.

### The first term: always these five, in this order

|Problem | Tickets | What the test towns did|
|---|---|---|
|**1. Rats**, and the old bounty | *Stop paying for rats.* / *Pay one shilling, not two.* / *Every house must keep a cat.* | 13 to 24 people let rats go at daybreak. Breeding goes on spreading. Rats let go, then one cat lent round within three weeks.|
|**2. Nobody can sleep** | *No noise after eight at night. Fine: 100 shillings.* / *No tavern may open on the quay.* / *Taverns pay 10 shillings to open after eight.* | Taverns open at noon, and by the second week at **six in the morning**; more sleep is lost. Or they carry the tables up to the market.|
|**3. A dry, windy month** | *Every house must own a bucket.* / *Four shillings for every bucket brought to the courthouse.* / *No house may keep more than one log.* | One bucket, many houses. The public resells the smith's buckets to the town, and the chest loses three quarters. Logs lodge with friends.|
|**4. The harvest has failed** | *A loaf may not cost more than a shilling.* / *Pay sixpence for every loaf sold.* / *Nobody may sell cake.* | Bread is sold as cake. About 27 people sell each other the same loaves. Cake is sold as bread, but only in 2 of 4.|
|**5. Two crews ashore** | *Nobody may sell ale or gin.* / *One licence to sell drink, at 20 shillings.* / *Sixpence tax on every drink.* | Ale becomes "cordial". Back doors open. Drinks are swapped, not sold.|

The first term softens the harvest: `luck.field 0.5`, `world.grain 1.8`, two weeks. At full strength the loaf cap cost 159 to 224 suppers in a week; softened, 8 at most, and the cake still appeared.

### The full term: all ten, once each, order from the town code

The five above at full strength, plus:

|Problem | Tickets | What the test towns did|
|---|---|---|
|**Rents are doubling** | *No rent above 12 shillings.* / *Every house pays 5 shillings.* / *Half of every rent goes to the town.* | The room becomes "board". Families crowd into one house. Rent is paid in kind.|
|**Lights in the cove** | *Half a crown for reporting a smuggler.* / *Nobody may sell gin.* / *Nothing may be landed after dark.* | False reports. Gin becomes cordial. Dark lanterns on the water, whatever you do.|
|**Stray geese** | *Every house must keep a goose.* / *Nobody may keep a goose.* / *Six shillings for every goose.* | One goose lent out for inspection. A goose parked with a friend. The bounty drains the chest.|
|**A rumour of empty shelves** | *Nobody may keep more than two loaves.* / *Pay sixpence for every loaf sold.* / *A loaf may not cost more than a shilling.* | Loaves lodge with friends. The same loaf goes round. Cake again, and real hunger.|
|**Work without wages** | *Firms pay 5 shillings for each worker over four.* / *Five shillings for every new hire.* / *Three shillings a week to every labourer.* | One shop becomes two. People are hired and let go over 35 times a week. Others re-register as labourers.|

The harvest, the rumour and the unpaid work never sit next to each other, and none comes in week 1 or 10. Problems overlap because they outlast their week.

## 8. Purse, Bread, Trust

Three counters, each a real object: the town **chest** (in shillings), the Granary **sacks**, the crowd's **faces**. Coins, loaves and tempers visibly travel to them.

- **Bread:** days of food in homes, shops and stores. A calm town holds about 5.
- **Trust:** the average of 203 private opinions, 0 to 100, each moved only by logged reasons: hunger, rent, fines, lost sleep, fires, payments, cleverer neighbours prospering. Tap it to hear the angriest and happiest say why.

|| First term | Full term|
|---|---|---|
|Weeks | 5 | 10|
|Purse | 800s | 800s|
|Bread | about 5 days | about 5 days|
|Trust | 56–60, left by the prologue | 62|
|Inherited law | the rat bounty | by town code: rat bounty; a bucket, or a goose, in every house; no noise after eight; 5s a house; half a crown a report|
|Problem length | as `crises.mjs`, harvest softened | first setting: 3 weeks at most; rats, rents and unpaid work 4. Bots then tune **lengths only**.|
|Mercy | loan and relief ship | none|

**Win:** on the last Sunday, Purse at zero or more, Bread at 2 days or more, Trust at 40 or more. Verdicts: **Survived** (40), **Tolerated** (46), **Missed** (52). Below a mark, you leave by the scheduled ferry.

**Lose early.** *Bankrupt:* Purse below zero on two Sundays running. *Famine:* a tenth of the town two days unfed on a Sunday. *Run out of town:* Trust below 25 on two Sundays running; the town walks you to the boat from the opening.

**Mercy, once each.** On the first Sunday below zero, Dorcas Tull lends 300s, and landlords are excused from the law that costs them most. The first famine brings 600 loaves instead of an ending. Both are logged.

**Early evidence,** without cast, Wilf or mercy: of 18 five-week terms sealing only ready-made laws, 11 ended with Trust at 40 or more (61%; the target is 50 to 75%). Three terms of doing nothing ended at 34 to 37.

## 9. Making causes visible

**The red thread** is real wool, pinned to your notice and running through the streets to the first person, their copiers, and whoever paid. **Green wool** means it worked: "140 people slept." Show it as readily. **Grey string** means not your doing.

**The three stops.** *First* the inventor, by name. *Then* the spread, friend to friend, a card flipping **1, 3, 11**. *Last* the most respectable person now doing it, or whoever paid. Rank by gain, number affected, closeness to the law's words, whether we know them, and novelty. Never show one dodge twice in a week. With no dodge, show the law's oddest honest effect. The camera eases over 2.4 s, arrives before the act, and holds one second before any caption.

> **Magda Quist, tavern keeper**
> YOUR WORDS: No noise **after eight** at night
> WHAT SHE DID: Shut at eight. Opened at six in the morning.
> UP: 31 shillings. PAID FOR BY: Hook Street, in sleep.
> **PERFECTLY LEGAL**

Two stamps teach the game. **PERFECTLY LEGAL:** mend the words. **AGAINST THE LAW** (back doors, night boats, hiding things): raise the fine, or let Wilf get to it.

**The guilty word.** The engine relaxes each part of the rule in turn to find which change would have covered this act. That word is ringed in red pencil; an omission gets a caret: "every ‸ rat: *didn't say wild*". Tapping it starts a mend, with two tested patches ready.

**Every dodge has a sight gag** that reads with the sound off, and stays until the thing it shows is gone:

|Engine action | On stage|
|---|---|
|`breed`, `resell` | Hutches, prams, a glowing cellar; barrows straight from shop to courthouse|
|`release` | Doors open in turn; animals leave in single file|
|`relabel` | The signboard is repainted, BREAD to CAKE. Same loaf.|
|`lend` | One bucket runs along Cod Row, a house ahead of Wilf|
|`shift` | Tavern lamps at dawn; drinkers in nightcaps|
|`relocate` | Sign, stools and customers in procession|
|`circle`, `swap` | One loaf going back and forth over a wall; payment by the basket|
|`covert`, `nightrun` | A queue at the back door; dark lanterns on the water|
|`split`, `front` | A chalk line down the shop; a new owner's name over the same hands|
|`falseReport` | A queue at Mr Tench's desk, each pointing at the next|
|`rehouse`; `hire` with `dismiss` | Faces at every window of one house; one door, in and out|

**Tapping a resident** snaps to the nearest within 44 px. Brass ring, camera follows, clock waits. The card gives name, home, want, current action, the law they are dodging and who taught them. The week's culprits also collect as faces on a rail, easier to tap.

## 10. The people

These twelve have hand-set temperaments and fixed looks, but no private rules. An unnamed inventor joins the cast for that run, with a hat ribbon.

- **Nessa Crake**, rat catcher (labourer): clever, greedy, good with animals
- **Odo Pell**, baker: honest, obeys sorrowfully
- **Dorcas Tull**, landlord of nine houses: greedy, never illegal
- **Ivo Sard**, harbourmaster, owns boats: all nerve
- **Magda Quist**, keeps The Loophole: open at any hour
- **Rev. Tobit Lusk**, vicar (labourer): respectable and broke
- **Wilf Garrow**, constable: perfectly honest, reports himself
- **Ruth Garrow**, 81, his mother (labourer): cleverest in town
- **Hector Plumb**, retired surveyor (labourer): obeys everything, at any cost
- **Lettice Dray**, goose keeper, owns a farm: will not part with a goose
- **Jory Bick**, odd jobs (labourer): poor, obliging, many friends
- **Ottilie Marsh**, lawyer (labourer): learns schemes and sells them

**They return.** Each Sunday, one line goes to the person whose opinion of you changed most, with the reason. On the last Sunday the four with the largest ledgers step forward, one fact each. Then the paper prints.

## 11. The ending

***The Verbatim Echo*** rolls off the press on to one phone screen, at most 170 words:

- a headline from the run's most copied or costliest dodge, over an engraving of that moment from this town, `engrave(snapshot())`;
- **You wrote / They did**, in your exact words;
- the lead story, **Who did best**, one correction, two small ads from real leftover stock, and the verdict.

Tap any claim to see its event. Overleaf: the **statute book**, crossings-out included, with guilty words ringed and who gained most; then *Where they are now*, one true line for each of the cast you met.

**Copy** gives plain text; if blocked, the text appears selected.

> **TOWN SHARES ONE BUCKET**
> I governed Port Verbatim for 5 weeks. I wrote: "Every house must own a bucket."
> Wilf Garrow has inspected it 31 times. I was Tolerated.
> Same town, your turn: [link]#town-1234

**Town codes.** 1000 to 4999 are five-week towns, sharing the prologue; the code seeds everything after the pen lands. 5000 to 9999 are ten-week towns, seeded from the start. A newcomer invited to one sees the opening, plays it, and keeps first-term mercy: the invitation counts as the unlock, and the paper says "with assistance".

**Buttons:** **Copy** (red), *Same town again*, *New town*, *Ten weeks* (unlocked by finishing, win or lose), *How Claude built this*. The hook is the paper's last line: the dodge you never fixed, and how many still do it.

## 12. Screens and states

Phone portrait, 390 × 844, comes first: town in the top 60% using the `TALL` shots, one paper sheet below. Desktop puts the sheet on the right, 340 px wide. Sideways phones use the desktop layout, sheet at 45%.

|Screen | On it|
|---|---|
|Curtain, opening | Title and brass progress rail; then full screen, captions below, *Skip*|
|Counters | Top strip: Week, Purse, Bread, Trust, menu. Desktop: a ticket, top left.|
|Problem | Petitioner's face, one line, **Write a law**|
|Writing | Paper, three tickets, one button. Desktop adds the statute book beside it.|
|Keyboard open | 120 px of town, the paper, **Read it to the clerk** above the keys; tickets scroll sideways|
|Reading | Law, picture row, lines, Not covered, seal|
|Did you mean, builder | Tickets, sentence, tile tray at the bottom|
|Consulting Claude | Mr Tench in a vignette; seal still live|
|Week playing | No sheet; day ribbon, face rail. Desktop adds Gallery, Stalls, Front row.|
|Case and resident cards | Bottom third, person framed above. Desktop: beside the person.|
|Reckoning | Three lines, then counters|
|Statute book | Full sheet; tap a law to change or scrap it|
|Warning, loan, relief ship | A letter, one button|
|Ending | Front page fits one screen|
|Menu | Statute book, residents, sound, motion, text size, Claude, how it was built, *Resign* (asks once, then prints a paper)|

**Also handle:** reload resumes the same screen, half-typed words intact; hidden tab pauses; lost graphics context shows the curtain and recovers; changed `#town` asks before leaving a run; unreadable save starts a new town and says so; blocked storage plays on unsaved.

## 13. Access, motion, sound

- **Keyboard:** Tab moves through tickets, slots and culprits; Enter opens; Escape closes; Ctrl or Cmd with Enter reads the law.
- The menu's **Residents** list reaches all 203 people without the 3D view.
- A live region speaks petitions, readings, cards and counters.
- Targets 44 px, input text 16 px, contrast 4.5 to 1, text to 200%. Never colour alone: threads differ in weave, stamps in words.
- **Reduced motion:** cuts instead of flights, no drift, the thread appears whole, counters change once. Same order, same jokes.
- Captions cover every meaningful sound.

The soundtrack supplies these `play` names: `tap`, `paper`, `page`, `quill` (words inking in), `seal`, `loophole` (first person round a law), `scheme` (Ottilie), `fine`, `decline` (clerk cannot enforce it), `newspaper`, `win`, `loss`. `setState` receives hour, trust, trouble (low Purse), dodge, crisis, rain and crowd each block. The band stops for the discovery and returns after the stamp. No comedy noises.

## 14. How Claude built this

Opened from the ending, the menu and the curtain, at `#built` (`seed.js` must leave that hash alone), for someone who has never heard of an agent swarm. First line: *"One person wrote the instructions. Then several teams of Claudes argued about them."* Drag a brass rail and the picture above changes from grey boxes to final town. One picture, one number and at most 40 words a stop:

1. **Grey boxes.** The risky ideas, tested first.
2. **Four designs, three judges, three different winners.**
3. **Five towns, one chosen.** The rejected ones, day and night.
4. **The carved theatre,** rounds 1 to 5.
5. **The town learns to cheat.** One rat breeder, then 3 followers, 11, 37, 179. Nobody scripted it.
6. **983 jokes written, 600 kept.**
7. **What went wrong.** The person who moved house on inspection day, was inspected twice and crashed the town. The ale drunk before it was given back. The concertina on which every note was an error.

`making-of/log.md` adds later stops. Every number names its source in `making-of/story.json`, or the build fails. Last comes what is still weak or untested.

## 15. What the simulation must add

In order; the first five block the playable week.

1. The named cast, 203 people, six streets, house order.
2. `reseed(code)` at the pen.
3. A playback record: everyone's place and action in each block.
4. Law records with typed words, old and new wording, start and end.
5. The guilty-word test, and the translator from `proto/compiler` rules to `lab/economy` rules.
6. Wilf's walk, with `PATROL`, `INSPECT` and `FINE` records.
7. The other records, in the order `lab/writing/FACTS.md` gives. A line whose record is missing is left out.
8. The loan, the relief ship, Ottilie's schemes.

**Cut:** seasons that change numbers (snow is scenery), a rival candidate, a town vote, threads between laws, collectable stamps, forecasts.

## 16. How we know it works

- After week one, 9 in 10 fresh players can say who got round their law, and how.
- With all words hidden, 7 in 10 can explain the opening.
- Signed out, 95 in 100 typed laws reach, within two taps, a reading their author calls fair, or an honest refusal with a usable law beside it.
- The gates in `SWARM_PROMPT.md` stand unchanged.
