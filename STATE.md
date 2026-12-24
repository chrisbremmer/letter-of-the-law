# State

**Overnight run, from 23:00 on 23 December.** The owner is asleep and asked for work to go on all night without them. Do not wait for answers. Standing order: confirm everything fully and deliver one best version, not options.

## Running now
| Run | What | When it ends |
|---|---|---|
| `lotl-join-and-play` | Join the week; then testers on a frozen copy (`tmp/play-<n>`) while `w2:plug` connects the wave 2 pieces; fixes; up to three rounds. Replaces the end of `wf_e4393a0e-abe`, stopped at 02:28 because its last builder kept retesting code that others were changing. All builders' reports: `tmp/join/REPORTS.md` | Look at it, commit, make a private artifact |
| `lotl-film-foes-finish` | Early wave 2: opening film, constable, schemer, motion, light, then speed and an art critic | Commit; pass the plug-in notes to the wave 2 joiner |
| `lotl-plain-english` | A precise grammar in front of the statistical reader; honest doubt; two fresh typists. Also brings the tuned `lab/clerk` into `game/clerk` | Commit |
| `lotl-five-weeks` | Loan, letters, mercy, weeks 2 to 5, schemer wired in, then a balance tester | Commit |
| `lotl-any-law` | Punishments, then customs and places, then 120 fresh laws. Also makes the constable's four edits. Only 126 of 304 practice laws ran before it | Commit; `term` runs `tests/term/version.mjs --write` before release |
| `lotl-records-gags-thread` | Remaining records, more gags (`stage/sets-more.js`), the thread, a critic | Commit; wave 2 joiner adds the import and the director's calls |
| `wf_6662ea49-329` | Real instruments into `lab/audio/best`, tunes locked | Move the new instruments into `game/sound`, but keep that folder's own `audio.js` change (a sleeping context holds only the newest sound) and `cues.js`. Update the private listening page `b9208711-d9e6-4a28-bc5b-29c59f0a7d80` from `lab/audio/listen` |

## Order of work until morning
1. **Playable week** (wave 1) through its testers.
2. **Wave 2** (CONTRACTS section 3), as one workflow that passes work on piece by piece. Start each part when its input exists, not when all of wave 1 ends. Once `w1:records` is done: remaining records. Once `w1:term` is done: five weeks, letters, mercy, winning and losing. Once `w1:join` is done: opening film, thread, more gags, plugging in paper, book, menu, tiles, sound, live Claude and the built page. Specialist artists with hostile critics (SWARM_PROMPT phase 3).
3. **Test and balance** (phase 4): bots, loophole families, unseen laws, friends on phones, three browsers, reload, access, performance. `lab/laws/held-final` is used once, after the clerk is frozen.
4. **Polish** (phase 5): blind panel, the three lowest scores fixed by competing agents. Stop after two rounds without measured gain.
5. **Ship** (phase 6): create the artifact PRIVATELY from `game/`, declare `sample`, `tts`, `ui` only, verify the live page, fill in `QUALITY.md`, update `making-of/`. Never change sharing.

Start no new round after 90% of the weekly allowance, or after 18:00 on 24 December (it resets at 20:00). At 23:00 it stood at 39%.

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
Ten-week terms are too hard (careful play survived 0 of 5). The clerk without Claude: 59% of 150 held laws enactable within two taps (target 85%); the grammar in `clerk/plain.js` is meant to close that. The live prompt scored 85% with an agent standing in for Claude, judged by its own mender; real Claude has never answered it. Phone start-up (5.4 s against 5) and night rain (16.6 ms) need a quiet machine. Motion has hardly been watched. Live Claude, real phones and the final sound need the owner.
