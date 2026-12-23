// The island: coast, hill, streets, squares. heightAt() is the single truth for ground level.
import { smooth, lerp, fbm, nearPath, spline, inPoly, rng, css, mixc, shade, hex } from './util.js';
import { DOMAIN, CENTER } from './paint.js';

export const COAST = spline([[-60, -8], [-57, 6], [-49, 15], [-40, 17], [-33, 14], [-29, 10.5]], 3)
  .concat([[-28, 11], [27, 11]], spline([[31, 11], [35, 16], [39, 23], [47, 25], [52, 20], [55, 10], [58, -4], [54, -20], [46, -34], [32, -44], [14, -50], [-8, -51], [-28, -46], [-46, -36], [-57, -22], [-60, -8]], 3));

const S = (name, w, pts, o = {}) => ({ name, w, pts: spline(pts, 1.5), ...o });
export const STREETS = [
  S('main', 4.6, [[-1, -4, 2], [-4, -9, 3.2], [-11, -14.5, 6.2], [-14.5, -19, 8.6], [-12, -25, 11.4], [-5, -29.5, 15], [2, -31, 17]]),
  S('steps', 3.6, [[17, -3, 2], [18, -9, 4.6], [17, -18, 9.6], [14.5, -26, 14.2], [9, -31, 17]]),
  S('west', 3.6, [[-19, -3, 2], [-25, -7, 3.8], [-31, -13, 6.6], [-34, -20, 9.4], [-29, -26, 11], [-20, -27, 11.4], [-12, -25, 11.4]]),
  S('east', 3.6, [[26, -2, 2], [33, -5, 3.4], [39, -11, 5.4], [39, -19, 7.8], [32, -25, 10.4], [23, -26, 12.4], [14.5, -26, 14.2]]),
  S('cross', 2.8, [[-11, -14.5, 6.2], [-3, -17, 7.4], [6, -18, 8.6], [17, -18, 9.6]]),
  S('light', 2.4, [[33, -5, 3.4], [40, 3, 3.6], [44, 12, 4], [45, 17, 4.2]], { dirt: true }),
  S('cliff', 2.2, [[-25, -7, 3.8], [-36, -2, 4], [-46, 3, 5], [-50, -6, 6.6]], { dirt: true }),
  S('mill', 2.2, [[-34, -20, 9.4], [-41, -22, 10.6], [-46, -21, 11.6]], { dirt: true }),
];
export const PADS = [
  { name: 'harbour', x0: -28.5, x1: 31, z0: -3.5, z1: 12.5, y: 2, b: 3 },
  { name: 'court', x0: -7, x1: 18, z0: -43, z1: -28.5, y: 17, b: 3 },
  { name: 'lighthouse', x0: 40.5, x1: 49, z0: 14, z1: 22, y: 4.2, b: 3 },
  { name: 'windmill', x0: -51, x1: -44, z0: -25, z1: -18, y: 11.8, b: 3.5 },
];
export const QUAY = { x0: -28, x1: 27.5, z0: 6.4, z1: 12, y: 2.04 };

export function coastDist(x, z) {
  let d = 1e9;
  for (let i = 0, n = COAST.length; i < n; i++) {
    const a = COAST[i], b = COAST[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz + 1e-9)));
    d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return inPoly(COAST, x, z) ? d : -d;
}
const padDist = (p, x, z) => Math.hypot(Math.max(p.x0 - x, 0, x - p.x1), Math.max(p.z0 - z, 0, z - p.z1));

function rawHeight(x, z) {
  const sd = coastDist(x, z);
  const side = 1 - 0.55 * smooth(18, 56, Math.abs(x + 1));
  let h = 2.2 + 16.5 * smooth(2, -36, z) * side + (fbm(x * 0.09, z * 0.09) - 0.45) * 4.5 * smooth(0, -9, z);
  h += 2.4 * smooth(-38, -50, x) * smooth(22, 0, z) + 2.2 * smooth(36, 46, x) * smooth(8, 18, z);
  const beach = smooth(-52, -46, x) * smooth(-24, -31, x) * smooth(2, 8, z);
  const rim = beach ? lerp(smooth(-2.2, 1.7, sd), smooth(-5, 9, sd), beach) : smooth(-2.2, 1.7, sd);
  return lerp(-3.2, h, rim);
}
export function heightAt(x, z) {
  if (x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 && z < QUAY.z1) return QUAY.y;
  return terrainAt(x, z);
}
export function terrainAt(x, z) {
  let h = rawHeight(x, z);
  for (const s of STREETS) { const n = nearPath(s.pts, x, z), w = smooth(s.w / 2 + 3.4, s.w / 2 + 0.2, n.d); if (w > 0) h = lerp(h, n.y, w); }
  for (const p of PADS) { const w = smooth(p.b, 0, padDist(p, x, z)); if (w > 0) h = lerp(h, p.y, w); }
  if (z > QUAY.z0 + 0.3 && x > QUAY.x0 && x < QUAY.x1) h = Math.min(h, 1.6 - (z - QUAY.z0) * 0.5);
  return h;
}
export function streetAt(x, z, extra = 0) {
  for (const s of STREETS) if (nearPath(s.pts, x, z).d < s.w / 2 + extra) return s;
  return null;
}
export const onPad = (x, z, m = 0) => PADS.find((p) => padDist(p, x, z) <= m);

// The ground is painted by hand-like strokes on one big canvas, looking straight down.
export function paintGround(feet, size = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const m = document.createElement('canvas'); m.width = m.height = size / 2;
  const x = c.getContext('2d'), px = m.getContext('2d'), r = rng(31), k = size / DOMAIN;
  const X = (v) => (v - CENTER[0] + DOMAIN / 2) * k, Z = (v) => (v - CENTER[1] + DOMAIN / 2) * k;
  x.lineCap = 'round'; x.fillStyle = '#7f9455'; x.fillRect(0, 0, size, size); px.fillStyle = '#000'; px.fillRect(0, 0, size, size);
  const daub = (ctx, wx, wz, a, L, W, col, al = 1) => {
    const n = 4, cx = X(wx), cz = Z(wz), dx = Math.cos(a), dz = Math.sin(a);
    ctx.lineWidth = (W * k) / n * 1.7;
    for (let i = 0; i < n; i++) {
      const o = ((i + 0.5) / n - 0.5) * W * k, l0 = L * k * r.range(0.35, 0.5), l1 = L * k * r.range(0.3, 0.55);
      ctx.strokeStyle = css(shade(col, r.range(0.95, 1.05)), al); ctx.beginPath(); ctx.moveTo(cx - dx * l0 - dz * o, cz - dz * l0 + dx * o); ctx.lineTo(cx + dx * l1 - dz * o, cz + dz * l1 + dx * o); ctx.stroke();
    }
  };
  // meadow, scrub, sand
  const G = [0x8aa05a, 0x748b4c, 0xa3ad62, 0x5f7c4a, 0xb7b06a, 0x6d8d58].map(hex), SAND = [0xe6cf9c, 0xdcc08a, 0xf0dcae, 0xcfae7c].map(hex);
  for (let i = 0; i < 9000; i++) {
    const wx = CENTER[0] + (r() - 0.5) * DOMAIN, wz = CENTER[1] + (r() - 0.5) * DOMAIN, n = fbm(wx * 0.07 + 9, wz * 0.07);
    let col = mixc(r.pick(G), n > 0.5 ? G[4] : G[3], Math.min(1, Math.abs(n - 0.5) * 3.5));
    const y = i % 2 ? 9 : terrainAt(wx, wz); if (y < -1) continue;
    if (i % 2 === 0 && y < 1.9 + n) col = r.pick(SAND);
    daub(x, wx, wz, n * 9, r.range(0.8, 2.2), r.range(0.3, 0.7), col, 0.85);
  }
  const beach = COAST.filter((p) => p[0] < -29 && p[1] > 6);
  for (let i = 0; i < 900; i++) { const p = r.pick(beach), wx = p[0] + r.range(-5, 5), wz = p[1] + r.range(-7, 5); if (terrainAt(wx, wz) < 2.4) daub(x, wx, wz, r.range(-0.4, 0.4), r.range(0.8, 2), 0.5, r.pick(SAND), 0.9); }
  // trodden earth round the houses
  for (const f of feet) for (let i = 0; i < 26; i++) {
    const u = (r() - 0.5) * (f.w + 1.8), v = (r() - 0.5) * (f.d + 1.8), ca = Math.cos(f.rot), sa = Math.sin(f.rot);
    daub(x, f.x + u * ca + v * sa, f.z - u * sa + v * ca, r() * 3, 1, 0.4, r.pick([hex(0xb79f72), hex(0xa48d63), hex(0xc4ae80), hex(0x9a9a62)]), 0.7);
  }
  // turned earth between the vines
  for (let i = 0; i < 520; i++) { const u = (r() - 0.5) * 14, v = (r() - 0.5) * 11.6, al = -0.35; daub(x, -40.6 + Math.cos(al) * u + Math.sin(al) * v, -10.6 - Math.sin(al) * u + Math.cos(al) * v, 0.35, 1.4, 0.4, r.pick([0xb98f5e, 0xc79d68, 0xa57e54, 0xa9a35c].map(hex)), 0.8); }
  const PAVE = [0xd9c9ac, 0xcdbb9e, 0xe3d6bb, 0xc3b196, 0xd2c0aa, 0xbfb2a4].map(hex), DIRT = [0xcdae7c, 0xbb9a6a, 0xd8bd8c, 0xc0a472].map(hex);
  for (const p of PADS) {
    const dirt = p.name === 'windmill' || p.name === 'lighthouse', pal = dirt ? DIRT : PAVE, area = (p.x1 - p.x0) * (p.z1 - p.z0);
    x.fillStyle = css(pal[0]); x.fillRect(X(p.x0), Z(p.z0), (p.x1 - p.x0) * k, (p.z1 - p.z0) * k);
    if (!dirt) { px.fillStyle = '#fff'; px.fillRect(X(p.x0) / 2, Z(p.z0) / 2, ((p.x1 - p.x0) * k) / 2, ((p.z1 - p.z0) * k) / 2); }
    for (let i = 0; i < area * 1.9; i++) { const wx = r.range(p.x0 - 0.5, p.x1 + 0.5), wz = r.range(p.z0 - 0.5, p.z1 + 0.5); daub(x, wx, wz, r.sign() * 0.2 + (fbm(wx * 0.1, wz * 0.1) > 0.5 ? 1.57 : 0), r.range(0.6, 1.5), r.range(0.25, 0.5), r.pick(pal), 0.75); }
  }
  for (const s of STREETS) {
    const pal = s.dirt ? DIRT : PAVE, line = (ctx, sc, w, col) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w * k * sc; ctx.beginPath(); s.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](X(p[0]) * sc, Z(p[1]) * sc)); ctx.stroke(); };
    line(x, 1, s.w + 0.5, css(s.dirt ? hex(0xa8925f) : hex(0xa99a7c))); line(x, 1, s.w, css(pal[0])); if (!s.dirt) line(px, 0.5, s.w, '#fff');
    for (let i = 1; i < s.pts.length; i++) { const a = s.pts[i - 1], b = s.pts[i], an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let q = 0; q < s.w * 4.5; q++) { const t = r(), o = (r() - 0.5) * s.w * 1.02; daub(x, lerp(a[0], b[0], t) - Math.sin(an) * o, lerp(a[1], b[1], t) + Math.cos(an) * o, an + (s.dirt ? 0 : 1.57) + r.range(-0.3, 0.3), r.range(0.5, 1.2), r.range(0.2, 0.4), r.pick(pal), 0.75); } }
  }
  return { paint: c, pave: m };
}
