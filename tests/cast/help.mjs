// What the cast tests share: the small stand-in for three.js, given the matrix work of a real Object3D, and an empty snapshot.
import * as M from '../stage/mini-three.mjs';
const P = M.Object3D.prototype;
P.updateMatrix ??= function () { // rotation order YXZ, as rig.js sets it
  const { x, y, z } = this.rotation, a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z), s = this.scale, p = this.position;
  this.matrix.elements = [(c * e + d * f * b) * s.x, a * f * s.x, (c * f * b - d * e) * s.x, 0, (d * e * b - c * f) * s.y, a * e * s.y, (d * f + c * e * b) * s.y, 0, a * d * s.z, -b * s.z, a * c * s.z, 0, p.x, p.y, p.z, 1]; };
Object.defineProperty(P, 'matrixAutoUpdate', { get() { return this._auto !== false; }, set(v) { this._auto = v; }, configurable: true });
const { Builder } = await import('../../game/stage/builder.js'), { Rig } = await import('../../game/stage/rig.js');
export const theatre = () => ({ b: new Builder(11, 1 << 20), rig: new Rig(20) });
export const env = (o = {}) => ({ t: 1, wet: 0, load: 0, cam: { position: new M.Vector3(4, 14, 34) }, ...o });
export function empty() {
  const f = (n) => new Float32Array(n), u = (n) => new Uint8Array(n), i = (n) => new Int16Array(n), N = 227, B = 220;
  return { people: { n: N, x: f(N), z: f(N), yaw: f(N), speed: f(N), pose: u(N), prop: u(N), face: u(N), phase: f(N), look: i(N).fill(-1), marks: new Uint16Array(N).fill(1) },
    beasts: { n: 0, kind: u(B), x: f(B), z: f(B), yaw: f(B), speed: f(B), pose: u(B), held: i(B).fill(-1) }, sets: { gag: i(24), a: i(24), b: i(24), k: f(24), id: new Int32Array(24), n: 0 } };
}
/** Where a point fixed to a bone is in the world. */
export function at(o, x, y, z) { const e = o.matrixWorld.elements; return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; }
