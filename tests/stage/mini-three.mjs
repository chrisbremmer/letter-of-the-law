// A small, real stand-in for the parts of three.js the carpentry uses, so that town.js can be carved and measured in Node.
// Use: node --import ./tests/stage/mini-three.mjs --test "tests/stage/*.test.mjs". It draws nothing.
import { registerHooks } from 'node:module';
export class Vector2 { constructor(x = 0, y = 0) { this.x = x; this.y = y; } clone() { return new Vector2(this.x, this.y); } sub(v) { this.x -= v.x; this.y -= v.y; return this; }
  length() { return Math.hypot(this.x, this.y); } multiplyScalar(s) { this.x *= s; this.y *= s; return this; } normalize() { return this.multiplyScalar(1 / (this.length() || 1)); } set(x, y) { this.x = x; this.y = y; return this; } }
export class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } clone() { return new Vector3(this.x, this.y, this.z); } copy(v) { return this.set(v.x, v.y, v.z); }
  sub(v) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z); } add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); } multiplyScalar(s) { return this.set(this.x * s, this.y * s, this.z * s); }
  length() { return Math.hypot(this.x, this.y, this.z); } normalize() { return this.multiplyScalar(1 / (this.length() || 1)); } dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; } setScalar(s) { return this.set(s, s, s); }
  distanceTo(v) { return Math.hypot(this.x - v.x, this.y - v.y, this.z - v.z); } toArray() { return [this.x, this.y, this.z]; } getComponent(i) { return [this.x, this.y, this.z][i]; }
  addScaledVector(v, s) { return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s); } lerp(v, k) { return this.set(this.x + (v.x - this.x) * k, this.y + (v.y - this.y) * k, this.z + (v.z - this.z) * k); }
  applyMatrix4(m) { const e = m.elements, { x, y, z } = this; return this.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
}
export class Vector4 { constructor(x = 0, y = 0, z = 0, w = 0) { this.set(x, y, z, w); } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } }
export class Color { constructor(r = 1, g = 1, b = 1) { this.setRGB(r, g, b); } setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; } copy(c) { return this.setRGB(c.r, c.g, c.b); } multiplyScalar(s) { return this.setRGB(this.r * s, this.g * s, this.b * s); } }
export class Euler { constructor(x = 0, y = 0, z = 0, order = 'XYZ') { this.set(x, y, z); this.order = order; } set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } }
export class Quaternion { constructor(x = 0, y = 0, z = 0, w = 1) { Object.assign(this, { x, y, z, w }); }
  setFromEuler(e) { const a = Math.cos(e.x / 2), b = Math.cos(e.y / 2), c = Math.cos(e.z / 2), d = Math.sin(e.x / 2), f = Math.sin(e.y / 2), g = Math.sin(e.z / 2); // only YXZ
    return Object.assign(this, { x: d * b * c + a * f * g, y: a * f * c - d * b * g, z: a * b * g - d * f * c, w: a * b * c + d * f * g }); }
  setFromUnitVectors(a, b) { let r = a.dot(b) + 1; if (r < 1e-8) { r = 0; if (Math.abs(a.x) > Math.abs(a.z)) Object.assign(this, { x: -a.y, y: a.x, z: 0, w: r }); else Object.assign(this, { x: 0, y: -a.z, z: a.y, w: r }); }
    else Object.assign(this, { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x, w: r }); const l = Math.hypot(this.x, this.y, this.z, this.w); this.x /= l; this.y /= l; this.z /= l; this.w /= l; return this; } }
export class Matrix4 { constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; } copy(m) { for (let i = 0; i < 16; i++) this.elements[i] = m.elements[i]; return this; }
  clone() { return new Matrix4().copy(this); } multiply(b) { return this.multiplyMatrices(this, b); }
  set(...v) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) this.elements[j * 4 + i] = v[i * 4 + j]; return this; }
  multiplyMatrices(a, b) { const A = a.elements, B = b.elements, o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = A[r] * B[c * 4] + A[r + 4] * B[c * 4 + 1] + A[r + 8] * B[c * 4 + 2] + A[r + 12] * B[c * 4 + 3]; this.elements = o; return this; }
  compose(p, q, s) { const { x, y, z, w } = q; this.elements = [(1 - 2 * (y * y + z * z)) * s.x, 2 * (x * y + w * z) * s.x, 2 * (x * z - w * y) * s.x, 0, 2 * (x * y - w * z) * s.y, (1 - 2 * (x * x + z * z)) * s.y, 2 * (y * z + w * x) * s.y, 0,
    2 * (x * z + w * y) * s.z, 2 * (y * z - w * x) * s.z, (1 - 2 * (x * x + y * y)) * s.z, 0, p.x, p.y, p.z, 1]; return this; } }
export class Object3D { constructor() { this.position = new Vector3(); this.rotation = new Euler(); this.scale = new Vector3(1, 1, 1); this.children = []; this.parent = null; this.matrixWorld = new Matrix4(); this.matrix = new Matrix4(); this.matrixAutoUpdate = true; }
  updateMatrix() { this.matrix.compose(this.position, new Quaternion().setFromEuler(this.rotation), this.scale); } add(o) { o.parent = this; this.children.push(o); return this; } }
export class BufferAttribute { constructor(array, itemSize, normalized) { Object.assign(this, { array, itemSize, normalized, count: array.length / itemSize, updateRanges: [] }); } addUpdateRange(start, count) { this.updateRanges.push({ start, count }); } clearUpdateRanges() { this.updateRanges = []; } setUsage() { return this; } }
export class BufferGeometry { constructor() { this.attributes = {}; this.index = null; } setAttribute(n, a) { this.attributes[n] = a; return this; } setIndex(a) { this.index = a; return this; }
  setDrawRange(start, count) { this.drawRange = { start, count }; } }
export class Sphere { constructor(center = new Vector3(), radius = -1) { this.center = center; this.radius = radius; } }
export class Box3 {}
export class DataTexture { constructor(data, width, height) { this.image = { data, width, height }; } }
export class PerspectiveCamera extends Object3D { constructor(fov, aspect, near, far) { super(); Object.assign(this, { fov, aspect, near, far, projectionMatrix: new Matrix4(), matrixWorldInverse: new Matrix4() }); } }
export class Frustum { setFromProjectionMatrix() { return this; } intersectsSphere() { return true; } }
const area = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
export const ShapeUtils = { area, isClockWise: (P) => area(P) < 0, triangulateShape(P) { // ear clipping; the real one gives other triangles, but as many
  const I = P.map((_, i) => i), out = [], c = (a, b, d) => (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x); let guard = 0;
  while (I.length > 3 && guard++ < 5000) { let cut = -1; for (let i = 0; i < I.length && cut < 0; i++) { const a = P[I[(i + I.length - 1) % I.length]], b = P[I[i]], d = P[I[(i + 1) % I.length]]; if (c(a, b, d) <= 0) continue;
    if (I.every((k) => { const p = P[k]; return p === a || p === b || p === d || !(c(a, b, p) >= 0 && c(b, d, p) >= 0 && c(d, a, p) >= 0); })) cut = i; } if (cut < 0) cut = 0;
  out.push([I[(cut + I.length - 1) % I.length], I[cut], I[(cut + 1) % I.length]]); I.splice(cut, 1); } out.push(I); return out; } };
// what effects.js needs: meshes that hold a shader nobody runs
export class InstancedBufferGeometry extends BufferGeometry { constructor() { super(); this.instanceCount = Infinity; } }
export class InstancedBufferAttribute extends BufferAttribute { setUsage() { return this; } clearUpdateRanges() {} addUpdateRange() {} }
export class Float32BufferAttribute extends BufferAttribute { constructor(a, n) { super(new Float32Array(a), n); } }
export class RawShaderMaterial { constructor(o) { Object.assign(this, o); } }
export class Mesh extends Object3D { constructor(g, m) { super(); Object.assign(this, { geometry: g, material: m, visible: true, userData: {} }); } }
export const RGBAFormat = 1, FloatType = 2, DynamicDrawUsage = 3, NearestFilter = 4, UnsignedByteType = 5;
if (!globalThis.__miniThree) { globalThis.__miniThree = true;
  registerHooks({ resolve: (spec, ctx, next) => (spec === 'three' ? { url: import.meta.url, shortCircuit: true } : next(spec, ctx)) }); }
