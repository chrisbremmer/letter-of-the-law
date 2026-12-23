// Houses, tavern, courthouse, lighthouse and windmill. Local frame: front faces +z, y = 0 is the doorstep.
import { M, mixc, shade, rgb } from './geo.js';
const TIMBER = '#6b4a34', DARK = '#4b382c', FRAME = '#efe4cb', STONE = '#d8c8a8', BRICK = '#c08062', IRON = '#4c4a4c';

export function windowAt(g, x, y, z, w, h, o = {}) { // drawn on a +z facing wall at depth z
  const { shutter = null, sill = true, box = null, arch = false, lit = null, frame = FRAME } = o;
  g.next(); g.box(x, y - .07, z + .03, w + .16, h + .14, .08, frame, M.PLAIN, 'z');
  g.next(); g.seed = lit === null ? (Math.abs(Math.sin(x * 12.9 + y * 78.2 + g.m.elements[12] * 3.7 + g.m.elements[14] * 9.1)) * 254) | 0 : lit;
  g.quad([x - w / 2, y, z + .078], [x + w / 2, y, z + .078], [x + w / 2, y + h, z + .078], [x - w / 2, y + h, z + .078], '#8fa3a3', M.GLASS, [0, 0, w, 0, w, h, 0, h]);
  g.seed = 0;
  if (arch) { g.next(); g.box(x, y + h + .07, z + .05, w + .34, .14, .16, frame, M.PLAIN, 'z'); }
  if (sill) { g.next(); g.box(x, y - .17, z + .08, w + .3, .1, .2, STONE, M.PLAIN, 'z'); }
  if (shutter) for (const s of [-1, 1]) { g.next(); g.box(x + s * (w * .75 + .1), y - .05, z + .035, w * .48, h + .1, .07, shutter, M.WOOD, 'z'); }
  if (box) { g.next(); g.box(x, y - .3, z + .2, w + .1, .2, .24, TIMBER, M.WOOD, 'z'); for (let i = 0; i < 4; i++) { g.next(); g.blob(x - w * .38 + i * w * .25, y - .06, z + .22, .13, .12, .12, i % 2 ? box : '#8da05f', M.LEAF, .3, 5, i); } }
}
export function doorAt(g, x, z, col, o = {}) {
  const { w = .95, h = 1.95, hood = true, lights = null, steps = 1 } = o;
  g.next(); g.box(x, 0, z + .04, w + .3, h + .18, .1, o.frame ?? STONE, M.PLAIN, 'z');
  g.next(); g.box(x, 0, z + .1, w, h, .04, col, M.WOOD, 'z');
  g.next(); g.blob(x + w * .34, h * .47, z + .15, .045, .045, .045, '#d9a441', M.PLAIN, 0, 5);
  for (let i = 0; i < steps; i++) { g.next(); g.box(x, -.02 - i * .16, z + .3 + i * .25, w + .5, .16, .5, STONE, M.STONE, 'zy'); }
  if (hood) { g.next(); g.push().move(x, h + .3, z).rot('x', .3); g.box(0, 0, .3, w + .6, .08, .7, '#a8563d', M.TILE); g.pop(); for (const s of [-1, 1]) { g.next(); g.bar([x + s * (w / 2 + .15), h - .15, z + .05], [x + s * (w / 2 + .15), h + .2, z + .48], .035, .035, TIMBER); } }
  if (lights) lanternOn(g, x + w / 2 + .42, h - .05, z, lights);
}
export function lanternOn(g, x, y, z, lights, power = 1) {
  g.next(); g.bar([x, y + .3, z], [x, y + .38, z + .34], .025, .025, IRON, M.INK, 4);
  g.next(); g.box(x, y, z + .34, .2, .26, .2, '#ffd98a', M.LAMP); g.next(); g.loft([{ y: y + .26, rx: .17, cx: x, cz: z + .34 }, { y: y + .38, rx: .03, cx: x, cz: z + .34 }], 5, IRON, M.PLAIN);
  if (lights) addLight(g, lights, x, y + .1, z + .55, power);
}
export function addLight(g, lights, x, y, z, power = 1, radius = 9) {
  const e = g.m.elements; lights.push({ x: e[0] * x + e[4] * y + e[8] * z + e[12], y: e[1] * x + e[5] * y + e[9] * z + e[13], z: e[2] * x + e[6] * y + e[10] * z + e[14], p: power, r: radius });
}
export function chimney(g, x, y, z, h, o = {}) {
  g.next(); g.box(x, y, z, .62, h, .52, o.col ?? BRICK, M.BRICK, 'y'); g.next(); g.box(x, y + h, z, .8, .14, .7, STONE, M.PLAIN);
  for (const s of [-.15, .15]) { g.next(); g.cyl(x + s, y + h + .14, z, .11, .08, .32, 7, '#b5694a', M.PLAIN); }
}
// Gabled roof with a slight sag along the ridge. Ridge runs along x.
export function gable(g, w, d, y, rise, col, mat, o = {}) {
  const { over = .38, th = .16, wall = null, sag = .06, wallMat = M.PLASTER, bargeboard = TIMBER } = o;
  const X = w / 2 + over, Zv = d / 2, sl = rise / Zv, Z = Zv + over, ye = y - over * sl, L = Math.hypot(Z, rise + over * sl), n = 5;
  const sagAt = (t) => -sag * Math.sin(Math.PI * t) * rise * .5;
  g.next();
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, xa = -X + 2 * X * t0, xb = -X + 2 * X * t1, ra = y + rise + th + sagAt(t0), rb = y + rise + th + sagAt(t1), ea = ye + th, eb = ye + th;
    s > 0 ? g.quad([xa, ea, Z], [xb, eb, Z], [xb, rb, 0], [xa, ra, 0], col, mat, [xa, 0, xb, 0, xb, L, xa, L]) : g.quad([xb, eb, -Z], [xa, ea, -Z], [xa, ra, 0], [xb, rb, 0], col, mat, [-xb, 0, -xa, 0, -xa, L, -xb, L]);
  }
  g.next(); // eaves and verge boards give the roof a thickness you can see
  for (const s of [1, -1]) {
    s > 0 ? g.quad([-X, ye, Z], [X, ye, Z], [X, ye + th, Z], [-X, ye + th, Z], shade(col, .72), M.PLAIN) : g.quad([X, ye, -Z], [-X, ye, -Z], [-X, ye + th, -Z], [X, ye + th, -Z], shade(col, .72), M.PLAIN);
    for (const e of [1, -1]) { const x = e * X, a = [x, ye, s * Z], b = [x, y + rise, 0], c = [x, y + rise + th, 0], f = [x, ye + th, s * Z]; (e * s > 0) ? g.quad(a, b, c, f, bargeboard, M.WOOD) : g.quad(b, a, f, c, bargeboard, M.WOOD); }
    s > 0 ? g.quad([X, ye, Z], [-X, ye, Z], [-X, y + rise, 0], [X, y + rise, 0], DARK, M.PLAIN) : g.quad([-X, ye, -Z], [X, ye, -Z], [X, y + rise, 0], [-X, y + rise, 0], DARK, M.PLAIN);
  }
  g.next(); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; g.bar([-X + 2 * X * t0, y + rise + th + sagAt(t0) - .02, 0], [-X + 2 * X * t1, y + rise + th + sagAt(t1) - .02, 0], .1, .1, shade(col, .9), M.PLAIN, 6); }
  if (wall) { g.next(); g.tri([w / 2, y, d / 2], [w / 2, y, -d / 2], [w / 2, y + rise, 0], wall, wallMat, [0, y, d, y, d / 2, y + rise]); g.tri([-w / 2, y, -d / 2], [-w / 2, y, d / 2], [-w / 2, y + rise, 0], wall, wallMat, [0, y, d, y, d / 2, y + rise]); }
}
export function hip(g, w, d, y, rise, col, mat, o = {}) {
  const { over = .4, th = .16 } = o, X = w / 2 + over, Z = d / 2 + over, rl = Math.max(.05, X - Z * .95), L = Math.hypot(Z, rise), y0 = y - .12;
  g.next(); g.box(0, y0, 0, 2 * X, th, 2 * Z, shade(col, .7), M.PLAIN, 'Y'); const e = y0 + th, t = y + rise;
  g.next(); g.quad([-X, e, Z], [X, e, Z], [rl, t, 0], [-rl, t, 0], col, mat, [-X, 0, X, 0, rl, L, -rl, L]); g.quad([X, e, -Z], [-X, e, -Z], [-rl, t, 0], [rl, t, 0], col, mat, [-X, 0, X, 0, rl, L, -rl, L]);
  g.next(); g.tri([X, e, Z], [X, e, -Z], [rl, t, 0], col, mat, [-Z, 0, Z, 0, 0, L]); g.tri([-X, e, -Z], [-X, e, Z], [-rl, t, 0], col, mat, [-Z, 0, Z, 0, 0, L]);
  g.next(); const c = shade(col, .88); g.bar([-rl, t, 0], [rl, t, 0], .1, .1, c, M.PLAIN, 6); for (const a of [-1, 1]) for (const b of [-1, 1]) g.bar([a * X, e, b * Z], [a * rl, t, 0], .085, .085, c, M.PLAIN, 5);
}
function dormer(g, x, y, z, col, mat, wall, w = 1.15) {
  g.push().at(x, y, z); g.next(); g.box(0, 0, -.9, w, 1.05, 1.9, wall, M.PLASTER, 'yz'); windowAt(g, 0, .28, .05, .55, .68, { sill: false });
  g.push().move(0, 0, -.9).rot('y', Math.PI / 2); gable(g, 1.9, w, 1.05, .5, col, mat, { over: .16, th: .09, wall, sag: 0 }); g.pop(); g.pop();
}
function timberFrame(g, w, h, y, z, r, bays) { // on a +z wall
  const b = .13, D = .05;
  g.next(); g.box(0, y, z + D / 2, w, .16, D, TIMBER, M.WOOD, 'z'); g.box(0, y + h - .16, z + D / 2, w, .16, D, TIMBER, M.WOOD, 'z');
  for (let i = 0; i <= bays; i++) { const x = -w / 2 + b / 2 + (w - b) * i / bays; g.box(x, y + .16, z + D / 2, b, h - .32, D, TIMBER, M.WOOD, 'zyY'); }
  const bw = (w - b) / bays;
  for (let i = 0; i < bays; i++) if (r.chance(.45) || i === 0 || i === bays - 1) {
    const x0 = -w / 2 + b / 2 + bw * i, x1 = x0 + bw, s = i < bays / 2 ? 1 : -1, A = s > 0 ? x0 : x1, B = s > 0 ? x1 : x0;
    const q = [[A, y + .1], [A + s * .16, y + .1], [B, y + h * .4], [B - s * .02, y + h * .4 + .16]].map((p) => [p[0], p[1], z + D + .004]);
    s > 0 ? g.quad(q[0], q[1], q[2], q[3], TIMBER, M.WOOD) : g.quad(q[1], q[0], q[3], q[2], TIMBER, M.WOOD);
  }
}
const SIDES = [[0, 0], [Math.PI / 2, 1], [Math.PI, 0], [-Math.PI / 2, 1]];
export function awning(g, w, y, z, dep, col, o = {}) {
  g.next(); const f = (s, t) => [(-.5 + s) * w, y - t * dep * .42 - .05 * Math.sin(Math.PI * s * 1), z + t * dep];
  g.sheet((s, t) => { const p = f(s, 1 - t); return p; }, 6, 4, col, o.mat ?? M.STRIPE, w, dep);
  g.next(); g.sheet((s, t) => { const p = f(s, 1); return [p[0], p[1] - .26 * (1 - t) * (.75 + .25 * Math.cos(s * w * 12.56)), p[2] + .01]; }, Math.ceil(w * 8), 1, col, o.mat ?? M.STRIPE, w, .3);
}
export function hangSign(g, x, y, z, kind, col) {
  g.next(); g.bar([x, y, z], [x, y, z + .95], .03, .03, IRON, M.INK, 4); g.bar([x, y - .4, z], [x, y, z + .5], .02, .02, IRON, M.INK, 4);
  g.push().at(x, y - .78, z + .55, Math.PI / 2); g.next(); g.box(0, 0, 0, .72, .66, .07, col, M.WOOD);
  for (const s of [-1, 1]) { g.push().rot('y', s > 0 ? 0 : Math.PI).move(0, .33, .045); g.next();
    if (kind === 'mug') { g.box(-.04, -.17, 0, .26, .32, .03, '#f0d9a0', M.PLAIN); g.box(.15, -.1, 0, .1, .18, .02, '#f0d9a0', M.PLAIN); g.next(); g.blob(-.04, .17, 0, .16, .07, .03, '#fff6e0', M.PLAIN, .2, 7); }
    else if (kind === 'fish') { g.blob(-.05, 0, 0, .22, .1, .02, '#a9c0c4', M.PLAIN, 0, 8); g.tri([.14, 0, .02], [.28, -.11, .02], [.28, .11, .02], '#a9c0c4', M.PLAIN); }
    else if (kind === 'boot') { g.box(.06, -.16, 0, .15, .36, .03, '#3c2f28', M.PLAIN); g.box(-.05, -.2, 0, .34, .13, .03, '#3c2f28', M.PLAIN); }
    else if (kind === 'loaf') g.blob(0, 0, 0, .24, .13, .03, '#e0a85c', M.PLAIN, .05, 8);
    else { g.loft([{ y: -.18, rx: .2, rz: .02 }, { y: .18, rx: .2, rz: .02 }], 4, '#e6c165', M.PLAIN); }
    g.pop(); }
  g.pop();
}

export function house(g, r, o, lights, smoke) {
  const { w, d, st = 2, wall, roof, slate = false, style = 'plaster', shop = null, front = false, drop = 2 } = o;
  const h = 2.45, sh = o.shutter, rm = slate ? M.SLATE : M.TILE, wm = style === 'brick' ? M.BRICK : style === 'stone' ? M.STONE : M.PLASTER;
  g.next(); g.box(0, -drop, 0, w + .16, drop + .38, d + .16, STONE, M.STONE, 'y');
  let W = w, D = d, y = .3; const jet = style === 'timber' ? .24 : 0;
  for (let s = 0; s < st; s++) {
    if (s && jet) { W += jet * 1.1; D += jet * 1.6; for (let i = 0; i < 6; i++) { g.next(); g.box(-W / 2 + (i + .5) * W / 6, y - .14, 0, .14, .16, D + .06, TIMBER, M.WOOD); } }
    g.next(); g.box(0, y, 0, W, h, D, s === 0 && style === 'timber' ? mixc(wall, STONE, .6) : wall, s === 0 && style === 'timber' ? M.STONE : wm, 'yY');
    if (style !== 'timber' && s) { g.next(); g.box(0, y - .06, 0, W + .12, .12, D + .12, mixc(wall, FRAME, .7), M.PLAIN); }
    for (const [a, side] of SIDES) {
      g.push().rot('y', a); const ww = side ? D : W, z = (side ? W : D) / 2, isF = a === 0;
      const n = Math.max(1, Math.floor(ww / (side ? 2.3 : 1.75)));
      if (style === 'timber' && s) timberFrame(g, ww, h, y, z, r, n * 2);
      if (style === 'stone' || style === 'brick') for (const e of [-1, 1]) { g.next(); g.box(e * (ww / 2 - .14), y, z + .025, .3, h, .06, FRAME, M.STONE, 'z'); }
      if (isF && s === 0) {
        const dx = shop ? -W * .32 : r.pick([-1, 0, 1]) * W * .28;
        doorAt(g, dx, z, o.door, { lights: o.lamp ? lights : null });
        if (shop) {
          const sw = W * .5; g.next(); g.box(W * .16, .1, z + .06, sw + .24, 1.95, .14, o.door, M.WOOD, 'z');
          for (let i = 0; i < 3; i++) windowAt(g, W * .16 + (i - 1) * sw / 3, .75, z + .1, sw / 3 - .16, 1.1, { sill: false, lit: 240 });
          awning(g, sw + .5, 2.3, z + .1, 1.25, shop.col); hangSign(g, -W * .02 - .25, 2.75, z, shop.kind, o.door);
        } else for (let i = 0; i < n; i++) { const x = -W / 2 + W * (i + .5) / n; if (Math.abs(x - dx) > 1.15) windowAt(g, x, .95, z, .78, 1.05, { shutter: sh, box: r.chance(.3) ? r.pick(['#d2685a', '#e6b04e', '#dba0a6']) : null }); }
      } else for (let i = 0; i < n; i++) if (!side || r.chance(.8)) windowAt(g, -ww / 2 + ww * (i + .5) / n, y + .72, z, .74, s ? 1.12 : 1, { shutter: side && n > 2 ? null : sh, arch: style === 'brick', box: isF && r.chance(.22) ? r.pick(['#d2685a', '#e6b04e', '#dba0a6']) : null });
      g.pop();
    }
    y += h;
  }
  g.next(); g.box(0, y - .1, 0, W + .2, .14, D + .2, FRAME, M.PLAIN);
  const rise = (front ? W : D) * r.range(.42, .56);
  if (o.hip) { hip(g, W, D, y, rise * .85, roof, rm); }
  else {
    g.push(); if (front) g.rot('y', Math.PI / 2); const a = front ? D : W, b = front ? W : D;
    gable(g, a, b, y, rise, roof, rm, { wall, wallMat: wm });
    for (const s of [1, -1]) { g.push().rot('y', s * Math.PI / 2); windowAt(g, 0, y + rise * .22, a / 2, .6, .75, { shutter: rise > 2 ? sh : null }); g.pop(); }
    if (!front && b > 4.4 && W > 4.6) for (const s of [1, -1]) if (r.chance(.75)) { g.push().rot('y', s > 0 ? 0 : Math.PI); const k = W > 6 ? 2 : 1; for (let i = 0; i < k; i++) dormer(g, (i - (k - 1) / 2) * W * .45, y + rise * .22, b / 2 * .78, roof, rm, wall); g.pop(); }
    g.pop();
  }
  const cx = W * .3 * r.pick([-1, 1]), cz = o.hip ? D * .12 : front ? 0 : D * .14 * r.pick([-1, 1]), lx = front ? 0 : cx, lz = front ? D * .3 : cz;
  chimney(g, lx, y + rise * .45, lz, rise * .55 + .75, { col: style === 'stone' ? '#b9ab92' : BRICK });
  if (smoke && r.chance(.5)) addLight(g, smoke, lx, y + rise + 1.7, lz, 1);
}

export function tavern(g, r, lights, smoke) { // jettied and timber-framed, dormers all round
  const wall = '#efd9a6', roof = '#b5583c';
  g.next(); g.box(0, -2, 0, 11.2, 2.35, 7.2, STONE, M.STONE, 'y');
  g.next(); g.box(0, .3, 0, 11, 2.7, 7, mixc(wall, STONE, .5), M.STONE, 'yY');
  g.next(); for (let i = 0; i < 12; i++) g.box(-5.3 + i * .964, 2.86, 0, .16, .2, 7.9, TIMBER, M.WOOD);
  g.next(); g.box(0, 3, 0, 11.7, 2.5, 7.7, wall, M.PLASTER, 'yY'); g.next(); g.box(0, 5.5, 0, 11.9, .16, 7.9, FRAME, M.PLAIN);
  for (const [a, side] of SIDES) { g.push().rot('y', a); const ww = side ? 7.7 : 11.7, z = side ? 5.85 : 3.85, n = side ? 3 : 6; timberFrame(g, ww, 2.5, 3, z, r, n * 2);
    for (let i = 0; i < n; i++) windowAt(g, -ww / 2 + ww * (i + .5) / n, 3.75, z, .82, 1.2, { lit: 235, shutter: null, box: i % 2 ? '#d2685a' : null }); g.pop(); }
  for (const x of [-4.1, -2.3, 2.4, 4.2]) windowAt(g, x, 1.0, 3.5, 1.2, 1.3, { lit: 250, frame: '#7c3a30' });
  doorAt(g, 0, 3.5, '#7c3a30', { w: 1.5, h: 2.15, lights }); lanternOn(g, -1.35, 2.1, 3.5, lights); lanternOn(g, 5.2, 2.2, 3.5, lights);
  gable(g, 11.7, 7.7, 5.6, 3.7, roof, M.TILE, { wall }); for (const s of [1, -1]) for (const x of [-3.6, 0, 3.6]) { g.push().rot('y', s > 0 ? 0 : Math.PI); dormer(g, x, 6.4, 3.0, roof, M.TILE, wall, 1.4); g.pop(); }
  for (const s of [1, -1]) { g.push().rot('y', s * Math.PI / 2); windowAt(g, 0, 6.5, 5.85, .9, 1.1, { lit: 245 }); g.pop(); }
  chimney(g, -4.4, 7, .6, 3.6); chimney(g, 4.4, 7, -.6, 3.4); if (smoke) { addLight(g, smoke, -4.4, 11.2, .6); addLight(g, smoke, 4.4, 11, -.6); }
  g.next(); g.bar([5.4, 4.7, 3.85], [5.4, 4.7, 5.6], .05, .05, IRON, M.INK); g.push().move(5.4, 0, .55).at(0, 1.5, 0, 0, 1.6); hangSign(g, 0, 2, 2.2, 'mug', '#7c3a30'); g.pop();
}

function column(g, x, z, y, h, rad) {
  g.next(); g.box(x, y, z, rad * 2.7, .16, rad * 2.7, FRAME); g.next();
  g.loft([{ y: y + .16, rx: rad * 1.18, cx: x, cz: z }, { y: y + .3, rx: rad, cx: x, cz: z }, { y: y + h * .5, rx: rad * .97, cx: x, cz: z }, { y: y + h - .3, rx: rad * .82, cx: x, cz: z }, { y: y + h - .12, rx: rad * 1.2, cx: x, cz: z }], 12, FRAME, M.PLAIN);
  g.next(); g.box(x, y + h - .12, z, rad * 2.8, .14, rad * 2.8, FRAME);
}
export function courthouse(g, lights) { // front +z, 15 wide
  const wall = '#f0e2c2', trim = '#f7edd6', cop = '#86a893';
  g.next(); g.box(0, -5, -1, 16.6, 5.9, 9.6, STONE, M.STONE, 'y');
  for (let i = 0; i < 6; i++) { g.next(); g.box(0, -.02, 4.2 + (5 - i) * .34, 8.6 + (5 - i) * .3, .9 * (i + 1) / 6, .36, trim, M.PLAIN, 'zy'); }
  const y = .9; g.next(); g.box(0, y, -1.2, 15.4, 6.2, 8, wall, M.STONE, 'yY');
  for (const [a, side] of SIDES) { g.push().move(0, 0, -1.2).rot('y', a); const ww = side ? 8 : 15.4, z = side ? 7.7 : 4, n = side ? 3 : 7;
    for (let i = 0; i < n; i++) { const x = -ww / 2 + ww * (i + .5) / n; if (a !== 0 || Math.abs(x) > 3.6) { windowAt(g, x, y + .75, z, .95, 1.7, { arch: true, lit: 236 }); windowAt(g, x, y + 3.75, z, .95, 1.45, { arch: true }); } }
    for (let i = 0; i <= n; i += side ? 3 : 7) { g.next(); g.box(-ww / 2 + .28 + (ww - .56) * i / n, y, z + .06, .56, 6.2, .14, trim, M.PLAIN, 'z'); }
    g.pop(); }
  g.next(); g.box(0, y + 6.2, -1.2, 16, .3, 8.6, trim); g.next(); g.box(0, y + 6.5, -1.2, 16.4, .16, 9, trim);
  g.push().move(0, 0, -1.2); hip(g, 15.4, 8, y + 6.7, 2.4, '#8d9ba3', M.SLATE, { over: .3 }); g.pop();
  // portico
  g.next(); g.box(0, y - .02, 3.5, 8.8, .12, 2.2, trim); for (let i = 0; i < 6; i++) column(g, -3.9 + i * 1.56, 4.1, y + .1, 5.7, .3);
  g.next(); g.box(0, y + 5.8, 3.4, 9, .6, 2.6, trim); g.next(); g.box(0, y + 6.4, 3.4, 9.4, .18, 2.9, trim);
  g.next(); g.tri([-4.6, y + 6.58, 4.7], [4.6, y + 6.58, 4.7], [0, y + 8.5, 4.7], wall, M.PLASTER); g.push().move(0, 0, 1.6).rot('y', Math.PI / 2); gable(g, 6, 9.2, y + 6.58, 1.92, '#8d9ba3', M.SLATE, { over: .22, th: .18, sag: 0, bargeboard: trim }); g.pop();
  // scales of justice in the pediment
  g.push().at(0, y + 6.85, 4.76); g.next(); g.box(0, 0, 0, .1, 1.05, .06, '#c99a3e'); g.box(0, .85, 0, 1.5, .08, .06, '#c99a3e'); for (const s of [-1, 1]) { g.next(); g.loft([{ y: .28, rx: .06, rz: .04, cx: s * .7 }, { y: .4, rx: .28, rz: .06, cx: s * .7 }], 8, '#c99a3e'); g.bar([s * .7 - .22, .4, 0], [s * .7, .85, 0], .015, .015, '#c99a3e', M.INK, 3); g.bar([s * .7 + .22, .4, 0], [s * .7, .85, 0], .015, .015, '#c99a3e', M.INK, 3); } g.pop();
  g.push().move(0, 0, 2.8); doorAt(g, 0, .02, '#7a3d30', { w: 1.7, h: 3, hood: false, steps: 0, frame: trim }); g.pop();
  g.push().move(0, y + .1, 0); for (const x of [-2.5, 2.5]) { windowAt(g, x, .8, 2.8, .9, 1.7, { arch: true, lit: 236 }); lanternOn(g, x * .55, 2.2, 2.8, lights, 1.3); } g.pop();
  // clock tower
  g.push().at(0, y + 7.6, -1.2); g.next(); g.box(0, 0, 0, 3.6, 3, 3.6, wall, M.STONE, 'y'); g.next(); g.box(0, 3, 0, 4, .24, 4, trim);
  for (const [a] of SIDES) { g.push().rot('y', a).move(0, 1.75, 1.8).rot('x', Math.PI / 2); g.next(); g.cyl(0, 0, 0, 1.02, 1.02, .1, 24, '#c99a3e'); g.next(); g.seed = 254; g.cyl(0, .1, 0, .9, .9, .03, 24, '#fbf2dc', M.PLAIN); g.seed = 0; g.next(); g.box(0, .13, -.22, .07, .02, .5, DARK, M.INK); g.box(.2, .13, .05, .4, .02, .07, DARK, M.INK); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; g.box(Math.sin(t) * .76, .13, Math.cos(t) * .76, .07, .02, .07, DARK, M.INK); } g.pop(); }
  for (let i = 0; i < 8; i++) { const t = (i + .5) * Math.PI / 4; column(g, Math.cos(t) * 1.45, Math.sin(t) * 1.45, 3.24, 2.1, .14); } g.next(); g.cyl(0, 3.24, 0, .9, .9, 2, 12, '#6e655a', M.PLAIN); g.next(); g.loft([{ y: 3.9, rx: .3 }, { y: 4.1, rx: .5 }, { y: 4.6, rx: .4 }, { y: 4.95, rx: .1 }], 10, '#c99a3e');
  g.next(); g.cyl(0, 5.3, 0, 1.85, 1.85, .22, 20, trim); g.next(); g.loft([[0, 1.62], [.5, 1.62], [1.1, 1.42], [1.6, 1.05], [1.95, .55], [2.1, .22]].map(([a, b]) => ({ y: 5.52 + a, rx: b })), 20, cop, M.PLAIN);
  g.next(); g.cyl(0, 7.6, 0, .2, .16, .6, 8, trim); g.next(); g.blob(0, 8.4, 0, .22, .22, .22, '#d9a441', M.PLAIN, 0, 8); g.next(); g.bar([0, 8.5, 0], [0, 10, 0], .04, .02, IRON, M.INK, 4); g.next(); g.box(.3, 9.3, 0, .9, .24, .04, '#d9a441');
  g.pop();
}
export function lighthouse(g, lights) {
  g.next(); g.loft([{ y: -4, rx: 3.6, p: 8 }, { y: 1.4, rx: 3.1, p: 8 }], 16, STONE, M.STONE); g.next(); g.cyl(0, 1.4, 0, 3.3, 3.3, .2, 16, FRAME, M.STONE);
  const R = (t) => 1.95 - .85 * t + .25 * Math.pow(1 - t, 6), rows = 5, H = 10;
  for (let i = 0; i < rows; i++) { g.next(); const a = i / rows, b = (i + 1) / rows; g.loft([0, .33, .66, 1].map((k) => { const t = a + (b - a) * k; return { y: 1.6 + t * H, rx: R(t) }; }), 20, i % 2 ? '#c4553f' : '#f3e8d0', M.STONE, { capTop: false, capBottom: false, v: 1 }); }
  g.next(); g.loft([{ y: 11.3, rx: 1.12 }, { y: 11.6, rx: 1.7 }, { y: 11.8, rx: 1.75 }], 20, FRAME); g.next(); for (let i = 0; i < 14; i++) { const t = i / 14 * 6.283, t2 = (i + 1) / 14 * 6.283; g.bar([Math.cos(t) * 1.65, 11.8, Math.sin(t) * 1.65], [Math.cos(t) * 1.65, 12.55, Math.sin(t) * 1.65], .025, .025, IRON, M.INK, 3); g.bar([Math.cos(t) * 1.65, 12.55, Math.sin(t) * 1.65], [Math.cos(t2) * 1.65, 12.55, Math.sin(t2) * 1.65], .03, .03, IRON, M.INK, 3); }
  g.next(); g.cyl(0, 11.8, 0, .85, .85, 1.7, 10, '#ffe2a0', M.LAMP); g.next(); for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283; g.bar([Math.cos(t) * .9, 11.8, Math.sin(t) * .9], [Math.cos(t) * .9, 13.5, Math.sin(t) * .9], .04, .04, IRON, M.INK, 4); }
  g.next(); g.loft([{ y: 13.5, rx: 1.2 }, { y: 13.7, rx: 1.15 }, { y: 14.3, rx: .7 }, { y: 14.7, rx: .15 }, { y: 15.3, rx: .05 }], 14, '#86a893');
  g.push().at(0, 1.6, 0, .5); doorAt(g, 0, 1.95, '#4f6f78', { hood: false, steps: 2, lights }); windowAt(g, 0, 4.6, 1.72, .5, .8, { lit: 250 }); windowAt(g, 0, 7.4, 1.42, .5, .8, { lit: 250 }); g.pop();
  addLight(g, lights, 0, 12.6, 2.2, 2.2, 16); addLight(g, lights, -2.2, 12.6, -1, 2, 14);
}
export function windmillBody(g) {
  g.next(); g.loft([{ y: -3, rx: 2.8 }, { y: 0, rx: 2.6 }, { y: 3, rx: 2.2 }, { y: 6.2, rx: 1.75 }], 14, '#f1e3c6', M.STONE, { v: 1 }); doorAtRound(g);
  g.next(); g.cyl(0, 6.2, 0, 1.95, 1.95, .2, 14, TIMBER, M.WOOD); g.next(); g.loft([{ y: 6.4, rx: 1.85 }, { y: 7.1, rx: 1.65 }, { y: 7.8, rx: 1.0 }, { y: 8.25, rx: .12 }], 14, '#9b6b4c', M.THATCH);
  g.push().rot('y', .5); windowAt(g, 0, 3.6, 2.1, .6, .8, {}); g.pop();
}
function doorAtRound(g) { g.push().at(0, 0, 0, .3); doorAt(g, 0, 2.5, '#5d7f86', { hood: false }); g.pop(); }
export function windmillSails(g) { // spins about z at the origin
  g.next(); g.bar([0, 0, -1], [0, 0, .4], .14, .14, TIMBER, M.WOOD, 8);
  for (let k = 0; k < 4; k++) { g.push().rot('z', k * Math.PI / 2); g.next(); g.box(0, 0, .2, .14, 5.4, .12, TIMBER, M.WOOD);
    g.next(); for (let i = 0; i < 9; i++) g.box(.52, .95 + i * .52, .2, .95, .05, .05, TIMBER, M.WOOD); g.box(.98, .95, .2, .05, 4.2, .05, TIMBER, M.WOOD); g.box(.5, .95, .2, .04, 4.2, .04, TIMBER, M.WOOD);
    g.next(); g.sheet((s, t) => [.1 + s * .84, 1 + t * 4.1, .12 + .05 * Math.sin(s * 3.14)], 2, 6, '#f2e6cb', M.CLOTH, .84, 4.1); g.pop(); }
}
export { TIMBER, DARK, FRAME, STONE, BRICK, IRON, rgb };
