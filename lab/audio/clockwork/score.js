// The score: one 32-bar tune, three harmonisations, and a 16-bar interlude. Data only, plus the helpers that read it.
// "Canon" is Greek for "rule". The tune is built so a second voice can follow it to the letter, one bar behind.
// Lengths are in quavers, eight to a bar.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (s) => { const [, l, a, o] = /^([A-G])([#b]?)(\d)$/.exec(s); return PC[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + (+o + 1) * 12; };
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const bar = (s) => { let at = 0; const out = []; for (const w of s.trim().split(/\s+/)) { const [n, l] = w.split(':'); if (n !== 'r') out.push({ m: midi(n), at, len: +l }); at += +l; } if (at !== 8) throw Error(`bar is ${at} quavers: ${s}`); return out; };
const lines = (s) => s.split('|').map(bar);

// LET--- ter of the | LAW: up a fifth, one tooth too far (the C sharp), back, and home to exactly where it began.
const MOTTO = 'G5:3 D6:1 C#6:2 D6:2';
const HEAD = `${MOTTO} | G5:4 A5:2 B5:2 | C6:3 E6:1 D6:2 B5:2 | A5:4 F#5:2 D5:2 | ${MOTTO} | E6:4 E6:2 F#6:2`;
const HOME = 'G6:3 F#6:1 E6:2 C6:2 | B5:2 A5:2 G5:4';
export const TUNE_TEXT = [
  `${HEAD} | G6:3 F#6:1 E6:2 D6:2 | B5:4 A5:4`,
  `${HEAD} | ${HOME}`,
  'B5:4 G5:2 E5:2 | D6:4 B5:2 G5:2 | F#6:4 D6:2 B5:2 | D6:6 r:2 | A5:3 C6:1 F6:2 C6:2 | E6:4 D6:2 C6:2 | C6:3 B5:1 A5:2 F#5:2 | A5:4 C#6:2 D6:2',
  `${HEAD} | ${HOME}`,
];
export const TUNE = TUNE_TEXT.flatMap(lines);
// G minor. The motto keeps every one of its notes: only the ground beneath it has moved.
const HEADm = `${MOTTO} | G5:4 A5:2 Bb5:2 | C6:3 Eb6:1 D6:2 Bb5:2 | A5:4 F#5:2 D5:2 | ${MOTTO} | Eb6:4 D6:2 F#6:2`;
const HOMEm = 'G6:3 F6:1 Eb6:2 C6:2 | Bb5:2 A5:2 G5:4';
export const TUNE_MINOR = [
  `${HEADm} | G6:3 F6:1 Eb6:2 D6:2 | Bb5:4 A5:4`, `${HEADm} | ${HOMEm}`,
  'Bb5:4 G5:2 Eb5:2 | D6:4 Bb5:2 G5:2 | F6:4 D6:2 Bb5:2 | D6:6 r:2 | Ab5:3 C6:1 F6:2 C6:2 | Eb6:4 D6:2 C6:2 | C6:3 Bb5:1 A5:2 F#5:2 | A5:4 C#6:2 D6:2',
  `${HEADm} | ${HOMEm}`,
].flatMap(lines);

// Chords: one, two or four to a bar. Bars 1 to 32 carry the tune; 33 to 48 are "the works", where only gears play.
const chords = (s) => s.split('|').map((b) => { const c = b.trim().split(/\s+/).map(chord), k = 4 / c.length; return Array.from({ length: 4 }, (_, i) => c[Math.floor(i / k)]); });
const Q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus: [0, 5, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6] };
function chord(s) { const [, r, q, b] = /^([A-G][#b]?)(maj7|m7|m6|dim|sus|m|7|6)?(?:\/([A-G][#b]?))?$/.exec(s), root = midi(r + '3') % 12; return { name: s, root, bass: b ? midi(b + '3') % 12 : root, pcs: Q[q ?? ''].map((i) => (root + i) % 12) }; }
export const CHORDS = {
  fair: chords(`G | Em A | C G/B | Am D | G/D | Em A7 | C D | G D |
    G | Em A | C G/B | Am D | G/D | Em A7 | C D7 | G C |
    Em | G | Bm | D | F | Am F | Am D7 | Am Am A7 D |
    G | Em A | C G/B | Am D | G/D | Em A7 | C D7 | G |
    C | C6 | Bm | Em | Am7 | D | G | G7/F | C/E | Cm/Eb | G/D | E7 | Am | A7 | D | D7`),
  // Low trust: the same tune, heard from E minor.
  wary: chords(`Em7 | Em A | Am G/B | Am Bm | Em/D | Em A7 | Em Bm | Em D |
    Em7 | Em A | Am G/B | Am Bm | Em/D | Em A7 | Em Am | Em/B Em |
    Em | G | Bm | Bm | F | Am F | Am D7 | Am Am A7 D |
    Em7 | Em A | Am G/B | Am Bm | Em/D | Em A7 | Em Am | Em/B Em |
    Am | Am6 | Em | Em/D | C | Bm | Em | Em | Am | F | Em/B | Em | F#dim | A7 | D | D`),
  foul: chords(`Gm | Gm Gm/F | Cm Gm/Bb | Adim D7 | Gm/D | Eb D7 | Cm D7 | Gm D |
    Gm | Gm Gm/F | Cm Gm/Bb | Adim D7 | Gm/D | Eb D7 | Cm D7 | Gm |
    Eb | Gm | Bb | D | Fm | Cm Adim | Cm D7 | Adim Adim A7 D |
    Gm | Gm Gm/F | Cm Gm/Bb | Adim D7 | Gm/D | Eb D7 | Cm D7 | Gm |
    Gm | Gm/F | Eb | Eb | Cm | Cm | D | D | Gm | Fm/Ab | Eb | Cm | Ab | Adim | D | D7`),
};
export const FORM = 48;
export const tuneOf = (key) => (key === 'foul' ? TUNE_MINOR : TUNE);

// Place chord tones in [lo, hi], moving each voice as little as possible from the last chord.
export function voice(pcs, lo, hi, prev) {
  const three = pcs.length > 3 ? [pcs[0], pcs[1], pcs[3]] : pcs; let best = null, cost = 1e9;
  for (let base = lo; base <= hi; base++) for (let k = 0; k < 3; k++) {
    if (base % 12 !== three[k]) continue; const v = [base]; for (let j = 1; j < 3; j++) { let n = v[j - 1] + 1; while (n % 12 !== three[(k + j) % 3]) n++; v.push(n); }
    if (v[2] > hi) continue; const c = prev ? v.reduce((s, x, i) => s + Math.abs(x - prev[i]), 0) : Math.abs(v[1] - (lo + hi) / 2); if (c < cost) { cost = c; best = v; }
  }
  return best ?? three.map((p) => lo + ((p - lo) % 12 + 12) % 12).sort((a, b) => a - b);
}
export const near = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12; // lowest note of that name at or above lo
