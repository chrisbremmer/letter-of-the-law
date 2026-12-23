# The offline clerk: results, use, and what to add to the language

**It misses the 85% target on new laws.** On laws it had never seen it reads fairly, or honestly declines, about 58%. The 85.7% on the dev writers is flattering. The other target holds so far: 1 sure-but-wrong law in 226 new ones, although it said "sure" only 13 times.

## What is here

- `reader.mjs`: `read(text)` gives `{ status, rules, lost, guesses, alternatives, conf }`. Call `ready()` and one throwaway `read()` at load.
- `plain.mjs`: rewrites slang, old English and headline style into plain wording. This helped more than any other single change.
- `combine.mjs`, `settle.mjs`: the grammar, learned and retrieval readers each hear the law twice, plain and as written. A small model weighs every reading they offer. "Sure" needs two readers to write the same rule with no words left over.
- `prompt.mjs`: the live prompt, second version.
- `score.mjs`: one grader for every reader. `build.mjs`: retraining and cross-validation.
- `weights.mjs`, `data.mjs`: written by `build.mjs write`. Do not edit.
- `own.txt`, `own2.txt`, `own3.txt`: extra laws, used for tuning. `check.txt`: the last check. Do not tune on it.

## Results

"Good" is read fairly plus honestly declined.

### New laws, graded once each by a frozen reader

One agent wrote the laws, their labels and the front end, so other people's laws may score lower.

| Reader | own2 (92) | own3 (74) | check (60) | All 226 | Sure but wrong |
|---|---|---|---|---|---|
| **final** | 57.6% | 58.1% | 60.0% | **58.4%** | 1 of 13 sure |
| learned | 56.5% | 55.4% | 55.0% | 55.8% | 3 of 18 |
| grammar | 55.4% | 55.4% | 50.0% | 54.0% | 2 of 27 |
| retrieval | 46.7% | 48.6% | 60.0% | 50.9% | 4 of 15 |
| prototype `offline.mjs` | 48.9% | 48.6% | 45.0% | 47.8% | 11 of 26 |

- The final reader was a newer version for each batch, because each batch was used for tuning after its grade. Only `check` graded the version shipped here.
- On `check`: 19 fair, 17 declined, 15 needless declines, 8 wrong but marked unsure, 1 sure but wrong.
- In 35 of the 226 the right reading was among the alternatives. If the player taps it, 73.9% end well.
- Always declining would score 42.0% on these 226.
- The lead over the best single reader is small. The clearer gains are fewer confident mistakes and more right answers to tap.

### Dev writers, leave one writer out (600 laws)

The learned and retrieval readers were retrained without each writer. The grammar reader is hand-written, and the front end was tuned on all eight writers, so these figures flatter.

| | Fair | Declined | Needless | Wrong, unsure | Sure but wrong | Good |
|---|---|---|---|---|---|---|
| final | 180 | 334 | 62 | 24 | 0 of 43 sure | **85.7%** |

By writer, 1 to 8: 85.3, 89.3, 85.3, 85.3, 94.7, 81.3, 81.3, 82.7. Always declining would score 58.2%.

## Using it in the game

1. **Show the read-back before enacting, even when it says "sure".**
2. **Show the alternatives on a decline too.** On `check`, the right reading was among them for 12 of the 24 misses, declines and wrong readings together.
3. Show `lost` and `guesses` beside the reading. They are a help, not a proof: nobody has audited them.
4. **It is large.** The reader and all it imports come to 215 KB gzipped, not minified, against 18 KB for the prototype.

## What to add to the language

Counts are laws out of 600 dev laws that use the words, found by a word search, or labellers' hand tallies where it says so. 296 of the 600 have no fair reading today. Every addition needs four things together: validator, read-back, engine behaviour, and both readers. Without the engine part, a rule would pass and do nothing.

### Add now

1. **Goose.** 27 laws, 25 with no fair reading.
   - Add `goose` to `obj` and to the `ANIMAL` list, with the plural "geese".
   - It needs geese in the town. Players bring them up unprompted, so it is also the best joke per line of code.
2. **Changes relative to now.** 54 laws use such words, 36 with no fair reading. Two labellers put this first in their batch.
   - Add amount units `x_now` (percent of today's figure) and `x_usual` (percent of the starting figure). "Halve the rent" is `cap rent house amt=50x_now`. "Freeze bread" is 100.
   - The engine turns it into coins on the day the law passes, and the read-back prints that number, so the player sees what they did.
   - Leave out shares of other things, such as a tenth of the catch.
3. **Exceptions by goods.** Labellers tallied 6 in one batch ("nothing sold on Sunday except bread").
   - Allow `obj` inside `unless`.
4. **`fire` as a thing.** 25 laws mention fire, smoke or buckets, 13 with no fair reading.
   - Rename the act `fire` to `dismiss`: four labellers called it a trap. Add `fire` and `bucket` to `obj`.

### Add next

5. **Where it goes.** About 50 laws by hand tally: gifts, seized goods and fines that go to someone.
   - Add `to`, a `who` or a place, on `require give`, on `tax`, and on `pen`. Allow `victim` in `pen` only.
   - "Thieves pay the baker back double" stays out of reach.
6. **Being drunk, ill, in debt or on duty.** About 35 by hand tally. "Drunk" alone is in 14 laws, 9 with no fair reading.
   - Add a condition `{"k":"is","state":"drunk"}`. Start with `drunk` and `in_debt`, and only where the engine tracks them.
7. **Repeat offences.** Small count (3 laws by word search), but it makes laws feel like laws.
   - Let `pen` be a list of up to three, for the first, second and third offence.

### Leave out

- **General "if this happens, then that".** About 40 by hand tally, but it is a programming language. Penalties, conditions and weather already cover the common part.
- **Deadlines and "until".** 44 laws use such words, but only 17 have no fair reading. `weeks` and `when` cover much of it.
- **Laws about laws.** Better as a button: let players repeal a law from the book.
- **Lying, quality of goods, offices, and single acts such as search or eat.** Each is rare and needs its own simulation.
- **Weather, death, feelings and thoughts.** Labellers tallied 5 to 11 in each of seven batches. Declining is right, and the clerk's reply is the joke.

### Faults in `proto/compiler/rules.mjs` to fix first (reported by labellers, not changed here)

- `clashes()` ignores place, time and exceptions, so it says "cannot both be obeyed" about laws that can be. "Dump on the hill, never in the street" sets it off.
- `report` takes no thing, so "report smugglers" cannot say what is reported.
- `age` does not say whose age, or whether it is in years or days. `stock` has no unit.
- Some read-backs are awkward: "Nobody may light at the granary".

## The live prompt

New in `prompt.mjs`: how to strip a voice down to its order, traps (`fire`, geese, drunk sailors), no invented prices for "cheaper" or "half", fixed price as cap and floor, and four new examples. It is 7.7 KB, against 4.9 KB. All seven examples pass `validateReply`. **It has not been tried on live Claude.** Compare it with the old prompt on the same laws before switching.

## Limits and checks

- **Robustness:** 2,521 junk, damaged and shuffled inputs gave no exceptions, no invalid rules and never more than 3 alternatives.
- **Speed** (Node, on a very busy machine): median 8 to 10 ms a law, 95th percentile 45 to 185 ms, worst 542 ms. The first read took 803 ms.
- **The prototype's 60 test laws:** 95.0%, 2 of 14 sure readings wrong. Not evidence, because the learned reader trains on them.
- **Not tested:** any browser or phone, minified size, the game itself, languages other than English, real players, and the exam sets, which were never opened.

## Rebuilding

Run `node lab/readers/final/build.mjs fold <1-8|own|own2|own3>` for each group (about 40 seconds each), then `cv`, then `write`. After changing only `plain.mjs`, run `again` instead of the folds, then `write`.
