import * as THREE from 'three';
import { Geo, M, rng, lerp, smooth } from './geo.js';
import * as T from './terrain.js';
import { buildTown } from './town.js';
import { buildPeople } from './people.js';
import { windmillSails } from './buildings.js';
import * as P from './props.js';
import * as S from './shaders.js';

const Q = new URLSearchParams(location.search), canvas = document.getElementById('view');
const phone = Q.has('phone') || Math.min(innerWidth, innerHeight) < 500, tier = Q.get('tier') ?? (phone ? 'phone' : 'high');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.info.autoReset = false;
const gl = renderer.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');

const F = window.__flags = { aa: tier === 'phone' ? 4 : 2 }; // switches for measuring what each pass costs
// ---- the world
const stat = new THREE.Scene(), dyn = new THREE.Scene(), town = buildTown();
for (const s of [stat, dyn]) s.matrixWorldAutoUpdate = true;
const U = { uTime: { value: 0 }, uNight: { value: 0 }, uPx: { value: 1 }, uSoft: { value: .00055 }, uClose: { value: 0 }, uShM: { value: new THREE.Matrix4() }, uShS: { value: null }, uShD: { value: null }, uVol: { value: null }, uVolMin: { value: new THREE.Vector3(-64, -1, -70) }, uVolSize: { value: new THREE.Vector3(128, 37, 110) }, uSun: { value: new THREE.Vector3() }, uBones: { value: null }, uNoise: { value: null } };
{ const n = 256, a = new Uint8Array(n * n), h = new Float32Array(64 * 64), r = rng(5); for (let i = 0; i < h.length; i++) h[i] = r(); // value noise, 64 cells a side, wraps
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / 4, y = j / 4, X = x | 0, Y = y | 0, f = smooth(0, 1, x - X), g = smooth(0, 1, y - Y), q = (p, s) => h[(s & 63) * 64 + (p & 63)]; a[j * n + i] = 255 * lerp(lerp(q(X, Y), q(X + 1, Y), f), lerp(q(X, Y + 1), q(X + 1, Y + 1), f), g); }
  const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uNoise.value = t; }
const mk = (defines, frag = S.worldFrag, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.worldVert, fragmentShader: frag, uniforms: U, defines, ...o });
const pair = (d) => ({ main: mk(d), depth: mk(d, S.depthFrag, { side: THREE.DoubleSide, colorWrite: false }) });
const matS = pair({}), matP = pair({ PEOPLE: 1 }), matF = pair({ FLUTTER: 1 }), matL = pair({ LEAFY: 1 }); matL.depth = matS.depth;
const mesh = (geo, m, scene) => { const o = new THREE.Mesh(geo, m.main); o.userData.m = m; o.frustumCulled = false; scene.add(o); return o; };
mesh(T.buildGround().build(), matS, stat); mesh(town.geo.build(), matS, stat); mesh(town.leaf.build(), matL, stat);

const sail = new Geo(); windmillSails(sail); const mill = mesh(sail.build(), matS, dyn); mill.position.set(town.mill.x - .2, town.mill.y, town.mill.z + 3.1); mill.scale.setScalar(1.45);
const boats = []; const boat = (f, x, z, ry, L, o = {}) => { const g = new Geo(); g.id = (boats.length * 31) % 200; f(g); const m = mesh(o.geo ?? g.build(), matS, dyn); m.position.set(x, 0, z); m.rotation.order = 'YXZ'; m.rotation.y = ry; m.userData.boat = 1; boats.push({ m, x, z, ry, L, s: boats.length * 1.7, ...o }); return m; };
const shipLights = [];
const ship = boat((g) => P.tallShip(g, shipLights), -22.5, 21.5, -1.74, 9.8, { heavy: 1 });
boat((g) => P.lugger(g, '#5f8790', '#c97a55', true), 4.0, 20.5, -2.2, 3.9); boat((g) => P.lugger(g, '#b25a43', '#e2c58c', false), 11.9, 15.5, .06, 3.9); boat((g) => P.lugger(g, '#7f9160', '#efe0bf', true), 27.5, 19.5, 2.5, 3.9);
boat((g) => P.rowboat(g, '#c99c60'), -5.3, 13.6, .1, 1.9); boat((g) => P.rowboat(g, '#6f9196'), -5.2, 18.2, -.12, 1.9); boat((g) => P.rowboat(g, '#b86a50'), 2.6, 13.0, 1.4, 1.9); boat((g) => P.rowboat(g, '#dcc08a'), 20.6, 13.6, 1.0, 1.9);
const flag = (x, y, z, L, H, a, b, parent = dyn) => { const g = new Geo(); g.id = 77; P.pennant(g, L, H, a, b); const m = mesh(g.build(), matF, parent); m.position.set(x, y, z); return m; };
flag(0, 17.2, -2.1, 3.4, .62, '#b7483f', '#f3e6c8', ship); flag(0, 15.3, 4.1, 2.2, .5, '#4f7683', '#f3e6c8', ship); flag(T.LIGHT.x, 15.9, T.LIGHT.z, 1.7, .8, '#b7483f', '#f3e6c8'); { const f = flag(T.PLAZA.x, T.PLAZA.y + 18.7, -49.2, 3, 1.5, '#b7483f', '#e2b758'); f.scale.setScalar(.95); }
const gull = new Geo(); gull.angle = 255; for (const s of [-1, 1]) { gull.next(); gull.sheet((a, b) => [s * a * .62, .05 * Math.sin(a * 3), (b - .5) * .24 * (1 - a * .75) - a * a * .14], 4, 1, '#fbf6e8', M.PLAIN, .6, .2); } for (let i = 0; i < gull.pos.length / 3; i++) gull.aux[i * 4 + 3] = 200; gull.next(); gull.loft([{ y: -.26, rx: .01 }, { y: -.1, rx: .07 }, { y: .1, rx: .07 }, { y: .26, rx: .015 }], 6, '#fbf6e8'); { const n = gull.pos.length / 3; for (let i = n - 28 - 14; i < n; i++) if (gull.aux[i * 4 + 3] === 0) { const y = gull.pos[i * 3 + 1]; gull.pos[i * 3 + 1] = gull.pos[i * 3 + 2]; gull.pos[i * 3 + 2] = y; } }
const ratG = new Geo(); P.rat(ratG); const rg = ratG.build(), my = T.MARKET.y, rats = [[-1.2, -11.2, 5.2, -11.0], [6.2, -9.4, 2.2, -10.3], [-4.8, -12.6, -3.2, -9.4], [8.4, -12.4, 5.9, -10.9], [2.4, -14.9, 5.6, -14.1], [-2.6, -8.7, 3.4, -9.1]].map(([a, b, c, d], i) => { const m = mesh(rg, matS, dyn); m.scale.setScalar(1.15); return { m, a, b, c, d, s: i * 1.37 }; }); // the reason for the law
const gg = gull.build(), gulls = Array.from({ length: 11 }, (_, i) => { const m = mesh(gg, matF, dyn); m.scale.setScalar(1.25); return { m, r: 5 + i * 1.7, h: 9 + (i * 5.3) % 9, s: i * 1.9, cx: [-20, 6, 26][i % 3], cz: [20, 12, 16][i % 3] }; });

const folk = buildPeople(town); U.uBones.value = folk.tex; const nearFolk = folk.near.map((g) => mesh(g, matP, dyn)), farFolk = folk.far.map((g) => mesh(g, matP, dyn)); const showFolk = (close) => { nearFolk.forEach((m) => { m.visible = close; }); farFolk.forEach((m) => { m.visible = !close; }); };
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.seaVert, fragmentShader: S.seaFrag })); sea.frustumCulled = false; const seaScene = new THREE.Scene(); seaScene.add(sea);

// ---- full-screen helper
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsTri = new THREE.BufferGeometry(); fsTri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsMesh = new THREE.Mesh(fsTri), fsScene = new THREE.Scene(); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const fsMat = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.fsVert, fragmentShader: frag, uniforms: { uNoise: U.uNoise, ...uniforms }, depthTest: false, depthWrite: false });
const blit = (mat, target, layer = 0) => { fsMesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(fsScene, fsCam); };

// ---- baked sky and lamplight
const lights = [...town.lights]; ship.updateMatrixWorld(true); for (const l of shipLights) { const v = new THREE.Vector3(l.x, l.y, l.z).applyMatrix4(ship.matrixWorld); lights.push({ ...l, x: v.x, y: v.y, z: v.z }); }
(function bake() {
  const n = tier === 'phone' ? 512 : 1024, hrt = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), mn = U.uVolMin.value, sz = U.uVolSize.value;
  const cam = new THREE.OrthographicCamera(-sz.x / 2, sz.x / 2, sz.z / 2, -sz.z / 2, 1, 120); cam.position.set(mn.x + sz.x / 2, 80, mn.z + sz.z / 2); cam.up.set(0, 0, 1); cam.lookAt(cam.position.x, 0, cam.position.z);
  // looking down with +z up puts +x on the left, so mirror it back
  cam.left = sz.x / 2; cam.right = -sz.x / 2; cam.updateProjectionMatrix(); const hm = mk({}, S.heightFrag, { side: THREE.DoubleSide });
  renderer.setRenderTarget(hrt); renderer.setClearColor(0x000000, 1); renderer.clear(); stat.overrideMaterial = hm; renderer.render(stat, cam); stat.overrideMaterial = null;
  const L = new Float32Array(lights.length * 8); lights.forEach((l, i) => { L.set([l.x, l.y, l.z, l.p], i * 4); L.set([l.r, 0, 0, 0], (lights.length + i) * 4); }); const lt = new THREE.DataTexture(L, lights.length, 2, THREE.RGBAFormat, THREE.FloatType); lt.needsUpdate = true;
  const d = tier === 'phone' ? [128, 34, 108] : [208, 54, 176], vol = new THREE.WebGL3DRenderTarget(d[0], d[1] === 0 ? 1 : d[2], d[1], { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const m = fsMat(S.volFrag, { uH: { value: hrt.texture }, uL: { value: lt }, uN: { value: lights.length }, uY: { value: 0 }, uVolMin: U.uVolMin, uVolSize: U.uVolSize });
  for (let k = 0; k < d[1]; k++) { m.uniforms.uY.value = mn.y + (k + .5) / d[1] * sz.y; blit(m, vol, k); }
  U.uVol.value = vol.texture; hrt.dispose();
})();

// ---- light and shadow
const shadowCam = new THREE.OrthographicCamera(-66, 66, 48, -48, 1, 260);
const shadowRT = (n) => { const t = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: t, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); };
const shS = shadowRT(tier === 'phone' ? 2048 : 4096), shD = shadowRT(tier === 'phone' ? 1024 : 2048); U.uShS.value = shS.depthTexture; U.uShD.value = shD.depthTexture;
const swap = (scene, key) => scene.traverse((o) => { if (o.userData.m) o.material = o.userData.m[key]; });
function castShadows(scene, rt) { swap(scene, 'depth'); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, shadowCam); swap(scene, 'main'); }
const SUN = new THREE.Vector3(-.80, .66, .36).normalize(), MOON = new THREE.Vector3(.52, .62, -.42).normalize(); let sunIs = null;
function setSun(which) { if (sunIs === which) return; sunIs = which; const d = which === 'day' ? SUN : MOON; U.uSun.value.copy(d); shadowCam.position.set(0, 0, -12).addScaledVector(d, 120); shadowCam.up.set(0, 1, 0); shadowCam.lookAt(0, 2, -12); shadowCam.updateMatrixWorld(); U.uShM.value.multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse); castShadows(stat, shS); }

// ---- the sheet: paper, coast lines, lettering
const paper = new THREE.WebGLRenderTarget(1024, 1024, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); blit(fsMat(S.paperFrag, {}), paper);
const cf = T.coastField(town.extraLand), half = new Uint16Array(cf.data.length); for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(cf.data[i]);
const coast = new THREE.DataTexture(half, cf.w, cf.h, THREE.RedFormat, THREE.HalfFloatType); coast.minFilter = coast.magFilter = THREE.LinearFilter; coast.needsUpdate = true;
const LET = { x: -70, z: 11, w: 140, h: 46 };
const letter = (() => { // drawn in our own lettering: r = ink, g = clear the waves behind it
  const c = document.createElement('canvas'), k = tier === 'phone' ? 12 : 22; c.width = LET.w * k; c.height = LET.h * k; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.translate(-LET.x, -LET.z);
  const face = '"Big Caslon","Hoefler Text",Baskerville,"Palatino Linotype",Palatino,Georgia,serif';
  const arc = (str, cx, cz, R, size, gap, a0) => { x.save(); x.font = `italic ${size}px ${face}`; x.textAlign = 'center'; const w = [...str].map((ch) => x.measureText(ch).width + gap), tot = w.reduce((a, b) => a + b); let a = a0 - tot / 2 / R; [...str].forEach((ch, i) => { a += w[i] / 2 / R; x.save(); x.translate(cx + Math.sin(a) * R, cz + Math.cos(a) * R); x.rotate(-a); x.scale(1, 1.25); for (const m of ['g', 'r']) { x.globalCompositeOperation = 'lighter'; x.fillStyle = x.strokeStyle = m === 'g' ? '#0f0' : '#f00'; x.lineWidth = m === 'g' ? .5 : .02; if (m === 'g') x.strokeText(ch, 0, 0); x.fillText(ch, 0, 0); } x.restore(); a += w[i] / 2 / R; }); x.restore(); };
  arc('The Harbour', 2, -30, 61, 3.2, 1.0, .10);
  const rose = (cx, cz, R) => { x.save(); x.translate(cx, cz); x.globalCompositeOperation = 'lighter'; x.fillStyle = '#0f0'; x.beginPath(); x.arc(0, 0, R * 1.02, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = '#f00'; x.lineWidth = .07; for (const q of [.98, .9, .52, .47]) { x.beginPath(); x.arc(0, 0, R * q, 0, 7); x.stroke(); } for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; x.beginPath(); x.moveTo(Math.sin(a) * R * .9, Math.cos(a) * R * .9); x.lineTo(Math.sin(a) * R * .98, Math.cos(a) * R * .98); x.stroke(); }
    for (const [n, off, len, wd] of [[8, Math.PI / 8, .62, .09], [4, Math.PI / 4, .8, .13], [4, 0, 1.06, .17]]) for (let i = 0; i < n; i++) { const a = off + i * 2 * Math.PI / n; x.save(); x.rotate(a); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#0f0'; x.beginPath(); x.moveTo(0, -R * len); x.lineTo(R * wd, -R * wd); x.lineTo(0, 0); x.lineTo(-R * wd, -R * wd); x.fill(); x.fillStyle = '#ff0'; x.beginPath(); x.moveTo(0, -R * len); x.lineTo(R * wd, -R * wd); x.lineTo(0, 0); x.fill(); x.strokeStyle = '#ff0'; x.lineWidth = .05; x.beginPath(); x.moveTo(0, -R * len); x.lineTo(-R * wd, -R * wd); x.lineTo(0, 0); x.stroke(); x.restore(); }
    x.restore(); };
  rose(51, 25, 6); x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,0,0,.42)'; x.lineWidth = .05; for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; x.beginPath(); x.moveTo(51 + Math.sin(a) * 6.8, 25 + Math.cos(a) * 6.8); x.lineTo(51 + Math.sin(a) * 160, 25 + Math.cos(a) * 160); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; })();

// ---- render targets that follow the window
let W = 0, H = 0, G, B; const smokeMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: S.smokeVert, fragmentShader: S.smokeFrag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tDat: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: U.uTime, uNight: U.uNight, uPx: U.uPx, uNoise: U.uNoise, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() } } });
const sg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 10)); sg.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(town.smoke.flatMap((s, i) => [s.x, s.y - .2, s.z, (i * .618) % 1])), 4)); sg.instanceCount = town.smoke.length; const smokeScene = new THREE.Scene(), sm = new THREE.Mesh(sg, smokeMat); sm.frustumCulled = false; smokeScene.add(sm);
const glowMat = (v, f) => { const m = smokeMat.clone(); m.vertexShader = v; m.fragmentShader = f; m.uniforms = smokeMat.uniforms; return m; }, glowScene = new THREE.Scene();
{ const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(lights.filter((l) => l.p < 2).flatMap((l) => [l.x, l.y, l.z, 1.0 + l.p * .55])), 4)); g.instanceCount = lights.filter((l) => l.p < 2).length; const m = new THREE.Mesh(g, glowMat(S.haloVert, S.haloFrag)); m.frustumCulled = false; glowScene.add(m); }
const beam = new THREE.Mesh((() => { const g = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (const s of [1, -1]) { const b = p.length / 3; for (const [a, d] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(a * (.35 + d * 5.2), d * 1.2, s * (.8 + d * 62)); u.push((a + 1) / 2, d); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; })(), glowMat(S.beamVert, S.beamFrag)); beam.position.set(T.LIGHT.x, 12.6, T.LIGHT.z); beam.frustumCulled = false; glowScene.add(beam);
const C = { ...U, tCol: { value: null }, tDat: { value: null }, tAux: { value: null }, tPaper: { value: paper.texture }, tCoast: { value: coast }, tLetter: { value: letter }, tBloom: { value: null }, uRes: { value: new THREE.Vector2() }, uCss: { value: new THREE.Vector2() }, uCoast: { value: new THREE.Vector4(cf.x0, cf.z0, cf.w * cf.s, cf.h * cf.s) }, uLetter: { value: new THREE.Vector4(LET.x, LET.z, LET.w, LET.h) }, uVP: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uBoats: { value: boats.map(() => new THREE.Vector4()) }, uFrame: { value: 10 } };
const comp = fsMat(S.compFrag, C), bright = fsMat(S.brightFrag, { tCol: C.tCol, tAux: C.tAux }), blur = fsMat(S.blurFrag, { tA: { value: null }, uD: { value: new THREE.Vector2() } }), add = fsMat(S.addFrag, { tA: { value: null }, tB: { value: null }, tC: { value: null } });
const camera = new THREE.PerspectiveCamera(26, 1, 2, 400);
let budget = 1, slow = [], settled = 0; // the budget only ever shrinks, and only if real frames are late
function pace(ms) {
  if (F.fixed || document.hidden || ms > 120 || ++settled < 40) return; slow.push(ms); if (slow.length < 50) return;
  const mid = slow.sort((a, b) => a - b)[30]; slow = []; if (mid > 19 && budget > .4) { budget *= .8; settled = 0; resize(); }
}
function resize() {
  const cap = (tier === 'phone' ? 1.3e6 : 3.7e6) * budget * (F.scale ?? 1), k = Math.min(2, Math.sqrt(cap / (innerWidth * innerHeight))); // spend a fixed pixel budget: small windows are drawn finer and scaled down
  renderer.setPixelRatio(k); renderer.setSize(innerWidth, innerHeight, false); W = canvas.width; H = canvas.height;
  G?.dispose(); B?.forEach((b) => b.dispose()); G = new THREE.WebGLRenderTarget(W, H, { count: 3, samples: F.aa, depthBuffer: true, generateMipmaps: false }); G.textures[1].type = THREE.HalfFloatType; G.textures[1].minFilter = G.textures[1].magFilter = THREE.NearestFilter; G.resolveDepthBuffer = false; [C.tCol, C.tDat, C.tAux].forEach((u, i) => { u.value = G.textures[i]; }); smokeMat.uniforms.tDat.value = G.textures[1]; smokeMat.uniforms.uRes.value.set(W, H);
  B = [4, 4, 8, 8, 16, 16, 4].map((d) => new THREE.WebGLRenderTarget(Math.ceil(W / d), Math.ceil(H / d), { depthBuffer: false })); C.uRes.value.set(W, H); C.uCss.value.set(innerWidth, innerHeight); U.uPx.value = Math.max(.8, Math.min(innerWidth < 600 ? 780 : 1e9, innerHeight) * k / 900 * (innerWidth < 600 ? 1.0 : 1)); camera.aspect = W / H; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize(); window.__resize = resize; 

// ---- camera. Each view: where it looks, how far back, how it swings.
const VIEWS = { wide: { t: [3, 6.6, -13], d: 180, el: .64, az: -.20, fov: 26 }, close: { t: [2.5, 5.85, -13.8], d: 17.6, el: .27, az: -.27, fov: 27 } };
window.__views = VIEWS; const now = { view: Q.get('v') === 'close' ? 1 : 0, viewTo: 0, night: Q.get('t') === 'night' ? 1 : 0, nightTo: 0, dur: 1.8 }; now.viewTo = now.view; now.nightTo = now.night;
window.setTime = (w, secs = 1.8) => { now.nightTo = w === 'night' ? 1 : 0; now.dur = secs; if (!secs) now.night = now.nightTo; document.documentElement.dataset.time = w; };
window.setView = (v, secs = 1.8) => { now.viewTo = v === 'close' ? 1 : 0; now.dur = secs; if (!secs) now.view = now.viewTo; document.documentElement.dataset.view = v; };
document.documentElement.dataset.time = now.night ? 'night' : 'day'; document.documentElement.dataset.view = now.view ? 'close' : 'wide';
function placeCamera(t) {
  const k = now.view * now.view * (3 - 2 * now.view), a = VIEWS.wide, b = VIEWS.close, tall = innerHeight > innerWidth, m = (q) => lerp(a[q], b[q], k), th = [0, 1, 2].map((i) => lerp(a.t[i], b.t[i], k));
  let d = Math.exp(lerp(Math.log(a.d * (tall ? 1.54 : Math.max(1, 1.6 / camera.aspect))), Math.log(b.d * (tall ? 1.25 : 1)), k)); if (tall) th[2] += lerp(5, 0, k);
  const az = m('az') + Math.sin(t * .055) * lerp(.10, .13, k), el = m('el') + Math.sin(t * .041 + 1) * .018; d *= 1 + .02 * Math.sin(t * .037);
  camera.fov = m('fov'); camera.position.set(th[0] + Math.sin(az) * Math.cos(el) * d, th[1] + Math.sin(el) * d, th[2] + Math.cos(az) * Math.cos(el) * d); camera.lookAt(...th);
  camera.near = Math.max(1, d * .25); camera.far = d + 700; const sx = tall ? 0 : lerp(.07, .10, k), sy = tall ? lerp(.04, .13, k) : 0; camera.setViewOffset(W, H, sx * W, sy * H, W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); U.uClose.value = k;
}

const clock = { last: performance.now(), getDelta() { const n = performance.now(), d = (n - this.last) / 1000; this.last = n; return d; } }; let T0 = Number(Q.get('at') ?? 6), frames = 0; const fwd = new THREE.Vector3();
function frame() {
  const raw = clock.getDelta(), dt = Math.min(.05, raw); pace(raw * 1000); T0 += dt; const t = T0; U.uTime.value = t;
  const step = now.dur ? dt / now.dur : 1; now.night += Math.sign(now.nightTo - now.night) * Math.min(step, Math.abs(now.nightTo - now.night)); now.view += Math.sign(now.viewTo - now.view) * Math.min(step, Math.abs(now.viewTo - now.view));
  U.uNight.value = smooth(0, 1, now.night); setSun(now.night > .5 ? 'night' : 'day'); placeCamera(t);
  for (const b of boats) { const k = b.heavy ? .35 : 1; b.m.position.y = Math.sin(t * .9 + b.s) * .07 * k; b.m.rotation.set(Math.sin(t * .8 + b.s) * .022 * k, b.ry + Math.sin(t * .23 + b.s) * .03, Math.sin(t * 1.05 + b.s * 2) * .045 * k); } boats.forEach((b, i) => C.uBoats.value[i]?.set(b.x, b.z, b.L, b.m.rotation.y));
  mill.rotation.z = t * .55; for (const g of gulls) { const a = t * (2.6 / g.r) + g.s; g.m.position.set(g.cx + Math.cos(a) * g.r, g.h + Math.sin(t * .5 + g.s), g.cz + Math.sin(a) * g.r * .8); g.m.rotation.set(0, -a, 0); g.m.rotation.z = .3; g.m.visible = now.night < .5; }
  for (const q of rats) { const u = (t * .13 + q.s) % 2, k = u > 1 ? 2 - u : u, e = smooth(.12, .3, k) * .45 + smooth(.55, .7, k) * .55, back = u > 1; q.m.position.set(lerp(q.a, q.c, e), my + .02, lerp(q.b, q.d, e) + .25 * Math.sin(e * 6)); q.m.rotation.y = Math.atan2(q.c - q.a, q.d - q.b) + (back ? Math.PI : 0) + .35 * Math.sin(t * 2.3 + q.s); }
  folk.update(t); if (!F.nosh || frames < 2) { showFolk(false); if (F.everyShadow || frames % 2 === 0) castShadows(dyn, shD); showFolk(now.view > .3); }
  renderer.setRenderTarget(G); renderer.clear(); renderer.render(dyn, camera); if (!F.nostat) renderer.render(stat, camera); renderer.render(seaScene, camera);
  if (U.uNight.value > .01) { blit(bright, B[0]); let src = B[0]; for (let i = 0; i < 3; i++) { const a = B[i * 2], b = B[i * 2 + 1]; if (i) { blur.uniforms.tA.value = src.texture; blur.uniforms.uD.value.set(.5 / a.width, .5 / a.height); blit(blur, a); } blur.uniforms.tA.value = a.texture; blur.uniforms.uD.value.set(1 / a.width, 0); blit(blur, b); blur.uniforms.tA.value = b.texture; blur.uniforms.uD.value.set(0, 1 / a.height); blit(blur, a); src = a; } add.uniforms.tA.value = B[0].texture; add.uniforms.tB.value = B[2].texture; add.uniforms.tC.value = B[4].texture; blit(add, B[6]); C.tBloom.value = B[6].texture; }
  C.uCam.value.copy(camera.position); C.uFwd.value.copy(camera.getWorldDirection(fwd)); C.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); C.uInv.value.copy(C.uVP.value).invert(); if (!F.nocomp) blit(comp, null); else blit(blur, null);
  smokeMat.uniforms.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0); smokeMat.uniforms.uUp.value.setFromMatrixColumn(camera.matrixWorld, 1); beam.rotation.y = t * .22 + 2.5; renderer.render(smokeScene, camera); if (U.uNight.value > .01) renderer.render(glowScene, camera);
  if (++frames === 3) window.__ready = true; window.__info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, houses: town.houses, people: folk.count, lights: lights.length, W, H, budget }; renderer.info.reset(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
