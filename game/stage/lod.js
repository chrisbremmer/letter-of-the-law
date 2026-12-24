// Distance detail without extra draw calls. One vertex buffer holds every version of everything that moves; when the camera or
// somebody's hands change, the index buffer is rewritten from the ranges that are wanted. What is hidden or out of view costs nothing.
// stage.js keeps two: one for the picture, one (shade: true) for the shadow, which has no view and only the plainest version.
import * as THREE from 'three';
const longest = (it) => { let n = 0; for (const l of it.lods) { let c = 0; for (let k = 1; k < l.length; k += 2) c += l[k];
  if (c > n) n = c; } return n; };
export class LodIndex {
  /**
   * source: the Builder that holds the ranges (its index array may be replaced as it grows), or a full Uint32Array
   * always: [start, count] drawn every time. items: Item[], see CONTRACTS 10.7; or o.groups: several lists, each of which may still grow
   */
  constructor(source, always, items, o = {}) {
    this.src = source; this.always = always; this.groups = o.groups ?? [items]; this.shade = !!o.shade; let n = always[1];
    for (const g of this.groups) for (const i of g) n += longest(i);
    this.state = new Int8Array(1024).fill(-2); this.start = new Int32Array(1024); this.known = 0; this.sizes = this.groups.map(() => 0);
    this.from = 1e9; this.hot = false; this.last = -1e9; this.visible = 0; this.near = 0;
    this.make(Math.max(n, o.room ?? 0)); this.count = always[1];
    this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(new THREE.Vector3(), 1.3);
  }
  make(n) {
    const was = this.index?.array, [s, c] = this.always, src = this.src.idx ?? this.src;
    this.index = new THREE.BufferAttribute(new Uint32Array(n), 1); this.index.setUsage(THREE.DynamicDrawUsage);
    if (was) this.index.array.set(was); else this.index.array.set(src.subarray(s, s + c));
  }
  /**
   * near: distance (at 30 degrees, 900 px high) under which full detail is used. first: the first item whose parts have changed, or -1.
   * now: this very frame, whatever the clock says. True: index and count have changed.
   */
  update(cam, near, first = -1, now = false) {
    const k = cam ? Math.tan(cam.fov * Math.PI / 360) / 0.268 : 1, S = this.s.center; let from = first < 0 ? 1e9 : first, hot = first >= 0,
      turned = 0, i = 0; this.visible = this.near = 0;
    if (cam) this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let g = 0; g < this.groups.length; g++) {
      // a list that has grown pushes everybody after it along
      const list = this.groups[g], n = list.length, was = this.sizes[g];
      if (n !== was) { from = Math.min(from, i + Math.min(n, was)); this.sizes[g] = n; }
      for (let q = 0; q < n; q++, i++) {
        const it = list[q], e = it.root.matrixWorld.elements; let st = -1; if (i + 1 >= this.state.length) this.widen();
        if (!it.hidden) {
          if (this.shade) st = 0; else {
            S.set(e[12], e[13] + 0.8, e[14]); if (this.f.intersectsSphere(this.s)) { const d = S.distanceTo(cam.position) * k,
              h = this.state[i]; st = d < near * (h === 0 ? 1.08 : 1) ? 0 : d < near * 1.9 * (h === 1 ? 1.08 : 1) ? 1 : 2; } }
        }
        if (!this.shade) it.seen = st >= 0; if (st >= 0) { this.visible++; if (!st) this.near++; }
        if (st !== this.state[i]) { this.state[i] = st; turned++; if (i < from) from = i; }
      }
    }
    if (from < this.from) this.from = from; if (hot) this.hot = true; if (this.from === 1e9) return false;
    // A change of hands may wait three frames, somebody walking into the picture ten: rewriting costs a phone some milliseconds.
    // After a cut everybody is new, and nobody waits.
    const t = performance.now(); if (!now && turned < 24 && t - this.last < (this.hot ? 48 : 180)) return false;
    this.last = t; this.write(this.from); this.from = 1e9; this.hot = false; return true;
  }
  widen() { const n = this.state.length * 2, a = new Int8Array(n).fill(-2), b = new Int32Array(n); a.set(this.state); b.set(this.start);
    this.state = a; this.start = b; }
  /** Everything before the first change stays where it is. */
  write(from) {
    const src = this.src.idx ?? this.src; let o = this.always[1], i = 0;
    for (let g = 0; g < this.groups.length; g++) for (let q = 0; q < this.groups[g].length; q++, i++) {
      if (i < from) continue; if (i === from && i && i <= this.known) o = this.start[i]; this.start[i] = o;
      const st = this.state[i], it = this.groups[g][q]; if (st < 0) continue;
      const l = this.shade ? it.shade ?? it.lods[it.lods.length - 1] : it.lods[Math.min(st, it.lods.length - 1)];
      for (let k = 0; k < l.length; k += 2) { const c = l[k + 1]; if (!c) continue;
        if (o + c > this.index.array.length) this.make(Math.ceil((o + c) * 1.4));
        this.index.array.set(src.subarray(l[k], l[k] + c), o); o += c; }
    }
    const a = from && from <= this.known ? this.start[from] : this.always[1];
    this.known = i; this.start[i] = this.count = o;
    if (o > a) { this.index.addUpdateRange(a, o - a); this.index.needsUpdate = true; }
  }
}
