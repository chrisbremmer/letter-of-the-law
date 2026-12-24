// Turned-wood townsfolk. makePerson() carves one resident at two or three levels of detail from a line of data/roster.js,
// POSES holds every gesture as numbers. Called by cast.js, which moves the bones, dresses people and hands out props.
// Hats, rain gear and faces are index ranges of their own, so they can change without touching a vertex: see dress().
import { L, vary, mixc, hex, rng, turn } from './builder.js';

export const SKIN = [0xf3c8a2, 0xe6b088, 0xcc8f63, 0xa06a48, 0x74492f, 0xf6d6ba];
export const HAIR = [0x2c1e1a, 0x5c3822, 0x8f5a2e, 0xc98f45, 0x948b84, 0xd6cfc4, 0x86371e];
// garment colours: the only strongly saturated colours in the town, so residents stand out from stone and roofs
export const CLOTH = { red: 0xc23a2c, teal: 0x1f7f86, navy: 0x2b4a7a, mustard: 0xe0a326, green: 0x4d7f48, plum: 0x7d4270,
  violet: 0x7a63b0, cream: 0xf0e5cc, brown: 0x7c5236, sky: 0x7fb0d2, coral: 0xe5795a, black: 0x2b282e, grey: 0x8d8c92, rose: 0xdb8f9c,
  oil: 0xe3a51f };
export const HIP = 0.36; const NECK = 0.44;
const HEAD = [[0, -0.196], [0.085, -0.186], [0.15, -0.14], [0.192, -0.055], [0.202, 0.03], [0.186, 0.11], [0.135, 0.17], [0.062, 0.2],
  [0, 0.204]];
const headR = (y) => { for (let i = 1; i < HEAD.length; i++) if (y <= HEAD[i][1]) {
  const a = HEAD[i - 1], b = HEAD[i], t = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; } return 0; };
// brow tilt, brow height, eyelid, mouth, pupil offset
export const FACES = { calm: [0.05, 0, 0.12, 'smile', 0, 0], glee: [-0.2, 0.012, 0, 'grin', 0, 0],
  cross: [0.5, -0.012, 0.3, 'frown', 0, 0], worry: [-0.42, 0.012, 0, 'wobble', 0, 0.2], sly: [0.22, 0.0, 0.42, 'smirk', 0.55, 0],
  shout: [-0.25, 0.022, 0, 'shout', 0, 0], ooh: [-0.3, 0.03, 0, 'o', 0, 0.1], dull: [0, -0.004, 0.52, 'flat', 0, -0.2],
  proud: [0.12, 0.022, 0.5, 'smirk', 0, -0.3] };

/** The five a snapshot may ask for. Calm is the sitter's own resting face, if that is dull or proud. */
export const MOODS = ['calm', 'glee', 'cross', 'worry', 'sly'];
const restFace = (s) => (s.face === 'dull' || s.face === 'proud' ? s.face : 'calm');

/**
 * Runs f with a lathe that shares the points between two rings wherever the profile is smooth. The one in builder.js makes every ring
 * twice,
 * which is right for a town but costs four points in ten on bodies that are nearly all round. Same shape, same normals.
 */
export function round(b, f) { b.lathe = lathe; try { return f(); } finally { delete b.lathe; } }
function lathe(pf, seg = 16, o = {}) {
  this.newGrain(); if (this.q < 1) { seg = Math.max(5, Math.round(seg * this.q));
    if (o.flute && seg < (o.fn ?? 8) * 2.5) o = { ...o, flute: 0 };
    if (this.q < 0.3 && pf.length > 7) pf = pf.filter((_, i) => i % 2 === 0 || i === pf.length - 1); }
  const n = pf.length - 1, sx = [], sy = [], sl = [];
    for (let i = 0; i < n; i++) { const dr = pf[i + 1][0] - pf[i][0], dy = pf[i + 1][1] - pf[i][1],
    l = Math.sqrt(dr * dr + dy * dy) || 1e-6; sx.push(dy / l); sy.push(-dr / l); sl.push(l); }
  const flute = o.flute ?? 0, fn = o.fn ?? 8, arc = o.arc ?? Math.PI * 2, a0 = o.a0 ?? 0, sq = o.sq ?? 1, p = [0, 0, 0], m = [0, 0, 0];
    const [Tc, Ts] = turn(seg, arc, a0); let acc = 0, above = -1;
  const ring = (i, nx, ny, edge) => { const R = pf[i][0], at = this.n;
    for (let k = 0; k <= seg; k++) { const t = a0 + arc * k / seg, c = Tc[k], z = Ts[k],
    g = flute ? 1 + flute * Math.cos(t * fn) : 1, fs = flute ? flute * fn * Math.sin(t * fn) : 0;
    p[0] = R * g * c; p[1] = pf[i][1]; p[2] = R * g * z * sq; m[0] = nx * c + fs * z * nx; m[1] = ny; m[2] = nx * z - fs * c * nx;
      const l = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]) || 1; m[0] /= l; m[1] /= l; m[2] /= l;
      this.vert(p, m, acc, t * Math.max(0.15, R), edge); } return at; };
  for (let i = 0; i < n; i++) {
    const soft = (j) => j > 0 && j < n && sx[j - 1] * sx[j] + sy[j - 1] * sy[j] > 0.6,
      a = above >= 0 ? above : ring(i, sx[i], sy[i], i > 0 ? 0.75 : 0); acc += sl[i];
      const s = soft(i + 1), c = s ? ring(i + 1, (sx[i] + sx[i + 1]) / 2, (sy[i] + sy[i + 1]) / 2, 0) :
      ring(i + 1, sx[i], sy[i], i < n - 1 ? 0.75 : 0);
    for (let k = 0; k < seg; k++) { if (pf[i + 1][0] > 1e-6) this.tri(a + k, c + k, c + k + 1);
      if (pf[i][0] > 1e-6) this.tri(a + k, c + k + 1, a + k + 1); } above = s ? c : -1;
  }
  return this;
}

function carve(b, P, s, r, fine, far, near) {
  const cut = (f) => { const a = b.ni; f(); return [a, b.ni - a]; }, out = {}, start = b.ni;
  const on = (o, f) => { b.bone = o.idx; f(); }, sk = hex(s.skin), hr = hex(s.hair), st = s.stout,
    col = (n, d) => hex(CLOTH[n] ?? CLOTH[d]), top = col(s.top, 'teal'), bot = col(s.bot, 'brown');
  const cloth = (c, k = 0.04) => b.mt(vary(c, r, k), L.COTTON, 0.86, 0, 0), wool = (c) => b.felt(vary(c, r, 0.04)),
    paint = (c, w = 0.12) => b.paint(c, w, 0.44), skin = (c = sk) => b.mt(c, L.SKIN, 0.4, 0, 0),
    gloss = (c, q = 0.3) => b.mt(c, L.SKIN, q, 0, 0);
  // legs and shoes
  for (const o of [P.lL, P.lR]) on(o, () => { if (!s.skirt) {
    cloth(s.sock ? hex(CLOTH.cream) : bot); b.lathe([[0, -0.3], [0.062, -0.3], [0.078, -0.16], [0.094, 0.0], [0.07, 0.05], [0, 0.06]],
    10); if (s.boots) { gloss(0x3a2a22, 0.35); b.lathe([[0.066, -0.32], [0.086, -0.15], [0.094, -0.13], [0.08, -0.12]], 10); } }
    gloss(s.boots ? 0x3a2a22 : 0x33231c, 0.32); b.at(0, -0.36, 0.01,
    () => { b.lathe([[0, 0.002], [0.072, 0.002], [0.078, 0.03], [0.062, 0.08], [0, 0.1]], 10);
    if (!far) b.at(0, 0, 0.062, () => b.lathe([[0, 0.002], [0.062, 0.002], [0.068, 0.026], [0.05, 0.062], [0, 0.072]], 10));
    if (s.buckle && fine) { b.brass(); b.at(0, 0.075, 0.055, () => b.box(0.05, 0.02, 0.04, { b: 0.004 })); } }); });
  on(P.body, () => {
    if (s.skirt) { wool(bot); const n = 7 + Math.floor(r() * 3);
      b.lathe([[0.05, -0.31], [0.255 * st, -0.32], [0.268 * st, -0.3], [0.235 * st, -0.17], [0.18 * st, 0.0], [0.15 * st, 0.09]], 36,
      { flute: 0.055, fn: n }); if (fine) { cloth(mixc(bot, 0xfff4e0, 0.65));
      b.lathe([[0.27 * st, -0.296], [0.274 * st, -0.28], [0.26 * st, -0.255]], 36, { flute: 0.055, fn: n }); } }
    if (s.coat) { wool(top); b.lathe([[0.04, -0.2], [0.205 * st, -0.2], [0.216 * st, -0.18], [0.194 * st, 0.0], [0.18 * st, 0.08],
      [0.195 * st, 0.24], [0.182 * st, 0.36], [0.115, 0.44], [0, 0.45]], 26, { flute: 0.022, fn: 5 });
      if (fine) { wool(mixc(top, 0x000000, 0.25)); b.beam([0.012, -0.17, 0.2 * st], [0.012, 0.38, 0.178 * st], 0.012, 0.012, { b: 0 });
      b.brass(); for (let i = 0; i < 4; i++) b.at(-0.03, 0.05 + i * 0.085, (0.18 + (i > 0 ? 0.018 : 0) - (i > 2 ? 0.01 : 0)) * st,
      () => b.ball(0.017, 7, 5)); } }
    else { cloth(top); b.lathe([[0, -0.05], [0.14 * st, -0.05], [0.165 * st, 0.02], [0.192 * st, 0.2], [0.186 * st, 0.31],
      [0.15 * st, 0.4], [0.075, 0.45], [0, 0.455]], 22, { sq: 0.92 });
      if (!s.skirt || fine) { gloss(0x4a2f20, 0.4); b.at(0, 0.0, 0,
      () => b.lathe([[0.155 * st, 0], [0.172 * st, 0.006], [0.174 * st, 0.045], [0.16 * st, 0.05]], 20, { sq: 0.95 })); }
      if (fine && !s.skirt) { b.brass(); b.at(0, 0.002, 0.166 * st, () => b.box(0.06, 0.05, 0.018, { b: 0.006 })); } }
    if (s.vest) { wool(col(s.vest)); b.grid((u, v) => {
      const a = 0.42 + u * (Math.PI * 2 - 0.84), y = 0.02 + v * 0.37,
      R = (0.178 + 0.034 * Math.sin(v * 2.3) + (b.q < 0.8 ? 0.012 : 0)) * st * (1 - 0.18 * v * v);
      return [Math.sin(a) * R, y, Math.cos(a) * R * 0.96]; }, 18, 4, { double: true }); }
    if (s.apron) { cloth(hex(s.apronc ? CLOTH[s.apronc] : 0xf6efe0)); const y0 = s.skirt ? -0.24 : -0.16;
      b.grid((u, v) => { const a = (u - 0.5) * 1.75, y = y0 + v * (0.3 - y0),
      k = y < 0.05 ? 0.182 - (y - 0.05) * (s.skirt ? 0.26 : 0.1) : 0.185 + 0.018 * Math.sin((y - 0.05) * 9);
      return [Math.sin(a) * k * st * (y > 0.12 ? 0.8 : 1), y, Math.cos(a * (y > 0.12 ? 0.8 : 1)) * (k + 0.012) * st]; }, 8, 7,
      { double: true }); }
    if (s.cape) { wool(col(s.cape)); b.grid((u, v) => {
      const a = Math.PI * 0.42 + u * Math.PI * 1.16, y = 0.435 - v * 0.62,
      R = (0.1 + Math.pow(v, 0.6) * 0.17 + 0.012 * Math.sin(u * 22) * v) * (0.6 + 0.4 * st);
      return [Math.sin(a) * R, y, Math.cos(a) * R - 0.01]; }, 28, 6, { double: true }); }
    // collar, kerchief or ruff hides the neck
    if (s.scarf) { wool(col(s.scarf)); b.at(0, 0.4, 0,
      () => b.lathe([[0.1, 0], [0.142, 0.02], [0.142, 0.065], [0.095, 0.09]], 14, { flute: 0.05, fn: 5 }));
      b.at(0.07, 0.24, 0.17 * st, 0, -0.12, 0.12, 1, () => b.box(0.08, 0.17, 0.03, { b: 0.012 })); }
    else if (s.shawl) { wool(col(s.shawl)); b.lathe([[0.215 * st, 0.17], [0.222 * st, 0.19], [0.17 * st, 0.36], [0.085, 0.455]], 22,
      { flute: 0.03, fn: 7 }); }
    else { cloth(hex(s.collar ? CLOTH[s.collar] : 0xf6efe0));
      b.at(0, 0.405, 0.004, () => b.lathe([[0.135, 0], [0.142, 0.01], [0.09, 0.07], [0.07, 0.07]], 16,
      s.ruff ? { flute: 0.08, fn: 9 } : {})); }
    skin(); b.at(0, 0.42, 0, () => b.lathe([[0.066, 0], [0.066, 0.08]], 10));
    if (s.pack) { b.linen(0xc4a878); b.at(-0.06, 0.12, -0.25, 0, -0.35, 0.25, 1,
      () => b.lathe([[0, 0], [0.17, 0.03], [0.22, 0.16], [0.16, 0.34], [0.06, 0.42], [0.09, 0.48], [0, 0.46]], 12,
      { flute: 0.05, fn: 4 })); }
  });
  // arms: the sleeve cap sinks into the torso, so there is never a gap at the shoulder
  for (const [u, f, sd] of [[P.aL, P.eL, 1], [P.aR, P.eR, -1]]) {
    const sleeve = s.coat ? wool : cloth, bare = s.bare;
      on(u, () => { sleeve(top); b.lathe([[0, -0.235], [0.044, -0.232], [0.056, -0.2], [0.062, -0.1], [0.074, -0.01], [0.068, 0.04],
      [0.036, 0.07], [0, 0.075]], 12); });
    on(f, () => { bare ? skin() : sleeve(top); b.lathe([[0, -0.165], [bare ? 0.038 : 0.05, -0.165], [bare ? 0.042 : 0.058, -0.13],
      [0.05, -0.02], [0.046, 0.02], [0, 0.04]], 12); if (!bare) {
      cloth(mixc(top, 0xffffff, 0.72)); b.at(0, -0.182, 0, () => b.lathe([[0.04, 0], [0.056, 0.004], [0.057, 0.03], [0.04, 0.034]], 12));
      }
      skin(); b.at(0, -0.226, 0.006, () => { b.ball(0.053, 12, 8, { sq: 0.8, sy: 1.12 });
        if (fine) { b.at(-sd * 0.04, 0.016, 0.022, 0, 0, sd * 0.5, 1, () => b.ball(0.021, 8, 6, { sy: 1.6 })); } }); }); }
  const kit = { cloth, wool, gloss, skin, col }, inHead = (f) => cut(() => on(P.head, () => b.at(0, 0.2, 0, f)));
  on(P.head, () => b.at(0, 0.2, 0, () => head(b, s, r, fine, far, sk, hr, kit))); out.body = [start, b.ni - start];
  out.hat = inHead(() => hat(b, s, r, fine, kit)); out.faces = faces(b, s, near, sk, hr, kit, inHead);
  const wet = b.ni;
  if (P.um) on(P.um, () => { const c = hex(CLOTH[s.umb]); b.walnut(0x5a3a28); b.beam([0, -0.12, 0], [0, 1.02, 0], 0.026, 0.026, { b: 0 });
    wool(c); b.at(0, 0.72, 0, () => { b.lathe([[0.62, 0], [0.6, 0.05], [0.44, 0.2], [0.24, 0.3], [0, 0.35]], 32, { flute: 0.035, fn: 8 });
    b.mt(mixc(c, 0x000000, 0.45), L.FELT, 0.9, 0, 0); b.lathe([[0, 0.32], [0.24, 0.27], [0.44, 0.17], [0.615, 0.0]], 24); b.brass();
    b.at(0, 0.35, 0, () => b.cyl(0.018, 0.08, 6, { b: 0 })); }); });
  if (P.hood) { on(P.hood, () => { gloss(CLOTH.oil, 0.32); // wide enough for curls. No hat goes over it (cast.js) but a sou'wester
    const R = s.hat === 'sou' ? 0.24 : 0.288;
    b.at(0, 0.2, 0, () => { b.grid((u, v) => { const a = 0.85 + u * (Math.PI * 2 - 1.7), t = -0.75 + v * 2.32;
    return [Math.sin(a) * Math.cos(t) * R, 0.012 + Math.sin(t) * (R + 0.004), Math.cos(a) * Math.cos(t) * R + 0.01]; }, 22, 9,
    { double: true }); }); }); on(P.cloak, () => { gloss(CLOTH.oil, 0.32);
    b.lathe([[0.3 * st, -0.16], [0.31 * st, -0.14], [0.235 * st, 0.24], [0.13, 0.44], [0.09, 0.47]], 26, { flute: 0.05, fn: 6 });
    b.brass(); if (fine) for (let i = 0; i < 3; i++) b.at(0, 0.02 + i * 0.12, (0.285 - i * 0.03) * st, () => b.ball(0.02, 7, 5)); }); }
  out.wet = [wet, b.ni - wet]; return out;
}

function head(b, s, r, fine, far, sk, hr, { cloth, wool, gloss, skin, col }) {
  skin(); b.lathe(HEAD, 28);
  const f = (a, y, d = 0) => { const R = headR(y) + d; return [Math.sin(a) * R, y, Math.cos(a) * R]; },
    at = (a, y, d, fn) => { const p = f(a, y, d); b.at(p[0], p[1], p[2], a, fn); };
  for (const e of [-1, 1]) {
    at(e * 0.36, 0.022, -0.012, () => { gloss(0xfffaf0, 0.25); b.ball(0.036, 8, 8, { sy: 1.18, arc: Math.PI }); });
    if (!far) at(e * 1.52, -0.005, -0.008, () => { skin(); b.ball(0.042, 8, 6, { sy: 1.25 }); });
      if (fine) at(e * 0.62, -0.055, -0.013, () => { b.mt(mixc(sk, 0xe0503c, 0.34), L.SKIN, 0.45, 0, 0);
      b.at(0, 0, 0, 0, Math.PI / 2, 0, 1, () => b.lathe([[0.043, 0.004], [0.034, 0.0135], [0, 0.0165]], 12)); });
  }
  b.mt(mixc(sk, 0xd0583c, 0.22), L.SKIN, 0.36, 0, 0);
    at(0, -0.022, 0.004, () => { const n = s.nose; if (n === 'long') b.at(0, 0, -0.01, 0, 1.35, 0, 1,
    () => b.lathe([[0.034, 0], [0.03, 0.05], [0.026, 0.085], [0, 0.105]], 10));
    else b.ball(n === 'big' ? 0.047 : 0.033, 10, 8, { sy: n === 'big' ? 0.95 : 1 }); });
  // hair is a solid carved cap whose edge tucks back under itself
  const covered = ['mob', 'scarf', 'wig', 'hoodie'].includes(s.hat); b.mt(hr, L.GOUGE, 0.58, 0, 0);
  const cap = (a0, lo, thick, rib = 0.0085, n = 34) => b.grid((u, v) => {
    const a = a0 + u * (Math.PI * 2 - 2 * a0), t = lo + v * (Math.PI / 2 - lo), e = Math.min(1, Math.min(u, 1 - u) * 9, v * 5 + 0.0),
    R = 0.19 + thick * Math.sqrt(e) + rib * Math.sin(u * 66 + v * 3) * e * (1 - v * v);
    return [Math.sin(a) * Math.cos(t) * R, 0.012 + Math.sin(t) * (R + 0.006), Math.cos(a) * Math.cos(t) * R]; }, n, 9,
    { su: 0.8, sv: 0.4 }), fringe = (sway) => b.grid((u, v) => {
    const a = -0.95 + u * 1.9, t = 0.52 + 0.16 * Math.sin(u * 3.1 + sway) + v * 0.95, e = Math.min(1, Math.min(u, 1 - u) * 7, v * 5),
    R = 0.19 + 0.034 * Math.sqrt(e); return [Math.sin(a) * Math.cos(t) * R, 0.012 + Math.sin(t) * (R + 0.006),
    Math.cos(a) * Math.cos(t) * R]; }, 14, 6, { su: 0.5, sv: 0.3 });
  const style = s.style; if (!covered) {
    if (style === 'bald') b.grid((u, v) => { const a = 1.32 + u * (Math.PI * 2 - 2.64),
      t = -0.42 + v * 0.72 * (0.75 + 0.25 * Math.cos((u - 0.5) * 5)),
      e = Math.min(1, Math.min(u, 1 - u) * 10) * Math.sin(Math.min(1, v * 1.02) * Math.PI),
      R = 0.188 + 0.04 * Math.sqrt(Math.max(0, e)) + 0.006 * Math.sin(u * 60) * e;
      return [Math.sin(a) * Math.cos(t) * R, 0.012 + Math.sin(t) * R, Math.cos(a) * Math.cos(t) * R]; }, 30, 7, { su: 0.8, sv: 0.3 });
    else { cap(style === 'bob' || style === 'long' ? 0.98 : 1.12, style === 'bob' ? -0.72 : style === 'long' ? -0.85 : -0.3,
      style === 'curls' ? 0.025 : 0.036); if (s.hat !== 'chef') fringe(s.sway);
      if (style === 'bun') { b.at(0, 0.12, -0.2, () => b.ball(0.095, 12, 8, { flute: 0.05, fn: 5 })); }
        if (style === 'topknot') b.at(0, 0.27, -0.02, () => b.ball(0.085, 12, 8, { flute: 0.05, fn: 5 }));
        if (style === 'plaits') for (const e of [-1, 1]) for (let i = 0; i < 4;
        i++) b.at(e * (0.19 + i * 0.012), -0.07 - i * 0.062, 0.03, () => b.ball(0.044 - i * 0.004, 8, 6));
        if (style === 'curls') for (let i = 0; i < (far ? 9 : 34); i++) {
        const y = (s.hat ? 0.05 : 0.2) - (i / 34) * (s.hat ? 0.17 : 0.31), a = 1.02 + (i * 2.4) % (Math.PI * 2 - 2.04),
        R = Math.sqrt(Math.max(0, 0.044 - y * y)) + 0.006;
        b.at(Math.sin(a) * R, y + 0.01, Math.cos(a) * R, () => b.ball(far ? 0.07 : 0.044, 7, 5, { flute: 0.08, fn: 4 })); } } }
  if (s.beard === 'full') b.grid((u, v) => { const a = (u - 0.5) * 2.9, e = Math.min(1, Math.min(u, 1 - u) * 8),
    y = -0.045 - v * (0.17 + 0.07 * Math.cos(a)), R = (headR(Math.max(-0.12, y)) + 0.03 * e) * (1 - Math.max(0,
    v - 0.55) * 0.9) + 0.004 * Math.sin(u * 34); return [Math.sin(a) * R, y - (Math.abs(a) < 0.35 && v < 0.12 ? 0.02 : 0),
    Math.cos(a) * R]; }, 20, 7, { double: true, su: 0.4, sv: 0.3 });
  else if (s.beard === 'mutton') for (const e of [-1, 1]) for (let i = 0; i < 3;
    i++) at(e * (1.15 - i * 0.12), -0.03 - i * 0.045, 0.002, () => b.ball(0.046 + i * 0.004, 8, 6));
    else if (s.beard === 'goat') at(0, -0.165, 0.012, () => b.ball(0.04, 8, 7, { sy: 1.7 }));
  if (s.tache) { for (const e of [-1, 1]) b.tube([f(0, -0.062, 0.012), f(e * 0.2, -0.07, 0.02), f(e * 0.4, -0.062, 0.016),
    f(e * 0.55, -0.036, 0.016)], (t) => 0.02 * (1 - t * 0.72), 7); }
  if (s.specs) { const q0 = b.q; if (!far) b.q = 1; b.brass(0xd9a748, 0.25);
    for (const e of [-1, 1]) at(e * 0.36, 0.02, 0.026,
    () => b.tube(Array.from({ length: 13 }, (_, i) => [Math.cos(i * Math.PI / 6) * 0.05, Math.sin(i * Math.PI / 6) * 0.05, 0]), 0.0065,
    5)); b.tube([f(-0.14, 0.03, 0.03), f(0, 0.036, 0.034), f(0.14, 0.03, 0.03)], 0.0065, 4); b.q = q0; }
}

/** Pupils, lids, brows and mouth. Near by, five faces share what they have in common; further off there is only the resting one. */
function faces(b, s, near, sk, hr, { gloss, skin }, inHead) {
  const known = new Map(), one = (key, f) => { if (!known.has(key)) known.set(key, inHead(f)); return known.get(key); };
  const f = (a, y, d = 0) => { const R = headR(y) + d; return [Math.sin(a) * R, y, Math.cos(a) * R]; },
    at = (a, y, d, fn) => { const p = f(a, y, d); b.at(p[0], p[1], p[2], a, fn); }, both = (fn) => { for (const e of [-1, 1]) fn(e); };
  return (near ? MOODS : MOODS.slice(0, 1)).map((m) => {
    const [tilt, lift, lid, mouth, ex, ey] = FACES[m === 'calm' ? restFace(s) : m];
    return [
      one(`eye ${ex} ${ey}`, () => both((e) => at(e * 0.36, 0.022, -0.012,
        () => b.at(ex * 0.02, ey * 0.02, 0.0165, () => {
        gloss(0x1a1210, 0.12); b.ball(0.0245, 7, 6, { sy: 1.15, arc: Math.PI });
        if (near) b.at(-0.008, 0.011, 0.021, () => { gloss([1, 1, 1], 0.2); b.ball(0.006, 5, 3); }); })))),
      one(`lid ${near ? lid : 0}`, () => { if (near && lid > 0) both((e) => at(e * 0.36, 0.022, -0.012,
        () => { skin(mixc(sk, 0x6a2f22, 0.12)); b.at(0, 0.002, 0.001, 0, -1.25 + lid * 1.35, 0, 1,
        () => b.ball(0.0405, 7, 4, { from: 0.5, sy: 1.1, arc: Math.PI })); })); }),
      one(`brow ${tilt} ${lift}`, () => both((e) => at(e * 0.36, 0.088 + lift, 0.0,
        () => { b.mt(mixc(hr, 0x201410, 0.25), L.SKIN, 0.6, 0, 0);
        b.at(0, 0, 0, 0, 0, Math.PI / 2 + e * tilt, 1, () => b.lathe([[0, -0.043], [0.0095, -0.034], [0.0125, 0], [0.0095, 0.034],
        [0, 0.043]], near ? 7 : 5)); }))),
      one(`mouth ${mouth}`, () => mouthShape(b, mouth, f, at, gloss)) ].flat();
  });
}
function mouthShape(b, mouth, f, at, gloss) {
  const lip = 0x7a2a22, my = -0.103, curve = (k, w = 0.22, dy = () => 0) => {
    gloss(lip, 0.45); b.tube([-2, -1, 0, 1, 2].map((i) => f(i * w / 2, my + k * i * i * 0.0052 + dy(i), 0.001)), 0.0085, 5); };
  if (mouth === 'smile') curve(1); else if (mouth === 'frown') curve(-1.1, 0.22, () => 0.012); else if (mouth === 'flat') curve(0, 0.18);
    else if (mouth === 'smirk') curve(0.4, 0.2, (i) => Math.max(0, i) * 0.011);
    else if (mouth === 'wobble') curve(-0.5, 0.2, (i) => (i % 2 ? 0.007 : 0));
  else at(0, my, -0.004, () => { const disc = (rx, ry, z, c) => {
    b.mt(c, L.SKIN, 0.5, 0, 0); b.at(0, 0, z, 0, Math.PI / 2 + 0.28, 0, 1,
    () => b.lathe([[rx, -0.02], [rx * 0.92, 0.008], [0, 0.011]], 16, { sq: ry / rx })); };
    if (mouth === 'grin') { disc(0.066, 0.036, 0, 0x4a1512); b.at(0, 0.012, 0, () => disc(0.056, 0.014, 0.005, 0xfff8ea));
    } else if (mouth === 'o') disc(0.026, 0.034, 0, 0x4a1512);
    else { disc(0.056, 0.05, 0, 0x3c0f0e); b.at(0, -0.022, 0.004, () => disc(0.034, 0.018, 0.004, 0xc85a4a));
    b.at(0, 0.03, 0.006, () => disc(0.036, 0.009, 0.004, 0xfff8ea)); } });
}

function hat(b, s, r, fine, { cloth, wool, gloss, col }) {
  const c = col(s.hatc, 'brown'),
    // the ribbon has fewer corners than the crown under it, so it stands off by what its flat sides cut away: else the crown shows in dashes
    ring = (R0, R1, y, h, mat) => { mat(); const e = 0.003 + R1 * (1 / Math.cos(Math.PI / Math.max(5, Math.round(24 * b.q))) - 1);
      b.lathe([[R0 + e, y], [R1 + e + 0.006, y + 0.004], [R1 + e, y + h]], 24); };
  switch (s.hat) {
    case 'tricorne': { wool(c); const up = (a) => Math.pow(0.5 + 0.5 * Math.cos(a * 3 + Math.PI), 0.8),
      rim = (a, v) => { const u = up(a), R = 0.2 + v * (0.17 - 0.09 * u);
      return [Math.sin(a) * R, 0.095 + v * (0.03 + 0.17 * u), Math.cos(a) * R]; };
      b.at(0, 0.085, 0, () => b.lathe([[0.212, 0], [0.205, 0.07], [0.15, 0.15], [0, 0.17]], 22));
      b.grid((u, v) => rim(u * Math.PI * 2, v), 42, 3, { double: true }); b.brass();
      b.tube(Array.from({ length: 43 }, (_, i) => rim(i / 42 * Math.PI * 2, 1)), 0.01, 5); break; }
    case 'top': b.at(0, 0.1, 0, 0, -0.06, 0.05, 1, () => {
      wool(c); b.lathe([[0.19, 0], [0.31, 0.012], [0.315, 0.032], [0.2, 0.034], [0.178, 0.12], [0.2, 0.33], [0.19, 0.345], [0, 0.348]],
      26); ring(0.192, 0.188, 0.036, 0.055, () => cloth(col(s.band, 'red'))); }); break;
    case 'bowler': b.at(0, 0.1, 0, 0, -0.05, 0, 1, () => {
      wool(c); b.lathe([[0.19, 0.01], [0.28, 0.0], [0.295, 0.03], [0.21, 0.028], [0.215, 0.1], [0.17, 0.18], [0.09, 0.215], [0, 0.222]],
      24); ring(0.214, 0.214, 0.032, 0.05, () => cloth(col(s.band, 'black'))); }); break;
    case 'cap': b.at(0, 0.095, 0, 0, 0.06, 0, 1, () => {
      wool(c); b.lathe([[0.205, 0], [0.24, 0.05], [0.232, 0.095], [0.13, 0.135], [0, 0.142]], 22, { flute: 0.02, fn: 8 });
      b.at(0, 0.142, 0, () => b.ball(0.024, 7, 5)); b.grid((u, v) => {
      const a = (u - 0.5) * 1.9, R = 0.198 + v * 0.13 * Math.cos(a * 0.8); return [Math.sin(a) * R, 0.012 - v * 0.03, Math.cos(a) * R]; },
      12, 2, { double: true }); }); break;
    case 'knit': b.at(0, 0.075, 0, () => { wool(c); b.lathe([[0.212, 0], [0.228, 0.012], [0.228, 0.06], [0.212, 0.07], [0.2, 0.15],
      [0.12, 0.23], [0, 0.25]], 24, { flute: 0.016, fn: 14 }); wool(hex(CLOTH.cream));
      b.at(0, 0.27, 0, () => b.ball(0.052, 9, 7, { flute: 0.1, fn: 5 })); }); break;
    case 'straw': b.at(0, 0.1, 0, 0, -0.08, 0.03, 1, () => {
      b.linen(0xe6c878); b.lathe([[0.19, 0.012], [0.36, -0.02], [0.368, 0.0], [0.21, 0.035], [0.2, 0.12], [0.12, 0.155], [0, 0.16]], 28);
      ring(0.21, 0.206, 0.036, 0.055, () => cloth(c));
      if (s.skirt && fine) for (let i = 0; i < 4; i++) {
      b.felt([0xe5795a, 0xf6efe0, 0xe0a326, 0x7a63b0][i]);
      b.at(Math.sin(0.5 + i * 0.3) * 0.225, 0.07, Math.cos(0.5 + i * 0.3) * 0.225, () => b.ball(0.036, 7, 5)); } }); break;
    case 'sou': b.at(0, 0.07, 0, 0, -0.14, 0, 1, () => {
      gloss(CLOTH.oil, 0.3); b.lathe([[0.2, 0.01], [0.32, -0.05], [0.328, -0.03], [0.225, 0.04], [0.21, 0.12], [0.12, 0.18], [0, 0.19]],
      26); }); break;
    case 'mob': cloth(s.hatc ? c : hex(CLOTH.cream));
      b.at(0, 0.03, -0.015, 0, -0.22, 0, 1, () => { b.lathe([[0.2, -0.02], [0.262, 0.0], [0.268, 0.022], [0.216, 0.03]], 40,
      { flute: 0.05, fn: 13 }); b.lathe([[0.214, 0.026], [0.25, 0.08], [0.24, 0.15], [0.16, 0.225], [0, 0.25]], 26,
      { flute: 0.03, fn: 9 }); }); if (fine) { cloth(col(s.band, 'rose'));
      b.at(0, 0.05, -0.015, 0, -0.22, 0, 1, () => b.lathe([[0.216, 0.005], [0.224, 0.01], [0.224, 0.04], [0.218, 0.045]], 26)); } break;
    case 'scarf': wool(c); b.grid((u, v) => { const a = 0.92 + u * (Math.PI * 2 - 1.84), t = -0.8 + v * (Math.PI / 2 + 0.8),
      e = Math.min(1, Math.min(u, 1 - u) * 10, v * 6), R = 0.193 + 0.028 * Math.sqrt(e);
      return [Math.sin(a) * Math.cos(t) * R, 0.012 + Math.sin(t) * (R + 0.004), Math.cos(a) * Math.cos(t) * R]; }, 26, 10);
      b.grid((u, v) => { const a = -1.0 + u * 2.0, t = 0.5 + v * 1.0, e = Math.min(1, Math.min(u, 1 - u) * 8, v * 6),
      R = 0.193 + 0.03 * Math.sqrt(e); return [Math.sin(a) * Math.cos(t) * R, 0.012 + Math.sin(t) * (R + 0.004),
      Math.cos(a) * Math.cos(t) * R]; }, 14, 6); b.at(0, -0.2, 0.12, () => b.ball(0.04, 8, 6));
      for (const e of [-1, 1]) b.at(e * 0.04, -0.25, 0.14, 0, -0.3, e * 0.5, 1, () => b.box(0.05, 0.09, 0.02, { b: 0.008, c: 1 })); break;
    case 'wig': wool(hex(0xf4efe6)); b.at(0, 0.03, -0.01,
      () => b.grid((u, v) => { const a = 0.9 + u * (Math.PI * 2 - 1.8), t = -0.35 + v * (Math.PI / 2 + 0.35),
      e = Math.min(1, Math.min(u, 1 - u) * 9, v * 5), R = 0.195 + 0.045 * Math.sqrt(e) + 0.008 * Math.sin(v * 30);
      return [Math.sin(a) * Math.cos(t) * R, Math.sin(t) * R, Math.cos(a) * Math.cos(t) * R]; }, 26, 10));
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
      const a = 1.05 + i / 8 * (Math.PI * 2 - 2.1); b.at(Math.sin(a) * (0.205 + j * 0.01), 0.05 - j * 0.085,
      Math.cos(a) * (0.205 + j * 0.01), a, 0, Math.PI / 2, 1, () => b.lathe([[0, -0.055], [0.05, -0.05], [0.05, 0.05], [0, 0.055]], 8)); }
      break;
    case 'chef': b.at(0, 0.1, 0, 0, -0.06, 0.04, 1, () => {
      cloth(hex(0xfbf6ec)); // five soft puffs: this many corners cannot draw eight
      b.lathe([[0.2, 0], [0.206, 0.1], [0.266, 0.17], [0.258, 0.25], [0.16, 0.3], [0, 0.312]], 26, { flute: 0.04, fn: 5 }); }); break;
    case 'beret': b.at(0.02, 0.12, 0, 0, 0, -0.16, 1,
      () => { wool(c); b.lathe([[0.19, 0], [0.27, 0.035], [0.262, 0.075], [0.12, 0.115], [0, 0.12]], 24);
      b.at(0, 0.12, 0, () => b.cyl(0.012, 0.04, 6)); }); break;
  }
}

const DEF = { skin: null, hair: null, top: 'teal', bot: 'brown', face: 'calm', nose: 'button', style: 'short', stout: 1, scale: 1 };
/** Detail of each level, nearest first. A phone has two, and starts sooner. */
export const LOD = { high: [0.8, 0.4, 0.2], medium: [0.75, 0.38, 0.2], phone: [0.66, 0.22] };
/**
 * spec: `look` of data/roster.js. Returns the bones, and `item` for LodIndex (CONTRACTS 10.7).
 * Each list in item.lods has fixed places: body, hat, rain gear, then the four pieces of a face. dress() fills them in.
 */
export function makePerson(b, rig, spec, seed, levels = LOD.high) {
  const r = rng(seed * 7919 + 13), s = { ...DEF, ...spec }; s.skin ??= r.pick(SKIN); s.hair ??= r.pick(HAIR);
    s.nose = spec.nose ?? r.pick(['button', 'button', 'big', 'long']);
    s.style = spec.style ?? (s.skirt ? r.pick(['bun', 'bob', 'plaits', 'curls', 'topknot', 'long']) :
    r.pick(['short', 'short', 'curls', 'bald', 'short'])); s.sway = r() * 6;
  const P = { root: rig.add() }; P.body = rig.add(P.root); P.head = rig.add(P.body); P.aL = rig.add(P.body); P.eL = rig.add(P.aL);
    P.aR = rig.add(P.body); P.eR = rig.add(P.aR); P.lL = rig.add(P.root); P.lR = rig.add(P.root);
  if (s.umb) { P.um = rig.add(P.body); P.um.position.set(-0.14, 0.34, 0.2); P.um.scale.setScalar(1e-4); } else if (s.oil) {
    P.hood = rig.add(P.head); P.cloak = rig.add(P.body); P.hood.scale.setScalar(1e-4); P.cloak.scale.setScalar(1e-4); }
  P.root.scale.setScalar(s.scale); P.body.position.y = HIP; P.head.position.y = NECK; P.aL.position.set(0.168 * s.stout, 0.335, 0);
    P.aR.position.set(-0.168 * s.stout, 0.335, 0); P.eL.position.y = P.eR.position.y = -0.2; P.lL.position.set(0.086, HIP, 0);
    P.lR.position.set(-0.086, HIP, 0);
  P.head.scale.setScalar(s.scale < 0.85 ? 1.22 : 1.06); // children are mostly head
  // colours come from one row of random numbers and the grain from another, so every level is painted alike
  const keep = b.r, parts = round(b, () => levels.map((q, i) => {
    b.q = q; b.r = rng(seed * 31 + 7); return carve(b, P, s, rng(seed * 31 + 5), i === 0 && q > 0.7, q < 0.3, i === 0); })); b.r = keep;
    b.q = 1; b.bone = 0;
  Object.assign(P, { s, k: s.scale, parts, ph: r() * 20, v: Math.floor(r() * 5), hat: 1, wet: 0, face: 0 });
  P.item = { root: P.root, lods: parts.map((p) => [...p.body, ...p.hat, 0, 0, ...p.faces[0]]), hidden: true, changed: true }; return P;
}
/** Hat on or off, rain gear out or away, one of MOODS. Writes into the lists of the item; true if anything is different. */
export function dress(P, hat, wet, face) {
  if (P.hat === hat && P.wet === wet && P.face === face) return false; P.hat = hat; P.wet = wet; P.face = face;
  for (let i = 0; i < P.parts.length; i++) {
    const l = P.item.lods[i], p = P.parts[i], f = p.faces[Math.min(face, p.faces.length - 1)]; l[3] = hat ? p.hat[1] : 0; l[4] = p.wet[0];
      l[5] = wet ? p.wet[1] : 0;
    for (let k = 0; k < 8; k++) l[6 + k] = f[k]; }
  return P.item.changed = true;
}

// ---- how somebody moves, for good. Age, build and trade say most of it, chance the rest; nobody walks quite like anybody else
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
/**
 * tempo of small movements; stiff and give: speed and damping of the springs that carry one gesture into the next; stride, lift, waddle,
 * bounce, swing (arms), toe (feet turned out) for walking; stoop of the back; heft: how far the weight carries on when the feet stop.
 */
export function manner(look = {}, age = 35, trade = '', seed = 0) {
  const r = rng(seed * 977 + 5), stout = Math.max(0, (look.stout ?? 1) - 1), thin = Math.max(0, 1 - (look.stout ?? 1)),
    old = lim((age - 48) / 26, 0, 1), young = lim((30 - age) / 11, 0, 1), sea = trade === 'sailor' || trade === 'fisher' ? 1 : 0,
    proud = look.face === 'proud' ? 1 : 0;
  return { tempo: (1 - 0.2 * old + 0.12 * young) * r.r(0.87, 1.13), stiff: 13 * (1 - 0.14 * old + 0.1 * young - 0.3 * stout) * r.r(0.92,
    1.08),
    give: 0.6 - 0.1 * young + 0.16 * old - 0.2 * thin + r.r(-0.06, 0.06), stride: (1 - 0.2 * old + 0.04 * young) * r.r(0.92, 1.05),
    lift: (1 - 0.4 * old + 0.3 * young) * r.r(0.85, 1.2), waddle: (0.75 + 2 * stout + 0.75 * sea + 0.35 * old) * r.r(0.8, 1.2),
    bounce: (0.8 + 0.8 * young - 0.35 * old + stout) * r.r(0.8, 1.2), swing: (1 - 0.35 * old + 0.25 * young - 0.3 * proud) * r.r(0.8, 1.2),
    toe: 0.08 + 0.5 * stout + 0.1 * sea + r() * 0.1, stoop: 0.15 * old - 0.05 * proud - 0.18 * stout + r.r(-0.015, 0.03),
    heft: (0.8 + 1.1 * stout + 0.25 * young) * r.r(0.85, 1.15) };
}

// ---- gestures. Angles in radians: b body, h head, aL/aR upper arm, eL/eR forearm as [x, y, z]; y lift, dy seat height, hop: off the
// ground, feet and all; sx: weight on the left foot or the right.
// legs: 0 they stand and walk by themselves (cast.js), 1 seated on something, 2 seated on the ground. split: one foot before the other.
// A pose gets (o, q, p): o to fill in, q this person's own clock, p { v: habit 0..4, phase: 0..1 for what has a beginning and an end,
// side: 'L' 'R' 'B' or '', where the thing they hold is, n: a number of their own }. Nothing here makes garbage: it runs for everybody on
// every frame. Every number is a wish: springs in cast.js carry the limbs there, late, a little too far, and back. So a gesture may jump.
const S = Math.sin, M = Math.max; const pulse = (q, w, n = 3) => M(0, S(q * w)) ** n, ease = (t) => t * t * (3 - 2 * t);
const chance = (n) => { const s = S(n * 12.9898) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
/** People do not sway like reeds: they take up an attitude, keep it, and change it. -1..1, a new one each time q passes a whole number. */
export const beat = (q, n, go = 0.3) => { const i = Math.floor(q), f = (q - i) / go, z = chance(i + 1 + n); if (f >= 1) return z;
  const a = chance(i + n); return a + (z - a) * ease(f); };
/** From 0 to 1, first a little the wrong way: whoever is about to reach out draws back. */
const wind = (t) => (t >= 1 ? 1 : ease(t) - (t < 0.4 ? S(t / 0.4 * Math.PI) * 0.17 : 0));
export const at3 = (a, x, y, z) => { a[0] = x; a[1] = y; a[2] = z; };
export const gesture = () => ({ b: [0, 0, 0], h: [0, 0, 0], aL: [0, 0, 0], eL: [0, 0, 0], aR: [0, 0, 0], eR: [0, 0, 0], y: 0, dy: 0,
  legs: 0, split: 0, reach: 0, up: 0, hop: 0, sx: 0 });
const NOBODY = { v: 0, phase: 0, side: '', n: 0 };
export const rest = (o, q, p = NOBODY) => { const n = p.n ?? 0, w = beat(q * 0.16, n + 0.5, 0.16), l = q * 0.37 + n;
  at3(o.b, 0, beat(q * 0.19, n + 0.7, 0.2) * 0.1, -w * 0.05);
  at3(o.h, beat(l, n + 0.3, 0.16) * 0.1, beat(l, n + 0.1, 0.16) * 0.55, beat(q * 0.27, n + 0.9, 0.2) * 0.08);
  at3(o.aL, 0.05 - w * 0.05, 0, 0.16 + M(0, w) * 0.05); at3(o.eL, -0.3, 0, 0); at3(o.aR, 0.05 + w * 0.05, 0, -0.16 + Math.min(0, w) * 0.05);
  at3(o.eR, -0.3, 0, 0); o.y = S(q * 1.6) * 0.006; o.sx = w * 0.03; o.split = w > 0.45 ? 0.045 : w < -0.45 ? -0.045 : 0;
  o.dy = o.legs = o.reach = o.up = o.hop = 0; };
// both arms the same, mirrored
const arms = (o, ax, ay, az, ex, ey, ez) => { at3(o.aL, ax, ay, az); at3(o.eL, ex, ey, ez); at3(o.aR, ax, -ay, -az);
  at3(o.eR, ex, -ey, -ez); };
const LISTEN = [
  (o) => arms(o, -0.42, 0, 0.1, -0.75, 0, -0.75), // hands clasped
  (o) => { arms(o, -0.55, 0, 0.12, -0.95, 0, -1.15); o.aR[0] = -0.62; o.b[0] = -0.06; }, // arms folded
  // hand to chin
  (o) => { at3(o.aR, -0.75, 0, 0.12); at3(o.eR, -2.05, 0, 0.35); at3(o.aL, -0.5, 0, 0.1); at3(o.eL, -0.9, 0, -1.2); o.h[2] += 0.12; },
  (o) => arms(o, 0.1, 0, 0.72, -0.35, 0, -1.55), // hands on hips
  (o, q) => { arms(o, 0.35, 0, 0.12, -0.1, 0, -0.6); o.b[0] = 0.1 + S(q * 0.7) * 0.03; }, // hands behind back, leaning in
];
/** A blow: up slowly, a moment at the top, down at once, a bounce. 0 down .. 1 up */
const blow = (f) => (f < 0.5 ? ease(f * 2) * 1.05 : f < 0.62 ? 1.1 : f < 0.7 ? 1.1 - (f - 0.62) * 16 : f < 0.8 ? -0.18 + (f - 0.7) * 3.2 :
  0.14 - (f - 0.8) * 0.7);
export const POSES = {
  stand: () => {}, listen: (o, q, p) => { LISTEN[p.v](o, q); o.h[1] *= 0.4; const nod = pulse(q, 1.1, 6);
    o.h[0] += nod * (0.12 + 0.12 * S(q * 9)); },
  crier: (o, q) => { const ring = pulse(q, 0.5), l = beat(q * 0.45, 1.3, 0.25); at3(o.b, -0.08 - ring * 0.06, l * 0.2, 0);
    at3(o.h, -0.08 + S(q * 3.1) * 0.06, 0.1 + l * 0.4, S(q * 1.3) * 0.05); at3(o.aL, -0.75, 0.1, 0.16);
    at3(o.eL, -0.95, 0, -0.1); at3(o.aR, -0.55 - ring * 1.7, 0, -0.45 + S(q * 13) * 0.35 * ring); at3(o.eR, -0.9 + ring * 0.5, 0, 0);
    o.y = Math.abs(S(q * 3.1)) * 0.012; },
  // each beat is one remark: the hands take up a place with it, one a little after the other, and the head comes down on the word
  talk: (o, q, p) => { const n = p.n ?? 0, t = q * 1.45, a = beat(t, n + 2, 0.4), c = beat(t, n + 3, 0.4), d = beat(t - 0.22, n + 4, 0.4),
      e = beat(q * 0.36, n + 5, 0.3), f = t - Math.floor(t), word = f < 0.45 ? S(f / 0.45 * Math.PI) : 0;
    at3(o.b, 0.07 + a * 0.07, c * 0.16, -e * 0.07); o.h[0] = 0.13 * word - 0.05 - d * 0.05; o.h[2] = d * 0.12; o.sx = e * 0.03;
    at3(o.aR, -0.72 - 0.42 * a, 0, -0.26 + 0.16 * c); at3(o.eR, -1.1 + 0.55 * d, 0, -0.35 * M(0, c)); o.y += word * 0.008;
    if (e > 0.1) { at3(o.aL, -0.6 - 0.35 * d, 0, 0.26 + 0.14 * a); at3(o.eL, -1.05 + 0.4 * c, 0, 0.2); } else {
      at3(o.aL, -0.3, 0, 0.3); at3(o.eL, -1.15, 0, -0.5); } },
  // the finger is shaken two or three times, then held out
  point: (o, q, p) => { const j = beat(q * 0.5, p.n ?? 0, 0.1) > -0.2 ? M(0, S(q * 7.5)) : 0; at3(o.b, 0.12 + 0.05 * j, 0.15, 0);
    at3(o.h, 0.02 + j * 0.09, 0.05, 0); at3(o.aR, -1.55 + j * 0.3, 0.1, -0.05);
    at3(o.eR, -0.08 - j * 0.35, 0, 0); at3(o.aL, 0.1, 0, 0.72); at3(o.eL, -0.35, 0, -1.5); },
  shrug: (o, q) => { const k = 0.2 + 0.8 * lim(S(q * 1.1) * 2.2, 0, 1); at3(o.h, 0.06, 0, 0.2 * k);
    arms(o, -0.25, 0, 0.45 * k + 0.1, -1.3, 0, 0.75 * k); o.y = 0.03 * k; },
  // it comes in fits, with a breath in between
  laugh: (o, q, p) => { const fit = lim(S(q * 1.15) * 1.8 + 0.5, 0, 1), j = S(q * 11) * 0.055 * fit, up = p.v % 2 ? 1 : -0.7;
    at3(o.b, -0.05 - 0.13 * fit * up + j, 0, 0.03 + beat(q * 0.4, p.n ?? 0) * 0.06); at3(o.h, -0.05 - 0.24 * fit * up - j, 0, 0.05 * up);
    arms(o, -0.55 + j, 0, 0.12, -1.0 - j * 2, 0, -1.0); o.y = Math.abs(j) * 0.5; },
  whisper: (o, q, p) => { const e = p.v % 2 ? 1 : -1, l = beat(q * 0.6, p.n ?? 0, 0.2); at3(o.b, 0.12, e * 0.25, -e * 0.2);
    at3(o.h, 0.05 + S(q * 5) * 0.03, l > 0.55 ? -e * 0.7 : e * 0.55, -e * 0.12);
    at3(e > 0 ? o.aR : o.aL, -0.95, 0, 0); at3(e > 0 ? o.eR : o.eL, -2.0 + S(q * 4) * 0.04, 0, 0); },
  // down first, then up with both feet; not every time, and never two people together
  cheer: (o, q, p) => { const t = q * 1.25, f = t - Math.floor(t), up = chance(Math.floor(t) + (p.n ?? 0)) > -0.35 ? 1 : 0.15;
    if (f < 0.28) o.dy = -0.045 * S(f / 0.28 * Math.PI) * up; else if (f < 0.72) o.hop = 0.13 * S((f - 0.28) / 0.44 * Math.PI) * up;
    else o.dy = -0.03 * S((f - 0.72) / 0.28 * Math.PI) * up; o.b[0] = o.dy * -3; at3(o.h, -0.22 - o.hop, 0, S(q * 2.1) * 0.1);
    at3(o.aL, -2.6 + o.dy * 9, 0, 0.35 + S(q * 8) * 0.22); at3(o.eL, -0.3 + S(q * 8 + 1) * 0.2, 0, 0); at3(o.aR, -2.6 + o.dy * 9, 0,
      -0.35 - S(q * 7.3 + 1) * 0.22); at3(o.eR, -0.3 + S(q * 7.3) * 0.2, 0, 0); },
  wave: (o, q) => { const w = S(q * 7); at3(o.b, -0.03, 0, -0.08); at3(o.aL, -2.7, 0, 0.3 + w * 0.1); at3(o.eL, 0, 0, w * 0.5);
    o.h[0] = -0.15; o.h[2] = 0.1; o.sx = -0.02; },
  aghast: (o, q) => { const w = S(q * 13) * pulse(q, 0.9, 2); at3(o.b, -0.17, 0, w * 0.015); at3(o.h, -0.05, S(q * 5) * 0.08 + w * 0.05, 0);
    arms(o, -0.9, 0, 0.5, -2.15 + w * 0.06, 0, -0.35); o.split = -0.1; },
  hawk: (o, q, p) => { const h = lim(S(q * 0.8) * 2, 0, 1), l = beat(q * 0.45, p.n ?? 0, 0.25); at3(o.aL, -0.5 - h * 1.7, 0, 0.3);
    at3(o.eL, -0.7 + h * 0.4, 0, S(q * 6) * 0.35 * h); at3(o.aR, -0.7 - 0.15 * l, 0, -0.1); at3(o.eR, -0.8, 0, 0.3);
    at3(o.h, -0.1 * h + S(q * 6) * 0.03 * h, l * 0.55, 0.05 * l); at3(o.b, 0.08 - 0.1 * h, l * 0.2, -l * 0.05); o.sx = l * 0.03;
    o.y += h * 0.01; },
  sit: (o, q, p) => { const n = p.n ?? 0, d = lim(S(q * 0.55) * 4 - 2.4, 0, 1), l = beat(q * 0.3, n, 0.2); o.legs = 1; o.dy = -0.02;
    o.split = 0;
    at3(o.b, 0.1 - d * 0.2 + 0.05 * beat(q * 0.21, n + 1), l * 0.12, beat(q * 0.17, n + 2) * 0.08);
    o.h[0] = -d * 0.3 + o.h[0] * 0.8; o.sx = 0; at3(o.aR, -0.55 - d * 0.35, 0, -0.1); at3(o.eR, -1.1 - d * 0.9, 0, 0.25 * d);
    at3(o.aL, -0.75 - 0.06 * l, 0, 0.1); at3(o.eL, -0.85, 0, -0.4); },
  // a long pull and a short way back, the whole body behind it
  sweep: (o, q) => { const t = q * 2.2, w = S(t + 0.55 * S(t)); at3(o.b, 0.2 + 0.05 * w, w * 0.38, w * 0.04); at3(o.h, 0.2, -w * 0.25, 0);
    at3(o.aR, -0.55 + w * 0.26, 0, 0); at3(o.eR, -0.7 - w * 0.1, 0, 0.4); at3(o.aL, -0.75 + w * 0.26, 0, -0.1); at3(o.eL, -0.8, 0, -0.7);
    o.sx = w * 0.03; o.split = 0.06; },
  // now and then something bites, or seems to
  fish: (o, q, p) => { const k = beat(q * 0.35, p.n ?? 0, 0.05) > 0.5 ? pulse(q, 3.4, 2) : 0; o.b[0] = 0.04 - 0.16 * k;
    at3(o.aR, -0.6 + S(q * 0.8) * 0.06 - 0.45 * k, 0, 0); at3(o.eR, -0.75 - 0.3 * k, 0, 0.1); at3(o.aL, -0.6 - 0.3 * k, 0, 0);
    at3(o.eL, -0.8, 0, -0.5); o.h[0] = 0.12; o.h[1] *= 0.4; },
  // patience: weight from one foot to the other, a look past whoever is in front, a sigh
  queue: (o, q, p) => { const n = p.n ?? 0, c = beat(q * 0.23, n + 6, 0.2), peer = c > 0.35 ? 1 : c < -0.6 ? -1 : 0, sigh = pulse(q,
    0.31, 8);
    at3(o.b, -0.05 * sigh, 0.1 * peer, -0.16 * peer + o.b[2]); o.h[0] += 0.1 * sigh; if (peer) { o.h[1] *= 0.3; o.h[2] = 0.1 * peer; }
    o.y += 0.014 * sigh;
    if (p.side === 'L') { at3(o.aL, -1.35 + S(q * 1.2) * 0.05, 0, 0.35); at3(o.eL, -0.55, 0, 0); }
    if (p.v > 2 && p.side !== 'R') { at3(o.aR, 0.1, 0, -0.72); at3(o.eR, -0.35, 0, 1.5); } },
  hammer: (o, q) => { const t = q * 0.72, k = blow(t - Math.floor(t)); at3(o.b, 0.3 - 0.14 * k, -0.1 * k, 0);
    at3(o.h, 0.15 + 0.06 * k, 0, 0);
    at3(o.aR, -0.7 - k * 1.25, 0, -0.1); at3(o.eR, -0.7 - k * 0.7, 0, 0); at3(o.aL, -0.9, 0, 0.1); at3(o.eL, -0.5, 0, -0.3);
      o.split = 0.07; },
  sneak: (o, q, p) => { const l = beat(q * 0.8, p.n ?? 0, 0.16); at3(o.b, 0.38, l * 0.15, 0); at3(o.h, -0.28, l * 0.95, 0);
    arms(o, -0.75, 0, 0.1, -1.35, 0, -0.2); },
  // ---- new in the game. New ones go at the end: a pose is known by its number
  handover: (o, q, p) => { const k = wind(Math.min(1, p.phase * 2.2)), n = S(M(0, p.phase - 0.45) * 5.7); at3(o.b, 0.05 + 0.19 * k, 0, 0);
    at3(o.h, -0.05 + 0.14 * n, 0, 0.04); arms(o, -0.55 - 0.65 * k, 0, 0.02, -0.75 + 0.35 * k, 0, -0.14); o.reach = 0.17 * k;
    o.split = 0.05 * k; },
  carry: (o, q) => { o.b[0] = -0.06; at3(o.h, 0.02, S(q * 0.5) * 0.18, 0); o.b[1] = o.b[2] = o.split = 0; },
  run: (o) => { at3(o.b, 0.2, 0, 0); at3(o.h, -0.1, 0, 0); arms(o, 0.05, 0, 0.16, -1.35, 0, 0); },
  crouch: (o, q, p) => { const g = lim(S(q * 0.9) * 2.4, 0, 1), l = beat(q * 0.5, p.n ?? 0, 0.25); o.split = 0.2; o.dy = -0.03 - 0.015 * g;
    at3(o.b, 0.72 + 0.12 * g, l * 0.22, 0); at3(o.h, -0.35, l * 0.4, 0); at3(o.aL, -1.15 - 0.4 * g, 0, 0.12 + l * 0.1);
      at3(o.eL, -0.3, 0, -0.1);
    at3(o.aR, -1.0 + 0.15 * g, 0, -0.16); at3(o.eR, -0.45, 0, 0.1); },
  // a throw: the arm back, then out wide
  feed: (o, q) => { const t = q * 2.1, w = S(t + 0.6 * S(t)), g = 0.5 + 0.5 * w; o.split = 0.1; at3(o.b, 0.34 + 0.06 * w, w * 0.2, 0);
    at3(o.h, 0.12, w * 0.24, 0.06); at3(o.aL, -0.7 - 0.45 * g, 0, 0.1 + 0.5 * w); at3(o.eL, -0.65 + 0.5 * g, 0, 0);
      at3(o.aR, -0.35, 0, -0.3);
    at3(o.eR, -0.9, 0, 0); },
  open: (o, q, p) => { const k = wind(Math.min(1, p.phase * 1.4)); o.split = 0.07; at3(o.b, 0.16 - 0.16 * k, 0.4 - 0.75 * k, 0);
    at3(o.h, 0.18, -0.1 + 0.3 * k, 0.05); at3(o.aL, -1.25, 0, -0.1 + 1.15 * k); at3(o.eL, -0.25, 0, 0.1); },
  holdup: (o, q, p) => { const k = wind(Math.min(1, p.phase * 1.8)), w = S(q * 3.2) * 0.07 * k; at3(o.b, -0.1 * k, w * 0.6, 0);
    at3(o.h, -0.14 * k, 0, 0.05);
    if (p.side === 'B') { arms(o, -0.62 - 1.35 * k + w, 0, 0.06, -0.85 + 0.45 * k, 0, -0.12); o.up = 0.4 * k; } else if (p.side === 'R') {
      at3(o.aR, -0.4 - 1.9 * k + w, 0, -0.12); at3(o.eR, -0.6 + 0.25 * k, 0, 0); } else {
      at3(o.aL, -0.4 - 1.9 * k + w, 0, 0.12); at3(o.eL, -0.6 + 0.25 * k, 0, 0); } },
  // strokes down, dabs in the pot, and the head back to look at it
  paint: (o, q, p) => { const t = q * 2.6, w = S(t + 0.5 * S(t)), l = beat(q * 0.4, p.n ?? 0, 0.2), far = l > 0.3 ? 1 : 0;
    at3(o.b, 0.05 - 0.1 * far, w * 0.1 * (1 - far), 0); at3(o.h, -0.12, w * 0.1, 0.2 * far);
    at3(o.aR, -1.75 + w * 0.26 * (1 - far) + 0.4 * far, 0, -0.1 + l * 0.28); at3(o.eR, -0.35 - 0.5 * far, 0, 0); at3(o.aL, -0.35, 0, 0.22);
    at3(o.eL, -0.95, 0, 0); },
  push: (o, q) => { at3(o.b, 0.14, 0, 0); at3(o.h, -0.06, S(q * 0.5) * 0.2, 0); arms(o, -0.62, 0, 0.06, -0.75, 0, -0.12); o.split = 0; },
  // the pull is quick, the way forward slow
  row: (o, q) => { const t = q * 1.9, w = S(t + 0.5 * Math.cos(t)); o.legs = 1; o.dy = -0.05; at3(o.b, 0.12 - w * 0.3, 0, 0);
    at3(o.h, 0.02 + w * 0.1, S(q * 0.6) * 0.5, 0); arms(o, -1.0 - w * 0.12, 0, 0.12, -0.75 - w * 0.6, 0, -0.1); },
  shove: (o, q) => { const t = q * 0.85, f = t - Math.floor(t), k = f < 0.3 ? -0.3 * S(f / 0.3 * Math.PI) : f < 0.55 ? 1 : M(0,
    1 - (f - 0.55) * 4);
    o.split = 0.12; at3(o.b, 0.12 + 0.28 * k, 0, 0); at3(o.h, 0.1 - 0.1 * k, 0, S(q * 5) * 0.08);
    arms(o, -0.9 - 0.45 * k, 0, 0.14, -1.35 + 1.15 * k, 0, 0); },
};
