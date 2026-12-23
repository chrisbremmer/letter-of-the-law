// Everything that moves: townsfolk, geese, a dog, gulls, boats, the windmill's sails.
// All of it is one mesh; each rigid part reads its matrix from a small bone texture.
import * as THREE from 'three';
import { Builder, MAT } from './geo.js';
import { rng, hex, lerp, shade, mixc, clamp } from './util.js';
import { STREETS, heightAt } from './land.js';

const { PLASTER, WOOD, CLOTH, PLAIN, SKIN, LAMP, METAL } = MAT, PI = Math.PI;
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const HIP = 0.86;

export function buildLife(maxTris) {
  const B = new Builder(5, true), r = rng(99);
  let nb = 0; const bones = (n) => { const b = nb; nb += n; return b; };
  const c = (v) => (typeof v === 'number' ? hex(v) : v);

  // ---------- characters ----------
  function person(o) {
    const b0 = bones(11), skin = c(o.skin ?? 0xeebf98), coat = c(o.coat ?? 0x8a4a3a), legs = c(o.legs ?? 0x5b4a44), hair = c(o.hair ?? 0x5a3a28), linen = hex(0xf6ead2), boot = c(o.boot ?? 0x3f2d28);
    const C = { col: coat, mat: CLOTH }, CD = { col: shade(coat, 0.78), mat: CLOTH }, Sk = { col: skin, mat: SKIN }, L = { col: linen, mat: CLOTH }, fat = o.fat ?? 1, bone = (i) => { B.bone = b0 + i; };
    // torso
    bone(0);
    const zs = 0.74;
    if (o.cloth === 'dress') {
      const sk = c(o.skirt ?? shade(coat, 0.86)); B.lathe([[0.42 * fat, -0.8], [0.38 * fat, -0.62], [0.29 * fat, -0.25], [0.2 * fat, 0.1]], 16, { col: sk, colf: (u, v) => mixc(shade(sk, v < 0.12 ? 0.8 : 0.96), shade(sk, 1.05), v), mat: CLOTH, wave: 0.07, waven: 7, zs: 0.86, dir: 1 });
      B.lathe([[0.185 * fat, 0.06], [0.21 * fat, 0.24], [0.225 * fat, 0.38], [0.18, 0.5], [0.08, 0.57]], 12, { ...C, zs });
    } else if (o.cloth === 'robe') {
      B.lathe([[0.37, -0.82], [0.3, -0.4], [0.24 * fat, 0.05], [0.26 * fat, 0.3], [0.2, 0.5], [0.09, 0.58]], 14, { ...C, zs: 0.82, wave: 0.05, waven: 6, dir: 1 }); B.box(0, -0.72, 0.265, 0.13, 1.15, 0.03, { col: c(o.trim ?? 0xb8473a), mat: CLOTH });
    } else {
      B.lathe([[0.265 * fat, -0.3], [0.245 * fat, -0.12], [0.205 * fat, 0.07], [0.24 * fat, 0.3], [0.2, 0.49], [0.08, 0.57]], 12, { ...C, zs: zs * (fat > 1.1 ? 1.15 : 1), wave: 0.03, waven: 4 });
      for (const s of [-1, 1]) B.quad([s * 0.03, -0.26, 0.2 * fat], [s * 0.03 + 0.012, -0.26, 0.2 * fat], [s * 0.03 + 0.012, 0.4, 0.18 * fat], [s * 0.03, 0.4, 0.18 * fat], { ...CD, double: true });
    }
    if (o.cloth !== 'robe') { const ws = o.waist ? c(o.waist) : hex(0xf2e2c0); if (o.cloth !== 'dress') { B.quad([-0.075, 0.02, 0.165 * fat], [0.075, 0.02, 0.165 * fat], [0.095, 0.47, 0.135 * fat], [-0.095, 0.47, 0.135 * fat], { col: ws, mat: CLOTH }); } B.lathe([[0.215 * fat, 0.0], [0.222 * fat, 0.05], [0.212 * fat, 0.1]], 12, { col: c(o.belt ?? 0x4a3228), mat: CLOTH, zs: 0.8 * (fat > 1.1 ? 1.1 : 1) }); }
    B.lathe([[0.11, 0.5], [0.13, 0.56], [0.085, 0.63]], 9, { ...(o.scarf ? { col: c(o.scarf), mat: CLOTH } : L) }); // collar or scarf
    if (o.scarf) B.quad([0.02, 0.28, 0.19], [0.13, 0.27, 0.18], [0.1, 0.56, 0.12], [0.03, 0.56, 0.13], { col: c(o.scarf), mat: CLOTH, double: true });
    if (o.apron) { const lo = o.cloth === 'dress' ? -0.7 : -0.42; B.patch(6, 4, (u, v) => { const a = lerp(-0.85, 0.85, u), y = lerp(lo, 0.08, v), R = (o.cloth === 'dress' ? lerp(0.425, 0.225, Math.pow(v, 0.8)) : lerp(0.29, 0.235, v)) * fat; return [Math.sin(a) * R, y, Math.cos(a) * R * 0.88 + 0.012]; }, { col: c(o.apron), mat: CLOTH, dir: 1, double: true }); }
    if (o.shawl) B.lathe([[0.33 * fat, 0.2], [0.27, 0.42], [0.12, 0.6]], 12, { col: c(o.shawl), mat: CLOTH, zs: 0.86, wave: 0.06, waven: 5 });
    if (o.cape) B.patch(8, 4, (u, v) => { const a = PI + lerp(-1.5, 1.5, u), R = lerp(0.42, 0.2, v); return [Math.sin(a) * R, lerp(-0.62, 0.53, v), Math.cos(a) * R * 0.9]; }, { col: c(o.cape), mat: CLOTH, double: true, dir: 1 });
    // head
    bone(1);
    B.ball(0, 0.2, 0.0, 0.185, 0.215, 0.195, 14, { ...Sk, colf: (u, v) => { const front = Math.cos(u * 2 * PI), side = Math.abs(Math.sin(u * 2 * PI)); return mixc(skin, [228, 104, 84], clamp(front * 2 - 0.6) * clamp(side * 3.2 - 0.9) * clamp(1 - Math.abs(v - 0.44) * 8) * 0.55); } });
    B.ball(0, 0.105, 0.035, 0.125 * (o.beard ? 1.05 : 1), 0.1, 0.14, 9, Sk); B.cyl(0, -0.03, 0, 0.075, 0.075, 0.12, 7, { ...Sk, cap: false });
    B.ball(0, 0.175, 0.2, 0.036 * (o.nose ?? 1), 0.045, 0.055 * (o.nose ?? 1), 7, { ...Sk, col: mixc(skin, [222, 104, 80], 0.28) });
    for (const s of [-1, 1]) { B.ball(s * 0.074, 0.222, 0.172, 0.021, 0.031, 0.014, 7, { col: 0x2b2028, mat: SKIN }); B.ball(s * 0.068, 0.232, 0.185, 0.007, 0.008, 0.004, 4, { col: 0xffffff, mat: SKIN }); B.limb([s * 0.112, 0.277 + (o.stern ? 0.012 : 0), 0.158], [s * 0.043, 0.287 - (o.stern ? 0.022 : 0), 0.186], 0.013, 0.012, 4, { col: shade(hair, 0.8), mat: SKIN }); B.ball(s * 0.187, 0.19, 0, 0.022, 0.05, 0.035, 5, { ...Sk, col: mixc(skin, [222, 104, 80], 0.18) }); }
    B.ball(0, 0.102, 0.166, o.shout ? 0.036 : 0.045, o.shout ? 0.032 : 0.011, 0.014, 7, { col: o.shout ? 0x6b2630 : 0xa94f46, mat: SKIN });
    const H = { col: hair, mat: SKIN };
    if (o.beard) { B.ball(0, 0.055, 0.075, 0.135, 0.115 * (o.beard === 2 ? 1.5 : 1), 0.12, 9, { ...H, lump: 0.08 }); B.ball(0, 0.135, 0.185, 0.075, 0.025, 0.03, 7, { ...H, col: shade(hair, 1.12) }); }
    if (!o.bald) { B.patch(12, 5, (u, v) => { const a = u * 2 * PI, f = Math.cos(a), lo = lerp(-0.42, 0.42, clamp(f * 0.9 + 0.45)), e = lerp(lo, PI / 2, v), q = Math.cos(e); return [Math.sin(a) * q * 0.205, 0.215 + Math.sin(e) * 0.232, Math.cos(a) * q * 0.212 - 0.012]; }, { ...H });
      if (o.cloth === 'dress' || o.bun) { B.ball(0, 0.27, -0.2, 0.1, 0.1, 0.09, 8, H); for (const s of [-1, 1]) B.ball(s * 0.165, 0.2, 0.05, 0.045, 0.1, 0.06, 6, H); } else B.ball(0, 0.08, -0.17, 0.05, 0.12, 0.05, 6, H); }
    const hc = { col: c(o.hatc ?? 0x3a3440), mat: CLOTH }, bc = { col: c(o.band ?? 0xe9ac3c), mat: CLOTH };
    switch (o.hat) {
      case 'tricorn': B.patch(18, 2, (u, v) => { const a = u * 2 * PI, k = 0.5 + 0.5 * Math.cos(a * 3), R = lerp(0.2, 0.36 - 0.05 * k, v); return [Math.sin(a) * R, 0.33 + v * v * 0.15 * (0.35 + 0.65 * k) * 1.1, Math.cos(a) * R]; }, { ...hc, double: true, flip: true }); B.lathe([[0.21, 0.31], [0.2, 0.42], [0.13, 0.49], [0, 0.5]], 10, hc); B.lathe([[0.215, 0.33], [0.212, 0.37]], 10, bc); break;
      case 'straw': B.lathe([[0.44, 0.31], [0.43, 0.33], [0.21, 0.35]], 14, { col: hex(0xecc873), mat: CLOTH, double: true, wave: 0.05, waven: 3 }); B.lathe([[0.215, 0.34], [0.19, 0.48], [0, 0.51]], 11, { col: hex(0xe6bd62), mat: CLOTH }); B.lathe([[0.222, 0.345], [0.214, 0.4]], 11, bc); break;
      case 'cap': B.ball(0, 0.385, -0.01, 0.235, 0.085, 0.245, 10, hc); B.box(0, 0.335, 0.19, 0.24, 0.025, 0.14, { ...hc, skip: '' }); break;
      case 'beanie': B.lathe([[0.215, 0.27], [0.222, 0.33]], 11, { ...bc }); B.lathe([[0.21, 0.32], [0.19, 0.42], [0.1, 0.49], [0, 0.5]], 11, hc); B.ball(0, 0.51, 0, 0.05, 0.05, 0.05, 6, bc); break;
      case 'bonnet': B.patch(12, 5, (u, v) => { const a = u * 2 * PI, e = lerp(-0.35 + 0.85 * clamp(Math.cos(a)), PI / 2, v); return [Math.sin(a) * Math.cos(e) * 0.235, 0.22 + Math.sin(e) * 0.255, Math.cos(a) * Math.cos(e) * 0.225 - 0.02]; }, { ...hc }); B.lathe([[0.27, 0.0], [0.225, 0.05]], 14, { ...hc, col: linen, wave: 0.08, waven: 9, double: true }); break;
      case 'kerchief': B.patch(12, 5, (u, v) => { const a = u * 2 * PI, e = lerp(-0.7 + 1.15 * clamp(Math.cos(a) * 0.8 + 0.45), PI / 2, v); return [Math.sin(a) * Math.cos(e) * 0.22, 0.215 + Math.sin(e) * 0.243, Math.cos(a) * Math.cos(e) * 0.215 - 0.015]; }, { ...hc }); B.ball(0, 0.02, 0.12, 0.05, 0.035, 0.03, 5, hc); break;
      case 'top': B.lathe([[0.34, 0.33], [0.335, 0.35], [0.2, 0.355]], 14, { ...hc, double: true }); B.lathe([[0.2, 0.34], [0.205, 0.45], [0.225, 0.68], [0, 0.685]], 12, hc); B.lathe([[0.208, 0.35], [0.21, 0.41]], 12, bc); break;
      case 'wig': { const wg = { col: hex(0xf3ecdc), mat: CLOTH }; B.patch(12, 5, (u, v) => { const a = u * 2 * PI, e = lerp(-0.5 + 1.0 * clamp(Math.cos(a) * 0.9 + 0.35), PI / 2, v); return [Math.sin(a) * Math.cos(e) * 0.235, 0.225 + Math.sin(e) * 0.26, Math.cos(a) * Math.cos(e) * 0.225 - 0.015]; }, wg); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.ball(s * (0.2 + i * 0.004), 0.23 - i * 0.085, 0.03 + i * 0.012, 0.055, 0.05, 0.075, 7, wg); break; }
      default:
    }
    // arms
    for (const [i, s] of [[2, 1], [4, -1]]) { const sl = o.sleeves ? { ...L } : C, a = o.fatArm ?? 1; bone(i); B.limb([0, 0, 0], [0, -0.3, 0], 0.088 * a, 0.07 * a, 8, sl); bone(i + 1); if (o.rolled) B.limb([0, 0, 0], [0, -0.24, 0], 0.056, 0.047, 7, Sk); else B.limb([0, 0, 0], [0, -0.21, 0], 0.073 * a, 0.072 * a, 8, sl); if (!o.rolled) B.lathe([[0.076, -0.25], [0.084, -0.19], [0.074, -0.17]], 8, { ...(o.cuff ? { col: c(o.cuff), mat: CLOTH } : L) }); B.ball(0, -0.285, 0.005, 0.052, 0.066, 0.052, 7, Sk); B.ball(-s * 0.035, -0.27, 0.035, 0.02, 0.035, 0.02, 5, Sk); }
    // legs
    for (const [i, s] of [[6, 1], [8, -1]]) { bone(i); B.limb([0, 0.02, 0], [0, -0.41, 0], 0.115 * Math.min(fat, 1.15), 0.08, 8, { col: legs, mat: CLOTH }); bone(i + 1); const st = o.stock ? { col: c(o.stock), mat: CLOTH } : { col: boot, mat: CLOTH }; B.limb([0, 0, 0], [0, -0.36, 0], 0.076, 0.058, 8, st); B.ball(0, -0.4, 0.055, 0.066, 0.055, 0.125, 8, { col: boot, mat: CLOTH }); }
    // prop
    bone(10); PROPS[o.prop]?.(B, r, o);
    return b0;
  }
  const w = (v) => ({ col: hex(v), mat: WOOD });
  const PROPS = {
    basket() { B.lathe([[0.15, -0.16], [0.23, 0.02], [0.245, 0.05]], 10, w(0xc39a5a)); for (let i = 0; i < 9; i++) B.ball(r.range(-0.14, 0.14), 0.05 + r() * 0.05, r.range(-0.14, 0.14), 0.07, 0.07, 0.07, 6, { col: hex(r.pick([0xd8412f, 0x7fa644, 0xe9a93c])) }); B.patch(8, 1, (u, v) => { const a = u * PI; return [Math.cos(a) * 0.23, 0.04 + Math.sin(a) * 0.3, (v - 0.5) * 0.05]; }, { ...w(0xa87a42), double: true }); },
    sack() { B.ball(0, 0.02, 0, 0.42, 0.24, 0.26, 10, { col: hex(0xd9c08c), mat: CLOTH, lump: 0.12 }); },
    barrel() { B.push().rz(PI / 2).at(0, -0.36, 0); B.lathe([[0.18, 0], [0.25, 0.36], [0.18, 0.72]], 10, w(0x9a6a40)); B.lathe([[0.18, 0.7], [0, 0.7]], 10, w(0xb98a58)); B.lathe([[0, 0.02], [0.18, 0.02]], 10, w(0xb98a58)); for (const q of [0.15, 0.52]) B.lathe([[0.235, q], [0.24, q + 0.06]], 10, { col: 0x3b3a44, mat: METAL }); B.pop(); },
    crate() { B.box(0, -0.18, 0, 0.6, 0.36, 0.42, { ...w(0xb98a58), skip: '' }); for (const s of [-1, 1]) B.box(s * 0.27, -0.2, 0, 0.07, 0.4, 0.46, { ...w(0x95683f), skip: '' }); for (let i = 0; i < 8; i++) B.ball(r.range(-0.2, 0.2), 0.2, r.range(-0.13, 0.13), 0.05, 0.05, 0.12, 6, { col: hex(0xb4c8cf) }); },
    mug() { B.cyl(0, -0.02, 0.03, 0.06, 0.065, 0.14, 8, { col: 0xd9a441, mat: METAL, top: 0xfff2d4 }); },
    broom() { B.limb([0, 0.55, 0], [0, -0.75, 0], 0.022, 0.022, 5, w(0xb98a58)); B.lathe([[0.17, -1.12], [0.12, -0.85], [0.04, -0.72]], 8, w(0xd6b05c)); },
    rod() { B.limb([0, -0.2, -0.1], [0, 1.5, 2.6], 0.022, 0.008, 4, w(0x7a5236)); B.limb([0, 1.5, 2.6], [0, -2.9, 2.9], 0.008, 0.008, 3, { col: hex(0xf5ecd8) }); B.ball(0, -2.9, 2.9, 0.07, 0.07, 0.07, 6, { col: hex(0xd8412f) }); },
    halberd() { B.limb([0, -0.9, 0], [0, 1.35, 0], 0.024, 0.02, 5, w(0x6b4630)); B.lathe([[0.05, 1.3], [0.06, 1.4], [0, 1.85]], 4, { col: 0xd5dde0, mat: METAL }); B.quad([0.02, 1.12, 0], [0.26, 1.05, 0], [0.26, 1.45, 0], [0.02, 1.35, 0], { col: 0xc3ced3, mat: METAL, double: true }); },
    scroll() { B.patch(3, 6, (u, v) => [(u - 0.5) * 0.52, (v - 0.5) * 0.66, 0.05 * Math.cos((v - 0.5) * 3)], { col: hex(0xfff6df), mat: CLOTH, double: true, colf: (u, v) => (Math.abs(((v * 6) % 1) - 0.5) < 0.2 && v > 0.1 && v < 0.9 ? hex(0xe9dcc0) : hex(0xfff6df)) }); for (const s of [-1, 1]) B.limb([-0.31, s * 0.34, 0], [0.31, s * 0.34, 0], 0.035, 0.035, 6, w(0x9c5f3c)); B.ball(0.12, -0.22, 0.06, 0.045, 0.045, 0.015, 7, { col: hex(0xc23b33) }); },
    lantern() { B.box(0, -0.42, 0, 0.17, 0.05, 0.17, { col: 0x3b3a44, mat: METAL, skip: '' }); B.box(0, -0.37, 0, 0.13, 0.2, 0.13, { col: hex(0xffd98a), mat: LAMP, em: 1, skip: '' }); B.lathe([[0.13, -0.17], [0, -0.05]], 4, { col: 0x3b3a44, mat: METAL }); B.limb([0, -0.05, 0], [0, 0.02, 0], 0.012, 0.012, 3, { col: 0x3b3a44, mat: METAL }); },
    cane() { B.limb([0, 0.02, 0.02], [0, -0.6, 0.06], 0.022, 0.018, 5, w(0x6b4630)); },
    goose() { gooseGeo(B, true); },
    cloth() { B.ball(0, 0, 0, 0.3, 0.16, 0.2, 9, { col: hex(0xf6efdf), mat: CLOTH, lump: 0.2 }); B.ball(0.08, 0.1, 0, 0.17, 0.1, 0.15, 8, { col: hex(0xd98a6c), mat: CLOTH, lump: 0.2 }); },
    bucket() { B.lathe([[0.12, -0.45], [0.16, -0.2]], 9, { ...w(0x9a6a40), double: true }); B.lathe([[0.15, -0.25], [0, -0.24]], 9, { col: hex(0x7fb7bd) }); B.patch(8, 1, (u, v) => [Math.cos(u * PI) * 0.155, -0.2 + Math.sin(u * PI) * 0.2, (v - 0.5) * 0.025], { col: 0x3b3a44, mat: METAL, double: true }); },
  };
  function gooseGeo(B, held) {
    const W = { col: hex(0xfdf6e6), mat: CLOTH }, G = { col: hex(0xd9d2c4), mat: CLOTH }, O = { col: hex(0xee8a2c), mat: SKIN }, y = held ? -0.02 : 0.42;
    B.ball(0, y, 0, 0.19, 0.18, 0.33, 10, W); for (const s of [-1, 1]) B.ball(s * 0.15, y + 0.04, -0.06, 0.07, 0.12, 0.27, 8, G); B.lathe([[0, 0], [0, 0]], 3, W); B.ball(0, y + 0.08, -0.34, 0.09, 0.05, 0.14, 6, W);
    B.bone += 1 - (held ? 1 : 0); const o = held ? [0, y + 0.04, 0.24] : [0, 0, 0]; B.push().at(...o); B.limb([0, 0, 0], [0, 0.34, 0.1], 0.085, 0.055, 7, W); B.ball(0, 0.41, 0.13, 0.075, 0.075, 0.1, 8, W); B.limb([0, 0.4, 0.2], [0, 0.375, 0.34], 0.04, 0.018, 6, O); for (const s of [-1, 1]) B.ball(s * 0.062, 0.435, 0.17, 0.014, 0.016, 0.014, 5, { col: 0x2b2028, mat: SKIN }); B.pop();
    if (!held) { B.bone -= 1; }
  }
  // ---------- casting ----------
  const SKINS = [0xf4cba6, 0xe9b48c, 0xd39a6c, 0xa86f48, 0x7d4f36, 0xf0c29c], HAIR = [0x4a2f24, 0x7a4a2a, 0xb9803e, 0x2e2428, 0xc9c0b2, 0xa5482c];
  const COATS = [0xc9503c, 0x2f7f86, 0xe0a13a, 0x3f5f8f, 0x7b4a68, 0x5a8a56, 0xd98256, 0x8b5a3c, 0x4b7f94], SK = [0x3f6f8a, 0xa8433b, 0x5f7a4c, 0xd2a04a, 0x71506e, 0xc77a5a];
  let k = 0; const cast = (o) => { k++; return { skin: SKINS[(k * 7 + 2) % 6], hair: HAIR[(k * 5 + 1) % 6], coat: COATS[(k * 4 + 3) % 9], legs: r.pick([0x5b4a44, 0x47506a, 0x6d5a40, 0x3f4a48]), ...o }; };
  const LADY = (o) => cast({ cloth: 'dress', skirt: SK[(k * 5) % 6], hat: r.pick(['bonnet', 'kerchief', 'straw', null]), hatc: r.pick([0xf6ead2, 0xd9523c, 0x4f8f92, 0xe9ac3c]), apron: r() < 0.55 ? 0xf6ead2 : null, shawl: r() < 0.35 ? r.pick([0xd9523c, 0x4f8f92, 0xe9ac3c]) : null, ...o });
  const MAN = (o) => cast({ hat: r.pick(['tricorn', 'cap', 'beanie', 'straw', null]), hatc: r.pick([0x3a3440, 0x5a4636, 0x34507c, 0x7a3a34]), beard: r() < 0.4 ? 1 : 0, stock: r() < 0.5 ? 0xf2e6cf : null, fat: r() < 0.3 ? 1.22 : 1, ...o });
  const actors = [], add = (o, act) => { const b = person(o); actors.push({ b, s: (o.s ?? 1) * 1.2, ph: r() * 10, sp: r.range(0.85, 1.15), ...act }); return actors[actors.length - 1]; };

  const CR = [-0.6, 6.9], FACE = 0.36; // the crier and his public
  add(cast({ skin: 0xf0c29c, coat: 0xc23b33, legs: 0xf2e6cf, stock: 0xf6ead2, hat: 'tricorn', hatc: 0x2f3f5f, band: 0xe9ac3c, cuff: 0xe9ac3c, waist: 0xe9ac3c, fat: 1.25, prop: 'scroll', shout: true, nose: 1.3, hair: 0xc9c0b2, boot: 0x2b2430, s: 1.06 }), { act: 'cry', x: CR[0], z: CR[1], y: 2.5, h: FACE });
  const crowd = [[-2.0, 2.0, 'M'], [2.0, 2.1, 'L'], [-1.5, 3.9, 'L'], [-0.2, 5.0, 'L'], [-1.75, 2.7, 'L'], [-1.25, 3.1, 'M'], [-0.82, 2.55, 'K'], [-0.95, 4.1, 'M'], [-0.5, 3.5, 'L'], [0.12, 4.4, 'M'], [0.72, 3.6, 'L'], [0.95, 2.5, 'K'], [1.2, 3.4, 'M'], [1.62, 2.7, 'L'], [1.55, 4.0, 'M']];
  crowd.forEach(([a, d, t], i) => { const x = CR[0] + Math.sin(FACE + a) * d, z = CR[1] + Math.cos(FACE + a) * d, h = Math.atan2(CR[0] - x, CR[1] - z) + r.range(-0.15, 0.15); const o = t === 'L' ? LADY({ prop: i % 2 ? 'basket' : null }) : t === 'K' ? (i % 2 ? LADY({ s: 0.66, hat: 'bonnet' }) : MAN({ s: 0.68, beard: 0, fat: 1, hat: 'cap' })) : MAN({ prop: i === 9 ? 'cane' : null, ...({ 0: { hat: 'cap', coat: 0x4b7f94, fat: 1.2 }, 5: { hat: 'beanie', hatc: 0x34507c, scarf: 0xd9523c, beard: 2 }, 7: { hat: 'tricorn', coat: 0x7b4a68 }, 9: { hat: 'straw', coat: 0x5a8a56 }, 12: { hat: 'top', coat: 0x34406a, fat: 1.3 }, 14: { hat: 'tricorn', coat: 0xe0a13a, hatc: 0x5a4636 } }[i] ?? {}) }); add(o, { act: 'listen', x, z, h, prop: o.prop, mood: i }); });
  // a citizen carrying a goose to the tavern, which is legal; three geese walking there, which is not
  const gm = add(MAN({ coat: 0xe0a13a, hat: 'cap', hatc: 0x7a3a34, scarf: 0x2f7f86, prop: 'goose', skin: 0xe9b48c, beard: 0, hair: 0xa5482c, fat: 1, nose: 1.3 }), { act: 'walk', hold: 'goose', path: null, sp: 0.62 }); gm.path = P([[-4.6, 10.5], [0.6, 10.75], [4.4, 10.3], [8.2, 8.0], [13, 6.9], [17, 7.4], [22, 7.6], [23.3, 4.6]]); gm.t0 = 1.6;
  const geese = []; for (let i = 0; i < 5; i++) { const b = bones(2); B.bone = b; gooseGeo(B, false); B.bone = b; for (const s of [-1, 1]) B.limb([s * 0.07, 0, 0.02], [s * 0.07, 0.28, 0], 0.025, 0.025, 4, { col: hex(0xee8a2c), mat: SKIN }); geese.push({ b, i, ph: r() * 9 }); }
  // stallholders and their customers
  const ST = [[-10.6, -1.0, 0.12], [-5.9, -1.5, -0.06], [6.8, -1.5, 0.05], [11.6, -1.0, -0.14], [-13.6, 4.4, 0.55], [12.6, 4.2, -0.5]];
  ST.forEach(([x, z, a], i) => { const L = (u, v) => [x + Math.cos(a) * u + Math.sin(a) * v, z - Math.sin(a) * u + Math.cos(a) * v]; const [vx, vz] = L(0.3, -0.62); add(i % 2 ? LADY({ apron: 0xf6ead2, sleeves: true, rolled: true }) : MAN({ apron: 0xf6ead2, sleeves: true, rolled: true, fat: 1.2 }), { act: 'vend', x: vx, z: vz, h: a });
    const [cx, cz] = L(r.range(-0.9, 0.5), 1.75); add(i % 2 ? MAN({}) : LADY({ prop: 'basket' }), { act: 'browse', x: cx, z: cz, h: a + PI + r.range(-0.3, 0.3), prop: i % 2 ? null : 'basket' }); });
  // tavern tables
  for (const [tx, tz, n] of [[19.6, 5.2, 2], [22.8, 6.0, 3], [26.1, 5.2, 2]]) for (let i = 0; i < n; i++) { const a = [0.3, 2.4, 4.5][i], x = tx + Math.cos(a) * 1.15, z = tz + Math.sin(a) * 1.15; add(i === 1 ? LADY({ prop: 'mug', apron: null }) : MAN({ prop: 'mug' }), { act: 'sit', x, z, h: Math.atan2(tx - x, tz - z), y: 2.04 }); }
  add(LADY({ prop: 'mug', apron: 0xf6ead2, coat: 0x5a8a56, hat: 'kerchief' }), { act: 'walk', hold: 'carry', path: P([[23.4, 3.6], [21.4, 4.2], [21, 6.6], [24.6, 7.2], [24.4, 4.4]]), sp: 0.5 });
  // streets
  const S = (n) => STREETS.find((s) => s.name === n).pts, along = (n, off, a = 0, b = 1) => { const p = S(n), i0 = Math.floor(a * (p.length - 1)), i1 = Math.ceil(b * (p.length - 1)), out = []; for (let i = i0; i <= i1; i++) { const q = p[Math.max(0, i - 1)], s = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(s[0] - q[0], s[1] - q[1]); out.push([p[i][0] - (s[1] - q[1]) / l * off, p[i][1] + (s[0] - q[0]) / l * off, p[i][2] + 0.06]); } return out; };
  function P(pts) { return pts.map((p) => [p[0], p[1], p[2] ?? 2.04]); }
  const walkers = [['main', 0.9, 0, 0.6, 'L', 'basket'], ['main', -0.8, 0.3, 1, 'M', null], ['main', 1.1, 0.5, 1, 'M', 'barrel'], ['steps', 0.7, 0, 0.7, 'M', 'sack'], ['steps', -0.7, 0.3, 1, 'L', 'cloth'], ['west', 0.8, 0, 0.6, 'M', 'crate'], ['west', -0.7, 0.4, 1, 'L', 'basket'], ['east', 0.6, 0.1, 0.8, 'M', 'lantern'], ['cross', 0.3, 0, 1, 'L', 'bucket'], ['light', 0.2, 0.1, 0.9, 'M', 'lantern'], ['cliff', 0, 0, 0.8, 'M', 'cane']];
  for (const [n, off, a, b, t, prop] of walkers) add(t === 'L' ? LADY({ prop }) : MAN({ prop }), { act: 'walk', hold: { basket: 'arm', barrel: 'shoulder', sack: 'shoulder', cloth: 'carry', crate: 'carry', lantern: 'arm', bucket: 'arm', cane: 'cane' }[prop], path: along(n, off, a, b) });
  add(MAN({ prop: 'sack', sleeves: true }), { act: 'walk', hold: 'shoulder', path: P([[-18.4, 3.4], [-15.8, 7.6], [-9.6, 9], [-9, 10.6]]) });
  add(MAN({ prop: 'crate', hat: 'beanie' }), { act: 'walk', hold: 'carry', path: P([[6.2, 9.2], [2.8, 10.8], [2.6, 12.6, 1.44], [2.5, 21, 1.44]]) });
  add(LADY({ prop: 'basket' }), { act: 'walk', hold: 'arm', path: P([[-26, 7.2], [-14, 7.2], [-7, 5.6], [-3.6, 2.4], [-2.8, -2.8]]) });
  // odd jobs
  add(MAN({ prop: 'rod', hat: 'straw', hatc: 0xecc873 }), { act: 'fish', x: -12.4, z: 11.72, h: 0, y: 1.72 }); add(LADY({ prop: 'broom', apron: 0xf6ead2 }), { act: 'sweep', x: -5.6, z: -4.1, h: 0.4 }); add(MAN({ prop: 'broom' }), { act: 'sweep', x: 8.4, z: -4.2, h: 0.9 });
  for (const s of [-1, 1]) add(MAN({ coat: 0x34507c, legs: 0xf2e6cf, hat: 'tricorn', hatc: 0x2b2430, cuff: 0xd9523c, waist: 0xf2e6cf, prop: 'halberd', beard: 0, stern: true }), { act: 'guard', x: 5 + s * 2.6, z: -29.8, y: 17.1, h: 0.1 });
  add(cast({ cloth: 'robe', coat: 0x2f2a3a, hat: 'wig', skin: 0xf0c29c, trim: 0xc23b33, prop: 'cane', stern: true, nose: 1.2 }), { act: 'listen', x: 3.6, z: -28.2, y: 17.05, h: 0.3, mood: 3, prop: 'cane' });
  add(LADY({}), { act: 'talk', x: 9.8, z: 2.6, h: 1.2 }); add(LADY({ shawl: 0xd9523c }), { act: 'talk', x: 11.0, z: 3.0, h: -1.85 });
  add(MAN({ s: 0.66, beard: 0, fat: 1, hat: 'cap' }), { act: 'run', path: ring(0.4, 1.6, 3.3), sp: 2.1 }); add(LADY({ s: 0.62, apron: null }), { act: 'run', path: ring(0.4, 1.6, 3.4), sp: 2.05, t0: 3.6 });
  function ring(x, z, R) { const p = []; for (let i = 0; i <= 28; i++) p.push([x + Math.sin(i / 28 * 2 * PI) * R, z + Math.cos(i / 28 * 2 * PI) * R, 2.04]); p.loop = true; return p; }

  // dog
  const dog = bones(3); { const D = { col: hex(0xb9743c), mat: CLOTH }; B.bone = dog; B.ball(0, 0.42, 0, 0.15, 0.16, 0.34, 9, D); for (const x of [-0.08, 0.08]) for (const z of [-0.2, 0.2]) B.limb([x, 0.36, z], [x, 0.04, z], 0.05, 0.035, 5, D); B.bone = dog + 1; B.ball(0, 0.06, 0.05, 0.12, 0.12, 0.13, 8, D); B.limb([0, 0.03, 0.12], [0, 0.0, 0.26], 0.07, 0.045, 6, { col: hex(0xf2e2c4), mat: CLOTH }); B.ball(0, 0.02, 0.31, 0.03, 0.03, 0.025, 5, { col: 0x2b2028 }); for (const s of [-1, 1]) { B.ball(s * 0.11, 0.07, 0.02, 0.035, 0.1, 0.06, 6, { col: hex(0x7d4a28), mat: CLOTH }); B.ball(s * 0.05, 0.1, 0.16, 0.014, 0.018, 0.012, 4, { col: 0x2b2028 }); } B.bone = dog + 2; B.limb([0, 0, 0], [0, 0.26, -0.16], 0.04, 0.02, 5, D); }

  // ---------- boats ----------
  const boats = [];
  function hull(L, W, H, cA, cB, o = {}) {
    const beam = (u) => (W / 2) * Math.pow(Math.sin(PI * clamp(u * 0.86 + (o.transom ?? 0.1))), 0.62), sheer = (u) => H * (1 + 0.42 * Math.pow(Math.abs(u * 2 - 1), 2.4)), A = hex(cA), Bc = hex(cB), rim = hex(0xf0dfbd);
    const f = (k, d) => (u, v) => { const a = v * PI, b = beam(u) * k, s = Math.pow(Math.sin(a), 0.6); return [(u - 0.5) * L * (0.97 + 0.03 * k), sheer(u) - s * (sheer(u) + d * Math.pow(Math.sin(PI * u), 0.4)), Math.cos(a) * b]; };
    B.patch(18, 14, f(1, 0.45), { mat: WOOD, flip: false, colf: (u, v) => { const e = Math.min(v, 1 - v); return e < 0.08 ? rim : e < 0.2 ? Bc : A; } });
    B.patch(16, 10, f(0.9, -0.12), { mat: WOOD, col: hex(0xa67a4e), flip: true });
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) { const u0 = i / 14, u1 = (i + 1) / 14; B.limb([(u0 - 0.5) * L, sheer(u0), s * beam(u0)], [(u1 - 0.5) * L, sheer(u1), s * beam(u1)], 0.055 * (o.rim ?? 1), 0.055 * (o.rim ?? 1), 5, { col: rim, mat: WOOD, round: false }); }
    return { beam, sheer };
  }
  const boat = (x, z, h, o) => { const b = bones(1); boats.push({ b, x, z, h, ph: r() * 9, m: o.m ?? 1, sail: o.sail }); B.bone = b; return b; };
  const row = (x, z, h, a, b) => { boat(x, z, h, {}); hull(3.6, 1.45, 0.55, a, b); for (const q of [-0.8, 0.2, 1]) B.box(q, 0.32, 0, 0.3, 0.07, 1.15, { col: hex(0xc79a66), mat: WOOD, skip: '' }); for (const s of [-1, 1]) B.limb([-1, 0.55, s * 0.4], [1.3, 0.62, s * 0.55], 0.03, 0.03, 4, { col: hex(0xd9b484), mat: WOOD }); };
  const smack = (x, z, h, a, b, sc, o = {}) => { boat(x, z, h, o); const L = 6.6, q = hull(L, 2.3, 0.85, a, b); B.box(-0.2, 0.32, 0, 4.4, 0.08, 1.7, { col: hex(0xc79a66), mat: WOOD }); B.box(-1.7, 0.4, 0, 1.3, 1.0, 1.2, { col: hex(0xf3e4c4), mat: WOOD }); B.box(-1.7, 1.4, 0, 1.5, 0.1, 1.4, { col: hex(b), mat: WOOD, skip: '' }); B.box(-1.04, 0.75, 0, 0.03, 0.4, 0.7, { col: 0x3b5561, mat: 4, em: 1 });
    B.limb([0.6, 0.3, 0], [0.6, 6.2, 0], 0.09, 0.05, 6, w(0x9a6a40)); B.limb([0.55, 1.5, 0], [-2.7, 1.9, 0], 0.06, 0.04, 5, w(0x9a6a40)); B.limb([L / 2, 1.2, 0], [0.6, 6, 0], 0.014, 0.014, 3, w(0x6b5a4a)); for (const s of [-1, 1]) B.limb([0.3, 0.9, s * 1.05], [0.6, 5.6, 0], 0.014, 0.014, 3, w(0x6b5a4a));
    if (o.sail) { const sc2 = hex(sc); B.patch(6, 8, (u, v) => { const wd = lerp(3.1, 0.25, v); return [0.5 - u * wd, lerp(1.75, 5.9, v) + (1 - v) * u * 0.3, Math.sin(u * PI) * 0.55 * (1 - v * 0.7)]; }, { mat: CLOTH, double: true, dir: 1, colf: (u, v) => shade(sc2, 0.94 + 0.12 * ((v * 5) % 1 > 0.5 ? 1 : 0)) }); B.patch(4, 6, (u, v) => { const x0 = lerp(3.2, 0.7, v), wd = lerp(2.2, 0.05, v); return [x0 - u * wd, lerp(1.4, 5.6, v), Math.sin(u * PI) * 0.35 * (1 - v)]; }, { mat: CLOTH, double: true, dir: 1, col: hex(0xf8ecd2) }); }
    else { B.limb([0.4, 1.72, 0], [-2.6, 2.1, 0], 0.17, 0.12, 7, { col: hex(sc), mat: CLOTH }); }
    B.quad([0.6, 5.9, 0], [-0.2, 5.95, 0], [-0.2, 6.35, 0], [0.6, 6.4, 0], { col: hex(b), mat: CLOTH, double: true, sway: 0.4, swayTop: 0.4 }); for (let i = 0; i < 4; i++) B.ball(1.6 + r.range(-0.4, 0.4), 0.5, r.range(-0.4, 0.4), 0.16, 0.14, 0.16, 6, { col: hex(0xe2703a) }); };
  row(-20.9, 15.4, 0.25, 0xd9523c, 0xf4e7cb); row(-16.1, 17.8, 2.9, 0x2f7f86, 0xe9ac3c); row(-10.6, 14.2, 0.05, 0xf0dfbd, 0x34507c); row(-39.5, 19.2, 1.2, 0xe9ac3c, 0x2f7f86); row(5, 14.6, 1.45, 0x5a8a56, 0xf4e7cb); row(6.2, 18.6, 1.3, 0xd98256, 0x34507c);
  smack(-16, 22.2, 1.5, 0x34507c, 0xe9ac3c, 0xe8d6ac); smack(-21.5, 21, 1.72, 0xf0dfbd, 0xb8473a, 0xc9673f); smack(-0.2, 18.2, 1.55, 0x2f7f86, 0xf4e7cb, 0xe8d6ac); smack(30.5, 24.5, 2.5, 0xb8473a, 0xf4e7cb, 0xe8d6ac);
  smack(-6, 33, 0.35, 0x86465e, 0xf4e7cb, 0xe39a3f, { sail: true, m: 1.4 }); smack(-52, 38, 0.6, 0x34507c, 0xf4e7cb, 0xf4e7cb, { sail: true, m: 1.4 }); smack(-78, -40, 0.4, 0x34507c, 0xf4e7cb, 0xd9673f, { sail: true, m: 1.4 }); smack(70, -78, 2.8, 0x34507c, 0xf4e7cb, 0xf4e7cb, { sail: true, m: 1.4 });
  { // the merchantman at the quay
    boat(18.9, 17.4, 0.02, { m: 0.35 }); B.push().sc(1.15); hull(15, 4.4, 2.0, 0x5a3a2c, 0xe0a13a, { rim: 2, transom: 0.16 }); B.box(0, 1.35, 0, 11.5, 0.1, 3.3, { col: hex(0xc79a66), mat: WOOD }); B.box(-5.2, 1.4, 0, 3.2, 1.5, 3.3, { col: hex(0x7c4a34), mat: WOOD }); B.box(-5.2, 2.9, 0, 3.5, 0.14, 3.6, { col: hex(0xe0a13a), mat: WOOD, skip: '' }); for (const q of [-1, 0, 1]) B.box(-6.83, 1.9, q * 0.9, 0.05, 0.6, 0.55, { col: 0x3b5561, mat: 4, em: 1 }); for (const q of [-5.9, -4.6]) for (const s of [-1, 1]) B.box(q, 1.95, s * 1.67, 0.55, 0.55, 0.05, { col: 0x3b5561, mat: 4, em: 1 });
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) B.limb([-6.8 + i * 0.55, 3.04, s * 1.7], [-6.8 + i * 0.55, 3.55, s * 1.7], 0.04, 0.04, 4, w(0xe0a13a)); for (const s of [-1, 1]) B.limb([-6.9, 3.55, s * 1.7], [-3.4, 3.55, s * 1.7], 0.05, 0.05, 4, w(0xe0a13a));
    for (const [mx, h] of [[-1.6, 13], [3.4, 11.5]]) { B.limb([mx, 1.2, 0], [mx, h, 0], 0.2, 0.09, 7, w(0x8a5c3a)); B.lathe([[0, 0], [0, 0]], 3, w(0)); for (const [yy, l] of [[h * 0.5, 2.9], [h * 0.76, 2.2]]) { B.limb([mx + 0.2, yy, -l], [mx + 0.2, yy, l], 0.09, 0.09, 5, w(0x8a5c3a)); for (let i = 0; i < 8; i++) { const a = -l + 2 * l * i / 8 + 0.08, bb = a + 2 * l / 8 - 0.12; B.limb([mx + 0.24, yy - 0.2 - (i % 2) * 0.05, a], [mx + 0.24, yy - 0.2 - ((i + 1) % 2) * 0.05, bb], 0.23, 0.2, 6, { col: hex(0xf3e4c4), mat: CLOTH }); } }
      B.lathe([[0.42, 0], [0.5, 0.5]], 8, { col: 0x6b4630, mat: WOOD }); for (const s of [-1, 1]) for (const d of [-0.9, 0, 0.9]) B.limb([mx + d, 2.2, s * 2.05], [mx, h * 0.74, 0], 0.02, 0.02, 3, w(0x5a4a40)); B.patch(8, 1, (u, v) => [mx - u * 2.3, h + 0.28 + (v - 0.5) * 0.62 * (1 - u * 0.85) + Math.sin(u * 6) * 0.1 * u, Math.sin(u * 7 + mx) * 0.24 * u], { col: hex(mx < 0 ? 0xd9523c : 0x2f7f86), mat: CLOTH, double: true, swayf: (u) => u }); }
    B.limb([6.4, 2.4, 0], [10, 4.1, 0], 0.13, 0.06, 6, w(0x8a5c3a)); B.limb([9.8, 4, 0], [3.4, 11, 0], 0.02, 0.02, 3, w(0x5a4a40)); B.limb([3.4, 11.2, 0], [-1.6, 12.6, 0], 0.02, 0.02, 3, w(0x5a4a40)); B.limb([-1.6, 12.6, 0], [-6.8, 3.5, 0], 0.02, 0.02, 3, w(0x5a4a40)); for (const [bx, bz] of [[0.8, 0.6], [1.5, -0.4], [0.6, -0.8]]) B.box(bx, 1.45, bz, 0.8, 0.7, 0.8, w(0xb98a58)); B.box(-6.9, 3.6, 0, 0.3, 0.45, 0.3, { col: hex(0xffd98a), mat: LAMP, em: 1, skip: '' }); B.pop();
  }
  // windmill sails
  const mill = bones(1); B.bone = mill; { B.ball(0, 0, 0, 0.36, 0.36, 0.3, 8, w(0x5e3f2d)); for (let i = 0; i < 4; i++) { B.push().rz(i * PI / 2 + 0.2); B.limb([0, 0, 0], [0, 6.6, 0], 0.13, 0.07, 5, w(0x6b4630)); B.quad([0.12, 1.3, 0.05], [1.35, 1.3, -0.12], [1.35, 6.4, -0.12], [0.12, 6.4, 0.05], { col: hex(i % 2 ? 0xf8ecd2 : 0xf0dcb4), mat: CLOTH, double: true }); for (let j = 0; j < 6; j++) B.limb([-0.12, 1.4 + j * 0.98, 0.02], [1.4, 1.4 + j * 0.98, -0.08], 0.035, 0.035, 4, w(0x6b4630)); B.pop(); } }
  // gulls
  const gulls = []; for (let i = 0; i < 12; i++) { const b = bones(3); gulls.push({ b, R: r.range(9, 26), y: r.range(13, 24), cx: r.range(-22, 26), cz: r.range(6, 30), sp: r.range(0.16, 0.3) * r.sign(), ph: r() * 9 }); const W = { col: hex(0xfffaf0), mat: CLOTH }; B.bone = b; B.ball(0, 0, 0, 0.13, 0.12, 0.36, 7, W); B.ball(0, 0.04, 0.34, 0.09, 0.09, 0.12, 6, W); B.limb([0, 0.03, 0.44], [0, 0.0, 0.56], 0.035, 0.015, 4, { col: hex(0xe9a93c) }); for (const [j, s] of [[1, 1], [2, -1]]) { B.bone = b + j; B.quad([0, 0, 0.16], [s * 0.62, 0.05, 0.2], [s * 0.62, 0.05, -0.1], [0, 0, -0.18], { ...W, double: true }); B.quad([s * 0.62, 0.05, 0.2], [s * 1.2, 0, -0.06], [s * 1.2, 0, -0.12], [s * 0.62, 0.05, -0.1], { col: hex(0x8f98a5), mat: CLOTH, double: true }); } }

  // ---------- animation ----------
  const rows = Math.ceil(nb / 64), data = new Float32Array(192 * rows * 4), tex = new THREE.DataTexture(data, 192, rows, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const set = (i, m) => { const e = m.elements, o = i * 12; data[o] = e[0]; data[o + 1] = e[4]; data[o + 2] = e[8]; data[o + 3] = e[12]; data[o + 4] = e[1]; data[o + 5] = e[5]; data[o + 6] = e[9]; data[o + 7] = e[13]; data[o + 8] = e[2]; data[o + 9] = e[6]; data[o + 10] = e[10]; data[o + 11] = e[14]; };
  const eu = new THREE.Euler(), M = () => new THREE.Matrix4(), root = M(), body = M(), tmp = M(), par = M(), loc = M();
  const joint = (out, p, x, y, z, rx, ry, rz) => { eu.set(rx, ry, rz, 'YXZ'); loc.makeRotationFromEuler(eu); loc.setPosition(x, y, z); return out.multiplyMatrices(p, loc); };
  for (const a of actors) { if (a.y === undefined && a.x !== undefined) a.y = heightAt(a.x, a.z); if (a.path) { let L = 0; a.cum = [0]; for (let i = 1; i < a.path.length; i++) { L += Math.hypot(a.path[i][0] - a.path[i - 1][0], a.path[i][1] - a.path[i - 1][1]); a.cum.push(L); } a.L = L; a.t0 = a.t0 ?? r() * L * 2; } }
  function onPath(a, s) { const c = a.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++; const t = clamp((s - c[i - 1]) / (c[i] - c[i - 1] || 1)), p = a.path[i - 1], q = a.path[i]; return [lerp(p[0], q[0], t), lerp(p[2], q[2], t), lerp(p[1], q[1], t), Math.atan2(q[0] - p[0], q[1] - p[1])]; }
  const pose = { lean: 0, sway: 0, tw: 0, hx: 0, hy: 0, bob: 0, aL: [0, 0, 0], aR: [0, 0, 0], lL: [0, 0], lR: [0, 0] };
  const goosePos = { x: 0, z: 0, h: 0, s: 0 };
  function update(t) {
    for (const a of actors) {
      const p = pose, q = t * a.sp + a.ph, S = Math.sin; p.lean = 0; p.sway = 0; p.tw = 0; p.hx = 0; p.hy = 0; p.bob = 0; p.aL = [0.05, 0.12, -0.2]; p.aR = [0.05, 0.12, -0.2]; p.lL = [0, 0]; p.lR = [0, 0]; let drop = 0;
      let x = a.x, y = a.y, z = a.z, h = a.h;
      if (a.act === 'walk' || a.act === 'run') {
        const v = a.act === 'run' ? 1 : 1.05, d = t * v * a.sp + a.t0; let s, dir = 1; if (a.path.loop) s = d % a.L; else { s = d % (a.L * 2); if (s > a.L) { s = a.L * 2 - s; dir = -1; } }
        [x, y, z, h] = onPath(a, s); if (dir < 0) h += PI; if (a.hs === undefined) a.hs = h; let dh = ((h - a.hs + PI * 3) % (2 * PI)) - PI; a.hs += dh * 0.14; h = a.hs; if (a.hold === 'goose') { goosePos.s = s; goosePos.dir = dir; goosePos.a = a; }
        const f = d * (a.act === 'run' ? 3.6 : 4.3) / (a.s * 0.9), am = a.act === 'run' ? 0.85 : 0.5; p.lL = [S(f) * am, Math.max(0, S(f + 1.9)) * 1.0]; p.lR = [-S(f) * am, Math.max(0, S(f + 1.9 + PI)) * 1.0]; p.aL = [-S(f) * am * 0.9, 0.12, -0.35]; p.aR = [S(f) * am * 0.9, 0.12, -0.35]; p.bob = Math.abs(S(f)) * 0.035; p.lean = a.act === 'run' ? 0.22 : 0.07; p.sway = S(f) * 0.035; p.tw = S(f) * 0.08; p.hy = S(q * 0.4) * 0.35;
        if (a.hold === 'carry') { p.aL = [-0.75, 0.05, -0.85]; p.aR = [-0.75, 0.05, -0.85]; p.lean = -0.04; } else if (a.hold === 'shoulder') { p.aR = [-2.5, 0.35, -0.9]; p.lean = 0.16; p.hy = 0.3; } else if (a.hold === 'arm') { p.aR = [-0.35 + S(f) * 0.08, 0.16, -0.5]; } else if (a.hold === 'cane') { p.aR = [-0.5 + S(f * 0.5) * 0.2, 0.1, -0.35]; p.lean = 0.16; } else if (a.hold === 'goose') { p.aR = [-0.4, 0.2, -1.7]; p.aL = [-0.55, -0.1, -1.5]; p.hy = 0.35 + S(q * 0.7) * 0.4; }
      } else if (a.act === 'cry') { p.aL = [-1.15, 0.28, -0.5]; p.aR = [-1.15, 0.28, -0.5]; const g = Math.max(0, S(t * 0.55)); p.hx = -0.06 + S(t * 3.1) * 0.05; p.hy = S(t * 0.6) * 0.45; p.lean = -0.05 + S(t * 1.1) * 0.03; p.bob = Math.abs(S(t * 1.4)) * 0.012; p.tw = S(t * 0.6) * 0.12; if (g > 0.72) { p.aL = [-2.7 + S(t * 6) * 0.12, 0.35, -0.25]; }
      } else if (a.act === 'listen') { p.sway = S(q * 0.7) * 0.035; p.tw = S(q * 0.5) * 0.06; p.hx = -0.14 + S(q * 0.9) * 0.05; p.hy = S(q * 0.45) * 0.4; p.lL[0] = 0.04; p.lR[0] = -0.04; const m = a.mood % 5; if (a.prop === 'basket') p.aR = [-0.35, 0.16, -0.6]; else if (a.prop === 'cane') p.aR = [-0.45, 0.1, -0.3]; else if (m === 1) { p.aL = [-0.62, -0.42, -1.75]; p.aR = [-0.55, -0.42, -1.7]; } else if (m === 2) { p.aL = [-2.7 + S(q * 5) * 0.2, 0.2, -0.3]; } else if (m === 3) { p.aL = [0.45, 0.65, -1.5]; p.aR = [0.45, 0.65, -1.5]; } else if (m === 4) { p.aR = [-1.5, -0.2, -2.1]; }
      } else if (a.act === 'vend') { p.lean = 0.12 + S(q * 0.6) * 0.06; p.aL = [-0.9 + S(q * 1.7) * 0.35, 0.3, -0.7 + S(q * 1.7 + 1) * 0.4]; p.aR = [-0.75 + S(q * 1.2) * 0.25, 0.25, -0.6]; p.hy = S(q * 0.7) * 0.5; p.tw = S(q * 0.6) * 0.2;
      } else if (a.act === 'browse') { p.lean = 0.14 + S(q * 0.5) * 0.05; p.hx = 0.18; p.hy = S(q * 0.6) * 0.3; p.aL = [-0.95 + S(q * 1.1) * 0.25, 0.1, -0.5]; p.aR = a.prop ? [-0.35, 0.16, -0.7] : [0.1, 0.14, -0.3];
      } else if (a.act === 'talk') { p.aR = [-0.6 + S(q * 2.1) * 0.35, 0.2, -1.2 + S(q * 1.7) * 0.4]; p.aL = [-0.4, 0.3, -1.3]; p.hy = S(q * 0.8) * 0.2; p.lean = S(q * 0.6) * 0.06; p.hx = S(q * 2.2) * 0.07;
      } else if (a.act === 'sit') { drop = 0.34; p.lL = [-1.45, 1.4]; p.lR = [-1.35, 1.35]; const up = Math.max(0, S(q * 0.7)) ** 3; p.aR = [-0.8 - up * 0.75, 0.05, -0.9 - up * 0.9]; p.aL = [-0.75, 0.1, -0.7]; p.lean = 0.1 - up * 0.14; p.hx = -up * 0.25; p.hy = S(q * 0.6) * 0.4;
      } else if (a.act === 'fish') { drop = 0.72; p.lL = [-1.5, 1.5]; p.lR = [-1.45, 1.35]; p.aL = [-0.9, -0.2, -0.6]; p.aR = [-0.95, -0.15, -0.5]; p.lean = 0.12; p.hx = 0.12 + S(q * 0.5) * 0.06;
      } else if (a.act === 'sweep') { const k = S(q * 2.2); p.lean = 0.26; p.tw = k * 0.35; p.aL = [-0.7, -0.15, -0.75]; p.aR = [-0.95, -0.2, -0.35]; p.hx = 0.2; p.lL[0] = 0.15; p.lR[0] = -0.2; h += k * 0.1;
      } else if (a.act === 'guard') { p.aR = [-0.35, 0.3, -0.75]; p.hy = S(q * 0.35) * 0.5; }
      if (a.act === 'run') y += Math.abs(S(t * a.sp * 3.6 / a.s)) * 0.06;
      eu.set(0, h, 0); root.makeRotationFromEuler(eu); root.scale(new THREE.Vector3(a.s, a.s, a.s)); root.setPosition(x, y, z);
      const hy = HIP + p.bob - drop, b = a.b; joint(body, root, 0, hy, 0, p.lean, p.tw, p.sway); set(b, body); joint(tmp, body, 0, 0.6, 0.01, p.hx - p.lean * 0.6, p.hy, -p.sway); set(b + 1, tmp);
      joint(tmp, body, 0.235, 0.46, 0, p.aL[0], 0, p.aL[1]); set(b + 2, tmp); joint(par, tmp, 0, -0.31, 0, p.aL[2], 0, 0); set(b + 3, par);
      joint(tmp, body, -0.235, 0.46, 0, p.aR[0], 0, -p.aR[1]); set(b + 4, tmp); joint(par, tmp, 0, -0.31, 0, p.aR[2], 0, 0); set(b + 5, par);
      const ho = a.hold; if (a.act === 'cry') joint(tmp, body, 0, 0.36, 0.52, -0.25, 0, 0); else if (ho === 'carry') joint(tmp, body, 0, 0.12, 0.44, 0, 0, 0); else if (ho === 'shoulder') joint(tmp, body, -0.2, 0.68, -0.05, 0, 0.25, 0.1); else if (ho === 'goose') joint(tmp, body, -0.16, 0.2, 0.24, S(q * 3) * 0.05, 0.35, 0.05); else if (a.act === 'guard' || ho === 'arm' || a.prop === 'basket' || a.prop === 'cane' || ho === 'cane') { tmp.copy(par); const e = tmp.elements, X = e[4] * -0.29 + e[12], Y = e[5] * -0.29 + e[13], Z = e[6] * -0.29 + e[14]; tmp.copy(root); tmp.setPosition(X, Y - (a.prop === 'basket' || (ho === 'arm') ? 0.02 : 0), Z); if (a.prop === 'basket') { tmp.elements[13] -= 0.3 * a.s; } } else if (a.act === 'fish') { tmp.copy(root); tmp.setPosition(x, y + 0.62, z + 0.35); } else { joint(tmp, par, 0, -0.29, 0.03, a.act === 'sweep' ? 0.9 : -(p.aR[0] + p.aR[2] + p.lean), 0, a.act === 'sweep' ? 0.15 : 0); } set(b + 10, tmp);
      joint(tmp, root, 0.1, hy, 0, p.lL[0], 0, 0.02); set(b + 6, tmp); joint(par, tmp, 0, -0.42, 0, p.lL[1], 0, 0); set(b + 7, par); joint(tmp, root, -0.1, hy, 0, p.lR[0], 0, -0.02); set(b + 8, tmp); joint(par, tmp, 0, -0.42, 0, p.lR[1], 0, 0); set(b + 9, par);
    }
    // geese follow the man with the goose, two of them have opinions of their own
    for (const g of geese) { let x, z, h, y = 2.04; const S = Math.sin; if (g.i < 3 && goosePos.a) { const a = goosePos.a, s = clamp(goosePos.s - goosePos.dir * (1.5 + g.i * 1.05), 0.01, a.L - 0.01); [x, y, z, h] = onPath(a, s); if (goosePos.dir < 0) h += PI; const o = S(g.i * 2.1 + t * 0.4) * 0.35; x += Math.cos(h) * o; z -= Math.sin(h) * o; } else { x = [2.9, 4.2][g.i - 3] ?? 0; z = [9.7, 5.6][g.i - 3] ?? 0; h = [-1.9, 0.9][g.i - 3] + S(t * 0.3 + g.ph) * 0.5; }
      if (g.h === undefined) g.h = h; g.h += (((h - g.h + PI * 3) % (2 * PI)) - PI) * 0.1; const mv = g.i < 3 ? 1 : 0.15; eu.set(0, g.h, S(t * 7 + g.ph) * 0.09 * mv); root.makeRotationFromEuler(eu); root.scale(new THREE.Vector3(1.05, 1.05, 1.05)); root.setPosition(x, y, z); set(g.b, root); const pk = g.i >= 3 ? Math.max(0, S(t * 0.8 + g.ph)) ** 4 : 0; joint(tmp, root, 0, 0.46, 0.24, S(t * 3.5 + g.ph) * 0.12 + pk * 1.7, S(t * 0.9 + g.ph) * 0.3, 0); set(g.b + 1, tmp); }
    { const S = Math.sin; eu.set(0, 2.35, 0); root.makeRotationFromEuler(eu); root.scale(new THREE.Vector3(1.15, 1.15, 1.15)); root.setPosition(3.35, 2.04, 8.6); set(dog, root); joint(tmp, root, 0, 0.56, 0.3, -0.15 + S(t * 1.3) * 0.08, S(t * 0.7) * 0.3, S(t * 0.5) * 0.2); set(dog + 1, tmp); joint(tmp, root, 0, 0.48, -0.3, 0, 0, S(t * 9) * 0.6); set(dog + 2, tmp); }
    for (const b of boats) { const S = Math.sin, dx = b.sail ? S(t * 0.02 + b.ph) * 6 : 0; eu.set(S(t * 0.9 + b.ph) * 0.045 * b.m + (b.sail ? 0.1 : 0), b.h + S(t * 0.3 + b.ph) * 0.03, S(t * 0.7 + b.ph * 2) * 0.03 * b.m, 'YXZ'); root.makeRotationFromEuler(eu); root.setPosition(b.x + dx, S(t * 0.8 + b.ph) * 0.07 * b.m - 0.02, b.z + dx * 0.2); set(b.b, root); }
    { eu.set(0, 0.75, 0); root.makeRotationFromEuler(eu); root.setPosition(-47.5, 11.8, -21.5); joint(tmp, root, 0, 8.92, 3.0, 0, 0, -t * 0.45); set(mill, tmp); }
    for (const g of gulls) { const a = t * g.sp + g.ph, S = Math.sin, dir = Math.sign(g.sp); eu.set(0, a + (dir > 0 ? PI / 2 : -PI / 2), -dir * 0.35, 'YXZ'); root.makeRotationFromEuler(eu); root.scale(new THREE.Vector3(1.25, 1.25, 1.25)); root.setPosition(g.cx + S(a) * g.R, g.y + S(t * 0.5 + g.ph) * 1.2, g.cz + Math.cos(a) * g.R * 0.7); set(g.b, root); const f = S(t * 6 + g.ph) * 0.5 * clamp(S(t * 0.7 + g.ph) + 0.6); joint(tmp, root, 0.08, 0.03, 0, 0, 0, 0.15 + f); set(g.b + 1, tmp); joint(tmp, root, -0.08, 0.03, 0, 0, 0, -0.15 - f); set(g.b + 2, tmp); }
    tex.needsUpdate = true;
  }
  update(0);
  return { geo: B.geometry(), tris: B.I.n / 3, bones: tex, update, people: actors.length, boats };
}
