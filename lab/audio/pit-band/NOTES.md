# Pit band

Clarinet, pizzicato bass, accordion, brushed drum. **I cannot hear, and nobody has listened to this.** Judge it with `listen.html`.

## Theme: "The Letter of the Law"

Original, not checked against a tune database. 32 bars, AABA, F major, 4/4, 112 bpm, light swing. A pompous *decree* meets a sliding *dodge*. `_` holds an eighth, `-` rests.

```
A   C5_ C5_ A4 C5 F5_ | E5 Eb5 D5_ -- A4_ | D5_ D5_ Bb4 D5 G5_ | F5 E5 C5_ ----
    D5_ D5 F5 Bb5__ A5 | Ab5__ F5 D5_ B4_ | C5 F5 A5_ F#5__ D5 | F5 D5 B4_ Bb4_ --
A2  bars 1-4, then: D5 F5 Bb5_ Ab5 F5 D5_ | C5 F5 A5_ F#5_ D5_ | G5 F5 D5 B4 C5 D5 E5_ | F5_ -- F4_ --
B   A4__ Bb4 A4_ D4_ | G4__ A4 G4_ C#4_ | F4 E4 F4 G#4 A4___ | B4__ C5 B4_ G#4_
    A4_ C#5_ E5__ G5 | F5__ E5 D5_ A4_ | B4_ D5 F5 A5_ G5_ | E5 Eb5 D5 Db5 C5_ --
A3  bars 1-3, then: F5 E5 G5_ Bb5_ -- | D6__ Bb5 Ab5_ F5_ | C6_ A5 F5 F#5 A5 D5_ | F5 D5 B4 D5 C5 E5 G5 Bb5 | F5_ ---- F4_
```

## Use

`createAudio(ctx)`, then `setState({hour 0-24, trust, trouble, dodge, crisis, rain, crowd})`, the rest 0 to 1; `play(name)`; `setVolume(group, v)`; `suspend()`, `resume()`, `dispose()`. `NAMES` and `GROUPS` list options.

- Night: slow, low clarinet. Low trust: F minor, loose tuning. Treasury trouble: the accordionist is laid off and the bass takes a chorus. Dodge: tiptoe bass, muttered slides. Crisis: D minor, 138 bpm.
- Stingers stop the band; it re-enters on a phrase. `play('loophole', {hold: true})` keeps it silent until `play('stamp')`.

## Measured (Chrome, 48 kHz, 60 s)

| | LUFS | Peak dBFS |
|---|---|---|
| Day | -17.8 | -6.2 |
| Night | -19.4 | -7.3 |
| Crisis | -17.9 | -6.3 |

No clipping. Cost, % of a core: Chrome under 4, WebKit 3, Firefox 4.5. No exact repeat in 300 s, but phrases return with new timing. Sounds ready in 1.5 s (Firefox 4.6), using 22 MB.

Checks: `score.test.mjs`, `check.mjs`.

## Weak

Untested on phones. Night timing unmeasured. A crisis takes 1.5 to 5 s to be heard; day and night wait for a phrase. Voices and gulls may sound false.
