// Assembles the town: houses along the streets, then the set pieces, then the clutter.
import * as THREE from 'three';
import { Geo, M, rng, noise2, lerp, clamp, smooth, mixc, shade } from './geo.js';
import * as T from './terrain.js';
import * as B from './buildings.js';
import * as P from './props.js';

export function buildTown(seed = 7) {
  const r = rng(seed), g = new Geo(), leaf = new Geo(), lights = [], smoke = [], placed = [];
  const gy = T.groundY;
  const corners = (b, m = 0) => { const c = Math.cos(b.ry), s = Math.sin(b.ry); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => { const x = a * (b.w / 2 + m), z = e * (b.d / 2 + m); return [b.x + x * c + z * s, b.z - x * s + z * c]; }); };
  const hit = (a, b, m) => { const A = corners(a, m), C = corners(b, 0); for (const Q of [A, C]) for (let i = 0; i < 2; i++) { const ax = [Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]]; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of A) { const v = p[0] * ax[0] + p[1] * ax[1]; a0 = Math.min(a0, v); a1 = Math.max(a1, v); } for (const p of C) { const v = p[0] * ax[0] + p[1] * ax[1]; b0 = Math.min(b0, v); b1 = Math.max(b1, v); } if (a1 < b0 || b1 < a0) return false; } return true; };
  const free = (b, m = .25) => { for (const p of placed) if (hit(b, p, m)) return false; const n = 4; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const c = Math.cos(b.ry), s = Math.sin(b.ry), x = (i / n - .5) * b.w, z = (j / n - .5) * b.d, X = b.x + x * c + z * s, Z = b.z - x * s + z * c; if (T.paveD(X, Z) < .12 || T.landDist(X, Z) < 4) return false; } return true; };
  // Set pieces first.
  const tav = { x: -28.6, z: -3.9, w: 11.8, d: 7.8, ry: 0 }, ch = { x: 13, z: -51.4, w: 16.5, d: 10, ry: 0 }, mill = { x: -39, z: -45, w: 6, d: 6, ry: 0 };
  placed.push(tav, ch, mill);
  g.push().at(tav.x, T.QUAY_Y, tav.z); B.tavern(g, r, lights, smoke); g.pop();
  g.push().at(ch.x, T.PLAZA.y, ch.z + 3.4, 0, .95); B.courthouse(g, lights); g.pop();
  g.push().at(mill.x, gy(mill.x, mill.z) + .6, mill.z, 0, 1.45); B.windmillBody(g); g.pop();

  const WALLS = ['#f3e6c8', '#efd8ab', '#ecdcc0', '#e9c9a0', '#e8d3b8', '#f0dfc0', '#dcd6c0', '#e6bfa0', '#efe2b8'], ROOFS = ['#c56e50', '#bb6145', '#cd7f5a', '#b25c46', '#c97c58', '#c98a5e', '#bd6a4c'], SH = ['#6f8f86', '#5f7f8c', '#8a4c40', '#7c8c5c', '#b98a4a', null], DOORS = ['#7c3a30', '#4f6f78', '#5f7a55', '#8a6a3c', '#3f5560'], SIGN = [['loaf', '#cf7a4a'], ['boot', '#5f8a92'], ['fish', '#5f8a92'], ['coin', '#c9913c'], ['loaf', '#a9483c']];
  let shops = 0, count = 0;
  for (const name of ['axis', 'west', 'east', 'cross', 'stairW', 'stairE', 'upper', 'back', 'midW', 'quay']) {
    const S = T.streets[name];
    for (const side of name === 'quay' ? [-1] : [1, -1]) {
      let i = 1; while (i < S.length - 1) {
        const s = S[i], w = r() < .5 ? r.range(4.4, 6.8) : r.range(3.9, 5), d = r.range(4.1, 5.3), nx = -s.dz * side, nz = s.dx * side, off = s.w + d / 2 + (name === 'quay' ? .55 : .5);
        const ry = Math.atan2(-nx, -nz), b = { x: s.x + nx * off, z: s.z + nz * off, w, d, ry };
        if (!free(b, .06)) { i++; continue; }
        const big = r(), st = name === 'quay' ? r.pick([2, 3, 3]) : big > .72 ? 3 : 2; const cs = corners(b), ys = cs.map((p) => gy(p[0], p[1])), y = Math.max(s.y + .05, gy(s.x + nx * (s.w + .3), s.z + nz * (s.w + .3)));
        const shop = (name === 'quay' && r.chance(.75)) || (['west', 'east', 'axis'].includes(name) && r.chance(.3)); const k = SIGN[shops % SIGN.length];
        b.y = y; b.st = st; placed.push(b); count++;
        g.push().at(b.x, y, b.z, ry);
        const style = r.pick(['plaster', 'plaster', 'timber', 'timber', 'brick', 'stone']);
        B.house(g, r, { w: w - (style === 'timber' ? .9 : .12), d: d - (style === 'timber' ? .8 : 0), st, style, wall: style === 'brick' ? r.pick(['#d3947a', '#d9a183']) : r.pick(WALLS), roof: r.chance(.16) ? '#8b98a0' : r.pick(ROOFS), slate: false, front: w < 5.6 && r.chance(.5), hip: w > 5.6 && r.chance(.25), drop: Math.max(1, y - Math.min(...ys) + .6), shutter: r.pick(SH), door: r.pick(DOORS), lamp: r.chance(.42) || shop, shop: shop ? (shops++, { kind: k[0], col: k[1] }) : null }, lights, smoke);
        g.pop(); i += Math.max(2, Math.floor(w * .8 / .5));
      }
    }
  }
  // Infill behind the street fronts, so the blocks read as solid town.
  for (let k = 0; k < 2600 && count < 150; k++) {
    const x = r.range(-42, 42), z = r.range(-52, -2), d = T.paveD(x, z); if (d < 2.3 || d > 9.5) continue; const w = r.range(3.8, 5.4), dd = r.range(3.8, 5), near = T.streetDist(x, z)[1], ry = Math.atan2(near.x - x, near.z - z), b = { x, z, w, d: dd, ry }; if (!free(b, .5)) continue;
    const ys = corners(b).map((p) => gy(p[0], p[1])), y = lerp(Math.min(...ys), Math.max(...ys), .6); b.y = y; placed.push(b); count++; g.push().at(x, y, z, ry);
    B.house(g, r, { w, d: dd, st: r.chance(.3) ? 2 : 1, style: r.pick(['plaster', 'stone', 'brick']), wall: r.pick(WALLS), roof: r.pick(ROOFS), front: r.chance(.5), drop: y - Math.min(...ys) + .8, shutter: r.pick(SH), door: r.pick(DOORS) }, lights, smoke); g.pop();
  }
  // Steps on the steep streets.
  for (const [name, S] of Object.entries(T.streets)) {
    if (name === 'quay' || name === 'main') continue; let y0 = S[0].y;
    for (let i = 1; i < S.length; i++) {
      const p = S[i - 1], s = S[i], dy = s.y - p.y; if (Math.abs(s.slope) < .17) { y0 = s.y; continue; }
      const up = Math.sign(dy); while ((s.y - y0) * up >= .16) { y0 += up * .16; const f = clamp((y0 - p.y) / dy), run = .16 * .5 / Math.abs(dy); g.next(); g.push().at(lerp(p.x, s.x, f), 0, lerp(p.z, s.z, f), Math.atan2(s.dx, s.dz)); g.box(0, y0 - .5, up * (run / 2 + .05), s.w * 2 - .1, .56, run + .14, mixc('#e8d9b6', '#d6c5a0', r()), M.STONE, 'y'); g.pop(); }
    }
  }

  // Quay wall, coping, bollards, jetties, breakwater.
  g.next(); g.box(-1.5, -3, T.QUAY_Z - .35, 74, 4.42, .9, '#cdbb98', M.STONE, 'yz'); g.next(); g.box(-1.5, 1.4, T.QUAY_Z - .3, 74.2, .2, 1.05, B.FRAME, M.STONE, 'y');
  for (let x = -36; x < 35; x += 3.1) { g.next(); g.loft([{ y: 1.55, rx: .2, cx: x, cz: 9.55 }, { y: 1.95, rx: .15, cx: x, cz: 9.55 }, { y: 2.1, rx: .24, cx: x, cz: 9.55 }, { y: 2.2, rx: .16, cx: x, cz: 9.55 }], 8, B.IRON); }
  for (const x of [-32, -8.5, 8, 28]) for (let i = 0; i < 9; i++) { g.next(); g.box(x + i * .36, -2.5, 10.6, .36, 2.5 + 1.5 - i * .3, 1.2, '#d3c29d', M.STONE, 'yz'); }
  const jetties = [{ x: -8, z1: 20.5 }, { x: 15, z1: 22.5 }];
  for (const j of jetties) { for (let z = 10.2; z < j.z1; z += .42) { g.next(); g.box(j.x + r.range(-.05, .05), 1.24, z, 2.7, .1, .38, shade('#c49a68', r.range(.88, 1.08)), M.WOOD); } for (let z = 11; z <= j.z1; z += 2.8) for (const s of [-1, 1]) { g.next(); g.bar([j.x + s * 1.3, -3, z], [j.x + s * 1.3, s > 0 ? 2.1 : 1.95, z], .15, .13, B.TIMBER, M.WOOD, 7); } g.next(); g.box(j.x - 1.15, 1.06, (10 + j.z1) / 2, .16, .18, j.z1 - 10, B.TIMBER, M.WOOD); g.box(j.x + 1.15, 1.06, (10 + j.z1) / 2, .16, .18, j.z1 - 10, B.TIMBER, M.WOOD); P.lampPost(g, j.x + 1.0, 1.3, j.z1 - .7, lights); }
  const BW = [[36, 7], [41, 11.5], [41.5, 19], [T.LIGHT.x, T.LIGHT.z]], bw = []; for (let i = 0; i < 60; i++) { const t = i / 59 * 2.999, k = Math.floor(t), f = t - k, a = BW[Math.max(0, k - 1)], b = BW[k], c = BW[k + 1], d = BW[Math.min(3, k + 2)], q = (n) => .5 * (2 * b[n] + (c[n] - a[n]) * f + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * f * f + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * f * f * f); bw.push([q(0), q(1)]); }
  for (let i = 0; i < 59; i++) { const [x, z] = bw[i], [x1, z1] = bw[i + 1], ry = Math.atan2(x1 - x, z1 - z); g.push().at(x, 0, z, ry); g.next(); g.box(0, -3, .2, 3.1, 4.4, .56, i % 2 ? '#d6c6a4' : '#cbb994', M.STONE, 'y'); g.next(); g.box(1.35, 1.4, .2, .45, .6, .56, '#dccdaa', M.STONE, 'y'); g.pop(); for (let k = 0; k < 2; k++) { const s = r.pick([-1, 1, 1]), o = r.range(1.7, 2.8), c = Math.cos(ry), sn = Math.sin(ry); g.next(); g.blob(x + c * o * s, r.range(-.35, .15), z - sn * o * s, r.range(.45, .85), r.range(.4, .7), r.range(.45, .85), r.pick(['#bfae8c', '#ad9d80', '#cdbd9a']), M.ROCK, .5, 7, r() * 60); } }
  g.push().at(T.LIGHT.x, 0, T.LIGHT.z, -1.9); B.lighthouse(g, lights); g.pop();
  for (let k = 0; k < 420; k++) { const a = r() * 6.283, R = r.range(.93, 1.05), x = Math.cos(a) * 60 * R, z = -24 + Math.sin(a) * 41 * R, e = T.landDist(x, z); if (Math.abs(e) > 2.2 || z > 9 || (z > 2 && Math.abs(x) < 37)) continue; const s = r.range(.4, 1.5); g.next(); g.blob(x, Math.max(-.2, gy(x, z)) + s * .1, z, s, s * r.range(.5, 1), s, r.pick(['#c2b08c', '#ae9e80', '#d0bf9b']), M.ROCK, .55, 7, r() * 90); }

  // Terrace wall under the market, with vaults let into it, and the grand steps.
  const ST = T.STEPS, my0 = T.MARKET.y, n = 21; for (let i = 0; i < n; i++) { const t = i / n; g.next(); g.box(ST.x, T.QUAY_Y - .4, lerp(ST.z1, ST.z0, t) - .3, ST.hw * 2, lerp(0, my0 - T.QUAY_Y, (i + 1) / n) + .4, .62, i % 2 ? '#eadbb8' : '#e2d2ad', M.STONE, 'y'); }
  g.next(); g.box(ST.x, my0 - .4, ST.z0 - .35, ST.hw * 2 + .3, .46, 1.3, '#e6d7b3', M.STONE, 'y');
  for (const s of [-1, 1]) { const x = ST.x + s * (ST.hw + .3); for (let i = 0; i < 5; i++) { const a = lerp(ST.z1 + .4, ST.z0, i / 5), b = lerp(ST.z1 + .4, ST.z0, (i + 1) / 5), y = lerp(T.QUAY_Y, my0, (i + 1) / 5); g.next(); g.box(x, T.QUAY_Y - .4, (a + b) / 2, .6, y - T.QUAY_Y + 1, Math.abs(b - a), '#dccba6', M.STONE, 'y'); g.next(); g.box(x, y + .6, (a + b) / 2, .74, .12, Math.abs(b - a) + .1, B.FRAME); }
    for (const [z, y] of [[ST.z1 + .5, T.QUAY_Y + .9], [ST.z0 - .1, my0 + .9]]) { g.next(); g.box(x, T.QUAY_Y - .4, z, .86, y - T.QUAY_Y + .4, .86, '#e6d8b6', M.STONE, 'y'); g.next(); g.box(x, y, z, 1.02, .16, 1.02, B.FRAME); if (z > -4) P.lampPost(g, x, y + .1, z, lights); else { g.next(); g.loft([{ y: y + .16, rx: .2, cx: x, cz: z }, { y: y + .5, rx: .42, cx: x, cz: z }, { y: y + .62, rx: .44, cx: x, cz: z }], 10, '#b9704a'); for (let k = 0; k < 26; k++) { const q = Math.sqrt(k / 26) * .42; leaf.next(); leaf.blob(x + Math.cos(k * 2.4) * q, y + .72 + (.45 - q) * .9 + (k % 3) * .04, z + Math.sin(k * 2.4) * q, .13, .12, .13, k % 4 === 1 ? '#c9685a' : k % 4 === 3 ? '#e2b04e' : '#8aa35e', M.LEAF, .12, 9, k); } } } }
  for (const [x0, x1] of [[-13.6, ST.x - ST.hw - .6], [ST.x + ST.hw + .6, 13.6]]) { const L = x1 - x0, cx = (x0 + x1) / 2; g.next(); g.box(cx, T.QUAY_Y - .5, -7.55, L, my0 - T.QUAY_Y + .5, .7, '#d9c9a5', M.STONE, 'y'); g.next(); g.box(cx, my0, -7.5, L, .14, .95, B.FRAME); g.next(); g.box(cx, my0 + .82, -7.5, L, .13, .42, B.FRAME); const k = Math.round(L / .42); for (let i = 0; i < k; i++) { const x = x0 + (i + .5) * L / k; g.next(); if (i % 6 === 0) g.box(x, my0 + .14, -7.5, .36, .7, .36, '#e9dbb9', M.STONE); else g.loft([{ y: my0 + .14, rx: .08, cx: x, cz: -7.5 }, { y: my0 + .36, rx: .11, cx: x, cz: -7.5 }, { y: my0 + .6, rx: .06, cx: x, cz: -7.5 }, { y: my0 + .82, rx: .09, cx: x, cz: -7.5 }], 6, B.FRAME); }
    for (let i = 0; i < 2; i++) { const x = x0 + L * (i + .5) / 2; g.push().at(x, T.QUAY_Y, -7.2); g.next(); for (let q = 0; q < 9; q++) { const a0 = Math.PI * q / 9, a1 = Math.PI * (q + 1) / 9, pt = (R, a) => [Math.cos(a) * R, 1.35 + Math.sin(a) * R, .07]; g.quad(pt(1.0, a0), pt(1.32, a0), pt(1.32, a1), pt(1.0, a1), q % 2 ? '#efe2c4' : '#e0d0aa', M.PLAIN); g.next(); g.tri([0, 1.35, .05], [Math.cos(a0), 1.35 + Math.sin(a0), .05], [Math.cos(a1), 1.35 + Math.sin(a1), .05], '#7c4a3a', M.WOOD); } g.next(); g.box(0, 0, 0, 2, 1.36, .1, i ? '#4f6f78' : '#7c4a3a', M.WOOD, 'z'); for (const s of [-1, 1]) { g.next(); g.box(s * 1.16, 0, .03, .32, 1.36, .1, '#efe2c4', M.STONE, 'z'); } g.next(); g.box(0, 0, .06, .05, 2.3, .04, B.DARK, M.INK); g.pop(); P.barrel(g, x + 1.75, T.QUAY_Y, -6.6, 1); if (i) P.crate(g, x - 1.7, T.QUAY_Y, -6.5, .8, .3); else P.barrel(g, x - 1.75, T.QUAY_Y, -6.7, .9); } }
  g.push(); B.lanternOn(g, -9.2, T.QUAY_Y + 2.3, -7.2, lights); B.lanternOn(g, 8.4, T.QUAY_Y + 2.3, -7.2, lights); g.pop();
  P.cart(g, -10.6, T.QUAY_Y, -3.9, 1.2, 'goods'); P.cart(g, 10.6, T.QUAY_Y, -3.4, -.9, 'hay');
  // Market.
  const my = T.MARKET.y, mz = T.MARKET.z + 10; const stalls = [[-8.6, -14.2, .15, 'fruit', ['#b7483f', '#e9dcc0']], [-4.6, -15, 0, 'bread', ['#d59b3e', '#8a4c40']], [8.4, -14.6, -.12, 'cloth', ['#4f8088', '#efe2c4']], [-9.6, -8.2, 1.35, 'pots', ['#6f8f5c', '#e6d2a4']], [9.7, -8.6, -1.4, 'fish', ['#4f8088', '#e9dcc0']], [-5.6, -4.9, Math.PI - .1, 'cloth', ['#8d4a5c', '#efe2c4']], [5.4, -4.9, Math.PI + .1, 'fruit', ['#d59b3e', '#7f9a62']]].map((q) => [q[0], q[1] + mz, ...q.slice(2)]);
  for (const [x, z, ry, k, c] of stalls) { P.stall(g, r, x, my, z, ry, k, c, lights); placed.push({ x, z, w: 3.2, d: 2.4, ry }); }
  g.push().at(-1.6, my, -10.6 + mz); P.fountain(g); g.pop(); placed.push({ x: -1.6, z: -10.6 + mz, w: 5, d: 5, ry: 0 });
  // The crier's stand: three steps and a post with the notice of laws.
  g.push().at(4.3, my, -11.3 + mz, .25); for (let i = 0; i < 2; i++) { g.next(); g.box(0, i * .26, -i * .12, 2.2 - i * .4, .26, 1.8 - i * .4, '#b98453', M.WOOD); }
  g.next(); g.box(1.55, 0, -.55, .13, 2.5, .13, B.TIMBER, M.WOOD); g.box(2.75, 0, -.55, .13, 2.5, .13, B.TIMBER, M.WOOD); g.next(); g.box(2.15, .95, -.55, 1.2, 1.35, .08, '#a9764a', M.WOOD); g.next(); g.push().move(2.15, 2.4, -.55).rot('y', 0); B.gable(g, 1.5, .5, 0, .28, '#b9583f', M.TILE, { over: .12, th: .06, sag: 0 }); g.pop();
  g.next(); g.box(2.15, 2.16, -.2, .17, .24, .17, '#ffd98a', M.LAMP); g.bar([2.15, 2.4, -.2], [2.15, 2.5, -.5], .012, .012, B.IRON, M.INK, 3); B.addLight(g, lights, 1.2, 2.2, .9, 1.3, 9); P.barrel(g, -1.5, 0, .3, .8); g.next(); g.box(-1.5, .8, .3, .2, .28, .2, '#ffd98a', M.LAMP); g.next(); g.loft([{ y: 1.08, rx: .17, cx: -1.5, cz: .3 }, { y: 1.2, rx: .04, cx: -1.5, cz: .3 }], 6, B.IRON); B.addLight(g, lights, -1.5, 1.3, .8, 1.1, 8);
  for (const [x, y, w, h, c] of [[1.95, 1.5, .5, .66, '#fbf1d8'], [2.45, 1.62, .4, .5, '#f4e6c4'], [2.4, 1.08, .46, .46, '#fbf1d8'], [1.88, 1.05, .38, .38, '#efdcb4']]) { g.next(); g.box(x, y, -.5, w, h, .012, c, M.PLAIN, 'z'); for (let i = 0; i < 6; i++) g.box(x, y + h * (.15 + i * .125), -.492, w * (i === 5 ? .4 : .76), .018, .004, B.DARK, M.INK, 'z'); } g.pop(); placed.push({ x: 5, z: -11.6 + mz, w: 5, d: 3, ry: 0 });
  for (const [x, z] of [[-11.2, -4 + mz], [11.2, -4.2 + mz], [-11.3, -16.2 + mz], [2.6, -15.7 + mz], [7, -38], [19.5, -38]]) P.lampPost(g, x, gy(x, z), z, lights);
  for (const [a, b] of [[[-11.2, -4 + mz], [2.6, -15.7 + mz]], [[11.2, -4.2 + mz], [2.6, -15.7 + mz]], [[-11.2, -4 + mz], [-11.3, -16.2 + mz]]]) { const A = [a[0], my + 3.3, a[1]], C = [b[0], my + 3.3, b[1]]; g.next(); g.rope(A, C, .4, .012, B.DARK, 10); for (let i = 1; i < 20; i++) { const t = i / 20, x = lerp(A[0], C[0], t), y = A[1] - 1.6 * t * (1 - t), z = lerp(A[2], C[2], t), dx = (C[0] - A[0]) / 60, dz = (C[2] - A[2]) / 60; g.next(); const c = ['#c4553f', '#efe2c4', '#5d8a92', '#dfae49'][i % 4]; g.tri([x - dx, y, z - dz], [x, y - .36, z], [x + dx, y, z + dz], c, M.CLOTH); g.tri([x + dx, y, z + dz], [x, y - .36, z], [x - dx, y, z - dz], c, M.CLOTH); } }
  P.cart(g, -7.8, my, -11.4 + mz, .5, 'hay'); P.cart(g, 6.9, T.QUAY_Y, 6.2, 1.9, 'goods');
  for (const [x, z, k] of [[10.7, -12, 0], [10.9, -11.2, 1], [-10.9, -12.6, 0], [-3, -15.9, 1], [6.4, -15.6, 0]]) k ? P.crate(g, x, my, z + mz, .7, r()) : P.barrel(g, x, my, z + mz);

  for (let i = 0; i < 17; i++) P.pigeon(g, 1.5 + r.range(-1.7, 1.7), my, -4.35 + mz + r.range(-.55, .45), r() * 6.28, r.chance(.6)); for (let i = 0; i < 9; i++) P.pigeon(g, 3 + r.range(-2, 2), T.QUAY_Y, 3.4 + r.range(-1, 1), r() * 6.28, r.chance(.6)); P.dog(g, 1.7, my, -5.9 + mz, 2.7);
  // Quayside.
  g.push().at(24, T.QUAY_Y, 7.8, -.25); P.crane(g); g.pop();
  for (let k = 0; k < 9; k++) { const cx = r.pick([-34, -17.5, -4, 4, 11, 20, 27, 31]) + r.range(-1, 1), cz = r.range(7.2, 8.8); for (let i = 0; i < 4; i++) { const x = cx + r.range(-1.2, 1.2), z = cz + r.range(-.7, .7), t = r(); t < .4 ? P.barrel(g, x, T.QUAY_Y, z, r.range(.85, 1.05)) : t < .75 ? P.crate(g, x, T.QUAY_Y, z, r.range(.6, .95), r() * 3) : P.sack(g, x, T.QUAY_Y, z, 1.1, '#dcc79c', k + i); } }
  for (let k = 0; k < 5; k++) { const x = [-10.4, 1, 17.6, -24, 30][k]; g.next(); g.blob(x, T.QUAY_Y + .16, 8.4, .8, .26, .55, '#9a8a62', M.THATCH, .4, 10, k); for (let i = 0; i < 5; i++) { g.next(); g.blob(x + Math.cos(i * 1.3) * .6, T.QUAY_Y + .22, 8.4 + Math.sin(i * 1.3) * .4, .09, .09, .09, '#d08a4c', M.PLAIN, 0, 6); } }
  for (const x of [-30, -16, -5, 5.2, 13, 22, 33]) P.lampPost(g, x, T.QUAY_Y, 6.6, lights);
  for (const [x, z, a] of [[-32.6, 1.7, .05], [-29.4, 2.0, -.05], [-25.6, 1.7, .04], [-22.6, 2.1, .1]]) P.table(g, r, x, T.QUAY_Y, z, a);
  for (const x of [-34, -21.6]) { P.barrel(g, x, T.QUAY_Y, .3, 1.1); P.barrel(g, x + .8, T.QUAY_Y, .35, 1.1); P.barrel(g, x + .4, T.QUAY_Y + 1.1, .32, 1); }

  // Trees, hedges and cottage gardens.
  let trees = 0; for (let k = 0; k < 2600 && trees < 170; k++) { const x = r.range(-54, 54), z = r.range(-63, 6), d = T.paveD(x, z), e = T.landDist(x, z); if (d < 1 || e < 3.2 || gy(x, z) < .7) continue; const b = { x, z, w: 2, d: 2, ry: 0 }; let ok = true; for (const p of placed) if (hit(b, p, .1)) { ok = false; break; } if (!ok) continue; const f = T.fieldAt(x, z); if (d > 6.5 && f.r <= .62 && f.edge > .1) continue; placed.push({ ...b, w: 1.6, d: 1.6 }); trees++; P.tree(g, leaf, r, x, gy(x, z), z, r.range(.75, 1.3), r.chance(.22) ? 'tall' : 'round'); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = T.PLAZA.x + s * 9.6, z = -46 + i * 3.4; P.tree(g, leaf, r, x, gy(x, z), z, .9, 'tall'); }
  // Washing across the lanes.
  for (const [name, idx] of [['stairW', 9], ['stairW', 20], ['stairE', 12], ['midW', 7], ['upper', 22], ['axis', 14]]) { const s = T.streets[name][idx]; if (!s) continue; const w = s.w + .7, y = s.y + 4.6, A = [s.x - s.dz * w, y, s.z + s.dx * w], C = [s.x + s.dz * w, y + .2, s.z - s.dx * w]; g.next(); g.rope(A, C, .12, .012, B.DARK, 6); for (let i = 1; i < 6; i++) { const t = i / 6, x = lerp(A[0], C[0], t), yy = lerp(A[1], C[1], t) - .48 * t * (1 - t), z = lerp(A[2], C[2], t), ux = (C[0] - A[0]) / (2 * w), uz = (C[2] - A[2]) / (2 * w), hh = r.range(.5, .85), ww = r.range(.3, .46); g.next(); g.sheet((a, b) => [x + ux * (a - .5) * ww, yy - (1 - b) * hh, z + uz * (a - .5) * ww + .03 * Math.sin(a * 9 + i)], 3, 2, r.pick(['#f6ecd6', '#efe2c4', '#a9c0c4', '#dba793', '#f6ecd6']), M.CLOTH, ww, hh); } }

  const extraLand = (x, z) => { if (Math.hypot(x - T.LIGHT.x, z - T.LIGHT.z) < 3.6) return true; for (let i = 0; i < 59; i += 2) if (Math.hypot(x - bw[i][0], z - bw[i][1]) < 1.9) return true; return false; };
  return { geo: g, leaf, lights, smoke, placed, extraLand, jetties, stalls, houses: count, mill: { x: mill.x, y: gy(mill.x, mill.z) + .6 + 7.1 * 1.45, z: mill.z } };
}
