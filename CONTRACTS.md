# Letter of the Law: build contracts

For the agents building `game/` in parallel. It says who owns which file, what crosses between files, and what has to be true at each crossing. Inside your own files, do as you like.

**Which document wins:** `SWARM_PROMPT.md`, then `DESIGN.md`, then this file. `docs/art/final/STYLE.md` rules the look, `docs/writing/VOICE.md` the words, `lab/clerk/` the rule language. Gates are in `QUALITY.md`.

**To change a contract,** say so in your report and carry on against the old one. Only the orchestrator edits this file. Adding an optional field is not a change; renaming, removing or re-typing one is.

**What was checked while writing this.** Sizes marked *measured* were measured on this machine, nearly always while it was overloaded. Nothing in `game/` has been built. Two critics then tested the first version against the engine and the art scene; what they found is worked in below. Three things were tried in a private copy of the engine: the prologue (section 6.5), naming a law that has just ended (6.6), and copying a town (section 1).

## Contents

1. Shape of the program
2. Files, owners, sources
3. Build order
4. Shared vocabulary: time, money, people, places
5. The clerk and the rule language
6. The simulation
7. The event log
8. How a sentence traces to events
9. Worker messages
10. The week on stage: playback, show, snapshot
11. From an action to a picture
12. The game controller and the interface
13. Sound
14. Saves and town codes
15. Quality tiers, loading and budgets
16. Test hooks and headless play
17. Coding rules

---

## 1. Shape of the program

```
PAGE THREAD                                          WORKER
main.js        boot, frame loop
shell/game.js  the state machine, no DOM  <--------> sim/worker.js
ui/*           paper, cards, menus          messages   sim/term.js     weeks, winning, mercy
stage/*        three.js, camera, puppets   (section 9)  sim/engine.js   203 residents
show/*         who stands where, camera plan            clerk/clerk.js  reading a law
story/paper.js the newspaper                            story/stops.js  the three stops and their cards
```

Six decisions hold it together:

1. **The worker simulates a whole week at the seal, and the page plays it back.** The page never steps the simulation, so the camera can arrive before the act.
2. **One worker does everything slow:** the simulation, the reader, the translator, the guilty-word test. Long jobs pause between simulated days and let short ones through, so a law can be read while the prologue is still running (section 9).
3. **`shell/game.js` has no DOM and runs in Node.** The browser, the bots and the scripted player all drive the same controller.
4. **The simulation writes one log.** Cards, reckoning, newspaper, threads and sight gags all read it. Nothing else may claim that something happened.
5. **Forks are cheap.** `forkTown` copies a town in 5 to 20 ms, and the copy gave the same hash after a further week in 4 of 4 seeds (*measured*). So "would this patch have worked?" is answered by running it, not by guessing. Plain `structuredClone(town)` does not work: it throws on the functions a town holds and drops its methods.
6. **The page can be rebuilt from the player's laws alone.** `boot` replays them and returns every past week, so a reload loses nothing.

If the worker cannot start, the same code runs on the page through the same messages (`shell/host-client.js`).

---

## 2. Files, owners, sources

Every file has one owner, who also writes its tests. Nobody else edits it, in either wave. "Ported" means copied, then changed only as this document requires. All files end in `.js`: when copying a `.mjs` file, change its import paths too.

Owners: **shell**, **clerk**, **law**, **town**, **term**, **record**, **tale**, **stage**, **cast**, **show**, **sheet**, **sound**, **qa**, and ten **writers**.

| File under `game/` | Owner | Lines | Wave | Ported from |
|---|---|---|---|---|
| `index.html` | shell | 120 | 1 | `docs/art/final/index.html` |
| `main.js` | shell | 250 | 1 | frame loop from `docs/art/final/js/main.js` |
| `shell/game.js` | shell | 500 | 1 | new |
| `shell/host-client.js` | shell | 180 | 1 | `proto/platform/sim-client.js` |
| `shell/town-code.js` | shell | 80 | 1 | `proto/platform/seed.js` |
| `shell/save.js` | shell | 150 | 1 | `proto/platform/save.js` |
| `shell/hooks.js` | shell | 150 | 1 | new |
| `shell/claude-bridge.js` | shell | 300 | 2 | `proto/platform/claude-bridge.js` |
| `clerk/words.js`, `clerk/rules.js` | clerk | 300, 500 | 1 | `lab/clerk/`, copied whole |
| `clerk/offline/*.js` | clerk | 700 and weights | 1 | `lab/clerk/offline/`: `hear lex match model offer reader weights`; `index.js` is new, section 5.3 |
| `clerk/clerk.js` | clerk | 450 | 1 | new, section 5.3 |
| `clerk/wishes.js` | clerk | 200 | 1 | `lab/clerk/wishes.mjs`. Imports only `words.js`; `offline/offer.js` and `shelf.js` both import it |
| `clerk/shelf.js` | clerk | 500 | 1 | new: noun shelf and pocket book |
| `clerk/builder.js` | clerk | 350 | 2 | new |
| `clerk/prompt.js` | clerk | 200 | 2 | `lab/clerk/prompt.mjs` |
| `sim/laws.js` | law | 500 | 1 | `lab/economy/laws.mjs` |
| `sim/translate.js` | law | 500 | 1 | new, section 5.5 |
| `sim/features.js` | law | 600 | 1, 2 | new; the hooks of section 6.8 and `lab/clerk/ENGINE.md` |
| `sim/guilt.js` | law | 300 | 1 | new, section 6.6 |
| `sim/data.js` | town | 250 | 1 | `lab/economy/data.mjs`, `standing.mjs`, `actions.mjs` |
| `sim/cast.js` | town | 300 | 1 | new: founds the town from `data/roster.js` and `data/sites.js` |
| `data/roster.js` | town | 260 | 1 | new, data only: name, role, trade and look of ids 0 to 226. Read by the simulation and the stage |
| `data/sites.js` | stage | 250 | 1 | new, data only: every door, sign and shop. Section 4.5 |
| `sim/engine.js` | town | 450 | 1 | `lab/economy/engine.mjs` |
| `sim/people.js` | town | 600 | 1 | `lab/economy/people.mjs` |
| `sim/firms.js`, `sim/homes.js`, `sim/talk.js` | town | 300, 150, 150 | 1 | `lab/economy/` |
| `sim/constable.js` | town | 250 | 2 | new: Wilf's walk |
| `sim/term.js` | term | 450 | 1 | `lab/economy/term.mjs`, `run.mjs` |
| `sim/problems.js` | term | 350 | 1 | `lab/economy/crises.mjs` and DESIGN section 7 |
| `sim/worker.js` | term | 200 | 1 | `proto/platform/sim-worker.js`, `sim-host.js` |
| `sim/schemes.js` | term | 200 | 2 | new: Ottilie Marsh |
| `sim/records.js` | record | 600 | 1, 2 | new, section 7 |
| `sim/playback.js` | record | 250 | 1 | new, section 10.1 |
| `story/text.js` | tale | 200 | 1 | new: money, numbers, names, hours. **Runs in worker and page** |
| `story/claims.js` | tale | 350 | 1 | new, section 8. **Runs in worker and page** |
| `story/stops.js` | tale | 450 | 1 | new: three stops, case cards, Sunday. **`stops` runs in the worker, `sunday` on the page** |
| `story/paper.js` | tale | 450 | 2 | new |
| `story/lines.js` | tale | generated | 2 | `lab/writing/*.json`, packed by `tools/pack-lines.mjs` |
| `story/bind/<file>.js`, ten files | writers | 200 each | 2 | one for each `lab/writing/<file>.json` |
| `stage/{builder,camera,kit,layout,lettering,lights,lod,material,plate,post,rig,textures,town,volume}.js` | stage | as they are | 1 | `docs/art/final/js/` |
| `stage/scenery.js` | stage | 150 | 1 | `docs/art/final/js/stage.js`, renamed |
| `stage/stage.js` | stage | 450 | 1 | the rest of `docs/art/final/js/main.js` |
| `stage/fixtures.js` | stage | 400 | 1, 2 | new: shutters, the site state texture (windows, lamps), boats |
| `stage/print.js` | stage | 200 | 1 | new: the second lettering atlas, for player laws and changed signs |
| `stage/people.js`, `stage/cast.js` | cast | 300, 200 | 1 | `docs/art/final/js/people.js`, `cast.js` |
| `stage/props.js` | cast | 350 | 1 | hand props in `people.js` |
| `stage/beasts.js` | cast | 300 | 1 | animals in `cast.js`; hens and pigs are new |
| `stage/sets.js` | cast | 450 | 1, 2 | new: set pieces. Reuses the hutches, cages and pram taken out of `town.js` |
| `show/snapshot.js` | show | 150 | 1 | new, section 10.4, with `weatherFor` |
| `show/routes.js` | show | 300 | 1 | `STREETS` and `STAIRS` in `layout.js`; `LINK`, the street-to-stair joins, in the art `cast.js` |
| `show/staging.js` | show | 600 | 1 | new, section 11 |
| `show/gags.js` | show | 600 | 1, 2 | new, section 11.3 |
| `show/director.js` | show | 400 | 1 | new, section 10.3 |
| `show/thread.js` | show | 150 | 2 | new |
| `show/opening.js` | show | 300 | 2 | new, with `data/prologue.json` |
| `ui/style.css` | sheet | 500 | 1 | `docs/art/final/ui.css` |
| `ui/sheet.js` | sheet | 600 | 1 | `docs/art/final/js/ui.js` |
| `ui/cards.js`, `ui/counters.js` | sheet | 350, 200 | 1 | new |
| `ui/access.js` | sheet | 200 | 1 | new: focus, live region, captions |
| `ui/tiles.js`, `ui/book.js`, `ui/paper-view.js`, `ui/menu.js` | sheet | 300 each | 2 | new |
| `ui/built.js` | sheet | 250 | 2 | new: "How Claude built this" |
| `sound/audio.js` and its parts | sound | as delivered | 2 | `lab/audio/final/` |
| `sound/cues.js` | sound | 120 | 2 | new |
| `data/prologue.json`, `data/story.json` | term, sheet | generated | 2 | `tools/bake-prologue.mjs`; `making-of/story.json` |

Outside `game/`, never published:

| Path | Owner | What it is |
|---|---|---|
| `tests/<owner>/*.test.mjs` | each owner | unit tests, run in Node |
| `tests/gates/*.mjs`, `tests/players/*.mjs` | qa | the gate scripts named in `QUALITY.md`; scripted players |
| `tests/fake-claude.mjs` | qa | from `proto/platform/fake-claude.js` |
| `tools/pack-lines.mjs`, `tools/bake-prologue.mjs` | tale, term | generators for the files above |

The stage files are ported "as they are" with one exception: `town.js` loses everything that claims an event (section 10.6).

Not carried over: `proto/platform/{lab,sim-core,audio*,score}.js`, everything in `proto/render/`, `proto/compiler/` and `lab/readers/`.

---

## 3. Build order

### Wave 1: one playable week

**Done when** a fresh player opens `game/index.html`, sees the town with the rat bounty in force, types or taps a law, reads it back, seals it, watches the week with up to three stops, and sees Sunday's three lines naming a real person. It must work on a phone viewport and in a headless run.

- **Included:** the first problem only (rats); the prologue run live by the worker, with no opening film; tickets, free typing, the reading, offers, *Not what I meant* and *Leave it alone*; changes by typing; case cards; counters; Residents list; reload.
- **Records:** LAW, DRAFT, WHY, IDEA, LEDGER, TREASURY, CLAIM, RELEASE, LOOSE, SUPPER, TRUST, STREET, PETITION, MONEY, HOLD, SOURCE, LOSS, LARDER.
- **On stage:** five changeable faces near the camera, the prop pool, state for each window and lamp, player laws printed on real walls, the church, the lock-up, the boundary stone and two more houses.
- **Rule features:** `scope`, plus `each` for households that own something, because "Every house must keep a cat" is a first-week ticket.
- **Gags:** hutches in the arch, queue with rats, release in single file, lent cat.
- **Left out:** opening, newspaper, sound, live Claude, builder, statute-book sheet, thread, Wilf's walk, weeks 2 to 10.

Order inside wave 1. Agents on one row work side by side.

| Step | Work | Unblocks |
|---|---|---|
| 1a | **shell** lands stubs: every wave 1 file, with its exports returning the fixtures in `tests/fixtures/`. **stage** lands `data/sites.js` and **town** `data/roster.js`, with final ids | everyone |
| 1b, first | **law**: `laws.js` with section 5.6. **record**: `records.js` with a do-nothing recorder. **tale**: `text.js`, `claims.js` | the engine port |
| 1b | **town** ports the engine with **every hook of section 6.8 and every `rec.*` call of section 7.3 already in place**, for both waves, and mends the faults of section 6.3. **clerk**, **stage**, **cast** port their files. **law**: `translate.js`, `guilt.js` | 2 |
| 2 | **record**: records and playback. **term**: one real week. **tale**: `stops.js`. **show** and **sheet** on fixtures | 3 |
| 3 | **shell** joins real parts; **qa** runs the scripted week in three browsers | wave 2 |

**The engine port has two agents, one after the other.** `town-port` started the port early, on its own. While `tmp/town-port/BUSY` exists, only `town-port` edits `game/sim/{data,cast,engine,people,firms,homes,talk}.js`. The agent labelled `w1-engine` must not start a second port. Until the file is gone it reads the code as it lands and writes independent checks in `tests/town/` (one waiting command at a time, at most ten minutes each). When the file is gone it reviews and tests the port against sections 6 and 7, mends what is wrong, and gives the report that later agents rely on. If the file is more than three hours old and nothing in `game/sim/` has changed for 30 minutes, it finishes the port itself.

**Why the hooks come first.** Features and records touch the same dense functions as the engine. So `town` alone edits `engine`, `people`, `firms`, `homes` and `talk`, once, and after step 1b `law` and `record` work only in their own files. A missing hook or call is reported to the orchestrator, and `town` adds it.

`tests/fixtures/` holds one real `WeekResult`, one `Reading` of each status and one `Snapshot`. **qa** makes them as soon as step 1b runs, replacing hand-made ones. No interface work waits for the engine.

If the offline reader is not ready in time, wave 1 goes ahead with the pocket book, wishes, noun shelf and tickets. `clerk.read` keeps its promises without it, only less well.

### Wave 2: everything else, in this order of value

1. **term, show, tale:** five weeks, letters, mercy, winning and losing; mend; RERUN for the cards (section 8.6); the remaining gags.
2. **law, town:** Tier 1 features, then `strays`, `each`, `purse`, `kind`, `name`, `other`, `ladder`, `wages`, `delay`. Wilf's walk.
3. **record** and the ten **writers**: record groups A to E (section 7.4), then binders.
4. **show:** opening, thread. **sheet:** paper, statute book, builder tiles, menu. **sound.**
5. **clerk, shell:** live Claude. **term:** ten weeks, Ottilie's schemes.
6. **sheet:** "How Claude built this".

A feature, record, gag or line ships only when its test passes. Nothing is half on.

---

## 4. Shared vocabulary

### 4.1 Time

- A day has 12 **slots** of two hours. Slot 0 is midnight to two. A week has 84.
- `day` counts from the town's founding; `day % 7 === 0` is Monday.
- Five-week towns run the prologue on days 0 to 20, so week 1 starts on day 21. Ten-week towns run one calm week, so week 1 starts on day 7. `term.base` holds that day. Prologue weeks are numbered -2, -1 and 0; the calm week is 0. Every claim may cite them. Interfaces show the **week number**; the log holds the **day**.
- A law sealed on Monday is in force from slot 0 of that Monday until repealed or expired. Laws begin and end only on Mondays.
- **Decisions taken at dawn are recorded in slot 3, daybreak.** The engine decides breeding, releases, hiring and moves in slot 0. The recorder stamps them 3 (section 7.2), and everything on stage and in print uses that hour.
- The ship calls on Tuesday and Friday.

### 4.2 Money

One engine coin is sixpence. **Simulation, log and messages use engine coins**, which may be fractions. Rules use shillings (`coin`) and sixpences. Only `story/text.js` turns coins into words.

### 4.3 People

| Id | Who |
|---|---|
| 0 to 202 | residents. The twelve named ones hold ids 0 to 11, in DESIGN's order. **Name, role, founding trade and look belong to the id, the same in every town** (`data/roster.js`). The town code varies temperament (except the twelve), homes, ties and money |
| 203 to 262 | strangers: sailors and visitors. The engine's own negative ids are converted at the log and at playback |
| -1 | the town |
| -2 | the ship |
| -9 | nobody, or unknown |

An id means the same person in the log, in playback, on stage and in the interface.

```js
// data/roster.js: no imports, no code
ROSTER: { name, role, trade, look: { ...as TRADE in the art cast.js } }[227]     // 203 residents, 24 strangers
CAST: { NESSA: 0, ODO: 1, DORCAS: 2, IVO: 3, MAGDA: 4, LUSK: 5, WILF: 6, RUTH: 7, HECTOR: 8, LETTICE: 9, JORY: 10, OTTILIE: 11 }
```

**`role` is what is printed** ("rat catcher", "vicar"). `trade` is what the law sees, and hiring or the register may change it. Clothes follow the founding look, whatever the trade becomes. Anyone who re-registers is described by role, and the new trade is the joke.

**The twelve must stay themselves.** In the engine as it stands, hiring turns labourers into weavers, and after three weeks 0 to 5 of the 203 were still labourers (*measured*, 20 runs). So a resident may have:

- `post: true`: never `seeking()`, never hired. Wilf, Lusk, Ruth, Hector, Ottilie and Nessa. Jory may be hired; it suits him.
- `stipend`: coins a week from outside the town, never from the chest, for those of them with no other living. `town` sets it so that nobody of the twelve starves in the calm week.

Lusk, Ruth and the others can still register as bakers when a law makes that pay.

### 4.4 Places

The engine moves people between four **quarters**: 0 quay, 1 market, 2 hill, 3 beyond. Everything else uses **spots**, defined once in `sim/data.js` as `SPOTS`. A law's places are a bit mask of spots.

| Spot | Name | Quarter | Rule words that include it |
|---|---|---|---|
| 0 | beyond the boundary stone | beyond | none: the law stops there |
| 1, 2 | Cod Row, Net Lane | quay | `cod_row`, `net_lane`, `street` |
| 3, 4 | Hook Street, Well Lane | market | `hook_street`, `well_lane`, `street` |
| 5, 6 | Bell Street, Chapel Rise | hill | `bell_street`, `chapel_rise`, `street`, `hill` |
| 7 | market stalls | market | `market`, `shop` |
| 8 | square | market | `square`, `market`, `street` |
| 9 | tavern | where the firm stands | `tavern` |
| 10 | bakery | where the firm stands | `bakery`, `shop` |
| 11 | workshops | where the firm stands | `shop` |
| 12 | granary | quay | `granary` |
| 13 | courthouse | hill | `courthouse` |
| 14 | docks | quay | `docks`, `harbour` |
| 15 | boats | quay | `harbour` |
| 16 | fields and woodyard | hill | `hill` |
| 17 | church | hill | `church`, `hill` |
| 18 | the arch under Hook Street. Nessa's home is here, so what she breeds and releases happens here | market | `hook_street` |
| 19 | lock-up | hill | none |

`home` means inside one's own house, and `town` means every spot but 0. `school`, `beach`, `mill`, `lighthouse` and `well` are scenery that no resident visits, so the reading says so under `absent`. Until `scope` is built, a place narrower than a quarter does not run.

```js
SPOTS: { id, key, quarter, name }[]      // name as printed: "Hook Street"
spotMask(ruleAt: string[]) -> int
```

### 4.5 Sites: one table for doors, signs and shops

`data/sites.js` is data only, so both the simulation and the stage may read it. `stage/town.js` builds from it, `sim/cast.js` puts homes and firms in it, `show/routes.js` finds doors in it. **stage** owns it. Ids and capacities are fixed in step 1a; positions may still move.

```js
SITES: { id, kind, street: 0..6, spot, quarter,        // at most 64 sites; id is the index
         homes,                                        // most households it holds
         trade: string|null,                           // the firm kind it is built for
         door: { x, z, yaw }, back: { x, z, yaw } | null,
         sign: { x, y, z, yaw } | null,                 // where its board hangs. Lettering slots are handed out as names change
         chimney: [x, y, z] | null,
         queue: [[x, z], ...], seats: [[x, z, yaw], ...], stall: { x, z, yaw } | null }[]
```

| `kind` | Number | What |
|---|---|---|
| `house` | 31 | the 29 in the final scene, and two new ones: one on Net Lane, one on Well Lane |
| `landmark` | 9 | granary, courthouse, church, lock-up, The Loophole, market, docks, boundary stone, the arch. **Church, lock-up and stone are new; stage builds them in wave 1** |
| `cellar` | 3 | the coloured cellar doors under Hook Street, as weavers' shops |
| `jetty` | 3 | one for each fishing boat |
| `yard` | 4 | three farms and the woodyard, on the hill |
| `pitch` | 8 | open ground where a firm can set up: two in each quarter, two past the stone. Used by `relocate`; the sign and stools come from `sets.js` |

**Homes: exactly 84,** six of them empty at the start. Each has `{ id, street: 1..6, number, site }`; `number` runs along the street and gives next-door order. The number on each street follows what the models hold, at most three households a house:

| Street | Path in `layout.js` | Houses | Holds | Homes |
|---|---|---|---|---|
| Cod Row | `quayW` | 6 | 18 | 16 |
| Net Lane | `west` | 4, one new | 12 | 12 |
| Hook Street | `high`, with the three houses at its east end and the square | 8, and the arch | 25 | 19 |
| Well Lane | `mid` | 3, one new | 9 | 9 |
| Bell Street | `upper` and `court` | 7 | 21 | 19 |
| Chapel Rise | `west2` | 3 | 9 | 9 |

So each quarter has 28 homes, close to what the engine founds at random.

**Firms: 21,** as `FIRMS` in the engine's data: 4 bakeries, 3 taverns, 5 weavers, 3 farms, 3 boats, 2 smithies, 1 woodyard. Each has a `site`. The Loophole is one tavern; the other two, the bakeries, the smithies and two weavers have ground floors in houses. `split` and `front` stay on the same site; `relocate` takes a free pitch, or a free ground floor if one exists.

---

## 5. The clerk and the rule language

`clerk/words.js` and `clerk/rules.js` are the language. If this section and those files disagree, the files win. This version is generated from them.

### 5.1 A rule

```
{ do,                                   required
  act?, obj?, that?, for?, about?,      what is done, to what
  words?,                               a habit, with act 'custom' only
  amt?:   { n, unit, per?, of?, good?, each? },
  who?:   [1-6],  is?: [1-2],           who must obey
  to?:    [1-4],                        to whom, or who receives
  at?:    [1-6],  when?: { hours?: [from, to], days?: [1-7], season?, weather? },
  if?:    [1-3 of { k, op?, n?, obj?, of?, per? }],
  after?: { ev, obj?, days?, by?: 'self'|'anyone', none?: true, near?: 'street' },
  unless?: [1-4 scopes],                a scope is any of who is obj that to at when if after
  pen?:   step | [2-3 steps],           step: { kind, n?, unit?, good?, to? }
  reward?: int | { n, unit, good? },    for whoever reports it
  weeks?: 1-52 }
```

`obj` is one word or a list of 2 to 6. Hours are 0 to 23, `[from, to]`, and may cross midnight. Unknown keys are errors.

| Field | Words |
|---|---|
| `do` | ban require tax subsidise bounty cap floor ration schedule license award first |
| `amt.unit` | coin sixpence pct item hour person time day |
| `amt.per` | item sale person day week month year |
| `amt.of` | now usual last cost wage |
| `amt.each` | person household street firm |
| `is` | drunk in_debt on_duty idle armed homeless hungry unpaid fined |
| `that` | loose unsold empty seized stolen smuggled |
| `to` | any word from `who`, `is` or `at`, and finder victim informer town maker |
| `at` | market tavern granary courthouse docks church school bakery square street harbour beach hill home mill lighthouse shop well town cod_row net_lane hook_street well_lane bell_street chapel_rise |
| `when.days` | mon tue wed thu fri sat sun weekend weekday market_day festival holy_day |
| `when.season` | spring summer autumn winter |
| `when.weather` | rain storm fog snow heat |
| `if.k` | price qty wealth age kept stock hours (with a figure); owns licensed |
| `if.op` | gt gte lt lte |
| `after.ev` | fire theft eviction brawl hunger ship storm price_rise fine, or any action except `custom` |
| `pen.kind` | fine warn jail seize banish shame labour close dismiss |

**Largest amounts:** coin 999, sixpence 1999, pct 100 (1000 with `of`), item 999, hour 24, person 203, time 99, day 365.

**What each kind of law needs**

| `do` | Meaning | Needs |
|---|---|---|
| `ban` | may not | an action; no amount |
| `require` | must | an action; an amount must suit it |
| `cap`, `floor` | at most, at least | an action and a fitting amount; a floor above 0 |
| `ration` | so many each | a thing, `item`, and `per` day, week, month or year; no action |
| `schedule` | only at these times | an action and `when`; no amount |
| `license` | only with a licence | an action; the fee is in money |
| `tax` | pays the town | an action, and money, percent or goods above 0 |
| `subsidise` | the town pays people | money, percent or items above 0 |
| `bounty` | the town pays for each one | an action, and money or goods above 0 |
| `award` | a thing goes to somebody | a thing, its state (`that`), and one `to`; no action or amount |
| `first` | served first | `who` or `is`, and one of buy, pay, hire, enter, sell, rent |

**Money** fits: sell buy swap rent raise hire pay lend own hoard gamble carry earn give. **Hours** fit: work open noise patrol sleep. **Persons** fit: gather enter hire live attend loiter help. **Days** fit: pay borrow lend evict return live. `finder`, `victim`, `informer` and `town` receive only fines, taxes and awards.

**People** (`who`). Brackets show the engine's trade, or `!feature` where one is needed.
everyone, baker, fisher, farmer, tavernkeeper(publican), weaver, smith, woodcutter, landlord, labourer, docker(labourer), sailor, visitor(sailor), guard(!patrol), merchant(!scope), shopkeeper(!scope), employer(!scope), worker(!scope), tenant(!scope), unemployed, rich, poor, household, thief(!ladder), smuggler(!ladder), magistrate(!scope), neighbour(!after), owner(!scope), child(!age), adult(!age), elder(!age), parent(!family), single(!family), married(!family), widow(!family), newcomer, miller, carpenter, butcher, priest, musician, physician, teacher, beggar.
Nobody in Port Verbatim is a: newcomer miller carpenter butcher priest musician physician teacher beggar. Such a law is legal and touches nobody.

**Things** (`obj`) with the engine's goods in brackets where they differ: `bread`, `cake`, `flour` (grain), `grain`, `fish`, `food` (bread cake fish grain hen pig), `ale`, `gin`, `cordial`, `drink` (ale gin cordial), `wood`, `cloth`, `bucket`, `water` (bucket), `fire` (wood), `rat`, `cat`, `pig`, `chicken` (hen), `goose`, `animal` (rat cat pig hen goose), `luxury` (cake cloth gin), `coin`.
Not carried goods: goods house roof shop boat street person. None in town, so legal and never sent to the engine: meat pie egg milk cheese salt wine dog duck gull goat horse cart stone rope tool candle medicine weapon bell hat net rubbish land lamp well.

**Actions** (`act`). The last column lists features still needed; blank means it runs in today's engine.

| Action | Thing | Only for | Engine verbs | Needs |
|---|---|---|---|---|
| `sell` | needs a thing |  | sell |  |
| `buy` | needs a thing |  | buy |  |
| `swap` | either |  | swap |  |
| `make` | needs a thing |  | make |  |
| `own` | needs a thing |  | hold |  |
| `hoard` | needs a thing |  | hold |  |
| `breed` | needs a thing | rat cat dog gull pig chicken goose duck goat horse animal | breed |  |
| `kill` | needs a thing | rat cat dog gull pig chicken goose duck goat horse animal fish | surrender |  |
| `catch` | needs a thing | rat cat dog gull pig chicken goose duck goat horse animal fish | gather |  |
| `surrender` | needs a thing |  | surrender |  |
| `release` | needs a thing | rat cat dog gull pig chicken goose duck goat horse animal | release | strays |
| `import` | needs a thing |  | import |  |
| `export` | needs a thing |  | export |  |
| `smuggle` | either |  | import export | name |
| `steal` | either |  | steal |  |
| `rent` | either | house shop boat land horse street | let |  |
| `raise` | needs a thing |  |  | raise |
| `pay` | no thing |  | work | wages |
| `hire` | no thing |  | hire |  |
| `dismiss` | no thing |  | dismiss |  |
| `work` | no thing |  | work |  |
| `open` | either | shop | operate |  |
| `noise` | no thing |  | operate |  |
| `music` | no thing |  | operate |  |
| `report` | no thing |  | report |  |
| `evict` | no thing |  | evict |  |
| `give` | either |  | gift |  |
| `lend` | either |  |  | name |
| `borrow` | either |  |  | name |
| `return` | either |  |  | delay |
| `accept` | either |  | gift | other |
| `live` | no thing |  | dwell |  |
| `gather` | no thing |  |  | be |
| `enter` | no thing |  |  | be |
| `leave` | no thing |  |  | be |
| `loiter` | no thing |  |  | be |
| `attend` | no thing |  |  | be |
| `sleep` | no thing |  |  | be |
| `drink` | either |  | buy |  |
| `fish` | either | fish | gather make |  |
| `carry` | needs a thing |  |  | state |
| `patrol` | no thing |  |  | patrol |
| `search` | either | boat house shop person |  | patrol |
| `help` | no thing |  |  | help |
| `hide` | either |  |  | name |
| `mislabel` | either |  |  | name |
| `cheat` | either |  |  | measure |
| `fight` | no thing |  |  | be |
| `earn` | no thing |  | work |  |
| `moor` | either | boat |  | moor |
| `light` | either | lamp candle fire |  | custom |
| `clean` | either | street house shop well boat rubbish |  | custom |
| `repair` | either | house shop boat street net well tool roof |  | custom |
| `build` | needs a thing | house shop boat street well roof |  | custom |
| `dump` | either | rubbish fish food |  | custom |
| `feed` | needs a thing | rat cat dog gull pig chicken goose duck goat horse animal |  | custom |
| `wear` | needs a thing | hat cloth bell luxury weapon |  | custom |
| `show` | either |  |  | custom |
| `teach` | no thing |  |  | custom |
| `beg` | no thing |  |  | custom |
| `gamble` | no thing |  |  | custom |
| `insult` | no thing |  |  | custom |
| `gossip` | no thing |  |  | custom |
| `pray` | no thing |  |  | custom |
| `petition` | no thing |  |  | custom |
| `marry` | no thing |  |  | family |
| `inherit` | no thing |  |  | family |
| `custom` | no thing |  |  | custom |

**A habit** (`custom`) has 3 to 60 plain characters and at most 8 words, checked by `habitOk`. It is shown and never interpreted.

### 5.2 Changes, book, replies

```
Change     { op: repeal | suspend | amend | exempt,
             find: { do?, act?, obj?, who?, at?, id?, last?: true, all?: true },
             weeks?  (suspend),  set? (amend: amt who is obj at when pen reward weeks to words),
             scope?  (exempt) }
BookEntry  { id, text, rules, asleep? }
Reply      { read: exact | nearest | wish | decline, rules: [0-4], changes?: [0-2],
             offers?: [0-3 of { rules, changes?, lost }], lost?: [0-4], say? }
```

`validateReply` is the only gate into the game, for live Claude and local readers alike. Main exports, unchanged:

```js
validateRule(rule) -> string[]          validateReply(raw) -> { ok, value | errors, warnings? }
settle(rule) -> { rule, guesses }       parts(rule) -> { law, fine, informer, ends, gap, absent }
needs(rule) -> string[]                 clashList(rules) -> { a, b, kind, text }[]
fromShort(line) -> Rule[]               changeFromShort(line) -> Change
findLaws(find, book)                    applyChange(change, book) -> { ok, book, touched, errors }
describeChange(change, book) -> string  sameLaw(a, b) -> boolean
```

Shorthand is for our own files and tests: `require own cat amt=1i#household`, `ban noise h=20-0 pen=fine:100`, `repeal obj=rat`, `amend obj=rat set.amt=1c`.

Read-back faults to fix while porting: `if qty>=1/day` ("beyond the first no"), `owns:bread>=2` ("two bread"), a `cap` on owning none, and "Stray eggs belongs".

### 5.3 `clerk/clerk.js`

Runs in the worker. **It must always return something that can be sealed.**

```js
createClerk({ runs, translate, facts }) -> clerk
  // runs(rule) -> { ok, missing: string[] }   from sim/features.js
  // translate(rule, { id, facts })             from sim/translate.js, section 5.5
  // facts() -> TownFacts                       of the town as it stands
clerk.warm() -> void                     // once, after the first frame; later reads take milliseconds
clerk.read(text, ctx) -> Reading         // never throws. ctx: { book: BookEntry[], problem, week }
clerk.take(reply, text, ctx) -> Reading  // the same path for live Claude's reply
clerk.fromRules(rules, changes, text, via, ctx) -> Reading     // tickets, builder, mend
// also exported by the module, for term:
overlaps(ruleA, ruleB) -> boolean        // same act, and things, people, places and hours that meet
```

```js
Reading {
  status: 'law' | 'most' | 'wish' | 'change' | 'nothing',
  typed: string,                    // exactly as typed, at most 400 characters
  sheet: Sheet | null,              // what the seal would enact; null only for 'wish' and 'nothing'
  parts: Parts[],                   // from the rules the engine will run, after translation
  figures: string[],                // "from 12 shillings to 6"
  guesses: string[], left: string[], gap: string, absent: string,
  pictures: string[],               // tile keys: 'rat', 'coin', 'crossed'
  say: string,                      // one remark by Mr Tench, or ''
  offers: Offer[],                  // 0-3
  did: Offer[],                     // 0-3 "Did you mean", behind Not what I meant
  same: { id, text } | null,        // a standing law one of whose rules `overlaps` a new one
  source: 'pocket' | 'reader' | 'shelf' | 'claude' | 'ticket' | 'builder' | 'mend' }
Sheet  { typed, toWit: string|null, rules: Rule[], changes: Change[], via, keepBoth: boolean }
Offer  { text, sheet: Sheet, left: string[], covers?: string }     // covers: "800 meals"
Parts  { law, fine, informer, ends }
```

Promises, each with a test:

- `sheet` is present, or `offers` has at least one entry, for **every** string, including an empty one, a single emoji and 400 random characters.
- Every rule in `sheet`, `offers` and `did` passes `validateRule` and `runs`.
- If the text names an animal, good, trade, place or common act, every offer mentions it or something of its kind. Otherwise `status` is `'nothing'` and it counts as a refusal.
- `parts`, `figures`, `left` and `absent` come from `translate`, so they describe the rule that will run.
- **A change is tested by its result.** The clerk applies it to a copy of the book, then puts every rule it touched through `validateRule`, `runs` and `translate`. `validateChange` alone lets through exceptions the engine cannot run.
- `runs` judges a whole rule, because a feature may be built for one case only. So `take` filters live Claude's rules with it again, even though the prompt already lists the features.
- `sameLaw` in `rules.js` means *identical* and is for tests. "A new law replaces the old one" uses `overlaps`.

Order of work: pocket book, change, reader, wish, noun shelf, then the week's own ticket. A rule that does not run is replaced by its nearest that does, with the loss named in `left`.

**What the offline reader must export.** Whatever its insides, `clerk/offline/index.js` provides:

```js
ready() -> void                // from hear.js and reader.js
read(text) -> { read, rules, changes, lost, conf: 0..1, others: { rules, changes, lost, conf }[] }
```

`conf` only orders the alternatives. It never hides the reading, because a sure reader can be wrong.

### 5.4 `clerk/shelf.js`, `clerk/builder.js`, `clerk/prompt.js`

```js
pocket(text, problemId) -> { rules, changes, left } | null    // each problem's 50 likeliest wordings
shelf(noun) -> { text, short, left }[]                        // 2-3 tested laws for each noun
wish(text) -> { say, offers } | null

sentence(rule) -> { slots: { key, text, tile }[] }
choices(rule, slotKey, runs) -> { value, text, tile, ok }[]
change(rule, slotKey, value, runs) -> { rule, moved: slotKey[] }   // always valid and runnable

buildPrompt(text, { have, book }) -> string                   // from lab/clerk, tested as shipped. have: features built, from boot
buildRetry(text, reply, errors, opts) -> string
openReply(raw, { have }) -> { ok, value, dropped, errors }
```

### 5.5 `sim/translate.js`

The only place where a rule becomes engine laws.

```js
translate(rule, { id, facts }) -> { laws: EngineLaw[], rule: Rule, left: string[], figures: string[], absent: string, used: Facts }
factsOf(town) -> TownFacts { day, price: {good: {now, usual, last}}, rent: {now, usual, last}, wage, blocks: {firmKind: n} }
```

`rule` is what will really run; the reading is made from it. Translation is pure: same rule and facts, same laws. Every law it returns has passed `validate()`, so nothing can throw inside `enact`. What `validate` refuses is dropped and named in `left`.

**A relative amount is measured once.** "Halve the rents" means half of the rent on the day it was sealed. `used` holds the figures a translation read. `term` stores them in `LawRecord.facts`, and every later Monday translates from those, never from the day's prices. They are measured again only when a change sets a new amount. "Not on the docks" must not halve the rent a second time.

| Rule | Engine law |
|---|---|
| `ban`, `require`, `cap`, `floor`, `ration`, `license` | the same effect |
| `tax` | `tax` |
| `subsidise`, `bounty` | `subsidy` |
| `schedule` | `ban` outside the hours given |
| `award`, `first` | need `strays`, `order` |
| shillings, sixpences | times 2, times 1 |
| "a day" on holding, rent or the poll | times 7; "a month", a quarter; "a year", one part in 52 |
| "a day" on opening or working | divided by the blocks open in a day |
| `kill`, `surrender` in a bounty | `surrender` |
| a ban on killing | `ban` on `gather` and `surrender` |
| percent `of` now, usual, last | a fixed sum from `facts`, printed in `figures` |
| goods the town lacks | no engine law; `absent` is filled in |
| odd hours | already widened by `settle` |

### 5.6 Engine laws

As `validate()` in `sim/laws.js` checks, with **law**'s changes. The limit of 500 coins is raised to 2,000 for `amount` and `fine`, because the rule language allows 999 shillings and today a 300-shilling bounty throws. `weeks` is no longer sent (section 6.4):

```
{ id, text?, effect: ban|tax|subsidy|cap|floor|ration|license|require,
  on: { verb: [..], good?: [..], noise?: 0-10 },
  who?, exempt?: { trade?, place?, moneyOver?, moneyUnder?, jobless?, homeless? },
  when?: { from, to }, days?: [0-6], place?: quarter,
  amount?: 0-2000, percent?: 0-100, over?, limit?, period?: day|week, flat?,
  fine?: 0-2000, enforce?: 0-1 }
```

Verbs, the engine's own: work make sell swap buy gift lend gather breed release surrender report hire dismiss operate export import steal queue hold dwell reside employ let evict roam. `hold`, `dwell`, `reside` and `employ` are states, looked at when the inspector calls.

**law** adds, as features arrive: `statute` (id of the law it came from), `spots` (mask, replacing `place`), `exempt` as a list, `each`, `if`, `pen` (steps), `to`, `kind`, and `other`.

**Position, bit and key.** Today one number, `l.i`, does three jobs. They part:

| Field | What it is | Used for |
|---|---|---|
| `l.i` | position in `book.laws`, renewed by `index()` | array access; `wished.l` within one slot |
| `l.bit` | one for each **statute**, 0 to 29 | blame (`touched`, `bits`), `off`, `only` |
| `l.key` | the engine law's id, such as `L3.2` | anything kept longer than a slot: breaches, licences, counts |

- `because()` therefore switches off a whole statute at a time, which is what a card needs to say.
- **The inspector's errand** (`usual`, `calls`, `premises`, `r.asks`, `mask`) becomes a set of positions, four 32-bit words, with its own flag for "the ordinary call". It no longer borrows bit 30.
- `MAX_LAWS` rises to 128, and one statute may become at most 8 engine laws; `translate` names the rest in `left`. Standing order takes bits too, so `enact` checks that all of it, `L0`, ten new laws and three duties fit in 30. If not, standing order shares one bit.
- **A breach stores `l.key`, not a position.** Sunday's breaches are judged at Monday's dawn, after the new book is in. A breach of a law no longer in force is dropped.
- **Duties the Crown imposes** during a problem are statutes too, with a `LawRecord` of their own, `C1`, `via: 'crown'`. They stay above `base`, so dodging them is explained like any other dodge, but the blame names `C1`. A stop about one gets the grey string and no mend.
- Where the engine tests `bits >> base`, it now tests `bits & B.news`, the bits of all statutes that are not standing order.
- **Upkeep is charged for each statute,** 12 coins a week, not for each engine law. A typed law that becomes four engine laws costs the same as any other.
- `LawBook` remembers licences and permits by key for the whole term, so a law set aside comes back with them. Its running counts start afresh.

**Added in wave 2 (24 December).** New files: `habits.js`, `whereabouts.js`, `dealings.js`, `penalties.js`, `counter.js`, all owned by law. New in an engine law: `needy: [facts]`, only with `on.verb: ['gift']` (to whom something must be given, or is paid for giving; acted out at four in the afternoon, nobody is blamed while nobody fits); `on.alias: true`, only on `sell` and `swap` (sold under a false name); `on.wild: true`, only on a reward for `surrender`. Facts about a person: `owes`, `hungry`. Role `priest`: the vicar. `factsOf()` also gives `top`, `most`, `did`, `states` and `open`, each of which may be missing. `translate().figures` may say plainly that the law touches nobody today, measured on Monday's town. `term.mending(stopId)` is `patches` as a generator, for a page without a worker.

### 5.7 Features

`sim/features.js` exports `runs(rule) -> { ok, missing }` and the hooks each feature adds to the engine. A feature is on the list only after it passes the four proofs in `lab/clerk/ENGINE.md`: it changes the named act in three of four seeds, `because()` names it, a harmless use leaves the hash alone, and a week with four such laws stays in time. A feature may be built for one case, as `each` is for households in wave 1; `runs` answers for the rule, not the code.

---

## 6. The simulation

### 6.1 World state

`Town` in `sim/engine.js`, as ported. Only the worker holds one. Numbers are doubles.

| Field | What it is |
|---|---|
| `s` | four 32-bit integers: the random state |
| `day`, `slot` | the clock |
| `treasury`, `store[good]` | coins in the chest; goods the town holds |
| `R[203]` | residents, below |
| `F[]` | firms: `id kind at spot site paper purse staff[] wage open[12] usual[12] stock[] price[] pot fee` |
| `H[84]` | homes: `id at street number site owner beds folk[] ask arrears shut burnt` |
| `strangers[]` | up to 60 sailors |
| `wild[good]` | animals loose |
| `street[good]`, `world[good]` | going price in town; abroad, against ordinary |
| `book` | the `LawBook`: engine laws, licences sold, ration cards |
| `crises[]`, `schemes` | problems running; ideas known, inventor and followers |
| `weeks[]` | one summary a week |
| `over` | null, or why the term ended |
| `rec` | the recorder, section 7. Never read by the simulation |

Resident: `id name trade home house job firm money stock[] hunger fatigue bored honesty daring sloth wit owl ties friends[] trust wary jail permits know[] from did[] ledger doing act`. **town** adds `role`, `post`, `stipend`, `age`, `street` and `named`. `home` is a quarter, `house` a home id.

### 6.2 `sim/engine.js`

```js
makeTown({ seed, data?, without? }) -> Town          // 203 people, cast, streets, flocks
town.enact(engineLaws, changed?)                     // the whole book, every time; kept ids keep their history. changed: section 6.6
town.startCrisis(crisis)
town.reseed(code)                                    // replaces s, and nothing else
town.stepSlot(); town.run(weeks)
town.hash() -> string                                // 8 hex digits
town.about(id) -> About                              // section 9
forkTown(town) -> Town                               // independent, same future, recorder off
```

**`forkTown`** makes a new `Town` with the right prototype and copies each field by hand: typed arrays by `slice`, maps and sets rebuilt, residents and firms one by one. It skips what is remade each block (`offers`, `taps`, `anyone`, `Z`, caches). **It may be called only between days.** Its test: four seeds, with laws, loans and a problem running; the copy and the original give the same hash after another week, and running one leaves the other's hash alone. The same test names every field of `Town`, so a new one cannot be forgotten.

Every act passes through `commit(verb, who, good, label, qty, price, place, covert, noise, payer, side, mask)`. Today it returns early when no law mentions the verb. **Records that must exist in a lawless town are therefore written by the callers, not here.** `commit` also cannot write a sale, because it never learns who bought. SALE is written where both sides are known: `take()`, `supplies()`, `circle()` and `rentDay()`. Swaps pass through the same four places.

### 6.3 What the simulation owes the design

Wave 1: the cast with hand-set temperaments, the six streets, house order, one resident in six with geese and about 50 loose, `reseed`, playback, and these faults mended:

| Fault | Mend |
|---|---|
| `explain()` keeps a scratch array in `this.rec`, the recorder's name. With a recorder there, the first week with a law crashes | rename it `this.scratch` |
| `hash()` includes `log.length`, so one more record changes the hash | leave the log out, **before any hash is stored** |
| `feel(r, d, why)` cannot say which law or person | `feel(r, d, why, { law, other })`. Filled for fines, taxes, payments, rent, evictions, brawls and reports. Elsewhere only the reason is printed |
| the same decision is worth a day, a unit or a block, depending on who asks | each `because()` call passes `per`: section 7.3, WHY |
| founding deals out trades in order, so ids 0 to 11 become bakers | found the town from the roster: firms and jobs go to the ids that hold those trades |
| `require` is judged only when its event happens; `lend` and `queue` are never assessed | until `duty` and `name` are built, `runs` refuses such rules and the clerk says so |

Wave 2: `sim/constable.js`. Wilf works 8 of 12 slots. Each Monday his beat moves to the newest law's spots and hours. The chance of catching an open breach is 0.9 in his street, 0.4 in his quarter, 0.15 elsewhere and 0.05 asleep, all scaled so the weekly average stays 0.4.

```js
beat(town, statutes) -> Int8Array(84)                // a spot for each slot, -1 asleep
chance(town, spot, slot) -> number                   // read by commit() in place of the flat rate
```

### 6.4 `sim/term.js`

```js
createTerm({ code, history?, without? }) -> Term
term.start(onDay?) -> Start                          // prologue, the pen, then history replayed. What boot returns
term.monday() -> Monday
term.seal(sheet | null) -> WeekResult                // null is Leave it alone. Runs stops() and guilty() at the end
term.patches(stopId) -> Mend[]                       // from the fork kept before the last seal; remembered
term.resign() -> Ending
term.letters() -> Letter[]
term.ending() -> Ending
term.town, term.before, term.log, term.book, term.week, term.over      // before: a fork from just before the last seal

Start      { simVersion, have: string[], prologue: LogSlice[], weeks: WeekResult[] }   // have: features built. weeks: [] in a new town
Monday     { week, of: 5|10, problem: { id, title, petitioner, line, spot, tickets: Offer[3], isNew },
             counters: Counters, book: LawRecord[], mend: Mend[], facts }
Counters   { purse, bread, trust, causes: { purse: Cause[3], bread: Cause[3], trust: Cause[3] } }
Cause      { text, who, amount, claim }              // claim: section 8. law is named only where the record has one
Letter     { kind: 'warning' | 'loan' | 'ship' | 'scheme', from, text, claim }
Ending     { how: 'survived'|'tolerated'|'missed'|'below'|'bankrupt'|'famine'|'runout'|'resigned', week, counters }
```

`term` runs in the worker and uses `story/claims.js`, `story/text.js` and `story/stops.js` there, for causes, letters and cards. It keeps the whole term's log.

**When the pen changes hands,** after the prologue, `term`:

- sets the chest to 1,600 engine coins, and tops up the town store with grain until Bread is at least 5 days;
- clears `over`, `lastRevolt` and `book.broke`, restores the town's credit, and calls `reseed(code)`;
- counts no prologue Sunday towards any rule about two Sundays running.

Rules of the term, all from DESIGN section 8:

- Start with 1,600 engine coins and about five days of bread. Trust is 62 in a full term; in a first term, whatever the prologue left (59 or 60, *measured*).
- **Bread** is food in homes, shops and the town store, in days for the whole town: loaves, cake and fish at their worth, grain at half. Live animals do not count.
- **Win** on the last Sunday: Purse at 0 or more, Bread at 2 days or more, Trust at 40 or more. Verdict by Trust: 40, 46, 52.
- **Lose early:** Purse below 0 two Sundays running; a tenth of the town two days unfed on a Sunday; Trust below 25 two Sundays running.
- **Mercy,** first term only, once each: the loan of 600 engine coins, with landlords excused from the law that costs them most; 600 loaves in place of the first famine.

`term` decides these, not the engine's `over`, so that mercy can step in first.

**One sheet a week:** one law, one change, or one of each. `seal` applies changes, then the law, then translates the book from each law's stored `facts`. A new law that `overlaps` an old one replaces it, unless `keepBoth`.

**`term` alone counts weeks.** It works out each law's start and end, and leaves a law out of `enact` once it has ended or while it is set aside. The engine is never given `weeks`: it would count from the day it first saw the law, and a law set aside and resumed would start again. `applyChange` returns `asleep` as a number of weeks, and drops repealed laws. `term` turns the first into `{ untilDay }` and **keeps every ended record**, for the statute book and the paper.

```js
LawRecord { id: 'L3', n: 3, typed, toWit, via, rules, facts, week, start: {day}, end: {day, why} | null,
            asleep: {untilDay} | null, engine: string[], laws: EngineLaw[], bit,
            history: { week, op, oldText, newText, oldRules, newRules, text }[],     // text: what the player typed to change it
            guilty: { stop, from, to, omitted, text, week }[] }
```

`id` never changes, whatever is amended. The inherited law is `L0`; a duty of the Crown is `C1`.

### 6.5 `sim/problems.js`

```js
PROBLEMS: { id, title, crisis, weeks, petitioner(town, log) -> id, line, spot, tickets: { text, short: string[], signer }[3] }[]
orderFor(code) -> string[]     // 1000-2999: rats noise blaze bread sailors. 3000-4999: five, seeded, not opening on rats. 5000-9999: all ten, seeded
inheritedFor(code) -> { typed, short }
```

`short` holds rule and change shorthand: at most one of each, as on any sheet. In week 1: `['repeal obj=rat']`, `['amend obj=rat set.amt=1c']`, and `['repeal obj=rat', 'require own cat amt=1i#household']`, because each ticket replaces the old bounty. All pass the validator today. In the full order, bread, hoarding and unpaid are never neighbours, and none falls in week 1 or 10.

**The prologue's own settings.** With the rats problem as `crises.mjs` has it, 1,400 loose rats empty the chest on the first morning. The town then ends at its credit limit, bankrupt, with 0 to 5 breeders in four seeds: no film. These starting values were tried on ten seeds (*measured*):

```js
PROLOGUE = { code: null, seed, chest: 3400, credit: 0, loose: { rat: 200 }, room: { rat: 2 }, bounty: 4 }
```

**Corrected on 24 December with the real cast (*measured*):** at a chest of 2,800 the money ran out or breeding collapsed mid-prologue in 89 of 160 seeds. At 3,400 it held in 39 of 40, with 29 to 79 breeders. So `term` starts from 3,400 and confirms it (`tests/town/prologue.mjs from to chest`). The baker of the opening film imports `PROLOGUE` from `sim/problems.js` and does not keep its own copy, so film and game show the same town. Good towns so far, where Nessa breeds first: seed 6 at 3,400, seed 53 at either. `term` must pass `changed` to `enact`, or a repeal gets no reasons. The figures below are from the lab, at 2,800.

All ten ended solvent, at 28 to 255 coins, with 16 to 33 breeders and Trust at 59 or 60. Repealing the bounty then made 28 to 45 people let rats go. Halving it made nobody, because breeding still paid. **term** must repeat this with the real cast, then search seeds for one where Nessa breeds first.

### 6.6 Naming the cause: laws in force, and laws just ended

`because()` switches off one statute at a time and asks the person again. That finds laws **in force**. It cannot explain Nessa letting her rats go, because the law that explains it was repealed this morning. So for one week `term` also passes each changed law's old version:

```js
town.enact(laws, changed)     // changed: { law: 'L0', change: 'repeal'|'amend'|'suspend'|'expire', laws: EngineLaw[] }[]
                              // laws: the whole book as it would be with only this change undone
town.was: { law, change, book: LawBook }[]        // built at enact, dropped after 7 days
```

- After the usual pass, and only if it named nothing, `because()` puts each old book in place of `town.book`, asks again, and puts the real one back. If the person would not have done it, that entry reads `{ law: 'L0', change: 'repeal', instead, gain, per }`.
- **Keep the old versions in books of their own.** I first tried them as sleeping laws inside the real book. They were charged for upkeep and changed the town's hash. As separate books, 151 of 151 releases named `L0` in four seeds, and the hash was unchanged in all eight comparisons (*measured*).
- Copy `day`, `wd`, `load` and `broke` into the old book before asking. If the chest is empty, the old bounty would not have been paid either, and then nothing is named. That is correct.
- Any function that `because()` runs again must read `this.book` afresh. Several capture it in a variable today.
- `because()` is asked for the first act of each kind by each person each week, as now. `letGo()`, `status()`, `setHours()`, hiring and moving must ask it even when no law in force touched the act.

People who act because a law ended are not dodging. They get the flag `LAPSED`, not `DODGING`, and the first of them `INVENTOR`.

```js
guilty(event, record) -> { ruleIndex, field, from, to, omitted: string|null, wouldCover: Rule } | null
patches(before, event, record) -> Mend[]             // two at most, each run on a fork for one week
Mend { stop, text, sheet, was, now }                 // was and now: how many did it, before and after
```

`guilty` relaxes one part of the rule at a time (thing, action, people, place, hours, amount) and returns the first relaxation that would have covered the act. `from` and `to` index `typed`. Where no typed word is to blame, `omitted` holds the missing words for the caret. **It returns null for a change**: the card then shows the player's own words of repeal or amendment, with nothing ringed, and offers no patch.

**Patches start from the town as it stood before the seal,** `term.before`, not from today's, which has already lived the week. `was` is the week that happened. A patch is offered only if the fork shows fewer people doing it. The page may say what a patch *did in a trial week*; Mr Tench still never predicts.

### 6.7 Rules for simulation code

- Only `+ - * /`, `Math.sqrt`, `floor`, `ceil`, `trunc`, `round`, `abs`, `min`, `max`, `imul` and integer operations. No `sin`, `exp`, `pow`, `log`, `hypot`: browsers differ in the last digit.
- No `Date`, `performance`, `Math.random`, or sorting without a full tie-break.
- Randomness comes from `town.rnd()` only. The recorder and playback must not call it.
- **Recording changes nothing:** a town with the recorder off has the same hash, and so has one without `town.was`. This is a test.

### 6.8 Hooks

`town` calls these at fixed points; `sim/features.js` holds them. In wave 1 most do nothing. A hook that is not needed must cost one comparison: `if (H.term) ...`.

| Hook | Called from | May do |
|---|---|---|
| `found(town)` | after founding | give people ages and the like |
| `dawn(town)`, `slot(town, h)` | `dawn()`, `stepSlot()` | strays, wages due, moods wearing off |
| `term(town, r, act, good, slot, place) -> { gain, pen, bit }` | `put()` in `choose()` | add to the worth of an act: `duty`, `be`, `custom` |
| `did(town, r, verb, good, qty, ctx)` | end of `commit()` | counts, crowds, drink |
| `price(town, who, good, ask) -> ask` | `deal()`, `rentDay()`, wages | `raise`, `relative` |
| `other(town, verb, a, b)` | `take()`, `supper()`, hiring, `rentDay()` | the second person: `other`, `purse` |
| `sentence(town, r, payer, law, step) -> bool` | `punish()`, before the fine | `sentence`, `ladder`. True: handled |
| `scope(l, who, ctx) -> bool` | `covers()` in `laws.js` | lists of places, exceptions, states |
| `call(town, home, mask)` | `callOn()` | `each`, `property` |
| `duty(town, l)` | `settleDuty()` | who is short, and whom to fine |

---

## 7. The event log

### 7.1 Two stores, one id space

| Store | Holds |
|---|---|
| **Events** | plain objects, a few hundred to a few thousand a week |
| **Tables** | bulky facts in typed arrays: `SALE SUPPER MONEY HOLD PRICE INCOME VISIT SLEEP HOURS STOCK` |

The worker keeps the master copy for the whole term, and the page gets a copy of each week. Both are dropped when the term ends, because the newspaper may cite any week. Today's engine logs 116 to 495 notes and makes about 2,600 sales a week (*measured*, two seeds). A row of about 20 bytes puts a week of sales near 50 KB. Budget: 6 MB for a ten-week term, playback included.

```js
Event   { id, k: 'RELEASE', d: 23, s: 3, ...fields }
ref     'E1042'  an event      'SALE:4:1200'  table, term week, row
```

Event ids count up from 1 and never change on replay. Every event has `id k d s`. Money is in engine coins, people are ids, goods are engine names, spots are numbers, and laws are `LawRecord` ids.

### 7.2 `sim/records.js`

```js
createRecords(town) -> rec
rec.<kind in lower case>(fields) -> id          // rec.release({ who, good, n, spot })
rec.on -> boolean                               // false in forks. Callers test it before building bulky fields
rec.week(w) -> LogSlice { week, events: Event[], tables: { SALE: Columns, ... } }     // copied to the page, never transferred
nullRecorder() -> rec                           // every rec.<kind> exists and does nothing. Lands first, for the port
createLog(slices) -> Log                        // in the worker, on the page, in Node
log.add(slice)
log.person(id) -> { ledger: {law: coins}, made, lost, items: Event[] }
log.get(ref) -> Event | row
log.ask(query) -> number | string | id          // section 8.2, the only way to derive a figure
log.list(kind, where) -> Event[]                // same `where` as a query, in order of time. For binders, which must not step with nth
```

**LAW carries `do`,** the kinds of rule in it (`['bounty']`), so that nobody has to guess what a law was.

Records are written inside the simulation where the thing happens, never worked out afterwards from totals.

**When.** `dawn()` runs in slot 0, but the recorder stamps whatever is decided there with slot 3, daybreak. Where dawn code sets `town.slot` for one deal (a friend's sale at slot 6, supplies at 5, a night boat at 11), that hour is kept. So ids are not always in order of time. `log.ask`, and every `first`, sorts by day, then slot, then id.

**The recorder never lends its arrays.** `seal` transfers the `PlayRecord` and copies the `LogSlice`. Transferring the log would empty the worker's own.

### 7.3 Every record

`FACTS.md` speaks of 49 record types, but its table lists 53. All 53 are below, with two the counters need, LOSS and LARDER, and SENTENCE, added in wave 2. **Lines** counts the script lines that need each. **W** is the wave, with its group in wave 2.

| Kind | Fields | Written by | W | Lines |
|---|---|---|---|---|
| LAW | `law op: start\|amend\|repeal\|suspend\|resume\|expire\|exempt typed toWit oldText newText fine amounts supplied: {hour?, fine?} endDay` | term | 1 | 600 |
| DRAFT | `goods spots hours amounts typed` of the sheet being written. Made by the clerk, before the week runs | clerk | 1 | 37 |
| WHY | `who act good law change instead gain per joint first scheme`. `change` is null for a law in force, else what was done to it (section 6.6). `per` says what `gain` covers: `block day week unit once` | talk, `because()` | 1 | 99 |
| IDEA | `scheme act good who from nth law`. `from` -1 means they thought of it | talk | 1 | 20 |
| LEDGER | `who law sum total`, for each person and law at each week's end; every coin counted | engine, `account()` | 1 | 32 |
| TREASURY | `balance` each dawn; `sum why law who` for every movement, totalled by slot | engine | 1 | 24 |
| CLAIM | `who law good n act paid owed place` (place in line) | engine, `commit()` | 1 | 39 |
| RELEASE | `who good n spot home` | people | 1 | 12 |
| LOOSE | `good n when: dawn\|lawStart\|lawEnd law` | engine | 1 | 9 |
| SUPPER | table: `who ate good from: self\|friend\|firm\|town giver nights` (nights missed running) | people | 1 | 75 |
| TRUST | `who old new` each week's end; `who delta why law other` for each change of 1 or more, smaller ones summed by reason. `law` and `other` only where section 6.3 fills them | talk, `feel()` | 1 | 27 |
| STREET | founding: `home street number next`. Static | cast | 1 | 21 |
| PETITION | `who problem asks other good answeredBy` | term | 1 | 29 |
| MONEY | table: `who coins` at term start, at each law's start, each breakfast | engine | 1 | 9 |
| HOLD | table: `who good n` at each law's start and each evening; town totals | engine | 1 | 56 |
| SOURCE | `who good born caught bought stolen`, running since each law began | people | 1 | 11 |
| LOSS | table: `good n why: vermin\|spoiled\|fire`, each day | engine, `nature()`; homes, `blaze()` | 1 | 0 |
| LARDER | table, each day, for each food: `made landed eaten handed` | firms, people, engine | 1 | 0 |
| SALE | table: `slot seller buyer made named n price spot covert law`. `made` is what it is, `named` what it was called | people `take()`, `circle()`; firms `supplies()`; homes `rentDay()` | A | 121 |
| PRICE | table: `seller made named price` each day; `ship good price` | firms | A | 32 |
| STOCK | table: `firm good open close soldOutSlot` each day | firms | A | 24 |
| HOURS | table: `firm mask usual` each day; `usual` as it was before each law | firms | A | 49 |
| HOUSE | `home folk beds owner ask empty shut why burnt`, each dawn, only when changed; `who roofless` | homes | A | 43 |
| JOB | `firm who op: hire\|dismiss\|quit why`; each day `firm staff wage startSlot`; `who daysWorked` | firms | A | 46 |
| FIRM | `firm op: split\|front\|move\|back\|ruin\|open paper purse fee spot from staff` | firms | A | 35 |
| RENT | `home landlord payer form: rent\|board\|goods\|quiet asked paid owed` | homes | A | 22 |
| MOVE | `who from to fromSpot toSpot cost already` (who lived there) | homes | A | 26 |
| OFFENCE | `who law act good seen` | engine, `sin()` | B | 44 |
| FINE | `who law act good sum paid spot by payer days` | engine, `punish()` | B | 82 |
| SENTENCE | `who law act good kind n worth spot by payer`: every punishment but a plain fine (warn, jail, seize, banish, shame, labour) | penalties | B | 0 |
| PATROL | `spot checked`, each slot | constable | B | 7 |
| INSPECT | `home who law items: { good, n, shownAs }[] passed` | people | B | 25 |
| REPORT | `who about act law paid true` | talk | B | 38 |
| LEND | `from to good n outSlot backDay backSlot` | people | B | 10 |
| ITEM | `item good holders: { who, d, s, how }[]`, section 7.5 | records | C | 31 |
| SWAP | `a b gaveGood gaveN gotGood gotN spot covert law`. The engine prices a swap in coin and names no second good, so `got` is empty until it does | the same four places as SALE | C | 17 |
| QUEUE | `firm spot order: { who, since, got }[] turnedAway` | firms | C | 24 |
| SHIP | `cargo: {good: n} price sold buyers soldOutSlot` | engine | C | 13 |
| LANDING | `who good n declared due law` | people | C | 13 |
| MAKE | `firm good n unitCost` each day | firms | C | 11 |
| TAX | `who law good n sum` | engine | C | 13 |
| INCOME | table: `who source sum` each day; sources `takings wages bounty rent gift fine feed cost` | engine | C | 15 |
| VISIT | table: `who firm slot fromSpot`. Read from playback | playback | D | 14 |
| SLEEP | table: `who slot spot`. Read from playback | playback | D | 5 |
| WOKEN | `who home firm` | engine | D | 8 |
| LICENCE | `who law price left` | people | D | 9 |
| TRADE | `who from to law` | people | D | 6 |
| THEFT | `who owner good n back` (taking back one's own) | people | D | 6 |
| GIFT | `from to good n` | people | D | 1 |
| SAW | `who about act law forgone` | talk | D | 5 |
| BOND | `a b now turned: friends\|rivals why` on the day a bond changes side | talk | D | 5 |
| LOAN | `lender sum law` | term | E | 3 |
| END | `how week breadDays trust purse` | term | E | 21 |
| BOAT | `who order slot` of each who came to the quay; `arrangedDay` | term | E | 6 |
| RERUN | `law who? street? measure: coin\|sleep with without`, from a fork run without the law. Built first in wave 2, for the cards | term | E | 2 |
| HEAR | not built | none | none | 9 |

**A gain is not always a week's worth.** The engine works out opening hours for one day, a sale for one unit, a choice for one two-hour block, and hiring for a week. `per` says which. `weekly(event, log)` in `claims.js` turns `day` into seven, and `block` and `unit` into the number the log counts that week. For `once` it returns nothing, and a line that needs "a week" is not used.

### 7.4 What this buys, and what is dropped

Counted from the record list beside each line in `FACTS.md`:

| After | Script lines whose records all exist |
|---|---|
| Wave 1 | 86 |
| Group A | 285 |
| Group B | 386 |
| Group C | 509 |
| Group D | 565 |
| Group E | **591** |

**Dropped: HEAR, 9 lines.** Every resident knows every law at once, and changing that would change the whole simulation. No family is lost. The lines are `law-does-nothing-gossip-02`, `law-does-nothing-clerk-02`, `amended-gossip-05`, `amended-clerk-02`, `repealed-gossip-01`, `repealed-clerk-01`, `first-day-gossip-02`, `first-day-caption-01`, `first-day-petition-01`.

**If time runs short,** cut in this order. RERUN is not on the list, because the cards use it. Counted by program from `FACTS.md`. All 37 families survive all of it, though `run-out-of-town` keeps only 2 of its 8 lines without BOAT.

| Cut | Lines left | Family most affected |
|---|---|---|
| SAW | 586 | `informers`, 5 |
| LOAN | 583 | `bankrupt`, 3 |
| BOND | 579 | `false-reports`, `informers`, `trust-rising` |
| BOAT | 573 | `run-out-of-town`, 6 |
| WOKEN, SLEEP | 561 | `shifted-hours`, 6 |
| LICENCE | 552 | `licences` |
| TRADE, THEFT | 540 | several |
| ITEM | 509 | `circular-sales`, 14; `lending-before-inspection`, 17 |

A line also needs its condition written in code (section 8.3). A writer who cannot make a condition exact drops the line and lists it. Loosening one is not allowed.

### 7.5 ITEM: the same bucket

Goods are counts, so "the same bucket" needs an identity. The recorder keeps up to 64 tokens a week, and only for goods that a law in force names. A token is made when such a good is lent, or sold to somebody who may sell it on. It moves with whoever is handed the good. When a holder has several, the oldest token moves first. The simulation never sees tokens. **A line may say "the same" only about a token.**

---

## 8. How a sentence traces to events

Every number, name, place and hour on a card, in a letter, on Sunday or in the newspaper is a **fill** that carries its own proof. `ui/` cannot print a bare figure from the simulation: it accepts only `Claim`.

### 8.1 A claim

```js
Claim {
  line: 'release-on-repeal-gossip-03' | 'card.up' | 'live',
  text: string,                                  // as printed
  fills: { [slot]: { text, as, value, q } },     // as: how to print it: money name first street hour count good law weeks
  when: { q, op, value }[],                      // the conditions that made the line true
  refs: string[],                                // what a tap opens, most telling first
  frame?: string,                                // the fixed words around the fills. Needed by `check`; `c.make` sets it
  people?: id[] }                                // everyone involved, named or not (a petitioner, a speaker). For the three-lines-a-person rule
```

### 8.2 Queries

`q` is data, never code, so it can be stored and run again.

```js
{ k: 'RELEASE', where: { good: 'rat', d: [21, 27] }, get: 'sum', of: 'n' }             // 41
{ k: 'RELEASE', where: { good: 'rat', d: [21, 27] }, get: 'distinct', of: 'who' }         // 13
{ k: 'LEDGER',  where: { who: 0, law: 'L0' }, get: 'last', of: 'total' }                  // 118
{ get: 'minus', a: <query>, b: <query> }
```

| Part | Allowed |
|---|---|
| `get` | `count sum distinct first last max min nth` over records; `minus plus over` on two queries; `person place law term` for static facts |
| `where` | equality, a list, or `[from, to]` |
| `of` | a field of the record |

There is one implementation, `log.ask`, used to write the claim and again to check it.

**Goods are printed as things you can count.** The `good` printer in `story/text.js` gives "ten loaves", "a bolt of cloth", "two buckets", "a hen", and never "ten bread". Mass words are allowed only without a number.

**Worked example.** Printed: "Thirteen people let 41 rats go on Monday. Nessa Crake was first."

1. `count` is a distinct query on RELEASE: 13, printed as a word because it opens the sentence.
2. `total` is a sum of `n`: 41.
3. `name` is `first` of RELEASE, field `who`: 0, printed through `person`.
4. `when` holds that LAW `L0` ended that Monday, that no earlier RELEASE of rats exists since it began, and that `count` is at least 2.
5. `refs` is `['E1042', 'E1043', ...]`. A tap opens Nessa's release and flies there.

### 8.3 Binders

One function for each script line, in `story/bind/`. It returns every way the line is true this week, or nothing.

```js
export default {
  'release-on-repeal-gossip-03': (c) => c.each('RELEASE', { good: c.law.good, d: c.week }, (e) => ({
    fills: { first: c.first(e.who), count: c.words({ k: 'RELEASE', /* ... */ get: 'count' }) },
    when: [c.is({ k: 'LAW', where: { law: c.law.id, op: 'repeal' }, get: 'count' }, '>=', 1)],
    refs: [e.id], score: e.n })) };
```

- The helpers in `story/claims.js` build fills from queries. A binder cannot supply bare text.
- Every clause of the line's `when` in `lab/writing` becomes one entry in `when`.
- Fixed words are only as true as those conditions, and no program can check that. So a second person reads each `when` in English beside its code before the line ships, and signs the list in `tests/writers/reviewed.json`.
- After filling, check the word limit again. Too long means dropped, never cut.

### 8.4 `story/claims.js`

```js
claim(lineId, fills, when, refs) -> Claim
check(claim, log) -> { ok, bad: string[] }       // reruns every query, reprints every fill, compares
weekly(event, log) -> number | null              // a gain as a week's worth, or nothing
rows(log, ref) -> { title, facts: [label, text][], spot, who, slot }    // what a tapped claim shows
```

In development every claim is checked as it is made. In play, a claim that fails is not shown and is counted in `__stats.badClaims`.

### 8.5 The newspaper: `story/paper.js`

```js
compose(term: { log, book, ending, town: Names }) -> Paper
Paper { headline: Claim, lead: Claim, pairs: { wrote, toWit, did: Claim }[], best: Claim, correction: Claim, ads: Claim[2],
        verdict: Claim, hook: Claim, later: Claim[], shot: { slot, week, gag }, words: number, copyText }
choose(candidates, seen, seed) -> Claim[]        // the choosing rules in FACTS.md
```

`later` is *Where they are now*, one line for each person met. The front page is at most 170 words. The choosing rules in `FACTS.md` are binding: once each a run, one line for each event, nobody in more than three lines, the "never two from one row" table, and plain lines alone when hunger is news. With the same town code and the same laws, the same paper comes out.

**Live Claude's lead story** gets numbered facts, each already a fill, and must cite them as `{f1}`. The page puts the fills in. If what remains holds a digit, a number word, or a capitalised word that is neither in the facts nor starting a sentence, the local story runs. Its `line` is `'live'`, and it is checked like any other.

### 8.6 `story/stops.js`

Runs in the worker, at the end of `seal`, where the log, the laws and `guilty()` are.

```js
stops({ log, week, book, play, guilt, seen }) -> Stop[]      // 0-3. guilt: (event, record) => guilty(...)
sunday(week: WeekResult, history) -> { wrote, got: Claim, best: Claim, person: Claim, plain: boolean }      // on the page
Stop { id, kind: 'inventor'|'spread'|'payer'|'oddity'|'relief', slot, day, who, spot, gag, law, change,
       legal: boolean, guilt: Guilt | null,
       card: { who: Claim, words: { text, from, to, omitted }, did: Claim, up: Claim, paidBy: Claim | null },
       spreadCount: number[] | null, others: id[], thread: 'red'|'green'|'grey' }
```

**UP and PAID FOR BY.**

- In wave 1, `up` comes from LEDGER: coins the law itself moved. If that is nothing, `up` is a gain from WHY with its `per` ("4 shillings a day"). `paidBy` is null, and the card leaves the line out.
- In wave 2, `term` runs the week again on a fork without the law, once for each law a stop names, three at most. It writes RERUN: the difference in coin for the actor, and in coin and in hours of sleep for each street. "UP: 31 shillings. PAID FOR BY: Hook Street, in sleep" then has a record behind it. The worst-hit street needs WOKEN or SLEEP summed by street in both runs.
- These runs come after `WeekResult` has been sent, so nobody waits. Each arrives as `push: 'stop'` with the improved card. A card already open does not change. **`monday` and `ending` do not answer until the records are complete,** so the paper never depends on the speed of the machine. Sunday's three lines do not use RERUN.

Ranking is DESIGN section 9: gain, number affected, closeness to the law's words, familiarity, novelty. No dodge twice in a week. If more than 1 person in 20 missed supper on any night, `plain` is true and no stop may be comic. `legal` is false when the act was covert or an OFFENCE. A stop whose cause is a law just ended (`change` set) prints the player's own words of repeal, with no ring and no patch. When the cause is a duty of the Crown, the string is grey.

---

## 9. Worker messages

Requests carry an id and get one reply. Pushes have no id. `shell/host-client.js` turns them into promises, and falls back to running `sim/worker.js`'s handler on the page.

```js
page -> worker   { id, op, args }
worker -> page   { id, ok: true, value }  |  { id, ok: false, error: string }
worker -> page   { push: 'progress', done: 0..1 }  |  { push: 'ready' }  |  { push: 'stop', week, stop }  |  { push: 'log', text }
```

| `op` | `args` | `value` | Class |
|---|---|---|---|
| `boot` | `{ code, history? }` | `Start`, section 6.4: `{ simVersion, have, prologue: LogSlice[], weeks: WeekResult[] }`. With `history`, replays it, sending progress | long |
| `monday` | none | `Monday` | turn |
| `read` | `{ text }` | `Reading` | quick |
| `take` | `{ reply, text }` | `Reading`, for live Claude | quick |
| `rules` | `{ rules, changes, text, via }` | `Reading`, for tickets, offers, mend | quick |
| `choices` | `{ rule, slot }` | builder tiles | quick |
| `change` | `{ rule, slot, value }` | `{ rule, moved, reading }`, one word of the builder's sentence changed | quick |
| `about` | `{ who }` | `About`, as of Monday morning | quick |
| `seal` | `{ sheet }` or `{ sheet: null }` | `WeekResult`; only `play` is transferred | turn |
| `letters`, `ending` | none | `Letter[]`, `Ending` | turn |
| `resign` | none | `Ending` | turn |
| `patches` | `{ stopId }` | `Mend[]` | long |
| `scheme` | `{ pairs }` | `{ adopted, why }` | long |
| `history` | none | what a save needs, section 14 | quick |
| `warm` | none | nothing. Loads the reader and runs a throwaway town | long |
| `debug` | `{ what, ... }` | test builds only: `hash`, `state`, `setSeed` | quick |

```js
WeekResult { week, days: [from, to], hash, play: PlayRecord, log: LogSlice, book: LawRecord[], stops: Stop[],
             before: Counters, after: Counters, daily: { purse: Float32Array(7), bread, trust },
             over: Ending | null, ms }
About      { id, name, role, trade, home: { street, number }, age, wants, money, trust, friends, rivals, jail, named }
```

**Who goes first.** Long jobs pause at the end of each simulated day.

- **Quick** jobs run at the next pause, whatever else is going on. A newer `read` drops older ones still waiting.
- **Turn** jobs run in the order sent. They wait for `boot`, and they interrupt any other long job. `seal` cancels `patches`, `scheme` and `warm` left over from the week before; what a cancelled job had not finished is dropped.
- **Long** jobs run when nothing else waits. After each `seal` the worker starts on its own: first the RERUN forks, then the patches of the first stop, then of the others. Three stops can mean nine simulated weeks, so typing must never wait for them. `monday` waits only for the RERUN records and the first stop's patches.
- **While the prologue is still running,** `read` works as usual. If the law has a relative amount ("halve", "as usual"), its answer waits for `boot`, because the figures would be from the wrong day. Mr Tench is looking for his ledger.
- `boot` with `history` answers once, with every past week. The page builds `createLog([...prologue, ...weeks' logs])` from it. `playing`, `card` and `sunday` resume from `weeks.at(-1)`, and the paper can restage any week from its `play`.

**The person card has two sources.** By the time the week plays, the worker's town is already at Sunday, and showing that would spoil it. So `about` reads `term.before`, the town on Monday morning: money, trust and wants, labelled *on Monday*. What the person is doing now, and which law they are dodging, `game.js` takes from the `PlayRecord` and from log events up to the present slot.

**If the worker cannot start,** the same handler runs on the page. There it gives way every 2 slots instead of every day, because a whole day can block for 30 to 75 ms, and the sealing scene stays up until the week is done.

**Checks.** The worker validates everything it receives. `seal` accepts only sheets that pass `validateRule` and `runs`, so a page tampered with by hand still cannot leave the rule language.

**Speed.** One week with one law took 209 to 511 ms here, the first being slowest (*measured*). The sealing scene hides it, and stays up if it takes longer. `warm` runs after the first frame.

---

## 10. The week on stage

```
WeekResult.play + log  ->  director  ->  staging + gags  ->  Snapshot  ->  stage.apply()
     (worker)              what to show    who stands where    every frame     pixels
```

### 10.1 PlayRecord

Built by `sim/playback.js` during the week. Typed arrays, transferred, about 215 KB a week. The page keeps them all for the term, about 2 MB. `P` is 263: 203 residents, then 60 strangers. Cell `(slot, who)` is at `slot * P + who`.

```js
PlayRecord {
  P: 263, slots: 84, firstDay,
  act:   Uint8Array,    // index into ACTIONS
  spot:  Uint8Array,    // where, section 4.4
  at:    Int16Array,    // home id if inside a home, 256 + firm id if at a firm, else -1
  good:  Uint8Array,    // 255: none
  other: Int16Array,    // the second person, or -9
  flags: Uint16Array,   // INSIDE 1, ASLEEP 2, COVERT 4, DODGING 8, BREAKING 16, INVENTOR 32, CAUGHT 64, QUEUE 128, CARRYING 256, LAPSED 512
  firms: { open: Uint8Array, site: Uint8Array, sign: Uint8Array, queue: Uint8Array },   // 84 * firms. sign: the good it is sold as
  money: Float32Array,  // 7 * P, each breakfast
  ship:  Uint8Array,    // 84: 1 while she lies at the quay
  homes: { folk: Uint8Array, state: Uint8Array, animals: Uint8Array },                   // 7 * 84. state: SHUT 1, BURNT 2, TO LET 4, HUTCHES 8
  loose: Uint16Array,   // 84 * [rat, cat, hen, pig, goose]
  town:  Float32Array,  // 84 * [purse, bread, trust, noise]
  wilf:  Uint8Array,    // 84 spots
  cues:  Cue[] }
Cue { slot, act, who, spot, at, good, other, n, ref }    // moments to stage, each tied to a log event
```

**Where the acts come from.** Only some of the 55 `ACTIONS` are what a person is `doing` in a slot (sleep, work, buy, visit, breed and so on). The rest are decisions that pass through `tally()`: an owner renames cake at dawn, a neighbour lends a bucket an hour before inspection. Those arrive as cues. If a resident has both in a slot, the cell shows the most telling: an act done because of a law first, then an illegal one, then `doing`.

### 10.2 The pace problem, and the door rule

Eighty-four slots in 45 seconds leave about half a second each, and the town is 50 units wide. Nobody can walk to work in half a second. So the week is **not** played at an even pace.

- A **hold** shows one slot for 4 to 9 seconds, at a natural walk. Opening, stops and Sunday are holds.
- A **sweep** runs up to 30 slots in 2 to 4 seconds; journeys of the camera between stops take 1.4 seconds at most. The camera travels and people scurry like clockwork at up to 9 units a second.
- **One night at most in a sweep.** Thirty slots are two and a half days, and turning the light for each would flash the whole screen and redraw the town's shadow map (608,000 triangles) every time. So a sweep goes from the light it starts in to the light it ends in, through at most one night. Days in between show only on the day ribbon.
- **The door rule.** A resident may appear or vanish only through a door, at a stair top, in the arch, or outside the picture. Anyone who cannot reach the next place in time does one of these. Nobody pops, fades, or passes through a wall in shot.

Every resident still ends each hold where the simulation has them.

### 10.3 `show/director.js`

```js
plan(week, stops, { reduced, phone }) -> Segment[]
Segment { kind: 'hold' | 'sweep' | 'card', from, to, ms, shot, focus: { who?, spot? }, stop?: Stop, night: [from, to] }
createDirector({ stage, staging, onStop, onDay, onEnd }) -> { play(week, stops), frame(dt), resume(), skip(), faster(on), seek(slot), slot }
```

- 45 to 60 seconds with three stops, not counting time spent reading a card. The first named consequence comes within 15 seconds of the seal.
- The camera arrives before the act: a stop's shot starts at least 1.2 s before its cue. Moves take 2.4 s, or are cuts with reduced motion.
- During a card the clock stands still, and small idle movement goes on.
- With no dodge, the week still has one stop: its oddest true effect.
- It knows nothing of the game. `main.js` turns `onStop` and `onEnd` into the actions `arrive` and `ended` (section 12.1).
- **At each stop it takes a still** for the newspaper: `stage.capture(640, 400)`, kept as a compressed blob. The week is staged again for a picture only after a reload.

### 10.4 Snapshot

One object, made once and refilled every frame by `show/`. `stage/` only reads it. Layout lives in `show/snapshot.js`.

```js
Snapshot {
  t, slot,                                  // seconds; 0..84 with fraction
  hour, night, weather, rain,               // 0..24, 0..1, 'fair'|'rain'|'snow', 0..1. The light follows `night` exactly, with no fade of its own
  people: { n: 227,                         // 203 residents, then up to 24 strangers drawn
    x, z, yaw, speed: Float32Array,         // stage units; radians, 0 faces the audience; units a second
    pose, prop, face: Uint8Array,           // POSES, PROPS, FACES: calm glee cross worry sly
    phase: Float32Array,                    // 0..1 for poses with a beginning and an end
    look: Int16Array,                       // another person's index, or -1
    marks: Uint16Array },                   // HIDDEN 1, RIBBON 2, CULPRIT 4, NIGHTCAP 8, LANTERN 16, CHOSEN 32, HATLESS 64
  beasts: { n, kind: Uint8Array, x, z, yaw, speed: Float32Array, pose: Uint8Array, held: Int16Array },     // 0..220
  sites:  { windows, lamp, shutters, smoke, state: Uint8Array },   // by site id, 64 each. windows and lamp 0..255
  boats:  { n, kind: Uint8Array, x, z, yaw: Float32Array, lamp: Uint8Array },                 // up to 9: ship, fishing, rowing
  sets:   { gag, a, b: Int16Array, k: Float32Array, id: Int32Array, n },   // up to 24 set pieces; k runs 0..1; id: event
  signs:  { site, words }[],                                       // up to 12 boards that no longer say what they did
  notices: { law: 'L3', text, toWit, struck: boolean }[],          // up to 6 on real walls
  thread: { kind, points: Float32Array, k } | null,
  chest, sacks: number }                                           // 0..1, how full they look
```

Height is not stored: `stage` stands everything on `ground(x, z)`, and boats on `swell`. `boats` moves both the bones and `uBoats`, which draws the foam. The ship, the night boats and the rowing boat of the first and last scenes all come this way.

**Weather** is scenery. `weatherFor(code, week, problem) -> { kind, rain }` in `show/snapshot.js` is a pure function, always fair in the dry month and on the first week. It is not logged, so **no text may mention it**, and no act depends on it.

**Counts.** People are drawn one for one. Animals are drawn up to a limit, and any card or stone prints the true number.

| Kind | Rat | Cat | Hen | Pig | Goose | All |
|---|---|---|---|---|---|---|
| Most drawn | 96 | 24 | 24 | 12 | 64 | 220 |

Loose geese and geese kept at home are drawn before any others. The phone tier halves rats and hens.

### 10.5 `stage/stage.js`

```js
createStage(canvas, { tier }) -> Promise<Stage>              // looks come from data/roster.js, the same in every town
stage.whole -> Promise                      // everyone and every prop is built. The first frame does not wait for it
stage.apply(snapshot); stage.render(dt)
stage.shot(name, { focus, ms, cut })        // wide play close arch quay granary stalls court lane face; TALL versions on phones
stage.drag(dx, dy); stage.follow(who | null)
stage.pick(x, y) -> { kind: 'person'|'beast'|'firm'|'notice'|'stone'|'set'|'thread', id } | null     // nearest within 44 CSS px
stage.project(who) -> { x, y, visible }
stage.capture(w, h) -> ImageBitmap          // for engrave() in plate.js
stage.print(slot, { kind: 'notice'|'sign', text, toWit, struck })      // one region of the second atlas; at most one a frame
stage.setLoad(0..3)                         // what may change while running: section 15.1
stage.setInset({ top, right, bottom, left })                           // paper covers part of the view
stage.lost, stage.restore() -> Promise<Stage>; stage.dispose(); stage.stats
engrave(bitmap, w, h) -> Promise<Canvas>    // stage/plate.js, in slices of at most 8 ms
```

- **New town needs no new stage,** because looks belong to ids.
- **`restore()` builds the stage again.** The baked light and shadow maps exist only on the graphics card, and `Volume.bake` throws its source away. So it disposes, boots behind the curtain, and applies the last snapshot.
- **A tapped set piece or thread** returns its event's id, and the page opens that claim.

**Shared, frozen in step 1a.** Other owners may import exactly these from `stage/`: `ground`, `stairAt`, `STREETS`, `STAIRS`, `seaSdf`, `swell` (`layout.js`); `Builder`, `rng`, `vary`, `L` (`builder.js`); `P` (`kit.js`); `Rig` (`rig.js`); `LodIndex` (`lod.js`); `makePerson`, `POSES`, `FACES`, `SKIN`, `HAIR`, `CLOTH` (`people.js`); `U` (`material.js`, read only).

Rules from `STYLE.md` that code must keep: about 50 draw calls, no new transparent or glowing effects without saving their cost, one trade is one hat and one prop, shapes readable in outline.

**Held props change while people walk,** which the final scene cannot do yet, because props are built into each body. `stage/props.js` solves it with a pool, at no extra draw call, though not at no cost:

- All props live in the people's vertex buffer, each on one bone of its own. `LodIndex` already leaves out what is not in use.
- Handing somebody a prop sets that bone from their hand bone. Hats become a separate index range, so a hat can come off for a nightcap.
- **Faces change the same way.** Today brows, lids and mouth are carved into each body once. At the nearest detail level they become index ranges of their own, five for each person: calm, glee, cross, worry, sly. Further away one plain face is used. The case card depends on this, so **cast** builds it in wave 1.
- **The shadow pass needs its own `LodIndex`.** Today it draws one fixed list holding everybody. Idle props, spare hats and sleepers indoors would be drawn into every shadow frame. A `HIDDEN` state leaves them out of both lists.
- A change of prop, hat or face forces an update of both lists at once. Otherwise they are rewritten at most every 180 ms, and a handed-over loaf would appear late.
- The bone table grows from 12 rows (2,133 bones in use) to 20, which holds 5,120.

| Pool | Number | Pool | Number | Pool | Number |
|---|---|---|---|---|---|
| rat by the tail | 48 | crate | 16 | scroll | 8 |
| loaf | 40 | barrel | 12 | broom, hoe | 12 |
| basket | 40 | bundle | 16 | brush and pot | 4 |
| mug | 32 | log | 12 | signboard | 4 |
| lantern | 24 | cloth | 10 | stool | 12 |
| sack | 16 | bucket | 12 | bowl | 12 |
| net | 12 | cage | 12 | goose underarm | 12 |
| purse | 12 | pram, barrow | 8, 8 | nightcap | 16 |

If a pool is empty the person goes without, and the nearest to the camera are served first. **cast** must measure the cost against the final scene before wave 2 adds to it.

### 10.6 What the stage must not claim

The final scene was dressed for show. Before its light is baked, **stage** takes out of `town.js`, and **cast** out of the art `cast.js`:

- the hutches and caged rats by the arch, the sign *not mine*, the 14 rats on fixed paths, the pram of rats, the queue of people with rats, the man with the goose;
- the printed notices of a rat law, a goose law and a noise law;
- the boards *physic* and *cheese*. The town makes neither. Every shop board names a trade in `FIRMS` or its goods, or is blank.

The shapes go to `stage/sets.js`, and come back only when the log says so. The arch gets a front that swings.

**Changing words.** The first lettering atlas is drawn once and holds every word known in advance: goods, trades, *The Loophole*, street names. `stage/print.js` adds a second, 1024 × 512, with 6 notices and 12 signs. Each region is redrawn alone, during the seal where possible.

**Windows and lamps.** All glass shares one brightness today. A spare vertex channel now carries the site id for `GLASS` and `LAMP`, and the shader reads a 64-entry texture written from `snapshot.sites`. A lamp can burn by day. The glow baked on the street does not follow; accepted.

### 10.7 The seam between `stage/stage.js` (stage) and `cast.js`, `beasts.js`, `sets.js` (cast)

Added during wave 1, at the stage builder's request. This is what `stage.js` calls, and it binds both owners. It is small on purpose: how a body, prop or set piece works inside is yours.

```js
// stage/cast.js    createCast(b, rig, opt)      people, their faces, hats and the prop pool
// stage/beasts.js  createBeasts(b, rig, opt)
// stage/sets.js    createSets(b, rig, opt)
opt = { tier: 'high'|'medium'|'phone', atlas, first: [ids] }      // atlas: lettering regions, for b.panel(). first: people to carve first
each returns {
  items: Item[],                      // may grow while building
  build(n) -> left,                   // carve the next n things into b (n = 60 before the first frame). Returns how many are left, 0 when done
  apply(snapshot, dt, env),           // every frame: move bones, hide, show, swap. No allocation
  root(i) -> Object3D | null,         // the bone of person, animal or set piece i, null if not built or not shown. For picking, project() and follow
}
env = { t, wet, cam }                 // seconds; 0..1 rain falling (umbrellas, oilskins); the camera, for "nearest served first"

Item {                                // one thing LodIndex may draw or leave out
  root,                               // Object3D whose world position decides distance and culling
  lods: [[s, c, s, c, ...], ...],     // for each detail level, nearest first: pairs of index start and count in b. Body, then hat, then face. Swap the array to change face or hat
  hidden: bool,                       // true: in neither the picture nor the shadow
  changed: bool,                      // set true after touching lods or hidden: both index lists are rewritten this frame, and it is set back
  shade: [s, c, ...] | undefined }    // what casts the shadow; the last level if undefined
```

- `b` is the one moving Builder, `rig` the one Rig (20 rows, 5120 bones). Set `b.bone` before carving, put it back to 0 after. `b.ni` before and after gives a range.
- `rig.add(parent)` as before. New: set `o.sleep = true` on a bone and `rig.sync()` skips it and everything under it. Use it on hidden people, idle props, unused animals.
- Bones hang from the rig root (world space) or from each other. A prop in a hand: copy the hand's matrix, or hang it there.
- `stage.js` draws the brass disc under CHOSEN, boats, smoke, windows, lamps, shutters, boards and notices. You draw everything alive, everything held and every set piece.
- Stand things on `ground(x, z)`. It now also knows the two timber jetties.
- An empty stub (no such export) is fine: stage draws the town without it.

---

## 11. From an action to a picture

`show/staging.js` turns `(act, spot, at, good, other, flags)` into place, pose, prop and face. `show/gags.js` adds set pieces. Both are pure functions of the record, the log and time. **They may not invent an act.**

```js
createStaging({ play, log, routes, look }) -> { fill(snapshot, slot, dt, mode) }        // mode: hold | sweep
STAGING: { [act]: { place, pose, prop, face, gag? } }                                  // a row for every one of ACTIONS
```

### 11.1 Places to stand

`show/routes.js` owns every point a person can stand on, and every path. It reads doors, queues and seats from `data/sites.js`.

```js
anchor(spot, at, k) -> { x, z, yaw }        // k-th place: queue, stool, stall, desk, doorstep. The same k gives the same place
door(siteId, back?) -> { x, z, yaw }        // where people come out
path(from, to) -> Float32Array              // along streets and stairs
```

A queue's order is the order in the log. Two people never share an anchor. A friend stands beside a friend when both idle in one street.

### 11.2 Every action

Poses in **bold** are new and belong to **cast**. The rest exist in `people.js`.

| Action | Where | Pose | Prop | Seen as |
|---|---|---|---|---|
| `sleep` | home | hidden | | window dark |
| `idle` | own doorstep or street | stand, talk, sit | | neighbours chatting |
| `home` | home: a drink or a treat indoors | hidden | | window lit |
| `work` | the firm | by trade: hawk, sweep, fish, hammer | by trade | shop open, chimney smoking |
| `make` | home | hidden, or **carry** at the door | basket | chimney smoke |
| `buy` | shop counter | queue, then walk | basket, then the good | |
| `sell` | market stall | hawk | the good | goods on the stall |
| `swap` | over a wall | **hand over** | both goods | *swap* |
| `gift`, `share` | friend's door | **hand over** | loaf, basket | |
| `parcel` | docks: one cargo sent as many small ones | **carry** | crate | a long row of tiny crates |
| `lend` | lane, house to house | **run** | the thing lent | *lend* |
| `visit` | tavern | sit, laugh, cheer | mug | |
| `gather` | hill or quay edge | **crouch**, fish | cage, net | |
| `breed` | arch or home | **feed** | basket | *hutches* |
| `release` | own door | **open** | cage, open | *single file* |
| `surrender` | granary or courthouse | queue, **hold up** | rat, bucket, goose | *queue* |
| `export`, `import` | docks | **carry** | crate, barrel | the ship at the quay |
| `steal` | shop or home | sneak | sack | |
| `queue` | shop | queue | basket | |
| `hide` | home | sneak | sack | cellar hatch |
| `relabel` | shop front | **paint** | brush and pot | *signboard* |
| `covert` | back door | whisper | lantern | *back door* |
| `hoard` | way home | **carry** | sack | shutters bulge |
| `resell` | shop to courthouse | **push** | barrow | *barrows* |
| `hire`, `dismiss`, `quit` | firm door | point, shrug | bundle | *in and out*, only when both happen |
| `shift` | tavern | sit, laugh | mug, nightcap | *dawn lamps* |
| `relocate`, `reopen` (in the list, unused today) | street | **carry** | signboard, stool | *procession* |
| `split` | shop floor | **paint** | brush and pot | *chalk line* |
| `front` | shop front | stand | | *new name* |
| `register`, `permit` | courthouse desk | queue | scroll | |
| `rehouse` | old door to new | **carry** | bundle | *faces* |
| `vacate` | a room the landlord shuts | hammer | | boards on the window; plain |
| `report` | Mr Tench's desk | point | | |
| `falseReport` | Mr Tench's desk | point | | *pointing queue* |
| `caught` | where it happened | aghast, beside Wilf | | Wilf's hand on a shoulder |
| `jail` | lock-up window | stand, worried | | a face at the bars |
| `nightrun` | boat | **row** | lantern | *dark lanterns* |
| `circle` | over a wall | **hand over** | one loaf | *round and round* |
| `let`, `evict` | tenant's door | point | purse, bundle | plain |
| `empty` | shop: came to buy, found none | shrug | basket | plain |
| `rough` | under the arch | sit | bundle | plain |
| `shelter` | two meanings, told apart by the log. HOUSE: takes somebody in | **hand over** at the door | bundle | plain |
| | SAW: a witness says nothing | stand, back turned | | looks at the sky |
| `underpay` | firm door | shrug | purse | plain |
| `hungry` | doorstep | sit, worried | bowl | **plain, never with a gag** |
| `soup` | granary | queue | bowl | plain |
| `burnt` | home | aghast | bucket | smoke, charred timbers; plain |
| `brawl` | tavern | **shove** | | hats in the air |
| `ruin` | shop | sit, worried | bundle | boards up |

Names mislead: `empty`, `parcel`, `vacate`, `shelter` and `home` mean what is written here, which I took from the code. **A test fails if any entry of `ACTIONS` has no row.** Faces come from trust and money: up this week is glee, fined is cross, dodging is sly.

### 11.3 Gags

`gags.js` decides when and where; `stage/sets.js`, by **cast**, holds the shapes.

```js
GAGS: { [name]: { from(play, log, slot) -> { spot, at, who[], n, good, ref } | null, frame(set, k, snapshot), needs } }
```

A gag appears only while its cause is in the log, and ends with it. `ref` is that cause, so a tapped gag opens its event.

| Gag | Cause in the log | What must read with the sound off | Wave |
|---|---|---|---|
| hutches | at least 3 of an animal bred and held in one home | hutches stack up, the cellar glows, prams at the door. One hutch for every 4 animals | 1 |
| queue | 3 or more CLAIM in a slot | a tidy line, each holding the thing | 1 |
| single file | RELEASE | doors open in turn; animals leave in a line, past Wilf | 1 |
| lend | LEND, or a good held only at inspection | one thing runs down the lane, a house ahead of Wilf | 1 |
| barrows | `resell` | barrows from shop to courthouse | 2 |
| signboard | SALE where `made` and `named` differ | BREAD painted over as CAKE; same loaf | 2 |
| dawn lamps | HOURS outside `usual` | lamps at dawn, drinkers in nightcaps | 2 |
| procession | FIRM `move` | sign, stools and customers walk behind the owner | 2 |
| round and round | the same token sold on 3 times | one loaf back and forth over a wall | 2 |
| swap | SWAP | payment by the basket | 2 |
| back door | covert SALE | a queue at the back, none at the front | 2 |
| dark lanterns | LANDING, undeclared | dim lights on the water | 2 |
| chalk line | FIRM `split` | a line down the shop floor | 2 |
| new name | FIRM `front` | a new name over the same hands | 2 |
| pointing queue | REPORT, false, 3 or more | each points at the next | 2 |
| faces | a home over its beds | faces at every window | 2 |
| in and out | hired and dismissed within a week | one door, in and out | 2 |

Wave 1 has no LEND record yet, so the lent cat reads the loan straight from playback cues.

### 11.4 The path of one act, end to end

Nessa stops keeping rats:

1. Monday, dawn. The player has repealed `L0`. `chores()` finds that feeding rats no longer pays, and `letGo()` turns them loose.
2. `rec.release({ who: 0, good: 'rat', n: 24, spot: 18 })` returns `E1042`, stamped slot 3. No law in force touched the act, so `because()` asks again under last week's book. With the bounty back, she would have kept them. `rec.why({ who: 0, act: 'release', good: 'rat', law: 'L0', change: 'repeal', instead: 'keep', gain, per: 'once', first: true })` follows.
3. Playback sets her cell to `act: release, spot: 18, flags: LAPSED | INVENTOR` and adds a cue with `ref: 'E1042'`.
4. In the worker, `stops()` makes her the first stop. `guilty()` returns null for a change, so the card takes the player's own repeal. `WeekResult` carries it to the page.
5. The director starts the `arch` shot 1.2 s early.
6. Staging puts her at the arch door: pose `open`, prop `cage`, face `calm`. The gag draws 24 rats leaving in file.
7. The card prints claims whose `refs` begin with `E1042`. A tap on the rats opens the same event.

---

## 12. The game controller and the interface

### 12.1 `shell/game.js`

No DOM, no three.js, no timers. The browser and the bots both use it.

```js
createGame({ host, saves, claude, now }) -> game
game.state -> GameState                       // frozen; replaced on each change
game.on(fn) -> off
game.do(action) -> Promise<GameState>         // refuses, quietly, an action the screen does not allow
```

```js
GameState { screen, code, week, of, monday, draft: string, reading: Reading|null, offer: int|null, result: WeekResult|null,
            stops: Stop[], stop: int, sunday, letters, paper, ending, busy: string|null, slot: int|null,
            panel: { kind, id, data: object|null, busy: boolean } | null,
            claude: 'off'|'ready'|'thinking'|'slip', settings }
game.log   -> Log                             // the whole term, prologue included; grows with each week
game.weeks -> WeekResult[]                    // every week so far, plays included, for restaging and the paper
```

**Panels get their data from the state,** never from the worker directly. `open` sets `panel` at once with `busy: true`, asks for what it needs, and fills `data`:

| `panel.kind` | `data` |
|---|---|
| `person` | `About`, with `doing`, `dodging` and today's money added from `game.weeks` and `game.log`, and `log.person(id)` |
| `claim`, `goose`, `counter` | `rows(log, ref)` for each ref |
| `mend` | `Mend[]` for the stop |
| `tray` | the builder's `choices` for the tapped slot |
| `book`, `residents`, `menu`, `built` | null: the state already holds it |

| Screen | Leaves by |
|---|---|
| `curtain` | `loaded`: `opening`, or `problem` for a returning player, or the screen that was saved |
| `opening` | `ended` or `skip`: `writing` |
| `problem` | `write`: `writing` |
| `writing` | `read`: `reading`, `offers` or `change`. `leave`: `sealing` |
| `reading`, `offers`, `change` | `seal`: `sealing`. `reword`: `writing` |
| `sealing` | the week has come **and** `cried`: `playing` |
| `playing` | `arrive`: `card`. `ended`: `sunday` |
| `card` | `next`: `playing` |
| `sunday` | `next`: `letters` if any, then `problem` or `ending` |
| `letters` | `next` |
| `ending` | `again` |

**What the stage reports.** The controller has no clock and sees no pictures, so four moments must be told to it. In the browser `main.js` sends them, from the stage, the director and the crier. In Node `playTerm` sends them at once.

| `action.do` | Fields | Sent when |
|---|---|---|
| `loaded` | | the first frame is drawn and `boot` has answered |
| `arrive` | `stop` | the camera has reached a stop and its act has been seen |
| `ended` | | the opening, or the week, has finished playing |
| `cried` | | the crier has finished, or 6 seconds after the seal, whichever is first. `tts.speak()` resolves only when the words are spoken, and may never |

Each is ignored on any other screen, so a late one does no harm.

**What the player can do.** With the four above, these are all the actions there are:

| `action.do` | Fields | Effect |
|---|---|---|
| `skip`, `write`, `next`, `reword`, `leave` | | moves between screens |
| `type` | `text` | keeps the draft |
| `read` | | reads the draft |
| `ticket`, `offer`, `did` | `i` | a ready-made law becomes the reading |
| `build` | `slot, value` | changes one word of the sentence |
| `mend` | `stop, i?` | without `i`, opens the patches; with it, a tested patch becomes the reading |
| `keepBoth`, `spare` | `on`, `law` | keep the older law; leave a law out of a change |
| `consult`, `useClaude` | | live Claude, from week two |
| `seal` | | enacts `reading.sheet` |
| `open`, `close` | `panel, id` | any `panel.kind` above |
| `set` | `key, value` | sound, motion, text size, Claude |
| `resign`, `again` | `kind: same\|new\|ten` | ends; starts another town |

### 12.2 Interface modules

Each exports `mount(root, game, stage) -> { update(state), dispose() }`, and writes text with `textContent` only.

- `sheet.js`: problem, writing, reading, offers, change, letters. One red action a sheet. The box is 16 px and holds 400 characters.
- `cards.js`: case, resident, goose and claim cards; the culprits' rail; stamps PERFECTLY LEGAL and AGAINST THE LAW.
- `counters.js`: Purse, Bread, Trust and their three causes. Shows `monday.counters`; moves only when a cue on stage arrives.
- `menu.js`: also places the platform's Share button, `<claude-share>`, here and on the ending. `index.html` declares nothing; the page is published with `ui: { claims: 'all' }`, so that the platform draws no row of its own over our counters. The tag hides itself where sharing is not offered, and Copy always works.
- Wave 2 modules (`tiles`, `book`, `paper-view`, `menu`, `built`) each keep their styles in their own `ui/<module>.css`, with prefixed class names. `index.html` links them in wave 2.
- `access.js`: focus order, live region, captions, reduced motion, the Residents list of 203.

### 12.3 Live Claude

`shell/claude-bridge.js`, ported as tested:

```js
createClerk({ claude, onChange }) -> { status, ask(input, { onPhase, signal, json, check, fresh, tier, patienceMs }), cancel() }
  // -> { ok, value | text, code, next: 'local'|'hide'|'later'|'reword'|'again'|'quiet', waitMs }
createCrier({ claude, onSpeaking, onChange }) -> { status, mount(el, tone), say(what, { voice, clicked }), stop() }
```

- Never in week one. Never wait for `claude.use()`: it can take over a minute, so ask `status`.
- Only on a tap, with `cache: false`. One retry, with `fresh: true`, then the local reading stands.
- `have` comes from `boot`, and `book` from `state.monday`. The reply goes through `openReply`, then the worker's `take`, which tests every rule with `runs` again. It appears as a slip and never replaces the sheet.
- `schemes` go to the worker's `scheme`, which runs each on a fork and drops any that does not pay.
- No error and no sign-in prompt is ever shown.

### 12.4 Where the words are

Layouts and wording are in DESIGN sections 3 to 5, 9 and 12. The sheet calls `stage.setInset`, so the subject is always framed in what is left.

---

## 13. Sound

`sound/audio.js` is the winner in `lab/audio/final/`, which has arrived. Its interface, read from the code (nobody has heard it):

```js
createAudio(ctx, { seed? }) -> { ready, setState(state), play(name, { hold, gain, pan }), setVolume(group, v),
                                 duck(on), clock(), suspend(), resume(), dispose(), stats() }
state: { hour, trust, trouble, dodge, crisis, rain, crowd }     // hour 0..24; crisis a problem id or null; the rest 0..1
groups: master music ambience stingers ui
needed names: tap paper page quill stamp decline seal loophole scheme fine newspaper win loss
also there:   hover back toggle tick open close crumple wax coin bell
```

- `play('loophole', { hold: true })` stops the band for the discovery. It stays silent until `play('stamp')`, when the case card is stamped, or 25 seconds. `seal`, `newspaper`, `win` and `loss` end the silence too.
- `duck(true)` while the crier speaks, `duck(false)` after.
- `sound/cues.js` maps game and director events to those calls: `wire(game, director, audio) -> off`.
- **`main.js` creates the `AudioContext` at loading step 2,** suspended, because creating it can block for 250 ms or more. The band's code loads at step 7 and is given that context. The first tap resumes it.
- If audio fails, the game plays silently and says nothing. Every meaningful sound has a caption in `ui/access.js`.

**Plugging it in (for the joiner).** `game/sound/` is finished and tested against the real controller and director.

1. At loading step 7, inside a `try`, after the papers mount: `off = wire(game, () => director, createAudio(ctx), { caption, onError: stats.slip })`, with `caption` from `ui/access.js`.
2. Pass `onSpeaking: off.speaking` to `createCrier`.
3. `cues.js` handles the sound setting, hidden tabs and waking on touch. `main.js` must not also suspend or resume.
4. The wax thud of the seal comes at 1.08 s: in the sheet's styles, `.stamped` needs a delay of `.73s`, not `.25s`.
5. `cues.js` reads the director's `segments`, `state` and `snapshot`. **show** keeps those three names.
6. At the ending, wait for `win` or `loss` to finish before `newspaper`. Resigning also gets `loss`.

---

## 14. Saves and town codes

A save holds what the player did, not what the town became. The town is rebuilt by replay.

```js
Save { v: 1, sim: 'a1b2c3',                         // SIM_VERSION, a hash of game/sim, game/clerk and game/data, written by a tool
       code: 1234, n: 17,                           // n orders two copies
       screen, stop, draft: string, reading: Sheet | null,
       history: { sheet: Sheet | null, schemes: { pairs, by }[], excused: string | null }[],     // one a sealed week
       hashes: string[],                            // the town's hash after each week
       reruns: Event[][],                           // each week's RERUN records, so that replay need not repeat the forks
       live: { lead: string } | null,
       ended: Ending | null }
Settings { sound, motion, text, claude }            // separate key, survives new towns
```

```js
createSaves({ store, hot, keep: 4 }) -> { boot(start), latest(), get(code), put(save), drop(code), settings, persistent }
// boot(start) calls start(save | null) exactly once. It is the only way to get back what claude.hot kept
```

- Keys are `lotl.v1.town-1234` and `lotl.v1.settings`. Format `checksum|json`, at most 60 KB. Four towns are kept.
- Written after every seal, every screen change, and one second after typing stops. `claude.hot` gets the same string, already prepared, since a snapshot must be given at once.
- **Restoring** replays prologue and weeks in `boot`, which returns every `WeekResult`. The page compares each week's `hash` with `hashes`, rebuilds `game.log` and `game.weeks`, asks for `monday`, and shows the saved screen. If the simulation has changed since, it keeps the player's laws, carries on from the new result, and says once: "The archive has been recopied. Some details may differ."
- **Time.** Ten weeks with up to ten laws took 7.0 s, the slowest week 1.3 s, on a heavily loaded machine (*measured*). Measure again on a quiet one, and with a phone's slowdown, before week 10 exists. RERUN forks and patches are not replayed: the first come from `reruns` in the save, the second only for the last week. If it misses the times in `QUALITY.md` table 5, **term** adds `packTown(town)`, written by the same list of fields as `forkTown`, saved once after week 5 under its own key, and used only if `sim` matches. `reruns` too are ignored if `sim` has changed. The curtain shows progress either way.
- An unreadable save starts a new town and says so. Blocked storage plays on, unsaved.

`shell/town-code.js`: `parseTown(hash) -> { code: int|null, flags }`, `randomTown(ten) -> int`, `seedOf(code) -> int`, `bindTown(onChange) -> off`, `shareLink(code) -> string`.

- Codes 1000 to 4999 are five-week towns; 1000 to 2999 share the prologue and open on the rats, 3000 to 4999 open on another problem; 5000 to 9999 are ten-week towns. `#built` is not a town and must be left alone. A changed code asks before leaving a run. `shell/game.js` opens the `built` panel when the page starts with that hash.
- **Only a plain `#name` reaches the published page,** in letters, digits and hyphens: never a query string. So test options are hash suffixes, `#town-1234-test-phone` (section 16.1). They are read once, kept in memory, and stripped before the hash is written back.
- **`shareLink` uses a constant,** `PAGE`, holding the artifact's claude.ai address. The page runs in a sandboxed frame, so `location.href` is not to be trusted. The orchestrator publishes once, writes the address in, and publishes again. Until then `PAGE` is empty and Copy gives the town code without a link.
- `index.html` carries `<meta name="claude:search">` after its title: two to four plain sentences, under 600 characters, saying what the game is.

---

## 15. Quality tiers, loading and budgets

### 15.1 Tiers

Starting values are those of the final scene.

| | high | medium | phone |
|---|---|---|---|
| Texture, shadow map | 1024, 4096 | 1024, 3072 | 512, 2048 |
| Pixel ratio, at most | 1.5 | 1.25 | 1.5 |
| Ambient occlusion samples | 9 | 6 | off |
| Blur samples, depth of field | 20 | 22 | 18 |
| Full detail within | 23 units | 20 | 16 |
| Rain drops | 950 | 700 | 500 |
| Animals drawn | 220 | 220 | 160 |
| Set pieces at once | 24 | 24 | 12 |

- Start on `phone` when the shorter side is under 600 px, else `high`.
- **The tier is chosen once, before anything is built.** Texture, shadow and light-volume sizes are used up at boot, so changing tier means 2 to 3 seconds of rebuilding.
- **While running, only the load changes,** by `stage.setLoad(n)`: render scale, ambient occlusion, blur, the distance of full detail, rain drops, animals and set pieces drawn. Every 90 frames, take the median. Over 21 ms twice running: first lower the render scale by 0.86, to 0.6 at least, then go one step from 0 (all) to 3 (least). Never go back up during a term. Do not judge frames while loading, sealing or hidden.
- Frame budget at 1440p, *measured* in the final scene: Gallery by day 11.8 ms, Stalls by day 13.1, Stalls in night rain 16.6. **There is nothing to spare at night.** Anything added there must save as much elsewhere.
- Page script: `show/` 2 ms, `stage/` 3 ms, `ui/` 1 ms a frame on this machine. No allocation in the frame loop.
- Memory: 425 MB high, 130 MB phone (estimates from `proto/render`, never checked on a phone).

### 15.2 Loading order

| Step | What | Blocks the first frame? |
|---|---|---|
| 1 | `index.html`: curtain drawn in plain HTML and CSS, title, progress rail | |
| 2 | Together: three.js and `stage/`; the worker with `sim/`, `data/`, `clerk/words`, `clerk/rules`, `story/text`, `story/claims`, `story/stops`; fonts; a suspended `AudioContext` | yes; fonts only until 1.5 s |
| 3 | Build town, textures, light, and the 60 people nearest the opening shot, giving way often; `compileAsync` | yes |
| 4 | Worker: found the town, run the prologue | only the seal waits for it |
| 5 | First frame drawn and a tap answered: `window.__ready = true` | |
| 5a | The other people, strangers, props, faces, animals and set pieces, into buffer space reserved in step 3: `stage.whole` | no; the first seal waits for it |
| 6 | Worker `warm`; reader weights; pocket book | no |
| 7 | Sound, script lines, paper, statute book, menu, "How Claude built this" | no |

Typing is possible from step 5. If **Read it to the clerk** comes before step 6 ends, Mr Tench finds his glasses.

Bytes are not the danger, time is: phone start-up was last *measured* at 5.1 and 5.4 s against a gate of 5, before anything here was added. Of that, 1.5 s is a fixed wait before `__ready`, which goes. Carving 200 people took 1.2 s and the town 1.1 s. **stage** owns step 3 and the gate; **cast** owns step 5a.

### 15.3 Byte budgets, compressed

| Part | Today, *measured* | Budget |
|---|---|---|
| three.js 0.187.0 from jsDelivr | not measured | 250 KB |
| `stage/`, `show/` | 91 KB for the art alone | 200 KB |
| `sim/` | 50 KB | 100 KB |
| `clerk/` with weights | 95 KB | 160 KB |
| `ui/`, `shell/`, CSS | 8 KB of prototypes | 90 KB |
| Fonts | not measured | 120 KB |
| **Before the first frame** | | **900 KB** (gate: 8 MB) |
| Sound | 29 to 36 KB of code | 60 KB |
| `story/` with 591 lines | 21 KB for the packed lines | 120 KB |
| "How Claude built this" pictures | | 4 MB |
| **Everything** | | **6 MB** (gate: 25 MB) |

---

## 16. Test hooks and headless play

### 16.1 In the page

Always present: `window.__ready`, `window.__stats` (`tier`, `times`, `frames`, `calls`, `badClaims`, `errors`, `firstConsequenceMs`).

With the `test` option, `window.__game` is added. It cannot change an outcome except through `do`, `seed` and `debug`.

```js
__game.state                          // GameState
__game.do(action) -> Promise          // exactly what a tap does
__game.seed(code) -> Promise          // new town, straight to Monday
__game.time.pause() / resume() / rate(x) / step(ms) / to(slot)     // the show's clock, not the simulation's
__game.sim(what) -> Promise           // 'hash' | 'state' | { who } , from the worker
__game.snapshot() / __game.stage      // what is drawn; pick, project, shot, stats
__game.log                            // this term's Log: get, ask
__game.play(player, { fast }) -> Promise<TermResult>                // a scripted player through the real interface
__game.checkClaims() -> { total, bad: [] }                          // everything printed so far
```

| Hash suffix | Same as | Effect |
|---|---|---|
| `#town-1234` | | the town |
| `-test` | `?test` | adds `__game` |
| `-high`, `-medium`, `-phone` | `?tier=high` | fixes the tier |
| `-skip` | `?skip` | past the opening |
| `-noclaude` | `?claude=off` | plays as if Claude were absent |
| `-still` | `?still` | reduced motion |
| `-at-2-40-stalls` | `?at=2,40&shot=stalls` | stops at that week, slot and shot, for screenshots |

Suffixes combine, in any order: `#town-1234-test-phone-skip`. They work everywhere. Query strings work only on a local server, never on the published page.

Test scripts stand in for Claude by setting `window.claude` from `tests/fake-claude.mjs` before the page loads. Nothing fake is published.

### 16.2 A scripted player

The same object plays in Node and in the browser, where the test script passes it in.

```js
Player { name, decide(view) -> Decision }                 // may be async
View   { week, of, problem: { id, title, line, tickets: string[] }, counters: { purse, bread, trust },
         book: { id, typed, standing }[], last: { stops: { who, did, legal, law }[], got } | null, rnd() }
Decision { type: 'ticket', i } | { type: 'text', text, pick?: 'first'|'did'|'offer', i? }
       | { type: 'short', short } | { type: 'mend', i } | { type: 'none' }
```

`View` holds only what a person could read on screen, so a bot cannot cheat. `short` skips the reader, for balance runs. `tests/players/` has `nothing`, `careless` (a random ticket or random law), `thoughtful` (reacts to counters and stops, limits costs, mends), and `repeat:<short>` (the same law every week).

### 16.3 Headless

```js
import { playTerm } from '../game/shell/game.js';
playTerm({ code, player, weeks?, check?: true }) -> Promise<TermResult>
TermResult { code, ending, weeks: Counters[], hashes: string[], laws: LawRecord[], stops: Stop[], families: string[],
             claims: { total, bad }, refusals, ms }
```

This runs the real controller, clerk, term and stories, without stage or interface. It sends `loaded`, `cried`, `arrive` and `ended` itself. `check` tests every claim.

`node tests/gates/term.mjs --code 1234 --player thoughtful --print` tells one term in plain text, which is the fastest way to see whether a change made the town funnier.

---

## 17. Coding rules

**Everyone**

- Plain ES modules, no build step, no packages at run time except three.js **0.187.0** through the import map. It must run in Chrome, Safari 17 and Firefox.
- Files of 150 to 600 lines. New code keeps to 140 characters a line. Ported code may stay dense.
- Begin each file with two or three lines: what it is for, and who calls it. Comment on why, not what.
- Only the exports in this document cross between owners, including the frozen list in section 10.5. Reaching into another owner's file is a bug, even to read.
- Validate at the edges (typed text, saves, Claude, messages) and trust the inside. No defensive checks for things that cannot happen.
- Nothing throws at the player. A failure in sound, Claude, a gag or a line leaves that piece out. A failure in simulation or stage goes to the recovery curtain. All are counted in `__stats.errors`.
- No console output in play. No `alert`, no page-started downloads, no external requests beyond the import map and fonts.
- Player text and Claude's text reach the page by `textContent` only, at most 400 characters.

**Files and repo**

- Write only in files you own. Never run a git command that changes anything. The orchestrator commits.
- No absolute paths, names of real people, or secrets: the repo is public.
- `lab/` and `proto/` stay as they are. Copy from them; `game/` never imports from outside itself.
- **Nobody building the reader, shelf, pocket book or prompt may open `lab/laws/held-final/`.** It is the last exam. `held-now` is spent and may be used for practice.

**Tests**

- `node --test "tests/<owner>/*.test.mjs"` (with the quotes; a bare folder name does not work) must finish in under 20 seconds. Anything heavier runs as `node tools/heavy.mjs <command>`, and never starts several busy processes at once.
- Every fixed fault leaves a test behind.
- Look at what you draw. Visual work is accepted from screenshots made with `tools/shot.mjs`, on desktop and phone, not from descriptions.

**A piece is done when** its exports match this file, its tests pass, `node tests/gates/smoke.mjs` still passes, and its report says what is untested.

---

## Known risks, and who watches them

| Risk | Owner |
|---|---|
| Ten-week terms are too hard as they stand: in the latest economy trials careful play survived ten weeks in 0 of 5 towns, though 4 of 5 stood after week 5 | term |
| About five loophole families had appeared unscripted when the notes were written; the gate asks for 12 | law, town |
| Hold and sweep playback has never been seen moving | show |
| The prop pool, changeable faces and a second index for shadows are designs, not measurements | cast |
| The engine port carries every hook and record call at once, and everything waits for it | town |
| The prologue's figures were tried without the cast; Nessa has not yet been found breeding first | term |
| Records for causes that a law only half explains (trust, a bad harvest) name no law, and must not pretend to | record, tale |
| Night rain at 1440p has no time to spare, and phone start-up was over the gate | stage |
| Real phones, real Safari and live Claude have not been tested by anyone | qa |
| Replay makes a reload slow late in a ten-week term: 7 s once, on a busy machine | term |
| Of 150 exam laws a perfect reader could run 28 today and 83 with Tier 1, by the language author's own count. The 85% gate depends on Tier 1, the next seven features and good offers together | law, clerk |

---

## Appendix A. Plugging in the wave 2 pieces (for the wave 2 joiner)

Each piece works on its bench page and has passed a critic. None is in the game yet. Sound: section 13.

**Newspaper** (`story/paper.js`, `ui/paper-view.js`). Link `ui/paper-view.css`. `mount(root, game, stage, { still })` after `counters.js`, and remove the stand-in ending sheet there. `still(shot)` is optional and returns a Blob, a bitmap or null; it matches on week and slot. `game.js` sets `state.paper` from `compose` (after `await ready()`, with `code`, `weeks` from the real stops, and `seen`). The paper view places Share on the ending, so `menu.js` does not. The page covers the menu: leave a way to sound and text size.

**Statute book and menu** (`ui/book.js`, `ui/menu.js`). Link `book.css` and `menu.css`. Mount both after `sheet`, `cards` and `access`. Add visible buttons that send `{ do: 'open', panel: 'menu' }` and `{ do: 'open', panel: 'book' }`: there are none yet. `game.propose(sheet)` is the way to change a law by id, and must not put a change's name in the draft. In week 1, after the pen has written a ticket, the box ignores new drafts: check "Change its words". `sheet.js` must show an amended law's current words. A mend pinned on Monday must survive a change made from the book. Ask before leaving for a friend's town. New town may flash the ending: hide it.

**Building a law by tapping** (`clerk/builder.js`, `ui/tiles.js`). Link `tiles.css`; mount inside the sheet's body. Controller: `open` with panel `tray` sends the worker `choices { rule, slot: id }` and fills `panel.data`; `build` sends `change { rule, slot, value }`, stores the reading that comes back and closes the panel, keeping the sheet's other rules. Worker: build `able(runs, translate, factsOf(town))` once each Monday and pass it to `choices` and `change`; the changed rule goes through `clerk.fromRules(..., 'builder')`, which keeps plain `runs`. At 200% text the tray hides the sentence: fix it in the real page.

**How Claude built this** (`ui/built.js`). Link `ui/built.css` after `style.css`, mount it, pass it every state. Open with `game.do({ do: 'open', panel: 'built' })`, also when the address ends in `#built`. After editing `making-of/story.json`: `node tools/heavy.mjs node tests/sheet/story.test.mjs --write`. Its last stop is dated 23 December and must be brought up to date before release.

**All of them** were tested in browsers without a real simulated week, a real phone or a real screen reader. Test the first of those here.

**The opening film** (`show/opening.js`, `data/prologue.json`). `const facts = await loadFacts()`; if that fails, go straight to writing. Pass `first: firstOf(facts)` to `createStage`, and `opening: true` to `createGame`. On screen `opening`, call `createOpening({ stage, facts, root, reduced, sheet, onCover, onEnd })`, then `film.frame(dt)` in place of the director's until `covered`; keep calling it until `over`. `onCover`: report `ended`, `director.rest()`, `stage.shot('arch', { cut: true })`. `sheet` returns the `.leaf.main` box, already at rest. Unlock sound on the same tap. Importing it re-dresses visitor 218 as the former magistrate: give him a roster entry of his own. After any change to the simulation run `tools/bake-prologue.mjs`. Seed 302 is funnier than 136 (33 imitators and a line of 12, against 21 and 5): `term` decides. The orchestrator has seen it as stills and could follow all of it. Mend two things: the magistrate's face is grey and dark on the ship, the last thing seen of him, and "Skip" is far too small to read or tap (44 px target, readable words). Then show it to somebody fresh.

**Ottilie's schemes** (`sim/schemes.js`), wired in by `w2-term`; a working example is in `tmp/w2-schemes/term-wired.mjs`. In `sealing`, after slot 12: `yield* study(town, { week, sold, proposals })`, then `sell(town, deal)`. Save the whole deal in `history[].schemes`, and on replay only `sell`. `letters()`: `letter(deal, log, book, days)`. Worker `scheme`: `hear(town, { week, sold, pairs, laws })`. Copies for patches and RERUN must `sell` on that Tuesday too, and so must the copies of `thrice()` in `tests/gates/runs.mjs`. `stops.js` ignores her: use IDEA with `who: 11, from: -1`, so that cards name her and not a client.

**The thread** (`show/thread.js`). In `main.js` `fitOut()`: `thread = createThread({ stage, director: () => director, result: () => game.state.result, log: () => game.log, root: $('ui'), paper: { ...access, bust: cards.bust }, reduced: still, phone: tier === 'phone', code, problem })`; dispose it with the papers. In `frame()`, while `thread.on`, call `thread.frame(dt)` instead of `director.frame`. `touch()` returns while `thread.on`. `react()` calls `thread.drop()` when the screen is no longer `card`. In `ui/cards.js`, at the foot of a case card: `const t = thread.offer(stop); t && link(t.ask, () => thread.open(stop))`; `mount` needs `thread` passed in. The stage does not draw `snapshot.thread` yet (`{ kind, points: [x, z, ...], k }`, one weave per kind): owner of the rest of `stage/`.

**Holding a job slot.** There are only two. A browser that waits for its agent to think must not hold one: script the whole visit, or save and close, so that no job holds a slot for more than about three minutes. `LOTL_QUEUE_MS=1500000` makes a background job wait longer than nine minutes for its turn.

**The wave 2 gags** (`show/gags.js`, `stage/sets-more.js`). (1) `stage.js` line 25 imports `./sets-more.js`, which wraps `sets.js`. (2) `main.js`, at the `set` hits: use `refOf(hit.id)` from `gags.js`, since negative ids are SALE rows; for a tapped person try `gags.at(slot).find((f) => f.who.includes(id))?.ref` first. (3) `director.js`: `gags.at()` now gives `x, z` for gags that stay put; `lookBetween` passes them on and `focusOf` aims there, with no `who`, or the camera follows the person away. (4) Weights for `lookBetween`: signboard 34, round and round 32, procession 32, new name 30, back door 28, in and out 27, dawn lamps 26, pointing queue 26, swap 24, chalk line 22, dark lanterns 20, barrows 16, faces 14. It searches daylight slots only, so the night gags need a stop or a wider window.

**Records** (section 7.3 is out of date): LARDER has `used`, INCOME `shopping`, SHIP `good brought`, and QUEUE is one row an hour with `s`. PATROL needs `walk(true)`. In 40 scripted terms, 112 of 477 bound lines came true at least once; nothing ever held for barter, crowding, moving, hiring, lay-offs, does-nothing, amended and famine. Gaps in the engine: empty shelves never reach `tellQueue` (`people.js:283`), nor does waiting before opening (`:229`); household spending in `chores()` lacks `rec.income`; SWAP has no second good; BOAT is never written. `bounties.js:506` throws on an empty list. `borders.js` `night-trade-gossip-04` should use residents, not strangers' SLEEP.

**Punishments** (`sim/penalties.js`, owner law; engine-law fields `pen` and `reward`; hook `dread`). Wanted from others: `record`: `SENTENCE: 'who@ law act good kind n worth spot by@ payer@'` (penalties call `rec.sentence` once it exists); `tale`: words for it, REASON for `punished` in `stops.js`, and FEELING lines for `punished`, `punished friends`, `punished rivals`; `playback` and staging: exiles sleep under the arch, and stocks and town work show as idle today: give each a pose and a place; `clerk`: `easier()` still swaps penalties for six shillings when `runs()` says no.

**Movement** needs no plugging in. `sets-more.js` wraps `sets.js`: check that they agree. `staging.js`: `settle` could ease speed to zero. The gag-names test expects four names and there are 17.

---

## Appendix B. Who edits what while the week is being joined (from 01:05 on 24 December)

Several agents are working in `game/` at the same time as the wave 1 joiner. This table comes before any sentence, here or in a task, that lets somebody edit "any file under game/". If you need a change in somebody else's file, write it as an exact edit in `tmp/requests/<their label>.md` (make the folder if needed) and work round it. Everybody reads their own request file before finishing, and makes the edits asked for or answers why not.

| Files | Who |
|---|---|
| `clerk/*` except `builder.js` | `w4-plain-3, now w4-plain-4` (the two before it have finished) |
| `sim/{engine,people,firms,homes,talk,cast,data}.js` (from 05:05) | `w4-mend`, then `w4-mend-check`; the round 1 fixers ask them |
| `sim/{features,laws,translate,guilt}.js` | `w2-punishments`, then `w2-customs`, then `w2-any-law-critic` |
| `sim/{term,problems,worker,schemes}.js` | `w2-term` (`schemes.js` belongs to `w2-schemes` until its report is in) |
| `sim/{records,playback}.js` | `w2-records`, then `w2-see-critic` |
| `show/{gags,thread}.js`, `stage/sets-more.js` | `w2-gags`, `w2-thread`, then `w2-see-critic` |
| `show/opening.js`, `data/prologue.json`, `tools/bake-prologue.mjs` | `w2-opening` |
| `stage/{people,cast,props,beasts,sets}.js` | `w2-motion`, then `w2-speed`, then `w2-art-critic` |
| the rest of `stage/` (new: `effects.js`) | `w2-speed`, then `w2-art-critic` |
| `story/{stops,claims,text,deeds,own}.js` (from 04:00) | `w3-consequences`, then `w3-consequences-check`; the round 1 fixers ask it |
| `show/{director,staging,routes,snapshot}.js`, `stage/camera.js` (from 04:00) | `w3-camera`, then `w3-camera-check`; `w2-plug` and the round 1 fixers ask it |
| everything else: `index.html`, `main.js`, `shell/`, `ui/`, `story/`, `show/{director,staging,routes,snapshot}.js`, `sim/{engine,people,firms,homes,talk,cast,data}.js`, `sound/`, `clerk/builder.js` | `w1-join`, and its fixers after it |

**For the joiner.** The clerk's wrong readings are being mended by `w2-plain`: list them, do not mend them. New file `clerk/plain.js`: a precise grammar that runs before the offline reader. A reading the clerk doubts is shown as two or three choices, never as settled law, so the sheet needs a clear place for those choices. Superseded reads and cancelled jobs reject with `superseded` and `cancelled`: neither is an error. On the page thread one stop's patches can block for 0.7 s. `tickets` can be shorter than three, and each has a `signer`. A resignation writes no END record. `state.night` must change gradually (a jump above 0.1 counts as a cut), with `snap.hour` correct.
