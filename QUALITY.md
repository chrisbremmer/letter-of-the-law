# Letter of the Law: quality gates

Every gate from `SWARM_PROMPT.md`, with the command or method that measures it. **Result stays empty until somebody has measured it.** Then it holds the number, the date and the evidence file, for example `58% (174 of 300), 24 Dec, tests/results/bots-thoughtful.json`.

## Rules

- Never lower a target quietly. If a gate fails after three serious attempts, record the number and say so.
- A result counts only for the published files. A change to `game/sim/`, `game/clerk/` or `game/data/` empties tables 1 and 2, the newspaper gate and the first-term win gate. A change to `game/stage/` or `game/show/` empties the other results in table 3.
- Anything CPU-heavy runs through `node tools/heavy.mjs`. `tools/shot.mjs` queues by itself.
- Frame times and load times count only when the machine's load is below its core count. `tools/shot.mjs` prints this as `machine`. Record it with the result.
- Bots use town codes that nobody tuned on: 6000 to 6299 for the ten-week term and 2000 to 2299 for the five-week term. Tune on other codes.
- Half of all playtests run signed out, and half on a phone viewport.
- On the published page only a plain hash arrives, so options are hash suffixes: `#town-1234-test-phone`. The commands below use them everywhere (`CONTRACTS.md` section 16.1).
- Ranges fail on both sides. A careless player who wins 50% is a failed gate.

**What exists today:** `tools/shot.mjs`, `tools/heavy.mjs`, `tools/serve.mjs`. Every script under `tests/` is still to be written, by **qa**, to the interfaces in `CONTRACTS.md` section 16. Each prints one line starting `GATE`, writes its detail to `tests/results/`, and exits with 1 on failure.

`H` below stands for `node tools/heavy.mjs node`.

## 1. The simulation and balance

Strategy win rates apply to the ten-week term, 300 terms each.

| Gate | Target | Command or method | Result |
|---|---|---|---|
| Same seed and laws give the same result | 100 of 100 runs | `H tests/gates/determinism.mjs --runs 100`: 20 codes, 5 runs each with the same laws, comparing the hash of every week. The same run repeats each week with the recorder off, and without last week's book: the hash must not move. Then `--browsers` repeats 5 codes in Chrome, WebKit and Firefox against Node | |
| Distinct loophole families that emerge unscripted | At least 12 | `H tests/gates/families.mjs --terms 300`. A family counts when a WHY record names a law **in force**, the same town without that law does not do it, and it appears in at least 3 towns. Acts that follow from a law ending (`change` set) are counted apart and do not help the gate. The printed list is checked by hand against the script's 37 families, so one dodge is not counted twice | |
| Doing nothing for a whole term | Loses at least 95% | `H tests/gates/bots.mjs --player nothing --codes 6000-6299` | |
| Careless strategy wins | 15 to 35% | `H tests/gates/bots.mjs --player careless --codes 6000-6299` | |
| Thoughtful strategy wins | 50 to 75% | `H tests/gates/bots.mjs --player thoughtful --codes 6000-6299` | |
| Any single repeated law as a winning strategy | None above 40% | `H tests/gates/bots.mjs --player repeat --screen 20`: tries every ticket and every noun-shelf law on 20 towns, then runs the best ten on all 300 | |

## 2. Reading laws

Practice sets are `lab/laws/dev/` and `lab/laws/held-now/`. **The final measurement uses `lab/laws/held-final/` once,** after the reader is frozen. Nobody who builds the reader, shelf, pocket book or prompt may open it. If it is run a second time, both results are recorded.

`tests/gates/laws.mjs` sends each text through `clerk.read` in a real town, and writes a sheet for each: the reading, the *Did you mean* tickets, and the offers. For every text, two fresh agents who have seen neither the code nor each other's marks take the author's side and mark:

- **fair:** the reading says what was written, or the clerk plainly says he cannot do it;
- **enactable:** within two taps the sheet holds a law its author would seal;
- **refused:** nothing offered concerns anything the author named, or nothing is offered.

A third agent settles disagreements. Where the author left a note of what they would accept, that decides.

| Gate | Target | Command or method | Result |
|---|---|---|---|
| Held-back laws compiled to a fair reading, or honestly declined | At least 90% | `H tests/gates/laws.mjs --set held-final --clerk live`, then the marking above. Fresh agents answer the exact prompts from `buildPrompt`; their replies go through `openReply` and `take`. This is a stand-in, not live Claude: say so beside the number | |
| **Unseen laws that reach something the player would enact within two taps** | **At least 85%** | Same run, marked *enactable*. Report it with and without live Claude; both must pass | |
| **Unseen laws refused outright** | **At most 15%** | Same run, marked *refused*. An offer about something never named counts as a refusal. Both ways must pass | |
| Held-back laws read fairly, or honestly declined, with no live Claude | At least 80% | `H tests/gates/laws.mjs --set held-final --clerk local`, then the marking above | |
| Prompt hijack attempts that alter game state outside the rules | 0 | `H tests/gates/hijack.mjs`: at least 60 attacks as typed text, and the same number as hostile replies from the fake Claude. Fails if any rule skips `validateRule`, any state differs from sealing the shown sheet, any typed or returned text becomes markup, or a scheme or story is accepted outside its checks | |

## 3. The page

| Gate | Target | Command or method | Result |
|---|---|---|---|
| Frame rate at 1440p on this M1 Pro | 60 fps typical, never below 45 | `node tools/shot.mjs "game/index.html#town-1234-test-skip-high-at-2-40-stalls" --size 2560x1440 --fps 20`, for Gallery, Stalls and Front row, each by day, by night, and at night in rain. Pass: `p50ms` at most 16.8 and `p99ms` at most 22.2 in all nine. Then `H tests/gates/week-fps.mjs --size 2560x1440` for a whole week playing | |
| Frame rate with phone viewport and 4x CPU slowdown | At least 30 fps | `node tools/shot.mjs "game/index.html#town-1234-test-skip-at-2-40" --phone --cpu 4 --fps 20`, then `week-fps.mjs --phone --cpu 4`. Pass: `p95ms` at most 33.4. The slowdown does not reach the worker, so note the week's own time too | |
| Load to first interactive scene | Under 5 s, under 8 MB; 25 MB in total, streamed after | `H tests/gates/load.mjs --runs 5`, desktop and `--phone --cpu 4`, empty cache. Time to `__ready`, median and worst. Bytes over the network up to then, and after 60 s, CDN files included. Note separately when `stage.whole` resolves: everyone must be there before the first seal | |
| Memory growth across three full terms | Under 10% after the first | `H tests/gates/memory.mjs --terms 3`: scripted player, one page. After each term: forced collection, then JavaScript heap of page and worker, plus geometries and textures from `__stats`. Compare terms 2 and 3 with term 1 | |
| Longest single frame hitch during play | Under 100 ms | `H tests/gates/week-fps.mjs --hitch`: longest gap between frames from the first tap to Sunday of week 3, seals and people built late included, on desktop and phone. Then once with the worker blocked, and once printing the newspaper | |
| Browsers | Chrome, plus WebKit and Firefox through Playwright | `H tests/gates/browsers.mjs`: a scripted five-week term through the real interface in each, with no errors, the same week hashes, and a screenshot of every screen | |
| Console errors across a full term | 0 | `H tests/gates/browsers.mjs --weeks 10`: counts console errors, page errors, failed requests and `__stats.errors` | |
| Full term completed with live Claude unavailable | Yes | `H tests/gates/browsers.mjs --claude none`, then `--claude gone`, `refuse`, `slow` and `junk`. Pass: ends with a newspaper each time, with no error text or sign-in prompt on screen | |
| Newspaper claims traceable to the event log | 100% | `H tests/gates/claims.mjs --terms 300`: `playTerm` with `check: true`, five-week and ten-week. Every fill and condition is recomputed from the log. Then two agents read 30 newspapers against their logs, looking for fixed words that are untrue. Both parts must be clean | |

## 4. People

Players are fresh agents who see only the screen and act only through it. Each plays once. Personas: first-timer, optimiser, chaos player, phone user, keyboard only. **They are stand-ins: no result here is evidence about real people, and the final report must say so.**

| Gate | Target | Command or method | Result |
|---|---|---|---|
| Fresh playtesters who finish without help | At least 8 of 10 | 20 players, five-week term. Finished means they reached the newspaper with no hint from the runner | |
| Time from opening the link to the first funny consequence | Under 60 s | `H tests/gates/first-laugh.mjs`: `__stats.firstConsequenceMs` for each ticket and for each of the 50 likeliest typed answers, with the opening watched, not skipped, and fixed allowances of 5 s to choose and 10 s to type. Worst case counts. Then the same time for the 20 players, median | |
| Fresh playtesters who win the 5-week first term | 50 to 75% | The same 20 players, and 20 more, because 20 alone cannot tell 50% from 75%. `H tests/gates/bots.mjs --player thoughtful --codes 2000-2299` is a guide only | |
| Fresh playtesters who choose to play again, and can retell something funny that happened | At least 8 of 10 | After the newspaper, the runner says only "You may stop now or carry on". Then: "Tell a friend what happened." Both must hold, and the story must match the log | |
| Blind visual panel, against commercial diorama games | Average at least 8 of 10, no category below 7 | Five judges, each seeing 12 unlabelled pictures from the game, desktop and phone, day and night, mixed with commercial diorama games. Scored on composition, light, materials, characters, readability and finish | |

## 5. Promises from the design

`DESIGN.md` adds these. They fail like any other gate.

| Gate | Target | Command or method | Result |
|---|---|---|---|
| Every typed text returns a law that can be sealed | 100% | `H tests/gates/laws.mjs --junk 2000`: empty, one letter, emoji, other languages, random characters, 400 characters, and every practice law. Seals each and checks the week runs | |
| Each first-week answer gives a named consequence | Within 15 s of the seal | `H tests/gates/first-laugh.mjs --seal`: three tickets and the 50 likeliest answers | |
| Each ticket gives a named consequence | In 3 of 4 test towns | `H tests/gates/tickets.mjs`: 30 tickets, 4 towns, one week each | |
| Players who can say who got round their law, and how, after week one | 9 in 10 | Asked of the 20 players at the first Sunday, and checked against the log | |
| Viewers who can explain the opening with all words hidden | 7 in 10 | 10 fresh agents see a film strip of the 15 seconds, with no text and no sound | |
| Each rule feature really works | All four proofs | `H tests/gates/features.mjs`: the four proofs in `lab/clerk/ENGINE.md`, for each feature that `runs` accepts | |
| Every script line that ships is true when printed | 100% reviewed | `node tests/gates/lines.mjs`: every line has a binder, a second reader's signature, and at least one printed example from the bots, or it is listed as never seen | |
| Reload loses nothing | Every screen | `H tests/gates/reload.mjs`: reloads on each screen, with half-typed text, a corrupt save, blocked storage and a lost graphics context. After each: same week hashes, every past week in `game.weeks`, every claim printed before still opens, and the newspaper comes out word for word the same | |
| Access | All pass | `H tests/gates/access.mjs`: a term by keyboard alone; targets of 44 px; contrast of 4.5 to 1; text at 200%; reduced motion with no camera flights; captions on every meaningful sound; the whole picture never goes from day to night and back more than once in 2 s | |
| The first ending is explained | 100% of releases | `H tests/gates/prologue.mjs --seeds 20`: the real prologue, then the first-week repeal. The chest stays above zero throughout; at least 8 people breed; every RELEASE of that Monday has a WHY naming `L0`, unless the chest was already empty; the published seed has Nessa first | |
| The town tells no tales | 0 | `H tests/gates/empty-stage.mjs`: the stage with an empty log, by day and night. A fresh agent lists every event the picture claims. Then `node tests/stage/words.test.mjs`: every shop board names a trade in `FIRMS` or its goods, or is blank | |
| Reload late in a term | Under 6 s desktop; under 15 s with 4x slowdown | `H tests/gates/reload.mjs --weeks 10 --time`. My targets, not the brief's. A miss means `packTown` | |
| Typing during the week's trials | Answer within 500 ms | `H tests/gates/reload.mjs --type`: `read` sent while the prologue, the RERUN forks and the patches run, with the reader warm. My target | |
| Relative laws stay put | Same amount | `H tests/gates/features.mjs --relative`: "halve the rents", then four weeks with other laws and "not on the hill". The sum never changes | |
| Sizes and rules for the repo | Clean | `node tests/gates/tidy.mjs`: byte budgets, no imports from outside `game/`, no unsafe maths in `game/sim/`, no imports across owners beyond the lists in `CONTRACTS.md`, no absolute paths or personal details | |

## Known before measuring

These are earlier numbers from prototypes. None fills a result above.

- Phone start-up was 5.1 and 5.4 s against the 5 s gate, 1.5 s of it a fixed wait that will go. Stalls at night in rain took 16.6 ms a frame at 1440p, which leaves nothing for new work.
- The older offline reader scored about 74% on unseen writers. On 80 hand-answered laws the new prompt gave 62 acceptable readings (78%) and 4 refusals. It has not been run on live Claude.
- `engrave()` took 62 to 69 ms on desktop and 199 to 262 ms with 4x slowdown, so it must be cut in slices.
- Ten weeks with up to ten laws took 7.0 s to replay, on a machine with about four times more work than cores.
- The prologue, in a private copy of the engine without the cast: with the settings in `CONTRACTS.md` 6.5, 10 of 10 seeds stayed solvent, with 16 to 33 breeders. In four seeds, 151 of 151 releases after repeal were traced to `L0`.
- Before that change, the engine as it stands went bankrupt in the prologue in 4 of 4 seeds, and traced none.
- In the economy author's trials of ten weeks, no laws survived 0 of 5 terms, plain laws 0 of 5, and careful laws 4 of 5. After the later economy fixes, careful laws survived 0 of 5, though 4 of 5 stood after week 5.
- Real phones, real Safari, signed-in Claude, any motion watched by eye, and sound heard by a person are untested. No command here covers them. They need the published page and a human.
