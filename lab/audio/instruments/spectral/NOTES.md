# Sound: spectral instruments

The same soundtrack as `lab/audio/final`, with new players. `score.js` is byte for byte the same, and so are the form, tempos, keys, states, exports and names. For how to call it, see `lab/audio/final/NOTES.md`.

**Nobody has listened to this version, and no agent can hear.** Every claim below is a measurement. To judge it, serve the repo root, open `listen.html`, press Start and use the button that switches between the old and the new instruments.

## What changed

- **Clarinet (the melody).** Up to 36 sines a note, each with its own level path. One number, how strongly the reed swings, moves them all, the high ones furthest. So attacks start dark and brighten, soft notes are mellow, and releases lose their top first. Tongue noise, hiss that beats with the note, a breath before a phrase, pad taps, slurs that hand over from one tube length to the next.
- **Bass.** A plucked string with one strength and one fading time per partial, a second slower swing, a slightly sharp start, a knock from the box and the finger's noise.
- **Accordion.** Each reed keeps its own colour and tuning error. Reeds start from rest, at slightly different moments. The fingers of a chord land one after another. The bellows waver and turn.
- **Drum.** Every hit is made as it is played, and a harder hit is brighter.
- **Room.** Each player sits somewhere in a 9 x 11 x 5 m box and gets six reflections from there. The tail has 16 slowly moving delays, not 8 fixed ones.
- **Timing.** Players drift ahead or behind over several notes and come back. The clarinet sits back on a new phrase, hurries through runs and leans on the top of a leap. With no tune to stay under, the others play out.

## The reference, and its limits

Notes and two tunes were rendered from the Mac's General MIDI bank, only to measure. Nothing from it is in the project; the formulas are ours.

**It is a weak reference.** Its clarinet uses the same short loop from C4 to A4, only transposed. Loud and soft notes have the same tone. Held notes barely move (0.1 dB) and most attacks are cut to 5 ms. It was therefore used only for the steady balance of partials. For attacks, dynamics and releases we used published work:

- Li, Almeida, Smith and Wolfe, JASA 139 (2016), 825: clarinet attacks grow at about 1000 dB a second, accents at 1300; a tongued stop falls at about 400.
- UNSW, "Clarinet acoustics: an introduction": odd partials rule the low register, and playing louder lifts the high partials much more than the first.
- Ensemble timing: a search summary gave a spread of 32 ms for a wind trio. We did not read that paper.

We found no usable published figures for accordion attacks or for how fast a plucked double bass fades. Those are set by judgement.

## Before, after and reference

"Brightness" is the spectral centroid. Single notes, without the room, measured shortly before the last small changes; the comparisons of repeats, slurs, room and timing are from the final code.

| Clarinet | Before | After | Reference |
|---|---|---|---|
| Brightness, C5, soft / loud | 1398 / 1365 Hz | 1080 / 1557 Hz | 1340 Hz bank; should rise with loudness |
| Brightness, F3, soft / loud | 1145 Hz (one level measured) | 800 / 1230 Hz | 875 Hz |
| Brightness, F5, soft / loud | 1510 Hz (one level measured) | 1180 / 1500 Hz | 1778 Hz: **ours is duller** |
| Even partials 2 and 4, F3 | -37, -35 dB | -24, -19 dB (loud) | -36, -22 dB |
| Movement of partials 3 to 8 in a held C5 | 0 to 1.1 dB | 0.7 to 2.1 dB | none in the bank (loop) |
| Pitch wander in a held note | 0.1 cents | 2.1 cents | 1.2 cents, bank |
| Difference between repeated notes | 0.6 dB per partial | 2.8 dB | 0 in the bank |
| Dip in a slur (four intervals) | 0.1 to 8.0 dB | 1.6 to 2.6 dB | no figure found |
| Attack growth | set by the reed model | 850 to 1500 dB/s, about | 1000 to 1300 dB/s |

| Accordion | Before | After | Reference |
|---|---|---|---|
| Brightness, C4 / C5 | 1720 to 1850 / 1640 to 1970 Hz | 1500 to 1780 / 1760 to 2290 Hz | 1341 / 2389 Hz |
| Brightness, soft / loud stab | 1226 / 1575 Hz | 1450 / 1854 Hz | same at both, bank |
| Difference between repeated notes | 6.9 dB | 5.2 dB | 0 in the bank |

| Bass | Before | After | Reference |
|---|---|---|---|
| Brightness, F2, soft / loud, 60 ms in | 178 / 197 Hz | 214 / 279 Hz | 367 Hz: **ours is duller** |
| First partial falls 20 dB, A1 / F2 | 0.76 / 0.62 s | 0.77 / 0.73 s | over 1.7 s, but the bank loops |
| Difference between repeated notes | 1.8 dB | 5.8 dB | 0 in the bank |

| Drum | Before | After | Reference |
|---|---|---|---|
| Different versions of a brush tap | 6 | every hit | 1 per loudness |

The bank's brush sounds were measured, but the new drum was **not** compared with them.

| Room and timing | Before | After |
|---|---|---|
| Clarity C80 | 21 dB (almost dry) | 11 dB |
| Strongest tone in the late tail, over its surroundings | 11.1 dB (rings) | 9.0 dB; an ideal smooth tail gives about 8.6 |
| Decay at 250 / 1000 / 4000 Hz | 0.90 / 0.81 / 0.57 s | 0.84 / 0.81 / 0.63 s |
| Spread of entries: clarinet, accordion, bass, drum | 4 ms each, all independent | 8.0, 6.7, 3.5, 3.2 ms |
| Link between one entry and the next | none | 0.55 to 0.69 |

Our spread stays far below the 32 ms quoted for a wind trio: a band with a drummer is tighter, and more would blur the canon.

## Checks

- `score.test.mjs`: all 16 tests pass. `check.mjs`: everything passes in Chrome on this exact code.
- WebKit and Firefox: the live part passes on this exact code. Their loudness part passed on the version just before the last small changes (inaudible partials skipped, sounds prepared faster).

| | Chrome | WebKit | Firefox |
|---|---|---|---|
| Worker, live, % of a core | 2.8 | 2.9 | 3.9 |
| Same, old instruments | 3.4 | not run | 3.4 |
| Sounds ready, s (old) | 1.2 (2.1) | 1.2 | 1.4 (2.0) |
| First sound after the tap | under 0.1 s | under 0.1 s | under 0.1 s |

**These speeds swing with the load on this shared Mac.** Nearly the same code also gave 5.0% in Chrome and 7.9% in Firefox, before the last trimming. Rendered in one piece under Node, the band alone costs 2.7 to 3.4% against 1.5 to 1.8% for the old one, so expect it to need nearly twice as much.

| Loudness, LUFS (`check.mjs`, Chrome) | Day | Evening | Night | Crisis |
|---|---|---|---|---|
| After | -17.6 | -18.6 | -20.2 | -17.6 |

True peaks stay under -6 dBTP. Night is about 1 dB quieter than the -19.3 in the old notes. How well the crier is understood was not measured again; the room is wetter now, so it should be.

Each instrument stays within 1 dB of its old loudness by day, at night and in a crisis, except the night drum (3.3 dB quieter). Two stingers were turned down: `seal`, which stood out from the new band by more than the 6 dB limit, and `fine`, which came close to it. Code is 14 KB larger, uncompressed.

`check.mjs` and `score.test.mjs` are copies that point here. The tests and their limits are unchanged.

## What still differs from the real thing

1. The clarinet's change of colour with loudness follows a rule we chose to fit the published description. It was not fitted to a recording.
2. High clarinet notes are duller than the bank's. So is the bass.
3. The accordion's two reeds beat very evenly. In pictures of the sound this is still its most mechanical feature.
4. The breath before a phrase and the pad taps are set by judgement. They may be too quiet to notice, or odd.
5. Slurs across the break have no squeak or resistance, and the player never misses.
6. The gulls, the crowd and the desk sounds were not touched, apart from the new room tail behind the desk sounds.
7. Real phones and real Safari are untested.

## Listen for

1. Clarinet: a player, or an organ stop? Try the opening tune, then night.
2. Repeated notes and slurs in the first four bars.
3. Is the room a room, or a wash? Does the crier stay clear over it?
4. Accordion stabs: wheezy and warm, or buzzing?
5. Does the looser timing swing, or stumble?
