# State

- **Now:** `wf_e4393a0e-abe` builds wave 1, one playable week, under `game/` from `CONTRACTS.md`. Then testers and fixes, up to three rounds.
  - The engine port got its own early agent, `town-port`. `w1-engine` reviews it afterwards (`CONTRACTS.md` section 3).
- **Also running:**
  - `wf_418f131f-c09`: the offline clerk is being tuned in `lab/clerk/offline`, then six tests and a fix. When it ends, copy the newer files into `game/clerk/`.
  - `wf_57f8f708-f9f`: stopped after 12 of 16 hunters, to free the processor. Findings for the owners of `game/sim` are in `lab/economy/hunt/ROUND2.md` and the folders beside it.
  - Soundtrack: tunes are approved and locked (`score.js`). The owner listened and said the instruments sound fake. `lotl-real-instruments` reworks them into `lab/audio/best`. When it ends, copy that over `game/sound` (same exports) and update the private listening page.
  - `lotl-early-pieces`: five wave 2 pieces that need only the contract (built, newspaper view, statute book and menu, tiles, script packer), each with a critic.
  - `lotl-newsroom`: ten reporters bind script lines to log records, ten fact-checkers, and `story/paper.js`. Tested on sample logs until the engine writes every record.
- **Owner's standing order (23 Dec):** confirm everything fully and deliver one best version. Do not hand back options to choose from. Every gate in `QUALITY.md` needs a measured result or a plain statement that it could not be measured.
- **Next:** wave 2 (section 3 of `CONTRACTS.md`): five weeks, more kinds of law, newspaper, opening, sound, statute book, "How Claude built this". Start the parts that do not depend on the join as soon as their inputs exist.
- **Known weak spots:** terms are too hard; the offline clerk misses its target; phone start-up and night rain need measuring on a quiet machine; motion has never been watched.
- **Port base:** `game/sim` was ported from `lab/economy` at commit c3ca6ba.
- **Reserved:** `lab/laws/held-final` is the last exam. No builder may read it.
- **Pinned:** three 0.187.0 from cdn.jsdelivr.net/npm.
- **Dashboard:** `progress.json` is edited by hand at each stage; `tools/progress.mjs` adds live agent data.
