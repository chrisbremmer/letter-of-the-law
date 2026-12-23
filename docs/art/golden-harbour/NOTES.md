# Golden Harbour

Physically lit realism at miniature scale. Open `index.html`; `setTime('day'|'night')`, `setView('wide'|'close')`.

**Palette.** Lime plaster `#efe3c4`, honey stone, slate blue-grey, clay red `#a8553a`, bottle green, crier's scarlet, deep teal sea. Night: indigo against lamp amber. Ink `#2a1a0e`.

**Type.** IM Fell DW Pica for the law, IM Fell French Canon SC for titles (Google Fonts).

**Lighting.** Low warm sun from the left, blue sky fill, haze running warm to cool. Night: weak moon and 64 shadowed lamps on wet stone. Bounce light is path-traced at load into a 1 m probe volume, one per hour; the hidden hour bakes in thin strips afterwards.

**Techniques.** three r187 with custom shaders. GPU-generated material arrays, individually modelled slates, contact-hardening sun shadows, planar sea reflection, temporal resolve, ambient-only occlusion, tilt-shift depth of field. People are sculpted as distance fields, meshed and skinned: 49 in one draw call. No image or model files.

**Frame times.** Chrome, M1 Pro, 2560x1440, vsync on, other work running on the machine. Internal resolution 90%, rebuilt to full size.

| View | fps | p95 ms | worst ms |
|---|---|---|---|
| Day wide | 60 | 17.8 | 18.7 |
| Night wide | 60 | 17.7 | 18.7 |
| Day close | 60 | 17.6 | 18.8 |
| Night close | 60 | 18.6 | 18.7 |
| Phone size, 4x CPU throttle | 60 | 18.8 | 21.7 |

Night wide is the tightest: 14.4 ms median with vsync off. Resolution drops automatically if frames run long. About 4.3 M triangles, 146 draw calls.

**Known limits.**
- Ready in about 5.2 s; the brief asks for under 5.
- Pressing Night in the first half minute or so can freeze for up to about 1.5 s while its light finishes baking.
- The phone row is an emulated screen on a desktop GPU. No real phone was tested.
- WebKit and Firefox render without errors; their frame rates were not measured.

**With more time.** Build geometry in workers or ship the light bake, cut distant triangles, give faces expressions and hands fingers, add cloth movement, wakes and wet footprints.
