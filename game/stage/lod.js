// Distance detail without extra draw calls. One vertex buffer holds every version of everything that moves; when the camera or
// somebody's hands change, the index buffer is rewritten from the ranges that are wanted. What is hidden or out of view costs nothing.
// stage.js keeps two: one for the picture, one (shade: true) for the shadow, which has no view and only the plainest version.
import * as THREE from 'three';
const longest = (it) => { let n = 0; for (const l of it.lods) { let c = 0; for (let k = 1; k < l.length; k += 2) c += l[k]; if (c > n) n = c; } return n; };
export class LodIndex {
  /**
   * source: the Builder that holds the ranges (its index array may be replaced as it grows), or a full Uint32Array
   * always: [start, count] drawn every time. items: Item[], see CONTRACTS 10.7; or o.groups: several lists, each of which may still grow
   */
  constructor(source, always, items, o = {}) {
    this.src = source; this.always = always; this.groups = o.groups ?? [items]; this.shade = !!o.shade; let n = always[1];
    for (const g of this.groups) for (const i of g) n += longest(i);
    this.state = new Int8Array(1024).fill(-2); this.make(Math.max(n, o.room ?? 0)); this.count = always[1]; this.last = -1e9; this.owed = false;
    this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(new THREE.Vector3(), 1.3); this.visible = 0; this.near = 0;
  }
  make(n) {
    const was = this.index?.array, [s, c] = this.always, src = this.src.idx ?? this.src;
    this.index = new THREE.BufferAttribute(new Uint32Array(n), 1); this.index.setUsage(THREE.DynamicDrawUsage);
    if (was) this.index.array.set(was); else this.index.array.set(src.subarray(s, s + c));
  }
  /** near: distance (at 30 degrees, 900 px high) under which full detail is used. True: index and count have changed. */
  update(cam, near, force) {
    let dirty = !!force || this.owed, i = 0; const k = cam ? Math.tan(cam.fov * Math.PI / 360) / 0.268 : 1, S = this.s.center;
    if (cam) this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let g = 0; g < this.groups.length; g++) for (let q = 0; q < this.groups[g].length; q++, i++) {
      const it = this.groups[g][q], e = it.root.matrixWorld.elements; let st = -1; if (i >= this.state.length) { const a = new Int8Array(i * 2).fill(-2); a.set(this.state); this.state = a; }
      if (!it.hidden) {
        if (this.shade) st = 0; else {
          S.set(e[12], e[13] + 0.8, e[14]); if (this.f.intersectsSphere(this.s)) { const d = S.distanceTo(cam.position) * k, h = this.state[i];
            st = d < near * (h === 0 ? 1.08 : 1) ? 0 : d < near * 1.9 * (h === 1 ? 1.08 : 1) ? 1 : 2; } }
      }
      if (!this.shade) it.seen = st >= 0; if (st !== this.state[i]) { this.state[i] = st; dirty = true; }
    }
    if (!dirty) return false; const now = performance.now(); if (!force && now - this.last < 180) { this.owed = true; return false; }
    this.last = now; this.owed = false; this.write(); return true;
  }
  write() {
    const src = this.src.idx ?? this.src; let o = this.always[1], i = 0; this.visible = this.near = 0;
    for (let g = 0; g < this.groups.length; g++) for (let q = 0; q < this.groups[g].length; q++, i++) {
      const st = this.state[i], it = this.groups[g][q]; if (st < 0) continue; const l = this.shade ? it.shade ?? it.lods[it.lods.length - 1] : it.lods[Math.min(st, it.lods.length - 1)];
      for (let k = 0; k < l.length; k += 2) { const c = l[k + 1]; if (!c) continue; if (o + c > this.index.array.length) this.make(Math.ceil((o + c) * 1.4)); this.index.array.set(src.subarray(l[k], l[k] + c), o); o += c; }
      this.visible++; if (!st) this.near++;
    }
    this.count = o; this.index.clearUpdateRanges(); this.index.addUpdateRange(this.always[1], o - this.always[1]); this.index.needsUpdate = true;
  }
}
