// "To the Letter": the tune, its three harmonies, and the band that plays them. Pure data and note choice, no audio.
// The call leaps a fifth, then a fourth, then a third, each on the same rhythm: a law copied out, closing in on its loophole.
// Fair weather is D mixolydian. Trouble changes ONE letter, F sharp to F. A crisis also flattens B. So the harmony can turn at any half bar.
import { rng } from './dsp.js';
const PC = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
export const midi = (s) => { const [, n, o] = s.match(/^([A-G][#b]?)(\d)$/); return PC[n] + 12 * (Number(o) + 1); };
const tune = (s) => { const out = []; s.trim().split('|').forEach((bar, b) => { let t = 0; for (const x of bar.trim().split(/\s+/)) { const [n, d] = x.split(':'); if (n !== '-') out.push({ at: b * 4 + t, m: midi(n), d: Number(d) }); t += Number(d); } if (Math.abs(t - 4) > 1e-9) throw new Error(`bar ${b + 1} has ${t} beats`); }); return out; };
// A 5 marks an open fifth: the tune is holding a suspension there, and the chord must not give away its answer.
const chord = (s) => { const [, n, q] = s.match(/^([A-G][#b]?)(m|5|)$/), r = PC[n]; return { name: s, root: r, pcs: [r, q === '5' ? r : (r + (q ? 3 : 4)) % 12, (r + 7) % 12] }; };
const chords = (s) => s.trim().split(/[\s|]+/).map(chord);

export const TUNES = { // written in the fair mode; "note:beats"
  call:   tune('D4:1 A4:1.5 G4:.5 F#4:1 | G4:1 C5:1.5 B4:.5 A4:1 | B4:1 D5:1.5 C5:.5 A4:1 | G4:1 F#4:1 E4:2 | D4:1 A4:1.5 G4:.5 F#4:1 | G4:1 C5:1.5 B4:.5 G4:1 | A4:1 G4:.5 E4:.5 C4:1 E4:1 | D4:3 -:1'),
  answer: tune('D4:1 A4:1.5 G4:.5 F#4:1 | G4:1 C5:1.5 B4:.5 A4:1 | B4:1 D5:1.5 E5:.5 D5:1 | C5:1 B4:.5 A4:.5 A4:2 | D5:1 A4:1.5 B4:.5 C5:1 | B4:1 G4:1.5 A4:.5 B4:1 | A4:1 G4:.5 E4:.5 C4:1 E4:1 | D4:3 -:1'),
  open:   tune('D5:2 B4:1.5 C5:.5 | D5:1 E5:1 D5:2 | C5:2 A4:1.5 B4:.5 | C5:1 D5:1 C5:2 | B4:2 G4:1.5 A4:.5 | B4:1 D5:1 F#5:2 | E5:1.5 D5:.5 C5:1 B4:1 | A4:3 -:1'),
  drift:  tune('D4:1 B4:2 A4:1 | G4:1 D5:2 C5:1 | E4:1 C5:2 B4:1 | A4:3 -:1 | D4:1 B4:2 D5:1 | E5:1 D5:2 B4:1 | C5:1 A4:1 G4:1 E4:1 | A4:3 -:1'),
  home:   tune('D5:1 F#5:2 E5:1 | D5:1 B4:2 D5:1 | C5:1 E5:2 D5:1 | C5:1 A4:2 -:1 | B4:1 G4:2 A4:1 | B4:1 D5:2 B4:1 | A4:2 G4:1 E4:1 | D4:3 -:1'),
};
export const HARMONY = { // two chords a bar
  fair: {
    call: chords('D D | C Am | G D | Em Am | D Bm | C G5 | Am C | D D'), answer: chords('D D | C Am | G Bm | Am D | D Am | G Em | Am C | D D'),
    open: chords('G Em | Bm G | C Am | Am C | G Em | Bm D | C G5 | Am Am'), drift: chords('Bm Bm | G G5 | C C | Am Am | Bm Bm | G G | C Am | Am Am'), home: chords('D D | G G | C C | Am Am | G Em | Bm G | Am C | D D') },
  wry: {
    call: chords('Dm Dm | C Am | G Dm | F Am | Dm F | C G5 | Am C | Dm Dm'), answer: chords('Dm Dm | C Am | G G | Am Dm | Dm Am | G Em | Am C | Dm Dm'),
    open: chords('G Em | G G | C Am | Am C | G Em | G Dm | C G5 | Am Am'), drift: chords('G G | G G5 | C C | Am Am | G G | G G | C Am | Am Am'), home: chords('Dm Dm | G G | C C | Am Am | G Em | G G | Am C | Dm Dm') },
  dire: {
    call: chords('Dm Dm | C Am | Bb Dm | Gm A | Dm F | C Gm | Am C | Dm Dm'), answer: chords('Dm Dm | C Am | Bb Gm | F Dm | Dm F | Gm Eb | Am C | Dm Dm'),
    open: chords('Gm Bb | Bb Gm | F Am | F C | Gm Eb | Bb Dm | C Gm | A A'), drift: chords('Bb Bb | Gm Gm | C C | Am Am | Bb Bb | Gm Gm | C Am | A A'), home: chords('Dm Dm | Bb Bb | C C | F Dm | Gm Eb | Bb Gm | Am C | Dm Dm') },
};
export const inMode = (m, mode) => { const p = m % 12; return mode !== 'fair' && p === 6 ? m - 1 : mode === 'dire' && p === 11 ? m - 1 : m; };

const SCALE = { fair: [0, 2, 4, 6, 7, 9, 11], wry: [0, 2, 4, 5, 7, 9, 11], dire: [0, 2, 4, 5, 7, 9, 10] };
const stepFrom = (m, dir, mode) => { do m += dir; while (!SCALE[mode].includes(m % 12)); return m; };

// Twelve strains of eight bars, about four minutes by day, then round again with different ornaments.
const FORM = ['call', 'answer', 'open', 'call', 'drift', 'home', 'call', 'answer', 'open', 'answer', 'drift', 'home'];
// Who sings: [instrument, octave shift, loudness]. The second line follows a third or sixth below when `under` is set.
const L = (inst, oct, v) => ({ inst, oct: oct * 12, v });
const CAST = {
  day:   [[L('fiddle', 0, 1)], [L('fiddle', 0, 0.95), 'conc'], [L('conc', 0, 0.8), L('cello', -1, 0.75)], [L('fiddle', 0, 0.85), L('conc', 1, 0.5)], [L('cello', -1, 1)], [L('cello', -1, 0.9), 'fiddle'], [L('conc', 0, 1)], [L('cello', -1, 1), L('pizz', 1, 0.6)], [L('fiddle', 0, 1), 'ens'], [L('fiddle', 0, 0.9), L('conc', 1, 0.5), 'conc'], [L('fiddle', 0, 0.9)], [L('conc', 0, 0.8), 'harm']],
  night: [[L('cello', -1, 1)], [L('fiddle', 0, 0.8)], [L('fiddle', 0, 0.75), L('cello', -1, 0.6)], [L('harp', 0, 1.2)], [L('cello', -1, 0.95)], [L('harm', 0, 0.8)], [L('fiddle', 0, 0.8)], [L('cello', -1, 0.9), 'ens'], [L('harp', 0, 1.1), L('cello', -1, 0.6)], [L('fiddle', 0, 0.8)], [L('harm', 0, 0.8)], [L('cello', -1, 0.9)]],
  dire:  [[L('cello', -1, 1.1)], [L('fiddle', 0, 0.95), L('cello', -1, 0.85)], [L('fiddle', 0, 1), 'ens'], [L('conc', 0, 0.9), L('cello', -1, 0.9)], [L('cello', -1, 1.1)], [L('fiddle', 0, 0.95), 'cello'], [L('fiddle', 0, 0.9), L('cello', -1, 0.9)], [L('conc', 0, 0.9), 'conc'], [L('fiddle', 0, 1), L('cello', -1, 0.9)], [L('fiddle', 0, 1), 'ens'], [L('conc', 0, 0.85), L('cello', -1, 0.7)], [L('fiddle', 0, 0.95), L('cello', -1, 0.8)]],
};
export const LENGTH = FORM.length * 16; // half bars in one time round

// Three inner voices that move as little as they can from chord to chord.
function voice(ch, prev, lo = 54, hi = 70) {
  const opts = ch.pcs.map((p) => { const o = []; for (let m = lo; m <= hi; m++) if (m % 12 === p) o.push(m); return o; });
  let best = null, cost = 1e9;
  for (const a of opts[0]) for (const b of opts[1]) for (const c of opts[2]) {
    const v = [a, b, c].sort((x, y) => x - y), gap = Math.min(v[1] - v[0], v[2] - v[1]), k = v.reduce((s, m, i) => s + Math.abs(m - prev[i]), 0) + (gap < 3 ? 9 : 0) + (v[2] - v[0] > 14 ? 4 : 0) + Math.abs(v[1] - 62) * 0.15;
    if (k < cost) { cost = k; best = v; }
  }
  return best;
}
const below = (m, ch) => { for (let k = 3; k <= 9; k++) if (ch.pcs.includes((m - k) % 12)) return m - k; return null; };
const nearest = (pc, target) => target + ((pc - target) % 12 + 18) % 12 - 6;

// mood: { mode, night, bustle, trust, broke, sly, crisis } with all but mode in 0..1.
export function createBand(seed = 1) {
  const r = rng(seed); let prev = [57, 62, 66], vamp = 0;
  return { reset() { prev = [57, 62, 66]; }, next(pos, mood) {
    const at = ((pos % LENGTH) + LENGTH) % LENGTH, sect = Math.floor(at / 16), k = at % 16, bar = k >> 1, half = k & 1, name = FORM[sect], round = Math.floor(pos / LENGTH);
    const ch = HARMONY[mood.mode][name][k], following = k < 15 ? HARMONY[mood.mode][name][k + 1] : HARMONY[mood.mode][FORM[(sect + 1) % FORM.length]][0];
    const notes = [], put = (bus, inst, m, t, d, v, x) => notes.push({ bus, inst, m, t, d, v, ...x }), { night, crisis, sly, broke, trust, bustle } = mood;
    const v3 = prev = voice(ch, prev), who = crisis > 0.5 ? 'dire' : night > 0.5 ? 'night' : 'day', cast = CAST[who][(sect + round * 5) % 12]; // a new cast each time round
    const swellBy = 0.86 + 0.16 * Math.sin(Math.PI * (k % 8) / 7) + (bar >= 4 && name === 'open' ? 0.06 : 0);
    if (k % 8 === 0) vamp = Math.floor(r() * 3);

    // The tune
    if (pos >= 0) for (const n of TUNES[name]) {
      const t = n.at - k * 2; if (t < 0 || t >= 2) continue;
      const m = inMode(n.m, mood.mode), strong = n.at % 4 === 0 ? 1.04 : n.at % 4 === 1 ? 1.08 : 0.94, v = swellBy * strong * (0.95 + r() * 0.1), last = n.at >= 28 && n.d >= 3;
      for (const c of cast) {
        if (typeof c === 'string') { // second line: a third or sixth beneath, only when the town is in fair heart
          const u = trust > 0.35 && n.d >= 1 ? below(m, ch) : null; if (u) put('lead', c, u + (c === 'cello' ? -12 : 0), t, n.d * 0.94, v * 0.5); continue;
        }
        const plucked = c.inst === 'pizz' || c.inst === 'harp', short = sly > 0.45 && !last && n.d <= 1.5 ? 0.5 : 0.97; let from = t;
        if (!plucked && !night && !crisis && n.d >= 1.5 && r() < 0.28 && c.inst !== 'cello') { put('lead', c.inst, stepFrom(m, 1, mood.mode) + c.oct, t, 0.11, v * c.v * 0.6); from = t + 0.11; } // a fiddler's cut from above
        if (!plucked && bustle > 0.55 && n.d === 1.5 && r() < 0.22) { put('lead', c.inst, m + c.oct, from, 0.9, v * c.v); put('lead', c.inst, m + c.oct, t + 1, 0.46, v * c.v * 0.82); } // or a re-bowed long note
        else put('lead', c.inst, m + c.oct, from, (n.d - (from - t)) * short, v * c.v);
      }
      if (sly > 0.05 && n.d >= 1) put('sly', 'pizz', m + 12, t + (r() < 0.5 ? 0.5 : 0), 0.5, 0.5 * v); // the shadow copies the tune, sometimes a moment late
    }

    // Bass: plucked and walking by day, long and bowed by night, a hammering pedal in a crisis
    const low = 36 + ch.root, root = low < 38 ? low + 12 : low > 47 ? low - 12 : low, fifth = root + 7 > 50 ? root - 5 : root + 7;
    if (crisis > 0.5) for (let i = 0; i < 4; i++) put('crisis', 'ens', i === 3 && half ? fifth : root, i * 0.5, 0.3, (i % 2 ? 0.62 : 0.95) * (i === 0 && !half ? 1.15 : 1));
    else if (night > 0.5) { if (!half || ch.root !== HARMONY[mood.mode][name][k - 1].root) put('bass', 'pizz', root, 0, 2, 0.75); }
    else {
      put('bass', 'pizz', half && HARMONY[mood.mode][name][k - 1].root === ch.root ? fifth : root, 0, 1, half ? 0.86 : 1);
      if (r() < 0.12 + 0.3 * bustle) { const goal = nearest(following.root, root); put('bass', 'pizz', stepFrom(goal, goal > root ? -1 : 1, mood.mode), 1.5, 0.5, 0.6); }
    }
    // The answer to the bass: short chords after the beat
    if (night <= 0.5) { const hits = crisis > 0.5 ? [0.5, 1.5] : [[1], [1, 1.5], [0.5, 1]][k % 16 >= 14 ? 0 : vamp]; for (const h of hits) for (const m of v3.slice(bustle > 0.3 ? 0 : 1)) put('chop', crisis > 0.5 ? 'ens' : sect % 2 && who === 'day' ? 'ens' : 'conc', m, h, h % 1 ? 0.24 : 0.36, h % 1 ? 0.62 : 0.85); }
    else for (let i = 0; i < 4; i++) { const m = [v3[0], v3[2], v3[1] + 12, v3[2]][i]; if (r() < 0.86) put('harp', 'harp', m, i * 0.5, following.name === ch.name ? 1.5 : 2 - i * 0.5, [0.95, 0.6, 0.75, 0.55][i]); }
    // The purse: eight coins a bar, and fewer as the strain goes on. By its last bar an empty treasury can count to one.
    if (broke > 0.05) { const left = Math.max(1, Math.round(8 - bar * (0.35 + 0.7 * broke))); for (let i = 0; i < 4; i++) if (half * 4 + i < left) { put('purse', 'harp', nearest(ch.pcs[[0, 2, 1, 2][i]], 79), i * 0.5, 0.5, i ? 0.6 : 0.85); if (half * 4 + i === left - 1) put('purse', 'coin', 0, i * 0.5, 0.4, 0.5); } }
    // Somebody finding the gap: pizzicato creeping up from a semitone beneath, and a small wooden ratchet
    if (sly > 0.05) { const top = v3[(k + sect) % 3] + 12; put('sly', 'pizz', top - 1, 0.5, 0.4, 0.55); put('sly', 'pizz', top, 1, 0.5, 0.85); if (half) put('sly', 'pizz', nearest(ch.pcs[2], 52), 1.5, 0.5, 0.7); for (let i = 0; i < 4; i++) if (r() < 0.62) put('sly', 'ratchet', 0, i * 0.5, 0.1, i % 2 ? 0.7 : 0.4); }
    // Feet, brushes and drum
    if (crisis > 0.5) { put('perc', 'drum', 0, 0, 1, half ? 0.8 : 1.1); put('perc', 'drum', 0, 1.5, 0.5, 0.5); if (bar % 4 === 0 && !half) put('crisis', 'bell', 62, 0, 4, 0.9); if (bar % 4 === 3 && half) for (const t of [0.5, 0.75, 1, 1.25]) put('perc', 'drum', 0, t, 0.2, 0.35 + t * 0.3); }
    else if (night <= 0.5) { put('perc', 'foot', 0, 0, 1, half ? 0.7 : 1); put('perc', 'brush', 0, 1, 0.5, 0.8); if (bustle > 0.4) { put('perc', 'brush', 0, 0.5, 0.5, 0.4); put('perc', 'brush', 0, 1.5, 0.5, 0.45); if (half) put('perc', 'drum', 0, 1, 1, 0.45 * bustle); } }
    // Held harmony: the engine keeps any note two chords share
    const holds = { pad: night > 0.5 || trust > 0.5 || crisis > 0.5 ? [nearest(ch.root, 50), ...v3] : v3.slice(0, 2), glow: crisis > 0.5 ? [v3[1] + 12, v3[2] + 12] : trust > 0.45 ? (night > 0.5 ? v3.slice(1) : [v3[0], v3[2]]) : [] };
    return { notes, holds, chord: ch, voices: v3, bar, half, name, lastBar: bar === 7 };
  } };
}
