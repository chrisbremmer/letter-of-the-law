# State

**Overnight run, from 23:00 on 23 December.** The owner is asleep and asked for work to go on all night without them. Do not wait for answers. Standing order: confirm everything fully and deliver one best version, not options.

## Running now
| Run | What | When it ends |
|---|---|---|
| `lotl-join-and-play` | Join the week; then testers on a frozen copy (`tmp/play-<n>`) while `w2:plug` connects the wave 2 pieces; fixes; up to three rounds. Replaces the end of `wf_e4393a0e-abe`, stopped at 02:28 because its last builder kept retesting code that others were changing. All builders' reports: `tmp/join/REPORTS.md` | Look at it, commit, make a private artifact |
| `wf_0d434aa8-9b9` lotl-laws-matter-and-camera | `w3:consequences` and `w3:camera`, each with an independent checker. The first testers' two biggest complaints: typed laws leave no trace, and the camera hides the hero | Merge into the online version, then test with fresh players |
| lotl-mend-the-gap | `w4:mend` (the town can run every mend a card hints at, first "every wild rat"), a checker that plays that loop, and the clerk: two fresh typists, `w4:plain-3`, a last fresh typist | Clerk's real figure for QUALITY.md |
| `lotl-film-foes-finish` | Early wave 2: opening film, constable, schemer, motion, light, then speed and an art critic | Commit; pass the plug-in notes to the wave 2 joiner |
| `lotl-plain-english` | A precise grammar in front of the statistical reader; honest doubt; two fresh typists. Also brings the tuned `lab/clerk` into `game/clerk` | Commit |
| `lotl-five-weeks` | Loan, letters, mercy, weeks 2 to 5, schemer wired in, then a balance tester | Commit |
| `lotl-any-law` | Punishments, then customs and places, then 120 fresh laws. Also makes the constable's four edits. Only 126 of 304 practice laws ran before it | Commit; `term` runs `tests/term/version.mjs --write` before release |
| `lotl-records-gags-thread` | Remaining records, more gags (`stage/sets-more.js`), the thread, a critic | Commit; wave 2 joiner adds the import and the director's calls |
| `wf_6662ea49-329` | Real instruments into `lab/audio/best`, tunes locked | Move the new instruments into `game/sound`, but keep that folder's own `audio.js` change (a sleeping context holds only the newest sound) and `cues.js`. Update the private listening page `b9208711-d9e6-4a28-bc5b-29c59f0a7d80` from `lab/audio/listen` |

## The Mac's lid (24 December)
Closed at 06:42; since then the machine sleeps and wakes for seconds at a time, and a keep-awake hold cannot prevent that. Running times and time-outs from 06:42 on mean nothing until it is open again; a test that "took" eight minutes slept. A phone notification could not be sent (Remote Control is off), so the owner reads it in the session. All agents' work up to 07:01 is pushed.

## Consequences, checked independently (08:27)
40 laws, half of them drawn from the held-now set: a card about this law 40 of 40, no untrue card 40 of 40, Sunday names the true cause 40 of 40 (after mending 36, 37 and 33). Ten of the 40 get only plain cards. Not seen in a browser yet.

## Round one of repairs
`w1-fix-view-1` and `w1-fix-shell-1` are done (05:38, 06:04): newspaper with a picture to keep, why you lost, text that fits on phones, a "Faster" button, live Claude offered where the clerk refuses, `PAGE` filled in. `w1-fix-sim-1` is done (07:20): no more "perfectly legal" on crimes, no figures from the future, "Stop paying for rats" offered first while the law drains the chest (8 of 8 such towns live). Still open: mending the rat law only in week 2 or 3 ends bankrupt (with `w2-balance`), the last freeze is taken apart (`term.mending`, 07:33), untested in a page; story for the vicar with `w3-consequences-check`. `w1-check-1` runs. Known: `NAIL.x` cut on phones and two empty cards in town 3333, both with `w3-camera`.

## Patches waiting for their owners (from w1-fix-view-1, 05:38, in `tmp/patches/`)
`director` and `lead` for `w3-camera`, `layout` (applied by the lead at 06:10, stage and cast tests 59 of 59), `claims` for `w1-fix-sim-1`. When each owner reports, check that its patch was taken or refused with a reason; otherwise `w3-camera-check` applies it. They bring: Sunday within 5 seconds of the last card, a camera that follows a named person with a caption, a crier who stands on his box.

## First testers (round 1, 03:40 to 03:50, frozen copy of 03:19)
Friend on a phone: playable, fun 6.5, looks 9, clarity 5.5; would send it on "to two or three friends". Art director: fun 5, looks 6.5, clarity 6. Worst: mends the game itself hints at ("wild rat") are refused by the clerk; silly laws leave no trace; Sunday joins unrelated things; bankrupt in week 3 without warning; the ending gives nothing to share; the camera hides the hero; shadow hatching. Tester with three browsers still running.

## The game online (private)
https://claude.ai/artifact/4yTcee9BAezhYrh43gWYWX, slug `202d780d-4ea0-47eb-9140-b5b182f86304`, version `1798106942-65f6` (film, sound, newspaper, five weeks; 05:20). To update: `node tools/release.mjs freeze`, play the frozen copy (`tests/shell/play.mjs NAME --at tmp/live`, also `--phone` and `--do tests/shell/tour.mjs`), send the files of `tmp/publish.json` with `publish_files`, then `node tools/release.mjs sent <version>`. Always send every changed file: at 05:16 a list made by following imports left out 39 files and broke the menu, film and newspaper for some minutes. No capabilities are declared yet: `sample`, `tts` and `ui` come with the final version. Only the owner can share it.

## Order of work until morning (updated 03:15, allowance at 50%)
1. **`w1:join` ends:** look at the game myself on desktop and phone, commit all of `game/`, then create the game PRIVATELY as an artifact (`publish_files`, every file under `game/`, title "Letter of the Law", then `declare_capabilities` with `sample`, `tts`, `ui` only, after reading `describe_capabilities`). Open the live page and check it. Update it after each check step. Put the link in this file.
2. **While testers play:** `w2:plug` connects the pieces; `w2:term` and `w2:balance` finish five weeks; `w2:customs` and `w2:any-law-critic` widen the laws; `w2:plain`, two typists and `w2:plain-2` finish the clerk; `w2:speed` and `w2:art-critic` finish the stage; `w2:see-critic` the gags; `instruments:best` and `instruments:check` the band (then into `game/sound`, and update the listening page `b9208711-d9e6-4a28-bc5b-29c59f0a7d80`).
3. **Then a town agent** for the engine gaps in CONTRACTS Appendix A (Records) and unwritten requests in `tmp/requests/`.
4. **Then phase 4:** hundreds of bot terms, unseen laws (`lab/laws/held-final` once, after the clerk is frozen), friends on phones, three browsers, reload, access, performance on a quiet machine. Fill in `QUALITY.md`.
5. **Phase 5:** blind panel, the three lowest scores fixed by competing agents, at most two rounds without gain. Ten-week terms if time allows.
6. **Phase 6:** final version, "How Claude built this" brought up to date, final report to the owner.

Start no new round after 90% of the weekly allowance, or after 18:00 on 24 December (it resets at 20:00).
Handy: `node tmp/reports.mjs <minutes>` prints the reports of agents that finished lately.

## Rules that are easy to forget
- Two heavy jobs at once at most: `tools/heavy.mjs`, which puts the playable week first. Extend its `FIRST` pattern when wave 2 becomes the critical path.
- The computer is shared. Stop only what this project started. Frame rates count only when the load is below 10.
- Commit and push finished pieces often. Scan for private data first. No force push. Trailer: Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
- `node tmp/watch.mjs <minutes> <labels>` in the background wakes the orchestrator. Start it again each time it ends. Watch milestones, not whole workflows.
- The dashboard needs `progress.json` and the helper agent that writes `dash/status`. Start the helper again when it stops.
- Agents inside a workflow cannot get messages: settle clashes in `CONTRACTS.md`.
- `lab/laws/held-final` is the last exam. No builder may read it.
- three.js 0.187.0 from cdn.jsdelivr.net/npm.

## Notes from the simulation port
`run(n)` counts weeks. `forkTown` works only at block 0. Heavy taxes on going out, working or keeping things still cause famine; tenants are fined for paying rent; fines start on day one: all tuning for `term`. One prompt-wording test in `tests/shell/claude.test.mjs` fails until the tuned clerk is copied in.

- Reviewed by a second agent on 24 December, no changes needed. Prologue chest corrected to 3,400 (CONTRACTS 6.5). Firm owners can go into debt: say "owes". Lettice was in debt by week 8 in 5 of 8 towns: tuning for `term`.

## Notes from the newsroom, for the wave 2 joiner
490 of 591 script lines ship, each bound to log records and signed by a second reader; six more are bound but held (`HELD`). Nobody calls `compose` yet: `await ready()` first, then `compose` with `code`, `weeks` (from the real stops) and `seen`. Pieces may be null and `ads` may hold fewer than two. `liveAsk(paper)` and `liveLead(paper, reply, log)` are for live Claude. `renamed-goods-gossip-04` took 2 to 4.6 s and must be made fast or held. INSPECT had no rows in one term with a must-keep law: check. `paper.js` (873 lines) wants splitting. Best pages so far: `tests/tale/PAPERS.md`.

## Notes on the constable, for the wave 2 joiner
`sim/constable.js` is done but off. To switch it on: `eye: null,` in `H` (`features.js`); in `laws.js`, `this.at = 0;` in the constructor after `this.telling = false;`, `this.at = place;` in `assess()` after `let out = null;`, and `* (H.eye === null ? 1 : H.eye(this, l, who, brain, slot, this.at))` at the end of `p` in `breach()`. The exact strings are in `tests/town/eye.mjs`. Then `walk(true)` before `makeTown`. Wait until `w1:features` has finished with those files. Balance over whole terms is untested. `tests/town/hooks.test.mjs` has one failure: it replaces `H.duty`, which now exists.

## Known weak spots
The stage starts in 2.8 s on a simulated phone (was 5.5) and 2.5 s at 1440p. Sundays block phones up to 397 ms (`bestOf()` in `story/stops.js`; fix in `tmp/requests/w1-join.md`). Ten-week terms are too hard (careful play survived 0 of 5). The clerk without Claude, since the grammar (03:18): on 349 unseen everyday laws of its own maker, 74% right and sure, 88% within two taps, 1.7% wrong but sure (0.9% judged by eye). `lab/laws/dev`, mostly jokes and oblique laws: 27 right and 94 within two taps of 304. An independent typist writing as people do on phones got far less: 41 of 120 right and sure, 15 more within two taps (47%), 7 wrong but sure, 57 refused or offered something else. **Independent, 08:08, 160 laws, marked by a third agent: 74% within two taps, 2 of 160 wrong but sure; 69 of 119 passes are only the player's own words.** Round four was left unfinished and untested; round five (`lotl-clerk-finish`, wf in the workflows folder) finishes it: `w4:plain-5`, `w4:typist-final`, `w4:marker-2`. After that the clerk is frozen for the held-final exam. **Independent, 06:13 (`w4:typist-last`): 75% within two taps, 21 of 80 at once, 4 of 80 wrong but sure.** Round four runs in workflow `lotl-clerk-honest`: `w4:plain-4`, then `w4:typist-chat` and `w4:typist-family`, then `w4:marker`. After round three (06:09) its maker got 66% within two taps on 80 new laws in the voices of a child and an office manager, 1 wrong but sure, judged by itself; `w4:typist-last` measures independently. Two new typists (05:07, 05:14; pub talk and strategy) got 44% each, with 1 of 80 wrong but sure each; `w4:plain-3` is told to put a net under everything (the literal habit, a joke with an answer). After the second round (05:00) its maker measured 69 to 74% within two taps on unseen laws, target 85%. The live prompt scored 85% with an agent standing in for Claude, judged by its own mender; real Claude has never answered it. Phone start-up (5.4 s against 5) and night rain (16.6 ms) need a quiet machine. Motion has hardly been watched. Live Claude, real phones and the final sound need the owner.
