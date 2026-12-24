// The one object that show/ fills and stage/ reads (CONTRACTS 10.4): its layout, the light of the hour, and the weather.
// Made once by director.js, which writes the clock and the light. staging.js writes people, animals, houses and boats, gags.js the rest.
// No three.js: runs in Node.
export const PEOPLE = 227, BEASTS = 220, SITES = 64, BOATS = 9, SETS = 24;
export const KINDS = ['rat', 'cat', 'hen', 'pig', 'goose'];
// BARE: no umbrella, although it rains: a face the picture is about must be seen
export const MARKS = { HIDDEN: 1, RIBBON: 2, CULPRIT: 4, NIGHTCAP: 8, LANTERN: 16, CHOSEN: 32, HATLESS: 64, BARE: 128 };
/** sites.state, one byte a site: the bits of play.homes.state, for any home of the house. */
export const STATE = { SHUT: 1, BURNT: 2, LET: 4, HUTCHES: 8 };
/** Boat i keeps its number: 0 the ship, 1 to 4 fishing boats (1 to 3 belong to the three boat firms), 5 to 8 rowing boats. */
export const BOAT = { SHIP: 0, FISHING: 1, ROWING: 2 };

const f32 = (n) => new Float32Array(n), u8 = (n) => new Uint8Array(n), i16 = (n) => new Int16Array(n);
export function createSnapshot() {
  const s = {
    t: 0, slot: 0, hour: 0, night: 1, weather: 'fair', rain: 0,
    people: { n: PEOPLE, x: f32(PEOPLE), z: f32(PEOPLE), yaw: f32(PEOPLE), speed: f32(PEOPLE), pose: u8(PEOPLE), prop: u8(PEOPLE),
      face: u8(PEOPLE), phase: f32(PEOPLE),
      look: i16(PEOPLE).fill(-1), marks: new Uint16Array(PEOPLE).fill(MARKS.HIDDEN) },
    beasts: { n: 0, kind: u8(BEASTS), x: f32(BEASTS), z: f32(BEASTS), yaw: f32(BEASTS), speed: f32(BEASTS), pose: u8(BEASTS),
      held: i16(BEASTS).fill(-1) },
    sites: { windows: u8(SITES), lamp: u8(SITES), shutters: u8(SITES), smoke: u8(SITES), state: u8(SITES) },
    boats: { n: BOATS, kind: Uint8Array.of(0, 1, 1, 1, 1, 2, 2, 2, 2), x: f32(BOATS), z: f32(BOATS), yaw: f32(BOATS), lamp: u8(BOATS) },
    sets: { gag: i16(SETS), a: i16(SETS), b: i16(SETS), k: f32(SETS), id: new Int32Array(SETS), n: 0 },
    signs: [], notices: [], thread: null, chest: 0.5, sacks: 0.5 };
  return s;
}
/** One more animal. False when the list is full. pose: 0 up and about, 1 head down (pecking, sniffing), 2 sitting. */
export function addBeast(snapshot, kind, x, z, yaw, speed, pose = 0, held = -1) {
  const b = snapshot.beasts, i = b.n; if (i >= BEASTS) return false; b.n++;
  b.kind[i] = kind; b.x[i] = x; b.z[i] = z; b.yaw[i] = yaw; b.speed[i] = speed; b.pose[i] = pose; b.held[i] = held; return true;
}

// ---- the light --------------------------------------------------------------------------------------------------------
export const hourAt = (slot) => (((slot % 12) + 12) % 12) * 2;
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 by day, 1 by night. Daybreak is slot 3: the sun is up by half past seven and gone by half past eight in the evening. */
export const nightAt = (slot) => { const h = hourAt(slot); return h < 12 ? 1 - ease(5.2, 7.6, h) : ease(18, 20.6, h); };

/**
 * Scenery, never a fact: it is not logged, no text may mention it and nothing depends on it.
 * Always fair in the first week and in the dry month. The same town has the same weather every time.
 */
export function weatherFor(code, week, problem) {
  if (week <= 1 || /blaze|dry|fire/.test(problem ?? '')) return { kind: 'fair', rain: 0 };
  let a = (Number(code) || 0) * 7919 + week * 104729 + 13; a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d);
    a = Math.imul(a ^ (a >>> 12), 0x297a2d39); const u = ((a ^ (a >>> 15)) >>> 0) / 4294967296;
  if (u < 0.62) return { kind: 'fair', rain: 0 };
  if (week >= 6 && u > 0.86) return { kind: 'snow', rain: 0.7 };
  return { kind: 'rain', rain: u < 0.76 ? 0.45 : 0.85 };
}
