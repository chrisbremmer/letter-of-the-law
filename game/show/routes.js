// Every point a person can stand on, every door they can use, and every way between. Called by show/staging.js, gags.js and director.js.
// The ground is measured once, on first use, into a grid of small squares: dry, level, clear of walls and furniture, and reachable from the
// square. Paths are searched on that grid, so nobody can walk through a wall or over water, wherever a site moves.
// No three.js and no page: this runs in Node.
import { ground, seaSdf, STAIRS, STREETS } from '../stage/layout.js';
import { SITES, HOMES } from '../data/sites.js';

// LEDGE: the tallest step anyone takes (the kerb of the square is 0.5)
const C = 0.2, X0 = -30, Z0 = -20.6, W = 306, D = 183, N = W * D, LEDGE = 0.6;
const SELF = 0.74;                                                                   // room for one person in a line
const cellAt = (x, z) => Math.round((z - Z0) / C) * W + Math.round((x - X0) / C), cx = (c) => X0 + (c % W) * C,
  cz = (c) => Z0 + Math.floor(c / W) * C;
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Landmarks that sites.js gives no size for: x, z, width, depth. The windmill, lighthouse and fountain stand on open ground.
const BLOCKS = [[-16.6, -5.4, 4, 3.2], [7, -0.1, 4.76, 3.56], [13, -17.1, 8, 6], [-4.95, -15.5, 2.4, 2.6], [8.35, -15.2, 1.2, 1.2],
  [-19.8, -18.6, 2.6, 2.6], [-19, 9.6, 2.8, 2.8], [16.4, 4.8, 2.9, 2.9]];
// Furniture of the town: x, z, radius. Copied from the list `clutter` that stage/town.js makes while it builds;
// tests/show/routes.test.mjs compares the two.
const THINGS = [[4.25, -1, .7], [9.7, 1.2, .28], [15.5, 6.35, .12], [4, 8.6, .12], [10, 10.2, .12], [20.6, 10.3, .12],
  [25.2, 10.2, .12], [3.4, -2.9, .12], [-2.2, -3, .12], [-7.2, -2.4, .12], [-11.4, -2.4, .12], [15.6, -3, .12], [18.8, -3.1, .12],
  [8.9, -3, .12], [12.1, -8.1, .12], [18.7, -8.1, .12], [-9, -8.4, .12], [-14.9, -8.4, .12], [-10.5, -12.8, .12], [-19, 5.6, .12],
  [-19, 1, .12], [15.2, -13.6, .12], [10.8, -13.6, .12], [.6, -11.2, .12], [25.6, -3.1, .12], [2.95, 1, .15], [2.95, 4, .15],
  [2.95, 7, .15], [6, 10.5, .15], [12, 10.5, .15], [15, 10.5, .15], [20, 10.5, .15], [-1, -2.5, .15], [-5, -2.5, .15],
  [-10, -2.5, .15], [-13.5, -2.5, .15], [-17.95, 1.5, .15], [-17.95, 5, .15], [4, 9.8, .3], [4.68, 9.8, .3], [7.8, 10, .3],
  [8.48, 10, .3], [20.5, 10.1, .3], [21.18, 10.1, .3], [-4.2, -2.7, .3], [-3.52, -2.7, .3], [-18.4, 7.2, .3], [-17.72, 7.2, .3],
  [26, 9.6, .3], [26.68, 9.6, .3], [8.7, 10.1, .27], [9.2, 9.8, .27], [19.4, 10, .27], [-.2, -2.7, .27], [5.4, 9.9, .27],
  [22.6, 10, .27], [22.2, 9.65, .27], [3.3, 5.6, .24], [19.6, 9, .24], [-6.3, -2.8, .24], [-18.2, 3.2, .24], [3.4, -.6, .24],
  [22.4, 10.4, .28], [22.9, 10.2, .28], [-18.2, 8.4, .28], [3.4, 2.5, .28], [4.7, -5.4, .13], [22.9, -6.4, .14], [12.2, -6.3, .12],
  [15, -6.4, .12], [5, -9.7, .1], [11.7, -11.2, .12], [15, -11.4, .12], [21.9, -11.6, .13], [17.4, -15.6, .14], [-14.3, -10.6, .13],
  [-19.2, -10.2, .11], [-14, -15.4, .14], [-18, -19.4, .18], [-24.6, -10.4, .21], [-26, -12.6, .22], [-23.6, -13.4, .18],
  [-22.2, -10.4, .16], [-21.6, -6.4, .15], [25.6, -13, .19], [26.6, -15.6, .21], [24.4, -16.6, .18], [2.4, -18.4, .19],
  [-3.4, -18.6, .21], [-5.6, -18.2, .16], [28.9, 10, .14], [8.9, -6.3, .4], [18.9, -6.4, .4], [24, -5.4, .4], [8.1, -11.3, .4],
  [18.5, -11.4, .4], [-15.4, -11.2, .4], [-9.3, -15.7, .4], [-12.9, -15.8, .4], [10.3, -15.4, .4], [15.8, -15.4, .4],
  [-20.2, -4.8, .4], [-25.8, -4.9, .4], [12.5, 1.6, .24], [15.5, 1.6, .24], [15.2, -4.4, .24], [11.5, -9.5, .24], [15, -9.5, .24],
  [9, -4.45, .24], [-7.7, -3.9, .24], [-5.4, -3.9, .24], [-2.2, -3.9, .24], [24.9, 9.2, .24], [-10.4, -3.8, .24], [24.4, -8.4, .85],
  [10.2, 8.9, .85], [11.3, -.2, .2], [15.35, -14.2, .2], [-9.7, -2.2, .06], [-8.7, -2.2, .06], [12.1, 10.8, .06], [13.1, 10.8, .06],
  [-18.3, 2.9, .06], [-17.3, 2.9, .06], [-19.3, -16.83, .06], [-18.3, -16.83, .06], [-2, -17.6, .06], [-1, -17.6, .06], [26, -16, .06],
  [27, -16, .06], [25.8, -12.2, .06], [26.8, -12.2, .06], [23.2, 10.2, .28], [5, 3.3, .5], [6.9, 3.7, .5], [8.6, 3, .5], [14.4, 7, .4]];

// The middle of the front row: where the largest companies on the square gather. stage/camera.js looks there (`close`).
const FRONT = [15.2, 7.6];

// Which open ground belongs to which spot (sim/data.js): spot, then x and z from and to. Earlier rows win.
const AREAS = [[18, 17.6, 19.8, -2.6, -0.7], [17, -6.4, -3.6, -14.4, -12.7], [13, 9, 17, -14.7, -13], [15, -19.9, -17.5, -1.6, 7.6],
  [15, -9.1, -7.7, -1.8, 2], [15, 12.7, 14.3, 11.2, 15], [0, -29, -23, -16.6, -9], [2, -19.8, -1.4, -10, -8],
  [6, -19.4, -3.6, -14.6, -12.6], [4, -3.5, 3.8, -12.6, -10.6], [5, 4.6, 25.4, -9.9, -7.9], [5, 5, 21.6, -15.4, -13],
    [3, 4.4, 27.2, -4.9, -2.8], [8, 8.6, 24.8, -2.4, 9.8], [14, 2.6, 27, 9.9, 10.9], [14, 2.6, 8.6, 4.8, 9.9],
  [14, 2.6, 4.6, -2, 4.8], [1, -29, 2.4, -4.6, -2], [3, 24.8, 30, -1.6, 9], [16, -27, 28, -21, -11.4]];

const HEAPK = new Float32Array(1 << 18), HEAPV = new Int32Array(1 << 18); let heap = 0;          // the queue of a search: price and square
function push(k, v) { let i = heap++; while (i) {
  const p = (i - 1) >> 1; if (HEAPK[p] <= k) break; HEAPK[i] = HEAPK[p]; HEAPV[i] = HEAPV[p]; i = p; } HEAPK[i] = k; HEAPV[i] = v; }
function pop() {
  const v = HEAPV[0], n = --heap, k = HEAPK[n], last = HEAPV[n]; if (!n) return v;
  let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && HEAPK[c + 1] < HEAPK[c]) c++; if (HEAPK[c] >= k) break;
    HEAPK[i] = HEAPK[c]; HEAPV[i] = HEAPV[c]; i = c; } HEAPK[i] = k; HEAPV[i] = last; return v;
}

let M = null;                                                                        // the measured town, made by survey()
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], STEP = DX.map((d, i) => DZ[i] * W + d),
  BACK = [1, 0, 3, 2, 7, 6, 5, 4], FAR = DX.map((d, i) => C * Math.hypot(d, DZ[i]));
const passes = (ok, H, a, i) => { const b = a + STEP[i];
  return ok[b] && Math.abs(H[b] - H[a]) <= LEDGE && (i < 4 || (ok[a + DX[i]] && ok[a + DZ[i] * W])); };

function survey() {
  const ok = new Uint8Array(N), H = new Float32Array(N), cost = new Float32Array(N).fill(1);
  const disc = (x, z, r, f) => { for (let k = Math.ceil((z - r - Z0) / C); k <= (z + r - Z0) / C;
    k++) for (let i = Math.ceil((x - r - X0) / C); i <= (x + r - X0) / C;
    i++) if (i >= 0 && k >= 0 && i < W && k < D && Math.hypot(X0 + i * C - x, Z0 + k * C - z) <= r) f(k * W + i); };
  for (let k = 1; k < D - 1; k++) for (let i = 1; i < W - 1; i++) {
    const x = X0 + i * C, z = Z0 + k * C; if (seaSdf(x, z) < -0.1) { ok[k * W + i] = 1; H[k * W + i] = ground(x, z); } }
  const block = (x, z, yaw, w, d) => { const c = Math.cos(yaw), s = Math.sin(yaw), a = w / 2 + 0.14, b = d / 2 + 0.14;
    disc(x, z, Math.hypot(a, b), (q) => { const u = cx(q) - x, v = cz(q) - z;
    if (Math.abs(c * u - s * v) < a && Math.abs(s * u + c * v) < b) ok[q] = 0; }); };
  for (const s of SITES) if (s.house) block(s.house.x, s.house.z, s.house.yaw, s.house.w, s.house.d);
  for (const [x, z, w, d] of BLOCKS) block(x, z, 0, w, d);
  // ---- where people are sent. Nothing may stand on these
  const spots = []; const site = SITES.map((s) => ({
    door: [s.door.x, s.door.z, s.door.yaw], queue: s.queue, seats: s.seats, stall: s.stall ? [s.stall.x, s.stall.z, s.stall.yaw] : null,
    stalls: s.stalls ?? [] }));
  for (const s of site) spots.push(s.door, ...s.queue, ...s.seats, ...s.stalls); for (const s of site) if (s.stall) spots.push(s.stall);
    for (const s of SITES) if (s.back) spots.push([s.back.x, s.back.z]);
  const keep = new Uint8Array(N); for (const p of spots) disc(p[0], p[1], 0.24, (q) => { keep[q] = 1; });
  const market = SITES.find((s) => s.key === 'market');
  const tables = market.stalls.map(([x, z, yaw]) => [x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8, yaw, 2.3, 1.1]);
  for (const [x, z, yaw, w, d] of tables) { const c = Math.cos(yaw), s = Math.sin(yaw);
    disc(x, z, 1.4, (q) => { const u = cx(q) - x, v = cz(q) - z;
    if (!keep[q] && Math.abs(c * u - s * v) < w / 2 && Math.abs(s * u + c * v) < d / 2) ok[q] = 0; }); }
  for (const [x, z, r] of THINGS) disc(x, z, r + 0.1, (q) => { if (!keep[q]) ok[q] = 0; });
  // which of its eight neighbours each square leads to, one bit for each; then only what can be reached from the square
  const link = new Uint8Array(N); for (let q = W + 1; q < N - W - 1;
    q++) if (ok[q]) for (const i of [0, 2, 4, 5]) if (passes(ok, H, q, i)) { link[q] |= 1 << i; link[q + STEP[i]] |= 1 << BACK[i]; }
  const seen = new Uint8Array(N), todo = [cellAt(16.4, 7.6)]; seen[todo[0]] = 1;
  while (todo.length) { const a = todo.pop(); for (let i = 0; i < 8; i++) {
    const b = a + STEP[i]; if (!seen[b] && link[a] >> i & 1) { seen[b] = 1; todo.push(b); } } }
  for (let q = 0; q < N; q++) ok[q] &= seen[q];
  // ---- what is unpleasant to walk on: edges, kerbs, other people's elbows, back yards
  const seg = [...Object.values(STREETS).flatMap((l) => l.slice(1).map((b, i) => [l[i], b])),
    ...STAIRS.map((s) => [[s[0], s[1]], [s[3], s[4]]])];
  const street = new Uint8Array(N); for (const [a, b] of seg) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6);
    for (let i = 0; i <= n; i++) disc(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 1.3, (q) => { street[q] = 1; }); }
  for (let q = W + 1; q < N - W - 1; q++) if (ok[q]) {
    const x = cx(q), z = cz(q); 
    cost[q] += (link[q] === 255 ? 0 : 1.2) + (x > 8.6 && x < 24.8 && z > -2.4 && z < 9.8 ? 0 : street[q] ? 0 : 0.8); }
  const crowd = (x, z, r, c) => disc(x, z, r, (q) => { cost[q] = Math.max(cost[q], c); });
  M = { ok, H, cost, link, disc, best: new Float32Array(N), from: new Int32Array(N), stamp: new Uint32Array(N), turn: 0, spots, site,
    market, tables };
  for (const s of site) { for (const p of [...s.queue, ...s.seats, ...s.stalls]) crowd(p[0], p[1], 0.36, 7);
    if (s.stall) crowd(s.stall[0], s.stall[1], 0.3, 7); }
  settle(crowd); return M;
}

/** Cheapest way from any of `starts` to `goal`, or to everywhere when goal is -1. Gives up beyond `limit`. */
function search(starts, goal, limit = 1e9) {
  const { H, cost, link, best, from, stamp } = M, turn = ++M.turn, gx = goal < 0 ? 0 : goal % W, gz = goal < 0 ? 0 : Math.floor(goal / W);
    heap = 0;
  const h = (q) => { if (goal < 0) return 0; const a = Math.abs((q % W) - gx), b = Math.abs(Math.floor(q / W) - gz);
    return C * (Math.max(a, b) + 0.414 * Math.min(a, b)); };
  for (const s of starts) { stamp[s] = turn; best[s] = 0; from[s] = -1; push(h(s), s); }
  while (heap) {
    const key = HEAPK[0], a = pop(); if (a === goal) return true; if (key > best[a] + h(a) + 2e-3) continue; if (key > limit) return false;
    for (let i = 0; i < 8; i++) { if (!(link[a] >> i & 1)) continue;
      const b = a + STEP[i], g = best[a] + FAR[i] * (cost[a] + cost[b]) / 2 + (Math.abs(H[b] - H[a]) > 0.35 ? 2.2 : 0);
      if (stamp[b] !== turn || g < best[b] - 1e-4) { stamp[b] = turn; best[b] = g; from[b] = a; push(g + h(b), b); } } }
  return goal < 0;
}
/** The nearest square that can be stood on. */
function snap(x, z) {
  const q = cellAt(x, z); if (M.ok[q]) return q; let b = -1, d = 99;
  for (let r = 1.2; b < 0 && r < 60; r *= 3) M.disc(x, z, r, (c) => {
    const e = Math.hypot(cx(c) - x, cz(c) - z); if (M.ok[c] && e < d) { d = e; b = c; } });
  return b;
}
/** Can one walk straight from a to b, and at what price? Infinity if not. */
function straight(x0, z0, x1, z1) {
  const { ok, H, cost } = M, l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(l / 0.1)); let q = cellAt(x0, z0), sum = 0;
  for (let i = 1; i <= n; i++) { const c = cellAt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (!ok[c]) return Infinity;
    if (c !== q) { const u = Math.abs((c % W) - (q % W)), v = Math.abs(Math.floor(c / W) - Math.floor(q / W));
    if (Math.abs(H[c] - H[q]) > LEDGE || (u && v && !(ok[q + (c % W) - (q % W)] && ok[c - (c % W) + (q % W)]))) return Infinity;
      if (Math.abs(H[c] - H[q]) > 0.35) sum += 2.2; q = c; } sum += cost[c] * l / n; }
  return sum;
}
/** Squares, goal first, to a line with few corners. The ends are the exact points asked for. */
function tidy(cells, a, b) {
  const p = [a.x, a.z]; let x = a.x, z = a.z, i = 0;
    const n = cells.length, price = (u, v) => Math.abs(M.best[cells[u]] - M.best[cells[v]]);
  while (i < n - 1) { let j = i + 1; for (let k = i + 2; k < n; k++) {
    const s = straight(x, z, cx(cells[k]), cz(cells[k]));
    if (s === Infinity) { if (k > j + 6) break; continue; } if (s <= price(i, k) * 1.06 + 0.12) j = k; else if (k > j + 12) break; }
    i = j; x = cx(cells[i]); z = cz(cells[i]); if (i < n - 1) p.push(x, z); }
  p.push(b.x, b.z); return Float32Array.from(p);
}
const trace = (q) => { const l = []; for (; q >= 0; q = M.from[q]) l.push(q); return l; };
/** From one place to another along streets and stairs: x, z, x, z ... Null if it would be longer than `limit`. */
export function path(from, to, limit = 1e9) {
  M ?? survey(); const a = snap(from.x, from.z), b = snap(to.x, to.z); if (!search([a], b, limit)) return null;
    return tidy(trace(b).reverse(), from, to);
}
export const lengthOf = (p) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return l; };
export const walkable = (x, z) => { M ?? survey(); return M.ok[cellAt(x, z)] === 1; };

// ---- places to stand -------------------------------------------------------------------------------------------------
// One list for the whole town. A place is a number into these; nobody shares one.
// group: places of people who stand talking together, else -1
export const PLACES = { n: 0, x: [], z: [], yaw: [], spot: [], group: [] };
const add = (x, z, yaw, spot, group = -1) => { PLACES.x.push(x); PLACES.z.push(z); PLACES.yaw.push(yaw); PLACES.spot.push(spot);
  PLACES.group.push(group); return PLACES.n++; };
// queue, seat, work, door and step by site; stand by spot; herd: open rounds for geese
const LISTS = { queue: [], seat: [], work: [], door: [], step: [], stand: [], herd: [] };
// doors people can vanish through: { x, z, yaw, site, in: [x, z] }
const EXITS = [];

function settle(crowd) {
  // near: places already given out, by square of one unit
  const { ok, H, disc, site, spots } = M, r = dice(77), near = new Map();
  const taken = { push: (...l) => { for (const p of l) {
    const k = Math.floor(p[0]) * 100 + Math.floor(p[1]), b = near.get(k); if (b) b.push(p[0], p[1]); else near.set(k, [p[0], p[1]]); } }
    }; taken.push(...spots);
  const clear = (x, z, d) => { const u = Math.floor(x), v = Math.floor(z);
    for (let i = u - 1; i <= u + 1; i++) for (let k = v - 1; k <= v + 1; k++) {
    const b = near.get(i * 100 + k); if (b) for (let j = 0; j < b.length;
    j += 2) if ((b[j] - x) ** 2 + (b[j + 1] - z) ** 2 < d * d) return false; } return true; };
  const level = (x, z, rad) => { let fine = true; const h = ground(x, z);
    disc(x, z, rad, (q) => { if (!ok[q] || Math.abs(H[q] - h) > 0.3) fine = false; }); return fine && ok[cellAt(x, z)]; };
  SITES.forEach((s, id) => {
    const m = site[id]; LISTS.door[id] = [add(...m.door, s.spot)];
    LISTS.queue[id] = m.queue.map(([x, z], i) => { const [px, pz] = i ? m.queue[i - 1] : m.stall ?? m.door;
      return add(x, z, Math.atan2(px - x, pz - z), s.spot); });
    LISTS.seat[id] = m.seats.map(([x, z, yaw]) => add(x, z, yaw, s.spot, 1000 + id));
    const own = m.stall && (s.kind !== 'landmark' || s.key === 'loophole' || s.key === 'docks');
    LISTS.work[id] = !own ? [] : m.stall[0] === m.door[0] && m.stall[1] === m.door[1] ? [LISTS.door[id][0]] : [add(...m.stall, s.spot)];
  });
  const mk = M.market; LISTS.work[mk.id] = mk.stalls.map((p) => add(...p, 7));
  // two more customers beside the one each stall has room for
  LISTS.queue[mk.id] = [0, -1, 1].flatMap((e) => mk.stalls.map(([sx, sz, yaw], i) => {
    const [x, z] = mk.queue[i], px = x + Math.cos(yaw) * e * SELF, pz = z - Math.sin(yaw) * e * SELF;
    if (e && !(ok[cellAt(px, pz)] && clear(px, pz, 0.45))) return -1; if (e) taken.push([px, pz]); return add(px, pz, yaw + Math.PI, 7);
    })).filter((q) => q >= 0);
  // jetties: along the planks, looking out over the water. Yards: about the ground
  SITES.forEach((s, id) => {
    if (s.kind === 'jetty') LISTS.work[id] = s.queue.map(([x, z], i) => {
      const px = x + (i % 2 ? 0.3 : -0.3); taken.push([px, z]); return add(px, z, i % 2 ? 1.3 : -1.3, 15); });
    if (s.kind === 'jetty') LISTS.queue[id] = LISTS.work[id];                 // too narrow for a line beside the crew
    if (s.kind === 'yard') { LISTS.work[id] = [LISTS.door[id][0]];
      for (let g = 0; g < 400 && LISTS.work[id].length < 9; g++) {
      const a = r() * 6.28, d = 0.8 + r() * 2.8, x = s.door.x + Math.cos(a) * d, z = s.door.z + Math.sin(a) * d * 0.8;
      if (level(x, z, 0.2) && clear(x, z, 0.85)) { taken.push([x, z]); LISTS.work[id].push(add(x, z, r() * 6.28, 16)); } } }
  });
  // ---- the lanes that must stay open: the ways from the square to every door and queue
  const lane = new Uint8Array(N); search([snap(16.4, 7.6)], -1);
  for (const p of spots) for (let q = snap(p[0], p[1]); q >= 0; q = M.from[q]) disc(cx(q), cz(q), 0.27, (c) => { lane[c] = 1; });
  // either side of each door
  SITES.forEach((s, id) => { LISTS.step[id] = []; if (!s.homes) return; const { x, z, yaw } = s.door;
    for (const e of [-1, 1]) { const px = x + Math.cos(yaw) * e * 0.55 - Math.sin(yaw) * 0.1,
    pz = z - Math.sin(yaw) * e * 0.55 - Math.cos(yaw) * 0.1;
    if (ok[cellAt(px, pz)] && clear(px, pz, 0.44)) { taken.push([px, pz]); LISTS.step[id].push(add(px, pz, yaw, s.spot, id)); } } });
  // ---- open ground: rounds for geese, then little knots of two, three and four, then people on their own
  const area = (x, z) => AREAS.find((a) => x >= a[1] && x <= a[2] && z >= a[3] && z <= a[4])?.[0] ?? -1,
    cells = Array.from({ length: 20 }, () => []);
  for (let q = 0; q < N; q++) if (ok[q] && !lane[q]) { const a = area(cx(q), cz(q)); if (a >= 0) cells[a].push(q); }
  for (const l of cells) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  for (const [spot, n] of [[8, 2], [14, 1], [1, 1], [16, 3], [6, 1], [5, 1]]) {
    let k = 0; for (const q of cells[spot]) { const x = cx(q), z = cz(q);
    if (k < n && level(x, z, 0.8) && clear(x, z, 1.3) && LISTS.herd.every((e) => Math.hypot(e.x - x, e.z - z) > 4)) {
    k++; LISTS.herd.push({ x, z, spot }); taken.push([x, z], [x + 0.6, z], [x - 0.6, z], [x, z + 0.5], [x, z - 0.5]); } } }
  let group = 0;
  for (let spot = 0; spot < 20; spot++) {
    const knots = [], alone = [], cap = [6, 40, 26, 40, 16, 40, 24, 0, 60, 0, 0, 0, 0, 12, 26, 14, 26, 8, 8, 0][spot]; let n = 0;
    for (const q of cells[spot]) { if (n >= cap * 0.7) break;
      // on the square larger companies, in a horseshoe that is open towards the audience: faces, not backs
      const x = cx(q), z = cz(q), big = spot === 8, m = (big ? (n < 22 ? [5, 7, 6, 4] : [3, 4, 5, 3]) : [2, 2, 3, 2, 4,
        2])[Math.floor(r() * (big ? 4 : 6))],
        wide = m > 3 ? 4.7 : 6.283 * (m - 1) / m, R = m === 2 ? 0.4 : m === 3 ? 0.48 : 0.76 * (m - 1) / wide;
      if (!level(x, z, R * 0.8) || !clear(x, z, R + 0.5)) continue;
      const a0 = m > 3 ? Math.PI - wide / 2 + (r() - 0.5) * 0.5 : r() * 6.28, l = []; for (let i = 0; i < m; i++) {
        const a = a0 + i * wide / (m - 1) + (r() - 0.5) * 0.16; l.push([x + Math.sin(a) * R, z + Math.cos(a) * R, a + Math.PI]); }
        if (!l.every((p) => ok[cellAt(p[0], p[1])] && clear(p[0], p[1], 0.56))) continue;
      group++; knots.push(l.map((p) => add(...p, spot, 2000 + group))); for (const p of l) taken.push([p[0], p[1]]); n += m; }
    for (const q of cells[spot]) { if (n >= cap) break; const x = cx(q), z = cz(q);
      if (!level(x, z, 0.14) || !clear(x, z, 0.72)) continue; alone.push([add(x, z, (r() - 0.5) * 1.6, spot)]); taken.push([x, z]); n++; }
    // the companies that stand where the camera looks first fill up first; whoever is alone comes last
    if (spot === 8) { const far = (l) => Math.hypot(PLACES.x[l[0]] - FRONT[0], PLACES.z[l[0]] - FRONT[1]); knots.sort((a,
      b) => far(b) - far(a)); }
    const all = []; if (spot === 8) while (knots.length) all.push(...knots.pop()); while (knots.length || alone.length) {
      if (knots.length) all.push(...knots.pop()); if (alone.length) all.push(...alone.pop()); } LISTS.stand[spot] = all;
  }
  for (let i = 0; i < PLACES.n; i++) if (PLACES.group[i] >= 2000 || LISTS.stand[PLACES.spot[i]]?.includes(i)) crowd(PLACES.x[i],
    PLACES.z[i], 0.3, 5);
  // ---- doors to vanish through, and the way to the nearest from everywhere
  const door = (d, s, back) => { let k = 0; const h = ground(d.x, d.z);
    while (k < 0.6 && Math.abs(ground(d.x - Math.sin(d.yaw) * (k + 0.05), d.z - Math.cos(d.yaw) * (k + 0.05)) - h) < 0.3) k += 0.05;
    EXITS.push({ x: d.x, z: d.z, yaw: d.yaw, site: s.id, back, in: [d.x - Math.sin(d.yaw) * k, d.z - Math.cos(d.yaw) * k] }); };
  for (const s of SITES) if (s.house || s.kind === 'cellar' || ['granary', 'courthouse', 'church', 'loophole', 'arch'].includes(s.key)) {
    door(s.door, s, false); if (s.back) door(s.back, s, true); }
  const at = EXITS.map((e) => snap(e.x, e.z)); search(at, -1); M.home = Int32Array.from(M.from); M.way = Float32Array.from(M.best);
    M.exit = new Int16Array(N).fill(-1); at.forEach((q, i) => { M.exit[q] = i; });
  for (let q = 0; q < N; q++) if (ok[q] && M.exit[q] < 0) {
    const l = []; let a = q; while (M.exit[a] < 0) { l.push(a); a = M.home[a]; } for (const c of l) M.exit[c] = M.exit[a]; }
}
/** All lists of places, ready to use: LISTS.queue[site], LISTS.stand[spot] ... Each is an array of place numbers. */
export const lists = () => { M ?? survey(); return LISTS; };
export const exits = () => { M ?? survey(); return EXITS; };
/** The door nearest to a point on foot: its number in exits(). */
export const exitNear = (x, z) => { M ?? survey(); return M.exit[snap(x, z)]; };
/** From a point to the nearest door and through it. Turn it round for the way out. */
export function wayOut(from) {
  M ?? survey(); const q0 = snap(from.x, from.z), e = EXITS[M.exit[q0]], l = []; for (let q = q0; q >= 0; q = M.home[q]) l.push(q);
  M.best.set(M.way); return through(tidy(l, from, e), e);
}
/** A path that ends on a doorstep, carried on through the door. */
export const through = (p, e) => { const o = new Float32Array(p.length + 2); o.set(p); o.set(e.in, p.length); return o; };
export const turned = (p) => { const o = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 2) { o[i] = p[p.length - 2 - i]; o[i + 1] = p[p.length - 1 - i]; } return o; };

// ---- the three calls of CONTRACTS 11.1 --------------------------------------------------------------------------------
const placeOf = (i) => ({ x: PLACES.x[i], z: PLACES.z[i], yaw: PLACES.yaw[i] });
/** Where people come out. */
export const door = (siteId, back = false) => { const s = SITES[siteId], d = (back && s.back) || s.door;
  return { x: d.x, z: d.z, yaw: d.yaw }; };
/** The k-th place at a spot. `at` is a home id, or -1. A firm (256 and up) needs its site as well, which play.firms.site knows: pass
 * `site`. */
export function anchor(spot, at, k = 0, site = at >= 0 && at < 256 ? HOMES[at].site : -1) {
  const L = lists(); if (site < 0) site = SITES.find((s) => s.kind === 'landmark' && s.spot === spot)?.id ?? -1;
  const l = site >= 0 ? (at >= 0 && at < 256 ? [...L.door[site], ...L.step[site]] :
    [...L.queue[site], ...L.seat[site], ...L.work[site]]) : []; if (site >= 0 && !l.length) l.push(...L.door[site]);
  const own = spot >= 1 && spot <= 8 || spot >= 13 && spot <= 18 || !spot ? L.stand[spot] :
    L.stand[site >= 0 && SITES[site].street ? SITES[site].street : 8];
  const all = [...l, ...own.filter((i) => !l.includes(i))]; return placeOf(all[Math.min(k, all.length - 1)] ?? L.door[36][0]);
}
