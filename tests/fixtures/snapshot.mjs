// A hand-made Snapshot (CONTRACTS 10.4): Monday, daybreak, rats walking out from under the arch. For stage, cast and show before staging exists.
// Poses are indices into Object.keys(POSES), faces into Object.keys(FACES), props into PROPS (stage/props.js). qa replaces this with a real one.
import { STREETS } from '../../game/stage/layout.js';
const N = 227, B = 220, OLD = ['quayW', 'west', 'high', 'mid', 'upper', 'west2', 'quayE'];
const along = (line, u) => { const last = line.length - 2, t = u * (last + 1), i = Math.min(last, Math.floor(t)), k = t - i, a = line[i], b = line[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };

export function snapshot() {
  const f = (n) => new Float32Array(n), b = (n) => new Uint8Array(n), i16 = (n) => new Int16Array(n);
  const people = { n: N, x: f(N), z: f(N), yaw: f(N), speed: f(N), pose: b(N), prop: b(N), face: b(N), phase: f(N), look: i16(N).fill(-1), marks: new Uint16Array(N) };
  for (let i = 0; i < N; i++) {
    const [x, z] = along(STREETS[OLD[i % OLD.length]], ((i * 37) % 100) / 100);
    people.x[i] = x; people.z[i] = z + ((i % 3) - 1) * 0.35; people.yaw[i] = ((i % 7) - 3) * 0.3; people.face[i] = i % 5; people.phase[i] = (i % 10) / 10;
    if (i % 4 || i > 202) people.marks[i] = 1;                       // most are still indoors at daybreak
  }
  people.x[0] = 5.4; people.z[0] = -2.2; people.yaw[0] = 0; people.marks[0] = 4; people.face[0] = 0;       // Nessa, before the arch
  const beasts = { n: 36, kind: b(B), x: f(B), z: f(B), yaw: f(B), speed: f(B), pose: b(B), held: i16(B).fill(-1) };
  for (let i = 0; i < 24; i++) { beasts.x[i] = 5.4 + i * 0.42; beasts.z[i] = -1.4; beasts.yaw[i] = Math.PI / 2; beasts.speed[i] = 0.6; }         // rats, kind 0
  for (let i = 24; i < 36; i++) { beasts.kind[i] = 4; beasts.x[i] = 10 + (i % 4) * 0.9; beasts.z[i] = 5 + Math.floor((i - 24) / 4) * 0.8; }      // geese, kind 4
  const sites = { windows: b(64), lamp: b(64), shutters: b(64), smoke: b(64), state: b(64) };
  for (let i = 0; i < 64; i++) { sites.windows[i] = i % 3 ? 40 : 220; sites.lamp[i] = 120; sites.smoke[i] = i % 5 ? 0 : 160; }
  const boats = { n: 3, kind: Uint8Array.from({ length: 9 }, (_, i) => (i < 3 ? 1 : 0)), x: f(9), z: f(9), yaw: f(9), lamp: b(9) }; boats.x.set([-14, -4, 21]); boats.z.set([11, 14, 14.5]);
  return { t: 12.5, slot: 3.4, hour: 6.8, night: 0.25, weather: 'fair', rain: 0, people, beasts, sites, boats,
    sets: { gag: i16(24), a: i16(24), b: i16(24), k: f(24), id: new Int32Array(24), n: 0 }, signs: [],
    notices: [{ law: 'L0', text: 'Two shillings for every rat.', toWit: null, struck: true }], thread: null, chest: 0.5, sacks: 0.6 };
}
