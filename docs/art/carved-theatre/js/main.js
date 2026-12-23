import * as THREE from 'three';
import { Builder } from './builder.js';
import { makeTextures } from './textures.js';
import { U, townMaterial, depthMaterial } from './material.js';
import { Volume } from './volume.js';
import { buildTown } from './town.js';
import { buildStage, makeBeams, makePlate, makeSea, makeSky, drapes, apron, smoke } from './stage.js';
import { cast, animate } from './people.js';
import { Rig } from './rig.js';
import { Post } from './post.js';
import { swell } from './layout.js';
import { startLaw } from './ui.js';

const Q = new URLSearchParams(location.search), phone = Q.get('q') === 'phone' || (!Q.get('q') && (Math.min(innerWidth, innerHeight) < 600));
const T = phone ? { name: 'phone', tex: 512, shadow: 2048, vox: 0.52, dirs: 30, msaa: 4, ao: 0, dof: 30, dpr: 1.5, taps: 8, detail: 0 } : Q.get('q') === 'medium' ? { name: 'medium', tex: 1024, shadow: 3072, vox: 0.42, dirs: 40, msaa: 4, ao: 6, dof: 28, dpr: 1.25, taps: 10, detail: 0 } : { name: 'high', tex: 1024, shadow: 4096, vox: 0.36, dirs: 56, msaa: 4, ao: 9, dof: 40, dpr: 1.5, taps: 20, detail: 1 };
if (Q.has('noao')) T.ao = 0; for (const k of ['msaa', 'dof', 'taps', 'shadow', 'aniso', 'f11']) if (Q.has(k)) T[k] = Number(Q.get(k)); const canvas = document.getElementById('stage'), stats = window.__stats = { tier: T.name, times: {} }; const tick = (n, t0) => { stats.times[n] = Math.round(performance.now() - t0); };
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.setClearColor(0x050304, 1);
const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true; const cam = new THREE.PerspectiveCamera(30, 1.6, 4, 170); const V3 = (x, y, z) => new THREE.Vector3(x, y, z), C = (r, g, b) => new THREE.Color(r, g, b);

// ---- lighting plots
const DAY = { keyDir: V3(-0.78, 0.51, 0.37).normalize(), keyCol: C(4.05, 3.18, 2.26), rimDir: V3(0.55, 0.42, -0.72).normalize(), rimCol: C(0.20, 0.34, 0.48), top: C(0.34, 0.64, 1.0), hor: C(0.62, 0.68, 0.72), front: C(0.80, 0.56, 0.42), low: C(0.10, 0.16, 0.17), sky: C(0.34, 0.46, 0.52), floor: C(0.16, 0.10, 0.07), foot: C(0.35, 0.2, 0.08), pool: [3, 0, 36, 0.20], exp: 0.95, win: 0.0, fog: [0.36, 0.38, 0.35, 80], lamps: false };
const NIGHT = { keyDir: V3(0.52, 0.52, -0.34).normalize(), keyCol: C(0.27, 0.50, 0.92), rimDir: V3(-0.75, 0.42, 0.25).normalize(), rimCol: C(0.05, 0.12, 0.24), top: C(0.028, 0.065, 0.16), hor: C(0.03, 0.06, 0.12), front: C(0.045, 0.035, 0.05), low: C(0.004, 0.012, 0.02), sky: C(0.03, 0.06, 0.13), floor: C(0.025, 0.014, 0.012), foot: C(0.30, 0.14, 0.05), pool: [2, 0, 40, 0.3], exp: 1.12, win: 1, fog: [0.030, 0.055, 0.095, 72], lamps: true };

async function boot() {
  const t00 = performance.now(); let t0 = performance.now(); const bar = document.getElementById('load'); const breathe = () => new Promise((r) => setTimeout(r)); await breathe();
  Object.assign(U, {}); const tx = makeTextures(renderer, T.tex, T.aniso ?? 4); U.tA.value = tx.tA; U.tN.value = tx.tN; tick('textures', t0); await breathe(); t0 = performance.now();
  const town = buildTown(T), sb = town.b; tick('town', t0); t0 = performance.now(); const front = new Builder(3); apron(front); drapes(front); const db = new Builder(11, 1 << 18), rig = new Rig(8); const M = buildStage(db, rig, T.detail), people = cast(db, rig), puffs = smoke(db, rig, town.chims); db.bone = 0;
  // crier's box
  sb.at(14.4, 1.55, 7.0, 0.1, () => { sb.raw(0xb0804c); sb.box(0.95, 0.4, 0.8, { b: 0.02 }); sb.walnut(); for (const y of [0.02, 0.32]) sb.at(0, y, 0.41, () => sb.box(0.98, 0.07, 0.03, { b: 0.01 })); }); tick('people+stage', t0); await breathe(); t0 = performance.now();
  const vol = new Volume(V3(-27.5, -0.6, -22), V3(29, 21, 21.5), T.vox); vol.splat(sb); tick('voxels', t0); t0 = performance.now();
  U.uVolMin.value.copy(vol.min); U.uVolSize.value.copy(vol.size); U.uVox.value = T.vox; stats.lamps = sb.lamps.length; stats.vol = vol.n; const st = await vol.bake(renderer, [DAY, NIGHT], [...front.lamps, ...sb.lamps], T.dirs); U.tVA0.value = st[0][0]; U.tVB0.value = st[0][1]; U.tVA1.value = st[1][0]; U.tVB1.value = st[1][1]; tick('bake', t0); t0 = performance.now();
  U.tBones.value = rig.tex; const matS = townMaterial({ taps: T.taps }), matB = townMaterial({ taps: T.taps, bones: true }), dS = depthMaterial(), dB = depthMaterial({ bones: true });
  const mk = (g, m, d) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.userData = { m, d }; scene.add(o); return o; };
  const gS = sb.geometry(), gF = front.geometry(), gB = db.geometry(true); stats.tris = [sb.ni / 3, front.ni / 3, db.ni / 3].map(Math.round); stats.people = people.length; stats.bones = rig.nodes.length; const mS = mk(gS, matS, dS), mB = mk(gB, matB, dB), mF = mk(gF, matS, null); const sea = makeSea(T.detail), sky = makeSky(), beams = makeBeams(); scene.add(sea, sky, beams, await makePlate()); tick('upload', t0);

  // ---- shadow: static town is drawn once per light, moving wood each frame
  const SR = T.shadow; stats.shadow = SR; const mkS = () => { const s = new THREE.WebGLRenderTarget(SR, SR, { format: THREE.RedFormat, type: THREE.UnsignedByteType }); s.depthTexture = new THREE.DepthTexture(SR, SR, THREE.UnsignedIntType); s.depthTexture.minFilter = s.depthTexture.magFilter = THREE.NearestFilter; return s; }; const sh = mkS(); U.tShadow.value = sh.depthTexture; U.uShadowRes.value = SR;
  const sc = new THREE.OrthographicCamera(-33, 33, 33, -33, 1, 101), shS = new THREE.Scene(); const s1 = new THREE.Mesh(gS, dS), s2 = new THREE.Mesh(gB, dB); for (const s of [s1, s2]) { s.frustumCulled = false; s.matrixAutoUpdate = false; shS.add(s); } const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const base = mkS(), gl = renderer.getContext(); let baked = null; const fbo = (rt) => { let f = renderer.properties.get(rt).__webglFramebuffer; if (!f) { renderer.initRenderTarget(rt); f = renderer.properties.get(rt).__webglFramebuffer; } return f; };
  const drawShadow = (key) => { s1.visible = true; s2.visible = false; if (baked !== key) { renderer.setRenderTarget(base); renderer.clear(); renderer.render(shS, sc); baked = key; } renderer.setRenderTarget(sh); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo(base)); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo(sh)); gl.blitFramebuffer(0, 0, SR, SR, 0, 0, SR, SR, gl.DEPTH_BUFFER_BIT, gl.NEAREST); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.setRenderTarget(null); renderer.setRenderTarget(sh); s1.visible = false; s2.visible = true; renderer.autoClear = false; renderer.render(shS, sc); renderer.autoClear = true; };
  let lightKey = 'day'; const aim = (d) => { const c = V3(-0.5, 5, -2); sc.position.copy(c).addScaledVector(d, 50); sc.up.set(0, 1, 0); sc.lookAt(c); sc.updateMatrixWorld(); sc.updateProjectionMatrix(); U.uShadowMat.value.multiplyMatrices(bias, sc.projectionMatrix).multiply(sc.matrixWorldInverse); U.uKeyDir.value.copy(d); };

  // ---- time of day
  let mix = 0, goal = 0; const lc = (a, b, k, o) => o.copy(a).lerp(b, k), kc = new THREE.Color();
  const post = new Post(renderer, T);
  const plot = () => { const k = mix * mix * (3 - 2 * mix), P = k < 0.5 ? DAY : NIGHT, dim = Math.abs(k - 0.5) * 2; aim(P.keyDir); lightKey = k < 0.5 ? 'day' : 'night'; U.uKeyCol.value.copy(P.keyCol).multiplyScalar(Math.min(1, dim * 1.15)); U.uRimDir.value.copy(P.rimDir); U.uRimCol.value.copy(P.rimCol).multiplyScalar(dim); lc(DAY.sky, NIGHT.sky, k, U.uSky.value); lc(DAY.floor, NIGHT.floor, k, U.uFloor.value); lc(DAY.foot, NIGHT.foot, k, U.uFoot.value); U.uMix.value = k; U.uNight.value = k; U.uWin.value = THREE.MathUtils.smoothstep(k, 0.25, 0.8); const f = DAY.fog.map((v, i) => v + (NIGHT.fog[i] - v) * k); U.uFog.value.set(...f); U.uPool.value.set(...P.pool); post.S.uExp.value = DAY.exp + (NIGHT.exp - DAY.exp) * k; post.S.uMix.value = k; M.wheel.rotation.z = k * Math.PI; };
  U.uAmb.value = 0.37; U.uAmbN.value = 1.0;
  window.setTime = (t, now) => { goal = t === 'night' ? 1 : 0; if (now !== false && (now || !window.__ready || Q.has('snap'))) mix = goal; document.body.dataset.time = t; plot(); };
  // ---- camera
  const VIEWS = { wide: { t: V3(3.4, 5.6, -1.0), az: -0.11, el: 0.35, d: 70.5, fov: 30, ap: 0.42, dr: 0.05, focus: -1 }, close: { t: V3(15.3, 2.75, 6.6), az: -0.05, el: 0.23, d: 13.2, fov: 27, ap: 0.8, dr: 0.10, focus: 0.0 }, phone: { t: V3(7.4, 16.2, -3.0), az: -0.16, el: 0.38, d: 88, fov: 30, ap: 0.4, dr: 0.04, focus: -4 }, phoneClose: { t: V3(14.4, 3.35, 7.2), az: -0.08, el: 0.24, d: 17.5, fov: 27, ap: 1.0, dr: 0.08, focus: 0 } }; window.__views = VIEWS; let view = 'wide', cur = null, blend = 1, from = null;
  const vw = () => { const tall = innerWidth / innerHeight < 0.9; return VIEWS[tall ? (view === 'wide' ? 'phone' : 'phoneClose') : view]; };
  window.setView = (n, now) => { view = n === 'close' ? 'close' : 'wide'; document.body.dataset.view = view; if (now || !window.__ready || Q.has('snap')) blend = 1; else { from = { ...cur, t: cur.t.clone() }; blend = 0; } };
  const place = (t, dt) => { const w = vw(); blend = Math.min(1, blend + dt / 2.6); const e = blend * blend * blend * (blend * (blend * 6 - 15) + 10), g = (k) => from && blend < 1 ? from[k] + (w[k] - from[k]) * e : w[k]; const tt = from && blend < 1 ? from.t.clone().lerp(w.t, e) : w.t.clone(); cur = { t: tt, az: g('az'), el: g('el'), d: from && blend < 1 ? Math.exp(Math.log(from.d) + (Math.log(w.d) - Math.log(from.d)) * e) : w.d, fov: g('fov'), ap: g('ap'), dr: g('dr'), focus: g('focus') }; const az = cur.az + Math.sin(t * 0.07) * cur.dr, el = cur.el + Math.sin(t * 0.05 + 1) * cur.dr * 0.22, d = cur.d * (1 + Math.sin(t * 0.043) * 0.012); cam.position.set(tt.x + Math.sin(az) * Math.cos(el) * d, tt.y + Math.sin(el) * d, tt.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(tt); cam.fov = cur.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); post.S.uFocus.value = d + cur.focus; U.uFog.value.w = Math.max(78, d + 8); post.S.uAp.value = cur.ap; };
  // ---- size, with resolution that follows measured frame time
  let scale = 1; const resize = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, T.dpr) * scale; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * d), Math.round(h * d), false); cam.aspect = w / h; post.size(Math.round(w * d), Math.round(h * d)); stats.res = [Math.round(w * d), Math.round(h * d)]; stats.scale = scale; }; addEventListener('resize', resize); resize();

  if (Q.has('lab')) window.__lab = { matS, matB, THREE, renderer, post, sea, sky, beams, mS, mB, mF, s2, U, noShadow: false };
  // ---- every frame
  let last = performance.now(), T0 = Number(Q.get('t') ?? 20), acc = [], slow = 0; const step = (dt, t) => {
    animate(people, t, dt);
    M.boats.forEach((q, i) => { const c = Math.cos(q.ry), s = -Math.sin(q.ry), h = swell(q.x, q.z, t), a = swell(q.x + c, q.z + s, t) - swell(q.x - c, q.z - s, t), e = swell(q.x - s * 0.7, q.z + c * 0.7, t) - swell(q.x + s * 0.7, q.z - c * 0.7, t); q.o.position.y = h * 0.8 - 0.05; q.o.rotation.z = a * 0.28; q.o.rotation.x = -e * 0.22 + Math.sin(t * 0.7 + i) * 0.015; U.uBoats.value[i].set(q.x, q.z, q.ry, [7.6, 4, 3.4, 4, 3.8, 2.1, 2.1, 2.1, 2.1][i]); });
    M.waves.forEach((w) => { w.o.position.x = Math.sin(t * 0.32 + w.i * 2) * 1.3; w.o.position.y = w.y + Math.sin(t * 0.64 + w.i * 2 + 1) * 0.16; }); M.clouds.forEach((c) => { c.o.position.x = c.x + Math.sin(t * c.sp * 0.5 + c.ph) * 2.4; c.o.rotation.z = Math.sin(t * 0.5 + c.ph) * 0.012; }); M.far.position.x = -4 + Math.sin(t * 0.03) * 8; M.far.rotation.z = Math.sin(t * 0.9) * 0.04; M.mill.rotation.z = -t * 0.45; for (const g of M.gears) g.o.rotation.z = t * g.sp + g.ph;
    for (const g of M.gulls) { const a = t * g.sp + g.ph; g.o.position.set(g.cx + Math.cos(a) * g.R, g.y + Math.sin(a * 2) * 0.4, g.cz + Math.sin(a) * g.R * 0.7); g.o.rotation.y = -a + (g.sp > 0 ? 0 : Math.PI); g.o.rotation.z = g.sp > 0 ? 0.25 : -0.25; const f = Math.sin(t * 5 + g.ph) * 0.35 * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.6 + g.ph))); g.wl.rotation.z = f + 0.12; g.wr.rotation.z = -f - 0.12; }
    for (const p of puffs) { const u = (t * 0.09 + p.ph) % 1; p.o.position.set(p.p.x + u * u * 0.9 + Math.sin(t * 0.8 + p.s) * 0.06, p.p.y + u * 1.75, p.p.z); p.o.scale.setScalar(0.22 + 1.05 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62) * (1 - Math.max(0, u - 0.8) * 5)); p.o.rotation.y = p.s + t * 0.2; }
  };
  const draw = () => { if (!window.__lab?.noShadow) drawShadow(lightKey); renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, cam); post.render(cam); };
  if (window.__lab) window.__lab.time = (n = 24) => { const px = new Uint8Array(4), d = []; for (let i = 0; i < n; i++) { const t = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); d.push(performance.now() - t); } d.sort((a, b) => a - b); return d[0].toFixed(1) + '/' + d[n >> 2].toFixed(1); };
  const frame = (now) => { const raw = now - last; last = now; const dt = Math.min(0.05, raw / 1000); T0 += dt; if (mix !== goal) { mix += Math.sign(goal - mix) * dt / 3.2; if (Math.abs(mix - goal) < 0.012 || (goal - mix) * (goal ? 1 : -1) < 0) mix = goal; plot(); }
    step(dt, T0); rig.sync(); U.uTime.value = T0; post.S.uTime.value = T0; place(T0, dt); renderer.info.reset(); draw(); stats.calls = renderer.info.render.calls; stats.drawn = renderer.info.render.triangles;
    if (!Q.has('fixed') && document.visibilityState === 'visible' && window.__ready) { acc.push(raw); if (acc.length >= 90) { acc.sort((a, b) => a - b); const m = acc[45]; acc = []; slow = m > 21 && m < 200 ? slow + 1 : 0; if (slow >= 2 && scale > 0.62) { scale = Math.max(0.6, scale * 0.86); slow = 0; resize(); } } }
    requestAnimationFrame(frame); };
  window.setTime(Q.get('time') ?? 'day', true); window.setView(Q.get('view') ?? 'wide', true); step(0.016, T0); frame(performance.now()); stats.bootMs = Math.round(performance.now() - t00); bar.classList.add(Q.has('snap') ? 'gone' : 'up'); startLaw(); setTimeout(() => { window.__ready = true; }, Q.has('snap') ? 60 : 1500);
}
boot().catch((e) => { console.error(e); document.getElementById('load').textContent = 'The stage machinery has jammed: ' + e.message; });
