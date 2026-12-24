# Instruments: physical models

The band from `lab/audio/final` with every instrument, the room and the timing rebuilt. `score.js`, `audio.js`, `ambience.js` and `stream.js` are byte for byte the same, so the interface, state names, tunes, keys and tempi are unchanged. For those, read the notes in `lab/audio/final`. Two small changes elsewhere: `foley.js` turns the `seal` stinger down (peak 0.95 to 0.72, as the new low drum made it leap out), and `worker.js` pauses less often while it prepares sounds.

**Nobody has listened to this.** The owner said of the last version: "Instruments sound fake." This one is closer to reference recordings and published acoustics on nearly every figure below, but figures passed last time too. Only a listener can say whether it is fixed. Open `listen.html` from the repo root.

## What it was compared with

- **The General MIDI bank that ships with macOS**, rendered locally for measurement only. Nothing from it is in the project.
  It is a weak reference in one respect: its clarinet, accordion and bass are short loops. Held notes are frozen, loud and soft have the same spectrum, and the bass never dies away. It was used only for the balance of harmonics, for attacks and for drums.
- **Published measurements** for everything that moves (listed at the end).

Harmonic levels are in dB below the strongest. "Brightness" is the spectral centroid. Notes are MIDI numbers.

## Clarinet (the melody)

Twelve air resonances driven by the flow through a reed that bends shut as pressure rises. Over the break, the register key spoils the lowest resonance and the tube sounds the next. Lips, breath and tongue are separate controls, and vibrato comes from the lip.

| | Before | After | Reference |
|---|---|---|---|
| Harmonics 1-5, note 53 loud | 0 -38 -6 -34 -9 | -1 -41 0 -15 -1 | 0 -36 -1 -22 -9 |
| Harmonics 1-5, note 60 loud | 0 -34 -7 -30 -10 | 0 -31 -2 -16 -4 | 0 -33 0 -20 -6 |
| Harmonics 1-5, note 72 loud | 0 -26 -8 -27 -21 | 0 -14 -8 -20 -10 | 0 -23 -6 -17 -23 |
| Harmonics 1-4, note 81 loud | 0 -25 -13 -31 | 0 -15 -12 -33 | 0 -15 -10 -52 |
| Brightness, Hz: 53 / 60 / 72 / 81 loud | 1054 / 1094 / 1260 / 1620 | 1250 / 1230 / 1700 / 1970 | 1015 / 1489 / 1594 / 2000 |
| Brightness soft to loud, note 60 | 1213 to 1181 (darker) | 1092 to 1387 | brighter when louder |
| Same, note 77 | 1527 to 1498 (darker) | 1581 to 2025 | brighter when louder |
| Wander of the strong harmonics in a held note | 0.01 dB | 0.5 to 1.5 dB, each on its own | never still |
| Pitch wander in a held note | 0 to 0.1 cents | 0.8 to 1.6 cents | small, irregular |
| Six repeated notes: level | identical | 1.6 dB apart | never identical |
| Same, harmonics 2-7 | 0.16 dB apart | 1.0 dB apart | never identical |
| Dip between tongued repeats | 64 dB, total silence | 23 to 26 dB | tongue contact about 37 ms, tube still ringing |
| Slur over the break, 65 to 72 | 3.6 dB dip | 2.0 dB dip | no gap |
| Time to half level, note 53, soft / loud | 75-90 / 35 ms, all harmonics together | 30-60 / 20-35 ms, low ones first | 33-48 ms portato, 29-38 ms staccato |

In the tune itself, 95% of notes are within 7 cents by day, 8 at night and 12 in a crisis (worst 20). A sweep of 300 notes, four strengths, tongued and slurred from both sides, found no squeak and no note that failed to sound; 4 were slow to start.

## Accordion

Paired steel reeds swinging through slots, two unequal puffs a cycle, all on one bellows that is never quite steady and turns round in rests. No two keys are filed alike.

| | Before | After | Reference |
|---|---|---|---|
| Harmonics 1-6, note 60 loud | 0 -2 -9 -9 -11 -14 | -4 0 -3 -13 -8 -19 | -7 -6 0 -16 -9 -10 |
| Brightness, Hz: 48 / 60 / 65 / 72 loud | 1500 / 1790 / 1940 / 1600 | 1230 / 1540 / 1880 / 2200 | 900 / 1580 / 2020 / 2860 |
| Time to half level, note 60 | 10 to 45 ms | 25 to 45 ms, staggered | 5 to 45 ms, staggered |

Before, brightness hardly changed with pitch. Now it climbs as the reference does, though not as far.

## Plucked bass

A string vibrating in two directions, stretched sharp by a hard pluck, touching the fingerboard when pulled hard, heard through body resonances with finger noise.

| | Before | After | Reference |
|---|---|---|---|
| Brightness at the pluck, Hz: 29 / 36 / 45 loud | 250 / 350 / 290 | 510 / 550 / 560 | 660 / 660 / 710 |
| Harmonics 5-8, note 36 loud | -40 -33 -37 -42 | -33 -21 -16 -24 | -25 -15 -27 -28 |
| Brightness soft to loud, note 36 | 117 to 133 | 161 to 236 | brighter when louder |
| Ring (60 dB), lowest harmonics | 2.0 s | 1.5 s, less for higher ones | not usable: the sample is looped |

## Drum and wood

Struck modes of a head, wires on it, snares under it. Each hit is replayed at a slightly different speed, and gentle ones are duller. Bands are octaves from 125 Hz to 8 kHz, in dB below the strongest.

| | Before | After | Reference |
|---|---|---|---|
| Brush tap | -3 0 -2 -7 -7 -4 -6, 35-100 ms | -5 0 -6 -13 -9 -3 -8, 55-95 ms | -4 0 -9 -7 -2 -1 -7, 20-50 ms |
| Brush slap | -2 0 -3 -10 -11 -8 -10, 70-100 ms | -7 0 -3 -13 -14 -8 -10, 80-125 ms | -1 0 -9 -9 -9 -4 -11, 40-55 ms |
| Low drum, 125 Hz to 2 kHz | 0 -6 -18 -31 -44, 80-195 ms | 0 -3 -7 -12 -19, 100-400 ms | -2 0 -6 -12 -18, 300-500 ms |

The low drum is much closer. **The brushes are not: in balance and length the old ones were as near to the reference, or nearer.** What improved there is that hits differ, and soft ones are duller (the reference does neither). The times are how long each band takes to fall 20 dB.

## Room and timing

Each player has a place on a small stage with their own first reflections (left and right arrive at different times), then a shared tail of eight mixed delay lines, two of them slowly moving.

| | Before | After |
|---|---|---|
| Room against direct sound | -10 to -11 dB | -8 to -9 dB |
| Echo density at 10 / 40 / 100 ms (1 = natural) | .01 / .35 / .81 | .07 / .65 / .99 |
| Decay at 250 Hz / 1 kHz / 4 kHz | .89 / .79 / .53 s | .84 / .69 / .46 s |
| Strongest tail resonances over their surroundings | 8.3 dB | 8.4 dB (pure noise: 6.6) |

So the tail fills in sooner, but by this measure it is no less metallic than before.

Players used to have a fixed lag plus independent jitter. Now each drifts a few milliseconds ahead or behind for a bar or two, plus a small slip per note; the clarinet leads slightly. This is tighter than real ensembles (24 to 49 ms), because the brush and bass need to lock.

## Cost and checks

`check.mjs` passes in all three browsers on this exact build. The original was timed live under similar load for comparison.

| | Chrome | WebKit | Firefox |
|---|---|---|---|
| Loudness, LUFS: day / night / crisis | -18.2 / -20.6 / -18.4 | -18.2 / -20.6 / -18.4 | -18.4 / -20.6 / -18.7 |
| Highest true peak, those three states | -5.9 | -5.9 | -6.6 |
| Whole sound, offline, % of a core | 4.7 to 5.0 | 4.5 to 4.7 | 5.5 to 5.9 |
| Worker, live, % of a core (original) | 3.2 (2.2) | 3.4 (not timed) | 6.1 (3.7) |
| Music after the first tap | 49 ms | 16 ms | 16 ms |
| Desk sounds and stingers ready (original) | 1.4 s (2.1) | 1.4 s (not timed) | **2.2 s** (2.1) |

**Firefox is on or over two limits:** 6.1% live against about 6%, and 2.2 s against 1.5 s until every one-shot sound is ready. The music itself starts at once.

- Code: 110 KB against 95 KB, 15 KB more (limit 60).
- All 16 tests in `score.test.mjs` pass: `node tools/heavy.mjs node --test lab/audio/instruments/physical/score.test.mjs`.
- `node tools/heavy.mjs node lab/audio/instruments/physical/check.mjs chrome` (or `webkit`, `firefox`) takes about three minutes. `LIVE=1` skips the levels.

## Still different from the real thing

1. **No listener yet.** Everything here is inferred.
2. Clarinet: the fourth harmonic is too strong in low loud notes (note 53: -15 against -22) and the fifth too strong at note 72. Notes from 81 up have a weak third harmonic when soft. Fingering noise, key clicks and the player's throat are missing.
3. Clarinet breath noise falls away above the last resonance faster than real breath does.
4. Accordion: duller than the reference from note 72 up, too bright at the bottom, and its second harmonic, not its third, leads.
5. Bass: about 20% less bright at the pluck than the reference. No slides or left-hand noise.
6. Brushes ring too long low down, and lack level at 1 to 2 kHz.
7. Desk sounds, gulls and harbour air were not reworked.
8. Stingers use the new instruments but were not individually compared with anything.

## Sources

- Clarinet attacks, mouth pressure, tongue release: Li, Almeida, Smith, Wolfe, ISMRA 2016 (phys.unsw.edu.au/jw/reprints/ISMRA2016-86.pdf); Frontiers in Psychology 2018, 00617.
- Clarinet registers and spectra: UNSW clarinet acoustics (newt.phys.unsw.edu.au/music/clarinet).
- Free reeds: "Acoustics of free-reed instruments", Physics Today; "Accordion acoustics", Acoustics in Practice 2021 (euracoustics.org).
- Pizzicato onset: Guettler, "Onset transient times" (knutsacoustics.com).
- Ensemble timing: PMC4196478.
