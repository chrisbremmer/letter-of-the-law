// The house camera. Named shots, drag to orbit, wheel or pinch to come closer, optional follow. Limits keep the wings
// of the stage out of sight: never let another module move the camera past them.
import * as THREE from 'three';
export const LIMITS = { az: [-0.72, 0.46], el: [0.17, 0.98], d: [8, 74], x: [-20, 26], z: [-15, 10] };
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, [a, b]) => Math.min(b, Math.max(a, v)), ss = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// az 0 looks straight at the stage; negative stands house left. d is for a 30 degree lens. ap = lens blur.
export const SHOTS = {
  wide: { t: V(6.6, 6.3, -2.0), az: -0.34, el: 0.375, d: 64, fov: 30, ap: 0.16, drift: 0.03, focus: -4 },
  play: { t: V(15.6, 3.2, 3.4), az: -0.3, el: 0.47, d: 31, fov: 30, ap: 0.2, drift: 0.03, focus: -1 },
  close: { t: V(15.1, 2.35, 7.9), az: -0.17, el: 0.235, d: 11.0, fov: 30, ap: 0.34, drift: 0.05, focus: 0.2 },
};
export const TALL = { // portrait: aimed so the square sits above the paper
  wide: { t: V(11.6, 3.0, -1.6), az: -0.3, el: 0.53, d: 74, fov: 34, ap: 0.14, drift: 0.025, focus: -2 },
  play: { t: V(14.3, 0.9, 5.4), az: -0.24, el: 0.60, d: 38, fov: 34, ap: 0.16, drift: 0.025, focus: -1 },
  close: { t: V(14.4, 1.7, 7.6), az: -0.2, el: 0.34, d: 17, fov: 34, ap: 0.28, drift: 0.04, focus: 0.2 },
};
export class StageCamera {
  constructor(el) {
    this.cam = new THREE.PerspectiveCamera(30, 1.6, 3, 170); this.name = 'wide'; this.k = 1; this.off = { az: 0, el: 0, zoom: 1, x: 0, z: 0 }; this.vel = { az: 0, el: 0 }; this.follow = null; this.cur = null; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (el) this.listen(el);
  }
  shot() { return (innerWidth / innerHeight < 0.9 ? TALL : SHOTS)[this.name]; }
  go(name, now) { this.name = SHOTS[name] ? name : 'wide'; this.from = this.cur && { ...this.cur, t: this.cur.t.clone() }; this.off = { az: 0, el: 0, zoom: 1, x: 0, z: 0 }; this.follow = null; this.k = now || this.calm || !this.from ? 1 : 0; }
  listen(el) {
    const P = new Map(); let gap = 0; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); gap = 0; });
    el.addEventListener('pointermove', (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; P.set(e.pointerId, [e.clientX, e.clientY]); const o = this.off;
      if (P.size > 1) { const [a, c] = [...P.values()], g = Math.hypot(a[0] - c[0], a[1] - c[1]); if (gap) o.zoom *= gap / g; gap = g; this.pan(dx / 2, dy / 2); } else if (e.buttons === 2 || e.shiftKey) this.pan(dx, dy); else { o.az -= dx * 0.0032; o.el += dy * 0.0026; } });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { P.delete(e.pointerId); gap = 0; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.off.zoom *= Math.exp(e.deltaY * 0.0011); }, { passive: false }); el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  pan(dx, dy) { const s = (this.cur?.d ?? 40) * 0.0011, a = this.cur?.az ?? 0; this.off.x -= (Math.cos(a) * dx + Math.sin(a) * dy) * s; this.off.z -= (-Math.sin(a) * dx + Math.cos(a) * dy) * s; }
  update(t, dt) {
    const w = this.shot(), o = this.off, tgt = w.t.clone(); this.k = Math.min(1, this.k + dt / 2.4); if (this.follow) { tgt.copy(this.follow.root.position); tgt.y += 0.9; }
    tgt.x = clamp(tgt.x + o.x, LIMITS.x); tgt.z = clamp(tgt.z + o.z, LIMITS.z); o.x = tgt.x - (this.follow ? this.follow.root.position.x : w.t.x); o.z = tgt.z - (this.follow ? this.follow.root.position.z : w.t.z);
    o.az = clamp(w.az + o.az, LIMITS.az) - w.az; o.el = clamp(w.el + o.el, LIMITS.el) - w.el; o.zoom = clamp(w.d * o.zoom, LIMITS.d) / w.d; const d1 = w.d * o.zoom, e = ss(this.k), F = this.k < 1 && this.from, mix = (a, b) => (F ? a + (b - a) * e : b), g = {};
    g.t = F ? this.from.t.clone().lerp(tgt, e) : tgt; g.az = mix(F?.az, w.az + o.az); g.el = mix(F?.el, w.el + o.el); g.d = F ? Math.exp(mix(Math.log(F.d), Math.log(d1))) : d1; for (const n of ['fov', 'ap', 'focus', 'drift']) g[n] = mix(F?.[n], w[n]); this.cur = g;
    const dr = this.calm ? 0 : g.drift, az = g.az + Math.sin(t * 0.07) * dr, el = g.el + Math.sin(t * 0.05 + 1) * dr * 0.2, c = this.cam; c.position.set(g.t.x + Math.sin(az) * Math.cos(el) * g.d, Math.max(1.9, g.t.y + Math.sin(el) * g.d), g.t.z + Math.cos(az) * Math.cos(el) * g.d); c.lookAt(g.t); c.fov = g.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); return { ...g, az };
  }
}
