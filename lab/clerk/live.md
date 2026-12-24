# The live clerk: prompt for rule language 2

**Not yet run on live Claude.** The figures below come from the prompt's own author answering it by hand, after reading the validator. They show the format works. They do not show what players will get.

## Use

```js
import { buildPrompt, buildRetry, openReply } from './prompt.mjs';
const opts = { have, book };                       // have: Set of built features (FEATURES). book: [{ id, text }], laws in force
sample(buildPrompt(text, opts), { modelTier: 'default', cache: false })
const { ok, value, dropped, errors } = openReply(answer, opts);
```

- `ok` false: one retry with `buildRetry(text, answer, errors, opts)`, then the offline reader.
- **Always pass `have`.** Words, lines and examples the engine cannot run are then left out. Without it Claude is offered the whole language, and most of it does nothing yet.
- `value` always passes `validateReply`. Run each rule through `settle()` before enacting, and show its guesses beside `lost`.
- For `changes`, call `applyChange()` before showing the enact button. `openReply` does not know the book, and does not check that an amended law can run.

## The reply

| `read` | Holds | Player sees |
|---|---|---|
| `exact` | rules or changes, rarely an offer | the reading, enact |
| `nearest` | the same, with `lost`, and 1 or 2 offers | the reading, then "or did you mean" |
| `wish` | 2 or 3 offers, no rules | the offers, best first |
| `decline` | 1 or 2 offers, no rules | the refusal, then the offers |

- Each offer has its own `lost`. An offer is one tap, enacting is the second.
- `say` is Mr Tench's remark. The prompt bars him from predicting, hinting at a dodge or claiming events, because nothing checks what he says.

`openReply` is kinder than `validateReply`, and stricter:

- A bad offer is dropped and the good reading kept.
- An offer that repeats a reading is dropped.
- If the best reading needs an unbuilt feature, the offers that can run take its place: one becomes a `nearest`, two or more a `wish`.
- A refusal with nothing to offer is an error, so it earns the retry.
- A remark with markup in it, or one that is too long, is dropped.

## Size

| Features built | Bytes, before the player's text |
|---|---|
| all | 8,979 |
| tiers 1 and 2 | 8,462 |
| tier 1 | 7,398 |
| none | 5,460 |

The player's text adds up to 400 characters, and the book up to 12 laws of 60 characters each.

## Checks

`node tmp/clerk-live/check.mjs` (scratch, may be cleared). All pass:

- Every example passes the validator, with all features, tier 1, tiers 1 and 2, none, and with each feature missing in turn.
- Hostile text (quotes, newlines, tags, 5,000 characters) stays inside one JSON string.
- Broken replies are refused without an exception.

### 80 laws from `lab/laws/held-now`, drawn by seed

| | 50 laws, whole language | 30 other laws, tier 1 only |
|---|---|---|
| Valid at first try | 50 | 30 |
| exact / nearest / wish / decline | 11 / 31 / 4 / 4 | 4 / 25 / 1 / 0 |
| Something a player would accept, in the author's opinion | 41 (82%) | 21 (70%) |

- **Refusals: 4 of 80 (5%)**, each with an offer. Target: at most 15%.
- **Acceptable: 62 of 80 (78%). Target: 85%, so missed**, even by a friendly judge. The two columns are different laws, so the gap between them is only a hint of what tier 2 is worth.
- One `exact` hid a guess ("free bread for kids" became a loaf a day). The prompt now says that every figure in an exact reading must be the player's own. The 50 were answered before that and other small edits, and not again.
- Of the 50 answers written with the whole language, 15 had nothing left to enact under tier 1. That is why `have` matters.

Where nothing acceptable was found:

- **Tier 1 only:** unpaid wages and overtime, finders keeping geese, age ranges, old fish. Wages need `wages` and `delay`; finders need `strays` and `purse`.
- **Any tier:** people by name, offices such as mayor, equal pay, seniority, and laws about themselves.

## Read-backs to fix in `rules.mjs` (seen here, not changed)

- `if qty>=1/day`: "beyond the first no in a day".
- `if owns:bread>=2`: "if they own at least two bread". It should count loaves.
- `cap own goose amt=0i`: "No one may keep more than no geese". Better read as a ban.
- `award egg`: "Stray eggs belongs to".

## Still to do

1. Fresh agents who have not seen the validator should answer `buildPrompt()` on new laws, and others should judge the result.
2. Try it on live Claude: valid replies, time taken, and whether `say` keeps to its limits.
3. Try hijack attempts. Here there is one example in the prompt, the quoting check, and the validator behind them.
