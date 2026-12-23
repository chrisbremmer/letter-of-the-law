# Rendering budget: works, with room to spare in Chrome

Scene: 200 animated residents, 150 buildings, 839k static triangles (about 2.3M drawn per frame with shadows and reflections), about 52 draw calls. Apple M1 Pro. `shot.jpg` is the high tier.

## Frame rate (5 s runs)

|Chrome, 2560x1440|Capped|Uncapped|
|---|---|---|
|High|60 fps, worst frame 19 ms|202 fps overview, 295 street, 204 night|
|Medium|60 fps, worst 19 ms|305 / 425 / 308|
|Phone, 390x844 at 2x, `--phone --cpu 4`|60 fps, worst 23 ms|about 600|

Two other uncapped high runs gave 115 and 153 fps; load from other agents varied.

WebKit: 60 fps on every tier (high costs 7.7 ms of GPU time there, 9.5 in Firefox). Firefox renders correctly but is **uneven at 1440p**: high ran at 33-87 fps, p95 24-84 ms, and medium at 63-117 fps, p95 10-44 ms. Other tests were running, so repeat on a quiet machine. No errors in any browser; images match by eye.

## Cost of each effect

GPU ms, high tier at 1440p unless noted. Method (`lab.bench`): draw 24 frames back to back, wait for the GPU, alternate with and without, take the median difference. Phone column is the phone tier on the **M1 Pro GPU**.

|Effect|High|Phone|Use in|
|---|---|---|---|
|Whole frame|5.1 (medium 2.9)|0.69||
|Sun shadows, 4096 map, 12 taps|1.6|0.10 (2048, 5 taps)|all|
|- 5 taps instead of 12|-0.42||medium, phone|
|- contact-hardening (PCSS)|+0.73||optional, high|
|- 8192 map|about +1.5||no|
|- redraw static shadows every frame|+0.34|+0.05|only while the sun moves|
|Screen-space AO, half-res, 12 taps|0.56|+0.16|high, medium (8 taps, 0.32)|
|- full-res AO|+0.53||no|
|Baked vertex AO|0 per frame|0|all|
|Bloom + depth of field together|0.40|bloom 0.10|DoF: high, medium|
|Fog, in the composite|under 0.02|not isolated|all|
|MSAA 4x|1.1|+0.22|high|
|FXAA|0.1|0.03|medium, phone|
|Water reflection, half-res|0.44|0.01, every 3rd frame|all|
|200 residents, including shadows|0.6 (1,000: 1.06)|0.10|all|
|PBR + environment over Lambert|0.63|+0.13|high, medium|
|Detail textures|0.31||all|
|All street lamps, one lookup map|0.12|0.03|all|

## What matters most

1. **Draw calls and CPU animation are the real risk.** At 4x CPU slowdown, one `SkinnedMesh` per resident adds 12 ms per frame, and splitting the town into about 2,400 meshes adds 16 ms. Baked, instanced residents cost 0.3 ms. The reflection pass costs 0.9 ms of that CPU time.
2. Shadow caching saves less than expected. Keep it as insurance for weak GPUs.
3. Compile shaders with `compileAsync` before the first frame: the blocking first draw drops from about 540 to 100 ms, after a 230 ms non-blocking wait. Firefox once took 7.4 s to become ready, **over the 5 s gate**; later 2.3-4.2 s. Keep shader variants few.

## Reference code

- `residents.js`: bone matrices in a half-float texture, clip blending, one draw call per pass.
- `town.js`: merged chunks, data textures.
- `lighting.js`: `CachedSun` (copies static depth, adds residents), `bakeVertexAO` (1.14M vertices, 64 directions, 150-450 ms at load), `surface()`. Its alpha output stores the ambient share, so AO never darkens sunlight.
- `pipeline.js`: AO, bloom, DoF, fog and composite; disabled effects compile out.
- `water.js`: foam and depth tint from the height map.

URL switches include `?tier=phone&view=street&time=21&ao=0`; see `main.js`.

## Traps found

- The final pass must write alpha 1, or the page shows through.
- AO must take position and depth from the same texel, or walls get stripes.
- Rotated DoF taps need a small blur afterwards.
- GPU timer queries disagreed badly with real frame times. Do not use them.

## Not proven

- **No real phone was tested.** `--cpu 4` slows only the CPU. A GPU 5-10 times slower would need roughly 3.5-7 ms (estimate). Adapt resolution first.
- Render-target memory, calculated only: high about 425 MB, medium 130 MB, phone 60 MB. Cut high's shadow map or MSAA first.
- Long-session memory growth, automatic tier switching and weather were not tested.
- Effect costs predate two small final fixes (texture seams, clothing colours). All tiers were rerun afterwards without errors, but not re-costed.
