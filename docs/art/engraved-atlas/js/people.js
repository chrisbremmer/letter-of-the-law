// Townsfolk. Each type of person is one instanced mesh with twelve rigid joints; poses are worked out
// on the processor and handed to the graphics card as a small texture, so 200 people cost ten draw calls.
import * as THREE from 'three';
import { Geo, M, rng, lerp, clamp, noise2 } from './geo.js';
import * as T from './terrain.js';

const PEL = 0, TOR = 1, HEAD = 2, UAL = 3, FAL = 4, UAR = 5, FAR = 6, THL = 7, SHL = 8, THR = 9, SHR = 10, PROP = 11;
export const BONES = 12;
const W = '#ffffff', S = (v) => [v * 255, v * 255, v * 255];
// Tint slots, chosen per person.
const FIX = 0, MAIN = 1, SEC = 2, SKIN = 3, HAIR = 4, THIRD = 5;

function part(g, bone, slot) { g.next(); g.curBone = bone; g.angle = slot; return g; }
function limb(g, x, y0, y1, r0, r1, bulge = 0, z = 0) { const n = 4, rr = []; for (let i = 0; i <= n; i++) { const t = i / n; rr.push({ y: lerp(y0, y1, t), rx: lerp(r0, r1, t) + bulge * Math.sin(Math.PI * t), cx: x, cz: z }); } return rr; }
function head(g, o = {}) {
  const { female = false, beard = false } = o;
  part(g, HEAD, SKIN).loft([{ y: 1.42, rx: .055, cz: -.01 }, { y: 1.53, rx: .052, cz: 0 }], 9, S(.94), M.PLAIN);
  part(g, HEAD, SKIN).loft([[1.5, .03, .03, .035], [1.52, .062, .066, .025], [1.56, .086, .094, .012], [1.62, .1, .108, .004], [1.68, .105, .112, 0], [1.74, .1, .108, -.006], [1.79, .078, .086, -.012], [1.825, .038, .044, -.014]].map(([y, rx, rz, cz]) => ({ y, rx, rz, cz })), 14, W, M.PLAIN);
  g.id = (g.id + 1) % 239; g.blob(0, 1.632, .118, .02, .034, .03, S(.93), M.PLAIN, 0, 7); g.blob(0, 1.62, .134, .021, .017, .018, S(.88), M.PLAIN, 0, 6);
  for (const s of [-1, 1]) g.blob(s * .106, 1.64, -.005, .018, .034, .026, S(.9), M.PLAIN, 0, 6);
  part(g, HEAD, FIX); for (const s of [-1, 1]) { g.blob(s * .04, 1.668, .1, .012, .016, .01, '#2b211c', M.INK, 0, 6); g.push().at(s * .042, 1.702, .102).rot('z', -s * .15); g.box(0, 0, 0, .042, .009, .012, '#4b382c', M.INK); g.pop(); }
  g.next(); g.box(0, 1.573, .1, female ? .034 : .044, .008, .012, female ? '#a8483c' : '#7a4a3c', M.INK);
  if (beard) { part(g, HEAD, HAIR).blob(0, 1.545, .052, .088, .075, .075, W, M.THATCH, .25, 10, 3); }
}
function hair(g, style) {
  const p = part(g, HEAD, HAIR);
  p.loft([[1.56, .088, .07, -.05], [1.64, .114, .1, -.034], [1.72, .116, .112, -.018], [1.79, .092, .098, -.014], [1.84, .045, .05, -.012]].map(([y, rx, rz, cz]) => ({ y, rx, rz, cz })), 12, W, M.THATCH, { a0: Math.PI * .5 + .95, a1: Math.PI * 2.5 - .95 });
  p.loft([[1.755, .106, .112, -.004], [1.8, .088, .094, -.01], [1.84, .045, .05, -.012]].map(([y, rx, rz, cz]) => ({ y, rx, rz, cz })), 12, W, M.THATCH);
  if (style === 'queue') { g.next(); g.blob(0, 1.5, -.115, .035, .1, .035, W, M.THATCH, .2, 7, 2); part(g, HEAD, FIX).box(0, 1.555, -.14, .09, .035, .03, '#33302f', M.PLAIN); }
  if (style === 'wig') { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.next(); g.blob(s * .118, 1.7 - i * .062, -.01 - i * .008, .036, .034, .06, W, M.PLAIN, .1, 7, i); } }
  if (style === 'bun') { g.next(); g.blob(0, 1.74, -.13, .06, .06, .055, W, M.THATCH, .2, 8, 5); }
  if (style === 'long') { g.next(); g.blob(0, 1.52, -.08, .1, .16, .06, W, M.THATCH, .2, 9, 6); }
}
function tricorn(g, slot, fixed) {
  part(g, HEAD, slot); const c = fixed ?? S(.8); g.loft([{ y: 1.765, rx: .12, rz: .128 }, { y: 1.85, rx: .112, rz: .118 }, { y: 1.9, rx: .07, rz: .075 }], 12, c, M.PLAIN);
  g.next(); g.sheet((s, t) => { const a = s * 6.2832, k = Math.cos(3 * (a - Math.PI / 2)); const r = lerp(.105, .225 + .055 * k, t); return [Math.cos(a) * r, 1.775 + Math.pow(t, 1.4) * (.075 - .085 * k), Math.sin(a) * r]; }, 24, 3, c, M.PLAIN, 1.2, .2);
  part(g, HEAD, FIX); let q = null; for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832, k = Math.cos(3 * (a - Math.PI / 2)), r = .225 + .055 * k, p = [Math.cos(a) * r, 1.777 + .075 - .085 * k, Math.sin(a) * r]; if (q) g.bar(q, p, .009, .009, '#e2b758', M.PLAIN, 4); q = p; }
}
function wideHat(g, col, r, slot = FIX) { part(g, HEAD, slot).loft([{ y: 1.76, rx: .12, rz: .126 }, { y: 1.87, rx: .1, rz: .105 }, { y: 1.89, rx: .05 }], 12, col, M.THATCH); g.next(); g.sheet((s, t) => { const a = s * 6.2832, q = lerp(.1, r, t); return [Math.cos(a) * q, 1.785 - t * .035 + .02 * t * Math.sin(a * 2 + 1), Math.sin(a) * q]; }, 20, 2, col, M.THATCH, 1.3, .2); part(g, HEAD, MAIN).loft([{ y: 1.785, rx: .125, rz: .131 }, { y: 1.815, rx: .118, rz: .124 }], 12, W, M.PLAIN, { capTop: false, capBottom: false }); }
function mobcap(g) { part(g, HEAD, FIX).blob(0, 1.775, -.035, .135, .105, .135, '#fbf4e3', M.CLOTH, .12, 12, 2); g.next(); g.sheet((s, t) => { const a = s * 6.2832, q = .128 + t * .035 + .009 * Math.sin(a * 11) * t; return [Math.cos(a) * q, 1.742 + t * .012 + (Math.sin(a) > 0 ? .03 * Math.sin(a) : .05 * Math.sin(a)), Math.sin(a) * q - .012]; }, 40, 1, '#fffaf0', M.CLOTH, 1, .05); }
function flatcap(g) { part(g, HEAD, SEC).blob(.012, 1.8, -.012, .132, .055, .138, S(.8), M.CLOTH, .15, 11, 2); g.next(); g.push().move(0, 1.772, .1).rot('x', .22); g.box(0, 0, 0, .15, .016, .1, S(.7), M.PLAIN); g.pop(); }
function legs(g, o = {}) {
  const { breeches = true, tall = false } = o;
  for (const [s, th, sh] of [[-1, THR, SHR], [1, THL, SHL]]) {
    part(g, th, breeches ? SEC : THIRD).loft(limb(g, s * .1, .47, .95, .078, .102, .012), 9, S(.92), M.CLOTH);
    part(g, sh, breeches ? FIX : THIRD).loft(limb(g, s * .1, .1, .5, breeches ? .046 : .082, breeches ? .062 : .08, breeches ? .014 : 0, -.006), 9, breeches ? '#f3ead4' : S(.9), breeches ? M.PLAIN : M.CLOTH);
    if (breeches) { part(g, sh, SEC).loft([{ y: .44, rx: .078, cx: s * .1 }, { y: .52, rx: .086, cx: s * .1 }], 9, S(.8), M.CLOTH); }
    part(g, sh, FIX).loft([{ y: 0, rx: .056, rz: .125, cx: s * .1, cz: .05 }, { y: .045, rx: .058, rz: .128, cx: s * .1, cz: .05 }, { y: .085, rx: .05, rz: .09, cx: s * .1, cz: .02 }, { y: .13, rx: .048, rz: .055, cx: s * .1, cz: -.005 }], 10, '#3b2f29', M.PLAIN);
    if (breeches) { g.next(); g.box(s * .1, .075, .105, .05, .035, .02, '#e2b758', M.PLAIN); }
  }
}
function arms(g, sleeve, o = {}) {
  const { cuff = null, bare = false, slot = MAIN, puff = 0 } = o;
  for (const [s, u, f] of [[-1, UAR, FAR], [1, UAL, FAL]]) {
    part(g, u, slot).loft([{ y: 1.1, rx: .052, cx: s * .203 }, { y: 1.2, rx: .055 + puff, cx: s * .202 }, { y: 1.33, rx: .06 + puff, cx: s * .195 }, { y: 1.42, rx: .053, cx: s * .178 }, { y: 1.46, rx: .02, cx: s * .162 }], 9, sleeve, M.CLOTH);
    part(g, f, bare ? SKIN : slot).loft(limb(g, s * .205, .88, 1.13, .042, .055, .006), 9, bare ? S(.96) : sleeve, bare ? M.PLAIN : M.CLOTH);
    if (cuff) { part(g, f, cuff.slot).loft([{ y: .885, rx: .06, cx: s * .205 }, { y: .99, rx: .075, cx: s * .205 }], 9, cuff.col, M.PLAIN); part(g, f, FIX).loft([{ y: .855, rx: .046, cx: s * .205 }, { y: .895, rx: .038, cx: s * .205 }], 8, '#fbf4e3', M.CLOTH); }
    if (bare) part(g, u, slot).loft([{ y: 1.09, rx: .068, cx: s * .205 }, { y: 1.14, rx: .07, cx: s * .205 }], 9, S(.88), M.CLOTH);
    part(g, f, SKIN).blob(s * .203, .825, .008, .03, .056, .042, S(.97), M.PLAIN, .05, 8); g.blob(s * .18, .845, .038, .014, .034, .016, S(.95), M.PLAIN, 0, 6);
  }
}
const ring = (a) => a.map(([y, rx, rz, cz = 0]) => ({ y, rx, rz, cz, p: 2.3 }));
function coat(g, len, o = {}) {
  part(g, TOR, SEC).loft(ring([[.92, .15, .115], [1.08, .155, .122, .008], [1.25, .165, .125, .008], [1.38, .15, .105]]), 14, S(1), M.CLOTH); g.next(); for (let i = 0; i < 5; i++) g.blob(0, .98 + i * .085, .135, .013, .013, .008, '#e2b758', M.PLAIN, 0, 5);
  part(g, TOR, MAIN).loft(ring([[.9, .168, .128], [1.02, .166, .13], [1.2, .182, .137], [1.34, .188, .13], [1.43, .15, .1], [1.475, .075, .065]]), 18, W, M.CLOTH, { a0: Math.PI / 2 + .42, a1: Math.PI * 2.5 - .42 });
  const g0 = Math.PI / 2 + .3, g1 = Math.PI * 2.5 - .3; part(g, PEL, MAIN); g.loft([{ y: len, rx: .275, rz: .25, w: .05, n: 7, cz: -.03 }, { y: lerp(len, .95, .5), rx: .225, rz: .195, w: .035, n: 7, cz: -.02 }, { y: .84, rx: .182, rz: .15 }, { y: .96, rx: .166, rz: .128 }], 26, W, M.CLOTH, { a0: g0, a1: g1 }); g.loft([{ y: len + .005, rx: .268, rz: .243, w: .05, n: 7, cz: -.03 }, { y: .84, rx: .178, rz: .146 }], 26, S(.7), M.CLOTH, { a0: g0, a1: g1, inside: true });
  for (const s of [-1, 1]) { g.next(); g.push().at(s * .205, .78, .07, s * 1.05); g.box(0, 0, 0, .12, .055, .02, S(.86), M.PLAIN); g.pop(); }
  part(g, TOR, FIX).blob(0, 1.44, .1, .055, .05, .035, '#fbf4e3', M.CLOTH, .3, 8, 3); g.next(); g.blob(0, 1.375, .128, .038, .07, .02, '#fffaf0', M.CLOTH, .3, 8, 4);
  part(g, TOR, o.collar ?? SEC).loft([{ y: 1.42, rx: .11, rz: .09, cz: -.012 }, { y: 1.5, rx: .085, rz: .078, cz: -.02 }], 14, S(.85), M.PLAIN, { a0: g0 + .25, a1: g1 - .25 });
}
function dress(g, o = {}) {
  part(g, TOR, MAIN).loft(ring([[.95, .125, .1], [1.05, .118, .095], [1.18, .14, .118, .012], [1.29, .158, .13, .02], [1.38, .15, .105, .006], [1.44, .09, .07]]), 16, W, M.CLOTH); part(g, TOR, SKIN).loft([{ y: 1.38, rx: .085, rz: .07, cz: .035 }, { y: 1.45, rx: .06, rz: .055, cz: .01 }], 10, W, M.PLAIN);
  part(g, PEL, o.skirt ?? SEC).loft([{ y: .03, rx: .37, rz: .36, w: .045, n: 11, cz: -.02 }, { y: .3, rx: .33, rz: .32, w: .045, n: 11, cz: -.02 }, { y: .62, rx: .262, rz: .25, w: .035, n: 11, cz: -.015 }, { y: .88, rx: .185, rz: .165, w: .02, n: 11, cz: -.01 }, { y: .99, rx: .122, rz: .1 }], 30, W, M.CLOTH, { capBottom: true });
  if (o.over) part(g, PEL, MAIN).loft([{ y: .42, rx: .325, rz: .315, w: .05, n: 9, cz: -.035 }, { y: .7, rx: .262, rz: .24, w: .04, n: 9, cz: -.03 }, { y: .9, rx: .19, rz: .165, cz: -.01 }, { y: 1, rx: .126, rz: .104 }], 28, W, M.CLOTH, { a0: Math.PI / 2 + .75, a1: Math.PI * 2.5 - .75 });
  if (o.apron) { part(g, PEL, FIX).loft([{ y: .2, rx: .352, rz: .345, w: .02, n: 13, cz: -.01 }, { y: .6, rx: .278, rz: .268, w: .02, n: 13, cz: -.008 }, { y: .88, rx: .196, rz: .176 }, { y: .99, rx: .13, rz: .108 }], 14, '#fbf4e3', M.CLOTH, { a0: Math.PI / 2 - .72, a1: Math.PI / 2 + .72 }); g.next(); g.loft([{ y: .955, rx: .137, rz: .114 }, { y: .995, rx: .134, rz: .111 }], 14, '#f3e7cc', M.PLAIN, { capTop: false, capBottom: false }); }
  if (o.shawl) { part(g, TOR, THIRD).loft([{ y: 1.12, rx: .2, rz: .16, cz: -.02, w: .03, n: 6 }, { y: 1.3, rx: .212, rz: .155, cz: -.01 }, { y: 1.42, rx: .14, rz: .11, cz: -.01 }, { y: 1.49, rx: .075, rz: .07, cz: -.02 }], 18, W, M.CLOTH, { a0: Math.PI / 2 + .3, a1: Math.PI * 2.5 - .3 }); g.next(); g.blob(0, 1.27, .15, .045, .04, .03, W, M.CLOTH, .3, 7); }
  for (const [s, b] of [[-1, SHR], [1, SHL]]) part(g, b, FIX).loft([{ y: 0, rx: .046, rz: .11, cx: s * .08, cz: .06 }, { y: .07, rx: .04, rz: .07, cx: s * .08, cz: .03 }], 8, '#4b382c');
}
function shirt(g, o = {}) {
  part(g, TOR, o.stripe ? SEC : FIX).loft(ring([[.9, .155, .12], [1.05, .158, .125], [1.22, .175, .13], [1.35, .178, .122], [1.43, .13, .09], [1.47, .07, .06]]), 16, o.stripe ? W : '#f6ecd6', o.stripe ? M.STRIPE : M.CLOTH);
  if (o.vest) part(g, TOR, MAIN).loft(ring([[.86, .172, .137], [1.05, .168, .134], [1.22, .184, .139], [1.35, .18, .128], [1.44, .125, .09]]), 16, W, M.CLOTH, { a0: Math.PI / 2 + .3, a1: Math.PI * 2.5 - .3 });
  part(g, PEL, FIX).loft([{ y: .87, rx: .163, rz: .13 }, { y: .92, rx: .163, rz: .13 }], 14, '#4b382c'); g.next(); g.box(0, .87, .13, .05, .05, .015, '#e2b758'); part(g, PEL, o.trousers ?? SEC).loft([{ y: .8, rx: .165, rz: .13 }, { y: .88, rx: .158, rz: .124 }], 14, S(.92), M.CLOTH);
  if (o.scarf) { part(g, TOR, THIRD).blob(0, 1.45, .03, .1, .04, .085, W, M.CLOTH, .2, 10); g.next(); g.blob(0, 1.39, .115, .03, .06, .02, W, M.CLOTH, .2, 7); }
  if (o.apron) part(g, PEL, FIX).loft([{ y: .42, rx: .2, rz: .19 }, { y: .75, rx: .18, rz: .16 }, { y: .98, rx: .165, rz: .137 }], 12, '#c9a878', M.CLOTH, { a0: Math.PI / 2 - .9, a1: Math.PI / 2 + .9 });
}

const TYPES = {
  gent(g) { legs(g); coat(g, .5); arms(g, W, { cuff: { slot: SEC, col: S(.92) } }); head(g); hair(g, 'queue'); tricorn(g, FIX, '#4a3d38'); part(g, FAR, FIX).bar([-.205, .02, .03], [-.205, .9, .03], .012, .015, '#6b4a34', M.WOOD, 6); g.blob(-.205, .91, .03, .026, .026, .026, '#e2b758', M.PLAIN, 0, 6); },
  lady(g) { dress(g, { over: true, shawl: true }); arms(g, W, { cuff: { slot: FIX, col: '#fbf4e3' } }); head(g, { female: true }); hair(g, 'bun'); wideHat(g, '#ead29a', .24); },
  maid(g) { dress(g, { apron: true }); arms(g, W, { bare: true, puff: .003 }); head(g, { female: true }); hair(g, 'long'); mobcap(g); part(g, FAL, FIX); g.push().move(.205, .53, .05); g.loft([{ y: 0, rx: .13, rz: .1 }, { y: .14, rx: .18, rz: .135 }, { y: .16, rx: .19, rz: .142 }], 12, '#c79c5c', M.THATCH); let q = null; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI, p = [0, .14 + Math.sin(a) * .22, Math.cos(a) * .13]; if (q) g.bar(q, p, .012, .012, '#a87c44', M.THATCH, 4); q = p; } for (let i = 0; i < 6; i++) { g.next(); g.blob(Math.cos(i * 2.4) * .09, .17, Math.sin(i * 2.4) * .06, .05, .045, .05, i % 2 ? '#cf5a3e' : '#96a94c', M.PLAIN, .05, 6); } g.pop(); },
  goodwife(g) { dress(g, { apron: true, shawl: true }); arms(g, W, {}); head(g, { female: true }); hair(g, 'bun'); mobcap(g); },
  worker(g) { legs(g); shirt(g, { vest: true, scarf: true }); arms(g, '#f6ecd6', { slot: FIX, bare: true, puff: .003 }); head(g, {}); hair(g, 'short'); flatcap(g); },
  porter(g) { legs(g); shirt(g, { vest: true }); arms(g, '#f6ecd6', { slot: FIX, bare: true, puff: .003 }); head(g, { beard: true }); hair(g, 'short'); flatcap(g); part(g, TOR, FIX); g.push().move(-.2, 1.6, -.03).rot('y', .15).rot('x', Math.PI / 2); g.blob(0, 0, 0, .15, .36, .17, '#e0ca9c', M.CLOTH, .28, 12, 3); g.pop(); },
  sailor(g) { legs(g, { breeches: false }); shirt(g, { stripe: true, scarf: true, trousers: THIRD }); part(g, TOR, MAIN).loft(ring([[.94, .182, .142], [1.2, .19, .145], [1.35, .188, .132], [1.44, .13, .095]]), 16, W, M.CLOTH, { a0: Math.PI / 2 + .55, a1: Math.PI * 2.5 - .55 }); arms(g, W, {}); head(g, { beard: true }); hair(g, 'queue'); part(g, HEAD, FIX).loft([{ y: 1.775, rx: .17 }, { y: 1.79, rx: .172 }, { y: 1.795, rx: .118 }, { y: 1.88, rx: .112 }, { y: 1.89, rx: .09 }], 14, '#3b3634', M.PLAIN); },
  sweeper(g) { legs(g); shirt(g, { vest: true, apron: true }); arms(g, '#f6ecd6', { slot: FIX, bare: true, puff: .003 }); head(g, { beard: true }); hair(g, 'short'); wideHat(g, '#c9a45e', .22); part(g, PROP, FIX).bar([0, .1, 0], [0, 1.55, 0], .014, .014, '#a87c44', M.WOOD, 6); g.next(); g.loft([{ y: -.08, rx: .16, rz: .07 }, { y: .1, rx: .08, rz: .05 }, { y: .2, rx: .03 }], 9, '#d8b25f', M.THATCH); },
  crier(g) { legs(g); coat(g, .42); arms(g, W, { cuff: { slot: FIX, col: '#e2b758' } }); head(g); hair(g, 'wig'); tricorn(g, FIX, '#3d3331'); part(g, TOR, FIX); g.push().rot('z', .5); g.box(.62, 1.0, .14, .07, .5, .012, '#e2b758', M.PLAIN); g.pop(); part(g, PROP, FIX).sheet((s, t) => [(s - .5) * .4, (t - .5) * .58, .06 * Math.pow(2 * t - 1, 2)], 2, 8, '#fdf5de', M.PLAIN, .4, .58); g.next(); for (const y of [-.3, .3]) { g.push().move(-.23, y, .06).rot('z', -Math.PI / 2); g.cyl(0, 0, 0, .026, .026, .46, 8, '#a87447', M.WOOD); g.pop(); } g.next(); for (let i = 0; i < 9; i++) g.box(0, .2 - i * .045, -.012, i % 4 === 3 ? .18 : .31, .009, .003, '#4b382c', M.INK); g.next(); g.blob(.1, -.21, .0, .035, .035, .014, '#b7362c', M.PLAIN, .2, 8); },
  boy(g) { legs(g); shirt(g, { vest: true }); arms(g, '#f6ecd6', { slot: FIX, bare: true }); head(g, { female: true }); hair(g, 'short'); flatcap(g); },
  girl(g) { dress(g, { apron: true }); arms(g, W, { bare: true, puff: .006 }); head(g, { female: true }); hair(g, 'long'); mobcap(g); },
};

export function statue(g) { // the founder, in bronze gone green
  const a = g.col.length; legs(g); coat(g, .5); arms(g, W, { cuff: { slot: SEC, col: S(.92) } }); head(g); hair(g, 'wig'); tricorn(g, FIX, '#cccccc'); for (let i = a; i < g.col.length; i += 4) { const l = Math.max(.72, (g.col[i] * .3 + g.col[i + 1] * .5 + g.col[i + 2] * .2) / 255); g.col[i] = 140 * l; g.col[i + 1] = 176 * l; g.col[i + 2] = 156 * l; g.col[i + 3] = M.PLAIN; } g.curBone = 0; g.angle = 0;
}
const SKINS = ['#f2cda9', '#ebc09a', '#e3b088', '#c98f66', '#a56d49', '#f5d6b8'], HAIRS = ['#5b4030', '#3a2d28', '#8a5a34', '#b98a4c', '#a8a094', '#7a4a30'], MAINS = ['#a8433a', '#4f7683', '#6f8553', '#7f6478', '#c08a3a', '#53688a', '#8a5a44', '#3f6f6a', '#c4694a'], SECS = ['#dcc692', '#c9a878', '#7d8f97', '#b9845c', '#e6d8b6', '#94805f', '#a86a58', '#8f9a68'], THIRDS = ['#c4553f', '#5d8a92', '#dfae49', '#7f9a62', '#e8dcc0', '#53688a'];
const J = { [TOR]: [0, .95, 0, PEL], [HEAD]: [0, 1.48, 0, TOR], [UAL]: [.19, 1.42, 0, TOR], [FAL]: [.205, 1.12, 0, UAL], [UAR]: [-.19, 1.42, 0, TOR], [FAR]: [-.205, 1.12, 0, UAR], [THL]: [.1, .92, 0, PEL], [SHL]: [.1, .5, 0, THL], [THR]: [-.1, .92, 0, PEL], [SHR]: [-.1, .5, 0, THR] };

export function buildPeople(town) {
  const r = rng(21), people = [], add = (type, o) => people.push({ type, seed: r() * 100, h: r.range(.95, 1.06), main: r.pick(MAINS), sec: r.pick(SECS), skin: r.pick(SKINS), hair: r.pick(HAIRS), third: r.pick(THIRDS), ...o });
  const my = T.MARKET.y, face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z), mz = T.MARKET.z + 10, cr = [4.3, -11.45 + mz];
  add('crier', { x: cr[0], z: cr[1], y: my + .52, ry: .15, pose: 'read', main: '#b23a30', sec: '#efe0ba', hair: '#f4ecdc', h: 1.08, skin: '#f0c39c' });
  const crowd = ['gent', 'goodwife', 'worker', 'lady', 'maid', 'sailor', 'gent', 'goodwife', 'boy', 'porter', 'lady', 'worker', 'girl', 'goodwife', 'gent', 'boy']; // a loose half ring in front of the stand
  [[2.3, -8.7], [3.35, -8.25], [4.6, -8.15], [5.75, -8.6], [1.35, -7.55], [2.75, -6.95], [5.25, -6.9], [6.6, -7.5], [3.7, -9.35], [7.35, -9.2], [1.0, -9.35], [4.05, -6.6], [4.75, -9.5], [-.7, -5.5], [.35, -5.2], [-1.5, -6.4]].map(([x, z]) => [x, z + mz]).forEach(([x, z], i) => add(crowd[i], { x, z, y: my, ry: face(x, z, ...cr) + r.range(-.25, .25), pose: i === 6 || i === 7 ? 'talk' : i === 2 ? 'object' : 'listen' }));
  for (const s of town.stalls) { const [x, z, ry, k] = s, bx = x - Math.sin(ry) * .55, bz = z - Math.cos(ry) * .55; add(r.pick(k === 'fish' ? ['goodwife'] : ['worker', 'goodwife']), { x: bx, z: bz, y: my, ry, pose: 'sell' }); if (r.chance(.8)) { const ox = r.range(-.7, .7), fx = x + Math.sin(ry) * 1.95 + Math.cos(ry) * ox, fz = z + Math.cos(ry) * 1.95 - Math.sin(ry) * ox; add(r.pick(['maid', 'lady', 'gent', 'maid']), { x: fx, z: fz, y: my, ry: ry + Math.PI + r.range(-.3, .3), pose: 'browse' }); } }
  add('sweeper', { x: -5.2, z: -11.9 + mz, y: my, ry: .9, pose: 'sweep' });
  const Q = T.QUAY_Y;
  [[-32.9, 2.45, Math.PI, 'sailor'], [-32.3, .95, 0, 'worker'], [-29.7, 1.25, 0, 'sailor'], [-29.1, 2.75, Math.PI, 'gent'], [-25.9, 2.45, Math.PI, 'worker'], [-22.4, 1.35, .1, 'sailor']].forEach(([x, z, ry, t]) => add(t, { x, z, y: Q - .1, ry, pose: 'sit' }));
  add('goodwife', { x: -28.2, z: .55, y: Q, ry: .1, pose: 'talk' });
  [[22.6, 8.4, .4, 'worker', 'haul'], [25.8, 8.2, -1.8, 'porter', 'listen'], [-5.6, 9.1, 0, 'sailor', 'haul'], [1.2, 9.2, .2, 'boy', 'listen'], [12.4, 8.8, 2.6, 'worker', 'talk'], [13.4, 8.3, -.9, 'gent', 'talk'], [31.4, 7.6, 1, 'sailor', 'listen'], [12, -38.4, .4, 'gent', 'talk'], [13.1, -38.1, -1.4, 'gent', 'talk'], [16.5, -38.6, .2, 'lady', 'listen']].forEach(([x, z, ry, t, p]) => add(t, { x, z, y: T.groundY(x, z) + .04, ry, pose: p }));
  add('sailor', { x: -7.7, z: 19.2, y: 1.34, ry: .2, pose: 'listen' }); add('worker', { x: 15.4, z: 20.5, y: 1.34, ry: 1.2, pose: 'haul' });
  // Walkers, each following a street.
  const walk = (type, name, o = {}) => { const S = T.streets[name]; let L = 0; const cum = [0]; for (let i = 1; i < S.length; i++) cum.push(L += Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z)); add(type, { path: S, cum, L, off: r.range(.25, .8) * (r.chance(.5) ? 1 : -1), sp: r.range(.85, 1.25), at0: r() * 2 * L, pose: type === 'porter' ? 'carry' : 'walk', ...o }); };
  ['porter', 'maid', 'gent', 'sailor', 'porter', 'boy', 'lady', 'worker'].forEach((t) => walk(t, 'quay', { off: r.range(-2.4, 2.4) }));
  ['maid', 'porter'].forEach((t) => walk(t, 'main')); ['gent', 'lady', 'maid'].forEach((t) => walk(t, 'axis')); ['worker', 'goodwife'].forEach((t) => walk(t, 'west')); ['maid', 'gent'].forEach((t) => walk(t, 'east')); ['porter', 'lady', 'worker'].forEach((t) => walk(t, 'cross')); walk('maid', 'stairW'); walk('sailor', 'stairE'); walk('girl', 'cross');
  const mk = (type, pts, o) => { if (pts[0][1] < 0) pts = pts.map(([x, z]) => [x, z + mz]); const S = [], cum = [0]; let L = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .4); for (let k = 0; k < n; k++) { const t = k / n; S.push({ x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), w: 1 }); } } S.push({ x: pts.at(-1)[0], z: pts.at(-1)[1], w: 1 }); for (let i = 1; i < S.length; i++) cum.push(L += Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z)); add(type, { path: S, cum, L, off: 0, sp: 1, at0: r() * L, pose: 'walk', ...o }); };
  mk('boy', [[-5.9, -13], [-5.3, -9.2], [-3.9, -7.5], [-1.6, -6.95], [.2, -7.6]], { sp: 2.5, pose: 'run' }); mk('girl', [[-6.4, -12.2], [-5.8, -9], [-4.3, -7.1], [-1.8, -6.6], [-.2, -7]], { sp: 2.4, pose: 'run' }); mk('gent', [[-10, -9.8], [-7, -12.2], [-4.6, -13.2], [-.5, -13.7], [2, -15]], {}); mk('maid', [[9.6, -12.2], [7.4, -12.6], [6, -14.5], [2, -14.2], [-3, -13.6], [-7, -12.6]], {}); mk('porter', [[-7.6, 11], [-7.6, 18.6]], { sp: .8, pose: 'carry' }); mk('sailor', [[15.3, 11], [15.3, 20]], {});

  const order = Object.keys(TYPES); people.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  const N = people.length, data = new Float32Array(N * BONES * 3 * 4), tex = new THREE.DataTexture(data, BONES * 3, N, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const near = [], far = []; let tris = 0; // near: full detail; far: a third of the triangles, for the plan view and all shadows
  for (const type of order) {
    const list = people.filter((p) => p.type === type); if (!list.length) continue;
    const c3 = (key) => { const a = new Uint8Array(list.length * 4); list.forEach((p, i) => { const c = new THREE.Color().setStyle(p[key], THREE.LinearSRGBColorSpace); a.set([c.r * 255, c.g * 255, c.b * 255, 0], i * 4); }); return new THREE.InstancedBufferAttribute(a, 4, true); };
    const inst = { iA: c3('main'), iB: c3('sec'), iC: c3('skin'), iD: c3('hair'), iE: c3('third'), iRow: new THREE.InstancedBufferAttribute(new Float32Array(list.map((p) => people.indexOf(p))), 1) };
    for (const q of [1, .45]) { const g = new Geo(); g.q = q; TYPES[type](g); if (q === 1) tris += g.tris * list.length; const geo = g.build(true), ig = new THREE.InstancedBufferGeometry(); for (const k in geo.attributes) ig.setAttribute(k, geo.attributes[k]); ig.setIndex(geo.index); ig.instanceCount = list.length; for (const k in inst) ig.setAttribute(k, inst[k]); (q === 1 ? near : far).push(ig); }
  }
  const mats = Array.from({ length: BONES }, () => new THREE.Matrix4()), tmp = new THREE.Matrix4(), e = new THREE.Euler(), rootM = new THREE.Matrix4();
  const R = Array.from({ length: BONES }, () => [0, 0, 0]);
  const locate = (p, t) => { // position along a street, there and back
    const u = (p.at0 + t * p.sp) % (2 * p.L), back = u > p.L, d = back ? 2 * p.L - u : u; let i = clamp(Math.floor(d / p.L * (p.path.length - 1)), 0, p.path.length - 2); while (i > 0 && p.cum[i] > d) i--; while (i < p.path.length - 2 && p.cum[i + 1] < d) i++;
    const a = p.path[i], b = p.path[i + 1], f = (d - p.cum[i]) / (p.cum[i + 1] - p.cum[i] || 1), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, o = p.off * (back ? -1 : 1) * Math.min(1.6, a.w * .7);
    p.x = lerp(a.x, b.x, f) - dz / l * o; p.z = lerp(a.z, b.z, f) + dx / l * o; const jetty = p.z > 10; p.y = jetty ? 1.34 : a.name === 'main' && p.z < -.9 && p.z > -7.6 ? T.groundY(p.x, p.z) + .15 : Math.abs(a.slope || 0) > .15 ? lerp(a.y, b.y, f) + .1 : T.groundY(p.x, p.z) + .03; const ry = Math.atan2(back ? -dx : dx, back ? -dz : dz); let dr = ry - (p.ry ?? ry); dr = Math.atan2(Math.sin(dr), Math.cos(dr)); p.ry = (p.ry ?? ry) + dr * .12;
  };
  function update(t) {
    for (let n = 0; n < N; n++) {
      const p = people[n], s = p.seed, kid = p.type === 'boy' || p.type === 'girl', sc = p.h * (kid ? .72 : 1.08); for (const q of R) q[0] = q[1] = q[2] = 0; let lift = 0, lean = 0; const br = Math.sin(t * 1.7 + s) * .02; let pose = p.pose;
      if (p.path) locate(p, t);
      R[UAL][2] = .1; R[UAR][2] = -.1; R[FAL][0] = R[FAR][0] = -.18;
      const look = noise2(t * .22 + s, s) - .5, nod = noise2(t * .3 + s * 2, 4 + s) - .5;
      if (pose === 'walk' || pose === 'carry' || pose === 'run') {
        const run = pose === 'run', w = t * p.sp * (run ? 3.4 : 4.6) / sc + s, k = run ? .85 : .5, a = Math.sin(w), c = Math.cos(w);
        R[THL][0] = -a * k; R[THR][0] = a * k; R[SHL][0] = Math.max(0, c) * k * 1.7 + .05; R[SHR][0] = Math.max(0, -c) * k * 1.7 + .05; lift = Math.abs(c) * (run ? .06 : .028) - .02; R[TOR][1] = a * .1; R[PEL][1] = -a * .07; R[PEL][2] = c * .025; lean = run ? .2 : .045; R[UAL][0] = a * k * .8; R[UAR][0] = -a * k * .8; R[FAL][0] = R[FAR][0] = run ? -1.3 : -.3; R[HEAD][0] = -.03; R[HEAD][1] = look * .5; if ('lady maid goodwife girl'.includes(p.type)) for (const b of [THL, THR, SHL, SHR]) R[b][0] *= .42;
        if (pose === 'carry') { lean = .1; R[UAR][0] = -2.35; R[UAR][2] = -.35; R[FAR][0] = -1.2; R[HEAD][2] = .16; R[UAL][2] = .22; }
        if (p.type === 'maid') { R[UAL][0] = -.35 + a * .06; R[UAL][2] = .28; R[FAL][0] = -1.15; } if (p.type === 'gent') R[UAR][0] *= .55;
      } else {
        const sway = Math.sin(t * .6 + s) * .025; R[PEL][2] = sway; R[TOR][2] = -sway * 1.4; R[TOR][0] = br; R[THL][0] = -.05; R[THR][0] = .06; R[THL][2] = .05 - sway; R[THR][2] = -.05 - sway; R[HEAD][1] = look * .9; R[HEAD][0] = nod * .3;
        if (p.type === 'maid') { R[UAL][0] = -.3; R[UAL][2] = .28; R[FAL][0] = -1.2; }
        if (pose === 'listen') { R[HEAD][0] -= .1; R[HEAD][1] *= .5; const v = Math.floor(s) % 4; if (v === 0) { R[UAL][0] = R[UAR][0] = -.35; R[UAL][2] = -.05; R[UAR][2] = .05; R[FAL][0] = R[FAR][0] = -1.35; R[FAL][2] = -.75; R[FAR][2] = .75; } else if (v === 1) { R[UAR][2] = -.75; R[FAR][0] = -.5; R[FAR][2] = 1.5; } else if (v === 2 && p.type !== 'maid') { R[UAR][0] = -.9; R[UAR][2] = .12; R[FAR][0] = -2.1; R[HEAD][0] += .1; } }
        else if (pose === 'talk' || pose === 'object') { const a = Math.sin(t * 2.1 + s), b = Math.sin(t * 1.3 + s * 2), q = pose === 'object' ? 1 : 0; R[UAR][0] = -.8 - .25 * a - q * 1.5; R[UAR][2] = -.25; R[FAR][0] = -1.0 + .35 * b + q * .7; if (p.type !== 'maid') { R[UAL][0] = -.45 + .2 * b; R[FAL][0] = -1.1 - .2 * a; } R[TOR][1] = .12 * b; R[HEAD][0] += .08 * a; }
        else if (pose === 'read') { R[UAL][0] = R[UAR][0] = -.72; R[UAL][2] = -.02; R[UAR][2] = .02; R[FAL][0] = R[FAR][0] = -1.02; R[HEAD][0] = .1 - .22 * Math.max(0, Math.sin(t * .8)); R[HEAD][1] = .35 * Math.sin(t * .45); R[TOR][0] = -.05; }
        else if (pose === 'sell') { const a = Math.sin(t * 1.4 + s), up = Math.max(0, Math.sin(t * .5 + s)); R[UAR][0] = -.7 - up * 1.6 + a * .1; R[UAR][2] = -.2 - up * .3; R[FAR][0] = -.8 + up * .4 + a * .15; R[UAL][0] = -.75; R[FAL][0] = -.5; R[TOR][0] = .12; }
        else if (pose === 'browse') { R[HEAD][0] = .28 + nod * .3; R[TOR][0] = .1; if (p.type !== 'gent') { R[UAR][0] = -.7 + .2 * Math.sin(t * .9 + s); R[FAR][0] = -.75; } }
        else if (pose === 'sweep') { const a = Math.sin(t * 2.2); R[TOR][0] = .22; R[TOR][1] = a * .3; R[UAR][0] = -.85; R[UAR][2] = .1; R[FAR][0] = -1; R[UAL][0] = -.75; R[UAL][2] = -.2; R[FAL][0] = -.35; R[HEAD][0] = .3; }
        else if (pose === 'haul') { const a = Math.sin(t * 1.8 + s); R[TOR][0] = .1 - .22 * a; lean = -.12; R[UAR][0] = -1.25 + .3 * a; R[UAL][0] = -1.05 - .3 * a; R[FAR][0] = -.5 - .4 * a; R[FAL][0] = -.5 + .4 * a; R[THL][0] = -.45; R[SHL][0] = .45; R[THR][0] = .35; R[SHR][0] = .1; }
        else if (pose === 'sit') { lift = -.4; R[THL][0] = R[THR][0] = -1.5; R[SHL][0] = R[SHR][0] = 1.45; R[THL][2] = .12; R[THR][2] = -.12; const d = Math.max(0, Math.sin(t * .55 + s)) ** 3; R[UAR][0] = -.7 - d * .55; R[FAR][0] = -.9 - d * 1.15; R[UAL][0] = -.75; R[FAL][0] = -.75; R[FAL][2] = -.3; R[TOR][0] = .1 - d * .15; R[HEAD][0] = -d * .25 + nod * .2; }
      }
      rootM.makeRotationY(p.ry); rootM.setPosition(p.x, p.y + lift * sc, p.z); rootM.scale({ x: sc, y: sc, z: sc });
      const put = (b, px, py, pz, parent) => { e.set(R[b][0], R[b][1], R[b][2], 'YXZ'); tmp.makeRotationFromEuler(e); const el = tmp.elements; el[12] = px - (el[0] * px + el[4] * py + el[8] * pz); el[13] = py - (el[1] * px + el[5] * py + el[9] * pz); el[14] = pz - (el[2] * px + el[6] * py + el[10] * pz); mats[b].multiplyMatrices(parent, tmp); };
      R[PEL][0] += lean; put(PEL, 0, .92, 0, rootM); R[TOR][0] -= 0; for (const b of [TOR, HEAD, UAL, FAL, UAR, FAR, THL, SHL, THR, SHR]) put(b, J[b][0], J[b][1], J[b][2], mats[J[b][3]]);
      if (p.type === 'crier') { e.set(-.5, 0, 0); tmp.makeRotationFromEuler(e).setPosition(0, 1.22, .46); mats[PROP].multiplyMatrices(mats[TOR], tmp); } else if (p.type === 'sweeper') { const a = Math.sin(t * 2.2); e.set(-.42, 0, .18 + a * .22); tmp.makeRotationFromEuler(e).setPosition(a * .22, .1, .78); mats[PROP].multiplyMatrices(rootM, tmp); } else mats[PROP].copy(mats[PEL]);
      for (let b = 0; b < BONES; b++) { const m = mats[b].elements, o = (n * BONES + b) * 12; data[o] = m[0]; data[o + 1] = m[4]; data[o + 2] = m[8]; data[o + 3] = m[12]; data[o + 4] = m[1]; data[o + 5] = m[5]; data[o + 6] = m[9]; data[o + 7] = m[13]; data[o + 8] = m[2]; data[o + 9] = m[6]; data[o + 10] = m[10]; data[o + 11] = m[14]; }
    }
    tex.needsUpdate = true;
  }
  return { near, far, tex, update, count: N, tris, people };
}
