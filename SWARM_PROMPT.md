# Letter of the Law: autonomous swarm build

Use workflows to build, test and publish the game described here as a Claude artifact. I am opting into large multi-agent orchestration: ignore the "under 10 agents" size guideline. Run from start to finish without asking me anything.

## Who it is for

My friends. They open a link, often on a phone, possibly with no Claude account and no patience for instructions. Success means they laugh, play again, send me their newspaper, and are impressed that Claude built it with swarms of agents. When goals compete, **fun for them comes first**, technical showing-off second.

## The game

**You run a small harbour town by writing laws in plain English. The town obeys exactly what you wrote, not what you meant.**

You are the new magistrate of an island town with about 200 residents. Each has a home, a job, money, needs, relationships and a temperament. Each week brings a problem: rats in the granary, a bread shortage, rents doubling, a festival nobody can sleep through. You type a law. Claude reads it and turns it into a formal rule. The simulation enforces that rule literally, and self-interested residents work around it.

Pay a bounty on rats and somebody starts breeding rats. Ban noise after ten and the tavern opens at four in the morning. Then you amend the law, and the amendment has consequences too.

- **Opening:** a 15-second scene of a sensible-sounding law going badly wrong in the 3D town. Then the player gets the pen. No menu or tutorial wall first. Skippable.
- **Session:** a first term of 5 weeks, 10 to 15 minutes, deliberately forgiving. Finishing it, win or lose, unlocks the full 10-week term. One law, amendment or repeal each week.
- **Win:** finish the term with the town solvent, fed and still trusting you.
- **Lose:** bankruptcy, famine, or being run out of town.
- **Ending:** a newspaper front page and a statute book, telling the true history of this run: your laws, who exploited them, and what happened.
- **Sharing:** the ending gives a funny headline and summary to copy, plus a town code. A friend who opens that code (a plain `#town-1234` hash) gets the same town and problems, so they can compare how each of them ruined it.
- **Tone:** dry, warm, funny. The comedy comes from logic and from specific people, never from random wackiness.

### The rule that must not be broken

**Claude interprets. The simulation decides.** Language models are inconsistent as referees, so Claude never sets an outcome, a number or a piece of world state.

1. The player writes a law in English.
2. Claude compiles it into a rule in a small, closed rule language: who it covers, what triggers it, what it does (ban, require, tax, subsidise, bounty, cap, ration, schedule, license), amount, place, time, exemptions, enforcement, expiry.
3. A deterministic validator accepts or rejects the rule.
4. The player sees "How the clerk read it" in plain words, before enacting. They can reword it.
5. The simulation runs the week. Residents choose actions by their own interest under the current laws, so most loopholes emerge with no script.
6. Claude also plays the town's lawyer, proposing schemes as sequences of legal simulation actions. The engine tests each one, and residents adopt it only if it is really legal and really pays.
7. Claude writes the petitions, gossip and newspaper from the simulation's event log. Every claim must trace to a logged event.

If a law cannot be expressed, the clerk says so honestly and offers the nearest enforceable reading. Never pretend.

### It must work without live Claude

Assume many friends are signed out. **Typing a law in your own words must still work for them**, because that is the fun part. At build time, agents write and compile a library of at least 3,000 varied laws. The page matches what the player types against that library and fills in amounts, places, times and groups with a local parser. A sentence-builder over the same rule language catches the rest, and petitions and newspapers come from a large pre-written stock filled from the event log. Never show an error or a "sign in" wall. Live Claude widens what can be understood and makes the writing more specific; it is not a dependency.

### Look and sound

- A 3D diorama of a harbour town, seen from above: steep streets, market, tavern, granary, courthouse, docks. Day and night, weather, seasons.
- Every resident is visible and doing what the simulation says they are doing. Click anyone to see who they are, what they want, and which law they are currently dodging.
- Laws leave visible marks: queues, signs, shuttered shops, smuggling at night, a suspicious number of rats.
- One strong art direction chosen by competition in phase 1. No default low-poly look, purple gradients or generic dashboard panels.
- **Graphics target: AAA quality.** Judge against the best commercial diorama and city-building games, not against other browser demos. Expect physically based materials, soft shadows, baked or screen-space ambient occlusion, convincing water with reflections and foam, atmospheric depth, golden-hour and lamplit-night lighting, bloom and colour grading used with restraint, dense hand-placed-looking detail, and residents with readable silhouettes and varied animation. Composition and lighting matter more than effect count.
- **Quality tiers** picked automatically by measured frame time: high, medium and phone. The phone tier must still look beautiful.
- All models, textures and sound effects are made by this project's own code, at run time or baked at build time (lightmaps, ambient occlusion, texture atlases, impostors). Load the first scene fast and stream finer detail after. Adaptive music through Web Audio. An optional town crier through the `tts` capability.

### Not in this version

Multiplayer, accounts, leaderboards, a shared database, level editor, extra towns. Do not add them. Put spare effort into depth and polish.

## Platform facts

Read the claude-artifacts `guide` (pages, design) and `describe_capabilities` (sample, tts, ui) before designing. Key constraints:

- Publish as a multi-file artifact using `publish_files`. Plain JavaScript modules, not bundled or minified. Pin Three.js to an exact version from an allowed CDN. Renderer: WebGL2.
- External requests are blocked, apart from listed script, style and font hosts. No `alert`, page-started downloads or service workers. Audio starts only from a click. Web Workers may load from the page's own files.
- `sample` spends the viewer's own Claude usage and asks permission on first use. Call it only on a player action, never on a timer or in a loop. Aim for one call per law and one per week's end. Handle every error code. The default tier can take 5 to 60 seconds, so the wait must be entertaining: the clerk visibly deliberates while the town carries on.
- Treat player text and Claude's output as untrusted: `textContent` only, strict validation, and no player text able to alter the rules of the game.
- Preserve a run in progress across reloads (`claude.hot` and guarded localStorage).
- Declare `sample`, `tts` and `ui` only.

## How to run

The orchestrator plans, launches workflows, reads results and decides. Agents do the work. Keep these files current so the build survives context compaction:

- `making-of/`: a real screenshot and a short factual log entry at every phase and polish round (agents used, what failed, what changed)
- `STATE.md`: phase, what is done, what is next, workflow run ids
- `DECISIONS.md`: each judgment call, with a one-line reason
- `CONTRACTS.md`: module interfaces, event log schema, rule language, file ownership
- `QUALITY.md`: every gate below with its latest measured result

Work in a public GitHub repo. Commit and push after every meaningful, passing step, not just at phase ends. Only the orchestrator commits and pushes. Before each push, scan for secrets, personal details and absolute local paths. Never force-push. Two agents never edit the same file at the same time.

**At most two CPU-heavy jobs run at once, across the whole project.** This Mac is shared with other work. Start every simulation batch, training run, audio render, test suite or browser script with `node tools/heavy.mjs <command>`, which queues for one of two slots. `tools/shot.mjs` queues by itself. A script must not start several busy workers inside one slot. This rule overrides any instruction to run checks side by side. Allow for queueing time in command timeouts.

### Phase 0: prove the risky parts (about 6 agents)

Build throwaway tests: 200 residents rendering at speed; simulation in a worker; rule compilation on 40 varied laws; a tiny town where a rat bounty really does lead to rat breeding, unscripted. If one fails, change the design now and record it.

### Phase 1: design by competition (about 18 agents)

- Four independent game designs, from different angles: systems depth, comedy, teachability, drama. Three judges score them. Merge the best parts into `DESIGN.md`.
- Five art directions, each delivered as a rendered scene, not a description. Three visual judges choose from screenshots.
- One architect writes `CONTRACTS.md`. Two critics attack it for gaps before anyone builds.

### Phase 2: playable slice (about 6 agents)

One week, one crisis, one law, start to finish, in the chosen art style. Do not widen until a fresh agent plays it and can explain what happened and why.

### Phase 3: parallel build (about 45 agents)

Run several workflows side by side whenever their files do not overlap. Two groups work at once.

**Specialist art teams (about 25).** One artist each for the courthouse, tavern, granary, market, homes, docks and ships, lighthouse and landmarks, streets and terrain, sea, sky and weather, foliage, props and signs, residents, animation, animals, and night lighting. Each builds to the style guide in a shared viewer, goes through at least three rounds with a separate hostile critic, and is accepted only from screenshots beside its neighbours. A lighting lead and a composition lead own the whole picture.

**System teams (about 20).** Each owns separate files: simulation core, economy, resident decision-making, rule engine and validator, law compiler prompts, lawyer schemes, offline mode, town and terrain, residents and animation, lighting and weather, interface, onboarding, audio, crises and writing. Every module ships with tests. Integrate continuously, not at the end.

### Phase 4: break it (about 28 agents per round)

- **Bots:** thousands of seeded headless terms with different strategies. Tune from the data.
- **Law corpus:** agents who have not seen the compiler prompts write 300 laws: sensible, vague, contradictory, poetic, hostile, in other languages, and attempts to hijack the prompt. Hold back 150 for final scoring.
- **Compiler testing:** test agents answer the game's exact runtime prompts as Claude would, and their replies go through the real validator.
- **Playtesters:** fresh agents play in headless Chrome, each in its own browser, using only what is on screen. Personas: first-timer, optimiser, chaos player, phone user, keyboard-only user.
- **Reviewers:** correctness, performance, security, accessibility, writing.

Verify each finding before fixing it. Fix, rerun, repeat.

### Phase 5: polish tournament (about 24 agents per round)

A blind panel scores screenshots, video frames and play transcripts for: first ten seconds, visual quality, clarity, humour, depth, sound, and "would you show this to a friend?" Fix the three lowest scores at the same time. For each, two or three agents build competing fixes and the blind panel picks one. Keep a change only if a blind before-and-after comparison prefers it.

Stop after 10 rounds, or when 2 rounds in a row bring no measured improvement.

### Phase 6: ship (about 4 agents)

Publish privately, declare capabilities, open the live page and test it there. Fix what differs from local. Add a "How Claude built this" page, reachable from the ending and the title: a scrubbable timeline from first ugly prototype to final town, with real screenshots, the rejected art directions, what each group of agents did, and the funniest bugs. It must impress someone who has never heard of agent swarms. Use only real numbers and events from this run.

## Gates

All must be measured, not asserted. Strategy win rates apply to the 10-week term. Half of all playtests run signed out, and half on a phone viewport. Record evidence in `QUALITY.md`.

| Gate | Target |
|---|---|
| Same seed and laws give the same result | 100 of 100 runs |
| Held-back laws compiled to a fair reading, or honestly declined | At least 90% |
| Unseen laws that reach something the player would enact within two taps | At least 85% |
| Unseen laws refused outright | At most 15% |
| Prompt hijack attempts that alter game state outside the rules | 0 |
| Distinct loophole families that emerge unscripted | At least 12 |
| Doing nothing for a whole term | Loses at least 95% |
| Careless strategy wins | 15 to 35% |
| Thoughtful strategy wins | 50 to 75% |
| Any single repeated law as a winning strategy | None above 40% |
| Frame rate at 1440p on this M1 Pro | 60 fps typical, never below 45 |
| Frame rate with phone viewport and 4x CPU slowdown | At least 30 fps |
| Load to first interactive scene | Under 5 seconds, under 8 MB (up to 25 MB in total, streamed after) |
| Blind visual panel, against commercial diorama games | Average at least 8 of 10, no category below 7 |
| Memory growth across three full terms | Under 10% after the first |
| Longest single frame hitch during play | Under 100 ms |
| Browsers | Chrome, plus WebKit and Firefox through Playwright |
| Fresh playtesters who finish without help | At least 8 of 10 |
| Newspaper claims traceable to the event log | 100% |
| Held-back laws read fairly, or honestly declined, with no live Claude | At least 80% |
| Time from opening the link to the first funny consequence | Under 60 seconds |
| Fresh playtesters who win the 5-week first term | 50 to 75% |
| Fresh playtesters who choose to play again, and can retell something funny that happened | At least 8 of 10 |
| Console errors across a full term | 0 |
| Full term completed with live Claude unavailable | Yes |

If a gate cannot be met after 3 serious attempts, ship the best version and tell me plainly which gate failed and by how much. Never lower a target quietly.

## Autonomy

- Do not ask me questions. Choose the sensible default, log it in `DECISIONS.md`, continue.
- If an agent fails, retry once with a better brief, then route around it.
- If a tool or permission is refused, do not work around the refusal. Use another legitimate route or leave that piece out, and report it.
- Allowed: working inside this project folder, installing npm development packages in it, running local servers and headless Chrome, publishing this one artifact **privately**, and republishing it.
- Not allowed: sharing it or making it public, touching other projects or accounts, paid services, pushing code anywhere except this project's own repo.
- Check plan usage between phases. Always have a published playable version from phase 3 onward, and republish after each improving round. Begin no new round after 90% of the weekly limit, or within 2 hours of its reset at 01:00 UTC on 25 December 2026.
- Spend on quality, not volume. If the gates pass and polish has stopped improving the game, stop.

## When finished

Give me the link, a three-sentence description, the gate table with real results, what is weak or untested, and the three laws most fun to try first. Live Claude calls need my permission click on the published page, so say clearly if that path was tested only with stand-ins.
