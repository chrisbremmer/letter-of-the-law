// What the week does to the town's own wood: blinds, swinging doors, lit windows and lamps, sacks and the chest at the Granary, notices,
// repainted boards. Made by stage.js from the lists that town.js returns; apply() reads snapshot.sites, signs and notices every frame.
import * as THREE from 'three';
import { L, rng, vary } from './builder.js';
import { P } from './kit.js';
import { ground } from './layout.js';
import { SITES } from '../data/sites.js';
import { NOTICES, SIGNS } from './print.js';
const TINY = 1e-4, ARCH = 39, STONE = 38, SINGLE_FILE = 2; // SINGLE_FILE: the gag of snapshot.sets that opens a door
// one sync at no size, then asleep
const hide = (o) => { if (o.sleep) return; if (o.scale.x <= TINY * 2) o.sleep = true; else o.scale.setScalar(TINY); };
const show = (o, s = 1) => { o.sleep = false; o.scale.setScalar(s); };

/** 64 sites and the boats after them, one texel each: red windows, green lamps. The town's shader reads it (material.js, vLit). */
export function siteLights() {
  const d = new Uint8Array(80 * 4), t = new THREE.DataTexture(d, 80, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true;
  const put = (i, v) => { if (d[i] === v) return false; d[i] = v; return true; };
  return { tex: t, data: d, apply(snapshot, boats, base) {
    const { windows, lamp } = snapshot.sites; let on = false; for (let i = 0; i < 64; i++) { on = put(i * 4, windows[i]) || on;
      on = put(i * 4 + 1, lamp[i]) || on; }
    for (let i = 0; i < boats.length; i++) on = put((base + i) * 4 + 1, boats[i].lamp ?? 0) || on; if (on) t.needsUpdate = true; } };
}

/** b: the moving Builder. town: what buildTown returned. print: the second atlas. */
export function createFixtures(b, rig, town, print) {
  const r = rng(4242), atlas = b.atlas, on = (o, f) => { b.bone = o.idx; f(); b.bone = 0; }, blinds = [], doors = [], notices = [],
    signs = [], sacks = [];
  // ---- blinds: slats that come down over a ground-floor window from under its lintel
  for (const f of town.fronts) {
    r.set(900 + f.site * 13); const o = rig.add(), c = vary(r.pick([P.teal, P.green, P.rust, P.navy, 0x7a5230, 0x8a6238]), r, 0.06),
      h = f.h + 0.04, n = Math.max(3, Math.round(h / 0.17));
    o.position.set(f.p.x + Math.sin(f.yaw) * 0.075, f.p.y + f.h + 0.02, f.p.z + Math.cos(f.yaw) * 0.075); o.rotation.y = f.yaw;
    on(o, () => { for (let i = 0; i < n; i++) { b.paint(c, 0.6);
      b.at(0, -h * (i + 1) / n, 0, 0, 0.12, 0, 1, () => b.box(f.w + 0.02, h / n + 0.01, 0.022, { b: 0, skip: 'zxX' }));
      } b.walnut(0x5a3c28); b.at(0, -h - 0.02, 0.012, () => b.box(f.w + 0.05, 0.05, 0.045, { b: 0.008 })); });
    o.scale.y = 0.02; blinds.push({ o, site: f.site, k: 0 });
  }
  // ---- doors under the street: the leaf hangs on its left edge and swings out
  for (const s of town.swings) {
    const o = rig.add(); r.set(700 + s.site); o.position.copy(s.p); on(o, () => {
      for (let i = 0; i < 5; i++) { const x = s.w * (i + 0.5) / 5, q = x - s.R; b.paint(vary(s.c, r, 0.05), 0.75);
        b.at(x, 0, 0, () => b.box(s.w / 5 - 0.012, s.sp + Math.sqrt(Math.max(0, s.R * s.R - q * q)) - 0.05, 0.05, { b: 0.012, g: 1 })); }
      for (const z of [-1, 1]) { b.iron(); for (const y of [0.3, 0.95]) b.at(s.w * 0.38, y, z * 0.035, () => b.box(s.w * 0.7, 0.06, 0.02,
        { b: 0 })); b.brass(); b.at(s.w * 0.86, 0.66, z * 0.05, () => b.ball(0.045, 8, 6)); } });
    doors.push({ o, site: s.site, k: 0, one: 0 });
  }
  // ---- six places for a law, twelve for a board
  b.atlas = print.uv;
  for (let i = 0; i < NOTICES; i++) { const p = town.posts[i], o = rig.add(), h = p.w * 224 / 170;
    o.position.set(p.p.x + Math.sin(p.yaw) * 0.012, p.p.y, p.p.z + Math.cos(p.yaw) * 0.012); o.rotation.y = p.yaw;
    o.rotation.z = (r() - 0.5) * 0.07;
    on(o, () => { b.panel(`notice${i}`, p.w, { layer: L.PRINT }); b.mt(0xb02a20, L.SKIN, 0.3, 0, 0);
      b.at(0, h - 0.03, 0.012, () => b.ball(0.026, 7, 5)); }); o.scale.setScalar(TINY); notices.push({ o, h, law: null }); }
  for (let i = 0; i < SIGNS; i++) { const o = rig.add(), post = rig.add(o);
    on(o, () => { b.walnut(0x3b2c26); b.box(1.36, 0.44, 0.05, { b: 0.015 });
    b.at(0, -0.02, 0.027, () => b.panel(`sign${i}`, 1.26, { layer: L.PRINT })); });
    on(post, () => { b.walnut(0x3b2c26); for (const e of [-1, 1]) b.at(e * 0.5, -1.6, -0.06, () => b.box(0.08, 2.0, 0.08, {
    b: 0.01, g: 1 })); }); o.scale.setScalar(TINY); signs.push({ o, post, site: -1 }); }
  b.atlas = atlas;
  // ---- the town's grain and the town's money, by the Granary door
  for (const [x, y, z, s] of [[-14.55, 0, -3.58, 1], [-18.75, 0, -3.5, 1], [-14.08, 0, -3.52, 0.95], [-19.2, 0, -3.42, 0.95],
    [-13.62, 0, -3.6, 0.95], [-14.32, 0.4, -3.56, 0.9], [-18.98, 0.4, -3.46, 0.9], [-13.86, 0.4, -3.56, 0.9]]) {
    const o = rig.add(); o.position.set(x, 1 + y, z); o.rotation.y = r() * 6; on(o, () => { b.linen(vary(0xc8ae7e, r, 0.1));
      b.lathe([[0, 0], [0.2, 0.02], [0.25, 0.14], [0.23, 0.32], [0.12, 0.44], [0.06, 0.47], [0.1, 0.55], [0, 0.53]], 10, {
      flute: 0.04, fn: 5 }); }); o.scale.setScalar(TINY); sacks.push({ o, s }); }
  const box = rig.add(), gold = rig.add(box); box.position.set(-17.75, 1, -3.45); box.rotation.y = 0.15;
  on(box, () => { b.walnut(0x5a3a22); b.box(0.72, 0.36, 0.44, { b: 0.02 }); b.iron(0x4a4640);
    for (const x of [-0.26, 0.26]) b.at(x, -0.005, 0, () => b.box(0.06, 0.38, 0.46, { b: 0 })); b.walnut(0x5a3a22);
    b.at(0, 0.38, -0.22, 0, -1.15, 0, 1, () => { b.at(0, 0, 0.22, () => b.box(0.72, 0.1, 0.44, { b: 0.03 })); }); b.brass();
    b.at(0, 0.24, 0.225, () => b.box(0.1, 0.12, 0.03, { b: 0.01 })); });
  on(gold, () => { b.brass(0xe6b44a, 0.24); b.at(0, 0.0, 0, () => b.ball(0.3, 14, 6, { sy: 0.55, sq: 0.6, flute: 0.05, fn: 11 }));
    for (let i = 0; i < 12; i++) b.at((r() - 0.5) * 0.46, 0.1 + r() * 0.06, (r() - 0.5) * 0.24, r() * 6, r() - 0.5, r() - 0.5, 1,
    () => b.cyl(0.045, 0.014, 9, { b: 0 })); });

  const ease = (q, want, dt, rate) => { q.k += Math.max(-dt * rate, Math.min(dt * rate, want - q.k)); return q.k; };
  const v = new THREE.Vector3();
  return {
    notices, signs,
    apply(snapshot, dt, print2 = print) {
      const S = snapshot.sites, sets = snapshot.sets; let open = -1; for (let i = 0; i < sets.n;
        i++) if (sets.gag[i] === SINGLE_FILE) open = sets.a[i];
      for (const q of blinds) { q.o.scale.y = 0.02 + 0.98 * ease(q, q.site === open ? 0 : S.shutters[q.site] / 255, dt, 0.9); }
      for (const q of doors) { const sh = S.shutters[q.site]; q.one = sh === 1 ? q.one + dt : 0;
        // exactly 1, and not just in passing on the way to 0: the director wants what is under the arch to be seen
        const want = q.site === open ? 1 : q.site === ARCH ? (q.one > 0.6 ? 1 : sh < 60 ? 0.22 : 0) : 1 - sh / 255;
        q.o.rotation.y = -2.0 * ease(q, want, dt, 0.8); }
      for (let i = 0; i < sacks.length; i++) { const q = sacks[i]; if (snapshot.sacks * sacks.length > i + 0.2) show(q.o, q.s);
        else hide(q.o); }
      gold.position.y = 0.08 + 0.26 * snapshot.chest; gold.sleep = false;
      for (let i = 0; i < NOTICES; i++) { const q = notices[i], n = snapshot.notices[i]; q.law = n ? n.law : null;
        if (!n) { hide(q.o); continue; } print2.set(i, NOTE(n)); if (print2.ready('notice', i)) show(q.o); else hide(q.o); }
      for (let i = 0; i < SIGNS; i++) {
        const q = signs[i], n = snapshot.signs[i], s = n ? SITES[n.site] : null; if (!s || (!s.sign && s.id !== STONE)) { q.site = -1;
          hide(q.o); continue; }
        if (q.site !== n.site) { q.site = n.site; if (s.sign) { q.o.position.set(s.sign.x + Math.sin(s.sign.yaw) * 0.075, s.sign.y - 0.22,
          s.sign.z + Math.cos(s.sign.yaw) * 0.075); q.o.rotation.y = s.sign.yaw; } else {
          q.o.position.set(s.door.x + 0.58, ground(s.door.x, s.door.z) + 0.12, s.door.z + 0.28); q.o.rotation.y = 0.18; }
          q.big = s.sign ? (s.kind === 'cellar' ? 0.83 : 1) : 0.58; q.post.scale.setScalar(s.kind === 'pitch' ? 1 : TINY); }
        MARK.text = n.words; print2.set(i, MARK); if (print2.ready('sign', i)) show(q.o, q.big); else hide(q.o);
      }
    },
    /** A law's middle on the wall, for picking. Null when the place is empty. */
    noticeAt(i) { const q = notices[i]; return q.law === null || q.o.sleep ? null : v.set(q.o.position.x, q.o.position.y + q.h / 2,
      q.o.position.z); },
  };
}
const MARK = { kind: 'sign', text: '' }, SHEET = { kind: 'notice', text: '', toWit: null, struck: false };
const NOTE = (n) => { SHEET.text = n.text; SHEET.toWit = n.toWit; SHEET.struck = n.struck; return SHEET; };
