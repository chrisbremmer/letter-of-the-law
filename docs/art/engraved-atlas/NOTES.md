# Engraved atlas

A hand-tinted copperplate map that turns out to be inhabited. Day is black ink on cream paper. Night is the same plate on blue paper, heightened with cream and gold.

**Palette.** Paper `#f4e9d2`, ink `#281d18`, brick `#c56e50`, slate `#8b98a0`, plaster `#f3e6c8`, sea verdigris, leaf `#8c9f62`, seal red `#8d2720`. Night: paper `#2d3950`, lamp gold `#ffb352`.

**Type.** System old-style serifs only (Big Caslon, Hoefler Text, Baskerville, Palatino, Georgia), roughened by an SVG filter. Android falls back to Noto Serif. A bundled open-licence Fell or Caslon face would fix that, if the project allows one.

**Lighting.** One sun or moon with a cached static shadow map, plus a second for moving things, refreshed every other frame. Sky occlusion and the light of 60 lamps, blocked by rooftops, are baked at load into one small 3D texture. More lamps cost nothing per frame.

**Techniques**
- Shading lines are cut in surface space, swell with darkness, and drop out in octaves, so they follow form and do not swim.
- Tiles, stone, planks, cobbles and leaves are drawn in the shader. No image files.
- Outlines come from object, normal and depth breaks. Colour sits slightly out of register.
- Sea: water lines lapping from a shore distance field, wave strokes thickened by screen-space reflections.
- People: 10 types, 12 joints, instanced, two detail levels. 78 shown.

**Measured** on an M1 Pro, other agents also running:

| View | 2560x1440, vsync | Uncapped median |
|---|---|---|
| Day wide | 60 fps, worst 18.7 ms | 11.8 ms |
| Day close | 60 fps, worst 17.7 ms | 10.5 ms |
| Night wide | 60 fps, worst 18.7 ms | 11.6 ms |
| Night close | 60 fps, worst 17.7 ms | 11.6 ms |
| Phone viewport, 4x CPU slowdown | 60 fps, worst 21.5 ms | not measured |

An earlier run on a badly overloaded machine fell to 27 fps. Pixel count drops automatically if frames stay late. Ready in 1.5 to 4.6 s in Chrome, with no console errors in Chrome, WebKit or Firefox. Not tested on a real phone, or with 200 people.

**Weak points.** Plan-view people are small. Hands and faces are simple. Some walkers clip each other. Roofs are too alike.

**With more time.** Weather, seasons, smoother limbs, richer night water, engraved interface icons.
