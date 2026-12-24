// "The Letter of the Law". Original tune, 32 bars, AABA', F major, 4/4, light swing.
// Two ideas. THE DECREE: three pompous repeated notes and a leap (C C A-C F). THE DODGE: a chromatic slither past it (E Eb D).
// A bar is "note:eighths" and adds up to 8. Chords are "Symbol" or "Symbol/Bass", one or two to a bar.
export const midi = (s) => { const [, l, a, o] = /^([A-G])([#b]?)(\d)$/.exec(s); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + (+o + 1) * 12; };
const pc = (s) => midi(`${s}4`) % 12;
export const line = (s) => s.trim().split('|').map((b) => { let at = 0; return b.trim().split(/\s+/).filter(Boolean).map((x) => { const [n, d] = x.split(':'), e = { at, len: +d, m: n === '-' ? null : midi(n) }; at += +d; return e; }); });
const KIND = { '': [0, 4, 7], 6: [0, 4, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m: [0, 3, 7], m7: [0, 3, 7, 10], m6: [0, 3, 7, 9], o7: [0, 3, 6, 9], ø: [0, 3, 6, 10], b9: [0, 4, 7, 10, 1] };
export const chords = (s) => s.trim().split('|').map((b) => b.trim().split(/\s+/).map((x) => { const [h, bass] = x.split('/'), [, root, k] = /^([A-G][#b]?)(.*)$/.exec(h); return { root: pc(root), bass: pc(bass ?? root), pcs: KIND[k].map((i) => (pc(root) + i) % 12), name: x }; }));
const part = (c, tune, under, more = {}) => ({ chords: chords(c), tune: line(tune), under: line(under), ...more });

export const S = {
  A1: part('F | F/A D7/F# | Gm | C7 | Bb | Bo7 | F/C D7 | G7 C7',
    'C5:2 C5:2 A4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 A4:2 | D5:2 D5:2 Bb4:1 D5:1 G5:2 | F5:1 E5:1 C5:2 -:4 | D5:2 D5:1 F5:1 Bb5:3 A5:1 | Ab5:3 F5:1 D5:2 B4:2 | C5:1 F5:1 A5:2 F#5:3 D5:1 | F5:1 D5:1 B4:2 Bb4:2 -:2',
    'A4:8 | A4:4 F#4:4 | G4:8 | G4:4 E4:4 | F4:8 | F4:4 Ab4:4 | A4:4 F#4:4 | F4:4 E4:4'),
  A2: part('F | F/A D7/F# | Gm | C7 | Bb Bo7 | F/C D7 | G7 C7 | F',
    'C5:2 C5:2 A4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 A4:2 | D5:2 D5:2 Bb4:1 D5:1 G5:2 | F5:1 E5:1 C5:2 -:4 | D5:1 F5:1 Bb5:2 Ab5:1 F5:1 D5:2 | C5:1 F5:1 A5:2 F#5:2 D5:2 | F5:1 G5:1 D5:1 B4:1 C5:1 D5:1 E5:2 | F5:2 -:2 F4:2 -:2',
    'A4:8 | A4:4 F#4:4 | G4:8 | G4:4 E4:4 | F4:4 Ab4:4 | A4:4 C5:4 | B4:4 Bb4:4 | A4:4 -:4'),
  B: part('Dm | A7 | Dm Dm/F | E7 | A7 | Dm | G7 | C7',
    'A4:3 Bb4:1 A4:2 D4:2 | G4:3 A4:1 G4:2 C#4:2 | F4:1 E4:1 F4:1 G#4:1 A4:4 | B4:3 C5:1 B4:2 G#4:2 | A4:2 C#5:2 E5:3 G5:1 | F5:3 E5:1 D5:2 A4:2 | B4:2 D5:1 F5:1 A5:2 G5:2 | E5:1 Eb5:1 D5:1 Db5:1 C5:2 -:2',
    'F4:8 | E4:8 | D4:8 | D4:8 | C#4:4 E4:4 | F4:8 | F4:8 | E4:4 G4:4', { slur: true }),
  A3: part('F | F/A D7/F# | Gm | C7 | Bb Bo7 | F/C D7 | G7 C7 | F',
    'C5:2 C5:2 A4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 A4:2 | D5:2 D5:2 Bb4:1 D5:1 G5:2 | F5:1 E5:1 G5:2 Bb5:2 -:2 | D6:3 Bb5:1 Ab5:2 F5:2 | C6:2 A5:1 F5:1 F#5:1 A5:1 D5:2 | F5:1 D5:1 B4:1 D5:1 C5:1 E5:1 G5:1 Bb5:1 | F5:2 -:4 F4:2',
    'A4:8 | A4:4 F#4:4 | G4:8 | G4:4 E4:4 | F4:4 Ab4:4 | A4:4 C5:4 | B4:4 Bb4:4 | A4:4 -:4'),
  // Trust is thinning: the same tune with one letter changed. Every A becomes A flat, and the harmony has to follow.
  W1: part('Fm | Fm/Ab Bb7 | Gm | C7 | Bb | Bo7 | Fm/C Bb7/D | G7 C7',
    'C5:2 C5:2 Ab4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 Ab4:2 | D5:2 D5:2 Bb4:1 D5:1 G5:2 | F5:1 E5:1 C5:2 -:4 | D5:2 D5:1 F5:1 Bb5:3 Ab5:1 | Ab5:3 F5:1 D5:2 B4:2 | C5:1 F5:1 Ab5:2 F5:3 D5:1 | F5:1 D5:1 B4:2 Bb4:2 -:2',
    'Ab4:8 | Ab4:4 F4:4 | G4:8 | G4:4 E4:4 | F4:8 | F4:4 Ab4:4 | Ab4:4 F4:4 | F4:4 E4:4'),
  W2: part('Fm | Fm/Ab Bb7 | Gm | C7 | Bb Bo7 | Fm/C Bb7/D | G7 C7 | Fm',
    'C5:2 C5:2 Ab4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 Ab4:2 | D5:2 D5:2 Bb4:1 D5:1 G5:2 | F5:1 E5:1 C5:2 -:4 | D5:1 F5:1 Bb5:2 Ab5:1 F5:1 D5:2 | C5:1 F5:1 Ab5:2 F5:2 D5:2 | F5:1 G5:1 D5:1 B4:1 C5:1 D5:1 E5:2 | F5:2 -:2 F4:2 -:2',
    'Ab4:8 | Ab4:4 F4:4 | G4:8 | G4:4 E4:4 | F4:4 Ab4:4 | Ab4:4 F4:4 | B4:4 Bb4:4 | Ab4:4 -:4'),
  W3: part('Fm | Fm/Ab Bb7 | Gm | C7 | Bb Bo7 | Fm/C Bb7/D | G7 C7 | Fm',
    'C5:2 C5:2 Ab4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 Ab4:2 | D5:2 D5:2 Bb4:1 D5:1 G5:2 | F5:1 E5:1 G5:2 Bb5:2 -:2 | D6:3 Bb5:1 Ab5:2 F5:2 | C6:2 Ab5:1 F5:1 Ab5:1 F5:1 D5:2 | F5:1 D5:1 B4:1 D5:1 C5:1 E5:1 G5:1 Bb5:1 | F5:2 -:4 F4:2',
    'Ab4:8 | Ab4:4 F4:4 | G4:8 | G4:4 E4:4 | F4:4 Ab4:4 | Ab4:4 F4:4 | B4:4 Bb4:4 | Ab4:4 -:4'),
  // The town has stopped trusting you: a second letter goes (D to D flat) and the tune is sour in F minor.
  S1: part('Fm | Fm/Ab Bb7 | Gø | C7 | Bbm | Bo7 | Fm/C Db7 | G7 C7',
    'C5:2 C5:2 Ab4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 Ab4:2 | Db5:2 Db5:2 Bb4:1 Db5:1 G5:2 | F5:1 E5:1 C5:2 -:4 | Db5:2 Db5:1 F5:1 Bb5:3 Ab5:1 | Ab5:3 F5:1 D5:2 B4:2 | C5:1 F5:1 Ab5:2 F5:2 B4:2 | F5:1 D5:1 B4:2 Bb4:2 -:2',
    'Ab4:8 | Ab4:4 F4:4 | G4:8 | G4:4 E4:4 | F4:8 | F4:4 Ab4:4 | Ab4:4 F4:4 | F4:4 E4:4'),
  S2: part('Fm | Fm/Ab Bb7 | Gø | C7 | Bbm Bo7 | Fm/C Db7 | G7 C7 | Fm',
    'C5:2 C5:2 Ab4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 Ab4:2 | Db5:2 Db5:2 Bb4:1 Db5:1 G5:2 | F5:1 E5:1 C5:2 -:4 | Db5:1 F5:1 Bb5:2 Ab5:1 F5:1 D5:2 | C5:1 F5:1 Ab5:2 F5:2 Db5:2 | F5:1 G5:1 D5:1 B4:1 C5:1 Db5:1 E5:2 | F5:2 -:2 F4:2 -:2',
    'Ab4:8 | Ab4:4 F4:4 | G4:8 | G4:4 E4:4 | F4:4 Ab4:4 | Ab4:4 F4:4 | B4:4 Bb4:4 | Ab4:4 -:4'),
  S3: part('Fm | Fm/Ab Bb7 | Gø | C7 | Bbm Bo7 | Fm/C Db7 | G7 C7 | Fm',
    'C5:2 C5:2 Ab4:1 C5:1 F5:2 | E5:1 Eb5:1 D5:2 -:2 Ab4:2 | Db5:2 Db5:2 Bb4:1 Db5:1 G5:2 | F5:1 E5:1 G5:2 Bb5:2 -:2 | Db6:3 Bb5:1 Ab5:2 F5:2 | C6:2 Ab5:1 F5:1 Ab5:1 F5:1 Db5:2 | F5:1 D5:1 B4:1 D5:1 C5:1 E5:1 G5:1 Bb5:1 | F5:2 -:4 F4:2',
    'Ab4:8 | Ab4:4 F4:4 | G4:8 | G4:4 E4:4 | F4:4 Ab4:4 | Ab4:4 F4:4 | B4:4 Bb4:4 | Ab4:4 -:4'),
  // THE CANON ("canon" is Greek for "rule"). One player states the decree; another obeys it to the letter, one bar late, an octave down.
  // Every bar therefore has to agree with its own chord and with the next one. The test checks both.
  K: part('F | Dm7 | Gm7 | C7 | F | Dm7 | Gm7 | C7',
    'C5:2 C5:2 A4:1 C5:1 F5:2 | F5:3 E5:1 D5:4 | Bb4:2 Bb4:2 G4:1 Bb4:1 D5:2 | E5:1 Eb5:1 D5:2 C5:4 | C5:2 C5:2 A4:1 C5:1 F5:2 | D5:3 E5:1 F5:4 | Bb5:2 Bb5:2 G5:1 F5:1 D5:2 | E5:2 G5:2 Bb5:2 -:2',
    'A4:8 | A4:8 | Bb4:8 | Bb4:8 | A4:8 | A4:8 | Bb4:8 | Bb4:8', { canon: true }),
  // Interludes. I1: the bass reads out the decree, the clarinet answers. I2: the accordion wanders round the circle of fifths.
  I1: part('F | F/A D7/F# | Gm | C7 | Bb | Bo7 | F/C D7 | G7 C7', '-:8 | -:4 F#4:1 A4:1 C5:2 | -:8 | -:4 Bb4:1 A4:1 G4:2 | -:8 | -:8 | -:8 | -:4 E4:1 G4:1 Bb4:2',
    'A4:8 | A4:4 -:4 | Bb4:8 | G4:4 -:4 | F4:3 D4:1 F4:4 | Ab4:4 F4:4 | A4:4 F#4:4 | F4:2 D4:2 E4:4', { bassTune: line('C3:2 C3:2 A2:1 C3:1 F3:2 | E3:1 Eb3:1 D3:2 -:4 | D3:2 D3:2 Bb2:1 D3:1 G3:2 | F3:1 E3:1 C3:2 -:4') }),
  WI: part('Fm | Fm/Ab Bb7 | Gm | C7 | Bb | Bo7 | Fm/C Bb7/D | G7 C7', '-:8 | -:4 F4:1 Ab4:1 D5:2 | -:8 | -:4 Bb4:1 G4:1 E4:2 | -:8 | -:8 | -:8 | -:4 E4:1 G4:1 Bb4:2',
    'Ab4:8 | Ab4:4 -:4 | Bb4:8 | G4:4 -:4 | F4:3 D4:1 F4:4 | Ab4:4 F4:4 | Ab4:4 F4:4 | F4:2 D4:2 E4:4', { bassTune: line('C3:2 C3:2 Ab2:1 C3:1 F3:2 | E3:1 Eb3:1 D3:2 -:4 | D3:2 D3:2 Bb2:1 D3:1 G3:2 | F3:1 E3:1 C3:2 -:4') }),
  I2: part('A7 | D7 | G7 | C7 | F | D7 | G7 | C7', '-:8 | -:4 C5:1 A4:1 F#4:2 | -:8 | -:4 Bb4:1 G4:1 E4:2 | -:8 | -:4 A4:1 C5:1 D5:2 | F5:4 D5:4 | E5:2 -:6',
    'C#5:2 E5:2 C#5:1 E5:1 G5:2 | F#5:1 F5:1 D5:2 -:4 | B4:2 D5:2 B4:1 D5:1 F5:2 | E5:1 Eb5:1 C5:2 -:4 | A4:2 C5:2 A4:1 C5:1 F5:2 | Eb5:1 D5:1 C5:2 -:4 | B4:4 D5:4 | Bb4:4 -:4', { underLeads: true }),
  VAMP: part('F F/C | F F/C', '-:8 | -:8', 'A4:2 -:6 | A4:2 -:6'),
  WV: part('Fm Fm/C | Fm Fm/C', '-:8 | -:8', 'Ab4:2 -:6 | Ab4:2 -:6'),
  // Crisis: D minor, straight eighths, the decree shouted, the leaps squeezed.
  C1: part('Dm | Dm | Gm6 | A7 | Bb | Eø | Dm/A Bo7 | A7',
    'A4:2 A4:2 F4:1 A4:1 D5:2 | C#5:1 C5:1 B4:1 Bb4:1 A4:4 | Bb4:2 Bb4:2 G4:1 Bb4:1 E5:2 | D5:1 C#5:1 A4:2 -:4 | D5:3 F5:1 Bb4:2 D5:2 | E5:3 G5:1 E5:2 Bb4:2 | D5:1 F5:1 A5:2 G#5:2 F5:2 | E5:1 D5:1 C#5:1 Bb4:1 A4:2 -:2',
    'F4:8 | F4:8 | G4:8 | G4:4 E4:4 | F4:8 | G4:8 | F4:4 G#4:4 | G4:4 E4:4'),
  C2: part('Dm | Eb | E7 | A7 | Dm | Gm | A7 | A7',
    'D5:1 D5:1 D5:1 A4:1 D5:2 F5:2 | Eb5:1 Eb5:1 Eb5:1 Bb4:1 Eb5:2 G5:2 | E5:1 E5:1 E5:1 B4:1 E5:2 G#5:2 | A5:1 G5:1 E5:1 C#5:1 Bb4:1 A4:1 G4:2 | F4:4 E4:1 Eb4:1 D4:2 | Bb4:4 A4:1 Ab4:1 G4:2 | C#4:1 E4:1 G4:1 Bb4:1 C#5:1 E5:1 G5:1 Bb5:1 | A5:2 -:6',
    'F4:8 | G4:8 | G#4:8 | G4:8 | F4:8 | G4:8 | E4:4 G4:4 | A4:2 -:6'),
  OST: part('Dm | Dm | Gm6 | A7', '-:8 | -:4 F4:1 E4:1 Eb4:2 | -:8 | -:4 A4:1 G#4:1 G4:2', '-:8 | -:8 | -:8 | -:8'),
  OUT: part('G7 | C7', 'B4:4 D5:4 | E5:2 Eb5:2 D5:2 C5:2', 'F4:8 | E4:8'), // the way home from a crisis
  OS2: part('Dm | Gm/Bb | Eø | A7', '-:8 | -:4 D5:1 C#5:1 C5:2 | -:8 | -:4 G4:1 F#4:1 F4:1 E4:1', '-:8 | -:8 | -:8 | -:8'),
  // Night: quiet bars that let the sea through. Four different ones, so even the rests do not come round soon.
  N1: part('F6 | D7/F# | Gm7 | C7', '-:8 | -:8 | -:8 | -:8', 'A4:8 | C5:8 | Bb4:8 | Bb4:4 G4:4'),
  N2: part('Dm7 | Bbmaj7 | Gm6 | C7', '-:8 | -:8 | -:8 | -:4 E4:4', 'A4:8 | A4:8 | G4:8 | G4:8'),
  N3: part('Bbmaj7 | Bo7 | F/C | D7', '-:8 | -:8 | -:8 | -:4 F#4:4', 'D4:8 | F4:8 | A4:8 | A4:8'),
  N4: part('Gm7 | C7 | Am7 D7 | Gm7 C7', '-:8 | -:8 | -:8 | -:8', 'Bb4:8 | Bb4:8 | G4:4 F#4:4 | F4:4 E4:4'),
};
// What each strain turns into as trust falls. The canon stops first: nobody is left who will follow you.
export const WARY = { A1: 'W1', A2: 'W2', A3: 'W3', K: 'W1', I1: 'WI', VAMP: 'WV' }, SOUR = { ...WARY, A1: 'S1', A2: 'S2', A3: 'S3', K: 'S1' };
// Who plays what, in order. lead: c clarinet, a accordion, t both. Each list runs well past 90 seconds, and every pass is ornamented afresh.
export const FORM = {
  day: [['VAMP', '-'], ['A1', 'c'], ['A2', 'c'], ['B', 'c'], ['A3', 'c'], ['I1', 'c'], ['K', 'c'], ['A2', 'a'], ['B', 'a'], ['A3', 't'], ['I2', 'a']],
  evening: [['VAMP', '-'], ['A1', 'a'], ['A2', 'c'], ['B', 'a'], ['A3', 'c'], ['I2', 'a'], ['K', 'a'], ['A2', 'a'], ['B', 'c'], ['A3', 't'], ['I1', 'c']],
  night: [['N1', '-'], ['A1', 'c'], ['N2', 'c'], ['B', 'c'], ['N3', 'c'], ['A2', 'a'], ['N4', '-'], ['A3', 'c'], ['N2', 'c'], ['I2', 'a'], ['N3', 'c'], ['B', 'a']],
  crisis: [['OST', 'c'], ['C1', 'c'], ['C2', 'c'], ['C1', 'a'], ['C2', 't'], ['OS2', 'c'], ['C1', 't'], ['C2', 'a']],
};
