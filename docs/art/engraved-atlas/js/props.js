// Street furniture, market stalls, trees and boats.
import { M, mixc, shade, lerp, smooth } from './geo.js';
import { statue } from './people.js';
import { TIMBER, DARK, FRAME, STONE, BRICK, IRON, lanternOn, addLight, awning, windowAt } from './buildings.js';

export function barrel(g, x, y, z, s = 1, col = '#a87447') {
  g.next(); g.loft([{ y, rx: .26 * s, cx: x, cz: z }, { y: y + .22 * s, rx: .33 * s, cx: x, cz: z }, { y: y + .5 * s, rx: .35 * s, cx: x, cz: z }, { y: y + .78 * s, rx: .33 * s, cx: x, cz: z }, { y: y + s, rx: .26 * s, cx: x, cz: z }], 11, col, M.WOOD);
  for (const k of [.2, .74]) { g.next(); g.cyl(x, y + k * s, z, .345 * s, .345 * s, .07 * s, 11, IRON, M.PLAIN); }
}
export function crate(g, x, y, z, s, ry = 0, col = '#c49a63') {
  g.push().at(x, y, z, ry); g.next(); g.box(0, 0, 0, s, s * .8, s, col, M.WOOD); g.next();
  for (const e of [-1, 1]) for (const f of [-1, 1]) g.box(e * s * .47, 0, f * s * .47, s * .12, s * .82, s * .12, shade(col, .8), M.PLAIN); g.pop();
}
export function sack(g, x, y, z, s, col = '#dcc79c', sd = 1) { g.next(); g.blob(x, y + .28 * s, z, .3 * s, .36 * s, .27 * s, col, M.CLOTH, .22, 9, sd); g.next(); g.blob(x + .03, y + .64 * s, z, .1 * s, .1 * s, .1 * s, col, M.CLOTH, .3, 6, sd); }
export function basket(g, x, y, z, s, goods, col = '#c39a5c', sd = 1) {
  g.next(); g.loft([{ y, rx: .22 * s, cx: x, cz: z }, { y: y + .24 * s, rx: .31 * s, cx: x, cz: z }, { y: y + .27 * s, rx: .33 * s, cx: x, cz: z }], 11, col, M.THATCH);
  if (goods) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = Math.sqrt(i / 9) * .23 * s; g.next(); g.blob(x + Math.cos(a) * r, y + (.3 - r * .15) * s, z + Math.sin(a) * r, .075 * s, .07 * s, .075 * s, i % 4 === 3 ? shade(goods, 1.15) : goods, M.PLAIN, .05, 6, i + sd); }
}
export function cart(g, x, y, z, ry, load) {
  g.push().at(x, y, z, ry); g.next(); g.box(0, .62, 0, 1.15, .1, 2, '#a9764a', M.WOOD); for (const s of [-1, 1]) { g.next(); g.box(s * .58, .7, 0, .06, .42, 2, '#b98453', M.WOOD); g.next(); g.bar([s * .4, .66, 1], [s * .3, .5, 2.4], .045, .035, TIMBER); }
  for (const s of [-1, 1]) { g.push().move(s * .74, .58, -.2).rot('z', Math.PI / 2); g.next(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, b = (i + 1) / 14 * 6.283; g.bar([Math.cos(a) * .55, 0, Math.sin(a) * .55], [Math.cos(b) * .55, 0, Math.sin(b) * .55], .05, .05, TIMBER, M.PLAIN, 5); } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; g.bar([0, 0, 0], [Math.cos(a) * .54, 0, Math.sin(a) * .54], .03, .03, TIMBER, M.PLAIN, 4); } g.cyl(0, -.09, 0, .1, .1, .18, 7, IRON); g.pop(); }
  if (load === 'hay') { g.next(); g.blob(0, 1.15, 0, .8, .68, 1.2, '#dfbf6c', M.THATCH, .25, 12, 3); } else { crate(g, -.2, .72, -.4, .6, .1); barrel(g, .22, .72, .4, .7); sack(g, -.25, .72, .45, .8); }
  g.pop();
}
export function lampPost(g, x, y, z, lights) {
  g.push().at(x, y, z); g.next(); g.loft([{ y: 0, rx: .17 }, { y: .3, rx: .12 }, { y: .4, rx: .07 }, { y: 2.7, rx: .05 }], 8, IRON); g.bar([-.25, 2.55, 0], [.25, 2.55, 0], .025, .025, IRON, M.INK, 4);
  g.next(); g.loft([{ y: 2.74, rx: .13 }, { y: 3.14, rx: .22 }], 6, '#ffd98a', M.LAMP); g.next(); g.loft([{ y: 3.14, rx: .27 }, { y: 3.32, rx: .1 }, { y: 3.45, rx: .04 }], 6, IRON); addLight(g, lights, 0, 2.95, 0, 1.25, 11); g.pop();
}
export function tree(g, lf, r, x, y, z, s, kind = 'round') { // trunk into g, foliage into lf
  const ry = r() * 6.28; for (const q of [g, lf]) q.push().at(x, y - .2, z, ry, s); const c = r.pick(['#8c9f62', '#7f9560', '#9aa463', '#a3a260']);
  if (kind === 'tall') { g.next(); g.bar([0, 0, 0], [0, 1.2, 0], .14, .1, TIMBER); for (let i = 0; i < 9; i++) { const t = i / 8, k = Math.sin(.35 + t * 2.6) * .72; lf.next(); lf.blob(r.range(-.12, .12), 1 + t * 4.6, r.range(-.12, .12), k, .8, k, shade('#73896a', r.range(.92, 1.08)), M.LEAF, .3, 12, r() * 40); } }
  else { g.next(); g.bar([0, 0, 0], [.1, 1.3, 0], .19, .13, TIMBER, M.WOOD, 7); g.bar([.1, 1.2, 0], [-.6, 2.2, .3], .1, .05, TIMBER); g.bar([.1, 1.2, 0], [.8, 2.3, -.2], .1, .05, TIMBER);
    const n = 15; for (let i = 0; i < n; i++) { const yy = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - yy * yy), rr = r.range(.6, .92); lf.next(); lf.blob(Math.cos(a) * q * 1.12, 2.75 + yy * .92, Math.sin(a) * q * 1.12, rr, rr * .82, rr, shade(c, r.range(.93, 1.08)), M.LEAF, .3, 12, r() * 50); } }
  g.pop(); lf.pop();
}
export function hedge(g, r, x0, z0, x1, z1, gy) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / .55); for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); g.next(); g.blob(x, gy(x, z) + .3, z, .42, .48, .42, r.pick(['#86a05c', '#93a862']), M.LEAF, .35, 7, r() * 30); } }

const GOODS = {
  fruit(g, r) { const c = ['#cf5a3e', '#e2a23c', '#96a94c', '#8d4a5c', '#e6c04c']; for (let i = 0; i < 5; i++) { const x = -1.05 + i * .52; g.next(); g.push().move(x, .92, .32).rot('x', .28); g.box(0, 0, 0, .48, .12, .62, '#b98b56', M.WOOD); for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) { g.next(); g.blob(-.17 + a * .115, .15 + r() * .03, -.24 + b * .12, .065, .065, .065, shade(c[i], r.range(.9, 1.1)), M.PLAIN, .05, 6, a + b); } g.pop(); } },
  fish(g, r) { for (let i = 0; i < 11; i++) { g.push().at(-1.12 + i * .224, .98, .3, r.range(-.12, .12)); g.next(); g.blob(0, 0, 0, .075, .05, .26, i % 3 ? '#a9bfc4' : '#d79a83', M.PLAIN, .05, 7, i); g.next(); g.tri([0, .02, -.2], [.1, .02, -.36], [-.1, .02, -.36], '#93abb2', M.PLAIN); g.pop(); } },
  bread(g, r) { for (let i = 0; i < 14; i++) { g.next(); g.blob(-1.05 + (i % 7) * .35, 1 + (i > 6 ? .1 : 0), i > 6 ? .12 : .42, .15, .09, .2, shade('#d99c55', r.range(.88, 1.12)), M.PLAIN, .12, 8, i); } },
  cloth(g, r) { const c = ['#b7483f', '#5d8a92', '#dfae49', '#7c6a92', '#e9dcc0', '#7f9a62']; for (let i = 0; i < 6; i++) { g.next(); g.push().move(-1.1 + i * .44, 1.02, .3).rot('x', Math.PI / 2); g.cyl(0, -.35, 0, .12, .12, .7, 9, c[i], M.CLOTH); g.pop(); if (i % 2) { g.next(); g.sheet((s, t) => [-1.3 + i * .44 + s * .36, .95 - t * .6, .74 + .02 * Math.sin(s * 12)], 5, 2, c[i], M.CLOTH, .36, .6); } } },
  pots(g, r) { for (let i = 0; i < 10; i++) { const x = -1.1 + (i % 5) * .54 + r.range(-.05, .05), z = i > 4 ? .08 : .46, s = r.range(.75, 1.1), c = r.pick(['#b9643f', '#6f8f94', '#c98a52', '#e4d3ad']); g.next(); g.loft([{ y: .92, rx: .09 * s, cx: x, cz: z }, { y: .92 + .13 * s, rx: .16 * s, cx: x, cz: z }, { y: .92 + .26 * s, rx: .1 * s, cx: x, cz: z }, { y: .92 + .34 * s, rx: .13 * s, cx: x, cz: z }], 10, c); } },
};
export function stall(g, r, x, y, z, ry, kind, cols, lights) {
  g.push().at(x, y, z, ry); const w = 2.8;
  for (const a of [-1, 1]) for (const b of [-.55, .95]) { g.next(); g.bar([a * w / 2, 0, b], [a * w / 2, b < 0 ? 2.55 : 2.15, b], .05, .045, TIMBER, M.WOOD, 6); }
  g.next(); g.box(0, .84, .3, w - .06, .08, .95, '#c69d66', M.WOOD); g.next(); g.sheet((s, t) => [(-.5 + s) * (w - .1), .84 - t * .72, .79 + .035 * Math.sin(s * 26) * t], 22, 2, cols[1], M.CLOTH, w, .72); GOODS[kind](g, r);
  g.next(); const f = (s, t) => [(-.5 + s) * (w + .3), lerp(2.12, 2.72, t) - .1 * Math.sin(Math.PI * t) - .05 * Math.sin(Math.PI * s), lerp(1.3, -.65, t)];
  g.sheet(f, 8, 5, cols[0], M.STRIPE, w + .3, 2.1); g.next(); g.sheet((s, t) => { const p = f(s, 0); return [p[0], p[1] - (1 - t) * .24 * (.72 + .28 * Math.cos(s * (w + .3) * 12.566)), p[2] + .015]; }, 30, 1, cols[0], M.STRIPE, w + .3, .3);
  if (lights) { g.next(); g.box(.9, 1.72, .9, .15, .2, .15, '#ffd98a', M.LAMP); g.bar([.9, 1.92, .9], [.9, 2.15, .9], .01, .01, IRON, M.INK, 3); addLight(g, lights, .7, 1.7, 1.3, .8, 6); }
  g.pop(); basketRow(g, r, x, y, z, ry, kind);
}
function basketRow(g, r, x, y, z, ry, kind) { g.push().at(x, y, z, ry); if (kind === 'fruit') { basket(g, -.8, 0, 1.25, 1.1, '#cf5a3e'); basket(g, 0, 0, 1.3, 1, '#96a94c'); basket(g, .8, 0, 1.22, 1.1, '#e2a23c'); } else if (kind === 'fish') { barrel(g, -1.05, 0, 1.2, .7); basket(g, 0, 0, 1.25, 1, '#a9bfc4'); } else if (kind === 'bread') { sack(g, 1.1, 0, 1.25, 1); basket(g, -.7, 0, 1.25, 1, '#d99c55'); } else crate(g, 1, 0, 1.3, .6, .2); g.pop(); }

export function fountain(g) {
  for (let i = 0; i < 2; i++) { g.next(); g.cyl(0, i * .16, 0, 2.5 - i * .3, 2.5 - i * .3, .16, 16, STONE, M.STONE); }
  g.next(); g.loft([{ y: .32, rx: 1.75, p: 6 }, { y: .95, rx: 1.75 }, { y: 1, rx: 1.88 }, { y: 1.1, rx: 1.88 }], 16, FRAME, M.STONE, { capTop: false }); g.next(); g.cyl(0, .35, 0, 1.62, 1.62, .55, 16, '#8db8b4', M.PLAIN); g.next(); g.loft([{ y: 1.1, rx: 1.88 }, { y: 1.1, rx: 1.6 }, { y: .8, rx: 1.6 }], 16, FRAME, M.PLAIN, { capTop: false, capBottom: false });
  g.next(); g.loft([{ y: .8, rx: .5 }, { y: 1.2, rx: .3 }, { y: 2, rx: .22 }, { y: 2.2, rx: .4 }, { y: 2.3, rx: .95 }, { y: 2.42, rx: 1 }, { y: 2.42, rx: .2 }, { y: 3, rx: .15 }], 14, FRAME, M.PLAIN);
  g.push().at(0, 3, 0, .35, 1.05); statue(g); g.pop();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; g.next(); let p = [Math.cos(a) * .95, 2.38, Math.sin(a) * .95]; for (let k = 1; k < 6; k++) { const t = k / 5, q = [Math.cos(a) * (.95 + t * .35), 2.38 - 1.5 * t * t, Math.sin(a) * (.95 + t * .35)]; g.bar(p, q, .03, .03, '#e6f0ea', M.PLAIN, 4); p = q; } }
}
export function crane(g) {
  g.next(); g.box(0, 0, 0, 1.8, .3, 1.8, TIMBER, M.WOOD); g.next(); g.bar([0, .3, 0], [0, 4.6, 0], .2, .16, '#8a6244', M.WOOD, 8); g.next(); g.bar([0, 3, 0], [0, 5.6, 3.6], .13, .1, '#8a6244', M.WOOD, 6); g.next(); g.bar([0, 1.2, 0], [0, 4.2, 1.7], .09, .09, '#8a6244'); g.bar([0, 4.6, 0], [0, 5.6, 3.6], .03, .03, DARK, M.INK, 3);
  g.next(); g.push().move(-.45, 1.3, 0).rot('z', -Math.PI / 2); g.cyl(0, 0, 0, .3, .3, .9, 10, '#b98453', M.WOOD); g.pop(); g.next(); g.bar([0, 5.6, 3.6], [0, 2.9, 3.6], .02, .02, DARK, M.INK, 3); g.push().at(0, 1.9, 3.6, .5); crate(g, 0, 0, 0, 1); g.bar([-.4, .8, 0], [0, 1.15, 0], .02, .02, DARK, M.INK, 3); g.bar([.4, .8, 0], [0, 1.15, 0], .02, .02, DARK, M.INK, 3); g.pop();
}
export function table(g, r, x, y, z, ry) { // tavern table with mugs, two benches
  g.push().at(x, y, z, ry); g.next(); g.box(0, .74, 0, 1.7, .08, .8, '#b98453', M.WOOD); for (const a of [-.65, .65]) { g.next(); g.box(a, 0, 0, .1, .74, .6, TIMBER, M.WOOD); } for (const s of [-1, 1]) { g.next(); g.box(0, .42, s * .75, 1.7, .07, .3, '#a9764a', M.WOOD); for (const a of [-.65, .65]) g.box(a, 0, s * .75, .08, .42, .24, TIMBER, M.WOOD); }
  for (let i = 0; i < 4; i++) { const mx = -.55 + i * .37, mz = i % 2 ? .22 : -.2; g.next(); g.cyl(mx, .82, mz, .06, .055, .15, 8, '#d9c08a'); g.next(); g.blob(mx, .98, mz, .062, .03, .062, '#fff8e8', M.PLAIN, .1, 6); } g.next(); g.cyl(.05, .82, 0, .035, .03, .14, 6, '#f7edd6'); g.next(); g.blob(.05, 1.0, 0, .035, .06, .035, '#ffd98a', M.LAMP, 0, 6); g.pop();
}

// ---- boats. Built with the waterline at y = 0, bow towards +z.
function hull(g, L, B, D, draft, col, o = {}) {
  const { stern = .7, sheer = .32, mat = M.WOOD } = o;
  const beam = (t) => B / 2 * Math.pow(Math.max(0, 1 - Math.pow(t, 3.1)), .72) * lerp(stern, 1, smooth(0, .42, t)), top = (t) => D * (1 + sheer * (Math.pow(2 * t - 1, 2) * (t > .5 ? 1.25 : .8)));
  const f = (s, t) => { const a = s * 2 - 1, k = Math.abs(a), b = beam(t); return [Math.sign(a) * b * Math.pow(k, .5), lerp(-draft, top(t), Math.pow(k, 2.1)), (t - .5) * L + k * k * .12 * L * t * t]; };
  g.next(); g.sheet((s, t) => f(1 - s, t), 16, 22, col, mat, B * 1.4 + D * 2, L, true);
  g.next(); { const b = beam(0); for (let i = 0; i < 6; i++) { const a = i / 6, c = (i + 1) / 6, y0 = lerp(-draft, top(0), a), y1 = lerp(-draft, top(0), c), w0 = b * Math.pow(a, .24), w1 = b * Math.pow(c, .24); g.quad([w0, y0, -L / 2 - .005], [-w0, y0, -L / 2 - .005], [-w1, y1, -L / 2 - .005], [w1, y1, -L / 2 - .005], shade(col, 1.12), mat); } }
  return { f, beam, top, L };
}
function rail(g, h, r, col, lo = 0, n = 18) { g.next(); for (const s of [0, 1]) for (let i = 0; i < n; i++) { const p = h.f(s, i / n * .995), q = h.f(s, (i + 1) / n * .995); p[1] += lo; q[1] += lo; g.bar(p, q, r, r, col, M.PLAIN, 5); } }
function wale(g, h, a0, a1, col, off = .035, mat = M.PLAIN) { for (const s of [1, -1]) { g.next(); g.sheet((u, v) => { const a = lerp(a0, a1, u), p = h.f(.5 + s * a / 2, v * .985); p[0] += s * off; return s > 0 ? p : p; }, 2, 22, col, mat, a1 - a0, h.L, true); } }
export function rowboat(g, col) {
  const h = hull(g, 3.6, 1.35, .42, .2, col, { stern: .72 }); rail(g, h, .045, '#e9d5a8'); g.next(); for (const t of [.25, .5, .74]) { const b = h.beam(t); g.box(0, .24, (t - .5) * 3.6, b * 1.9, .06, .26, '#c99c66', M.WOOD); } g.next(); g.box(0, .02, -.1, .85, .03, 2.7, '#a9764a', M.WOOD);
  for (const s of [-1, 1]) { g.next(); g.bar([s * .25, .34, -1.2], [s * .38, .4, 1.1], .03, .03, '#d8b27a'); g.box(s * .4, .39, 1.25, .14, .02, .42, '#d8b27a', M.WOOD); }
}
export function lugger(g, col, sail, up) {
  const h = hull(g, 7.4, 2.5, .95, .5, col, { stern: .74, sheer: .45 }); rail(g, h, .06, '#e9d5a8'); wale(g, h, .8, .9, '#e6c98d'); g.next(); g.sheet((s, t) => { const b = h.beam(t * .94) * .93; return [(s * 2 - 1) * b, .5 + .12 * Math.pow(2 * t - 1, 2), (t * .94 - .5) * 7.4]; }, 6, 10, '#c99c66', M.WOOD, 2.2, 7, false);
  g.next(); g.box(0, .5, -1.9, 1.3, .8, 1.5, '#e6d6b2', M.WOOD); g.next(); g.box(0, 1.3, -1.9, 1.5, .08, 1.7, '#7f5a42', M.WOOD); g.next(); g.bar([0, .4, .6], [0, 6.6, .35], .1, .055, '#a9764a', M.WOOD, 7); barrel(g, .55, .5, -.3, .6); sack(g, -.5, .5, -.2, .8); basket(g, .1, .52, 1.7, 1, '#a9bfc4'); g.next(); g.blob(-.4, .62, 1.4, .5, .2, .55, '#8a7a58', M.THATCH, .3, 9, 4);
  g.next(); if (up) { g.bar([-1.2, 5.0, .9], [1.0, 6.1, -.5], .05, .04, '#a9764a'); g.sheet((s, t) => { const x = lerp(-1.25, 1.05, s) * lerp(1, 1.05, t); return [x, lerp(1.6, lerp(5, 6.05, s), t), .55 - (s - .5) * 1.3 + .55 * Math.sin(Math.PI * t) * Math.sin(Math.PI * s)]; }, 8, 9, sail, M.CLOTH, 2.3, 4); }
  else { g.bar([-.15, 1.7, 2.1], [.15, 2.4, -2.6], .05, .05, '#a9764a'); g.sheet((s, t) => { const a = s * 6.283, rr = .2 + .05 * Math.sin(t * 25); return [Math.cos(a) * rr, lerp(1.62, 2.28, t) - .06 + Math.sin(a) * rr, lerp(1.9, -2.4, t)]; }, 8, 14, sail, M.CLOTH, 1.3, 4.4, false); }
  g.next(); g.bar([0, 6.4, .35], h.f(0, .1), .015, .015, DARK, M.INK, 3); g.bar([0, 6.4, .35], h.f(1, .1), .015, .015, DARK, M.INK, 3); g.bar([0, 6.4, .35], h.f(.5, .99).map((v, i) => i === 1 ? 1.4 : v), .015, .015, DARK, M.INK, 3); g.bar([0, 6.4, .35], h.f(0, .5), .015, .015, DARK, M.INK, 3); g.bar([0, 6.4, .35], h.f(1, .5), .015, .015, DARK, M.INK, 3);
}
export function tallShip(g, lights) {
  const L = 19, h = hull(g, L, 5.2, 2.7, 1.2, '#5d4636', { stern: .74, sheer: .42 });
  wale(g, h, .7, .795, '#e0b565', .05); wale(g, h, .9, .935, '#e0b565', .05); wale(g, h, .935, 1.0, '#8d4536', .045);
  rail(g, h, .1, '#e9d5a8', .02, 22); for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const p = h.f(.5 + s * .747 / 2, .16 + i * .095); g.next(); g.box(p[0] + s * .06, p[1] - .17, p[2], .1, .36, .42, '#3c2f28', M.PLAIN); }
  g.next(); g.sheet((s, t) => { const b = h.beam(t * .93) * .92; return [(s * 2 - 1) * b, 1.95 + (t < .24 ? .75 : t > .78 ? .5 : 0), (t * .93 - .5) * L]; }, 6, 34, '#d2a973', M.WOOD, 5, L, false);
  g.next(); g.box(0, 1.9, -8.95, 3.6, 2.2, .8, '#8d4536', M.WOOD); for (let i = 0; i < 4; i++) { g.push().move(0, 0, -9.35).rot('y', Math.PI); windowAt(g, -1.2 + i * .8, 2.45, .02, .3, .5, { sill: false, lit: 250, frame: '#e0b565' }); g.pop(); } g.next(); g.box(0, 4.1, -9, 3.9, .16, 1, '#e0b565'); g.next(); g.box(0, 4.3, -9.3, .3, .4, .3, '#ffd98a', M.LAMP);
  g.next(); g.box(0, 2, .4, 1.8, .3, 1.8, '#a9764a', M.WOOD); g.push().at(0, 1.95, -2.6, .4); rowboat(g, '#c9a36b'); g.pop(); barrel(g, 1.3, 1.95, 1.6, .9); barrel(g, .7, 1.95, 2.2, .9); crate(g, -1.3, 1.95, 1.8, .8);
  const masts = [[4.6, 15.2, 3], [-1.6, 17, 3], [-6.4, 12.4, 2]], top = [];
  for (const [z, H, n] of masts) {
    g.next(); g.bar([0, 1, z], [0, H, z - .5], .2, .07, '#b98453', M.WOOD, 8); top.push([0, H - .4, z - .48]); g.next(); g.cyl(0, H * .56, z - .28, .55, .65, .14, 10, TIMBER, M.WOOD);
    let y = 4.7; for (let i = 0; i < n; i++) { const hgt = [4.0, 3.5, 2.3][i] * (H / 16.5), w0 = [6.6, 5.6, 4.1][i] * (H / 16.2), w1 = [5.7, 4.3, 3.2][i] * (H / 16.2), zz = z - .1 - i * .13, furled = z < -6 && i === 0;
      g.next(); g.bar([-w1 / 2 - .3, y + hgt, zz + .22], [w1 / 2 + .3, y + hgt, zz + .22], .075, .075, '#a9764a', M.WOOD, 6);
      if (furled) { g.next(); g.sheet((s, t) => { const a = s * 6.283, rr = .2 + .04 * Math.sin(t * 40); return [lerp(-w1 / 2, w1 / 2, t), y + hgt - .2 + Math.sin(a) * rr, zz + .3 + Math.cos(a) * rr]; }, 7, 16, '#eee0c2', M.CLOTH, 1.2, w1, false); }
      else { g.next(); g.sheet((s, t) => { const w = lerp(w0, w1, t), bul = Math.sin(Math.PI * Math.min(1, t * .85 + .1)) * Math.sin(Math.PI * (s * .9 + .05)); return [(s - .5) * w * (1 - .06 * Math.sin(Math.PI * t)), y + .12 + t * (hgt - .2) + (1 - t) * .5 * Math.sin(Math.PI * s), zz + .34 + bul * (1.25 - i * .22)]; }, 10, 9, i % 2 ? '#f3e7cc' : '#eee0c2', M.CLOTH, w0, hgt); }
      y += hgt + .18; }
    for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const p = h.f(s, z / L + .5 - .02 - i * .035); g.bar(p, [0, H * .57, z - .28], .022, .022, DARK, M.INK, 3); if (i < 3) for (let k = 1; k < 11; k++) { const q = h.f(s, z / L + .5 - .055 - i * .035), t = k / 13; g.bar(p.map((v, a) => lerp(v, [0, H * .57, z - .28][a], t)), q.map((v, a) => lerp(v, [0, H * .57, z - .28][a], t)), .012, .012, DARK, M.INK, 3); } }
  }
  g.next(); const bow = [0, 4.4, L / 2 + .6], sp = [0, 6.5, L / 2 + 5.6]; g.bar([0, 3.6, L / 2 - 1], sp, .15, .06, '#b98453', M.WOOD, 7); for (const [a, b] of [[top[0], sp], [top[1], top[0]], [top[2], top[1]], [[0, 9, 4.4], sp], [[0, 9.4, -1.9], [0, 3.6, 5]], [top[2], [0, 4.2, -9.4]]]) { g.next(); g.bar(a, b, .022, .022, DARK, M.INK, 3); }
  for (const [k, c] of [[.12, .88], [.36, .78]]) { g.next(); const A = [0, 9 + k * 6, 4.5], B = sp.map((v, i) => lerp(bow[i], v, c)); g.sheet((s, t) => { const base = [lerp(0, .9, s), lerp(B[1], 5.1, s) + .15, lerp(B[2], 6.2, s)]; const u = 1 - t; return [lerp(A[0], base[0], u) + (k < .2 ? .85 : .2) * Math.sin(Math.PI * u) * Math.sin(Math.PI * s * .9), lerp(A[1] - 1, base[1], u), lerp(A[2] + .4, base[2], u)]; }, 6, 9, '#f3e7cc', M.CLOTH, 3, 5); }
}
export function pigeon(g, x, y, z, ry, peck) {
  g.push().at(x, y, z, ry, 1.05); g.next(); g.blob(0, .13, 0, .062, .068, .115, '#a3a6ad', M.PLAIN, .05, 8); g.box(0, .11, -.15, .07, .025, .12, '#6f747e', M.PLAIN); const hy = peck ? .1 : .235, hz = peck ? .15 : .085; g.bar([0, .15, .06], [0, hy, hz], .04, .03, '#6d8f88', M.PLAIN, 6); g.next(); g.blob(0, hy + .01, hz + .01, .034, .034, .04, '#7d8390', M.PLAIN, 0, 6); g.box(0, hy, hz + .055, .014, .014, .035, '#c98a4c', M.INK); for (const s of [-1, 1]) g.bar([s * .025, 0, .01], [s * .025, .08, 0], .008, .008, '#c4685a', M.INK, 3); g.pop();
}
export function dog(g, x, y, z, ry) { // sitting, unimpressed
  const c = '#c99c62', w = '#f3e6c8'; g.push().at(x, y, z, ry, 1.1); g.next(); g.loft([{ y: .04, rx: .15, rz: .19, cz: -.08 }, { y: .22, rx: .15, rz: .17, cz: -.05 }, { y: .4, rx: .115, rz: .12, cz: .03 }, { y: .54, rx: .085, rz: .09, cz: .08 }, { y: .62, rx: .07, rz: .075, cz: .1 }], 11, c); g.next(); g.blob(0, .7, .13, .095, .09, .1, c, M.PLAIN, .05, 10); g.next(); g.blob(0, .665, .235, .045, .042, .075, w, M.PLAIN, .05, 8); g.blob(0, .685, .305, .02, .016, .014, '#2b211c', M.INK, 0, 6);
  for (const s of [-1, 1]) { g.next(); g.blob(s * .095, .7, .08, .028, .085, .05, '#8a5f3c', M.PLAIN, .1, 7); g.blob(s * .042, .73, .205, .012, .014, .01, '#2b211c', M.INK, 0, 5); g.next(); g.bar([s * .07, .42, .1], [s * .075, .03, .17], .042, .032, c, M.PLAIN, 7); g.next(); g.blob(s * .075, .03, .2, .04, .03, .06, w, M.PLAIN, 0, 7); g.next(); g.blob(s * .14, .13, -.03, .07, .12, .13, c, M.PLAIN, .05, 8); } g.next(); g.bar([0, .06, -.24], [.18, .05, -.42], .035, .02, c, M.PLAIN, 6); g.pop();
}
export function rat(g) {
  const c = '#7b6a5c'; g.next(); g.blob(0, .085, 0, .065, .075, .15, c, M.THATCH, .08, 9); g.next(); g.blob(0, .095, .155, .04, .042, .075, c, M.PLAIN, 0, 8); g.blob(0, .09, .225, .012, .012, .012, '#d99a8c', M.PLAIN, 0, 5); for (const s of [-1, 1]) { g.next(); g.blob(s * .034, .137, .125, .024, .026, .01, '#d9a596', M.PLAIN, 0, 6); g.blob(s * .026, .112, .19, .008, .009, .008, '#2b211c', M.INK, 0, 4); g.bar([s * .045, 0, .08], [s * .035, .05, .08], .012, .012, c, M.PLAIN, 4); g.bar([s * .05, 0, -.08], [s * .04, .05, -.08], .014, .014, c, M.PLAIN, 4); } g.next(); let p = [0, .06, -.14]; for (let i = 1; i <= 6; i++) { const q = [.05 * Math.sin(i * .9), .03 + .03 * (i > 4 ? i - 4 : 0), -.14 - i * .055]; g.bar(p, q, .013 - i * .0014, .012 - i * .0014, '#c98f80', M.PLAIN, 4); p = q; }
}
export function pennant(g, L, H, col, col2) { // waved in the vertex shader: aux.w carries freedom to move
  g.next(); const base = g.pos.length / 3; g.sheet((s, t) => [s * L, (t - .5) * H * (1 - s * .72), 0], 12, 2, col, M.CLOTH, L, H); if (col2) { g.next(); g.sheet((s, t) => [s * L, (t - .5) * H * .34 * (1 - s * .72), .02], 12, 1, col2, M.CLOTH, L, H); g.sheet((s, t) => [s * L, (t - .5) * H * .34 * (1 - s * .72), -.03], 12, 1, col2, M.CLOTH, L, H); }
  for (let i = base; i < g.pos.length / 3; i++) g.aux[i * 4 + 3] = Math.min(255, g.uv[i * 2] / L * 200);
}
export { TIMBER, DARK, IRON, STONE, FRAME, BRICK, lanternOn, awning, mixc };
