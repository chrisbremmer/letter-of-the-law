// Set pieces: the wood around a sight gag. show/gags.js decides that there is one, where, and how far it has got; this file holds the
// shapes and puts them there. createSets() is called by stage.js (CONTRACTS 10.7). Wave 1: hutches, queue, single file, lend.
// People and animals of a gag come through the snapshot like all others. The animals behind these bars are part of the wood, one lot for
// each hutch, and a hutch stands only while the log has the animals for it. Wood does not swell out of the ground: it is set down, lands
// with a knock and stands still, except when whatever is inside throws itself about.
import { L, rng, vary } from './builder.js';
import { ground } from './layout.js';
import { SITES } from '../data/sites.js';
import { catShape, coat, gooseShape, henShape, pigShape, ratShape } from './beasts.js';
import { beat, round } from './people.js';
import { cageShape, pramShape } from './props.js';

const HUTCHES = 0, QUEUE = 1, FILE = 2, LEND = 3;         // rows of GAG_IDS in show/gags.js
const HIGH = 4, WIDE = 2, STEP = 0.535, ARCH = 39, TINY = 1e-4;
// which side of its door has room: towards the middle of the house
const SIDE = SITES.map((s) => { if (!s.house) return 1;
  const d = (s.house.x - s.door.x) * Math.cos(s.door.yaw) - (s.house.z - s.door.z) * Math.sin(s.door.yaw); return d < -0.2 ? -1 : 1; });

// ---- shapes
/** Some animals to look at behind bars or over the edge of a pram. */
function lodgers(b, kind, n, at) {
  for (let i = 0; i < n; i++) { const [x, y, z, a, s = 1, up = 0] = at[i % at.length];
    b.at(x, y, z, a, -up, 0, s, () => { const c = kind ? coat(kind, i) : 0; if (kind === 0) ratShape(b);
    else if (kind === 1) catShape(b, c); else if (kind === 2) henShape(b, c, true); else if (kind === 3) pigShape(b, c);
    else gooseShape(b, true); }); }
}
const IN_HUTCH = [[[-0.13, 0.07, 0.03, 0.4, 1.15], [0.14, 0.07, 0.07, -0.6, 1.15], [0.02, 0.07, -0.1, 1.9, 1.1]],
  [[-0.02, 0.06, 0, 1.3, 0.74]], [[-0.12, 0.06, 0.02, 0.5, 0.86], [0.15, 0.06, -0.02, -0.5, 0.86]], [[0, 0.06, 0, 1.45, 0.72]],
  [[0, 0.06, 0, 1.3, 0.66]]];
const IN_PRAM = [[[-0.12, 0.42, -0.12, 2.6, 1.1, 0.5], [0.1, 0.42, -0.16, 3.5, 1.1, 0.5], [0.0, 0.42, 0.02, 3.0, 1.1, 0.5],
  [0.13, 0.42, 0.08, 3.3, 1.1, 0.5]], [[0, 0.4, -0.05, 2.9, 0.7, 0.1]], [[-0.08, 0.4, -0.12, 2.7, 0.8], [0.11, 0.4, 0.0, 3.4, 0.8]],
  [[0, 0.36, -0.03, 3.0, 0.62]], [[0, 0.36, -0.05, 2.9, 0.66]]];
function hutchShape(b) {
  b.raw(0xa8804f); for (const sx of [-0.31, 0.31]) for (const sz of [-0.2, 0.2]) b.at(sx, 0, sz,
    () => b.box(0.045, 0.52, 0.045, { b: 0.008, g: 1 })); b.box(0.66, 0.05, 0.45, { b: 0.01 });
    b.at(0, 0.48, 0, () => b.box(0.7, 0.045, 0.5, { b: 0.012 })); b.at(0, 0.05, -0.2, () => b.box(0.6, 0.43, 0.02, { b: 0 }));
  b.iron(0x5a564e); for (let i = 0; i < 8; i++) b.beam([-0.28 + i * 0.08, 0.05, 0.2], [-0.28 + i * 0.08, 0.48, 0.2], 0.012, 0.012,
    { b: 0 }); b.linen(0xd9b45a); b.at(0, 0.05, 0, () => b.ball(0.24, 10, 4, { sy: 0.18 }));
}
/** Where the clerk counts: a table on trestles, his ledger, a pen. The money is a bone of its own for every pile. */
function deskShape(b) {
  b.walnut(0x7a5230); b.at(0, 0.56, 0, () => b.box(0.72, 0.05, 0.36, { b: 0.012 }));
    for (const e of [-1, 1]) { b.beam([e * 0.3, 0, -0.13], [e * 0.27, 0.57, 0.08], 0.04, 0.04, { b: 0.006 });
    b.beam([e * 0.3, 0, 0.13], [e * 0.27, 0.57, -0.08], 0.04, 0.04, { b: 0.006 }); }
    b.beam([-0.28, 0.22, 0], [0.28, 0.22, 0], 0.035, 0.035, { b: 0 });
  b.paint(0x8c2f22, 0.3); b.at(0.2, 0.61, -0.02, 0.15,
    () => { b.box(0.27, 0.02, 0.2, { b: 0.004 }); b.linen(0xf5ead0);
    for (const e of [-1, 1]) b.at(e * 0.062, 0.02, 0, 0, 0, e * 0.08, 1, () => b.box(0.12, 0.014, 0.18, { b: 0.003 })); });
    b.mt(0x1c1a22, L.SKIN, 0.2, 0, 0); b.at(0.02, 0.61, -0.1,
    () => { b.cyl(0.03, 0.05, 9); b.linen(0xf6efe0); b.beam([0, 0.04, 0], [0.04, 0.2, -0.03], 0.006, 0.02, { b: 0 }); });
}
const coins = (b, r, j) => { b.brass(0xe6b44a, 0.24); const h = 3 + (j * 5) % 4;
  for (let i = 0; i < h; i++) b.at((r() - 0.5) * 0.012, i * 0.018, (r() - 0.5) * 0.012, () => b.cyl(0.042, 0.017, 10, { b: 0.003 }));
  if (j % 2) b.at(0.075, 0.003, 0.02, 0, 0, 0.1, 1, () => b.cyl(0.042, 0.016, 10, { b: 0.003 })); };
/** A cage with its front up, straw all over the step: they are out. */
function openCage(b, r) {
  cageShape(b, true, 0.46, 0.36, 0.36); b.iron(0x5a564e);
    b.at(0, 0.38, 0.18, 0, -2.0, 0, 1, () => { for (let i = 0; i < 6;
    i++) b.beam([-0.2 + i * 0.08, 0, 0], [-0.2 + i * 0.08, 0.33, 0], 0.012, 0.012, { b: 0 });
    b.beam([-0.21, 0.33, 0], [0.21, 0.33, 0], 0.014, 0.014, { b: 0 }); });
  b.linen(0xd9b45a); for (let i = 0; i < 9; i++) { const a = r() * 3.1, d = 0.24 + r() * 0.3, x = Math.cos(a) * d,
    z = 0.1 + Math.sin(a) * d; b.beam([x, 0.008, z], [x + (r() - 0.5) * 0.16, 0.012, z + (r() - 0.5) * 0.16], 0.012, 0.008, { b: 0 }); }
}

export function createSets(b, rig, opt = {}) {
  const phone = opt.tier === 'phone', levels = phone ? [0.5, 0.28] : [0.85, 0.29], items = [],
    pool = { hutch: [], pram: [], desk: [], coin: [], cage: [], way: [] }, todo = [], rows = new Array(24).fill(null);
  const plan = [['hutch', phone ? 8 : 16], ['pram', phone ? 2 : 4], ['desk', 2], ['coin', 16], ['cage', phone ? 6 : 10], ['way', 4]];
    for (let i = 0; i < 24; i++) for (const [what, n] of plan) if (i < n) todo.push(what);
  function carve(what) {
    const n = pool[what].length, o = rig.add(), keep = b.r,
      q = { what, n, o, row: -1, site: -1, j: 0, k: 0, kind: -1, used: false, more: null, knock: 0 }; o.sleep = true; b.bone = o.idx;
      pool[what].push(q); if (what === 'way') { b.bone = 0; return; }
    const cut = (f) => { const a = b.ni, seed = n * 13 + what.length * 101; b.r = rng(seed); round(b, () => f(rng(seed + 5)));
      return [a, b.ni - a]; };
    const lods = levels.map((f) => { b.q = f; const main = cut((r) => {
      if (what === 'hutch') hutchShape(b); else if (what === 'pram') pramShape(b, f > 0.5); else if (what === 'desk') deskShape(b);
      else if (what === 'coin') coins(b, r, n); else openCage(b, r); });
      if (what !== 'hutch' && what !== 'pram') return main; const at = what === 'hutch' ? IN_HUTCH : IN_PRAM; b.q = f * 0.6;
        (q.more ??= []).push(at.map((l, kind) => cut(() => lodgers(b, kind, f > 0.5 ? l.length : Math.min(2, l.length), l))));
        return [...main, 0, 0]; });
    b.q = 1; b.r = keep; b.bone = 0; q.item = { root: o, lods, hidden: true, changed: false }; items.push(q.item);
  }
  let clock = 0;
  /** The piece that stood here a moment ago, else a free one. j tells the hutches of one stack apart. */
  function take(what, site, j) {
    let spare = null; for (const q of pool[what]) { if (q.site === site && q.j === j && !q.used) { q.used = true; return q; }
      if (q.site < 0 && !spare) spare = q; }
    if (spare) { spare.site = site; spare.j = j; spare.k = 0; spare.used = true; } return spare;
  }
  const lodge = (q, kind) => { if (q.kind === kind) return; q.kind = kind;
    q.item.lods.forEach((l, i) => { const [a, n] = q.more[i][kind] ?? [0, 0]; l[2] = a; l[3] = n; }); q.item.changed = true; };
  /** Stands a piece beside a door: x along the wall, z out into the street. grow: 0 away, 1 there. */
  function stand(q, site, x, y, z, turn, grow, dt) {
    const d = SITES[site].door, c = Math.cos(d.yaw), s = Math.sin(d.yaw), o = q.o; q.k += Math.max(-dt * 4, Math.min(dt * 4, grow - q.k));
      const k = q.k, up = k <= 0 || k >= 1 ? 0 : (1 - k) * (1 - k) * 0.7, pop = k <= 0 ? TINY : Math.min(1, 0.5 + k * 1.4);
    const X = d.x + x * c + z * s, Z = d.z - x * s + z * c; o.position.set(X, ground(d.x, d.z) + y - 0.05 + up, Z);
      // knock: 1 as it lands, gone in half a second
      if (k >= 1 && q.knock > 0) q.knock = Math.max(0, q.knock - dt * 2.2); else if (k < 1) q.knock = 1;
      const t = clock * 0.45 + q.n * 5.3, stir = q.more ? Math.max(0, beat(t, q.n, 0.05) - 0.45) *
        Math.max(0, 1 - (t - Math.floor(t)) * 2.5) : 0,
        n = q.knock * q.knock * Math.sin((1 - q.knock) * 26) * 0.07 * (k >= 1 ? 1 : 0) + Math.sin(clock * 31 + q.n) * stir * 0.045;
      o.rotation.set(n * 0.5, d.yaw + turn + stir * Math.sin(clock * 23) * 0.03, n); o.scale.setScalar(pop);
  }
  function hutches(i, site, b0, k, dt) {
    // at the arch upwards first, or the stalls hide them
    const kind = Math.floor(b0 / 100), many = Math.min(b0 % 100, HIGH * WIDE), side = SIDE[site]; let first = null;
    for (let j = 0; j < many; j++) { const q = take('hutch', site, j); if (!q) break; lodge(q, kind);
      const tower = many <= 3 || site === ARCH, col = tower ? Math.floor(j / HIGH) : j % WIDE,
      up = tower ? j % HIGH : Math.floor(j / WIDE); stand(q, site, side * (0.98 + col * 0.73), up * STEP, -0.12,
      Math.sin(j * 2.7 + site) * 0.07, k * many > j + 0.01 ? 1 : 0, dt); first ??= q; }
    if (many > 1 && kind !== 3) { const q = take('pram', site, 0);
      if (q) { lodge(q, kind); stand(q, site, side * 1.2, 0, 0.46, side * -1.15, k > 0.35 ? 1 : 0, dt); } } rows[i] = first;
  }
  function queue(i, site, k, dt) {
    const l = SITES[site].queue; if (l.length < 2) return;
      const dx = l[0][0] - l[1][0], dz = l[0][1] - l[1][1], n = Math.hypot(dx, dz), x = l[0][0] + dx / n * 0.5,
      z = l[0][1] + dz / n * 0.5, yaw = Math.atan2(-dx, -dz), y = ground(x, z), q = take('desk', site, 0); if (!q) return;
      q.k = Math.min(1, q.k + dt * 3);
    q.o.position.set(x, y - 0.05, z); q.o.rotation.y = yaw; q.o.scale.setScalar(Math.max(TINY, q.k)); rows[i] = q;
    for (let j = 0; j < 8; j++) { if (k * 8 < j + 0.4) break; const m = take('coin', site, j); if (!m) break;
      m.k = Math.min(1, m.k + dt * 5); const lx = -0.3 + (j % 4) * 0.095, lz = -0.07 + Math.floor(j / 4) * 0.12, c = Math.cos(yaw),
      s = Math.sin(yaw); m.o.position.set(x + lx * c + lz * s, y - 0.05 + 0.61 + (1 - m.k) * 0.25, z - lx * s + lz * c);
      m.o.scale.setScalar(m.k > 0 ? 1 : TINY); }
  }
  /** A loan has no wood of its own. Its place on the street is that of the lender, so that a tap on the way finds it. */
  function lend(i, site, to, k, snap) {
    const q = take('way', site, to), A = SITES[site]?.door, Z = SITES[to]?.door; if (!q || !A || !Z) return;
      let x = A.x + (Z.x - A.x) * k, z = A.z + (Z.z - A.z) * k; const p = snap.people; let best = -1, d0 = 1e9;
    for (let j = 0; j < p.n; j++) { if (p.marks[j] & 1 || p.speed[j] < 2) continue; const d = Math.hypot(p.x[j] - x, p.z[j] - z);
      if (d < d0) { d0 = d; best = j; } } if (best >= 0 && d0 < 12) { x = p.x[best]; z = p.z[best]; }
      q.o.position.set(x, ground(x, z), z); rows[i] = q;
  }
  const lists = Object.values(pool);
  return {
    items, build(n) { while (n-- > 0 && todo.length) carve(todo.shift()); return todo.length; },
    apply(snap, dt, env) {
      const s = snap.sets, most = Math.min(s.n, phone || (env.load ?? 0) > 2 ? 12 : 24); rows.fill(null); clock = env.t;
        for (const l of lists) for (const q of l) q.used = false;
      for (let i = 0; i < most; i++) { const site = s.a[i], k = s.k[i]; if (!SITES[site]) continue; switch (s.gag[i]) {
        case HUTCHES: hutches(i, site, s.b[i], k, dt); break; case QUEUE: queue(i, site, k, dt); break;
          case LEND: lend(i, site, s.b[i], k, snap); break;
        case FILE: { const q = take('cage', site, 0); if (q) {
          stand(q, site, SIDE[site] * (site === ARCH ? 0.72 : 0.66), 0, 0.42, SIDE[site] * 0.35, k < 0.97 ? 1 : 0, dt); rows[i] = q; } } }
          }
      for (const l of lists) for (const q of l) { if (!q.used) q.site = -1; const out = !q.used;
        if (q.o.sleep !== out) { q.o.sleep = out; if (q.item) { q.item.hidden = out; q.item.changed = true; } } }
    },
    root(i) { return rows[i]?.o ?? null; },
  };
}
