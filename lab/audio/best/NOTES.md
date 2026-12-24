# Sound: the best band

**Exceptions to "every melody at the pitch `final` plays it": none found.** The scores asked for by both versions agree on all 7,280 melody notes in twelve states (bar, beat, pitch with octave, length) and on every chord. In rendered sound a pitch detector found 877 of 883 melody notes. The six it missed are marimba notes in a crisis, struck while earlier bars still ring; there the evidence is the score comparison and a single-note tuning test (within 5 cents).

**Nobody has listened to this.** No agent can hear. Everything below is measurement or looking at pictures.

`score.js` is byte for byte that of `lab/audio/final`. Form, keys, tempo, states and the exports of `audio.js` are unchanged.

**To listen:** `node tools/serve.mjs`, open `lab/audio/best/listen.html`, press Start. "Hear the old instruments" swaps to `final` and back.

## Who plays what

| Town | Tune | Answers and chords | Underneath |
|---|---|---|---|
| Day | Mandolin, trembling on long notes | Guitar chords; marimba answers | Double bass, brushes, hand drum |
| Evening | Mandolin and guitar share it | Guitar; marimba in the canon | The same, slower |
| Night | Guitar; marimba takes turns | Slow rolled guitar chord | Bass, slow brush |
| Low trust | Mandolin, its paired strings drifting apart | Guitar, marimba | The same, looser |
| Broke | Thumb piano; its B only clicks | One guitar note from the doorway | Bass, a foot, coins |
| Crisis | Mandolin and marimba | Hard strums, marimba roll | Bass, drum |

Based on the judges' winner, `recast`. Dropped because they did not measure like themselves: harmonium, music box, toy piano. The other entries' bass and reeds were not taken: the bass here now measures nearer an upright than `spectral`'s did (8.1 against 8.6 dB), and nothing is left that needs a reed.

## Against recorded instruments

Reference: the General MIDI bank that ships with macOS, rendered locally and only measured. Nothing from it is in the project. It has one loudness layer, identical repeats and short loops, so it can judge attack and average tone only.

Distance to the recorded instrument, dB (smaller is nearer), and its place among 41 instruments (13 for bass):

| | Distance | Place |
|---|---|---|
| Mandolin | 10.3 | 1 |
| Marimba | 12.8 | 1 |
| Thumb piano | 13.8 | 1 |
| Bass | 8.1 | 1 |
| Guitar, against steel guitar | 12.1 | 4 (nearest: mandolin 9.3, nylon guitar 10.9) |

The tuning was done against this same bank, so these places are partly the result of aiming at it. They are not an independent test.

| Judges' defect | Now |
|---|---|
| Mandolin uneven, steps to 7 dB | Largest step 1.6 dB, typical 0.5 |
| Mandolin's lowest partial missing on some notes | Present; all 145 day notes read at the right octave |
| No box behind the pluck | Added; within about 4 dB of the bank for mandolin at the attack |
| Clicks when a string is stopped | No rise in the high band at a stop, on all three string instruments |
| Room too dry (C80 19 to 21 dB) | Mandolin 8 to 9 dB, guitar 6 to 7 |
| Tune too far in front, or covered | Median 11 to 16 dB over the rest in its best band; worst tenth 5 dB (evening) to 10 |
| Brush the same every bar, too loud | Three patterns, some strokes left out, about 5 dB lower |

Repeated notes differ by 2.6 to 5.8 dB in spectrum. Louder is brighter by 1 to 7 dB beyond the change in level.

## Loudness, cost, browsers

Offline renders of the final code, Chrome (WebKit agrees within 0.1 dB, Firefox within 0.6):

| | Day | Evening | Night | Crisis | Broke |
|---|---|---|---|---|---|
| LUFS, `final` | -17.9 | -19.9 | -19.8 | -18.1 | -19.3 |
| LUFS, here | -18.3 | -19.8 | -20.6 | -18.5 | -19.7 |
| True peak here, dBTP | -3.9 | -3.8 | -4.0 | -4.2 | -3.8 |
| Speech index under `duck()`, `final` / here | .78 / .75 | .84 / .83 | .87 / .91 | .81 / .77 | .83 / .89 |

Peaks are about 2.5 dB taller than `final`'s: plucks are spikier than reeds. The speech index is my own estimate, not the script behind the figures in `final`'s notes.

- Code: 24 KB more than `final`.
- Sounds ready: 0.94 s Chrome, 0.95 WebKit, 1.22 Firefox.
- Largest stinger jump over the band: 5.3 dB (`seal`; limit 6).
- 19 of 19 score tests pass.

**Live playback of the final code is not confirmed.** Partway through the last round the test machine's audio output stalled: a bare oscillator with no project code, and `final` itself, stood still in all three browsers too. So the live half of `check.mjs` failed there (9 to 11 checks per browser), and later retries met the same stall. The offline half passed in all three.

The build just before it passed everything in Chrome, WebKit and Firefox. It differs only in the box sound added to mandolin and guitar plucks in `strings.js`. Live figures from that build:

| | Chrome | WebKit | Firefox |
|---|---|---|---|
| Worker, % of a core | 3.2 | 2.7 | 4.0 |
| First sound after the tap, ms | 49 | 16 | 15 |
| Crisis heard after, s | 1.2 to 1.8 | 0.8 to 1.6 | 0.8 to 1.6 |

In Node the box sound did not change the cost (1.7 to 3.1% before and after, music only). **Before wiring this in, run `check.mjs` once in each browser on a machine whose audio works.**

## Still unproven, or known to be weak

- Live playback of the final code (above).
- Whether it sounds real. Only a person can say.
- The guitar measures nearer a mandolin or nylon guitar than a steel one.
- The thumb piano has far less above 4.5 kHz than the bank's (20 to 30 dB). The marimba has less above 7 kHz and rings duller after 0.2 s.
- One marimba step of 4.2 dB remains, near MIDI 82.
- The room's tail is more ringing than ideal (7.6 dB; smooth noise gives 6.0).
- The brushed tap was retuned towards the bank by spectrum; the hand drum has no good reference.
- Marimba phrases were compared note by note but not as side-by-side pictures.
- No measured decay times for a real mandolin or guitar were found, so string decay is judgement.
- WebKit here is Playwright's build, not Safari. No phone was tested.

## Wiring

Copy every `.js` file except the test. New since `final`: `strings.js`, `struck.js`, `percussion.js`, `room.js`. There is no `reeds.js`.

Checks: `node tools/heavy.mjs node --test lab/audio/best/score.test.mjs` and `node tools/heavy.mjs node lab/audio/best/check.mjs chrome` (or `webkit`, `firefox`).
