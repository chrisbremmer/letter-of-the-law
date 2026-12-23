// The lie of the land: shoreline, streets, flat places, ground heights, and what stands where.
import { clamp, mix, smooth, fbm2, ridged, noise2 } from './util.js';

export const QY = 1.7;            // height of the quay above the water
export const TER = { x0: 7.5, x1: 31.5, z0: -25, z1: -5.5, y: 4.7 };      // courthouse terrace
export const STEPS = { x0: 14, x1: 25, z0: -5.5, z1: 0.8 };                // grand steps down to the square
export const PIER = { x0: -27, x1: 4.6, z0: 19.6, z1: 23.6 };

// shoreline of the land, q = built quay from this point to the next
const S = [[26, 150, 1], [25, 48, 1], [17, 38, 1], [4, 36, 1], [4, -16, 1], [-4, -28, 1], [-20, -37, 1], [-51, -42.5, 0], [-60, -37, 0], [-70, -39, 0], [-80, -33, 0], [-92, -40, 0], [-103, -52, 0], [-112, -72, 0], [-108, -90, 0], [-92, -104, 0], [-66, -108, 0], [-50, -128, 0], [-52, -170, 0], [-90, -240, 0], [-60, -330, 0], [60, -700, 0], [900, -700, 0], [900, 150, 0]];
export const SHORE = S;
const DX0 = -200, DZ0 = -260, DS = 1, DW = 420, DH = 420; let DG, DQ;
function sdfExact(x, z) {
  let best = 1e18, q = 0, inside = false;
  for (let i = 0; i < S.length; i++) {
    const a = S[i], b = S[(i + 1) % S.length], ex = b[0] - a[0], ez = b[1] - a[1], px = x - a[0], pz = z - a[1];
    const t = clamp((px * ex + pz * ez) / (ex * ex + ez * ez)), dx = px - ex * t, dz = pz - ez * t, d = dx * dx + dz * dz;
    if (d < best) { best = d; q = a[2]; }
    if ((a[1] > z) !== (b[1] > z) && x < (ex * (z - a[1])) / ez + a[0]) inside = !inside;
  }
  return [Math.sqrt(best) * (inside ? 1 : -1), q];
}
export function shoreDist(x, z) { return sdfExact(x, z); }

export const STREETS = [
  { n: 'law', w: 4.6, p: [[34.6, 3], [36, -8], [42, -24], [51, -46], [63, -72], [80, -96]] },
  { n: 'back', w: 3.6, p: [[41, -24], [25, -33], [7, -41], [-12, -53.5], [-34, -58.5], [-60, -60], [-84, -66]] },
  { n: 'steep', w: 3.8, p: [[-14, -35], [-12, -53.5], [-7, -82], [2, -108]] },
  { n: 'upper', w: 3.2, p: [[56, -57], [34, -60], [12, -67], [-7.4, -80], [-30, -84], [-48, -84]] },
  { n: 'east', w: 4, p: [[35, 25], [50, 24], [64, 14], [74, -6], [78, -30]] },
  { n: 'south', w: 4.2, p: [[31, 32], [37, 46], [39, 70], [42, 110]] },
  { n: 'mid', w: 3.2, p: [[47, -36], [62, -28], [76, -22]] },
];
export function streetAt(x, z) {
  let bd = 1e9, bx = 0, bz = 0, bw = 0, tx = 0, tz = 1, bs = null;
  for (const s of STREETS) for (let i = 0; i < s.p.length - 1; i++) {
    const a = s.p[i], b = s.p[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez, t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / L2);
    const cx = a[0] + ex * t, cz = a[1] + ez * t, d = Math.hypot(x - cx, z - cz) - s.w / 2;
    if (d < bd) { bd = d; bx = cx; bz = cz; bw = s.w; const l = Math.sqrt(L2); tx = ex / l; tz = ez / l; bs = s; }
  }
  return { d: bd, x: bx, z: bz, w: bw, tx, tz, s: bs };
}
const inRect = (x, z, r, f) => { const dx = Math.max(r[0] - x, 0, x - r[1]), dz = Math.max(r[2] - z, 0, z - r[3]); return 1 - smooth(0, f, Math.hypot(dx, dz)); };

function raw(x, z) {
  const [d, q] = sdfExact(x, z);
  let h;
  if (d < 0) return q ? -3.5 : Math.max(-6, d * 0.45 - 0.2) + (fbm2(x * 0.2, z * 0.2, 3) - 0.5) * 1.6;
  const quayY = QY + 0.33 * Math.max(0, d - 14) + 0.12 * Math.max(0, d - 40);
  const nat = 0.2 + 3.2 * smooth(0, 7, d) + 0.2 * Math.max(0, d - 5);
  // built-ness fades towards the headland
  const town = smooth(-62, -48, x) * smooth(-150, -120, z);
  h = mix(nat, quayY, town);
  const far = smooth(62, 210, d);
  h += far * (18 + 95 * ridged(x * 0.0062 + 4.2, z * 0.0062 + 1.7, 6)) * smooth(20, 160, d);
  h += smooth(48, 90, d) * (fbm2(x * 0.045, z * 0.045, 4) - 0.35) * 9;
  h += (1 - town) * smooth(2, 12, d) * (fbm2(x * 0.09, z * 0.09, 5) - 0.42) * 7;
  return h;
}
export function baseHeight(x, z) {
  let h = raw(x, z); if (h < -1) return h;
  h = mix(h, QY, inRect(x, z, [3, 35, 0, 31], 7));
  h = mix(h, QY + 0.2, inRect(x, z, [24, 32, 34, 90], 5));
  h = mix(h, TER.y - 0.06, inRect(x, z, [TER.x0 + 0.5, TER.x1 - 0.5, TER.z0 - 2, TER.z1 - 1], 4) * smooth(-3.6, -6.2, z));
  return h;
}
export function terrain(x, z) {
  const [d] = sdfExact(x, z); let h = baseHeight(x, z);
  if (d < 0.5) return h;
  const s = streetAt(x, z);
  if (s.d < 2.2) { const c = baseHeight(s.x, s.z); h = mix(c, h, smooth(-0.1, 2.2, s.d)); }
  return h + smooth(8, 20, d) * (noise2(x * 0.7, z * 0.7) - 0.5) * 0.22 * smooth(0, 1.5, s.d);
}
// what a person stands on
export function groundY(x, z) {
  if (x > STEPS.x0 && x < STEPS.x1 && z >= STEPS.z0 && z < STEPS.z1) return mix(TER.y, QY, (z - STEPS.z0) / (STEPS.z1 - STEPS.z0));
  if (x > TER.x0 && x < TER.x1 && z > TER.z0 && z < TER.z1 + 0.01) return TER.y;
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) return QY;
  const [d] = sdfExact(x, z); if (d >= 0 && d < 1.4) return QY;
  return terrain(x, z);
}

// oriented boxes, so nothing is built on top of anything else
const boxes = [];
export function addBox(x, z, hw, hd, ry) { boxes.push({ x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry) }); }
const corners = (b, m = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const lx = i * (b.hw + m), lz = j * (b.hd + m); return [b.x + lx * b.c + lz * b.s, b.z - lx * b.s + lz * b.c]; });
export function hits(x, z, hw, hd, ry, m = 0.4) {
  const a = { x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry) }, A = corners(a, m);
  for (const b of boxes) {
    if (Math.hypot(a.x - b.x, a.z - b.z) > Math.hypot(hw, hd) + Math.hypot(b.hw, b.hd) + m * 2) continue;
    const B = corners(b); let sep = false;
    for (const ax of [[a.c, -a.s], [a.s, a.c], [b.c, -b.s], [b.s, b.c]]) { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const v = p[0] * ax[0] + p[1] * ax[1]; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const p of B) { const v = p[0] * ax[0] + p[1] * ax[1]; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a1 < b0 || b1 < a0) { sep = true; break; } }
    if (!sep) return true;
  }
  return false;
}
export const allBoxes = boxes;

// registries filled while building
export const W = { lights: [], smoke: [], solids: [], tufts: [], flags: [], houses: [] };
