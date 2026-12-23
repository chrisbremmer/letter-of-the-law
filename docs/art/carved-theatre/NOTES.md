# Carved theatre

A harbour town cut from timber, played on a toy stage: laminated hills, silk sea on geared rollers, brass sun and moon on one wheel, footlights, velvet.

**Palette.** Terracotta `#b4502f`, cream `#e9d9b4`, duck-egg `#8fb7b0`, mustard `#c99a2e`, felt green `#5f7a3a`, raw pine `#c79a63`, brass `#dc9f52`, velvet `#8a181a`, deep teal silk.

**Type.** Holtwood One SC (wood type) for headings, Old Standard TT for reading.

**Light.** Day: one low warm limelight from stage left, weak cool sky fill, painted peach-to-teal backdrop. Night: steel-blue moon from behind, 154 amber lamps and windows, footlights.

**Techniques**
- Every piece is a bevelled block with its own grain; shingles are cut singly. Edge distance is stored per face, so paint wears to timber at the edges in the shader.
- Ten material textures painted on the GPU at load.
- Sky, one bounce and all lamps are ray-marched at load into day and night light volumes.
- Contact-hardening shadow; the static town's shadow is cached and only movers redraw.
- 52 people, boats, gears and gulls share one bone texture and one draw call. 24 draw calls, 1.35M triangles drawn per frame.
- Sea: swell, satin highlight, lamp streaks, stitched seams, thread foam.
- Post: ambient occlusion, lens blur, bloom, grade.

**Measured** (M1 Pro, headless Chrome, GPU lock, other agents' browsers possibly active)

| View, 2560x1440 | Vsync median / max | Uncapped best |
|---|---|---|
| Day wide | 16.7 / 18.7 ms | 13.4 ms |
| Day close | 16.7 / 18.5 ms | 9.7 ms |
| Night wide | 16.7 / 18.8 ms | 13.5 ms |
| Night close | 16.7 / 18.7 ms | 9.4 ms |

Phone tier at 390x844 with 4x CPU slowdown: 60 fps, but on this Mac's GPU, not a real phone. Ready in 2.9 s, including a 1.5 s curtain. WebKit and Firefox render without errors; their speed was not measured. An earlier run had one 33 ms frame.

Lesson: a constant array in the shadow shader cost about 10 ms a frame until computed instead.

**Weak spots.** Wide view leaves about 20% headroom at 1440p. Soft shadow edges show slight dither close up. Lamps cast no crisp shadows from people. People are small in the wide view.

**With more time.** Distance detail levels, more hair and face variety, richer hand poses, rain on wires, and seasons as scenery changes.
