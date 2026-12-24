# Shanty chamber: "To the Letter"

**Nobody has heard this.** It rests on theory and measurement. Use `listen.html` before release.

## Theme (D mixolydian, 4/4; `_` = half beat, `.` = 1½ beats, number = beats)

- Call: D4 A4. G4_ F#4 | G4 C5. B4_ A4 | B4 D5. C5_ A4 | G4 F#4 E4(2) | D4 A4. G4_ F#4 | G4 C5. B4_ G4 | A4 G4_ E4_ C4 E4 | D4(3)
- Answer: D4 A4. G4_ F#4 | G4 C5. B4_ A4 | B4 D5. E5_ D5 | C5 B4_ A4_ A4(2) | D5 A4. B4_ C5 | B4 G4. A4_ B4 | A4 G4_ E4_ C4 E4 | D4(3)

Leaps shrink (fifth, fourth, third) on one rhythm. Three more eight-bar strains are in `score.js`. Trouble lowers F# to F; a crisis also lowers B.

## Use

`createAudio(ctx)` returns `ready`, `setState`, `play`, `setVolume`, `suspend`, `resume`, `dispose`. Use `resume()`, not `ctx.resume()`; muted sounds are dropped.

State: `hour` 0-24; `trust`, `treasury`, `dodge`, `crisis`, `rain`, and optional `bustle`, `tavern`, all 0-1. Volume groups: `master`, `music`, `ambience`, `stingers`, `interface`. Sound names: exports `STINGERS`, `INTERFACE`.

- Night: slower, harp, bowed leads. Trust: warm strings.
- Empty treasury: coins that run out. Dodging: pizzicato shadowing the tune.
- Crisis: string pulse, drum, bell.

## Measured (Chrome, 60 s)

| | LUFS | Peak dB | % of a core |
|---|---|---|---|
| Day | -18.1 | -4.9 | 3.3 |
| Night | -19.6 | -5.6 | 3.5 |
| Crisis | -17.1 | -5.0 | 3.7 |
| Everything at once | -16.0 | -4.3 | 3.7 to 4.2 |

- No clipped samples. Losing bass to a phone speaker costs 2 to 3 dB.
- The form lasts 213 to 320 s. Inside it, note-for-note repeats last at most 7 s (three seeds). Strains do return, recast.
- Ready in 1.4 to 2.8 s; 29 MB of memory.
- `live.mjs` (real-time test; `check.mjs` measures) passes in Chrome, WebKit and Firefox.

**Over budget:** WebKit takes about 5% by day and 7 to 8% at worst (offline, noisy). `{ hall: false }` saves about 1 point by day.

## Fixed from the numbers

Crisis chords released before they spoke; seal weak on phones; a 19 s crisis repeat; a timer leak.

## Untested

Real phones, long sessions, Firefox loudness and cost, likeness to existing tunes.

Run both scripts through `tools/heavy.mjs`.
