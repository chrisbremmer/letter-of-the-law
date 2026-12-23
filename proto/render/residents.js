// 200 residents in one draw call. Bone matrices for every frame of every clip are baked into a half-float texture
// (3 texels per bone across, one row per frame). Hardware bilinear filtering blends neighbouring frames for free.
import * as THREE from 'three';
import { height, rng, streetZ } from './town.js';

export const FRAMES = 32, CLIPS = ['idle', 'walk', 'carry', 'work', 'talk', 'run'];
// name, parent, joint position (absolute, bind pose)
const RIG = [['hips', -1, 0, .95, 0], ['chest', 0, 0, 1.15, 0], ['head', 1, 0, 1.5, 0], ['armL', 1, .22, 1.42, 0], ['foreL', 3, .25, 1.15, 0], ['armR', 1, -.22, 1.42, 0], ['foreR', 5, -.25, 1.15, 0], ['legL', 0, .1, .92, 0], ['shinL', 7, .1, .5, 0], ['legR', 0, -.1, .92, 0], ['shinR', 9, -.1, .5, 0]];
export const BONES = RIG.length;
const S = Math.sin, TAU = Math.PI * 2;
function pose(clip, t, out) { // out[bone] = [rx, ry, rz], out.lift = hip height offset
  const p = t * TAU, a = out; for (let i = 0; i < BONES; i++) a[i] = [0, 0, 0]; a.lift = 0;
  const gait = (stride, bend, lean) => { a[7][0] = -S(p) * stride; a[9][0] = S(p) * stride; a[8][0] = Math.max(0, S(p + 2.2)) * bend; a[10][0] = Math.max(0, S(p + 2.2 + Math.PI)) * bend; a[1][0] = lean; a[1][1] = S(p) * .12; a.lift = Math.abs(S(p + .4)) * .05 - .03; };
  if (clip === 'idle') { a[1][0] = S(p) * .03; a[2][1] = S(p) * .3; a[3][2] = .08; a[5][2] = -.08; }
  if (clip === 'walk') { gait(.55, .8, .05); a[3][0] = S(p) * .5; a[5][0] = -S(p) * .5; a[4][0] = a[6][0] = -.3; }
  if (clip === 'run') { gait(.95, 1.5, .25); a[3][0] = S(p) * .9; a[5][0] = -S(p) * .9; a[4][0] = a[6][0] = -1.4; }
  if (clip === 'carry') { gait(.4, .6, -.08); a[3][0] = a[5][0] = -.7; a[4][0] = a[6][0] = -.9; }
  if (clip === 'work') { const h = Math.max(0, S(p)); a[1][0] = .25 + .2 * (1 - h); a[5][0] = -2.4 * h - .5; a[6][0] = -.6 * h; a[3][0] = -.5; a[4][0] = -.8; }
  if (clip === 'talk') { a[3][0] = -.5 - S(p) * .3; a[4][0] = -1 + S(p * 2) * .4; a[5][0] = -.2; a[2][0] = S(p * 2) * .1; a[2][1] = S(p) * .15; }
  return a;
}
const _m = new THREE.Matrix4(), _e = new THREE.Euler();
export function boneMatrices(clip, t, world) { // skinning matrices (bone world * inverse bind); bind pose has no rotation, so the inverse bind is a translation
  const a = pose(clip, t, []);
  RIG.forEach(([, parent, x, y, z], i) => { const px = parent < 0 ? 0 : RIG[parent][2], py = parent < 0 ? 0 : RIG[parent][3], pz = parent < 0 ? 0 : RIG[parent][4];
    world[i].makeRotationFromEuler(_e.set(...a[i])).setPosition(x - px, y - py + (parent < 0 ? a.lift : 0), z - pz); if (parent >= 0) world[i].premultiply(world[parent]); });
  return world;
}
export function bakeAnimation() {
  const rows = CLIPS.length * (FRAMES + 1), W = BONES * 3, d = new Uint16Array(W * rows * 4), world = RIG.map(() => new THREE.Matrix4());
  CLIPS.forEach((c, ci) => { for (let f = 0; f <= FRAMES; f++) { boneMatrices(c, f / FRAMES, world); // last row repeats the first, so the loop seam filters correctly
    RIG.forEach(([, , x, y, z], b) => { _m.copy(world[b]).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)); const e = _m.elements, o = ((ci * (FRAMES + 1) + f) * W + b * 3) * 4; for (let r = 0; r < 3; r++) for (let c4 = 0; c4 < 4; c4++) d[o + r * 4 + c4] = THREE.DataUtils.toHalfFloat(e[c4 * 4 + r]); }); } });
  const t = new THREE.DataTexture(d, W, rows, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function bodyGeometry(lod = 0) { // tapered tubes; aSkin = boneA, boneB, weightB*255, colour slot (0 skin, 1 top, 2 legs, 3 hat)
  const p = [], n = [], sk = [], ix = [], U = lod ? 6 : 12;
  const tube = (rings, slot) => { const base = p.length / 3; rings.forEach(([x, y, z, rx, rz, A, B = A, w = 0], j) => { const q = rings[Math.min(j + 1, rings.length - 1)], q0 = rings[Math.max(0, j - 1)], dy = q[1] - q0[1] || 1e-3, dr = (q[3] - q0[3]) / dy; for (let i = 0; i <= U; i++) { const a = i / U * TAU, cx = Math.cos(a), cz = S(a), l = Math.hypot(1, dr); p.push(x + cx * rx, y, z + cz * rz); n.push(cx / l, -dr / l, cz / l); sk.push(A, B, w * 255, slot); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < U; i++) { const a = base + j * (U + 1) + i, b = a + U + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
  tube([[0, .8, 0, .17, .13, 0], [0, .95, 0, .19, .14, 0], [0, 1.08, 0, .16, .12, 0, 1, .5], [0, 1.25, 0, .2, .13, 1], [0, 1.4, 0, .21, .13, 1], [0, 1.47, 0, .1, .09, 1], [0, 1.5, 0, .001, .001, 1]], 1);
  tube([[0, 1.45, 0, .06, .06, 1], [0, 1.54, 0, .07, .07, 2], [0, 1.6, .01, .1, .11, 2], [0, 1.7, .01, .115, .125, 2], [0, 1.8, 0, .09, .1, 2], [0, 1.85, 0, .001, .001, 2]], 0);
  tube([[0, 1.74, 0, .22, .22, 2], [0, 1.76, 0, .22, .22, 2], [0, 1.77, 0, .125, .13, 2], [0, 1.9, 0, .1, .1, 2], [0, 1.92, 0, .001, .001, 2]], 3);
  for (const s of [1, -1]) { const A = s > 0 ? 3 : 5, L = s > 0 ? 7 : 9;
    tube([[s * .25, .85, 0, .001, .001, A + 1], [s * .25, .88, 0, .04, .045, A + 1], [s * .25, .96, 0, .04, .04, A + 1]], 0);
    tube([[s * .25, .94, 0, .045, .045, A + 1], [s * .25, 1.08, 0, .05, .05, A + 1, A, .15], [s * .25, 1.15, 0, .055, .055, A, A + 1, .5], [s * .24, 1.24, 0, .06, .06, A, A + 1, .1], [s * .23, 1.4, 0, .07, .07, A, 1, .2], [s * .2, 1.46, 0, .02, .02, A, 1, .5]], 1);
    tube([[s * .1, .02, .05, .001, .001, L + 1], [s * .1, .02, .05, .07, .13, L + 1], [s * .1, .09, .03, .065, .1, L + 1], [s * .1, .14, 0, .055, .06, L + 1], [s * .1, .42, 0, .07, .07, L + 1, L, .15], [s * .1, .5, 0, .075, .075, L, L + 1, .5], [s * .1, .58, 0, .08, .08, L, L + 1, .1], [s * .1, .85, 0, .1, .11, L, 0, .3], [s * .09, .95, 0, .08, .1, 0]], 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aSkin', new THREE.BufferAttribute(new Uint8Array(sk), 4, false)); g.setIndex(ix); return g;
}
export const SKIN_GLSL = /* glsl */`
uniform sampler2D boneTex; uniform float uTime;
attribute vec4 aSkin, iPos, iAnim, iTint; // iPos = xyz + heading; iAnim = clipA + rate/16, clipB + rate/16, blend, phase; iTint = 4 palette indices
vec4 boneRow( float b, float r, float v ) { return texture2D( boneTex, vec2( ( b * 3. + r + .5 ) / ${(BONES * 3).toFixed(1)}, v ) ); }
mat3x4 boneAt( float b, float v ) { return mat3x4( boneRow( b, 0., v ), boneRow( b, 1., v ), boneRow( b, 2., v ) ); }
float clipV( float clipRate, float phase ) { float c = floor( clipRate ), rate = fract( clipRate ) * 16.; return ( c * ${(FRAMES + 1).toFixed(1)} + fract( uTime * rate + phase ) * ${FRAMES.toFixed(1)} + .5 ) / ${(CLIPS.length * (FRAMES + 1)).toFixed(1)}; }
mat3x4 poseAt( float v ) { mat3x4 m = boneAt( aSkin.x, v ); if ( aSkin.z > 0. ) { float w = aSkin.z / 255.; mat3x4 k = boneAt( aSkin.y, v ); m = m * ( 1. - w ) + k * w; } return m; }
mat3x4 residentPose() { mat3x4 m = poseAt( clipV( iAnim.x, iAnim.w ) ); if ( iAnim.z > 0. ) m = m * ( 1. - iAnim.z ) + poseAt( clipV( iAnim.y, iAnim.w ) ) * iAnim.z; return m; }
vec3 yaw( vec3 p, float a ) { float c = cos( a ), s = sin( a ); return vec3( p.x * c + p.z * s, p.y, p.z * c - p.x * s ); }
`;
export class Residents { // CPU side: 8 floats per resident per frame. Movement is a stand-in for the simulation.
  constructor(count = 200, lod = 0) {
    const r = rng(11), g = bodyGeometry(lod), ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]);
    this.count = ig.instanceCount = count; this.pos = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage); this.anim = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const tint = new Uint8Array(count * 4).map(() => r() * 8); ig.setAttribute('iPos', this.pos).setAttribute('iAnim', this.anim).setAttribute('iTint', new THREE.InstancedBufferAttribute(tint, 4, false)); this.geometry = ig;
    this.a = Array.from({ length: count }, (_, i) => { const street = Math.floor(r() * 10), act = i % 5, z = streetZ(street) + (r() - .5) * 2.6; return { x: -70 + r() * 140, z, dir: r() < .5 ? 1 : -1, clip: [1, 1, 2, 3, 4][act], next: 0, mix: 0, sp: [1.3, 1.5, 1, 0, 0][act], phase: r(), timer: r() * 6 }; });
  }
  update(dt) {
    const P = this.pos.array, A = this.anim.array, RATE = [.4, 1, .8, .9, .5, 1.6];
    this.a.forEach((a, i) => {
      a.x += a.dir * a.sp * dt * (1 - a.mix); if (Math.abs(a.x) > 72) a.dir = -Math.sign(a.x); if ((a.timer -= dt) < 0) { a.target = a.target ? 0 : 1; a.timer = 3 + (i % 7); }
      a.mix = Math.min(1, Math.max(0, a.mix + (a.target ? dt : -dt) * 3)); const o = i * 4;
      P[o] = a.x; P[o + 1] = height(a.x, a.z); P[o + 2] = a.z; P[o + 3] = a.sp ? a.dir * Math.PI / 2 : i; A[o] = a.clip + RATE[a.clip] / 16; A[o + 1] = a.next + RATE[a.next] / 16; A[o + 2] = a.mix; A[o + 3] = a.phase; });
    this.pos.needsUpdate = this.anim.needsUpdate = true;
  }
}
// Baseline for comparison only: one THREE.SkinnedMesh and Skeleton each, posed on the CPU.
export function naiveResidents(res, material) {
  const src = bodyGeometry(0), n = src.attributes.position.count, sk = src.attributes.aSkin.array, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = sk[i * 4]; si[i * 4 + 1] = sk[i * 4 + 1]; sw[i * 4 + 1] = sk[i * 4 + 2] / 255; sw[i * 4] = 1 - sw[i * 4 + 1]; }
  src.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); src.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); src.deleteAttribute('aSkin');
  const group = new THREE.Group(), people = res.a.map(() => { const bones = RIG.map(() => new THREE.Bone()); RIG.forEach(([, p, x, y, z], i) => { const q = p < 0 ? [0, 0, 0] : RIG[p].slice(2); bones[i].position.set(x - q[0], y - q[1], z - q[2]); if (p >= 0) bones[p].add(bones[i]); }); const m = new THREE.SkinnedMesh(src, material); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.castShadow = true; m.frustumCulled = false; group.add(m); return { m, bones }; });
  const q = []; return { group, update(time) { people.forEach(({ m, bones }, i) => { const o = i * 4, P = res.pos.array, a = res.a[i]; m.position.set(P[o], P[o + 1], P[o + 2]); m.rotation.y = P[o + 3]; pose(CLIPS[a.clip], (time + a.phase) % 1, q); bones.forEach((b, k) => b.rotation.set(...q[k])); }); } };
}
