# Clockwork

The town clock drives music box, gut strings, wooden bars, bellows reeds, ratchets and bells. **I cannot hear, and nobody has listened.** This rests on theory and measurement; judge it with `bench.html`.

## Theme: "To the Letter"

G major, 4/4, 116 bpm, AA'BA', 32 bars. Original, but not checked against a tune database. Digits are quavers. The C# is one tooth too far, then corrected.

```
A  G5.3-D6.1-C#6.2-D6.2 | G5.4-A5.2-B5.2 | C6.3-E6.1-D6.2-B5.2 | A5.4-F#5.2-D5.2
   G5.3-D6.1-C#6.2-D6.2 | E6.4-E6.2-F#6.2 | G6.3-F#6.1-E6.2-D6.2 | B5.4-A5.4
A' bars 1-6, then G6.3-F#6.1-E6.2-C6.2 | B5.2-A5.2-G5.4
B  B5.4-G5.2-E5.2 | D6.4-B5.2-G5.2 | F#6.4-D6.2-B5.2 | D6.6-rest.2
   A5.3-C6.1-F6.2-C6.2 | E6.4-D6.2-C6.2 | C6.3-B5.1-A5.2-F#5.2 | A5.4-C#6.2-D6.2
```

It works as a canon: a second voice obeys it to the letter, one bar behind, without semitone clashes. A 16-bar interlude of 3-, 5- and 7-toothed gears follows.

## State

- Night: slow, sparse, soft comb.
- Low trust: E minor harmony; the follower stops obeying.
- Trouble: players leave, teeth go missing, coins are counted.
- Dodge: a nasal reed copies every note, a quaver late.
- Crisis: G minor, 139 bpm.

## Use

`createAudio(ctx, { phone })`, `resume()` from a click, `setState({ hour, trust, trouble, dodge, crisis, sea, rain, market, tavern })` (hour 0-24, others 0-1), `play(name)` (`SOUNDS`), `setVolume(group, v)`, `suspend()`, `dispose()`. `clock()` gives bar and beat, so gears can turn in time.

## Measured (Chrome, 60 s, 48 kHz)

| | LUFS | True peak dB | Core | First repeated phrase |
|---|---|---|---|---|
| Day | -18.4 | -2.5 | 3.4% | 397 s |
| Night | -20.6 | -6.4 | 2.6% | 268 s |
| Crisis | -16.2 | -1.4 | 3.7% | 249 s |

Eight states average -18.5. No clipping, even with stingers piled up. Clock onsets within 0.2 ms. Loops join smoothly. Pitched sounds within 9 cents. WebKit and Firefox run without errors.

Fixed from measurements: crisis phrases repeated after 83 s.

`node --test lab/audio/clockwork/test.mjs`; `node lab/audio/clockwork/measure.mjs`.

## Weak

The tune itself returns within each cycle, rescored. Core use is an offline estimate. Crowds and gulls are likeliest to sound false. Sounds hold 35 MB of memory (phone setting: 30), and take about 1.1 s to compute. Real phones are untested. State changes wait for the next bar or two.
