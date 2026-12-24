> **Owner's rule for the best version:** melodies keep their written pitch, octave included. See `lab/audio/best/READ-FIRST.md`.

# Sound: final

A pit band for the toy theatre: clarinet, pizzicato bass, accordion, brushed drum, plus harbour air and desk sounds. All made in code.

**No agent can hear, and nobody has listened to this.** It rests on music theory and measurement. A person must listen before release: serve the repo root, open `listen.html`, press Start and work down its list.

Built on `pit-band`. From `clockwork`: the canon, the gears' clock, the key that only clicks, the loss that runs down. From `shanty-chamber`: coins that run out, the one-letter change, faster reactions, stingers in the band's current key.

## Interface

```js
const audio = createAudio(ctx);        // make both while loading
audio.resume();                        // from the first tap; then play() works at once
audio.setState({ hour, trust, trouble, dodge, crisis, rain, crowd });
```

| Call | Does |
|---|---|
| `setState(s)` | `hour` 0-24; `crisis` 0-1, or a problem id, or `null`; the rest 0-1. Send any subset. Bad values are ignored |
| `play(name, { hold, gain, pan })` | Returns its length in seconds, or 0 if it did not play |
| `duck(on, db = 6)` | Call from the crier's `onSpeaking`. Everything drops 6 dB, then returns |
| `clock()` | `{ playing, bar, beat, bpm }`. Turn the gears from this. `playing` is false while the band rests |
| `setVolume(group, v)` | `master`, `music`, `ambience`, `stingers`, `ui` |
| `suspend()`, `resume()`, `dispose()` | Mute by suspending. The context stays yours |
| `ready` | Resolves when the home-key sounds exist |

Names: `NAMES`. Stingers are `seal loophole scheme fine newspaper win loss`; the rest are desk sounds, including every name in `DESIGN.md`.

- **Before the first tap, sounds are dropped**, so the silent opening cannot burst out later.
- **One stinger at a time.** A new one fades the old one and the band waits for the new one. At the ending, wait for the length `play('loss')` returns before `play('newspaper')`, or the loss is cut short.
- **Discovery:** `play('loophole', { hold: true })` keeps the band silent until `stamp`, `seal`, `newspaper`, `win` or `loss`, or for 25 s.

## States

| State | What changes |
|---|---|
| Day, evening | F major. A canon chorus: the accordion obeys the clarinet to the letter, one bar late |
| Night | Slow, low clarinet, gaps for the sea |
| Trust under 0.46 | One letter of the tune changes: A becomes A flat. Nobody follows in canon |
| Trust under 0.33 | A second letter goes (D flat); tuning loosens. The climax stays |
| Trouble over 0.5 | Coins counted down each strain, 8 to 1 |
| Trouble over 0.7 | Accordionist laid off, bass takes a chorus, the clarinet's B key only clicks |
| Dodge over 0.5 | Tiptoe bass, muttered slides |
| Crisis over 0.5 | D minor, 138 bpm |

Thresholds have a small dead band, so values hovering there do not flicker.

## Theme: "The Letter of the Law"

Original, but not checked against a tune database. The pompous decree (C C A-C F) meets the sliding dodge (E E-flat D). 32 bars, AABA, 112 bpm. The day form lasts about 173 s; the opening phrase returns 2.1 times a minute. All notes are in `score.js`.

## Measured (Chrome, 48 kHz, 60 s; the critic's scripts)

| | Day | Night | Crisis |
|---|---|---|---|
| LUFS | -17.8 | -19.3 | -17.9 |
| True peak, dBTP | -6.4 | -7.3 | -6.2 |
| Speech index, voice at -16 LUFS | .76 | .78 | .75 |
| Same, with `duck()` | .88 | .91 | .89 |
| Roughness, median / 90th percentile | .041 / .104 | .058 / .094 | .074 / .142 (pit-band .087 / .173) |

- No clipping or isolated clicks in eight states, or in 18 s of random changes.
- Six seals in 150 ms are as loud as one.
- The biggest stinger jump over the band is `seal`: 4.0 dB in the critic's script, 5.6 dB in `check.mjs`, which compares with a quieter passage.
- Desk sounds stand 5 to 9 dB above the day band in their best frequency band. `hover` is only just audible in a crisis (+0.3 dB).
- **A crisis is heard 1.2 to 1.9 s after `setState`** in all three live browsers. In the score, nightfall takes up to 2.2 s and morning up to 3.2 s; add about 0.8 s of queue.
- Offline loudness agrees within 0.4 dB across Chrome, WebKit and Firefox.

| | Chrome | WebKit | Firefox |
|---|---|---|---|
| Worker, live, % of a core | 2.4 to 2.5 | 2.4 | 4.1 to 6.5 |
| Sounds ready, s | 1.5 to 2.1 | 1.8 to 2.3 | 1.9 to 3.3 |

`check.mjs` passes in all three. **Two Firefox runs failed while the Mac was badly overloaded** (load average 65 to 500; sounds took 9 to 13 s). In one the music started late and a crisis took up to 2.6 s. That led to a fix: baking now pauses often to let the music through. In the other, after the fix, the band dropped out during the half-second freezes and then came back. A repeat passed, but a slow phone could show the same.

The levels in WebKit and Firefox were measured just before that fix, which does not change the sound; Chrome's were measured again after it and match.

These vary with load on a shared Mac. Sounds hold 29 MB of memory. Code is 32 KB compressed.

## Checks

- `node tools/heavy.mjs node --test lab/audio/final/score.test.mjs`: harmony, canon, parallels, clashes, repeats, tuning, reactions.
- `node tools/heavy.mjs node lab/audio/final/check.mjs chrome` (or `webkit`, `firefox`): levels, then a live run with freezes, rapid suspend and resume, no worker, and disposal. `LIVE=1` skips the levels.

## A person must listen for

1. **Does the clarinet sound like a clarinet?** It carries nearly everything and is the biggest risk.
2. Does the tune resemble one you know?
3. Is it pleasant after ten minutes?
4. Do the gulls, crowd, owl and quill sound real?
5. Is the crisis tense, or muddy?
6. Does low trust sound sad, or just out of tune?
7. Do the clicking key and coins read as poverty, or as a fault?
8. Are the jokes clear: canon, `loophole`, the silence before the stamp?
9. Does 6 dB give the real crier enough room?
10. Does it survive a phone speaker?

## Weak or untested

- Slow or overloaded machines: see the Firefox note above.
- Real phones, real Safari, iOS interruptions, hidden tabs and long sessions.
- The tune is 59% leaps: memorable, but hard to hum.
- In the evening, one two-bar passage returns with the same notes after 79 s, though with new timing.
- Stingers follow the band's key, not the exact chord, so `seal` cuts across whatever was playing.
