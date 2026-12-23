import * as THREE from 'three';
import { buildTown, heightTexture, lampTexture, detailArray, SIZE } from './town.js';
import { bakeAnimation, Residents, naiveResidents, CLIPS } from './residents.js';
import { surface, CachedSun, bakeVertexAO, setNonce } from './lighting.js';
import { Pipeline } from './pipeline.js';
import { Water } from './water.js';

const P = new URLSearchParams(location.search), num = (v) => (v === '' || isNaN(v) ? v : +v), t0 = performance.now(), T = {};
export const TIERS = {
  high: { scale: 1, detail: 1, shadow: 4096, taps: 12, pcss: 0, ao: 12, bloom: 1, dof: 24, fog: 1, aa: 'msaa4', reflect: 2, reflectEvery: 1, lambert: 0, env: 1, lamps: 1 },
  medium: { scale: 1, detail: 1, shadow: 2048, taps: 5, pcss: 0, ao: 8, bloom: 1, dof: 12, fog: 1, aa: 'fxaa', reflect: 4, reflectEvery: 2, lambert: 0, env: 1, lamps: 1 },
  phone: { scale: .8, detail: 0, shadow: 2048, taps: 5, pcss: 0, ao: 0, bloom: 1, dof: 0, fog: 1, aa: 'fxaa', reflect: 4, reflectEvery: 3, lambert: 1, env: 0, lamps: 1 },
};
const Q = { ...TIERS[P.get('tier') ?? 'high'], residents: 1, count: 200, sunCache: 1, aoFull: 0, naive: 0, water: 1, merged: 1, detailTex: 1, bakedAO: 1 }; for (const [k, v] of P) if (k in Q) Q[k] = num(v);

const canvas = document.getElementById('c'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', depth: false, stencil: false }); renderer.autoClear = false; renderer.info.autoReset = false; const gl = renderer.getContext();
if (P.has('nonce')) setNonce(P.get('nonce')); // makes shader text unique, so load tests hit a cold driver cache
const v = (value) => ({ value }), lin = (h) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
const U = { boneTex: v(bakeAnimation()), uTime: v(0), detailTex: v(detailArray()), lampTex: v(), night: v(0), blockerMap: v(), blockerScale: v(1), sunDir: v(new THREE.Vector3()), palette: v(['#e3b08a', '#8a5a3c', '#b5462f', '#34598a', '#d8c79a', '#4d6b3c', '#6a4a35', '#30343c'].map(lin)) }; T.textures = performance.now() - t0;
let t = performance.now(); const town = buildTown({ detail: !!Q.detail }); T.geometry = performance.now() - t; U.lampTex.value = lampTexture(town.lamps);
t = performance.now(); if (Q.bakedAO) T.aoBake = bakeVertexAO(renderer, town.geometries, Q.detail ? 64 : 48); T.aoBakeMs = performance.now() - t;

const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true; const hemi = new THREE.HemisphereLight(0xbfd4ee, 0x6b5a45, 1.1); scene.add(hemi);
{ const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const y = g.attributes.position.getY(i) / 50; const k = y > 0 ? [.75 - y * .45, .85 - y * .3, 1.] : [.3, .26, .2]; c.set(k, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); const pm = new THREE.PMREMGenerator(renderer); scene.userData.env = pm.fromScene(s).texture; pm.dispose(); }
const people = new Residents(Q.count, Q.detail ? 0 : 1), sun = new CachedSun(renderer, scene, town.geometries, people.geometry, U, Q.shadow), water = new Water(U, heightTexture()), pipe = new Pipeline(renderer, Q);
const camera = new THREE.PerspectiveCamera(30, 1, 4, 600), staticMeshes = town.geometries.map((g) => new THREE.Mesh(g)), crowd = new THREE.Mesh(people.geometry); crowd.frustumCulled = false; scene.add(...staticMeshes, crowd, water.mesh); for (const m of [...staticMeshes, crowd]) m.receiveShadow = true;
let naive = null, parts = null, mats = {};
function materials() { // variants are compiled once and cached
  const D = { SHADOW_TAPS: Q.taps }; if (Q.pcss) D.PCSS = `${(Q.shadow / 192 * .55).toFixed(1)}`; if (!Q.detailTex) D.NO_DETAIL = 1; if (!Q.lamps) D.NO_LAMPS = 1; const make = (kind, clip) => mats[[kind, clip, Q.lambert, JSON.stringify(D)]] ??= surface(kind, U, { lambert: !!Q.lambert, defines: clip ? { ...D, SHADOW_TAPS: 1, NO_DETAIL: 1, CLIP_WATER: 1 } : D });
  return { s: make('static'), r: make('resident'), sc: make('static', 1), rc: make('resident', 1), plain: make('plain') };
}
function apply() { // push Q into the scene
  scene.environment = Q.env ? scene.userData.env : null; scene.environmentIntensity = .75 * (1 - U.night.value * .9); hemi.intensity = (Q.env ? .15 : 1.7) * (1 - U.night.value * .88); sun.light.castShadow = !!Q.shadow; crowd.visible = !!Q.residents && !Q.naive; water.mesh.visible = !!Q.water;
  if (Q.naive && !naive) { naive = naiveResidents(people, mats.nm ??= materials().plain); scene.add(naive.group); } if (naive) naive.group.visible = !!Q.naive;
  if (!Q.merged && !parts) parts = splitForBaseline(); if (parts) parts.visible = !Q.merged; staticMeshes.forEach((m) => { m.visible = !!Q.merged; });
  if (!!water.mat.defines.REFLECT !== !!Q.reflect) { if (Q.reflect) water.mat.defines.REFLECT = 1; else delete water.mat.defines.REFLECT; water.mat.needsUpdate = true; }
}
function splitForBaseline() { // same triangles cut into ~2,400 meshes, standing in for one mesh per building part
  const g = new THREE.Group(), m = materials().s; for (const G of town.geometries) { const n = G.index.count, step = Math.ceil(n / 150 / 3) * 3; for (let i = 0; i < n; i += step) { const s = new THREE.BufferGeometry(); for (const k in G.attributes) s.setAttribute(k, G.attributes[k]); s.setIndex(new THREE.BufferAttribute(G.index.array.slice(i, i + step), 1)); s.boundingSphere = G.boundingSphere; const x = new THREE.Mesh(s, m); x.receiveShadow = true; g.add(x); } } scene.add(g); return g;
}
const VIEWS = { overview: [[62, 74, 118], [2, 8, -4]], street: [[8, 24, 46], [-6, 6, -4]], people: [[-22, 5, 45], [-30, 1.8, 31]] };
export function setView(n) { const [p, l] = VIEWS[n]; camera.position.set(...p); camera.lookAt(...l); camera.updateMatrixWorld(); pipe.U.lens.value.x = Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) * (n === 'street' ? .8 : 1); pipe.U.lens.value.z = n === 'street' ? 9 : 6; }
function setTime(h) { const a = (h - 6) / 12 * Math.PI, d = new THREE.Vector3(Math.cos(a) * .8, Math.max(.12, Math.sin(a) * .9), .45).normalize(), n = h < 6 || h > 18.5 ? 1 : 0; U.night.value = n; U.sunDir.value.copy(d); pipe.U.sunDir.value.copy(d); sun.light.intensity = n ? .25 : 3.4; sun.light.color.set(n ? 0x8fa8ff : h > 16 || h < 8 ? 0xffc890 : 0xfff0dc); sun.setSun(d); pipe.U.fogCol.value.set(...(n ? [.012, .02, .045] : h > 16 ? [.75, .62, .5] : [.6, .7, .8])); pipe.U.sunCol.value.set(...(n ? [0, 0, 0] : [.5, .3, .14])); }
let time = 0, frame = 0;
function draw(dt) {
  time += dt; U.uTime.value = time; if (Q.residents || Q.naive) people.update(dt); if (Q.naive) naive?.update(time); apply(); renderer.info.reset();
  const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio) * Q.scale, w = Math.round(cw * dpr), h = Math.round(ch * dpr); if (canvas.width !== w || canvas.height !== h) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 46 : 30; camera.updateProjectionMatrix(); }
  if (Q.shadow) sun.render({ cache: !!Q.sunCache, residents: !!Q.residents }); const M = materials(), set = (s, r) => { for (const m of staticMeshes) m.material = s; crowd.material = r; };
  if (Q.reflect && Q.water && frame % Q.reflectEvery === 0) { set(M.sc, M.rc); water.reflect(renderer, scene, camera, w / Q.reflect | 0, h / Q.reflect | 0); } set(M.s, M.r); renderer.setClearColor(0x9fb4c8, 1); pipe.render(scene, camera, w, h); frame++;
}
// Issue every shader compile at once and yield until the driver's threads finish, so the page stays responsive while loading.
async function warm() {
  apply(); const M = materials(), cw = innerWidth * Math.min(2, devicePixelRatio) * Q.scale | 0, ch = innerHeight * Math.min(2, devicePixelRatio) * Q.scale | 0, set = (s, r) => { for (const m of staticMeshes) m.material = s; crowd.material = r; }, jobs = [];
  pipe.prepare(cw, ch); renderer.setRenderTarget(pipe.main); // output colour space is part of the program key, so compile against the real target
  if (Q.reflect) { set(M.sc, M.rc); jobs.push(renderer.compileAsync(scene, camera)); } set(M.s, M.r); jobs.push(renderer.compileAsync(scene, camera)); jobs.push(...pipe.warm()); if (Q.shadow) { renderer.setRenderTarget(sun.liveRT); jobs.push(renderer.compileAsync(sun.staticScene, camera), renderer.compileAsync(sun.dynScene, camera)); }
  renderer.setRenderTarget(null); await Promise.all(jobs);
}
const px = new Uint8Array(4), sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderer.resetState(); };
// Cost of a change = median over rounds of (variant - base), alternating, each round drawing n frames back to back then waiting for the GPU.
export async function bench(variants, { n = 24, rounds = 7 } = {}) {
  const base = { ...Q }, run = (o, c) => { Object.assign(Q, base, o); draw(1 / 60); sync(); const a = performance.now(); let js = 0; for (let i = 0; i < c; i++) { const b = performance.now(); draw(1 / 60); js += performance.now() - b; } sync(); return [(performance.now() - a) / c, js / c]; }, med = (a) => a.sort((x, y) => x - y)[a.length >> 1], out = {};
  paused = true; for (const o of [{}, ...Object.values(variants)]) { run(o, 3); await new Promise((r) => setTimeout(r, 30)); }
  const rec = {}, all = []; for (let k = 0; k < rounds; k++) for (const [name, o] of Object.entries(variants)) { const b = run({}, n), x = run(o, n); all.push(b); (rec[name] ??= []).push([x[0] - b[0], x[0], x[1] - b[1]]); await new Promise((r) => setTimeout(r, 0)); }
  out.base = { ms: +med(all.map((a) => a[0])).toFixed(2), js: +med(all.map((a) => a[1])).toFixed(2) }; for (const k in rec) { const d = rec[k].map((a) => a[0]).sort((a, b) => a - b); out[k] = { d: +med(d).toFixed(2), lo: +d[1].toFixed(2), hi: +d[d.length - 2].toFixed(2), dJs: +med(rec[k].map((a) => a[2])).toFixed(2) }; } Object.assign(Q, base); paused = false; return out;
}
let paused = false, last = performance.now(); window.lab = { Q, TIERS, bench, setView, setTime, draw, sync, renderer, pipe, sun, people, town, T, CLIPS };
setView(P.get('view') ?? 'overview'); setTime(+(P.get('time') ?? 15)); pipe.U.debug.value = +(P.get('debug') ?? 0); t = performance.now(); if (P.get('warm') !== '0') { await warm(); T.warmMs = performance.now() - t; } t = performance.now(); draw(0); sync(); T.firstFrame = performance.now() - t; T.total = performance.now() - t0;
T.info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildings: town.placed, residentVerts: people.geometry.attributes.position.count, staticTris: town.geometries.reduce((a, g) => a + g.index.count / 3, 0) };
const hud = document.getElementById('hud'); if (P.get('hud') === '0') hud.remove(); let acc = 0, cnt = 0;
requestAnimationFrame(function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (paused) return; draw(dt); acc += dt; if (++cnt === 60) { hud.textContent = `${(1000 * acc / 60).toFixed(1)} ms  ${renderer.info.render.calls} calls  ${(renderer.info.render.triangles / 1e6).toFixed(2)} M tris`; acc = cnt = 0; } if (frame > 4) window.__ready = true; });
