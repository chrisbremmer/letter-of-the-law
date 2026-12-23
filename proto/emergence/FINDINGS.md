# Unscripted loopholes: findings

**Verdict: works, with changes.** Self-interested residents plus literal laws produce exploits nobody scripted. About a third of the families are really our choice of actions.

Run `node test.mjs` (43 s) or `node experiments.mjs 6 5 101` (2 min). I tuned on seeds 1 to 3; results below use unseen seeds 101 to 106, each against the same town without the law.

## The three required cases

- **Rat bounty.** 170 of 200 residents breed rats; 0 without the law. They also import about 400 a week by ship and bankrupt the treasury. On repeal they dump them: in seed 1, wild rats went 479, then 57, then 1,340. Make rats sterile (data change only) and breeding falls to 0. A hen bounty also gives breeding; a bucket or cloth bounty gives buying to hand in.
- **Noise curfew, 20:00 to 24:00.** On average 2.5 of 3 taverns open before 08:00 (6/6 seeds). A 22:00 ban moves hours in only 4/6. At a fine of 10, publicans treat it as a fee (5/6).
- **Bread cap.** An arms race: cap bread, it is sold as cake (6/6). Cap both, they barter (6/6). Cap every deal, bakers move past the boundary (6/6). First week: hoarding 5/6, hunger 4/6, queues only 3/6. **Resale failed: 2/6.**

No good, trade, place or loophole is named in the engine (tested). Two control laws did nothing.

## How emergent is it really?

- **A. Chains no action describes (5):** pest breeding; buying or importing to claim a bounty; mass release on repeal; rush to substitutes under rationing; and, less reliably, shortage with hunger and queues.
- **B. Ordinary actions, but I wrote the option value knowing the exploit exists (8):** shifted hours; fine as fee; leaving the jurisdiction; hoarding; moving house or crowding; hire and sack; circular sales for a subsidy; lay-offs. Circular sales is the weakest: a loop lets friends trade back and forth.
- **C. Effectively hard-coded, because the action exists to dodge (6):** relabel, barter, re-registering a trade, lending before inspection (one bucket passes about 100 homes), paper firms, false reports.

A and B make 13 families, just above the gate of 12. They survive with all C actions removed, though cap effects weaken. Counting only A, the gate fails. **Missing: smuggling.** Hiding goods and gifts were never chosen, and covert trade was rare, probably because leaving town or relabelling pays better. Licences and sacking fines did little.

## Determinism and speed

- 100 of 100 runs gave one hash. Chrome, WebKit, Firefox and Node agree on three seeds. Use only `+ - * /` and `sqrt` in the simulation.
- CPU per week, 200 residents, on a heavily loaded machine: 64 ms with no law, 123 ms with the bounty, 222 ms with four laws. Worst 2-hour step 29 ms, so keep it in the worker.
- At 60 and 100 residents most responses hold; with so few firms, some vanish.

## Recommendations

1. **Decision model.** Give every good a personal value: its best use after law (sell, hand in, export, breed). Score each action by that value.
2. **"Same deal, different description."** Sellers search name, form of deal, hour and place for the best net price.
3. **Actions.** Keep these 29 (`engine.mjs`). Allow lending all week, make leaving town dearer so smuggling pays, and add rent, which is untested.
4. **Rule language.** Laws match events, never intentions. Use the fields in `laws.mjs`. Expiry is validated but not yet enforced.
5. **Keep physical properties in data.**
6. **Slow it down.** 135 people reacted on day one. Let one person discover a scheme and friends copy it.
7. **Fix the base economy before tuning win rates.** About half the town has no wage, and some go hungry before any law.

## Making it readable

- Re-run each new decision with one law switched off. If the choice changes, log "because of law X" with the gain. That makes newspaper claims traceable; the cost is included above.
- Show the first adopter by name, then a count, then the side effect.
- Compare with a shadow town without the law: "rats: 57 in the streets, 1,700 in cupboards".
