// Where everything is: laminated hill, stairs, quay outline. Shared by carpentry, people and the cloth sea.
export const SEA_FRONT = 17.2;
const box = (x, z, cx, cz, hx, hz, r) => { const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - r; };
// distance to dry land, positive over water
export const seaSdf = (x, z) => Math.min(box(x, z, 17, -5, 14.5, 16, 0.5), box(x, z, 0, -14, 32, 12, 0.5), box(x, z, -19, 3, 1.5, 7, 0.3), Math.hypot(x + 19, z - 9.6) - 2.7, box(x, z, -8.4, -0.6, 0.7, 2.6, 0.1), box(x, z, 13.5, 13, 0.75, 2.2, 0.1));
const PLATEAUS = [ // cx, cz, hx, hz, round, height
  [16.6, 4.6, 8.2, 5.2, 2, 1.5], [15.5, -5, 11.5, 2.2, 1, 4], [14.5, -10.3, 10.5, 2.4, 1, 6.5], [13, -16.8, 8.6, 3.6, 1.5, 9], [23, -14, 4, 4, 2, 7.5],
  [-10.6, -10, 9.2, 1.9, 1, 3.5], [-12.4, -14.6, 8, 2, 1, 6], [-19.8, -18.4, 3.6, 2.6, 1.5, 8.5], [-24.5, -12, 3, 4, 2, 5], [0.4, -13.2, 3.8, 2.6, 1.2, 5], [-2, -19, 4, 2, 1, 5.5],
];
export const STAIRS = [ // x0,z0,y0, x1,z1,y1, width, colour of tread
  [14, 0.7, 1.5, 14, -3.4, 4, 2.3], [13.7, -5.6, 4, 13.4, -9.4, 6.5, 2.1], [13.3, -11.2, 6.5, 13, -14.6, 9, 3.0],
  [-6.6, -5.2, 1, -6.8, -9.2, 3.5, 1.7], [-13.6, -10.8, 3.5, -14.2, -14.6, 6, 1.5], [-16.6, -15.2, 6, -18.8, -17.6, 8.5, 1.4],
  [1.4, -5.4, 1, 4.9, -5.6, 4, 1.6], [23.6, 0.4, 1.5, 24, -4, 4, 1.8], [22.6, -6, 4, 21.4, -9.4, 6.5, 1.6], [2.6, -8, 3, 1.4, -11.4, 5, 1.3],
];
export function stairAt(x, z, pad = 0) {
  for (const s of STAIRS) { const dx = s[3] - s[0], dz = s[4] - s[1], l2 = dx * dx + dz * dz, t = ((x - s[0]) * dx + (z - s[1]) * dz) / l2; if (t < 0 || t > 1) continue; const px = s[0] + dx * t - x, pz = s[1] + dz * t - z; if (Math.hypot(px, pz) < s[6] / 2 + pad) return s[2] + (s[5] - s[2]) * t; }
  return null;
}
export function hill(x, z) {
  let h = 1.0; for (const p of PLATEAUS) { const d = Math.max(0, box(x, z, p[0], p[1], p[2], p[3], p[4])); const wob = 0.16 * Math.sin(x * 1.3 + p[5]) * Math.sin(z * 1.7 + p[0]); h = Math.max(h, p[5] + 0.02 - Math.max(0, d + (d > 0 ? wob * Math.min(1, d * 4) : 0)) * 2.3); }
  const s = stairAt(x, z, 0.12); if (s !== null) h = Math.min(h, Math.max(1, s - 0.3));
  if (z < -20.5) h -= (-20.5 - z) * 2; return h;
}
export const ground = (x, z) => { const s = stairAt(x, z); if (s !== null) return s + 0.06; const h = hill(x, z); return Math.max(1, Math.floor((h) * 2) / 2) + 0.07; };
// the travelling swell of the silk, shared with the shader in sea.js
export function swell(x, z, t) {
  const d = Math.max(0, seaSdf(x, z)), k = 0.35 + 0.65 * Math.min(1, d / 3.5);
  const a = Math.sin(z * 1.05 - t * 0.85 + 0.55 * Math.sin(x * 0.21 + t * 0.17)), b = Math.sin(z * 2.0 + x * 0.33 - t * 1.25), c = Math.sin(x * 0.55 - z * 0.35 + t * 0.6);
  return k * (0.26 * (Math.exp(a - 1) * 2 - 0.9) + 0.07 * b + 0.08 * c);
}
export const SWELL_GLSL = `float swell(vec2 p,float k,float t){ float a=sin(p.y*1.05-t*.85+.55*sin(p.x*.21+t*.17)),b=sin(p.y*2.+p.x*.33-t*1.25),c=sin(p.x*.55-p.y*.35+t*.6); return k*(.26*(exp(a-1.)*2.-.9)+.07*b+.08*c); }`;
