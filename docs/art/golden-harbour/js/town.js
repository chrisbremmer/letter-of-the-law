// The lie of the land: coastline, hill, streets, and where each building stands.
import * as THREE from 'three';
import { Geo, L, F, rng } from './geo.js';

export const R = { x0: -72, x1: 76, z0: -78, z1: 62 };
const QUAY = [[-34, 9], [-22, 12], [-14, 16], [14, 18], [22, 16], [41, 15.5]];
export const MOLE = [[43, 12], [47, 22], [46, 33], [40, 41], [32, 45]];
const NAT = [[41, 15.5], [54, 9], [62, -6], [66, -24], [60, -46], [44, -62], [10, -70], [-24, -68], [-48, -56], [-62, -36], [-60, -16], [-52, -3], [-43, 6], [-34, 9]];
const POLY = [...QUAY, ...NAT.slice(1, -1)];
export const SQUARE = { x: -1, z: 3.5, rx: 14.5, rz: 8.5 };

export const STREETS = [
  { n: 'hill', w: 4.2, p: [[-12, -3], [-17, -13], [-15.5, -23], [-6, -33], [-2, -46]] },
  { n: 'east', w: 3.8, p: [[15, -2], [22, -10], [29, -20], [35, -33], [24, -45], [-2, -46]] },
  { n: 'laneB', w: 3.2, p: [[-15.5, -23], [-2, -23.5], [12, -23], [29, -20], [46, -16]] },
  { n: 'laneA', w: 3.2, p: [[-17, -13], [-31, -11.5], [-47, -14]] },
  { n: 'laneC', w: 3, p: [[-6, -33], [-24, -32], [-42, -27]] },
  { n: 'laneD', w: 3, p: [[-3, -36], [14, -35.5], [35, -33], [48, -32]] },
  { n: 'quayE', w: 5, p: [[14, 11], [30, 10], [43, 11]] },
  { n: 'quayW', w: 4.4, p: [[-13, 8], [-26, 4], [-38, -1], [-47, -14]] },
];
const seg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1]; let t = ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t; return [Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t), t]; };
const plDist = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, seg(x, z, P[i], P[i + 1])[0]); return d; };
const inside = (x, z) => { let c = false; for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) { const a = POLY[i], b = POLY[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
// value noise for landform
const hsh = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
export const vnoise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = sm(0, 1, x - i), v = sm(0, 1, z - j); return lerp(lerp(hsh(i, j), hsh(i + 1, j), u), lerp(hsh(i, j + 1), hsh(i + 1, j + 1), u), v) * 2 - 1; };

function rawH(x, z) {
  const zz = -3 - z + 0.06 * Math.abs(x) + 1.5 * vnoise(x * 0.06, z * 0.06);
  const t = Math.min(1, Math.max(0, zz / 46)); let h = 2 + 17 * (t * 0.55 + t * t * (3 - 2 * t) * 0.45);
  h = 2 + (h - 2) * (1 - 0.45 * sm(30, 62, Math.abs(x + 4))); h -= 4 * sm(-52, -72, z); return h + (h > 3 ? 0.35 * vnoise(x * 0.18, z * 0.18) : 0);
}
// streets get a smoothed long profile so that carts could, in principle, use them
for (const s of STREETS) {
  s.pts = []; let len = 0; const P = s.p.map((p) => new THREE.Vector3(p[0], 0, p[1])); const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'); const n = Math.ceil(c.getLength() / 1); const q = c.getSpacedPoints(n);
  const hs = q.map((p) => rawH(p.x, p.z)); for (let k = 0; k < 12; k++) for (let i = 1; i < hs.length - 1; i++) hs[i] = (hs[i - 1] + hs[i] * 2 + hs[i + 1]) / 4;
  q.forEach((p, i) => { if (i) len += Math.hypot(p.x - q[i - 1].x, p.z - q[i - 1].z); s.pts.push([p.x, p.z, hs[i], len]); }); s.len = len;
  s.at = (d) => { d = Math.max(0, Math.min(len - 1e-3, d)); let i = Math.min(s.pts.length - 2, Math.floor(d / len * (s.pts.length - 1))); while (i > 0 && s.pts[i][3] > d) i--; while (i < s.pts.length - 2 && s.pts[i + 1][3] < d) i++; const a = s.pts[i], b = s.pts[i + 1], t = (d - a[3]) / (b[3] - a[3]); const l = b[3] - a[3]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), y: lerp(a[2], b[2], t), tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l }; };
}
export function streetDist(x, z) { let d = 1e9, h = 0; for (const s of STREETS) for (let i = 0; i < s.pts.length - 1; i++) { const a = s.pts[i], b = s.pts[i + 1]; if (Math.abs(a[0] - x) > 9 || Math.abs(a[1] - z) > 9) continue; const [dd, t] = seg(x, z, a, b); if (dd - s.w / 2 < d) { d = dd - s.w / 2; h = lerp(a[2], b[2], t); } } return [d, h]; }

const pads = []; // flattened building sites
export function addPad(x, z, rot, w, d, y, soft = 1.6) { pads.push({ x, z, c: Math.cos(rot), s: Math.sin(rot), w: w / 2, d: d / 2, y, soft }); }
export const COURT = { x: 5, z: -11.5, w: 15, d: 9.5, y: 3.5 };
addPad(COURT.x, COURT.z + 0.5, 0, 18, 13, COURT.y, 2.2);
addPad(-2, -53, 0, 14, 20, 18.6, 5);

const STEP = 0.5; const NX = Math.round((R.x1 - R.x0) / STEP) + 1, NZ = Math.round((R.z1 - R.z0) / STEP) + 1; let H = null;
const coast = { d: null, bed: null, sh: null };
export function landform() {
  H = new Float32Array(NX * NZ); coast.d = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = R.x0 + i * STEP, z = R.z0 + j * STEP, k = j * NX + i, land = inside(x, z); const dq = plDist(x, z, QUAY), dn = plDist(x, z, NAT) + (land ? 1 : 0) * 0.6 * vnoise(x * 0.2, z * 0.2), dm = plDist(x, z, MOLE) - 2.6;
    let h;
    if (land) {
      h = rawH(x, z); const sq = Math.hypot((x - SQUARE.x) / (SQUARE.rx + 5), (z - SQUARE.z) / (SQUARE.rz + 3)); h = lerp(lerp(2.05, 2.3, sm(12, -4, z)), h, sm(0.8, 1.2, sq) * sm(2, -5, z));
      const [sd, sh] = streetDist(x, z); if (sd < 3) h = lerp(sh, h, sm(0.2, 3, sd));
      for (const p of pads) { const lx = (x - p.x) * p.c - (z - p.z) * p.s, lz = (x - p.x) * p.s + (z - p.z) * p.c; const o = Math.hypot(Math.max(0, Math.abs(lx) - p.w), Math.max(0, Math.abs(lz) - p.d)); if (o < p.soft) h = lerp(p.y, h, sm(0, p.soft, o)); }
      const cliff = -0.5 + Math.max(0, dn) * lerp(0.42, 1.7, sm(3, 9, rawH(x, z))) + 0.5 * vnoise(x * 0.35, z * 0.35); h = Math.min(h, cliff); if (dq < 0.7) h = -3; if (sd < 0 && h < 1.6 && dn > 2) h = 1.6;
    } else h = lerp(-3.4, Math.max(-7, -0.5 - dn * 0.24 + 0.4 * vnoise(x * 0.3, z * 0.3)), sm(1, 12, dq) * sm(0, 6, dm));
    H[k] = h; coast.d[k] = land ? 0 : Math.min(dq, dn, Math.max(0, dm));
  }
  return H;
}
export function heightAt(x, z) { const u = (x - R.x0) / STEP, v = (z - R.z0) / STEP, i = Math.max(0, Math.min(NX - 2, Math.floor(u))), j = Math.max(0, Math.min(NZ - 2, Math.floor(v))), fu = u - i, fv = v - j, k = j * NX + i; return lerp(lerp(H[k], H[k + 1], fu), lerp(H[k + NX], H[k + NX + 1], fu), fv); }
export function groundAt(x, z) { if (plDist(x, z, MOLE) < 2.7 && !inside(x, z)) return 2.35; return heightAt(x, z); }

export function terrainMesh() {
  const g = new Geo(NX * NZ + 16); g.set(L.COBBLE, 0xffffff, F.GROUND); const map = new Int32Array(NX * NZ).fill(-1);
  const at = (i, j) => H[Math.max(0, Math.min(NZ - 1, j)) * NX + Math.max(0, Math.min(NX - 1, i))];
  const need = (i, j) => { const k = j * NX + i; if (map[k] < 0) { const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1); const curv = (at(i - 2, j) + at(i + 2, j) + at(i, j - 2) + at(i, j + 2)) / 4 - at(i, j); map[k] = g.v(R.x0 + i * STEP, H[k], R.z0 + j * STEP, nx, 4 * STEP * 0.5, nz, i * STEP, j * STEP, Math.max(120, Math.min(255, 255 - curv * 160))); } return map[k]; };
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; if (Math.max(H[k], H[k + 1], H[k + NX], H[k + NX + 1]) < -0.6) continue; const a = need(i, j), b = need(i + 1, j), c = need(i, j + 1), d = need(i + 1, j + 1); g.tri(a, c, b); g.tri(b, c, d); }
  return g.build();
}
export function maskTexture(buildings) {
  const W = 592, HH = 560, D = new Uint8Array(W * HH * 4);
  for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) {
    const x = R.x0 + (i + 0.5) / W * (R.x1 - R.x0), z = R.z0 + (j + 0.5) / HH * (R.z1 - R.z0), k = (j * W + i) * 4; const n = vnoise(x * 0.9, z * 0.9) * 0.35 + vnoise(x * 0.3, z * 0.3) * 0.5; const [sd] = streetDist(x, z);
    const sq = Math.hypot((x - SQUARE.x) / SQUARE.rx, (z - SQUARE.z) / SQUARE.rz); const quay = z > 6 && x > -34 && x < 44 && H[Math.round((z - R.z0) / STEP) * NX + Math.round((x - R.x0) / STEP)] > 1;
    let r = sm(0.9, 0.2, sd + n * 1.1), g = 0, b = 0; const court = Math.abs(x - COURT.x) < 9 && Math.abs(z - COURT.z) < 8; const ring = Math.abs(sq - 1) < 0.035 || (Math.abs(sq - 0.45) < 0.03);
    if (sq < 1.03) { r = 1; if (ring) { g = 1; r = 0; } } if (court) { g = 1; r = 0; } else if (Math.abs(x) < 17 && z > -9 && z < 2 && r < 1) { r = Math.max(r, sm(-9, -7, z + n * 2) * sm(17, 15, Math.abs(x) + n)); } if (quay && sq >= 1.03) { const f = sm(-2.6, -2.0, z - (12 + 0.12 * x)); g = f; r = 1 - f; }
    const town = sm(34, 24, Math.abs(x + 2)) * sm(-50, -44, z) + sm(3, 0.6, sd); if (r + g < 1) { b = Math.min(1 - r - g, Math.max(0, Math.min(1, town * 0.42 + n * 1.1 - 0.12))); let bd = 9; for (const q of buildings) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) > 11 || Math.abs(dz) > 11) continue; const lx = Math.abs(dx * q.c - dz * q.s) - q.w / 2, lz = Math.abs(dx * q.s + dz * q.c) - q.d / 2; bd = Math.min(bd, Math.max(lx, lz)); } b = Math.max(b, (1 - r - g) * sm(1.6, 0.4, bd)); }
    const hh = heightAt(x, z); if (hh < 1.2 && !quay && sd > 0) b = Math.max(b, sm(1.4, 0.7, hh)), r = Math.min(r, 1 - b); // beach
    D[k] = r * 255; D[k + 1] = g * 255; D[k + 2] = b * 255; D[k + 3] = 255;
  }
  const t = new THREE.DataTexture(D, W, HH, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { tex: t, info: new THREE.Vector4(R.x0, R.z0, 1 / (R.x1 - R.x0), 1 / (R.z1 - R.z0)) };
}
export function coastTexture() {
  const D = new Uint16Array(NX * NZ * 4), h = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < NX * NZ; k++) { const x = R.x0 + (k % NX) * STEP, z = R.z0 + Math.floor(k / NX) * STEP; const open = Math.max(sm(-16, -40, x), sm(38, 58, z), sm(48, 56, x)); D[k * 4] = h(coast.d[k]); D[k * 4 + 1] = h(Math.min(0.2, H[k])); D[k * 4 + 2] = h(open); D[k * 4 + 3] = h(1); }
  const t = new THREE.DataTexture(D, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { tex: t, info: new THREE.Vector4(R.x0 - STEP / 2, R.z0 - STEP / 2, 1 / (NX * STEP), 1 / (NZ * STEP)) };
}

// Houses line both sides of every street, facing it, wherever there is room.
export function layout() {
  const r = rng(41), out = []; const corners = (b, m = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const lx = i * (b.w / 2 + m), lz = j * (b.d / 2 + m); return [b.x + lx * b.c + lz * b.s, b.z - lx * b.s + lz * b.c]; });
  const mk = (o) => { o.c = Math.cos(o.rot); o.s = Math.sin(o.rot); return o; };
  const sat = (a, b) => { const A = corners(a), B = corners(b, 0.12); for (const q of [a, b]) for (const ax of [[q.c, -q.s], [q.s, q.c]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const d = p[0] * ax[0] + p[1] * ax[1]; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const p of B) { const d = p[0] * ax[0] + p[1] * ax[1]; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } if (a1 < b0 || b1 < a0) return false; } return true; };
  const special = [mk({ kind: 'court', x: COURT.x, z: COURT.z + 1, rot: 0, w: 18, d: 14, y: COURT.y }), mk({ kind: 'tavern', x: -20.2, z: -0.6, rot: 0.95, w: 9.5, d: 7.5 }), mk({ kind: 'granary', x: 26.5, z: 3.4, rot: 0.04, w: 12, d: 8 }), mk({ kind: 'church', x: -2, z: -54, rot: 0, w: 9, d: 17 }), mk({ kind: 'keep', x: -1, z: 5, rot: 0, w: 28, d: 17 })];
  out.push(...special);
  const free = (b) => { if (out.some((o) => sat(b, o))) return false; for (const [x, z] of [...corners(b), [b.x, b.z]]) { if (!inside(x, z)) return false; if (plDist(x, z, NAT) < 3.5 || plDist(x, z, QUAY) < 6) return false; if (streetDist(x, z)[0] < 0.15) return false; } return true; };
  for (const s of STREETS) for (const side of [1, -1]) {
    let d = 2.2; while (d < s.len - 2) {
      const w = r.r(5, 8.2), dp = r.r(5.6, 7.4); const p = s.at(d + w / 2), nx = -p.tz * side, nz = p.tx * side; const off = s.w / 2 + 0.35 + dp / 2; const b = mk({ kind: 'house', x: p.x + nx * off, z: p.z + nz * off, rot: Math.atan2(-nx, -nz), w, d: dp, y: p.y, street: s.n });
      const m = Math.hypot(b.x, b.z + 10); if (r.chance(0.94 - 0.5 * sm(36, 62, m)) && free(b)) { b.floors = m < 24 ? (r.chance(0.75) ? 3 : 2) : r.chance(0.35) ? 3 : 2; if (m > 44) b.floors = r.chance(0.5) ? 1 : 2; out.push(b); d += w + (r.chance(0.72) ? 0.05 : r.r(1.2, 3.4)); } else d += 0.8;
    }
  }
  out.pop && 0; const res = out.filter((b) => b.kind !== 'keep'); res.corners = corners; res.free = free; return res;
}
export { inside, plDist, sm, lerp, QUAY, NAT };
