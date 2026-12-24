// node --test lab/audio/clockwork/test.mjs   The parts of the music that can be checked on paper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bake } from './bake.js';
import { TUNE, TUNE_MINOR, CHORDS, FORM, voice, tuneOf } from './score.js';

const at = (tune, q) => { const b = tune[Math.floor(q / 8)], x = b?.find((n) => n.at <= q % 8 && q % 8 < n.at + n.len); return x && { ...x, fresh: x.at === q % 8 }; };
const SHARP = new Set([1, 11]), MILD = new Set([2, 10, 6]); // semitone clashes; then seconds, sevenths and tritones
export function canon(tune, lag = 8, shift = -12) { // the follower: same notes, `lag` quavers late, `shift` semitones away
  let beats = 0; const bad = [], sharp = []; for (let q = lag; q < 256; q += lag % 2 ? 1 : 2) { const a = at(tune, q), b = at(tune, q - lag); if (!a || !b) continue; beats++; const i = Math.abs(a.m - b.m - shift) % 12; if (SHARP.has(i)) sharp.push(q); if (MILD.has(i)) bad.push(`bar ${Math.floor(q / 8) + 1} beat ${q % 8 / 2 + 1}: ${i}`); }
  return { beats, bad, sharp };
}
const against = (tune, table) => { let on = 0, n = 0; const off = []; tune.forEach((b, i) => { for (const x of b) if (x.at % 4 === 0 && x.m !== 85) { // the C sharp is the one tooth meant to be wrong
 n++; const c = table[i][x.at / 2]; if (c.pcs.includes(x.m % 12)) on++; else off.push(`${i + 1}:${x.at / 2 + 1} ${c.name}`); } }); return { share: on / n, off }; };

test('32 bars of tune, 48 of harmony, inside a music box comb', () => { for (const t of [TUNE, TUNE_MINOR]) { assert.equal(t.length, 32); for (const n of t.flat()) assert.ok(n.m >= 74 && n.m <= 91); } for (const k in CHORDS) assert.equal(CHORDS[k].length, FORM); });
test('the follower obeys to the letter and still agrees with the tune', () => { const r = canon(TUNE); console.log('canon, one bar behind', r.beats, 'beats, mild', r.bad.length, 'sharp', r.sharp.length); assert.equal(r.sharp.length, 0); assert.ok(r.bad.length / r.beats < 0.12); });
test('strong beats of the tune belong to their chords', () => { for (const k in CHORDS) { const r = against(tuneOf(k), CHORDS[k]); console.log(k, r.share.toFixed(2), r.off.join(', ')); assert.ok(r.share > 0.85, k); } });
test('voices move by small steps', () => { for (const k in CHORDS) { let p, s = 0, n = 0; for (const b of CHORDS[k]) for (const c of b) { const v = voice(c.pcs, 55, 71, p); if (p) { s += v.reduce((q, x, i) => q + Math.abs(x - p[i]), 0) / 3; n++; } p = v; } assert.ok(s / n < 2.5, `${k} ${s / n}`); } });
test('obeying a quaver late is sly, not sour', () => { const r = canon(TUNE, 9); console.log('dodge', r.beats, 'quavers, mild', r.bad.length, 'sharp', r.sharp.length); assert.ok(r.sharp.length / r.beats < 0.05); });
test('every sound is finite, and no loop has a step or a dip where it joins', () => {
  const bank = bake(), e = (c, a, n) => { let s = 0; for (let i = 0; i < n; i++) s += c[(a + i + c.length) % c.length] ** 2; return Math.sqrt(s / n); };
  for (const [k, b] of Object.entries(bank)) for (const c of b.ch) { assert.ok(c.every(Number.isFinite), k); if (!b.loop && !['sea', 'market', 'tavern', 'rain', 'night'].includes(k)) continue;
    let d = 0; for (let i = 1; i < c.length; i++) d += (c[i] - c[i - 1]) ** 2; const step = Math.abs(c[0] - c.at(-1)) / Math.sqrt(d / c.length), n = Math.round(b.sr * 0.25), join = e(c, -n / 2 | 0, n), local = [-3, -2, 2, 3].map((j) => e(c, j * n, n));
    assert.ok(step < 4, `${k} step ${step}`); assert.ok(join > Math.min(...local) * 0.5 && join < Math.max(...local) * 2, `${k} level ${join} ${local}`); } });
test('every pitched sound is in tune with the note it is filed under', () => { const bank = bake(), cents = []; for (const [k, b] of Object.entries(bank)) { if (!b.root) continue; const c = b.ch[0], n = Math.min(c.length, Math.round(b.sr * 1.2)); let best = [0, 0]; // search a window of 35 cents each way with a single-frequency correlator
  for (let ct = -35; ct <= 35; ct++) { const w = 2 * Math.PI * b.root * 2 ** (ct / 1200) / b.sr; let re = 0, im = 0; for (let i = 0; i < n; i++) { const h = c[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); re += h * Math.cos(w * i); im += h * Math.sin(w * i); } const p = Math.hypot(re, im); if (p > best[0]) best = [p, ct]; } cents.push([k, best[1]]); }
  const off = cents.filter(([, v]) => Math.abs(v) > 6); console.log('tuning', cents.length, 'sounds, outside 6 cents:', off.join(' ') || 'none'); assert.ok(cents.every(([, v]) => Math.abs(v) <= 12)); });
if (process.argv.includes('--late')) for (const [l, s] of [[8, 12], [9, -12], [10, -12], [12, -12], [16, -12], [9, -24]]) { const r = canon(TUNE, l, s); console.log(l, s, 'sharp', r.sharp.length, 'mild', r.bad.length, '/', r.beats); }
