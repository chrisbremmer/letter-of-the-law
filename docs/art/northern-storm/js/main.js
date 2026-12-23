import * as THREE from 'three';
import { bakeTextures, noise3D } from './textures.js';
import { buildTerrain, buildTown, bakeVolume, bakeShore, VOL } from './town.js';
import { buildPeople } from './people.js';
import { W, terrain, shoreDist, streetAt } from './world.js';
import * as S from './shaders.js';
import { Post, Pass, bakeSky } from './post.js';
import { rng, fbm2 } from './util.js';
import { mountLaw } from './ui.js';

const qs = new URLSearchParams(location.search), canvas = document.getElementById('view');
const small = Math.min(innerWidth, innerHeight) < 560 || qs.get('tier') === 'phone';
const Q = small ? { dpr: 1.5, tex: 512, shadow: 2048, shDyn: 1024, msaa: 4, ao: 8, ssr: 18, grow: 1.22, ssrScale: 0.5, mist: 9, sky: [1536, 384], rain: 900, grass: 0.35, taps: 5 }
  : { dpr: 2, tex: 1024, shadow: 4096, shDyn: 2048, msaa: 4, ao: 12, ssr: 26, grow: 1.13, ssrScale: 0.5, mist: 14, sky: [3072, 768], rain: 2600, grass: 1, taps: 8 };
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.info.autoReset = false;

const v = (x) => ({ value: x }), V3 = (a, b, c) => new THREE.Vector3(a, b, c);
const U = { uTime: v(0), uRain: v(1), uSun: v(V3(0, 1, 0)), uSunCol: v(V3()), uAmbUp: v(V3()), uAmbHor: v(V3()), uAmbGnd: v(V3()), uLampK: v(V3()), uGapDir: v(V3(-0.75, 0.15, -0.64).normalize()), uGap: v(0.6), uShS: v(null), uShD: v(null), uShM: v(new THREE.Matrix4()), uVolC: v(null), uVolD: v(null), uVolMin: v(V3(...VOL.min)), uVolSize: v(V3(...VOL.size)), uNoise: v(null), uCam: v(V3()), uBeam: v(new THREE.Vector4()), uDyn: v([new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]), uShTaps: v(8), uTA: v(null), uTB: v(null), uSkyA: v(null), uSkyB: v(null), uNight: v(0), uSkyRot: v(0), uWat: v(null), uShore: v(null), uShR: v(new THREE.Vector4()), uBones: v(null), uNB: v(12), uRainCol: v(V3()), uBox: v(V3(46, 30, 46)), uFwd: v(V3()) };
const defs = { SHTAPS: Q.taps };
const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: U, defines: defs, ...o });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.5, 1800), shCam = new THREE.OrthographicCamera(-92, 92, 92, -92, 1, 420), casters = new THREE.Scene(), dynCasters = new THREE.Scene();
const add = (sc, g, m, o = {}) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.matrixAutoUpdate = false; Object.assign(x, o); sc.add(x); return x; };

const DAY = { sun: V3(-0.86, 0.40, 0.42).normalize(), sunCol: [5.0, 3.72, 2.42], up: [0.235, 0.345, 0.46], hor: [0.21, 0.285, 0.345], gnd: [0.075, 0.08, 0.08], lamp: 0.75, gap: 0.8, exp: 0.95, bloom: 0.05, dens: 0.0017, fog: [80, 0.0025, 0.020, 0.80], fogA: [0.36, 0.45, 0.50], rain: [0.75, 0.85, 0.92], rot: 0 };
const NIGHT = { sun: V3(-0.50, 0.62, -0.60).normalize(), sunCol: [0.15, 0.25, 0.40], up: [0.024, 0.050, 0.078], hor: [0.016, 0.037, 0.055], gnd: [0.009, 0.012, 0.016], lamp: 2.05, gap: 0.7, exp: 1.5, bloom: 0.12, dens: 0.0046, fog: [60, 0.0034, 0.024, 0.8], fogA: [0.016, 0.03, 0.045], rain: [0.16, 0.22, 0.3], rot: 0 };
const VIEWS = {
  wide: { pos: [-37, 31, 87], at: [3.5, 14.5, -14], fov: 42, dof: 0.0, focus: 95, sway: 2.2 },
  close: { pos: [21.0, 5.35, -6.2], at: [19.05, 3.35, 2.6], fov: 35, dof: 0.5, focus: 8.6, sway: 0.35 },
  wideP: { pos: [-20, 40, 86], at: [12.5, 1.5, -14], fov: 58, dof: 0, focus: 95, sway: 1.6 },
  closeP: { pos: [20.7, 6.2, -7.8], at: [19.3, 2.05, 2.6], fov: 60, dof: 0.6, focus: 9.8, sway: 0.25 },
};
let state = { time: 'day', view: 'wide', night: 0, trans: null }, post, people, boats = [], shS, shD, dirty = true, stat = {};

function applyLook(k) { // k: 0 day, 1 night
  const a = DAY, b = NIGHT, m = (x, y) => x + (y - x) * k, m3 = (t, x, y) => t.value.set(m(x[0], y[0]), m(x[1], y[1]), m(x[2], y[2]));
  U.uNight.value = k; const s = k < 0.5 ? a.sun : b.sun, dim = Math.abs(k - 0.5) * 2, sc = k < 0.5 ? a.sunCol : b.sunCol; U.uSun.value.copy(s); U.uSunCol.value.set(sc[0] * dim, sc[1] * dim, sc[2] * dim);
  m3(U.uAmbUp, a.up, b.up); m3(U.uAmbHor, a.hor, b.hor); m3(U.uAmbGnd, a.gnd, b.gnd); const l = m(a.lamp, b.lamp); U.uLampK.value.set(l, l, l); U.uGap.value = m(a.gap, b.gap); m3(U.uRainCol, a.rain, b.rain);
  const f = post.comp.uniforms; f.uFog.value.set(m(a.fog[0], b.fog[0]), m(a.fog[1], b.fog[1]), m(a.fog[2], b.fog[2]), m(a.fog[3], b.fog[3])); m3(f.uFogA, a.fogA, b.fogA); post.fin.uniforms.uExp.value = m(a.exp, b.exp); post.fin.uniforms.uBloom.value = m(a.bloom, b.bloom); post.mist.uniforms.uDens.value = m(a.dens, b.dens);
  shCam.position.copy(s).multiplyScalar(200).add(V3(4, 6, -14)); shCam.lookAt(4, 6, -14); shCam.updateMatrixWorld(); shCam.updateProjectionMatrix(); U.uShM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(shCam.projectionMatrix).multiply(shCam.matrixWorldInverse); dirty = true;
}
function shadowRT(n) { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; const rt = new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, generateMipmaps: false }); return rt; }

async function init() {
  const T0 = performance.now(), tick = () => new Promise((r) => setTimeout(r, 0)), step = async (s) => { stat[s] = Math.round(performance.now() - T0); document.getElementById('note').textContent = s; await tick(); };
  await step('mixing tar and paint'); const tx = bakeTextures(renderer, Q.tex); U.uTA.value = tx.A; U.uTB.value = tx.B; U.uNoise.value = tx.noise; U.uWat.value = tx.water;
  await step('hanging the weather'); const n3 = noise3D(), pass = new Pass(); U.uSkyA.value = bakeSky(renderer, pass, n3, DAY.sun, 0, ...Q.sky, [-0.62, 0.62]); U.uSkyB.value = bakeSky(renderer, pass, n3, NIGHT.sun, 1, ...Q.sky, [-0.5, 0.7]);
  await step('raising the land'); const tg = buildTerrain();
  await step('building the town'); const town = buildTown(); stat.townTris = town.tris;
  await step('lighting the lamps'); const vol = bakeVolume(); U.uVolC.value = vol.col; U.uVolD.value = vol.dir; const sh = bakeShore(); U.uShore.value = sh.tex; U.uShR.value.set(...sh.rect); stat.lamps = W.lights.length; stat.houses = W.houses.length;
  await step('waking the people'); people = buildPeople(); U.uBones.value = people.tex; stat.people = people.npeople; stat.peopleTris = people.geometry.index.count / 3;

  const solid = mat(S.solidVS(false), S.solidFS), skin = mat(S.solidVS(true), S.solidFS, { defines: { ...defs, SKINNED: 1 } }), dep = mat(S.depthVS(false), S.depthFS, { side: THREE.DoubleSide }), depSk = mat(S.depthVS(true), S.depthFS, { side: THREE.DoubleSide });
  for (const m of [solid, skin, dep, depSk]) { m.uniforms = U; }
  add(scene, tg, mat(S.terrVS, S.terrFS)); add(scene, town.geometry, solid); add(casters, town.geometry, dep); add(casters, tg, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'out vec4 o; void main(){ o=vec4(1.); }', side: THREE.DoubleSide }));
  add(scene, people.geometry, skin); add(dynCasters, people.geometry, depSk);
  for (const b of town.boats) { const m = add(scene, b.geometry, solid), c = add(dynCasters, b.geometry, dep); c.matrixWorld = m.matrixWorld; c.matrixWorldAutoUpdate = false; m.matrixWorldAutoUpdate = false; boats.push({ ...b, m }); }
  // water: fine near the harbour, running out past the horizon
  { const ax = (n, k) => { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; a.push(Math.sign(t) * (Math.abs(t) * 150 + 1700 * Math.abs(t) ** k)); } return a; }, X = ax(220, 7), Z = ax(220, 7), n = X.length, p = new Float32Array(n * n * 3), id = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3; p[o] = X[i] - 40; p[o + 2] = Z[j] - 40; if (i < n - 1 && j < n - 1) { const a = j * n + i; const x = X[i] - 40, z = Z[j] - 40; if (Math.abs(x) < 140 && Math.abs(z) < 150 && shoreDist(x, z)[0] > 8 && shoreDist(x + 2, z + 2)[0] > 8) continue; if (x > 60 && z > -400) continue; id.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(id), 1)); add(scene, g, mat(S.waterVS, S.waterFS)); }
  // grass, on roofs and hillsides
  { const r = rng(5), list = W.tufts.filter(() => r() < (small ? 0.4 : 1)); const want = 26000 * Q.grass; let n = 0; for (let i = 0; i < want * 4 && n < want; i++) { const x = r.range(-112, 96), z = r.range(-122, 60), [d] = shoreDist(x, z); if (d < 4 || (x > 2 && x < 37 && z > -27 && z < 33)) continue; const nn = fbm2(x * 0.11, z * 0.11, 4); if (x > -58 && d < 15 + (nn - 0.5) * 10) continue; if (streetAt(x, z).d < 1.1) continue; if (W.houses.some((h) => Math.abs(x - h.x) + Math.abs(z - h.z) < 5)) continue; list.push([x, terrain(x, z) - 0.04, z, 0.6 + 0.9 * r(), nn > 0.55 && r() < 0.7 ? 1 : 0]); n++; }
    const g = new THREE.InstancedBufferGeometry(), p = [], uv = [], id = []; for (let b = 0; b < 6; b++) { const a = b * 1.05, lx = Math.sin(a) * 0.09, lz = Math.cos(a) * 0.09, w = 0.022, ex = Math.sin(a) * 0.2, ez = Math.cos(a) * 0.2, h = 0.34 + 0.12 * (b % 3), q = p.length / 3; p.push(lx - w * Math.cos(a), 0, lz + w * Math.sin(a), lx + w * Math.cos(a), 0, lz - w * Math.sin(a), lx + ex, h, lz + ez); uv.push(0, 0, 1, 0, 0.5, 1); id.push(q, q + 1, q + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 2); list.forEach((t, i) => { A.set([t[0], t[1], t[2], 0], i * 4); B.set([t[3], t[4]], i * 2); }); g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = list.length; stat.tufts = list.length; add(scene, g, mat(S.grassVS, S.grassFS, { side: THREE.DoubleSide })); }
  // flags, washing, banners
  { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 5, 7); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); const n = W.flags.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Uint8Array(n * 3); W.flags.forEach((f, i) => { A.set([...f.p, f.ry], i * 4); B.set([f.w, f.h, f.tri ? 1 : 0, 0], i * 4); C.set(f.col, i * 3); }); g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3, true)); g.instanceCount = n; add(scene, g, mat(S.flagVS, S.flagFS, { side: THREE.DoubleSide })); }
  // smoke and mist
  { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); g.index = b.index; g.setAttribute('position', b.attributes.position); const A = [], B = [], r = rng(8); for (const [x, y, z, w, vv, a] of [[-60, 13, -112, 46, 0.7, 0.34], [30, 27, -82, 44, 0.6, 0.3], [60, 34, -100, 60, 0.5, 0.36], [-20, 22, -100, 40, 0.8, 0.3], [90, 30, -50, 44, 0.55, 0.26], [10, 40, -140, 66, 0.4, 0.4]]) for (let k = 0; k < 3; k++) { A.push(x + r.range(-10, 10), y + r.range(-3, 3), z + r.range(-14, 14), r()); B.push(w * r.range(0.7, 1.1), vv, a, 1); } for (const s of W.smoke) for (let k = 0; k < 9; k++) { A.push(...s.p, (k + s.k) / 9); B.push(0, 0, 0, 0); } g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iQ', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4; add(scene, g, mat(S.puffVS, S.puffFS, { transparent: true, depthWrite: false }), { renderOrder: 5 }); }
  { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2); g.index = b.index; g.setAttribute('position', b.attributes.position); const n = Q.rain, A = new Float32Array(n * 4), r = rng(3); for (let i = 0; i < n * 4; i++) A[i] = r(); g.setAttribute('iP', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n; add(scene, g, mat(S.rainVS, S.rainFS, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 6 }); }

  shS = shadowRT(Q.shadow); shD = shadowRT(Q.shDyn); U.uShS.value = shS.depthTexture; U.uShD.value = shD.depthTexture;
  post = new Post(renderer, Q, U, n3); applyLook(0); resize(); addEventListener('resize', resize);
  await step('opening the shutters'); clock0 = performance.now(); frame(); await tick(); frame(); stat.ready = Math.round(performance.now() - T0); window.__stat = stat; document.body.classList.add('ready'); mountLaw(); renderer.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(() => { window.__ready = true; }));
}
let clock0 = 0; const frozen = qs.has('t') ? Number(qs.get('t')) : null;
function resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, Q.dpr, Math.sqrt(2560 * 1440 / (w * h))); renderer.setPixelRatio(d); renderer.setSize(w, h, false); post.size(Math.round(w * d), Math.round(h * d)); cam.aspect = w / h; }
function view() { const p = innerHeight > innerWidth * 1.15; return VIEWS[state.view + (p ? 'P' : '')]; }
const tmp = new THREE.Matrix4(), eul = new THREE.Euler(), quat = new THREE.Quaternion(), one = V3(1, 1, 1), pv = V3();
const cur = { pos: V3(), at: V3(), fov: 0, dof: 0, focus: 90, set: false };
function frame() {
  const t = frozen ?? (performance.now() - clock0) / 1000; U.uTime.value = t; U.uSkyRot.value = t * 0.0007;
  if (state.trans) { const k = Math.min(1, (performance.now() - state.trans.t0) / 1600), e = k * k * (3 - 2 * k); applyLook(state.trans.a + (state.trans.b - state.trans.a) * e); if (k >= 1) state.trans = null; }
  const V = view(), s = V.sway, k = cur.set ? 0.045 : 1; pv.set(V.pos[0] + Math.sin(t * 0.11) * s * 1.6, V.pos[1] + Math.sin(t * 0.083 + 1) * s * 0.5, V.pos[2] + Math.cos(t * 0.09) * s); cur.pos.lerp(pv, k); pv.set(V.at[0] + Math.sin(t * 0.07 + 2) * s * 0.4, V.at[1], V.at[2]); cur.at.lerp(pv, k); cur.fov += (V.fov - cur.fov) * k; cur.dof += (V.dof - cur.dof) * k; cur.focus += (V.focus - cur.focus) * k; cur.set = true;
  cam.position.copy(cur.pos); cam.fov = cur.fov; cam.lookAt(cur.at); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); cam.getWorldDirection(U.uFwd.value); post.fin.uniforms.uDof.value = cur.dof; post.fin.uniforms.uFocus.value = cur.focus;
  people.update(t); const L = W.lighthouse; U.uBeam.value.set(L[0], L[1], L[2], t * 0.32 + 1.9);
  boats.forEach((b, i) => { const a = b.amp; eul.set(0.012 * a * Math.sin(t * 0.9 + i * 2), b.ry + 0.02 * a * Math.sin(t * 0.2 + i), 0.03 * a * Math.sin(t * 1.1 + i * 1.7)); quat.setFromEuler(eul); b.m.matrixWorld.compose(pv.set(b.x, 0.05 * a * Math.sin(t * 1.0 + i), b.z), quat, one); });
  renderer.info.reset();
  if (dirty) { renderer.setRenderTarget(shS); renderer.clear(); renderer.render(casters, shCam); dirty = false; }
  renderer.setRenderTarget(shD); renderer.clear(); renderer.render(dynCasters, shCam);
  renderer.setRenderTarget(post.main); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); post.render(cam); stat.calls = renderer.info.render.calls; stat.trisDrawn = renderer.info.render.triangles;
}
window.setTime = (k, smooth = false) => { const b = k === 'night' ? 1 : 0; if (smooth) state.trans = { a: U.uNight.value, b, t0: performance.now() }; else { state.trans = null; applyLook(b); } state.time = k; document.body.dataset.time = k; label(); };
window.setView = (k, smooth = false) => { state.view = k; if (!smooth) cur.set = false; document.body.dataset.view = k; label(); };
const bT = document.getElementById('bTime'), bV = document.getElementById('bView'); const label = () => { bT.textContent = state.time === 'day' ? 'Light the lamps' : 'Wait for morning'; bV.textContent = state.view === 'wide' ? 'Go down to the square' : 'Back up the hill'; };
bT.onclick = () => { window.setTime(state.time === 'day' ? 'night' : 'day', true); }; bV.onclick = () => { window.setView(state.view === 'wide' ? 'close' : 'wide', true); };
window.__dbg = { U, cam, scene, dynCasters, renderer, post: () => post, VIEWS, DAY, NIGHT, applyLook, people: () => people };
init().catch((e) => { console.error(e); window.__ready = true; document.getElementById('note').textContent = String(e); });
