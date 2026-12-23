# Platform findings

**Verdict: works, with changes to the plan (below).** The worker, saves, Claude wrappers, audio and town codes work in Chrome 159, WebKit 27.2 and Firefox 162 under the local copy of the artifact's security policy.

Run: `node --test proto/platform/platform.test.mjs` (14 tests, 1 s), `node proto/platform/browser-check.mjs` (22 checks in each of 3 browsers, about 75 s), `node proto/platform/audio-check.mjs [wav folder]`.

## What the design must do

1. **No `Math.sin/cos/exp/log/atan2/hypot` in the simulation.** Their results differed between the three browsers. `+ - * /`, `Math.sqrt` and integer operations gave the same 4,000-tick hash in all three and in Node. Avoid `pow` too. One stray `Math.sin` would break shared town codes.
2. **Never wait for `claude.use()`.** It can take over 60 s to answer `null`. The clerk waits 1 s, then the local reader takes the law.
3. **Never put a timeout on a Claude call.** The wait may be the viewer reading the consent box. Offer "Use the clerk's own book" from 12 s instead.
4. **"Try again" after a bad answer needs `fresh: true`.** The platform replays identical questions for five minutes, bad answer included.
5. **`hot.snapshot` must answer at once, but the state is in a worker.** So the worker sends a save every second, on pause, and straight after each law.
6. **Create the AudioContext while loading.** The first one blocks the page for 250 to 370 ms. Made on the click, it caused a 317 ms hitch.
7. **Never fall back to the browser's own voice.** The `tts` documentation forbids it. It also contradicts itself on Safari, Firefox and phones (`null`, or a platform-drawn button); the wrapper handles both.

## Measurements (M1 Pro, 200 residents, simple test scene, sound on)

Other agents shared the machine.

| Case | Median / p99 / worst frame |
|---|---|
| Chrome, 2560x1440 | 16.7 / 17.7 / 18.2 ms |
| Chrome, phone view, 4x CPU slowdown | 16.7 / 18.3 / 24.3 ms |
| WebKit | 17 / 19 / 19 ms |
| Firefox (not capped at 60) | 8 / 24 / 46 ms |
| 17 ms ticks, in worker | 16.7 / 18.6 / 18.7 ms |
| 17 ms ticks, on the page | 16.7 / 33.3 / 34.6 ms |
| Clicking Sound, phone view, 4x slowdown (2 runs) | worst 51 and 34 ms |

- Chrome's 4x slowdown does not slow the worker (tick time was unchanged), so it says nothing about simulation speed on a phone.
- Overloaded at 8x, the town slows (136 of 160 ticks a second) but frames stay smooth.
- A save is 25 KB and takes under 1 ms on desktop, up to 3 ms with the slowdown, 5 ms in Firefox. A reload straight after enacting a law lost nothing.
- **Audio thread, offline estimate, % of one core:** Chrome 4 to 6, WebKit 3 to 8, Firefox 2 to 3. Noisy: some WebKit runs were cheaper with reverb than without. In Chrome, reverb is about half the cost.
- Muting suspends the audio context.
- Sounds are baked in a worker in 0.4 to 2.2 s and hold 12 MB of memory. Nothing is downloaded.

## Bugs the tests caught

- Every concertina note threw an error. The check now renders every mood.
- Waves were about 10 dB louder than the tune. Rebalanced.
- Four deliberate faults (law not saved, `Math.sin` in the simulation, mute not suspending, `innerHTML` with a dead Stop button) were all caught in all three browsers.

## Not tested

- **Nobody has listened to the audio.** Tuning, levels, clipping, loop seams and harmony were checked by calculation and spectrogram only.
- Real `sample`, `tts` and `claude.hot`: only the scripted stand-in, written from the runtime 0.2.111 documentation.
- A published artifact, including whether its address bar follows the `#town-1234` hash.
- Real phones, iOS audio interruptions, pausing in a hidden tab, and long-session memory.

## Reuse

- `claude-bridge.js`, `save.js`, `seed.js`, `sim-host.js`, `sim-client.js` and the audio files are close to production. Adapt the save validator to the real state.
- Do not ship `sim-core.js` (a load generator), `lab.js` (a test bench) or `fake-claude.js`.
