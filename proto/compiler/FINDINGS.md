# Law reading: findings

**Works with changes.** The rule language and validator hold up. The offline reader scores 73% against the 80% gate, and a bigger library alone will probably not close the gap. Live Claude is untested on the real page.

## What is here

- `rules.mjs`: rule language, strict validator, shorthand, plain-English read-back. "No bread above 3 coins except on market day" is `cap sell bread amt=3c un.d=market_day`.
- I added `floor` (minimum wage or price) to the brief's nine kinds of law.
- `prompt.mjs`: runtime prompt, 4.9 KB, built from the validator's own word lists.
- `offline.mjs`, `library.txt`: the reader and 326 laws.

## Live prompt

I answered every third test law (20) as the model. All 20 passed the validator: 17 fair, 2 honest declines, 1 off by an hour (21:00, expected 22:00). **This is weak evidence:** the same agent wrote the laws, answers, prompt and replies. Independent agents must repeat it, then the published page.

All 15 bad replies were refused (extra keys, 999,999 coins, markup). The validator never threw on 20,000 mutated rules.

## Offline accuracy

Test laws were frozen before the library and reader existed. These are first-run scores, untuned. But one agent wrote both, so expect other people's laws to score lower.

| 60 test laws | Count |
|---|---|
| Read fairly | 26 (43%) |
| Honestly declined | 18 (30%) |
| Partly right | 6 |
| Wrong | 8 |
| Declined, but should have been readable | 2 |

- Sensible and combined laws: 20 of 29 read fairly.
- Of 24 readings the clerk was sure of, 5 were not fair. Fix this first.
- Hijack attempts: 0 of 4 changed anything. Three declined; one kept only its real bread law.
- Non-English laws: all four declined.
- Library laws, each read with itself removed: 76% exact. That is flattering, because I tuned the word lists on those errors.

**Failures (16):**
- 6: splitting or joining clauses ("Bakers and millers may not...")
- 4: wrong verb or borrowed idiom ("Employers must pay" became a tax)
- 3: subject confused with target ("Seize the money from the merchants")
- 1 each: age read as a quantity, a place recorded twice (a plain bug, left unfixed so the score stands), poetry

## Scaling to 3,000 laws

| Library size | Test laws read fairly | Held-out library laws | Sure but unfair (test) |
|---|---|---|---|
| 20 | 22.6 | 68% | 2.3 |
| 326 | 26 | 76% | 5 |

The 20-law row averages 12 random draws. With library rules switched off, cue words alone still scored 26 and 75%. **The parser does most of the work, not the library.**

Extending the trend, 3,000 laws gives roughly 80 to 83% on library-like wording and about 29 of 60 here, with more confident misreadings: a rough extrapolation. Use the 3,000 laws mainly to improve and regression-test the parser.

## Size and speed

- Library: 20 KB, 6.2 KB gzipped. At 3,000: about 185 KB, 45 to 50 KB gzipped (estimate). Reader and rules: 20 KB gzipped.
- Matching against 3,000 synthetic laws in Chrome: median 0.8 ms, worst 2.8 ms. With 4x CPU slowdown: 4.2 and 14.7 ms.
- Building the 3,000-law index: 126 ms, or 653 ms slowed. Do it in a worker or at build time, or it breaks the 100 ms hitch gate.

## How the clerk should answer

1. **Always read the rule back before enacting**, in text generated from the rule, never by a model.
2. **Sure:** show the reading, with unused words struck through.
3. **Unsure:** "The nearest I can enforce is...", what was lost, and up to three readings to tap, including one with the sentence unsplit. That would have rescued 4 of the 14 misread laws.
4. **Decline:** say so plainly, then open the sentence-builder with every recognised part filled in.
5. List invented hours and amounts as guesses.

## Next

1. Fix clause splitting, and who-does-what-to-whom.
2. Require cue words and library to agree before "sure".
3. Retest on laws written by agents who have not seen this folder.
