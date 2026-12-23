// The tune: a 16-bar barcarolle in 6/8. "fair" is in D with a folk C-natural; "foul" is the same harbour in B minor.
// Bars are "note:eighths" and add up to 6. Original composition for this project.
import { midi } from './audio-bake.js';
const bars = (s) => s.trim().split('|').map((b) => { let t = 0; return b.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); const e = { at: t, len: +d, m: n === '-' ? null : midi(n) }; t += +d; return e; }).filter((e) => e.m !== null); });
const chords = (s) => s.trim().split('|').map((b) => { const [bass, ...up] = b.trim().split(/\s+/).map(midi); return { bass, up }; });
export const EIGHTH = 0.268; // seconds; dotted crotchet = 75
export const SCORE = {
  fair: {
    chords: chords('D2 D4 F#4 A4|G2 D4 G4 B4|D2 D4 F#4 A4|A2 E4 A4 C#5|B2 D4 F#4 B4|G2 D4 G4 B4|E2 E4 G4 B4|A2 E4 A4 C#5|D2 D4 F#4 A4|G2 D4 G4 B4|F#2 D4 F#4 A4|C3 E4 G4 C5|G2 D4 G4 B4|A2 E4 G4 C#5|D2 D4 F#4 A4|D2 D4 F#4 A4'),
    tune: bars('D5:2 E5:1 F#5:2 A5:1|B5:2 A5:1 G5:3|F#5:2 E5:1 D5:2 F#5:1|E5:5 -:1|D5:2 E5:1 F#5:2 B5:1|B5:2 A5:1 G5:2 D5:1|E5:2 F#5:1 G5:2 E5:1|E5:3 C#5:2 A4:1|D5:2 E5:1 F#5:2 A5:1|B5:2 A5:1 B5:2 D6:1|A5:3 F#5:2 D5:1|E5:2 D5:1 C5:3|D5:2 G5:1 B5:2 G5:1|G5:2 F#5:1 E5:2 C#5:1|D5:6|-:6'),
    under: bars('F#4:6|G4:6|A4:6|C#5:3 A4:3|B4:6|B4:3 G4:3|G4:6|A4:3 G4:3|F#4:6|G4:6|A4:6|G4:3 E4:3|G4:3 B4:3|C#5:3 A4:3|F#4:6|A4:3 F#4:3'),
  },
  foul: {
    chords: chords('B2 D4 F#4 B4|G2 D4 G4 B4|B2 D4 F#4 B4|F#2 C#4 F#4 A4|E2 E4 G4 B4|G2 D4 G4 B4|F#2 C#4 E4 A#4|F#2 C#4 E4 A#4|B2 D4 F#4 B4|G2 D4 G4 B4|E2 E4 G4 B4|C3 E4 G4 C5|B2 D4 F#4 B4|F#2 C#4 E4 A#4|B2 D4 F#4 B4|B2 D4 F#4 B4'),
    tune: bars('B4:5 -:1|D5:2 C#5:1 B4:3|F#5:5 -:1|E5:2 C#5:1 A4:3|G5:3 E5:3|D5:2 E5:1 D5:3|C#5:5 -:1|A#4:3 F#4:3|B4:5 -:1|D5:2 C#5:1 B4:3|G5:3 F#5:2 E5:1|E5:3 C5:3|D5:3 B4:3|C#5:3 A#4:3|B4:6|-:6'),
    under: bars('F#4:6|G4:6|F#4:6|F#4:6|G4:6|G4:6|E4:6|E4:6|F#4:6|G4:6|G4:6|G4:6|F#4:6|E4:6|D4:6|F#4:6'),
  },
};
