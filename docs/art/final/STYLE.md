# Style guide: the carved theatre

One idea rules everything. **The town is a toy stage, cut from timber, painted by hand, lit by one lamp.** If a thing could not be sawn, turned, carved, sewn, cast or printed, it does not go in. Reference images: the PNGs beside this file.

## Palette
Stone, roofs and sea are quiet. Only people and awnings are saturated.
- Walls: cream e8dabb, bone f0e8d6, ochre d2a04c, coral d08a70, rose c99a98, lilac a99cba, duck 8fb4b4, sky 86a4bd, sage 9dab86, navy 2f4664.
- Roofs: tile a8553c, b7744e, 8f463a; slate 566a80, 74838f; heather 6d5a70; shake 80664e; copper 5f9c86. Never the same family on three neighbours.
- Ground: stone b8ad9d, a1968a. Foliage: 47633a to 7b8a45. Trim 3b2c26 or bone.
- Clothes: red c23a2c, coral e5795a, mustard e0a326, teal 1f7f86, navy 2b4a7a, violet 7a63b0, plum 7d4270, green 4d7f48.
- Reserved: oilskin yellow e3a51f for rain gear; brass dc9f52 for things that matter (lamps, scales, the ring under the picked resident).
- Print: ink 2b1c15, faded ink 6a5341, law red 9c2a1d, paper f5ead0, shade e4d3ab.

Landmarks keep their colours: Granary red barn, tavern orange roof over black timber, courthouse pale stone under copper.

## Light
Edit only `lights.js`. Two baked plots, day and night; weather scales, tints and wets them.
- **Day:** low warm sun from house left, violet-blue shade. Shade is never brown or black.
- **Night:** amber windows and lamps against blue moonlight. Amber streaks on the water. Faces must still read.
- **Rain:** sun nearly off, lamps half on, wet reflecting stone, rain as silver thread, umbrellas and oilskins.
- **Snow:** paper flakes, patchy cover so roof colours show. **Autumn:** foliage turns, thin haze. **Mist:** lamps glow into it.
- Snow, wet and rain stop at the stage lip.
- Lens blur stays at or below `ap` 0.34. Residents must stay clickable.

New static objects go into the town builder before the bake so they receive and bounce light. Anything that moves goes in the bone builder.

## Materials
One shader, `material.js`. Choose a recipe on the Builder and never add a material.
| Call | Use |
|---|---|
| `paint(c, wear)` | painted wood, rubbed through at edges; wear 0.2 to 0.7 |
| `raw`, `walnut` | crates, decks; beams, trim, furniture |
| `brass`, `iron` | fittings only |
| `felt`, `linen` | leaves, smoke, wool; awnings, rope, straw |
| `mt(c, L.COTTON or L.SKIN, rough)` | clothing; faces, wax, fruit, fish |
| `L.GOUGE`, `L.ASHLAR`, `L.COBBLE`, `L.CLAP` | carved stone, walls, paving, boarding |
| `L.GLASS`, `L.LAMP` | windows and lamps; they light themselves at night |
| `panel(name, w)` | lettering from `lettering.js` |

Vary every repeated piece with `vary(c, r, 0.05 to 0.2)`.

## Building and props
- Units: a resident is 1.4 tall, a door 1.5, a storey 1.6 to 1.9. +x is house right, +z faces the audience. Heights come from `ground(x, z)`.
- Build with `house()` in `kit.js`, then make it specific: different gable, roof, sign, one oddity.
- Every key building must be named correctly from its silhouette at 80 pixels.
- Bevel everything (0.01 to 0.05). Nothing perfectly straight: jitter 0.005 to 0.01.
- Boxes overlap; no gaps at wall feet. Check from both ends of the orbit.
- Foliage is `leaves()` over a core. A bare ball is not a bush.
- Clutter in clusters of three to seven near its owner. Leave walking lines from `STREETS` clear.
- The random generator is shared: a coarse copy of the town (`q: 0.28`) must consume it identically. Never branch random calls on `b.q`.

## People
- `makePerson(b, rig, spec, seed)`. Big head, chunky body, short legs, turned wood and cloth. No base disc except brass under the selected resident.
- One trade is one hat plus one prop. Smuggling, queueing and carrying must be told apart from outline alone.
- White hair never goes with a white hat and white top.
- Poses are numbers in `POSES`. New gesture: add one entry, keep idle motion small, give it a `look` target. Nobody faces nowhere.
- Crowds form a horseshoe open to the camera: tight, overlapping, mixed heights, faces on the flanks, children and animals in the gap.
- Each law gets a sight gag that reads with the sound off, in that gap (caged rats walking past, a pram of rats).
- Walk speed drives the step (`d / k * 5.6`). Change both or feet slide.

## Camera
`camera.js` owns it. Shots: Gallery (whole town), Stalls (normal play), Front row (faces). Phones use the `TALL` set, framed on the square above the paper. Keep `LIMITS`; outside them the wings show. Moves ease over 2.4 s; reduced motion cuts.

## Interface
Printed paper laid over the stage. Never floating panels, pills, glass, glows or gradients on buttons.
- Type: Holtwood One SC for titles and the seal, short words only. Old Standard TT for everything else. Minimum 14 px, controls 16 px, targets 44 px.
- Law sheet: law first and largest, operative word underlined, then Who, Brings, Pays, Ends, then **Not covered** in red. Unread words use faded ink, never lighter.
- One red action per sheet: Set the seal. Others are italic links.
- Folds, torn edges and dotted tear lines carry structure. Small rotation only (under 1 degree).
- On phones the sheet starts folded.
- Pictures in print come from `engrave(snapshot())`, on paper with multiply.
- Voice: dry, literal, short. Player text through `textContent` only.

## Forbidden
Outside models, images or HDRIs. Extra materials, real-time lights, transparent foliage. Smooth untextured spheres. Black shadows. Emissive colours other than lamps. Neon, purple gradients, emoji. Evenly spaced rows of anything. Dark hard joints in paving. Text on moving scenery that the player must read.

## Budget
Whole town, 200 residents, M1 Pro at 2560x1440, GPU-finish time on a busy machine: Gallery day 11.8 ms, Stalls day 13.1, Stalls night rain 16.6. The last is at the 60 fps limit, so new effects must first save their cost. Phone viewport, 4x CPU slowdown: 60 fps, ready in 5.4 s with the machine overloaded; the gate is 5 s, so remeasure when quiet. Real phones untested. About 50 draw calls on desktop: keep it there by merging into the existing buffers.

## Where things are
`builder.js` shapes and recipes. `kit.js` houses and props. `town.js` this town. `layout.js` terrain, streets, stairs. `people.js` bodies, faces, poses. `cast.js` who stands where, animals. `lod.js` distance versions. `rig.js` bones. `stage.js` sea, sky, boats, curtains, weather. `material.js`, `textures.js`, `volume.js`, `post.js` rendering. `lights.js` plots. `lettering.js` signs. `plate.js` engraving. `ui.js`, `ui.css` paper. `main.js` boot, shadows, `setTime`, `setWeather`, `setView`, `snapshot`, `pickAt`.
