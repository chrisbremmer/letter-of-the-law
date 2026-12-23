# Northern Storm

Tarred timber, wet stone, warm windows, cold sea.

**Palette.** Tar #1b1716, falu red, bottle green, sea teal, mustard, chalk white; roofs in slate, rust and turf. Sea and sky stay blue-grey so paint and lamps carry the colour. Oilskin yellow marks people.

**Type.** IM Fell Double Pica SC for headings, IM Fell DW Pica for text. Ink on rain-spotted paper, words darkening as they are read. At night the paper takes lamplight from one side.

**Lighting recipe.**
- Day: low warm sun through a cloud gap onto the harbour, blue-grey sky fill, hill left in shadow.
- Night: moonlit blue fill, amber lamps, thin mist holding their glow, a turning lighthouse beam.
- Mist is thinner in the close view, or faces turn muddy.

**Techniques.**
- 1,089 lamps baked with occlusion into a 3D texture, so their number costs nothing per frame.
- Materials (timber, slate, cobble, cloth) baked on the GPU at load. No image files.
- Static town shadow map plus a small one for people and boats.
- Ambient occlusion, screen-space reflections, raymarched mist, bloom, warm/cool grade.
- 52 people from 12-bone rigs, drawn in one call. About 142 houses, 1.9 million triangles, 59 draw calls.

**Frame times.** Chrome, Apple M1 Pro. The machine was shared with other work, so single runs vary.

| 2560x1440, uncapped | fps | p50 ms | p95 ms |
|---|---|---|---|
| day wide | 71.5 | 14.0 | 15.1 |
| night wide | 69.2 | 14.1 | 15.8 |
| day close | 72.6 | 13.9 | 15.3 |
| night close | 70.1 | 13.9 | 16.3 |

With vsync, day wide and night close held 60. An earlier night-close run fell to 58 (p95 29 ms). Headroom is only about 2.5 ms, so game logic needs a lower quality tier. Emulated phone (390x844, 4x CPU slowdown, desktop GPU): 60 fps, p95 18 ms. Rendering is capped at 2560x1440 pixels on denser screens. Load takes 4 to 8 seconds.

WebKit and Firefox load without errors; frame rate there is unmeasured. No real phone or weaker GPU was tested.

**With more time.**
- Automatic quality scaling and a shorter load.
- Better hands, elbows and cloth folds; more varied faces.
- Less regular cobbles, softer cloud detail.
- Rain splashes, wet footprints, crowds reacting to the law.
