import * as THREE from 'three';
import { DOMAIN, CENTER, makeBrushTexture, makeLeafTexture, TOWN_VERT, TOWN_FRAG, LEAF_VERT, LEAF_FRAG, COMMON } from './paint.js';
import { paintGround, terrainAt } from './land.js';
import { buildTown } from './town.js';
import { buildLife } from './people.js';
import { makeWater, mirrorCamera } from './water.js';
import { makePost } from './post.js';
import { SCRIPT } from './script.js';
import { initNotice } from './notice.js';
import { smooth, lerp } from './util.js';

THREE.ColorManagement.enabled = false; // colours are mixed as a painter sees them, in display space
const Q = new URLSearchParams(location.search), canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.info.autoReset = false;
const phone = Math.min(innerWidth, innerHeight) < 600 || /Android|iPhone/i.test(navigator.userAgent);
const T0 = performance.now(), marks = {}; const mark = (n) => { marks[n] = Math.round(performance.now() - T0); };

const V3 = (a) => new THREE.Vector3(...a), U = {
  tBrush: { value: null }, tHeight: { value: null }, tGround: { value: null }, tLamp: { value: null }, tPaint: { value: null }, tPave: { value: null }, tLeaf: { value: null }, tShS: { value: null }, tShD: { value: null }, tBones: { value: null }, tRefl: { value: null },
  uShS: { value: new THREE.Matrix4() }, uShD: { value: new THREE.Matrix4() }, uReflM: { value: new THREE.Matrix4() }, uRight: { value: V3([1, 0, 0]) }, uUp: { value: V3([0, 1, 0]) },
  uTime: { value: 0 }, uPx: { value: 0.001 }, uNight: { value: 0 }, uLamp: { value: 0 }, uFogDen: { value: 0 }, uFogNear: { value: 0 }, uSoft: { value: 0.0005 },
};
for (const k in SCRIPT.day) if (Array.isArray(SCRIPT.day[k])) U[k] = { value: V3(SCRIPT.day[k]) }; else U[k].value = SCRIPT.day[k];

// ---------- build ----------
U.tBrush.value = makeBrushTexture(renderer); U.tLeaf.value = makeLeafTexture(); mark('brush');
const town = buildTown(); mark('town');
const life = buildLife(); U.tBones.value = life.bones; mark('people');
{ const g = paintGround(town.feet.filter((f) => !f.prop), phone ? 1024 : 2048); const t = new THREE.CanvasTexture(g.paint), p = new THREE.CanvasTexture(g.pave); for (const x of [t, p]) { x.flipY = false; x.anisotropy = 4; } U.tPaint.value = t; U.tPave.value = p; } mark('ground');

const townMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: TOWN_VERT, fragmentShader: TOWN_FRAG });
const lifeMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: TOWN_VERT, fragmentShader: TOWN_FRAG, defines: { BONES: 1 } });
const leafMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG });
const leafGeo = new THREE.InstancedBufferGeometry(); {
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); leafGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const ib = new THREE.InstancedInterleavedBuffer(town.cards, 13); leafGeo.setAttribute('aPos', new THREE.InterleavedBufferAttribute(ib, 3, 0)); leafGeo.setAttribute('aNor', new THREE.InterleavedBufferAttribute(ib, 3, 3)); leafGeo.setAttribute('aCol', new THREE.InterleavedBufferAttribute(ib, 3, 6)); leafGeo.setAttribute('aData', new THREE.InterleavedBufferAttribute(ib, 4, 9)); leafGeo.instanceCount = town.cards.length / 13;
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };
const scene = new THREE.Scene(), solid = new THREE.Scene(); const water = makeWater(U);
scene.add(mesh(town.geo, townMat), mesh(life.geo, lifeMat), mesh(leafGeo, leafMat), water); solid.add(mesh(town.geo, townMat)); if (!phone) solid.add(mesh(life.geo, lifeMat), mesh(leafGeo, leafMat));

// chimney smoke: opaque dabs of thinned white that shrink as they rise
{
  const n = Math.min(town.smokes.length, 11) * 9, a = new Float32Array(n * 5); for (let i = 0; i < n; i++) { const s = town.smokes[Math.floor(i / 9)]; a.set([s[0], s[1], s[2], (i % 9) / 9, Math.sin(i * 7.7) * 0.5 + 0.5], i * 5); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', leafGeo.getAttribute('position')); g.setIndex(leafGeo.getIndex()); const ib = new THREE.InstancedInterleavedBuffer(a, 5); g.setAttribute('aPos', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aK', new THREE.InterleavedBufferAttribute(ib, 2, 3)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: `in vec3 aPos; in vec2 aK; uniform float uTime; uniform vec3 uRight,uUp; out vec2 q; out vec3 vP; flat out float vK,vS; void main(){ float k=fract(aK.x+uTime*.055*(.8+.4*aK.y)); vK=k; vS=aK.y; q=position.xy*2.; vec3 p=aPos+vec3(k*k*3.4+sin(uTime*.6+aK.y*9.+k*5.)*.35*k,k*4.6,-k*1.1); float s=(.35+1.5*sqrt(k))*(1.-smoothstep(.55,1.,k)); p+=uRight*position.x*s*1.25+uUp*position.y*s; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: COMMON + `in vec2 q; in vec3 vP; flat in float vK,vS; layout(location=0) out vec4 oCol; layout(location=1) out vec4 oAux; uniform vec3 uSmoke; void main(){ vec4 b=texture(tBrush,q*.09+vS*7.+vK*.05); float r=length(q)+(b.b-.5)*.55+(b.r-.5)*.25; if(r>.78) discard; float dist=length(cameraPosition-vP); vec3 n=normalize(vec3(q.x,q.y,.6)); float l=smoothstep(-.2,.5,dot(q,vec2(-.6,.7))+(b.r-.5)*.7); vec3 c=mix(uSmoke*uShadeUp*1.15,uSmoke*mix(uSunCol,vec3(1.),.3),l*.8+.1); oCol=vec4(aerial(c,dist,vP.y,0.),0.); oAux=vec4(b.rg,1.,b.b); }` });
  scene.add(mesh(g, m));
}
// lighthouse beam
const beam = (() => { const g = new THREE.BufferGeometry(), p = [], k = [], seg = 20; for (const s of [1, -1]) for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, L = 70 * s; const v = [[0, 0, 0, 1], [L, Math.sin(a) * 4, Math.cos(a) * 4, 0], [L, Math.sin(b) * 4, Math.cos(b) * 4, 0]]; for (const q of v) { p.push(q[0], q[1], q[2]); k.push(q[3]); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uNight: U.uNight, uTime: U.uTime, tBrush: U.tBrush }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'in float k; out float vK; out vec3 vL; void main(){ vK=k; vL=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; in float vK; in vec3 vL; uniform float uNight,uTime; uniform sampler2D tBrush; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main(){ float n=texture(tBrush,vec2(vL.x*.012,vL.y*.03)).r; a=vec4(vec3(1.,.86,.55)*pow(vK,1.7)*.17*uNight*(.75+.5*n),0.); b=vec4(0.); }' });
  const o = mesh(g, m); o.position.set(45, 17.7, 18.5); o.renderOrder = 9; scene.add(o); return o; })();

// ---------- top-down maps ----------
const topCam = new THREE.OrthographicCamera(-DOMAIN / 2, DOMAIN / 2, DOMAIN / 2, -DOMAIN / 2, 1, 200); topCam.position.set(CENTER[0], 80, CENTER[1]); topCam.up.set(0, 0, 1); topCam.lookAt(CENTER[0], 0, CENTER[1]); topCam.updateMatrixWorld();
{ // u must follow +x and v must follow +z
  const s = 2 / DOMAIN; topCam.matrixWorldInverse.set(1, 0, 0, -CENTER[0], 0, 0, 1, -CENTER[1], 0, 1, 0, -120, 0, 0, 0, 1); topCam.matrixWorldAutoUpdate = false; topCam.matrixAutoUpdate = false; topCam.matrixWorld.copy(topCam.matrixWorldInverse).invert(); }
const depthOnly = (bones, extra = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide, defines: bones ? { BONES: 1 } : {}, vertexShader: TOWN_VERT, fragmentShader: 'precision highp float; in vec3 vP; out vec4 o; void main(){ o=vec4(vP.y,0.,0.,1.); }', ...extra });
const leafDepth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, side: THREE.DoubleSide, vertexShader: LEAF_VERT, fragmentShader: 'precision highp float; in vec3 vP; in vec2 vUv; uniform sampler2D tLeaf; out vec4 o; void main(){ if(texture(tLeaf,vUv).a<.4) discard; o=vec4(vP.y,0.,0.,1.); }' });
const shS = new THREE.Scene(), shD = new THREE.Scene(), leafD = mesh(leafGeo, leafDepth); shS.add(mesh(town.geo, depthOnly(false)), leafD); shD.add(mesh(life.geo, depthOnly(true)));
{
  const mk = () => new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const rt = mk(); U.uRight.value.set(1, 0, 0); U.uUp.value.set(0, 0, 1); renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); const clearLow = () => { renderer.setClearColor(new THREE.Color(-3.2, -3.2, -3.2), 1); renderer.clear(); };
  clearLow(); renderer.render(shS, topCam); U.tHeight.value = rt.texture;
  const n = 272, d = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = THREE.DataUtils.toHalfFloat(terrainAt(CENTER[0] + ((i + 0.5) / n - 0.5) * DOMAIN, CENTER[1] + ((j + 0.5) / n - 0.5) * DOMAIN));
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.tGround.value = t;
}
mark('maps');
{ // lamplight, traced once through the height map so houses hold it in the streets
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), L = town.lamps, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', leafGeo.getAttribute('position')); g.setIndex(leafGeo.getIndex());
  const a = new Float32Array(L.length * 8); L.forEach((l, i) => a.set([l.x, l.y, l.z, l.r, l.c[0] * l.i, l.c[1] * l.i, l.c[2] * l.i, 0], i * 8)); const ib = new THREE.InstancedInterleavedBuffer(a, 8); g.setAttribute('aL', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('aC', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = L.length;
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, depthTest: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `in vec4 aL,aC; out vec2 w; flat out vec4 l,c; void main(){ l=aL; c=aC; w=aL.xz+position.xy*2.*aL.w; vec2 u=(w-vec2(${CENTER[0]}.,${CENTER[1]}.))/${DOMAIN}.*2.; gl_Position=vec4(u,0.,1.); }`,
    fragmentShader: COMMON + 'in vec2 w; flat in vec4 l,c; out vec4 o; void main(){ vec2 uv=mapUV(w); float g=max(texture(tGround,uv).r,0.)+.3, d=length(w-l.xz)/l.w; if(d>1.) discard; float v=1.; for(int i=1;i<22;i++){ float t=float(i)/22.; vec2 q=mix(l.xz,w,t); float y=mix(l.y,g+.5,t), hh=textureLod(tHeight,mapUV(q),1.).r; if(t<.96&&t*length(w-l.xz)>.9) v-=smoothstep(.2,1.2,hh-y)*.35; } v=clamp(v,0.,1.); float D=length(vec3(w.x-l.x,(l.y-g)*.8,w.y-l.z))/l.w; float f=pow(max(1.-D,0.),2.)/(D*D*7.+.35); o=vec4(c.rgb*f*v,1.); }' });
  const s = new THREE.Scene(); s.add(mesh(g, m)); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(s, new THREE.Camera()); U.tLamp.value = rt.texture;
}
mark('lamps');

// ---------- sun shadows: the town is drawn once per light, only movers every frame ----------
const depthRT = (n) => { const rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; rt.depthTexture = d; return rt; };
const rtS = depthRT(phone ? 2048 : 4096), rtD = depthRT(phone ? 1024 : 2048), sunCam = new THREE.OrthographicCamera(-60, 60, 52, -46, 1, 260), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.4988, 0, 0, 0, 1);
U.tShS.value = rtS.depthTexture; U.tShD.value = rtD.depthTexture;
let sunDirty = true;
function aimSun() { const s = U.uSun.value; sunCam.position.set(s.x * 130, s.y * 130 + 5, s.z * 130 - 8); sunCam.up.set(0, 1, 0); sunCam.lookAt(0, 5, -8); sunCam.updateMatrixWorld(); sunCam.updateProjectionMatrix(); U.uShS.value.copy(bias).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse); U.uShD.value.copy(U.uShS.value); }
function staticShadow() { aimSun(); U.uRight.value.set(1, 0, 0).applyQuaternion(sunCam.quaternion); U.uUp.value.set(0, 1, 0).applyQuaternion(sunCam.quaternion); renderer.setRenderTarget(rtS); renderer.clear(); renderer.render(shS, sunCam); sunDirty = false; }

// ---------- time of day ----------
let when = Q.get('time') === 'night' ? 'night' : 'day', blend = null;
function applyScript(a, b, t) { for (const k in a) { if (Array.isArray(a[k])) U[k].value.set(lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t), lerp(a[k][2], b[k][2], t)); else U[k].value = lerp(a[k], b[k], t); } }
applyScript(SCRIPT[when], SCRIPT[when], 0);
window.setTime = (w, ms = 900) => new Promise((ok) => { if (!SCRIPT[w] || w === when) return ok(when); blend = { from: when, to: w, t0: performance.now(), ms, ok, half: false }; when = w; document.documentElement.dataset.time = w; ui.sync?.(); });
function stepTime(now) {
  if (!blend) return; const t = Math.min(1, (now - blend.t0) / blend.ms), a = SCRIPT[blend.from], b = SCRIPT[blend.to]; applyScript(a, b, smooth(0, 1, t));
  const src = t < 0.5 ? a : b; U.uSun.value.set(...src.uSun); if (t >= 0.5 && !blend.half) { blend.half = true; sunDirty = true; }
  const dip = 1 - Math.abs(t * 2 - 1); U.uSunCol.value.lerp(U.uShadeUp.value, dip * 0.95); if (t >= 1) { const f = blend.ok; blend = null; f(when); }
}

// ---------- camera ----------
const cam = new THREE.PerspectiveCamera(26, 1, 4, 900), mcam = new THREE.PerspectiveCamera(), D2R = Math.PI / 180;
function shot(name) {
  const asp = innerWidth / innerHeight;
  if (name === 'close') return asp < 0.8 ? { t: [0.1, 2.3, 5.8], d: 22, az: 21, el: 21, fov: 38 } : { t: [-2.0, 3.4, 5.6], d: 24.5, az: 21, el: 19, fov: 26 };
  return asp < 0.8 ? { t: [4.5, 6.6, -5], d: 130, az: 20, el: 33, fov: 38 } : { t: [-1.5, 10.6, -7], d: 164 * Math.max(1, 1.5 / asp), az: 22, el: 29.5, fov: 25 };
}
let view = Q.get('view') === 'close' ? 'close' : 'wide', from = null, camT = 1, camDone = null;
let cur = shot(view);
const mix = (a, b, t) => ({ t: a.t.map((v, i) => lerp(v, b.t[i], t)), d: Math.exp(lerp(Math.log(a.d), Math.log(b.d), t)), az: lerp(a.az, b.az, t), el: lerp(a.el, b.el, t), fov: lerp(a.fov, b.fov, t) });
window.setView = (v, ms = 1500) => new Promise((ok) => { if (v !== 'wide' && v !== 'close') return ok(view); from = { ...cur }; view = v; camT = 0; camDone = { t0: performance.now(), ms, ok }; document.documentElement.dataset.view = v; ui.sync?.(); });
const CAM = Q.get('cam')?.split(',').map(Number); // ?cam=x,y,z,distance,azimuth,elevation,fov
function stepCamera(now, t) {
  let s = CAM ? { t: CAM.slice(0, 3), d: CAM[3], az: CAM[4], el: CAM[5], fov: CAM[6] || 26 } : shot(view); if (camDone) { camT = Math.min(1, (now - camDone.t0) / camDone.ms); s = mix(from, s, smooth(0, 1, camT)); if (camT >= 1) { camDone.ok(view); camDone = null; } } cur = s;
  const k = 1, az = (s.az + Math.sin(t * 0.07) * 3.2 * k) * D2R, el = (s.el + Math.sin(t * 0.05 + 1) * 0.9 * k) * D2R, d = s.d * (1 + Math.sin(t * 0.043) * 0.018);
  cam.fov = s.fov; cam.position.set(s.t[0] + Math.sin(az) * Math.cos(el) * d, s.t[1] + Math.sin(el) * d, s.t[2] + Math.cos(az) * Math.cos(el) * d); cam.lookAt(...s.t); cam.near = Math.max(0.5, d * 0.15); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  U.uPx.value = 2 * Math.tan(s.fov * D2R / 2) / (innerWidth < innerHeight ? 1050 : 900);
}

// ---------- sizes and automatic quality ----------
const post = makePost(renderer, U), refl = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); U.tRefl.value = refl.texture;
let scale = Number(Q.get('scale')) || 1; const auto = !Q.get('scale'), minScale = phone ? 0.55 : 0.7;
function resize() {
  const w = innerWidth, h = innerHeight, cap = phone ? 1.9e6 : 3.75e6; // small windows are painted larger, then scaled down
  let dpr = Math.min(Math.max(devicePixelRatio || 1, phone ? 1 : 1.6), 2); dpr = Math.min(dpr, Math.sqrt(cap / (w * h))); dpr *= scale;
  renderer.setPixelRatio(1); const W = Math.round(w * dpr), H = Math.round(h * dpr); renderer.setSize(W, H, false); post.size(W, H, H / (w < h ? 1050 : 900)); refl.setSize(Math.round(W * (phone ? 0.3 : 0.36)), Math.round(H * (phone ? 0.3 : 0.36))); cam.aspect = w / h;
}
addEventListener('resize', resize); resize();
let slow = 0, ft = [];
function watch(dt) { if (!auto || document.hidden) return; ft.push(dt); if (ft.length < 50) return; ft.sort((a, b) => a - b); const m = ft[25]; ft = []; if (m > 21) { if (++slow >= 2 && scale > minScale) { scale = Math.max(minScale, scale * 0.85); slow = 0; resize(); } } else slow = 0; }

const ui = initNotice({ setTime: window.setTime, setView: window.setView, time: () => when, view: () => view });
document.documentElement.dataset.time = when; document.documentElement.dataset.view = view;

// ---------- frame ----------
let last = 0, frame = 0; const start = performance.now(), T_FIX = Q.get('t');
function tick(now) {
  requestAnimationFrame(tick); const dt = now - last; last = now; const t = T_FIX ? Number(T_FIX) : (now - start) / 1000 + 4; U.uTime.value = t;
  stepTime(now); stepCamera(now, t); life.update(t); beam.rotation.y = t * 0.35; beam.visible = U.uNight.value > 0.05;
  renderer.info.reset(); renderer.setClearColor(0, 1);
  if (sunDirty) staticShadow(); aimSun(); renderer.setRenderTarget(rtD); renderer.clear(); renderer.render(shD, sunCam);
  U.uRight.value.set(1, 0, 0).applyQuaternion(cam.quaternion); U.uUp.value.set(0, 1, 0).applyQuaternion(cam.quaternion);
  const f = U.uFogHi.value; renderer.setClearColor(new THREE.Color(f.x, f.y, f.z), 0);
  if (!phone || frame % 3 === 0) { mirrorCamera(cam, mcam, null, U.uReflM.value); renderer.setRenderTarget(refl); renderer.clear(); U.tRefl.value = null; renderer.render(solid, mcam); U.tRefl.value = refl.texture; }
  renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(scene, cam);
  post.render(null);
  if (++frame === 3) { mark('ready'); window.__ready = true; document.documentElement.classList.add('ready'); }
  if (frame > 60) watch(dt);
}
window.__stats = () => ({ marks, townTris: town.tris, lifeTris: life.tris, leaves: leafGeo.instanceCount, lamps: town.lamps.length, houses: town.houses, people: life.people, calls: renderer.info.render.calls, trisPerFrame: renderer.info.render.triangles, scale, size: [renderer.domElement.width, renderer.domElement.height] });
requestAnimationFrame(tick);
