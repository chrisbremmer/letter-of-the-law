// Boot, shadows, time and weather, frame loop. Everything visible comes from the other modules.
import * as THREE from 'three';
import { Builder } from './builder.js';
import { makeTextures } from './textures.js';
import { makeLettering } from './lettering.js';
import { U, townMaterial, depthMaterial } from './material.js';
import { Volume } from './volume.js';
import { buildTown } from './town.js';
import { buildStage, makeBeams, makeSea, makeSky, makeWeather, makeLighthouseBeam, drapes, apron, smoke } from './stage.js';
import { animate, LOD } from './people.js';
import { cast, beasts, animateBeasts } from './cast.js';
import { LodIndex } from './lod.js';
import { StageCamera } from './camera.js';
import { DAY, NIGHT, WEATHER } from './lights.js';
import { Rig } from './rig.js';
import { Post } from './post.js';
import { swell, ground } from './layout.js';
import { startUi } from './ui.js';

const Q = new URLSearchParams(location.search), phone = Q.get('q') === 'phone' || (!Q.get('q') && Math.min(innerWidth, innerHeight) < 600);
const TIERS = {
  high: { tex: 1024, shadow: 4096, vox: 0.36, dirs: 56, msaa: 4, ao: 9, dof: 20, dpr: 1.5, taps: 14, detail: 1, near: 23, drops: 950 },
  medium: { tex: 1024, shadow: 3072, vox: 0.42, dirs: 40, msaa: 4, ao: 6, dof: 22, dpr: 1.25, taps: 9, detail: 0, near: 20, drops: 700 },
  phone: { tex: 512, shadow: 2048, vox: 0.52, dirs: 30, msaa: 4, ao: 0, dof: 18, dpr: 1.5, taps: 7, detail: 0, near: 16, drops: 500 },
};
const T = { ...TIERS[phone ? 'phone' : Q.get('q') === 'medium' ? 'medium' : 'high'] }; T.name = phone ? 'phone' : Q.get('q') ?? 'high'; for (const k of ['msaa', 'dof', 'taps', 'shadow', 'ao', 'near', 'f11']) if (Q.has(k)) T[k] = Number(Q.get(k));
const stats = window.__stats = { tier: T.name, times: {} }, tick = (n, t0) => { stats.times[n] = Math.round(performance.now() - t0); return performance.now(); }, breathe = () => new Promise((r) => setTimeout(r));
// reorder the town's triangles into square cells; returns [start, count, bounding sphere] for each
function cells(b, S = 11) {
  const n = b.ni / 3, key = new Uint8Array(n), count = new Uint32Array(64), P = b.pos, I = b.idx; for (let t = 0; t < n; t++) { const i = I[t * 3] * 3, k = Math.min(7, Math.max(0, Math.floor((P[i] + 44) / S))) * 8 + Math.min(7, Math.max(0, Math.floor((P[i + 2] + 33) / S))); key[t] = k; count[k]++; }
  const at = new Uint32Array(64); let o = 0; for (let k = 0; k < 64; k++) { at[k] = o; o += count[k]; } const start = at.slice(), src = I.slice(0, b.ni), box = Array.from({ length: 64 }, () => new THREE.Box3()), v = new THREE.Vector3(); for (let t = 0; t < n; t++) { const k = key[t], d = at[k]++ * 3; for (let j = 0; j < 3; j++) { const i = I[d + j] = src[t * 3 + j]; box[k].expandByPoint(v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])); } }
  return [...count].map((c, k) => c && [start[k] * 3, c * 3, box[k].getBoundingSphere(new THREE.Sphere()), k]).filter(Boolean);
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k;

async function boot() {
  const canvas = document.getElementById('stage'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }), gl = renderer.getContext();
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.setClearColor(0x0a0807, 1);
  const scene = new THREE.Scene(), t00 = performance.now(); let t0 = t00; await breathe();
  const tx = makeTextures(renderer, T.tex, 4), sign = await makeLettering(); U.tA.value = tx.tA; U.tN.value = tx.tN; U.tSign.value = sign.tex; t0 = tick('textures', t0); await breathe();
  const town = buildTown({ detail: T.detail, atlas: sign.uv }), sb = town.b, far = phone ? new Builder(1, 64) : buildTown({ detail: T.detail, atlas: sign.uv, q: 0.28 }).b; if (phone) LOD.q = [0.6, 0.26]; t0 = tick('town', t0); await breathe();
  const front = new Builder(3); front.atlas = sign.uv; apron(front);
  const db = new Builder(11, 1 << 20), rig = new Rig(12); db.atlas = sign.uv; const M = buildStage(db, rig, T.detail), wings = drapes(db, rig), puffs = smoke(db, rig, town.chims), animals = beasts(db, rig, town.rats);
  const mark = rig.add(); db.bone = mark.idx; db.brass(0xe2aa4a, 0.22); db.lathe([[0.3, 0], [0.42, 0.0], [0.44, 0.02], [0.42, 0.045], [0.32, 0.045], [0.3, 0]], 36); mark.scale.setScalar(1e-4); db.bone = 0; // the brass disc: only ever under the resident you have picked
  const baseEnd = db.ni, people = cast(db, rig, Number(Q.get('people') ?? 200)); t0 = tick('people', t0); await breathe();
  for (const q of [sb, far]) q.at(14.4, 1.55, 7.0, 0.1, () => { q.raw(0xb0804c); q.box(0.95, 0.4, 0.8, { b: 0.02 }); q.walnut(); for (const y of [0.02, 0.32]) q.at(0, y, 0.41, () => q.box(0.98, 0.07, 0.03, { b: 0.01 })); }); // the crier's box
  const vol = new Volume(V3(-28.5, -0.6, -23), V3(31, 21, 21.5), T.vox); vol.splat(sb); t0 = tick('voxels', t0); U.uVolMin.value.copy(vol.min); U.uVolSize.value.copy(vol.size); U.uVox.value = T.vox; stats.lamps = sb.lamps.length + front.lamps.length; stats.vol = vol.n;
  const [bd, bn] = await vol.bake(renderer, [DAY, NIGHT], [...front.lamps, ...sb.lamps], T.dirs); U.tVA0.value = bd[0]; U.tVB0.value = bd[1]; U.tR0.value = bd[2]; U.tVA1.value = bn[0]; U.tVB1.value = bn[1]; U.tR1.value = bn[2]; t0 = tick('bake', t0);

  // ---- meshes: static town, forestage, everything that moves
  U.tBones.value = rig.tex; const matS = townMaterial({ taps: T.taps }), matB = townMaterial({ taps: T.taps, bones: true }), dS = depthMaterial(), dB = depthMaterial({ bones: true });
  const mk = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; scene.add(o); return o; };
  const town0 = cells(sb), town1 = cells(far), gS = sb.geometry(), gSf = far.geometry(), gF = front.geometry(), full = db.idx.subarray(0, db.ni), gB = db.geometry(true), gBs = gB.clone(); const lod = new LodIndex(full, [0, baseEnd], people); gB.setIndex(lod.index);
  { const c1 = people.reduce((s, p) => s + p.lods.at(-1)[1], 0), ix = new Uint32Array(baseEnd + c1); ix.set(full.subarray(0, baseEnd)); let o = baseEnd; for (const p of people) { const [s, c] = p.lods.at(-1); ix.set(full.subarray(s, s + c), o); o += c; } gBs.setIndex(new THREE.BufferAttribute(ix, 1)); }
  Object.assign(stats, { tris: { town: sb.ni / 3, townFar: far.ni / 3, moving: baseEnd / 3, peopleNear: Math.round(people.reduce((s, p) => s + p.lods[0][1], 0) / 3), peopleMid: Math.round(people.reduce((s, p) => s + p.lods[1][1], 0) / 3), peopleFar: Math.round(people.reduce((s, p) => s + p.lods.at(-1)[1], 0) / 3) }, people: people.length, bones: rig.nodes.length });
  const mS = new THREE.Group(), blocks = new Map(); for (const [list, G, lv] of [[town0, gS, 0], [town1, gSf, 1]]) for (const [a, n, sphere, key] of list) { const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(G.index); g.setDrawRange(a, n); g.boundingSphere = sphere; const o = new THREE.Mesh(g, matS); o.matrixAutoUpdate = false; mS.add(o); const e = blocks.get(key) ?? {}; e[lv] = o; blocks.set(key, e); } scene.add(mS);
  const townLod = (near) => { const k = Math.tan(cam.fov * Math.PI / 360) / 0.268; for (const e of blocks.values()) { if (!e[0] || !e[1]) continue; const s = e[0].geometry.boundingSphere, d = (s.center.distanceTo(cam.position) - s.radius) * k, f = d > near * (e.f ? 0.95 : 1.05); e.f = f; e[0].visible = !f; e[1].visible = f; } }; const mB = mk(gB, matB), mF = mk(gF, matS), sea = makeSea(T.detail), sky = makeSky(renderer, T.tex * 2), beams = makeBeams(), rain = makeWeather(T.drops), lh = makeLighthouseBeam(); scene.add(sea, sky, beams, rain, lh); t0 = tick('upload', t0);

  // ---- shadows: the town is drawn once per light and copied; only movers redraw. A small dilated blocker map sets softness.
  const SR = T.shadow; U.uShadowRes.value = SR; const depthRt = (cmp) => { const s = new THREE.WebGLRenderTarget(SR, SR, { format: THREE.RedFormat, type: THREE.UnsignedByteType }), d = s.depthTexture = new THREE.DepthTexture(SR, SR, THREE.UnsignedIntType); d.minFilter = d.magFilter = cmp ? THREE.LinearFilter : THREE.NearestFilter; if (cmp) d.compareFunction = THREE.LessEqualCompare; return s; };
  const base = depthRt(false), sh = depthRt(true), BR = SR / 4, blkOpt = { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, blkA = new THREE.WebGLRenderTarget(BR, BR, blkOpt), blkB = new THREE.WebGLRenderTarget(BR, BR, blkOpt); U.tShadow.value = sh.depthTexture; U.tBlock.value = blkB.texture;
  const sc = new THREE.OrthographicCamera(-34, 34, 34, -34, 1, 101), shS = new THREE.Scene(), s1 = new THREE.Mesh(gS, dS), s2 = new THREE.Mesh(gBs, dB); for (const s of [s1, s2]) { s.frustumCulled = false; s.matrixAutoUpdate = false; shS.add(s); }
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qm = (tex, body) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: tex } }, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D t; out vec4 o; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); float m=1.; ${body} o=vec4(m); }` });
  const min4 = qm(base.depthTexture, 'for(int y=0;y<4;y++)for(int x=0;x<4;x++) m=min(m,texelFetch(t,p*4+ivec2(x,y),0).r);'), dil = qm(blkA.texture, 'ivec2 s=textureSize(t,0)-1; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) m=min(m,texelFetch(t,clamp(p+ivec2(x,y),ivec2(0),s),0).r);');
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), fbo = (rt) => { let f = renderer.properties.get(rt).__webglFramebuffer; if (!f) { renderer.initRenderTarget(rt); f = renderer.properties.get(rt).__webglFramebuffer; } return f; }; let baked = null, lightKey = 'day';
  const drawShadow = () => {
    if (baked !== lightKey) { s1.visible = true; s2.visible = false; renderer.setRenderTarget(base); renderer.clear(); renderer.render(shS, sc); for (const [m, rt] of [[min4, blkA], [dil, blkB]]) { quad.material = m; renderer.setRenderTarget(rt); renderer.render(quad, quadCam); } baked = lightKey; }
    renderer.setRenderTarget(sh); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo(base)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo(sh)); gl.blitFramebuffer(0, 0, SR, SR, 0, 0, SR, SR, gl.DEPTH_BUFFER_BIT, gl.NEAREST); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.setRenderTarget(null); renderer.setRenderTarget(sh); s1.visible = false; s2.visible = true; renderer.autoClear = false; renderer.render(shS, sc); renderer.autoClear = true;
  };
  const aim = (d) => { const c = V3(1, 5, -4); sc.position.copy(c).addScaledVector(d, 50); sc.lookAt(c); sc.updateMatrixWorld(); sc.updateProjectionMatrix(); U.uShadowMat.value.multiplyMatrices(bias, sc.projectionMatrix).multiply(sc.matrixWorldInverse); U.uKeyDir.value.copy(d); };

  // ---- time of day and weather, both eased
  const post = new Post(renderer, T); let mix = 0, goal = 0, wx = { ...WEATHER.fair }, wxGoal = WEATHER.fair, wxName = 'fair'; const lc = (a, b, k, o) => o.copy(a).lerp(b, k), grey = new THREE.Color();
  const plot = () => {
    const k = mix * mix * (3 - 2 * mix), P = k < 0.5 ? DAY : NIGHT, dim = Math.abs(k - 0.5) * 2, w = wx; aim(P.keyDir); lightKey = k < 0.5 ? 'day' : 'night'; const lamps = Math.max(k, w.lamp * 0.55 * (1 - k) + k);
    U.uKeyCol.value.copy(P.keyCol).multiplyScalar(Math.min(1, dim * 1.15) * w.key); U.uRimDir.value.copy(P.rimDir); U.uRimCol.value.copy(P.rimCol).multiplyScalar(dim * lerp(1, 0.6, w.over)); lc(DAY.sky, NIGHT.sky, k, U.uSky.value); lc(DAY.floor, NIGHT.floor, k, U.uFloor.value); lc(DAY.foot, NIGHT.foot, k, U.uFoot.value);
    U.uMix.value = lamps; U.uNight.value = k; U.uWin.value = Math.max(THREE.MathUtils.smoothstep(k, 0.25, 0.8), Math.min(1, w.lamp * 2)); U.uWet.value = w.wet; U.uSnow.value = w.snow; U.uFall.value = w.fall; U.uAutumn.value = w.autumn; U.uMist.value = w.mist; U.uOver.value = w.over;
    const f = DAY.fog.map((v, i) => lerp(v, NIGHT.fog[i], k)); grey.setRGB(0.40, 0.46, 0.54).multiplyScalar(lerp(1, 0.13, k)); U.uFog.value.set(lerp(f[0], grey.r, w.over), lerp(f[1], grey.g, w.over), lerp(f[2], grey.b, w.over), f[3]); U.uMistCol.value.copy(grey).multiplyScalar(lerp(0.9, 0.7, w.over)); if (w.over < 0.4 && k < 0.5) U.uMistCol.value.setRGB(0.62, 0.55, 0.55);
    U.uPool.value.set(...P.pool); U.uAmb.value = 0.38 * w.amb; U.uAmbN.value = w.amb; post.S.uExp.value = lerp(DAY.exp, NIGHT.exp, k) * w.exp; post.S.uMix.value = k; M.wheel.rotation.z = k * Math.PI; rain.visible = w.fall > 0.01; lh.visible = U.uWin.value > 0.5 && k > 0.3; beams.visible = w.key > 0.4;
  };
  window.setTime = (t, now) => { goal = t === 'night' ? 1 : 0; if (now || !window.__ready || Q.has('snap')) mix = goal; document.body.dataset.time = t; plot(); };
  window.setWeather = (n, now) => { wxName = WEATHER[n] ? n : 'fair'; wxGoal = WEATHER[wxName]; if (now || !window.__ready || Q.has('snap')) wx = { ...wxGoal }; document.body.dataset.weather = wxName; plot(); };
  // ---- camera and picking
  const house = window.__camera = new StageCamera(canvas), cam = house.cam; window.setView = (n, now) => { house.go(n, now || !window.__ready || Q.has('snap')); document.body.dataset.view = house.name; };
  let picked = null; window.pick = (p) => { picked = p; mark.scale.setScalar(p ? 1 : 1e-4); }; window.pickAt = (x, y) => { const v = V3(0, 0, 0); let best = 34 ** 2, hit = null; for (const p of people) { if (!p.seen) continue; v.copy(p.root.position); v.y += 0.8; v.project(cam); const dx = (v.x * 0.5 + 0.5) * innerWidth - x, dy = (0.5 - v.y * 0.5) * innerHeight - y, d = dx * dx + dy * dy; if (d < best) { best = d; hit = p; } } window.pick(hit); return hit; };
  let down = null; canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) window.pickAt(e.clientX, e.clientY); });
  // ---- resolution follows measured frame time
  let scale = 1; const resize = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, T.dpr) * scale; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * d), Math.round(h * d), false); cam.aspect = w / h; post.size(Math.round(w * d), Math.round(h * d)); stats.res = [Math.round(w * d), Math.round(h * d)]; stats.scale = scale; }; addEventListener('resize', resize); resize();

  const BL = [7.6, 4, 3.4, 4, 3.8, 2.1, 2.1, 2.1, 2.1];
  const step = (dt, t) => {
    animate(people, t, dt, U.uFall.value * (1 - U.uSnow.value), ground); animateBeasts(animals, t); if (picked) { mark.position.copy(picked.root.position); mark.position.y -= 0.035; }
    M.boats.forEach((q, i) => { const c = Math.cos(q.ry), s = -Math.sin(q.ry), h = swell(q.x, q.z, t), a = swell(q.x + c, q.z + s, t) - swell(q.x - c, q.z - s, t), e = swell(q.x - s * 0.7, q.z + c * 0.7, t) - swell(q.x + s * 0.7, q.z - c * 0.7, t); q.o.position.y = h * 0.8 - 0.05; q.o.rotation.z = a * 0.28; q.o.rotation.x = -e * 0.22 + Math.sin(t * 0.7 + i) * 0.015; U.uBoats.value[i].set(q.x, q.z, q.ry, BL[i]); });
    M.waves.forEach((w) => { w.o.position.x = Math.sin(t * 0.32 + w.i * 2) * 1.3; w.o.position.y = w.y + Math.sin(t * 0.64 + w.i * 2 + 1) * 0.16; }); M.clouds.forEach((c) => { c.o.position.x = c.x + Math.sin(t * c.sp * 0.5 + c.ph) * 2.4; c.o.rotation.z = Math.sin(t * 0.5 + c.ph) * 0.012; }); M.far.position.x = -4 + Math.sin(t * 0.03) * 8; M.far.rotation.z = Math.sin(t * 0.9) * 0.04; M.mill.rotation.z = -t * 0.45;
    for (const g of M.gulls) { const a = t * g.sp + g.ph; g.o.position.set(g.cx + Math.cos(a) * g.R, g.y + Math.sin(a * 2) * 0.4, g.cz + Math.sin(a) * g.R * 0.7); g.o.rotation.y = -a + (g.sp > 0 ? 0 : Math.PI); g.o.rotation.z = g.sp > 0 ? 0.25 : -0.25; const f = Math.sin(t * 5 + g.ph) * 0.35 * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.6 + g.ph))); g.wl.rotation.z = f + 0.12; g.wr.rotation.z = -f - 0.12; }
    for (const p of puffs) { const u = (t * 0.075 + p.ph) % 1; p.o.position.set(p.p.x + u * u * 1.7 + Math.sin(t * 0.8 + p.s) * 0.06, p.p.y + u * 2.1, p.p.z); p.o.scale.setScalar(0.24 + 1.25 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62) * (1 - Math.max(0, u - 0.8) * 5)); p.o.rotation.y = p.s + t * 0.2; } lh.rotation.y = t * 0.35;
  };
  let odd = false; const draw = () => { if (!window.__lab?.noShadow && (odd = !odd || baked !== lightKey || mix !== goal)) drawShadow(); renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, cam); post.render(cam); };
  const place = (dt, t, force) => { const g = house.update(t, dt); post.S.uFocus.value = g.d + g.focus; post.S.uAp.value = g.ap; U.uFog.value.w = Math.max(70, g.d + 10); const s = THREE.MathUtils.smoothstep(g.az, 0.05, 0.42) * 26; wings[1].o.position.x = s; wings[0].o.position.x = -THREE.MathUtils.smoothstep(-g.az, 0.35, 0.7) * 14; townLod(T.near * 0.95); if (lod.update(cam, T.near, force)) gB.setDrawRange(0, lod.count); };
  window.snapshot = () => { draw(); const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; }; // a still of the stage, for engrave() in plate.js
  if (Q.has('lab')) { window.__lab = { THREE, renderer, post, mS, mB, mF, sea, sky, rain, U, lod, people }; window.__lab.time = (n = 24) => { const px = new Uint8Array(4), d = []; for (let i = 0; i < n; i++) { const t = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); d.push(performance.now() - t); } d.sort((a, b) => a - b); return d[n >> 1].toFixed(1) + '/' + d[Math.floor(n * 0.9)].toFixed(1); }; }

  let last = performance.now(), clock = Number(Q.get('t') ?? 20), acc = [], slow = 0, first = true;
  const frame = (now) => {
    const raw = now - last; last = now; const dt = Math.min(0.05, Math.max(0, raw / 1000)); clock += dt; let re = false; if (mix !== goal) { mix += Math.sign(goal - mix) * dt / 3.2; if (Math.abs(mix - goal) < 0.012 || (goal - mix) * (goal ? 1 : -1) < 0) mix = goal; re = true; } for (const k in wx) if (wx[k] !== wxGoal[k]) { const d = wxGoal[k] - wx[k]; wx[k] = Math.abs(d) < 0.01 ? wxGoal[k] : wx[k] + d * Math.min(1, dt * 1.6); re = true; } if (re) plot();
    const c0 = performance.now(); step(dt, clock); rig.sync(); U.uTime.value = post.S.uTime.value = clock; place(dt, clock, first); first = false; stats.cpu = lerp(stats.cpu ?? 0, performance.now() - c0, 0.05); renderer.info.reset(); draw(); stats.calls = renderer.info.render.calls; stats.drawn = renderer.info.render.triangles; stats.near = lod.near; stats.seen = lod.visible;
    if (!Q.has('fixed') && document.visibilityState === 'visible' && window.__ready) { acc.push(raw); if (acc.length >= 90) { acc.sort((a, b) => a - b); const m = acc[45]; acc = []; slow = m > 21 && m < 200 ? slow + 1 : 0; if (slow >= 2 && scale > 0.62) { scale = Math.max(0.6, scale * 0.86); slow = 0; resize(); } } }
    requestAnimationFrame(frame);
  };
  window.setWeather(Q.get('weather') ?? 'fair', true); window.setTime(Q.get('time') ?? 'day', true); window.setView(Q.get('view') ?? 'wide', true); step(0.016, clock); await renderer.compileAsync(scene, cam).catch(() => 0); last = performance.now(); frame(last); stats.bootMs = Math.round(performance.now() - t00);
  const bar = document.getElementById('load'); bar.classList.add(Q.has('snap') ? 'gone' : 'up'); startUi(); setTimeout(() => { window.__ready = true; }, Q.has('snap') ? 60 : 1500);
}
boot().catch((e) => { console.error(e); document.getElementById('load').dataset.jam = 'The stage machinery has jammed: ' + e.message; });
