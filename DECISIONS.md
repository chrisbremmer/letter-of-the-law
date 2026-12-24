# Decisions

- Phases 0 and 1 run together: they do not depend on each other until the contracts are written.
- Commits use a GitHub no-reply address, so no personal email appears in a public repo.
- three 0.187.0, not 0.188.0: the newer one was two days old.
- Performance runs take a GPU lock, so parallel agents do not distort each other's numbers.
- Asked to swarm harder: added law reading, economy and voice swarms beside stage 1, because their inputs were ready and their files do not overlap. Later stages got bigger specialist teams, not more copies of the same job.
- The law reader got its own contest because the prototype scored 73% against an 80% gate, and its author warned that a bigger library alone would not fix it.
- The look is the carved toy theatre: mean 8.0 from three judges. One judge preferred golden harbour and warned that the theatre reads as a flat shelf of houses, so the refinement has to fix camera depth.
- The development machine is shared with unrelated heavy jobs. Frame-time results now carry the machine's load, and a gate counts only when measured with load below the core count.
- At most two CPU-heavy jobs at once, enforced by `tools/heavy.mjs`, because the Mac is shared with other sessions. Agents still think and write in parallel; only heavy commands queue.
- Sound contest paused at 25 minutes: its three composers were using up to three heavy jobs, and nothing waits on them. Law reader and economy agents that started before the limit are finishing as they are.
- The design-and-contracts tail of the first workflow is replaced by a new `lotl-build-plan` workflow, because it was written before the economy, script and refined look existed.
- "Fair or honestly declined" was a weak target: live reading scored 93% while refusing 81 of 150 laws. Added two harder targets that count refusals, widened the rule language (geese, relative amounts, rewards in kind, recipients, states, wages owed), and changed the clerk from judge to helper.
- Any prompt that starts CPU work must name `tools/heavy.mjs`. The law-reading prompts did not, and one agent ran four training jobs at once.
- The build plan sat finished for over an hour because its workflow was also waiting for a slow, unrelated agent. Later workflows pass work on as each piece lands, and the orchestrator watches milestones and not only whole workflows.
- Gaps between two owners' files are settled in `CONTRACTS.md` by the orchestrator, because agents inside a workflow cannot receive messages. First case: section 10.7, how the stage draws people, animals and set pieces.
- Stopped the last four economy hunters early. The machine was at load 646, mostly from unrelated work, and they were queueing ahead of the game builders to test a version that has been replaced.
- Sound is now judged against recordings of real instruments. Loudness, peaks and clarity all passed while the band sounded fake to its first human listener.
- The town could act out only 126 of 304 practice laws when wave 1 was built. Widening that comes before more art.
