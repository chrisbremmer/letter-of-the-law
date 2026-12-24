// The house camera. Named shots, drag to orbit, wheel or pinch to come closer, follow somebody. Limits keep the wings of the
// stage out of sight: never let another module move the camera past them. Made by stage.js, which calls update() once a frame.
import * as THREE from 'three';
import { LIMITS, EYE, FREE } from './eye.js';
export { LIMITS };
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, [a, b]) => Math.min(b, Math.max(a, v)),
  ss = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// az 0 looks straight at the stage; negative stands house left. d is for a 30 degree lens. ap = lens blur.
// lean: how far the shot goes from its own place towards what it is asked to show. steep: how much higher it stands behind other houses.
export const SHOTS = {
  wide: { t: V(6.6, 6.3, -2.0), az: -0.34, el: 0.375, d: 64, fov: 30, ap: 0.16, drift: 0.03, focus: -4, lean: 0 },
  play: { t: V(15.6, 3.2, 3.4), az: -0.3, el: 0.47, d: 31, fov: 30, ap: 0.2, drift: 0.03, focus: -1, lean: 0 },
  close: { t: V(15.1, 2.35, 7.9), az: -0.17, el: 0.235, d: 11.0, fov: 30, ap: 0.34, drift: 0.05, focus: 0.2, lean: 0 },
  arch: { t: V(18.2, 2.5, -1.2), az: -0.2, el: 0.33, d: 15, fov: 30, ap: 0.26, drift: 0.035, focus: 0, lean: 0.2 },
  quay: { t: V(2.4, 1.5, 3.6), az: -0.26, el: 0.42, d: 27, fov: 30, ap: 0.2, drift: 0.03, focus: 0, lean: 0.6 },
  granary: { t: V(-14.4, 3.5, -3.2), az: 0.12, el: 0.34, d: 20, fov: 30, ap: 0.22, drift: 0.03, focus: 0, lean: 0.15 },
  stalls: { t: V(17.2, 2.0, 4.4), az: -0.24, el: 0.4, d: 20, fov: 30, ap: 0.24, drift: 0.035, focus: 0, lean: 0.35 },
  court: { t: V(13, 11.4, -15.0), az: -0.16, el: 0.44, d: 24, fov: 30, ap: 0.2, drift: 0.03, focus: 0, lean: 0.15 },
  lane: { t: V(10, 5.0, -4), az: -0.22, el: 0.42, d: 17, fov: 30, ap: 0.24, drift: 0.035, focus: 0, lean: 1, steep: 0.36 },
  face: { t: V(15.1, 2.35, 7.9), az: -0.14, el: 0.26, d: 7.4, fov: 30, ap: 0.3, drift: 0.04, focus: 0.1, lean: 1, steep: 0.2 },
};
export const TALL = { // portrait
  wide: { t: V(11.6, 3.0, -1.6), az: -0.3, el: 0.53, d: 74, fov: 34, ap: 0.14, drift: 0.025, focus: -2, lean: 0 },
  play: { t: V(14.3, 0.9, 5.4), az: -0.24, el: 0.60, d: 38, fov: 34, ap: 0.16, drift: 0.025, focus: -1, lean: 0 },
  close: { t: V(14.4, 1.7, 7.6), az: -0.2, el: 0.34, d: 17, fov: 34, ap: 0.28, drift: 0.04, focus: 0.2, lean: 0 },
  arch: { t: V(18.3, 2.2, -0.9), az: -0.16, el: 0.42, d: 21, fov: 34, ap: 0.22, drift: 0.03, focus: 0, lean: 0.4 },
  quay: { t: V(2.4, 1.2, 4.0), az: -0.22, el: 0.52, d: 33, fov: 34, ap: 0.18, drift: 0.025, focus: 0, lean: 0.8 },
  granary: { t: V(-14.6, 2.0, -3.0), az: 0.1, el: 0.42, d: 28, fov: 34, ap: 0.2, drift: 0.025, focus: 0, lean: 0.3 },
  stalls: { t: V(16.4, 1.6, 4.6), az: -0.2, el: 0.5, d: 28, fov: 34, ap: 0.2, drift: 0.03, focus: 0, lean: 0.55 },
  court: { t: V(13, 11.0, -14.8), az: -0.14, el: 0.5, d: 32, fov: 34, ap: 0.18, drift: 0.025, focus: 0, lean: 0.3 },
  lane: { t: V(10, 4.6, -4), az: -0.18, el: 0.5, d: 23, fov: 34, ap: 0.22, drift: 0.03, focus: 0, lean: 1, steep: 0.3 },
  face: { t: V(14.4, 1.7, 7.6), az: -0.14, el: 0.3, d: 10.5, fov: 34, ap: 0.26, drift: 0.035, focus: 0.1, lean: 1, steep: 0.2 },
};
export class StageCamera {
  /** el: the canvas, for wheel and pinch. Everything done with one finger comes through drag(). */
  constructor(el) {
    this.cam = new THREE.PerspectiveCamera(30, 1.6, 3, 170); this.name = 'wide'; this.k = 1; this.ms = 2400;
      this.off = { az: 0, el: 0, zoom: 1, x: 0, z: 0 }; this.follow = null; this.aim = null; this.cur = null; this.tall = false;
    this.motion = matchMedia('(prefers-reduced-motion: reduce)'); this.inset = { x: 0, y: 0, k: 1 }; this.want = { x: 0, y: 0, k: 1 };
      this.w = this.h = 1; this.climb = 0; this.stop = el ? this.listen(el) : () => 0;
  }
  get calm() { return this.motion.matches || document.documentElement.dataset.motion === 'off'; }
  shot() { return (this.tall ? TALL : SHOTS)[this.name]; }
  /** The shots without a place of their own: the director writes in eye.js where they stand, and may think again while they are on. */
  free(dt) {
    const e = EYE[this.name], q = this.freshEye || this.calm ? 1 : Math.min(1, dt * 2.6), f = (this.own ??= { t: V(0, 0, 0), az: 0, el: 0,
      d: 9,
      fov: 30, ap: 0.3, focus: 0, drift: 0.012, lean: 0 }); this.freshEye = false;
    if (this.name === 'close' && q < 1) return f;                                // whoever watches a company is not dragged to another
    f.t.x += (e.x - f.t.x) * q; f.t.y += (e.y - f.t.y) * q; f.t.z += (e.z - f.t.z) * q;
      for (const n of ['az', 'el', 'd', 'fov', 'ap']) f[n] += (e[n] - f[n]) * q; return f; }
  /** aim: a point on the ground { x, y, z }, or something with a root to keep up with, or null */
  go(name, { aim = null, ms = 2400, cut = false } = {}) {
    if (FREE.has(this.name) && this.name === name && !cut) return;              // it is there already, and eases by itself
    this.name = SHOTS[name] || FREE.has(name) ? name : 'play'; this.freshEye = true; this.climb = EYE.climb; EYE.climb = 0;
      this.from = this.cur && { ...this.cur, t: this.cur.t.clone() };
      this.off = { az: 0, el: 0, zoom: 1, x: 0, z: 0 }; this.aim = aim; this.fresh = true; this.ms = Math.max(1, ms);
      this.k = cut || this.calm || !this.from ? 1 : 0;
  }
  /** Keep somebody in the middle until told otherwise. who: { root } or null */
  keep(who) { if (this.follow === who) return; this.from = this.cur && { ...this.cur, t: this.cur.t.clone() }; this.follow = who;
    this.ms = 1100; this.k = this.calm || !this.from ? 1 : 0; }
  drag(dx, dy) { this.off.az -= dx * 0.0032; this.off.el += dy * 0.0026; }
  pan(dx, dy) { const s = (this.cur?.d ?? 40) * 0.0011, a = this.cur?.az ?? 0; this.off.x -= (Math.cos(a) * dx + Math.sin(a) * dy) * s;
    this.off.z -= (-Math.sin(a) * dx + Math.cos(a) * dy) * s; }
  listen(el) {
    const P = new Map(); let gap = 0; el.style.touchAction = 'none';
    const on = { pointerdown: (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; }, pointerup: (e) => { P.delete(e.pointerId);
      gap = 0; },
      pointermove: (e) => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
        p[0] = e.clientX; p[1] = e.clientY;
        if (P.size > 1) { const [a, c] = [...P.values()], g = Math.hypot(a[0] - c[0], a[1] - c[1]);
          if (gap && g) this.off.zoom *= gap / g; gap = g; this.pan(dx / 2, dy / 2); } },
      wheel: (e) => { e.preventDefault(); this.off.zoom *= Math.exp(e.deltaY * 0.0011); } }; on.pointercancel = on.pointerup;
    for (const n in on) el.addEventListener(n, on[n], { passive: n !== 'wheel' });
      return () => { for (const n in on) el.removeEventListener(n, on[n]); };
  }
  /** Size of the picture, and the edges covered by paper, all in CSS pixels. The subject moves to the middle of what is left. */
  size(w, h, box = {}) {
    this.w = w; this.h = h; this.tall = w / h < 0.9; const l = box.left ?? 0, r = box.right ?? 0, t = box.top ?? 0, b = box.bottom ?? 0,
      fw = Math.max(0.35, (w - l - r) / w), fh = Math.max(0.35, (h - t - b) / h);
    // the tall shots already leave a fifth of the height for paper
    this.want.x = (r - l) / 2 / w; this.want.y = (b - t) / 2 / h - (this.tall ? 0.08 : 0);
      this.want.k = Math.max(1, Math.min(1.35, this.tall ? 0.8 / fh : 0.9 / Math.min(fw * 1.25, fh * 1.1))); this.cam.aspect = w / h;
  }
  update(t, dt) {
    const free = FREE.has(this.name) || (this.name === 'close' && EYE.close.on), w = free ? this.free(dt) : this.shot(), o = this.off,
      tgt = (this.tgt ??= V(0, 0, 0)).copy(w.t); this.k = Math.min(1, this.k + dt * 1000 / this.ms);
      let up = 0;
    const a = this.follow ?? this.aim; if (a) {
      const e = a.root?.matrixWorld.elements, x = e ? e[12] : a.x, y = e ? e[13] : a.y, z = e ? e[14] : a.z,
        lean = this.follow ? 1 : w.lean ?? 0, S = (this.soft ??= { x, y, z }), q = this.fresh || this.calm ? 1 : Math.min(1, dt * 5);
      S.x += (x - S.x) * q; S.y += (y - S.y) * q; S.z += (z - S.z) * q; this.fresh = false; tgt.x += (S.x - tgt.x) * lean;
        tgt.y += (S.y + 0.85 - tgt.y) * lean; tgt.z += (S.z - tgt.z) * lean;
      // streets behind other houses are looked down into; the quay, the square and the court's terrace are open in front
      const hid = S.z < -6 && S.y < 8.4 ? 1 : S.z < -12 ? 0.8 : 0; up = (this.follow ? 0.3 : w.steep ?? 0) * hid; }
    const cx = tgt.x, cz = tgt.z; tgt.x = clamp(tgt.x + o.x, free ? wider(LIMITS.x, cx) : LIMITS.x); tgt.z = clamp(tgt.z + o.z, LIMITS.z); o.x = tgt.x - cx;
      o.z = tgt.z - cz;
    const e0 = w.el + up, d0 = this.follow ? Math.min(w.d, this.tall ? 20 : 15) : w.d; o.az = clamp(w.az + o.az, LIMITS.az) - w.az;
      o.el = clamp(e0 + o.el, free ? wider(LIMITS.el, e0) : LIMITS.el) - e0; o.zoom = clamp(d0 * o.zoom, LIMITS.d) / d0;
    const d1 = d0 * o.zoom, e = ss(this.k), F = this.k < 1 && this.from, mix = (p, q) => (F ? p + (q - p) * e : q), g = (this.cur ??= {
      t: V(0, 0, 0) });
    if (F) g.t.copy(F.t).lerp(tgt, e); else g.t.copy(tgt); g.az = mix(F?.az, w.az + o.az); g.el = mix(F?.el, e0 + o.el);
      g.d = F ? Math.exp(mix(Math.log(F.d), Math.log(d1))) : d1; for (const n of KEYS) g[n] = mix(F?.[n], w[n]);
    // the free shots know how large they want their subject, so paper moves them aside but does not send them back
    g.back = mix(F?.back ?? 1, free ? 0 : 1); const hump = F ? 4 * e * (1 - e) * this.climb : 0;
    // paper that comes and goes moves the picture aside: starting gently as well as stopping gently
    const I = this.inset, W = this.want, v = (this.push ??= { x: 0, y: 0, k: 0 }), s = Math.min(dt, 0.05);
    for (const n of ['x', 'y', 'k']) if (!this.set || this.calm) { I[n] = W[n]; v[n] = 0; }
      else { v[n] += (49 * (W[n] - I[n]) - 14 * v[n]) * s; I[n] += v[n] * s; }
    this.set = true;
    const dr = this.calm ? 0 : g.drift, az = g.az + Math.sin(t * 0.07) * dr, el = Math.min(1.2,
      g.el + hump * 0.55) + Math.sin(t * 0.05 + 1) * dr * 0.2,
      D = g.d * (1 + (I.k - 1) * g.back) * (1 + hump * 0.7),
      c = this.cam;
    c.position.set(g.t.x + Math.sin(az) * Math.cos(el) * D, Math.max(1.9, g.t.y + Math.sin(el) * D),
      g.t.z + Math.cos(az) * Math.cos(el) * D); c.lookAt(g.t); c.fov = g.fov;
    if (Math.abs(I.x) + Math.abs(I.y) > 1e-3) c.setViewOffset(this.w, this.h, I.x * this.w, I.y * this.h, this.w, this.h);
      else if (c.view?.enabled) c.clearViewOffset(); else c.updateProjectionMatrix(); c.updateMatrixWorld(); g.dist = D; g.turn = az;
    const N = EYE.now; N.at = true; N.x = c.position.x; N.y = c.position.y; N.z = c.position.z; N.tx = g.t.x; N.ty = g.t.y; N.tz = g.t.z;
      N.az = g.az; N.el = g.el; N.d = g.d; return g;
  }
}
/** The shots that show/lead.js has worked out may stand a little beyond the limits: from close by there is no edge to see. */
const wider = ([a, b], v) => [Math.min(a, v), Math.max(b, v)];
const KEYS = ['fov', 'ap', 'focus', 'drift'];
