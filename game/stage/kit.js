// The carpentry kit: windows, doors, roofs, whole houses, lamps, crates, trees. Every part is a cut, bevelled block.
// makeKit(builder, { detail }) returns functions that place parts in world space (or inside b.at frames). Called by town.js.
// house() carves one row of data/sites.js: q.id is its site (whose windows, lamps and smoke), q.col the window column that holds the
// door, q.stack the side of the chimney. Each house starts its own row of random numbers, so near and far copies always agree.
import { L, vary, mixc, hex } from './builder.js';
import { ground } from './layout.js';

export const P = { cream: 0xe8dabb, ochre: 0xd2a04c, rust: 0xa8482f, duck: 0x8fb4b4, sage: 0x9dab86, coral: 0xd08a70, mustard: 0xc79a38, bone: 0xf0e8d6, sky: 0x86a4bd, plum: 0x7c5266, teal: 0x2f6a70, brick: 0x96443a, dark: 0x3b2c26, green: 0x426a50, navy: 0x2f4664, lilac: 0xa99cba, rose: 0xc99a98,
  tile: 0xa8553c, tile2: 0x8f463a, tile3: 0xb7744e, slate: 0x566a80, slate2: 0x74838f, shake: 0x80664e, heather: 0x6d5a70, thatch: 0xbf9d5e, moss: 0x6d7a4c, copper: 0x5f9c86, stone: 0xb8ad9d, stone2: 0xa1968a, felt: 0x67774c, felt2: 0x768551, felt3: 0x52663f, ply: 0x86684c };
export const LAMPC = [1.0, 0.56, 0.22];

export function makeKit(b, o) {
  const r = b.r, hi = o.detail >= 1, sw = o.detail >= 1 ? 0.34 : 0.62, ex = o.detail >= 1 ? 0.3 : 0.5;

  // ---------- small joinery
  const windowAt = (x, y, z, w, h, q = {}) => b.at(x, y, z, q.ry ?? 0, () => {
    const trim = q.trim ?? P.bone, f = 0.075; b.newGrain(); const lit = r() < 0.72; b.seed = lit ? r() * 0.8 : 0.8 + r() * 0.2; const sd = b.seed;
    b.mt(0xffffff, L.GLASS, 0.1, 0, 0); { const n = [0, 0, 1]; b.seed = sd; const i = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([a, c]) => b.vert([a, c, 0.015], n, a, c, 0, a + w / 2, c, w, h)); b.tri(i[0], i[1], i[2]); b.tri(i[0], i[2], i[3]); }
    b.paint(trim, 0.45); const D = 0.09;
    b.at(-w / 2 - f / 2, -f / 2, D / 2, () => b.box(f, h + f, D, { b: 0.012, g: 1 })); b.at(w / 2 + f / 2, -f / 2, D / 2, () => b.box(f, h + f, D, { b: 0.012, g: 1 }));
    b.at(0, h, D / 2 + 0.02, () => b.box(w + f * 3.2, f * 1.3, D + 0.05, { b: 0.015 })); b.at(0, -f * 1.4, D / 2 + 0.03, () => b.box(w + f * 3.4, f * 1.2, D + 0.09, { b: 0.015 }));
    if (hi) { b.at(0, 0, 0.035, () => b.box(0.028, h, 0.04, { b: 0, g: 1, skip: 'zyY' })); const rows = h > 0.75 ? 2 : 1; for (let i = 1; i <= rows; i++) b.at(0, h * i / (rows + 1) - 0.012, 0.035, () => b.box(w, 0.026, 0.036, { b: 0, skip: 'zxX' })); }
    if (q.shut) for (const s of [-1, 1]) { b.at(s * (w / 2 + f + 0.03), -0.02, 0.03, s * -(0.12 + r() * 0.35), () => { b.paint(q.shut, 0.75); b.at(s * w * 0.24, 0, 0.03, () => { b.box(w * 0.46, h + 0.05, 0.045, { b: 0.014, g: 1 }); if (hi) for (let k = 0; k < 2; k++) b.at(0, h * (0.1 + k * 0.48), 0.028, () => b.box(w * 0.3, h * 0.36, 0.02, { b: 0.012, g: 1, skip: 'z' })); }); }); }
    if (q.box) { b.paint(q.boxc ?? P.brick, 0.6); b.at(0, -0.27, 0.16, () => { b.box(w * 1.05, 0.17, 0.2, { b: 0.02 }); const n = Math.round(w * 8); for (let k = 0; k < n; k++) { b.felt(vary(k % 3 ? 0x5d8038 : 0x47692e, r, 0.2)); b.at((k / (n - 1) - 0.5) * w * 0.95, 0.2 + r() * 0.04, (r() - 0.5) * 0.1, () => b.ball(0.075 + r() * 0.03, 6, 4)); if (hi) { b.felt(r.pick([0xe0483a, 0xf0c040, 0xf2e8da, 0xe88aa0])); b.at((k / (n - 1) - 0.5) * w * 0.95 + r() * 0.05, 0.28 + r() * 0.05, 0.05 + r() * 0.06, () => b.ball(0.042, 6, 4)); } } }); }
    if (lit && q.lamp !== false && r() < 0.6) b.lamp(0, h * 0.4, 0.42, LAMPC, 0.85, 4);
  });
  const door = (x, y, z, w, h, c, q = {}) => b.at(x, y, z, q.ry ?? 0, () => {
    b.paint(q.trim ?? P.bone, 0.4); for (const s of [-1, 1]) b.at(s * (w / 2 + 0.06), 0, 0.05, () => b.box(0.12, h, 0.14, { b: 0.02, g: 1 })); b.at(0, h, 0.06, () => b.box(w + 0.36, 0.13, 0.2, { b: 0.025 }));
    if (q.hood) { b.paint(q.hood, 0.6); b.at(0, h + 0.25, 0.28, 0, 0.42, 0, 1, () => b.box(w + 0.5, 0.06, 0.62, { b: 0.02 })); }
    b.paint(c, 0.7); b.at(0, 0, 0.03, () => { b.box(w, h, 0.06, { b: 0.01, g: 1 }); for (const sy of [0.08, 0.52]) for (const s of [-1, 1]) b.at(s * w * 0.23, h * sy, 0.035, () => b.box(w * 0.34, h * 0.36, 0.03, { b: 0.018, g: 1, skip: 'z' })); b.brass(); b.at(w * 0.36, h * 0.47, 0.08, () => b.ball(0.04, 8, 6)); });
    b.mt(P.stone, L.GOUGE, 0.7, 0, 0.3); b.at(0, -0.02, 0.26, () => b.box(w + 0.4, 0.1, 0.44, { b: 0.03, j: 0.01 })); b.at(0, -0.12, 0.42, () => b.box(w + 0.7, 0.1, 0.56, { b: 0.03, j: 0.01 }));
  });
  const lantern = (x, y, z, pw = 1.5, rad = 6.5, s = 1) => b.at(x, y, z, 0, 0, 0, s, () => {
    b.brass(0xc08a35, 0.35); b.cyl(0.085, 0.04, 8); b.at(0, 0.28, 0, () => b.lathe([[0.12, 0], [0.1, 0.03], [0.05, 0.1], [0.018, 0.12], [0.018, 0.17], [0, 0.18]], 8)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; b.beam([Math.cos(a) * 0.085, 0.03, Math.sin(a) * 0.085], [Math.cos(a) * 0.1, 0.29, Math.sin(a) * 0.1], 0.016, 0.016, { b: 0 }); }
    b.mt(LAMPC, L.LAMP, 0.2, 0, 0); b.newGrain(); b.at(0, 0.04, 0, () => b.lathe([[0.05, 0], [0.078, 0.05], [0.082, 0.15], [0.06, 0.24], [0, 0.25]], 8)); if (pw) b.lamp(0, 0.1, 0, LAMPC, pw, rad);
  });
  const lampPost = (x, z, h = 2.5, y = ground(x, z)) => b.at(x, y, z, r() * 6, () => { b.iron(0x2c3a38); b.lathe([[0.16, 0], [0.16, 0.08], [0.1, 0.13], [0.075, 0.3], [0.05, 0.36], [0.04, h - 0.25], [0.07, h - 0.2], [0.04, h - 0.12], [0.09, h - 0.02], [0, h]], 10); lantern(0, h - 0.02, 0, 2.3, 8, 1.35); });
  const bracket = (x, y, z, ry, len = 0.5) => b.at(x, y, z, ry, () => { b.iron(); b.beam([0, 0, 0], [0, 0.05, len], 0.035, 0.035, { b: 0 }); b.tube([[0, -0.3, 0.02], [0, -0.22, len * 0.5], [0, 0, len * 0.8]], 0.014, 4); lantern(0, -0.42, len, 1.6, 6); });

  // roof with ridge along local x; origin at wall-top centre
  const roof = (W, D, rise, q = {}) => {
    const ov = q.ov ?? 0.28, ox = q.ox ?? 0.2, half = D / 2, c = q.c ?? P.tile, fl = q.flare ?? 0.3, sl = rise / half, ky = rise * fl * 0.72, gy = ky - (ky + ov * sl * 0.42) * (half * fl) / (half * fl + ov) - 0.05;
    if (q.gable !== false) for (const s of [-1, 1]) { b.mt(q.wall, q.wl ?? L.PAINT, 0.6, 0, 0.35); b.at(s * (W / 2 - 0.06), 0, 0, Math.PI / 2, () => b.cut([[-half, gy], [half, gy], [half * (1 - fl), rise * fl * 0.72 - 0.05], [0, rise - 0.06], [-half * (1 - fl), rise * fl * 0.72 - 0.05]], 0.12, { b: 0 })); }
    for (const s of [-1, 1]) {
      const top = [0, rise + 0.03, 0], knee = [0, rise * fl * 0.72 + 0.02, s * half * (1 - fl)], eave = [0, -ov * sl * 0.42, s * (half + ov)], WW = W + ox * 2;
      for (const [a, e, on] of [[knee, top, 1], [eave, knee, 1]]) {
        const v = [0, e[1] - a[1], e[2] - a[2]], len = Math.hypot(v[1], v[2]), vn = [0, v[1] / len, v[2] / len]; const u = [1, 0, 0];
        b.walnut(0x5a3c28); const t = 0.05, nn = [0, -s * vn[2] * 1, s * vn[1]], q0 = (x, p) => [x, p[1] - Math.abs(nn[1]) * 0, p[2]]; b.quad(q0(-WW / 2, a), q0(WW / 2, a), q0(WW / 2, e), q0(-WW / 2, e), [0, -1, -s * 0.2], 0, false);
        b.shingles([-WW / 2, a[1], a[2]], u, vn, WW, len, c, { sw, ex, moss: q.moss });
        b.paint(q.trim ?? P.bone, 0.65); for (const sx of [-1, 1]) { const x = sx * (WW / 2 - 0.01); b.beam([x, a[1] - 0.07, a[2]], [x, e[1] - 0.07 + (e === top ? 0.02 : 0), e[2]], 0.07, 0.17, { b: 0.016 }); }
        if (a === eave) { b.paint(q.trim ?? P.bone, 0.6); b.at(0, a[1] - 0.12, a[2] - s * 0.06, () => b.box(WW, 0.1, 0.07, { b: 0.015 })); }
      }
    }
    const n = Math.round((W + ox * 2) / (hi ? 0.34 : 0.7)); for (let i = 0; i < n; i++) { const w = (W + ox * 2) / n; b.mt(vary(c, r, 0.18), L.PAINT, 0.6, 0, 0.5); b.at(-(W + ox * 2) / 2 + w * (i + 0.5), rise + 0.02, 0, Math.PI / 2, 0, (r() - 0.5) * 0.06, 1, () => b.cut([[-0.13, -0.09], [0.13, -0.09], [0.07, 0.055], [-0.07, 0.055]].map((p) => [p[0], p[1]]), w * 1.04, { b: 0.012 })); }
  };
  const chimney = (x, y, z, h = 1.1) => b.at(x, y, z, (r() - 0.5) * 0.1, () => { b.mt(vary(P.brick, r, 0.12), L.ASHLAR, 0.75, 0, 0.25); b.box(0.44, h, 0.38, { b: 0.025, j: 0.012 }); b.mt(P.stone, L.GOUGE, 0.7, 0, 0.3); b.at(0, h, 0, () => b.box(0.56, 0.1, 0.5, { b: 0.025 })); b.paint(P.tile3, 0.4); for (const s of [-1, 1]) b.at(s * 0.11, h + 0.1, 0, () => b.lathe([[0.075, 0], [0.09, 0.04], [0.062, 0.24], [0.085, 0.27], [0.06, 0.28], [0.05, 0.2], [0, 0.2]], 9)); chims.push({ p: b.world(-0.11, h + 0.42, 0), site: b.site }); });
  const front = (x, y, z, w, h) => { const e = b.m.elements; fronts.push({ site: b.site, p: b.world(x, y, z), yaw: Math.atan2(e[8], e[10]), w, h }); };
  const chims = [], fronts = []; // fronts: ground-floor windows that get a blind, { site, p, yaw, w, h }

  const house = (x, z, ry, w, d, fl, q = {}) => { r.set(4099 + (q.id ?? 0) * 7919); b.site = q.id ?? -1; b.at(x, q.y ?? ground(x, z) - 0.09, z, ry + (r() - 0.5) * 0.05, () => {
    const wall = hex(q.wall ?? r.pick([P.cream, P.duck, P.coral, P.sage, P.ochre, P.bone])), st = q.st ?? r.pick(['timber', 'clap', 'paint']), trim = q.trim ?? r.pick([P.bone, P.bone, P.teal, P.dark]), shut = q.shut ?? r.pick([P.teal, P.green, P.rust, P.navy, P.mustard]), fh = q.fh ?? 1.75, rc = q.roof ?? r.pick([P.tile, P.tile2, P.tile3]);
    b.mt(P.stone2, L.ASHLAR, 0.75, 0, 0.3); b.at(0, -0.5, 0, () => b.box(w + 0.12, 0.8, d + 0.12, { b: 0.05, j: 0.015 }));
    let y = 0.28, W = w, D = d; const ly = st === 'clap' ? L.CLAP : st === 'stone' ? L.ASHLAR : L.PAINT;
    for (let f = 0; f < fl; f++) {
      const c = f === 0 && q.ground ? q.ground : wall, l = f === 0 && q.gl !== undefined ? q.gl : ly, jet = f > 0 && q.jet !== 0 ? 0.13 : 0; W += jet * 2; D += jet * 2; b.mt(vary(c, r, 0.04), l, 0.62, 0, 0.55);
      const flh = fh * (f ? 0.94 : 1); b.at(0, y, 0, () => { b.box(W, flh, D, { b: 0.035, g: 0, j: 0.008 }); });
      if (st === 'timber' && !(f === 0 && q.gl !== undefined)) { b.walnut(0x57361f, 0.5); b.wear = 0.5; const t = 0.13, bm = (x0, y0, x1, y1, zz) => b.beam([x0, y + y0, zz], [x1, y + y1, zz], t, 0.09, { b: 0.018, j: 0.008 });
        for (const s of [1, -1]) { const zz = s * (D / 2 + 0.01); bm(-W / 2, 0.06, W / 2, 0.06, zz); bm(-W / 2, flh - 0.07, W / 2, flh - 0.07, zz); const n = Math.max(2, Math.round(W / 0.95)); for (let i = 0; i <= n; i++) { const xx = -W / 2 + 0.06 + (W - 0.12) * i / n; bm(xx, 0, xx, flh, zz); } if (f) { bm(-W / 2 + 0.1, 0.1, -W / 2 + (W - 0.12) / n, flh - 0.1, zz); bm(W / 2 - 0.1, 0.1, W / 2 - (W - 0.12) / n, flh - 0.1, zz); } }
        for (const s of [1, -1]) { const xx = s * (W / 2 + 0.01), bz = (z0, y0, z1, y1) => b.beam([xx, y + y0, z0], [xx, y + y1, z1], 0.09, t, { b: 0.018, j: 0.008 }); bz(-D / 2, 0.06, D / 2, 0.06); bz(-D / 2, flh - 0.07, D / 2, flh - 0.07); for (let i = 0; i <= 2; i++) { const zz = -D / 2 + 0.06 + (D - 0.12) * i / 2; bz(zz, 0, zz, flh); } bz(-D / 2 + 0.1, 0.1, -0.05, flh - 0.1); }
      } else { b.paint(trim, 0.5); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.at(sx * (W / 2 - 0.03), y, sz * (D / 2 - 0.03), () => b.box(0.14, flh, 0.14, { b: 0.02, g: 1 })); if (f) { b.at(0, y - 0.06, 0, () => b.box(W + 0.1, 0.12, D + 0.1, { b: 0.03 })); } }
      if (jet && hi) { b.walnut(0x57361f); const n = Math.round(W / 0.5); for (let i = 0; i <= n; i++) b.at(-W / 2 + 0.1 + (W - 0.2) * i / n, y - 0.13, D / 2 - 0.12, () => b.box(0.09, 0.12, 0.3, { b: 0.015, g: 2 })); }
      const nw = q.nw ?? Math.max(1, Math.round(W / 1.15)), wy = y + flh * 0.34, wh = flh * 0.44, ww = Math.min(0.56, W / nw * 0.42), dx = f === 0 ? Math.min(nw - 1, q.col ?? r.int(0, nw - 1)) : -1;
      for (let i = 0; i < nw; i++) { const xx = -W / 2 + W * (i + 0.5) / nw; if (i === dx) { door(xx, y - 0.14, D / 2, 0.62, 1.42, q.doorc ?? r.pick([P.rust, P.teal, P.navy, P.green, P.mustard]), { trim, hood: r() < 0.5 ? rc : 0 }); if (q.lan) bracket(xx + 0.55, y + 1.5, D / 2, 0, 0.35); } else if (q.shop && f === 0) { windowAt(xx, y + 0.42, D / 2, W / nw * 0.72, 1.0, { trim }); front(xx, y + 0.42, D / 2, W / nw * 0.72, 1.0); } else { if (f === 0) front(xx, wy, D / 2, ww, wh); windowAt(xx, wy, D / 2, ww, wh, { trim, shut: ww * 2.6 < W / nw ? shut : 0, box: r() < (f ? 0.45 : 0.25) }); } }
      for (const s of [-1, 1]) { const nn = D > 2.8 ? 2 : 1; for (let i = 0; i < nn; i++) b.at(s * W / 2, wy, -D / 2 + D * (i + 0.5) / nn, s * Math.PI / 2, () => windowAt(0, 0, 0, 0.44, wh, { trim, lamp: r() < 0.5, shut: r() < 0.5 && nn === 1 ? shut : 0 })); }
      if (q.shop && f === 0) { awning(0, y + flh * 0.93, D / 2 + 0.02, W * 0.94, 0.85, q.shop, P.bone); }
      y += flh;
    }
    const rise = q.rise ?? (q.front ? W : D) * 0.62; b.at(0, y, 0, q.front ? Math.PI / 2 : 0, () => { roofR(q.front ? D : W, q.front ? W : D, rise, { c: rc, wall, wl: ly === L.CLAP ? L.CLAP : L.PAINT, trim, moss: q.moss });
    }); if (q.front) { if (!q.gable) windowAt(0, y + rise * 0.22, D / 2 + 0.0, 0.42, 0.55, { trim, box: r() < 0.5 }); }
    else if (q.dormer !== 0 && W > 2.6) { const n = q.dormer ?? 1; for (let i = 0; i < n; i++) b.at(-W / 2 + W * (i + 0.5) / n + (n === 1 ? (r() - 0.5) * 0.6 : 0), y + rise * 0.2, D * 0.27, () => { b.mt(wall, L.PAINT, 0.6, 0, 0.5); b.at(0, 0, 0, () => b.box(0.84, 0.62, 0.8, { b: 0.02 })); windowAt(0, 0.1, 0.41, 0.42, 0.42, { trim }); b.at(0, 0.62, -0.15, Math.PI / 2, () => roofR(1.1, 0.84, 0.42, { c: rc, wall, trim, ov: 0.12, ox: 0.1, flare: 0.25 })); }); }
    const cx = (q.stack ?? (r() < 0.5 ? -1 : 1)) * W * 0.3; if (q.chim !== 0) chimney(q.front ? cx * 0.8 : cx, y + rise * (q.front ? 0.05 : 0.38), q.front ? -D * 0.2 : -D * 0.12, q.front ? rise * 0.95 : rise * 0.62 + 0.45);
    if (q.sign) { b.at(-W / 2 + 0.25, 2.3, D / 2, () => sign(q.sign)); }
    if (q.board) b.at(0, fh * 0.93 + 0.32, w / 2 * 0 + d / 2 + 0.17, () => { b.walnut(0x3b2c26); b.box(1.34, 0.42, 0.06, { b: 0.02 }); b.at(0, 0.03, 0.035, () => b.panel(q.board, 1.04)); });
    if (q.front && q.gable) { const h0 = y - 0.1, hw = W / 2 + 0.16, H = rise + 0.42, pts = [[hw, 0]]; // a carved parapet standing in front of the roof
      if (q.gable === 'step') { const n = 4; for (let i = 0; i < n; i++) { const x0 = hw * (1 - i / n), yy = 0.34 + (H - 0.1) * (i / n); pts.push([x0, yy], [hw * (1 - (i + 1) / n) + (i === n - 1 ? hw * 0.12 : 0), yy]); } pts.push([hw * 0.12, H + 0.12]); } else for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([hw * (1 - t) * (0.78 + 0.22 * Math.cos(t * 9)) + 0.16, 0.2 + H * Math.pow(t, 0.8)]); }
      const all = pts.concat(pts.slice().reverse().map((p) => [-p[0], p[1]])); b.mt(vary(wall, r, 0.04), L.PAINT, 0.6, 0, 0.5); b.at(0, h0, D / 2 + 0.03, () => { b.cut(all, 0.16, { b: 0.025 }); b.paint(trim, 0.5); for (let i = 1; i + 1 < all.length; i++) { const a = all[i], c = all[i + 1]; if (Math.hypot(a[0] - c[0], a[1] - c[1]) > 0.02 && Math.abs(a[1] - c[1]) < Math.abs(a[0] - c[0]) * 3) b.beam([a[0], a[1] + 0.02, 0], [c[0], c[1] + 0.02, 0], 0.07, 0.24, { b: 0.015 }); } b.at(0, H + 0.2, 0, () => { b.brass(); b.ball(0.08, 10, 8); }); windowAt(0, rise * 0.24, 0.09, 0.42, 0.55, { trim, box: r() < 0.5 }); }); }
    if (q.vane) { b.brass(0xe0ac48, 0.3); b.at(q.front ? 0 : -W * 0.32, y + rise, 0, () => { b.cyl(0.02, 0.75, 6, { b: 0 }); b.at(0, 0.55, 0, 0.6, () => b.cut(q.vane === 'fish' ? [[-0.3, 0], [-0.1, 0.11], [0.12, 0.08], [0.24, 0], [0.38, 0.11], [0.36, -0.11], [0.24, -0.02], [0.1, -0.09], [-0.1, -0.09]] : [[-0.26, 0.02], [-0.3, 0.26], [-0.14, 0.14], [0.02, 0.1], [0.12, 0.3], [0.2, 0.3], [0.27, 0.22], [0.19, 0.2], [0.16, 0], [0.02, -0.08], [-0.14, -0.06]], 0.03, { b: 0.006 })); }); }
    if (q.ivy) ivy(q.ivy > 0 ? 1 : -1, W, D, y);
  }); b.site = -1; };
  // leaves climbing a wall corner: small felt pads, dense at the foot
  const G = [0x55713a, 0x66803f, 0x47633a, 0x7b8a45], tuft = (R, n, o = {}) => { b.ball(R * 0.86, 7, 5, o); b.leaves(hi ? n : n >> 1, R * 0.84, R * (o.k ?? 0.85), o); };
  const ivy = (sd, W, D, h) => { for (let i = 0; i < (hi ? 46 : 18); i++) { const t = Math.pow(r(), 1.3), spread = (1 - t) * 0.9 + 0.15; b.felt(vary(r.pick([0x55713a, 0x66803f, 0x47633a, 0x7b8a45]), r, 0.18)); b.at(sd * (W / 2 - r() * spread), 0.2 + t * h * 0.8, D / 2 + 0.05 + r() * 0.05, r() * 6, 0, 0, 1, () => tuft(0.1 + r() * 0.07, 9, { sy: 0.8, k: 1.1 })); } };
  const hangIvy = (x, y, z, ry, w, h) => b.at(x, y, z, ry, () => { const n = Math.round(w * (hi ? 22 : 9)); for (let i = 0; i < n; i++) { const u = r() - 0.5, t = Math.pow(r(), 1.5) * (0.45 + 0.55 * Math.abs(Math.sin(u * 9 + x))); b.felt(vary(r.pick([0x55713a, 0x66803f, 0x47633a, 0x7b8a45]), r, 0.18)); b.at(u * w, -t * h, 0.06 + r() * 0.07, r() * 6, 0, 0, 1, () => tuft(0.1 + r() * 0.08, 11, { sy: 0.85, k: 1.1 })); if (hi && r() < 0.08) { b.felt(r.pick([0xe9dfe8, 0xd98a96, 0xb58ac0])); b.at(u * w, -t * h, 0.17, () => b.ball(0.055, 6, 4)); } } });
  const roofR = (W, D, rise, q) => { roof(W, D, rise, { ...q }); };
  const sign = (kind) => { b.iron(); b.beam([0, 0, 0], [0, 0.05, 0.75], 0.04, 0.04, { b: 0 }); b.rope([0, 0.03, 0.22], [0, -0.08, 0.22], 0, 0.01, 2); b.rope([0, 0.03, 0.62], [0, -0.08, 0.62], 0, 0.01, 2); b.at(0, -0.36, 0.42, Math.PI / 2, () => { b.paint(kind === 'mug' ? P.navy : P.green, 0.7); b.cut(Array.from({ length: 16 }, (_, i) => [Math.cos(i / 8 * Math.PI) * 0.3, Math.sin(i / 8 * Math.PI) * 0.27]), 0.06); b.brass(); b.tube(Array.from({ length: 25 }, (_, i) => [Math.cos(i / 12 * Math.PI) * 0.3, Math.sin(i / 12 * Math.PI) * 0.27, 0]), 0.03, 5);
    for (const s of [-1, 1]) b.at(0, 0, s * 0.035, () => { b.paint(0xe8b840, 0.2); if (kind === 'mug') { b.at(-0.03, -0.15, 0, () => b.box(0.18, 0.24, 0.03, { b: 0.01 })); b.paint(P.bone, 0); b.at(-0.03, 0.08, 0, () => b.box(0.22, 0.07, 0.04, { b: 0.015 })); b.paint(0xe8b840, 0.2); b.tube([[0.07, 0.03, 0], [0.15, 0.02, 0], [0.15, -0.09, 0], [0.07, -0.1, 0]], 0.016, 5); } else { b.lathe([[0, -0.1], [0.1, -0.06], [0.12, 0.02], [0.06, 0.09], [0, 0.1]], 10); } }); }); };
  const stripes = (W, a, bb, n) => Array.from({ length: n }, (_, i) => [(-0.5 + i / n) * W, W / n, i % 2 ? bb : a]);
  // striped cloth on battens: slack between supports, scalloped valance
  const awning = (x, y, z, W, out, ca, cb, q = {}) => b.at(x, y, z, () => {
    const drop = q.drop ?? 0.42, n = q.n ?? Math.max(5, Math.round(W / 0.24) | 1), S = 5; for (const [x0, w, c] of stripes(W, ca, cb, n)) { b.linen(vary(c, r, 0.05)); b.newGrain(); const row = []; for (let i = 0; i <= S; i++) { const t = i / S, sy = -drop * t - 0.07 * Math.sin(t * Math.PI), sag = (xx) => 0.035 * Math.sin((xx / W + 0.5) * Math.PI * 3) * Math.sin(t * Math.PI); const dy = -drop - 0.07 * Math.PI * Math.cos(t * Math.PI), nn = [0, out, -dy], ln = Math.hypot(...nn); row.push([b.vert([x0, sy + sag(x0), out * t], nn.map((v) => v / ln), t, 0), b.vert([x0 + w, sy + sag(x0 + w), out * t], nn.map((v) => v / ln), t, w)]); }
      for (let i = 0; i < S; i++) { b.tri(row[i][0], row[i + 1][0], row[i + 1][1]); b.tri(row[i][0], row[i + 1][1], row[i][1]); b.tri(row[i][0], row[i + 1][1], row[i + 1][0]); b.tri(row[i][0], row[i][1], row[i + 1][1]); }
      b.at(x0 + w / 2, -drop, out, () => b.cut([[-w / 2, 0], [-w / 2, -0.12], [-w * 0.3, -0.19], [0, -0.215], [w * 0.3, -0.19], [w / 2, -0.12], [w / 2, 0]], 0.012, { b: 0 })); }
    b.walnut(0x7a5230); b.at(0, -drop - 0.015, out - 0.03, () => b.box(W, 0.045, 0.045, { b: 0.01 }));
  });

  // ---------- produce and props
  const crate = (x, y, z, ry, s = 1, fill = null) => b.at(x, y, z, ry, 0, 0, s, () => { b.raw(vary(0xb98a55, r, 0.15)); const W = 0.56, H = 0.34, D = 0.4; if (fill) { for (const sz of [-1, 1]) for (let i = 0; i < 2; i++) b.at(0, 0.02 + i * 0.17, sz * D / 2, () => b.box(W, 0.145, 0.03, { b: 0.008 })); for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) b.at(sx * W / 2, 0.02 + i * 0.17, 0, () => b.box(0.03, 0.145, D, { b: 0.008 })); b.at(0, 0, 0, () => b.box(W, 0.2, D, { b: 0 })); fruit(W * 0.86, D * 0.82, 0.26, fill); } else { b.box(W, H + 0.1, D, { b: 0.012 }); b.walnut(0x8a6238); for (const sz of [-1, 1]) { b.at(0, 0.02, sz * (D / 2 + 0.01), () => b.box(W + 0.03, 0.07, 0.03, { b: 0.006 })); b.at(0, H, sz * (D / 2 + 0.01), () => b.box(W + 0.03, 0.07, 0.03, { b: 0.006 })); } } });
  const fruit = (W, D, y, kind) => { const K = { apple: [0xc23a28, 0.062], orange: [0xe08a28, 0.066], cabbage: [0x86a35a, 0.1], lemon: [0xe8c23a, 0.055], bread: [0xc98a45, 0.1], fish: [0x9fb2ba, 0.08], beet: [0x7a2c48, 0.07], onion: [0xd9b27a, 0.06], pumpkin: [0xd9772a, 0.12] }[kind], rr = K[1]; const nx = Math.max(1, Math.floor(W / (rr * 1.9))), nz = Math.max(1, Math.floor(D / (rr * 1.9)));
    for (let l = 0; l < 2; l++) for (let i = 0; i < nx - l; i++) for (let j = 0; j < nz - l; j++) { if (l && r() < 0.35) continue; const px = (i - (nx - l - 1) / 2) * rr * 1.95 + (r() - 0.5) * 0.02, pz = (j - (nz - l - 1) / 2) * rr * 1.95, py = y + l * rr * 1.3; const c = vary(K[0], r, 0.2);
      if (kind === 'fish') { b.mt(c, L.SKIN, 0.25, 0, 0); b.at(px, py, pz, r() * 0.3 - 0.15, () => { b.push(0, 0, 0, 0, 0, Math.PI / 2); b.lathe([[0, -0.15], [0.035, -0.09], [0.045, 0], [0.03, 0.08], [0.008, 0.13], [0.045, 0.18], [0, 0.17]], 7, { sq: 0.55 }); b.pop(); }); }
      else if (kind === 'bread') { b.mt(c, L.GOUGE, 0.7, 0, 0); b.at(px, py, pz, r() * 0.5, () => { b.push(0, 0, 0, 0, 0, Math.PI / 2); b.lathe([[0, -0.15], [0.055, -0.11], [0.075, 0], [0.055, 0.11], [0, 0.15]], 8); b.pop(); }); }
      else { b.mt(c, kind === 'cabbage' ? L.FELT : L.SKIN, 0.3, 0, 0); b.at(px, py, pz, r() * 6, () => b.ball(rr, 8, 6, kind === 'pumpkin' ? { flute: 0.08, fn: 7, sy: 0.75 } : {})); } } };
  const barrel = (x, y, z, s = 1, lying = false) => b.at(x, y + (lying ? 0.25 * s : 0), z, r() * 6, lying ? Math.PI / 2 : 0, 0, s, () => { b.walnut(vary(0x8a5a32, r, 0.12), 0.5); b.lathe([[0, 0.03], [0.2, 0.03], [0.21, 0], [0.225, 0.02], [0.265, 0.18], [0.28, 0.33], [0.265, 0.48], [0.225, 0.64], [0.21, 0.66], [0.2, 0.62], [0, 0.62]], 14); b.iron(0x4a4a4c); for (const h of [0.1, 0.22, 0.44, 0.56]) { const rr = 0.2 + 0.082 * Math.sin(Math.PI * (0.14 + h * 1.1 / 0.95)) + 0.006; b.at(0, h - 0.02, 0, () => b.lathe([[rr - 0.004, 0], [rr + 0.007, 0], [rr + 0.007, 0.04], [rr - 0.004, 0.04]], 14)); } });
  const sack = (x, y, z, s = 1, c = 0xc8ae7e) => b.at(x, y, z, r() * 6, 0, (r() - 0.5) * 0.2, s, () => { b.linen(vary(c, r, 0.1)); b.lathe([[0, 0], [0.2, 0.02], [0.25, 0.14], [0.23, 0.32], [0.12, 0.44], [0.06, 0.47], [0.1, 0.55], [0, 0.53]], 10, { flute: 0.04, fn: 5 }); });
  const coil = (x, y, z, s = 1) => b.at(x, y, z, 0, 0, 0, s, () => { b.linen(0xc2a268); for (let k = 0; k < 4; k++) b.tube(Array.from({ length: 17 }, (_, i) => [Math.cos(i / 8 * Math.PI) * (0.24 - (k % 2) * 0.03), 0.035 + k * 0.05, Math.sin(i / 8 * Math.PI) * (0.24 - (k % 2) * 0.03)]), 0.03, 5); });
  const pot = (x, y, z, s = 1) => b.at(x, y, z, r() * 6, 0, 0, s, () => { b.raw(0x8f6a42); b.box(0.5, 0.05, 0.36, { b: 0.01 }); for (let i = 0; i < 3; i++) b.tube(Array.from({ length: 8 }, (_, k) => { const a = k / 7 * Math.PI; return [(i - 1) * 0.22, 0.05 + Math.sin(a) * 0.26, Math.cos(a) * 0.17]; }), 0.016, 5); b.linen(0x3d6a66); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI; b.rope([-0.22, 0.05 + Math.sin(a) * 0.25, Math.cos(a) * 0.165], [0.22, 0.05 + Math.sin(a) * 0.25, Math.cos(a) * 0.165], 0, 0.008, 1); } });
  const bollard = (x, z, y = 1) => b.at(x, y, z, () => { b.iron(0x33383a); b.lathe([[0.17, 0], [0.17, 0.05], [0.1, 0.1], [0.095, 0.32], [0.17, 0.38], [0.18, 0.44], [0.12, 0.5], [0, 0.52]], 12); });

  // ---------- felt trees
  const tree = (x, z, s = 1, kind = r.pick(['cone', 'ball', 'ball', 'poplar'])) => { const y = ground(x, z) - 0.08; b.at(x, y, z, r() * 6, 0, 0, s, () => {
    b.walnut(0x6a4a2c, 0.6); b.lathe([[0.16, -0.1], [0.11, 0.1], [0.085, 0.5], [0.07, 1.2]], 8); const g = r.pick([0x5a7440, 0x4b673c, 0x6d8246, 0x3f5b42]);
    if (kind === 'cone') { const n = 6; for (let i = 0; i < n; i++) { const t = i / n, R = 0.78 * (1 - t) + 0.12; b.felt(vary(mixc(g, 0x8f9c5a, t * 0.4), r, 0.12)); b.at(0, 0.45 + i * 0.34, 0, r() * 3, () => b.lathe([[0, 0], [R * 0.75, -0.05], [R, 0], [R * 1.0, 0.06], [R * 0.45, 0.32], [0, 0.46]], 14, { flute: 0.07, fn: 7 })); } b.brass(); b.at(0, 2.62, 0, () => b.ball(0.05, 8, 6)); }
    else if (kind === 'poplar') { b.felt(vary(g, r, 0.1)); b.at(0, 0.4, 0, () => b.lathe([[0, 0], [0.3, 0.2], [0.44, 0.7], [0.4, 1.4], [0.26, 2.1], [0.1, 2.6], [0, 2.75]], 14, { flute: 0.06, fn: 6 })); for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; b.at(0, 0.5 + t * 2.15, 0, i, 0, 0, 1, () => b.leaves(hi ? 26 : 10, 0.43 * Math.sin(Math.min(1, t * 1.5 + 0.25) * 1.57) * (1 - Math.max(0, t - 0.35) * 1.15), 0.2, { sy: 0.6 })); } }
    else { for (const [px, py, pz, R] of [[0, 1.5, 0, 0.66], [0.42, 1.25, 0.18, 0.44], [-0.4, 1.35, 0.15, 0.47], [0.05, 1.3, -0.4, 0.48], [0.1, 1.98, 0.05, 0.42], [-0.12, 1.2, 0.42, 0.38]]) { b.felt(vary(mixc(g, 0x98a05a, Math.max(0, py - 1.4) * 0.5), r, 0.12)); b.at(px, py, pz, r() * 6, () => tuft(R, Math.round(150 * R), { k: 0.34 })); } }
  }); };
  const bush = (x, z, s = 1, y = ground(x, z) - 0.08) => { for (let i = 0; i < 3; i++) { b.felt(vary(r.pick([0x5d7c36, 0x4c6d33, 0x7a9142]), r, 0.15)); b.at(x + (i - 1) * 0.26 * s, y + 0.14 * s, z + (r() - 0.5) * 0.3 * s, r() * 6, 0, 0, s, () => tuft(0.25 + r() * 0.1, 44, { k: 0.5, min: -0.4 })); } };

  return { windowAt, door, lantern, lampPost, bracket, roof, chimney, chims, fronts, front, house, roofR, sign, awning, crate, fruit, barrel, sack, coil, pot, bollard, tree, bush, ivy, hangIvy };
}
