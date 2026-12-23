// Distance detail without extra draw calls. One vertex buffer holds every version of every resident; when the camera
// moves far enough the index buffer is rewritten from the ranges that are wanted. Culled residents cost nothing.
import * as THREE from 'three';
export class LodIndex {
  constructor(source, always, items, bones) { // source: full Uint32Array index; always: [start, count] drawn every time; items: [{ root, lods: [[start, count], ...] }]
    this.src = source; this.always = always; this.items = items; let n = always[1]; for (const i of items) n += Math.max(...i.lods.map((l) => l[1]));
    this.index = new THREE.BufferAttribute(new Uint32Array(n), 1); this.index.setUsage(THREE.DynamicDrawUsage); this.state = new Int8Array(items.length).fill(-2); this.index.array.set(source.subarray(always[0], always[0] + always[1])); this.count = always[1]; this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(new THREE.Vector3(), 1.3); this.visible = 0; this.near = 0;
  }
  // near: distance (at 30 degrees, 900 px high) under which full detail is used
  update(cam, near, force) {
    this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let dirty = !!force || !!this.owed; const k = Math.tan(cam.fov * Math.PI / 360) / 0.268;
    this.items.forEach((it, i) => { const p = it.root.position; this.s.center.set(p.x, p.y + 0.8, p.z); let st = -1; if (this.f.intersectsSphere(this.s)) { const d = this.s.center.distanceTo(cam.position) * k; const h = this.state[i]; st = d < near * (h === 0 ? 1.08 : 1) ? 0 : d < near * 1.9 * (h === 1 ? 1.08 : 1) ? 1 : 2; } it.seen = st >= 0; if (st !== this.state[i]) { this.state[i] = st; dirty = true; } });
    if (!dirty) return false; const now = performance.now(); if (!force && now - (this.last ?? 0) < 180) { this.owed = true; return false; } this.last = now; this.owed = false; const a = this.index.array; let o = this.always[1]; this.visible = this.near = 0; this.items.forEach((it, i) => { const st = this.state[i]; if (st < 0) return; const [s, c] = it.lods[Math.min(st, it.lods.length - 1)]; a.set(this.src.subarray(s, s + c), o); o += c; this.visible++; if (!st) this.near++; }); this.count = o; this.index.clearUpdateRanges(); this.index.addUpdateRange(this.always[1], o - this.always[1]); this.index.needsUpdate = true; return true;
  }
}
