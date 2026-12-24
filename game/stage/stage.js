// The stage: builds the town, then draws whatever the snapshot says, every frame. main.js makes it, show/ feeds it, ui/ asks it questions.
// createStage() is the whole interface (CONTRACTS 10.5). It knows no rules, no story and no page: a canvas goes in, pictures come out.
// The first frame waits for the town, its light and the 60 people nearest the opening shot. `whole` says when everybody else is there.
// The card starts first: it compiles every shader and draws one picture of a single block while the town is still being carved.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { makeTextures } from './textures.js';
import { makeLettering } from './lettering.js';
import { U, townMaterial, depthMaterial } from './material.js';
import { Volume } from './volume.js';
import { carveTown } from './town.js';
import { BOAT_LAMP, apron, buildStage, drapes, makeBeams, makeLighthouseBeam, makeSea, makeSky, moveScenery, smoke } from './scenery.js';
import { makeContacts, makeMirror, makeThread, makeWeather } from './effects.js';
import { createFixtures, siteLights } from './fixtures.js';
import { Print } from './print.js';
import { LodIndex } from './lod.js';
import { StageCamera } from './camera.js';
import { DAY, GLOW, NIGHT, POOL, WEATHER } from './lights.js';
import { Rig } from './rig.js';
import { Post } from './post.js';
import { ground } from './layout.js';
import { SITES } from '../data/sites.js';
import * as castPart from './cast.js';
import * as beastPart from './beasts.js';
import * as setPart from './sets-more.js';

export const TIERS = {
  high: { tex: 1024, shadow: 4096, vox: 0.36, dirs: 56, msaa: 4, ao: 9, dof: 20, dpr: 1.5, taps: 14, detail: 1, near: 23, sun: 3,
    drops: 3600, flakes: 6500, puffs: 5, room: 2500000 },
  medium: { tex: 1024, shadow: 3072, vox: 0.42, dirs: 40, msaa: 4, ao: 6, dof: 22, dpr: 1.25, taps: 9, detail: 0, near: 20, sun: 5,
    drops: 2800, flakes: 4800, puffs: 4, room: 2000000 },
  phone: { tex: 512, shadow: 2048, vox: 0.52, dirs: 30, msaa: 4, ao: 0, dof: 18, dpr: 1.5, taps: 7, detail: 0, near: 16, sun: 10,
    drops: 1800, flakes: 2600, puffs: 4, room: 1650000 },
};
// what setLoad(0..3) sheds: render scale, distance of full detail, share of the rain
const LOADS = [[1, 1, 1], [0.86, 0.9, 0.75], [0.74, 0.75, 0.6], [0.62, 0.6, 0.45]];
const HIDDEN = 1, CHOSEN = 32, TAP = 44, STONE = 38, FIRST = 60;
// how broad a rat, cat, hen, pig and goose stand
const BELLY = [0.16, 0.2, 0.17, 0.4, 0.24];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, breathe = () => new Promise((r) => setTimeout(r));

/** Runs a generator to its end, and lets the page breathe about every 12 ms: the curtain moves, and shaders are fetched as they come. */
async function spread(g) {
  for (let t = performance.now();;) { const x = g.next(); if (x.done) return x.value;
    if (performance.now() - t > 12) { await breathe(); t = performance.now(); } }
}
/** Reorders the town's triangles into square cells; returns [start, count, bounding sphere, key] for each. */
function cells(b, S = 11) {
  const n = b.ni / 3, key = new Uint8Array(n), count = new Uint32Array(64), P = b.pos, I = b.idx;
  for (let t = 0; t < n; t++) { const i = I[t * 3] * 3, k = Math.min(7, Math.max(0, Math.floor((P[i] + 44) / S))) * 8 + Math.min(7,
    Math.max(0, Math.floor((P[i + 2] + 33) / S))); key[t] = k; count[k]++; }
  const at = new Uint32Array(64); let o = 0; for (let k = 0; k < 64; k++) { at[k] = o; o += count[k]; }
  const start = at.slice(), src = I.slice(0, b.ni), box = new Float32Array(64 * 6); for (let k = 0; k < 64;
    k++) box.set([1e9, 1e9, 1e9, -1e9, -1e9, -1e9], k * 6);
  for (let t = 0; t < n; t++) { const k = key[t], d = at[k]++ * 3, q = k * 6; for (let j = 0; j < 3; j++) {
    const i = I[d + j] = src[t * 3 + j]; for (let c = 0; c < 3; c++) { const v = P[i * 3 + c]; if (v < box[q + c]) box[q + c] = v;
    if (v > box[q + 3 + c]) box[q + 3 + c] = v; } } }
  return [...count].map((c, k) => { if (!c) return null; const q = k * 6, a = V3(box[q], box[q + 1], box[q + 2]),
    z = V3(box[q + 3], box[q + 4], box[q + 5]); return [start[k] * 3, c * 3, new THREE.Sphere(a.clone().add(z).multiplyScalar(0.5),
    a.distanceTo(z) / 2), k]; }).filter(Boolean);
}

/** The sun or the moon. The town is drawn into its shadow map once per light and copied; only what moves is drawn again. */
function makeShadow(renderer, SR, town, movers) {
  const gl = renderer.getContext(); U.uShadowRes.value = SR;
  const depthRt = (cmp) => { const s = new THREE.WebGLRenderTarget(SR, SR, { format: THREE.RedFormat, type: THREE.UnsignedByteType }),
    d = s.depthTexture = new THREE.DepthTexture(SR, SR, THREE.UnsignedIntType);
    d.minFilter = d.magFilter = cmp ? THREE.LinearFilter : THREE.NearestFilter; if (cmp) d.compareFunction = THREE.LessEqualCompare;
    return s; };
  const base = depthRt(false), sh = depthRt(true), BR = SR / 4, opt = { type: THREE.HalfFloatType, format: THREE.RedFormat,
    depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, blkA = new THREE.WebGLRenderTarget(BR, BR, opt),
    blkB = new THREE.WebGLRenderTarget(BR, BR, opt); U.tShadow.value = sh.depthTexture; U.tBlock.value = blkB.texture;
  const sc = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 101), scene = new THREE.Scene(); for (const s of [town, movers]) {
    s.frustumCulled = false; s.matrixAutoUpdate = false; scene.add(s); }
  // a small dilated map of blockers sets the softness
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
  const qm = (tex, body) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: {
    t: { value: tex } }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D t; out vec4 o;
      void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float m=1.; ${body} o=vec4(m); }` });
  const min4 = qm(base.depthTexture, 'for(int y=0;y<4;y++)for(int x=0;x<4;x++) m=min(m,texelFetch(t,p*4+ivec2(x,y),0).r);'),
    dil = qm(blkA.texture, 'ivec2 s=textureSize(t,0)-1; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) '
      + 'm=min(m,texelFetch(t,clamp(p+ivec2(x,y),ivec2(0),s),0).r);');
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), fbo = (rt) => {
    let f = renderer.properties.get(rt).__webglFramebuffer; if (!f) { renderer.initRenderTarget(rt);
    f = renderer.properties.get(rt).__webglFramebuffer; } return f; };
  let baked = null, key = '', was = '', odd = false, since = 0, step = 0; const c = V3(1, 5, -4), at = V3(0, 0, 0);
  return {
    mats: [min4, dil],
    /** wait: how many frames must pass before the sun may take another small step; the moon never moves */
    aim(name, d, wait) { const same = name === was; if (same && (d.distanceToSquared(at) < 4e-5 || since < wait)) return at;
      since = 0; at.copy(d); was = name; key = `${name}${++step}`; sc.position.copy(c).addScaledVector(d, 50); sc.lookAt(c);
      sc.updateMatrixWorld(); sc.updateProjectionMatrix();
      U.uShadowMat.value.multiplyMatrices(bias, sc.projectionMatrix).multiply(sc.matrixWorldInverse);
      U.uKeyDir.value.copy(d); return at; },
    /** every other frame is enough, except when the light or somebody's hands have changed */
    draw(now) {
      since++; odd = !odd; if (!odd && !now && baked === key) return;
      if (baked !== key) { town.visible = true; movers.visible = false; renderer.setRenderTarget(base); renderer.clear();
        renderer.render(scene, sc); for (const [m, rt] of [[min4, blkA], [dil, blkB]]) { quad.material = m; renderer.setRenderTarget(rt);
        renderer.render(quad, quadCam); } baked = key; }
      renderer.setRenderTarget(sh); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo(base)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo(sh));
        gl.blitFramebuffer(0, 0, SR, SR, 0, 0, SR, SR, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.setRenderTarget(null); renderer.setRenderTarget(sh);
        town.visible = false; movers.visible = true; renderer.autoClear = false; renderer.render(scene, sc); renderer.autoClear = true;
    },
  };
}

/** Everything that lives on the graphics card. Built once by createStage, and again by restore(). */
async function boot(canvas, name, T, first, stats, cam, res) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance',
    stencil: false }), t00 = performance.now(); let t0 = t00, dead = false;
  const tick = (n) => { stats.times[n] = Math.round(performance.now() - t0); t0 = performance.now(); };
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
    renderer.setClearColor(0x0a0807, 1);
  const scene = new THREE.Scene(), sign = makeLettering(), tx = makeTextures(renderer, T.tex, 4), print = new Print(renderer),
    lights = siteLights(), rig = new Rig(20); U.tA.value = tx.tA; U.tN.value = tx.tN; U.tSign.value = sign.tex; U.tPrint.value = print.tex;
    U.tSite.value = lights.tex; U.tBones.value = rig.tex; sign.late.then((came) => { if (came && !dead) print.again(); });
  // ---- everything with a shader, before anything with a shape
  const bit = new Builder(1, 64); bit.box(1, 1, 1); const bitS = bit.geometry(), bitB = bit.geometry(true),
    matS = townMaterial({ taps: T.taps }), matB = townMaterial({ taps: T.taps, bones: true }), dS = depthMaterial(),
    dB = depthMaterial({ bones: true }), mk = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = o.matrixAutoUpdate = false;
    scene.add(o); return o; }, mB = mk(bitB, matB), sea = makeSea(T.detail), sky = makeSky(renderer, T.tex * 2), beams = makeBeams(),
    rain = makeWeather(T.drops, T.flakes), lh = makeLighthouseBeam(), mirror = makeMirror(renderer), feet = makeContacts(),
    wool = makeThread(); scene.add(sea, sky, beams, rain, lh, feet.mesh, wool.mesh);
  const s1 = new THREE.Mesh(bitS, dS), s2 = new THREE.Mesh(bitB, dB), shadow = makeShadow(renderer, T.shadow, s1, s2),
    post = new Post(renderer, T), vol = new Volume(V3(-28.5, -0.6, -23), V3(31, 21, 21.5), T.vox, T.dirs);
    renderer.setSize(res[0], res[1], false); post.size(...res); stats.res = res;
  const ready = rehearse(renderer, cam, scene, [matS, matB, dS, dB, tx.mat, sky.userData.brush, mirror.mat, ...vol.mats, ...shadow.mats,
    ...post.mats], () => { tx.paint(); sky.userData.paint(); vol.warm(renderer, DAY); mirror.stale(true);
    const all = [mk(bitS, matS), rain, lh, beams], was = all.map((o) => o.visible); for (const o of all) o.visible = true;
    wool.show({ kind: 'red', points: [0, 0, 1, 0], k: 1 }); feet.start();
    feet.add(0, 0, 0, 1); feet.end(); shadow.aim('trial', DAY.keyDir, 0); shadow.draw(true); renderer.setRenderTarget(post.main);
    renderer.clear(); renderer.render(scene, cam); post.render(cam);
    all.forEach((o, i) => { o.visible = was[i]; }); wool.show(null); scene.remove(all[0]);
  }); tick('textures'); await breathe();
  // ---- carving
  const town = await spread(carveTown({ detail: T.detail, atlas: sign.uv })), sb = town.b; tick('town'); await breathe();
  const far = name === 'phone' ? new Builder(1, 64) : (await spread(carveTown({ detail: T.detail,
    atlas: sign.uv, q: 0.28 }))).b, front = new Builder(3);
    front.atlas = sign.uv; apron(front); tick('townFar'); await breathe();
  const db = new Builder(11, 1 << 18); db.atlas = sign.uv; const M = buildStage(db, rig, T.detail),
    wings = drapes(db, rig), puffs = smoke(db, rig, town.chims, T.puffs), fixtures = createFixtures(db, rig, town, print);
  // the brass disc: only ever under whoever is chosen
  const mark = rig.add(); db.bone = mark.idx; db.brass(0xe2aa4a, 0.22);
    db.lathe([[0.3, 0], [0.42, 0.0], [0.44, 0.02], [0.42, 0.045], [0.32, 0.045], [0.3, 0]], 36); mark.scale.setScalar(1e-4); db.bone = 0;
  // the crier's box. Not in a far copy that holds nothing else: the whole square would give way to one box
  for (const q of name === 'phone' ? [sb] : [sb, far]) q.at(14.4, 1.55, 7.0, 0.1, () => { q.raw(0xb0804c);
    q.box(0.95, 0.4, 0.8, { b: 0.02 }); q.walnut();
    for (const y of [0.02, 0.32]) q.at(0, y, 0.41, () => q.box(0.98, 0.07, 0.03, { b: 0.01 })); });
  const baseEnd = db.ni; tick('scenery'); await breathe();
  // ---- everybody alive, from cast's three files (CONTRACTS 10.7). A part that is not written yet is simply not there
  const opt = { tier: name, atlas: sign.uv, first }, parts = [castPart.createCast?.(db, rig, opt), beastPart.createBeasts?.(db, rig, opt),
    setPart.createSets?.(db, rig, opt)], [cast, beasts, sets] = parts, crew = parts.filter(Boolean);
  if (cast) for (let left = 1, n = 0; left && n < FIRST; n += 12) { left = cast.build(12); await breathe(); } db.bone = 0; tick('people');
  // ---- light
  vol.splat(sb); tick('voxels'); await ready; tick('compile');
    U.uVolMin.value.copy(vol.min); U.uVolSize.value.copy(vol.size); U.uVox.value = T.vox;
    stats.lamps = sb.lamps.length + front.lamps.length;
  const [bd, bn] = await vol.bake(renderer, [DAY, NIGHT], [...front.lamps, ...sb.lamps]); U.tVA0.value = bd[0];
    U.tVB0.value = bd[1]; U.tR0.value = bd[2]; U.tVA1.value = bn[0]; U.tVB1.value = bn[1]; U.tR1.value = bn[2]; tick('bake');

  // ---- meshes: static town in two copies, forestage, everything that moves
  const groups = crew.map((c) => c.items);
  const near0 = cells(sb), far0 = cells(far), gS = sb.geometry(), gSf = far.geometry(), gF = front.geometry(), lod = new LodIndex(db,
    [0, baseEnd], null, { groups, room: 1 << 20 }), shade = new LodIndex(db, [0, baseEnd], null, { groups, shade: true, room: 1 << 19 });
  // what the card has, the page need not keep: restore() carves everything again. Saves some 100 MB on a phone
  const spare = [sb, far, front], ARRAYS = ['pos', 'nor', 'col', 'uv', 'rect', 'mat', 'bon'], drop = function () { this.array = null; };
  for (const g of [gS, gSf, gF]) for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(drop);
  for (const q of spare) for (const n of [...ARRAYS, 'idx']) q[n] = null;
  let gB, gBs, full = false; const wrap = (room) => { gB?.dispose(); gB = db.geometry(true, room); gBs = new THREE.BufferGeometry();
    for (const k in gB.attributes) gBs.setAttribute(k, gB.attributes[k]); gBs.boundingSphere = gB.boundingSphere; mB.geometry = gB;
    s2.geometry = gBs; };
  wrap(crew.length ? T.room : 0); const index = () => { if (gB.index !== lod.index) gB.setIndex(lod.index);
    if (gBs.index !== shade.index) gBs.setIndex(shade.index); gB.setDrawRange(0, lod.count); gBs.setDrawRange(0, shade.count); }; index();
  const mS = new THREE.Group(), blocks = new Map(); for (const [list, G, lv] of [[near0, gS, 0], [far0, gSf, 1]]) for (const [a, n,
    sphere, key] of list) { const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]);
    g.setIndex(G.index); g.setDrawRange(a, n); g.boundingSphere = sphere; const o = new THREE.Mesh(g, matS); o.matrixAutoUpdate = false;
    mS.add(o); const e = blocks.get(key) ?? {}; e[lv] = o; blocks.set(key, e); } scene.add(mS);
  const pairs = [...blocks.values()].filter((e) => e[0] && e[1]); mk(gF, matS); s1.geometry = gS;
    bitS.dispose(); bitB.dispose(); await sign.soon;
  Object.assign(stats, { tris: { town: sb.ni / 3, townFar: far.ni / 3, moving: baseEnd / 3 }, verts: { town: sb.n, base: db.n } });

  /** After a picture that has everybody in it: lets go of the carvings of whatever moves too. The index list is still read. */
  const trim = () => { if (!full) return; full = false; for (const a of Object.values(gB.attributes)) a.array = null;
    for (const n of ARRAYS) db[n] = null; };
  /** The rest of the town, a few milliseconds at a time, into the space kept for it. */
  const finish = async () => {
    const t = performance.now(); for (const part of crew) for (let left = 1; left && !dead;) {
      await breathe(); if (dead) return; const s = performance.now(); do left = part.build(1); while (left && performance.now() - s < 7);
        db.bone = 0;
      if (!db.more(gB)) { wrap(Math.ceil(db.n * 1.4)); index(); }
    }
    stats.times.whole = Math.round(performance.now() - t); stats.verts.all = db.n; stats.bones = rig.nodes.length;
      stats.items = groups.reduce((n, g) => n + g.length, 0); full = true;
  };
  const townLod = (cam, near) => { const k = Math.tan(cam.fov * Math.PI / 360) / 0.268;
    for (const e of pairs) { const s = e[0].geometry.boundingSphere, d = (s.center.distanceTo(cam.position) - s.radius) * k,
    f = d > near * (e.f ? 0.95 : 1.05); e.f = f; e[0].visible = !f; e[1].visible = f; } };

  // ---- light and weather. The hour is the snapshot's; only the weather is eased here
  const wx = { ...WEATHER.fair }, grey = new THREE.Color(), sun = V3(0, 0, 0), tint = new THREE.Color(), one = new THREE.Color(1, 1, 1),
    ss = THREE.MathUtils.smoothstep; let lit = -1;
  const plot = (k, dawn, jump) => {
    // first and last light: dawn is rose, dusk is amber. glow is strongest while the key lamp is being changed
    const G = dawn ? GLOW.dawn : GLOW.dusk, clear = 1 - wx.over, glow = ss(k, 0.02, 0.42) * (1 - ss(k, 0.55, 0.97)) * clear;
    const P0 = k < 0.5 ? DAY : NIGHT, dim = Math.abs(k - 0.5) * 2, w = wx, lc = (a, b, o) => o.copy(a).lerp(b, k),
      lamps = Math.max(k, w.lamp * 0.55 * (1 - k) + k), low = ss(k, 0, 0.38);
      // the sun goes down along its own arc, a small step at a time, and the shadows grow with it
      if (k < 0.5) shadow.aim(dawn ? 'dawn' : 'dusk', sun.copy(DAY.keyDir).lerp(G.keyDir, low).normalize(), T.sun);
      else shadow.aim('night', NIGHT.keyDir, 0);
    // cloud takes less of the moon than of the sun, or rain at night has no blue
    U.uKeyCol.value.copy(P0.keyCol).multiplyScalar(k < 0.5 ? (1 - ss(k, 0.33, 0.49)) * w.key : ss(k, 0.51, 0.8) * Math.pow(w.key, 0.6));
      if (k < 0.5) U.uKeyCol.value.multiply(tint.copy(one).lerp(G.key, ss(k, 0.02, 0.32) * clear)); const turn = ss(dim, 0, 0.9);
      U.uRimDir.value.copy(G.rimDir).lerp(P0.rimDir, turn).normalize();
      U.uRimCol.value.copy(P0.rimCol).multiplyScalar(lerp(1, 0.6, w.over) * turn).add(tint.copy(G.rim).multiplyScalar(glow));
      lc(DAY.sky, NIGHT.sky, U.uSky.value).lerp(G.sky, glow * 0.5);
      U.uZenith.value.copy(G.top); U.uGlow.value.set(G.glow.r * glow, G.glow.g * glow, G.glow.b * glow, G.x);
      lc(DAY.floor, NIGHT.floor, U.uFloor.value); lc(DAY.foot, NIGHT.foot, U.uFoot.value);
    U.uMix.value = lamps; U.uNight.value = k; U.uWin.value = Math.max(ss(k, 0.16, 0.66), Math.min(1, w.lamp * 2));
      U.uWet.value = w.wet; U.uSnow.value = w.snow; U.uFall.value = w.fall; U.uAutumn.value = w.autumn; U.uMist.value = w.mist;
      U.uOver.value = w.over;
    const a = DAY.fog, z = NIGHT.fog; grey.setRGB(0.40, 0.46, 0.54).multiplyScalar(lerp(1, 0.13, k));
      U.uFog.value.set(lerp(lerp(a[0], z[0], k), grey.r, w.over), lerp(lerp(a[1], z[1], k), grey.g, w.over), lerp(lerp(a[2], z[2], k),
      grey.b, w.over), U.uFog.value.w); 
      U.uFog.value.x = lerp(U.uFog.value.x, G.fog.r, glow * 0.7); U.uFog.value.y = lerp(U.uFog.value.y, G.fog.g, glow * 0.7);
      U.uFog.value.z = lerp(U.uFog.value.z, G.fog.b, glow * 0.7); U.uMistCol.value.copy(grey).multiplyScalar(lerp(0.9, 0.7, w.over));
      if (w.over < 0.4 && k < 0.5) U.uMistCol.value.setRGB(0.62, 0.55, 0.55);
    U.uAmb.value = 0.36 * w.amb; U.uAmbN.value = w.amb;
      post.S.uExp.value = lerp(DAY.exp, NIGHT.exp, k) * w.exp * (1 + 0.14 * glow * ss(k, 0.3, 0.5)); post.S.uMix.value = k;
      M.wheel.rotation.z = k * Math.PI;
      rain.visible = w.fall > 0.01; lh.visible = U.uWin.value > 0.5 && k > 0.3; beams.visible = w.key > 0.4;
      rain.userData.thin(LOADS[stats.load ?? 0][2]);
      mirror.stale(jump);
  };
  const light = (snap, dt) => {
    const to = WEATHER[snap.weather] ?? WEATHER.fair, much = to === WEATHER.fair ? 0 : Math.min(1, snap.rain / 0.8),
      q = lit < 0 ? 1 : Math.min(1, dt * 1.6); let moved = lit !== snap.night;
    for (const n in wx) { const goal = lerp(WEATHER.fair[n], to[n], much), d = goal - wx[n]; if (!d) continue;
      wx[n] = Math.abs(d) < 0.004 ? goal : wx[n] + d * q; moved = true; } 
    if (moved) { const jump = lit < 0 || Math.abs(lit - snap.night) > 0.1; plot(lit = snap.night, snap.hour < 12, jump); } mirror.step();
  };
  /** The dabs of shade under everybody who can be seen. */
  const stand = (snap) => {
    const p = snap.people, B = snap.beasts; feet.start(); if (cast) for (let i = 0; i < p.n; i++) { if (p.marks[i] & HIDDEN) continue;
      const r = cast.root(i); if (r) feet.add(r.position.x, r.position.y + 0.012, r.position.z, 0.44 * r.scale.x); }
    if (beasts) for (let i = 0; i < B.n; i++) { const e = B.held[i] < 0 && beasts.root(i)?.matrixWorld.elements; if (e) feet.add(e[12],
      e[13] + 0.012, e[14], BELLY[B.kind[i]] ?? 0.2); } feet.end();
  };
  return { renderer, ext: renderer.getContext().getExtension('WEBGL_lose_context'), scene, stats, M, wings, puffs, lh, rain, post, shadow,
    stand, trim, wool, lod, shade, rig, print, fixtures, lights, cast, beasts, sets, crew, groups, mark, townLod,
    index, finish, light, tick, t00, kill() {
    dead = true; mirror.dispose(); post.dispose(); print.dispose(); renderer.dispose(); } };
}

/** Compiles, then runs `trial`: the first use of a shader costs the card as much again as compiling it. Nobody waits for either. */
async function rehearse(renderer, cam, scene, mats, trial) {
  const all = new THREE.Scene(), g = new THREE.PlaneGeometry(); for (const m of mats) all.add(new THREE.Mesh(g, m));
  await Promise.all([renderer.compileAsync(all, cam), renderer.compileAsync(scene, cam)]);
  // asking a program for its uniforms waits for the card, and so for any drawing sent before: ask them all first
  const seen = new Set(mats); scene.traverse((o) => { if (o.material) seen.add(o.material); });
  for (const m of seen) { const p = renderer.properties.get(m).currentProgram; p?.getUniforms(); p?.getAttributes(); } trial();
}
/** Resolves when the card has drawn everything it has been given, without holding up the page. */
async function drawn(gl) {
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush();
  for (let i = 0; i < 1500 && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED; i++) await breathe();
  gl.deleteSync(f);
}

// milliseconds for one picture, of several sent together, above which a machine begins at load 1, 2 and 3
const LIMP = [21, 30, 45];
export const startLoad = (ms) => LIMP.filter((x) => ms > x).length;
export const stepDown = (load, before, n) => (n > before ? Math.min(3, Math.max(n, load + (load > before ? 1 : 0))) : n);

export async function createStage(canvas, { tier = 'high', first = [] } = {}) {
  const T = TIERS[tier] ?? TIERS.high, name = TIERS[tier] ? tier : 'high', house = new StageCamera(canvas), cam = house.cam, stats = {
    tier: name, times: {}, calls: 0 };
  let core = null, snap = null, clock = 20, load = 0, asked = 0, inset = {}, fit = true, still = true, who = null;
    const env = { t: 0, wet: 0, cam, load: 0 }, v = V3(0, 0, 0), jobs = [];
  const measure = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, s = LOADS[load][0],
      d = Math.min(devicePixelRatio || 1, T.dpr) * s; house.size(w, h, inset); stats.scale = s;
      return [Math.max(2, Math.round(w * d)), Math.max(2, Math.round(h * d))]; };
  const size = () => {
    fit = false; const [W, H] = measure();
    if (stats.res?.[0] === W && stats.res[1] === H) return; core.renderer.setPixelRatio(1); core.renderer.setSize(W, H, false);
      core.post.size(W, H); stats.res = [W, H]; };
  const refit = () => { fit = true; }, gone = (e) => { e.preventDefault(); stage.lost = true; }; addEventListener('resize', refit);
    canvas.addEventListener('webglcontextlost', gone);
  const shed = (n) => { load = Math.max(0, Math.min(3, n | 0)); env.load = stats.load = load; fit = true; if (core) { core.post.ease(load);
      core.rain.userData.thin(LOADS[load][2]); } };
  const draw = (hot) => { const { renderer, scene, post, shadow } = core; shadow.draw(hot); renderer.setRenderTarget(post.main);
    renderer.clear(); renderer.render(scene, cam); post.render(cam); };
  /** The first in the row whose hat, face or hiding has changed, or -1. */
  const touched = () => { let hot = -1, n = 0; for (const g of core.groups) for (let i = 0; i < g.length; i++, n++) if (g[i].changed) {
    g[i].changed = false; if (hot < 0) hot = n; } return hot; };
  const personAt = (i) => (core?.cast && snap && i >= 0 && i < snap.people.n &&
    !(snap.people.marks[i] & HIDDEN) ? core.cast.root(i) : null);
  /** CSS pixels of a point, in v: x, y, and z between -1 and 1 when it is in front of the lens. */
  const onPaper = (x, y, z) => { v.set(x, y, z).project(cam); v.x = (v.x * 0.5 + 0.5) * house.w; v.y = (0.5 - v.y * 0.5) * house.h;
    return v.z > -1 && v.z < 1; };

  const stage = {
    whole: null, lost: false, stats,
    /** The snapshot is read again at every render: hand over the same object, refilled. */
    apply(snapshot) { snap = snapshot; },
    render(dt) {
      if (!core || stage.lost || !snap) return; const c0 = performance.now(), c = core, { M, renderer, post } = c;
        dt = Math.min(0.1, Math.max(0, dt)); clock += dt; if (fit) size();
      c.light(snap, dt); env.t = clock; env.wet = U.uFall.value * (1 - U.uSnow.value);
      for (let i = 0; i < c.crew.length; i++) c.crew[i].apply(snap, dt, env);
      moveScenery(M, c.puffs, snap, clock, dt, cam.position); c.fixtures.apply(snap, still ? 99 : dt); c.lights.apply(snap, M.boats, BOAT_LAMP);
        c.lh.rotation.y = clock * 0.35;
      let chosen = null; const p = snap.people; for (let i = 0; i < p.n && !chosen; i++) if (p.marks[i] & CHOSEN) chosen = personAt(i);
      if (chosen) { c.mark.sleep = false; c.mark.scale.setScalar(1); c.mark.position.set(chosen.position.x, chosen.position.y - 0.035,
        chosen.position.z); } else c.mark.scale.setScalar(1e-4);
      if (who !== null) { const r = personAt(who); if (r !== (house.follow?.root ?? null)) house.keep(r ? { root: r } : null); }
      const g0 = house.update(clock, dt), first = touched(), hot = first >= 0 || still, from = still ? 0 : first;
        post.S.uFocus.value = g0.dist + g0.focus; post.S.uAp.value = g0.ap;
        U.uFog.value.w = Math.max(70, g0.dist + 10); U.uTime.value = post.S.uTime.value = clock;
        // the follow spot: the light keeps to what the shot is about, at every distance, and the edges give way
        const pl = snap.night < 0.5 ? POOL.day : POOL.night; U.uPool.value.set(g0.t.x, g0.t.z, POOL.r0 + g0.dist * POOL.k, pl);
        post.S.uMid.value.set(0.5 - house.inset.x, 0.5 + house.inset.y);
      c.wings[1].o.position.x = THREE.MathUtils.smoothstep(g0.turn, 0.05, 0.42) * 26;
        c.wings[0].o.position.x = -THREE.MathUtils.smoothstep(-g0.turn, 0.35, 0.7) * 14; c.rig.sync(); c.stand(snap);
        c.wool.show(snap.thread);
      const near = T.near * LOADS[load][1]; c.townLod(cam, near * 0.95);
        const a = c.lod.update(cam, near, from, still), b = c.shade.update(null, 0, from, still); if (a || b) c.index(); c.print.step();
      stats.cpu = lerp(stats.cpu ?? 0, performance.now() - c0, stats.cpu ? 0.05 : 1); renderer.info.reset(); draw(hot);
        stats.calls = renderer.info.render.calls; stats.drawn = renderer.info.render.triangles; stats.near = c.lod.near;
        stats.seen = c.lod.visible; still = false;
      c.trim(); while (jobs.length) jobs.shift()();
    },
    /** focus: { who, spot, x, z }. Who is followed if they can be seen, else the place. */
    shot(name2, { focus = null, ms, cut } = {}) {
      let aim = null; if (focus) { const root = personAt(focus.who ?? -1); let { x, z } = focus;
        if (x === undefined && focus.spot !== undefined) { const s = SITES.find((q) => q.spot === focus.spot &&
        q.kind === 'landmark') ?? SITES.find((q) => q.spot === focus.spot); if (s) ({ x, z } = s.door); }
        aim = root ? { root } : x !== undefined ? { x, y: ground(x, z), z } : null; }
      house.go(name2, { aim, ms, cut });
    },
    drag(dx, dy) { house.drag(dx, dy); },
    follow(id) { who = id ?? null; if (who === null) house.keep(null); },
    pick(x, y) {
      if (!core || !snap) return null; let best = TAP, hit = null; const box = canvas.getBoundingClientRect(); x -= box.left; y -= box.top;
      // handicap: a person is meant before a shop they stand in front of
      const near = (px, py, pz, handicap, kind, id) => { if (!onPaper(px, py, pz)) return; const real = Math.hypot(v.x - x, v.y - y),
        d = real + handicap; if (real < TAP && d < best) { best = d; hit = { kind, id }; } };
      const p = snap.people, B = snap.beasts, S = snap.sets; for (let i = 0; i < p.n; i++) { const r = personAt(i);
        if (r) near(r.position.x, r.position.y + 0.75, r.position.z, 0, 'person', i); }
      if (core.beasts) for (let i = 0; i < B.n; i++) { const e = core.beasts.root(i)?.matrixWorld.elements;
        if (e) near(e[12], e[13] + 0.15, e[14], 5, 'beast', i); }
      if (core.sets) for (let i = 0; i < S.n; i++) { const e = core.sets.root(i)?.matrixWorld.elements;
        if (e) near(e[12], e[13] + 0.6, e[14], 8, 'set', S.id[i]); }
      for (let i = 0; i < core.fixtures.notices.length; i++) { const q = core.fixtures.noticeAt(i);
        if (q) near(q.x, q.y, q.z, 8, 'notice', snap.notices[i].law); }
      const st = SITES[STONE].door; near(st.x + 0.55, ground(st.x, st.z) + 0.5, st.z, 0, 'stone', STONE);
      for (const s of SITES) if (s.trade) { near(s.door.x, ground(s.door.x, s.door.z) + 0.8, s.door.z, 16, 'firm', s.id);
        if (s.sign) near(s.sign.x, s.sign.y, s.sign.z, 12, 'firm', s.id); } return hit;
    },
    project(id) { const r = core && personAt(id); if (!r) return { x: 0, y: 0, visible: false };
      const ok = onPaper(r.position.x, r.position.y + 1.1, r.position.z); return { x: v.x, y: v.y, visible: ok && v.x >= 0 && v.y >= 0 &&
      v.x <= house.w && v.y <= house.h }; },
    /** The picture as it is after the next frame, cut to shape round the middle of what paper does not cover. */
    capture(w, h) {
      if (!core || stage.lost) return Promise.reject(new Error('no stage to draw')); return new Promise((ok, no) => jobs.push(() => {
        const k = canvas.width / house.w, l = (inset.left ?? 0) * k, t = (inset.top ?? 0) * k,
          W = Math.max(64, canvas.width - l - (inset.right ?? 0) * k), H = Math.max(64, canvas.height - t - (inset.bottom ?? 0) * k),
          cw = Math.min(W, H * w / h), ch = cw * h / w;
        createImageBitmap(canvas, Math.round(l + (W - cw) / 2), Math.round(t + (H - ch) / 2), Math.round(cw), Math.round(ch), {
          resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }).then(ok, no); }));
    },
    print(slot, what) { core?.print.set(slot, what); },
    /** The stage may have begun below what it is asked for (see raise). More asked than last time: it is still too much. Less: a wish. */
    setLoad(n) { shed(stepDown(load, asked, n)); asked = n; },
    setInset(box) { inset = box ?? {}; fit = true; },
    /** Builds everything again on the same canvas: baked light and shadow exist only on the card. The last snapshot is shown again. */
    async restore() {
      const gl = core?.renderer.getContext(), ext = core?.ext; core?.kill(); core = null;
        const back = () => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('The graphics card did not come back')),
        12000); canvas.addEventListener('webglcontextrestored', () => { clearTimeout(t); ok(); }, { once: true }); });
      if (gl) { if (!gl.isContextLost() && ext) { const down = new Promise((r) => canvas.addEventListener('webglcontextlost', r, {
        once: true })); ext.loseContext(); await down; await breathe(); } if (gl.isContextLost()) { const up = back();
        try { ext?.restoreContext(); } catch { /* lost by the browser: it comes back by itself */ } await up; } }
      await raise(); return stage;
    },
    dispose() { removeEventListener('resize', refit); canvas.removeEventListener('webglcontextlost', gone); house.stop();
      const ext = core?.ext; core?.kill(); core = null; ext?.loseContext(); },
  };
  async function raise() {
    const c = await boot(canvas, name, T, first, stats, cam, measure()); core = c; stage.lost = false; fit = true; still = true;
      shed(load); size(); house.update(clock, 0); if (snap) stage.render(0); else draw(true);
    const gl = c.renderer.getContext(); await drawn(gl); c.tick('card');
    // Pictures against the clock, behind the curtain. A weak machine starts lighter, instead of limping for its first three seconds.
    // One by itself is mostly waiting, so what counts is how much longer three take
    if (!snap) { const lap = async (n) => { const t = performance.now(); while (n--) draw(true); await drawn(gl);
      return performance.now() - t; },
      one = await lap(1), ms = one > 150 ? one : Math.max(0, await lap(3) - one) / 2;
      stats.probe = Math.round(ms); shed(Math.max(load, startLoad(ms)));
      c.tick('probe'); }
      stats.bootMs = Math.round(performance.now() - c.t00); stage.whole = c.finish();
  }
  await raise(); return stage;
}
