# State

- **Now (stage 1, four workflows at once):**
  - `wf_dcdf485c-c82`: prototypes, design contest, art contest, contracts. Prototypes and designs done.
  - `wf_013ac5f0-34f`: law corpora, three offline readers, exam. Output in `lab/laws`, `lab/readers/final`.
  - `wf_57f8f708-f9f`: economy and loophole hunt. Output in `lab/economy`.
  - Voice contest: done, see `docs/writing/VOICE.md`. Every writer must follow it.
  - Sound contest: PAUSED to respect the CPU limit. Resume `wf_179c9c57-ce3` with its edited script once the law readers and the economy build finish. Output in `lab/audio/final`. No agent can hear it, so a person must listen before release.
  - Script: done, 600 lines. `lab/writing/check.mjs` passes. `lab/writing/FACTS.md` lists the 49 record types the event log must provide.
- **Law reading without Claude is weak** (best reader so far: 74% on unseen writers). The design must offer nearest readings and the sentence-builder, not just trust the parser.
- **Next:** reconcile CONTRACTS.md with `lab/`, then the playable week, with the specialist art teams starting beside it.
- **Reserved:** `lab/laws/held-final` is the last exam. No builder may read it.
- **Pinned:** three 0.187.0 from cdn.jsdelivr.net/npm.
- **Dashboard:** `progress.json` is edited by hand at each stage; `tools/progress.mjs` adds live agent data.
