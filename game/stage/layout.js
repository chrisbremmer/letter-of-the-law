// Where everything is: stone terraces, soft mounds, stairs, streets, quay outline. No drawing code.
// Shared by carpentry, people, show/ and the cloth sea: ground() is where feet stand. Units: a grown resident is about 1.4 tall.
export const SEA_FRONT = 17.2;
const box = (x, z, cx, cz, hx, hz, r) => { const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r; };

// distance to dry land, positive over water
export const seaSdf = (x, z) => Math.min(box(x, z, 17, -5, 14.5, 16, 0.5), box(x, z, 0, -14, 60, 12, 0.5), box(x, z, -19, 3, 1.5, 7, 0.3), Math.hypot(x + 19, z - 9.6) - 2.7, box(x, z, -8.4, -0.6, 0.7, 2.6, 0.1), box(x, z, 13.5, 13, 0.75, 2.2, 0.1));

// Terraces have vertical retaining walls: cx, cz, half x, half z, corner radius, height
export const TERRACES = [
  { n: 'square', b: [16.6, 2.4, 8.2, 7.4, 2.2], y: 1.5 }, // runs back under east1, so the cellars open on it
  { n: 'east1', b: [15.6, -5, 11.6, 2.2, 0.9], y: 4 }, { n: 'east2', b: [15, -10.4, 10.4, 2.5, 0.9], y: 6.5 }, { n: 'court', b: [13, -17, 8.8, 3.8, 1.4], y: 9 },
  { n: 'west1', b: [-10.6, -10.2, 9.2, 2.1, 0.9], y: 3.5 }, { n: 'west2', b: [-11.6, -14.8, 8, 2.2, 0.9], y: 6 }, { n: 'mid', b: [0.2, -13.4, 3.6, 2.8, 1.0], y: 5 },
];
// Mounds are felt over soft steps
const MOUNDS = [[-20.2, -18.2, 3.4, 2.4, 1.5, 8.5], [-25.0, -12, 2.6, 4, 2, 5], [25.6, -14.5, 2.6, 4, 2, 7.4], [2.2, -18.6, 4, 2, 1, 6.5], [-3.6, -18.8, 3, 2, 1, 7.0], [0, -20, 26, 1.4, 1, 4.5]];
export const STAIRS = [ // x0,z0,y0, x1,z1,y1, width
  [14, 1.5, 1.5, 14, -2.8, 4, 2.4], [13.7, -4.6, 4, 13.5, -7.9, 6.5, 2.2], [13.3, -9.9, 6.5, 13, -13.2, 9, 3.0],
  [-6.6, -4.2, 1, -6.7, -8.1, 3.5, 1.8], [-14.1, -9.5, 3.5, -14.3, -12.6, 6, 1.6], [-15.2, -15.2, 6, -18.4, -17.0, 8.5, 1.4],
  [0.4, -3.7, 1, 4.0, -3.7, 4, 1.7], [23.5, 1.7, 1.5, 23.9, -2.8, 4, 1.9], [22.0, -4.6, 4, 21.6, -7.9, 6.5, 1.7], [2.2, -5.6, 1, 1.4, -10.6, 5, 1.5],
];
// Streets people actually walk; polylines, joined at the stairs
export const STREETS = {
  quayE: [[3.7, 9.6], [12, 10.1], [25.6, 10]], quayW: [[-15.6, -3.0], [-7, -3.0], [2.2, -3.0]], pier: [[-19.4, -1.6], [-19.2, 4], [-19.0, 6.8]], quayN: [[3.5, 9.4], [3.6, 3], [3.4, -2.4]],
  high: [[5.0, -3.55], [14, -3.55], [25.6, -3.6]], upper: [[5.6, -8.7], [13.5, -8.7], [24.4, -8.8]], west: [[-19, -8.95], [-10, -8.95], [-2, -8.95]], west2: [[-18.6, -13.3], [-11, -13.3], [-4.4, -13.3]], court: [[5.6, -13.95], [13, -13.95], [20.8, -13.95]], mid: [[-2.7, -11.3], [3.2, -11.3]],
};
export function stairAt(x, z, pad = 0) {
  for (const s of STAIRS) { const dx = s[3] - s[0], dz = s[4] - s[1], l2 = dx * dx + dz * dz, t = ((x - s[0]) * dx + (z - s[1]) * dz) / l2; if (t < 0 || t > 1) continue; const px = s[0] + dx * t - x, pz = s[1] + dz * t - z; if (Math.hypot(px, pz) < s[6] / 2 + pad) return s[2] + (s[5] - s[2]) * t; }
  return null;
}
export function mound(x, z) {
  let h = 0.9; for (const p of MOUNDS) { const d = Math.max(0, box(x, z, p[0], p[1], p[2], p[3], p[4])), wob = 0.22 * Math.sin(x * 1.1 + p[5]) * Math.sin(z * 1.4 + p[0]); h = Math.max(h, p[5] + 0.02 - Math.max(0, d + (d > 0 ? wob * Math.min(1, d * 3) : 0)) * 1.9); }
  const s = stairAt(x, z, 0.15); if (s !== null && x < -14 && z < -14.5) h = Math.min(h, Math.max(1, s - 0.3));
  return h;
}
export const onTerrace = (x, z, pad = 0) => { let y = 0; for (const t of TERRACES) if (box(x, z, ...t.b) <= pad) y = Math.max(y, t.y); return y; };
// Timber jetties: x, from z, to z, width. Lower than the quay by a plank.
export const JETTIES = [[-8.4, -2, 2, 1.4], [13.5, 11, 15.2, 1.5]];
const onJetty = (x, z) => { for (const j of JETTIES) if (z > j[1] && z < j[2] && Math.abs(x - j[0]) < j[3] / 2) return true; return false; };
// The crier's box on the square (stage.js builds it): whoever stands there stands on it.
const onBox = (x, z) => Math.abs(x - 14.4) < 0.46 && Math.abs(z - 7) < 0.38;
export const ground = (x, z) => { if (onJetty(x, z)) return 0.9; if (onBox(x, z)) return 1.96; const s = stairAt(x, z); const h = Math.max(1, onTerrace(x, z), Math.floor(mound(x, z) * 2) / 2); return (s !== null && s > onTerrace(x, z) - 0.01 ? s : h) + 0.07; };
// outline of a rounded box as [x, z, nx, nz, arc length], counter-clockwise from the back left corner
export function outline([cx, cz, hx, hz, r], step = 0.4) {
  const P = []; let l = 0; const add = (x, z, nx, nz) => { const q = P[P.length - 1]; if (q) l += Math.hypot(x - q[0], z - q[1]); P.push([x, z, nx, nz, l]); };
  const side = (x0, z0, x1, z1, nx, nz) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i <= n; i++) add(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, nx, nz); };
  const arc = (x, z, a0) => { for (let i = 1; i < 6; i++) { const a = a0 - i / 6 * Math.PI / 2; add(x + Math.cos(a) * r, z + Math.sin(a) * r, Math.cos(a), Math.sin(a)); } };
  side(cx - hx, cz - hz + r, cx - hx, cz + hz - r, -1, 0); arc(cx - hx + r, cz + hz - r, Math.PI); side(cx - hx + r, cz + hz, cx + hx - r, cz + hz, 0, 1); arc(cx + hx - r, cz + hz - r, Math.PI / 2); side(cx + hx, cz + hz - r, cx + hx, cz - hz + r, 1, 0); arc(cx + hx - r, cz - hz + r, 0); side(cx + hx - r, cz - hz, cx - hx + r, cz - hz, 0, -1); arc(cx - hx + r, cz - hz + r, -Math.PI / 2);
  return P;
}
// the travelling swell of the silk, shared with the sea shader
export function swell(x, z, t) {
  const d = Math.max(0, seaSdf(x, z)), k = 0.35 + 0.65 * Math.min(1, d / 3.5);
  const a = Math.sin(z * 1.05 - t * 0.85 + 0.55 * Math.sin(x * 0.21 + t * 0.17)), b = Math.sin(z * 2.0 + x * 0.33 - t * 1.25), c = Math.sin(x * 0.55 - z * 0.35 + t * 0.6);
  return k * (0.26 * (Math.exp(a - 1) * 2 - 0.9) + 0.07 * b + 0.08 * c);
}
export const SWELL_GLSL = `float swell(vec2 p,float k,float t){ float a=sin(p.y*1.05-t*.85+.55*sin(p.x*.21+t*.17)),b=sin(p.y*2.+p.x*.33-t*1.25),c=sin(p.x*.55-p.y*.35+t*.6); return k*(.26*(exp(a-1.)*2.-.9)+.07*b+.08*c); }`;
