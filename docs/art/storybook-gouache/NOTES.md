# Storybook gouache

**Palette.** Day: cream lime `#f4e3c1`, coral tile `#c9583a`, teal sea `#24859a`, mustard `#e9ac3c`, violet shade. Roofs cool to slate toward the hilltop, so the eye climbs from warm quay to court. Night: Prussian blue, amber lamps, pale moon path.

**Type.** Grenze Gotisch for the law, Averia Serif Libre for everything else. The paper is painted on a canvas; the words are real text.

**Lighting recipe.** Colours are mixed in display space, not physically based. Each time of day (`js/script.js`) sets a light, two shade mixtures, bounce, occlusion tint and haze. A saturated half-tone sits where light meets shadow. Cloud shade rests the corners.

**Techniques**
- A brush atlas, one random tone per stroke, mapped in metres on every surface. Strokes jitter light, shadow edges and colour, and change size in octaves with distance, so paint never slides over the picture.
- Surfaces also write a brush offset; the final pass uses it to re-cut every edge.
- Top-down height map gives occlusion. Lamplight is traced through it once at load, so 84 lamps cost one texture read.
- Town is one mesh with a cached shadow map. 61 people, geese, gulls and boats are another, posed from a bone texture.
- Small mirror pass for the sea.

**Measured** (M1 Pro, headless Chrome, other agents running)

| Case | Average | p99 |
|---|---|---|
| 2560x1440 day wide | 60 fps | 17.7 ms |
| 2560x1440 night close | 60 fps | 17.6 ms |
| Same, uncapped: day wide / night wide / night close | 112 / 131 / 163 fps | 24.9 / 21.7 / 20.4 ms |
| Phone viewport, 4x CPU slowdown, wide | 60 fps | 18.3 ms |

An earlier phone run gave 26 fps with 387 ms hitches. I then trimmed the phone mirror pass; whether that or a quieter machine fixed it is unproven. Ready in 1.5 to 3.3 s on desktop, about 5.3 s on the slowed phone. About 1.18 million triangles and 18 draw calls a frame; 163 KB of source. WebKit and Firefox render it correctly; speed not measured there.

**Not tested.** A real phone, weak GPUs, long sessions, 200 residents.

**With more time.** Weather, seasons, dawn and dusk, simpler distant people, expressions, a calmer mid-town by day.

Debug: `?time=night&view=close&cam=x,y,z,dist,azimuth,elevation,fov`.
