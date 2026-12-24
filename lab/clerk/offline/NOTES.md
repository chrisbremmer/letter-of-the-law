# The clerk without Claude

Plain words in; up to three different laws out, best first; a sentence-builder already filled in. Rule language: `lab/clerk/rules.mjs`, version 2.

## Use

```js
import { read, ready, setSlot, slots, tray } from './reader.mjs';   // or post { id, text, have, book, week } to worker.mjs
ready();                                                            // once, off the page's thread: 0.3 to 0.7 s on a crowded machine
const r = read(text, { have, book, week });
```

- `have`: Set of engine feature codes that are built, or null for all. Laws are cut down to fit and each cut is stated in `lost`. A law that cannot be cut to fit is dropped.
- `book`: `[{ id, rules, text }]`. Needed for "repeal the ...", "make it two", "not on the docks", "no curfew this week". Without it no change is offered.
- `week`: a law about this week's problem. The builder holds it when nothing was understood.
- `r.status`: sure, unsure, wish, change, stuck. `r.offers[i]`: `rules` or `changes`, `lost`, `guesses`, `p`. `r.left`: words the first offer does not use, with offsets, to strike out. `r.reply`: the same in the shape live Claude answers in, already validated.
- `r.builder`: `{ rule, slots: [{ k, value, heard, a, b, alts }] }`. `heard: false` means a guess: draw it dotted. After a tap call `setSlot(rule, k, value)`: it returns a valid law and the slots that had to move. `tray(rule, k, have)` lists what a slot may hold.

**Always show the reading and the other two offers, even when `status` is sure.**

## How it works

`hear` (spelling, tags, times, amounts, clauses) then `offer.generate` (some hundred valid laws) then `audit` (what each law changes in what was typed) then two small word models and a linear scorer (`model`) then three that differ. A law it cannot place is offered as a habit in the player's own words, at the latest third.

## Results

**The figures in this section are from before `audit.mjs`. Newer ones are in `../NOTES.md`: 53% by strict judges before the fixes, 59% by eye after them, not 71%.**

"Near" is a strict automatic comparison with hand-written answers (`match.mjs`, 0.72 or more). Laws no labeller could express are left out of it.

|Laws|First is near|Among three|Nothing offered|
|---|---|---|---|
|600 dev laws, each writer left out of training (505 scored)|43%|61%|0|
|150 held-now laws, three writers never used (115 scored)|34%|50%|1 of 150|

The dev figure is flattered: the writer was left out of training, but the word list, patterns and candidate laws were fixed by reading misses on those same dev laws. Held-now is the fairer one. It was run once, on the frozen reader; about five of its 150 texts had been seen before, in result files of older readers. It is spent now: use new laws for the next test. Slips in repealing everything (one held-now law showed them) were mended afterwards, and it was not run again.

**By eye, all 150 held-now laws: about 107 (71%) had an offer I would accept** (40, 35 and 32 of 50; the last writer was trying to break it). In about 23 of those the only good offer was the habit in the player's own words, so about 84 (56%) had a real law. The judge wrote the reader and was lenient. Have somebody else judge before quoting it.

So the target of 85% is **not met** without Claude or the builder. Outright refusals are met (under 1%), but a poor offer is not a refusal.

"Sure" was right (near) 80% of the time on dev writers and for 4 of 8 on held-now.

## Speed and size

- After `ready()`, in a worker, on ten cores with a load of about 450: median 2.5 ms, 95th percentile 23, 99th 45, worst 109; 4 of 600 went over 50. Best of four tries, on the main thread: median 1.5, 99th 19, worst 35. Not measured on a quiet machine, on a phone or in a browser.
- **93 KB gzipped, over the 80 KB limit**, for the files here that ship (`lex hear offer audit model reader builder worker weights`). `rules`, `words` and `wishes` are another 32 KB, which the game loads anyway: 125 KB for everything the first read needs.
- The times above are from before `audit`, which adds about 2 ms a law.
- `CUT=2.2` when writing saves several KB of weights and costs about 1.6 points among three on dev; `CUT=1` gains 0.8.

## What it still gets wrong

Two orders in one sentence; "only" and "except" turned inside out; who does what to whom (drunk sailors, drunk customers); sums that depend on other sums; conditions on what someone has eaten, earned or been told; anything about names, turns or elections.

## Rebuild

Everything through `node tools/heavy.mjs`: `node lab/clerk/offline/build.mjs write` trains and writes `weights.mjs`; `cv` leaves writers out, two at a time; `held` reads held-now with the reader as shipped; `node --test lab/clerk/offline/test.mjs`. `more.txt` holds about 580 laws written for this reader, `gold2.txt` answers for dev laws nobody had expressed, `real-words.txt` words that spelling help must leave alone. Never open `lab/laws/held-final` from here.
