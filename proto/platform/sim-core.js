// Stand-in for the real simulation: same shape and cost profile, not the game's rules.
// DETERMINISM: only + - * / Math.sqrt, integer ops and comparisons. Math.sin/exp/pow differ between browsers.
export const N = 200, FIELDS = 5; // posted per resident: x, z, dx, dz, action
const PLACES = 24, ACTIONS = 24, GOODS = 8, MAXLAWS = 12;

export function createSim(seed, burn = 1) {
  const F = 10, I = 3; // per-resident floats and ints
  const f = new Float64Array(N * F + GOODS + PLACES * 2), n = new Int32Array(N * I + PLACES + 4);
  const P = N * F, Q = P + GOODS, C = N * I, R = C + PLACES;
  let tick = 0, laws = [];
  const rnd = () => { // sfc32
    const t = (((n[R] + n[R + 1]) | 0) + n[R + 3]) | 0; n[R + 3] = (n[R + 3] + 1) | 0;
    n[R] = n[R + 1] ^ (n[R + 1] >>> 9); n[R + 1] = (n[R + 2] + (n[R + 2] << 3)) | 0;
    n[R + 2] = (n[R + 2] << 21) | (n[R + 2] >>> 11); n[R + 2] = (n[R + 2] + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  n[R] = seed; n[R + 1] = 0x1234567; n[R + 2] = seed ^ 0x5bd1e995; n[R + 3] = 1;
  for (let i = 0; i < 16; i++) rnd();
  for (let g = 0; g < GOODS; g++) f[P + g] = 2 + rnd() * 6;
  for (let p = 0; p < PLACES * 2; p++) f[Q + p] = rnd() * 80 - 40;
  for (let i = 0; i < N; i++) {
    const h = (rnd() * PLACES) | 0, o = i * F;
    f[o] = f[Q + h * 2]; f[o + 1] = f[Q + h * 2 + 1]; f[o + 2] = f[o]; f[o + 3] = f[o + 1];
    f[o + 4] = rnd(); f[o + 5] = rnd(); f[o + 6] = 10 + rnd() * 40; f[o + 7] = rnd(); f[o + 9] = 1;
    n[i * I + 1] = h; n[C + h]++;
  }
  function decide(i) {
    const o = i * F; let best = -1e9, pick = 0;
    for (let k = 0; k < burn; k++) for (let a = 0; a < ACTIONS; a++) {
      const p = (a * 7 + i + k * 5) % PLACES, g = a % GOODS;
      const dx = f[Q + p * 2] - f[o], dz = f[Q + p * 2 + 1] - f[o + 1];
      let u = f[o + 4] * (a & 3) + f[o + 5] * ((a >> 2) & 3) - Math.sqrt(dx * dx + dz * dz) * 0.03 - f[P + g] * 0.1 - n[C + p] * 0.02;
      for (let l = 0; l < laws.length; l++) {
        const w = laws[l];
        if (w.action === a && i % w.every === 0) u -= w.fine * f[o + 7] / (1 + f[o + 6] * 0.05);
      }
      if (u > best) { best = u; pick = a * PLACES + p; }
    }
    if (rnd() < 0.08) pick = ((rnd() * ACTIONS) | 0) * PLACES + ((rnd() * PLACES) | 0);
    const a = (pick / PLACES) | 0, p = pick % PLACES, g = a % GOODS;
    n[C + n[i * I + 1]]--; n[C + p]++; n[i * I] = a; n[i * I + 1] = p;
    f[o + 2] = f[Q + p * 2] + rnd() * 5 - 2.5; f[o + 3] = f[Q + p * 2 + 1] + rnd() * 5 - 2.5;
    f[o + 6] += (rnd() - 0.48) * f[P + g]; if (f[o + 6] < 0) f[o + 6] = 0;
    f[P + g] = f[P + g] * 0.999 + (2 + rnd() * 6) * 0.001;
    f[o + 4] = f[o + 4] * 0.7 + rnd() * 0.3; f[o + 5] = f[o + 5] * 0.7 + rnd() * 0.3;
  }
  const sim = {
    get tick() { return tick; }, get laws() { return laws; },
    step() {
      tick++;
      for (let i = 0; i < N; i++) {
        const o = i * F, dx = f[o + 2] - f[o], dz = f[o + 3] - f[o + 1], d = Math.sqrt(dx * dx + dz * dz);
        if (d > 0.12) { f[o + 8] = dx / d; f[o + 9] = dz / d; f[o] += f[o + 8] * 0.1; f[o + 1] += f[o + 9] * 0.1; }
        if ((tick + i) % 20 === 0) decide(i);
      }
    },
    enact(law) { // validated here, whatever sent it
      const w = { action: law.action | 0, every: Math.max(1, law.every | 0), fine: Math.min(100, Math.max(0, Number(law.fine) || 0)) };
      laws = [...laws, w].slice(-MAXLAWS);
    },
    write(out) {
      for (let i = 0, j = 0; i < N; i++) { const o = i * F; out[j++] = f[o]; out[j++] = f[o + 1]; out[j++] = f[o + 8]; out[j++] = f[o + 9]; out[j++] = n[i * I]; }
    },
    hash() { // FNV-1a over the exact bytes
      let h = 0x811c9dc5;
      for (const b of [new Uint8Array(f.buffer), new Uint8Array(n.buffer)]) for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
      return ((h ^ tick) >>> 0).toString(16);
    },
    save: () => ({ tick, laws, f: b64(f), n: b64(n) }),
    load(s) {
      const a = unb64(s.f, f.byteLength), b = unb64(s.n, n.byteLength); // throws before anything is changed
      new Uint8Array(f.buffer).set(a); new Uint8Array(n.buffer).set(b); tick = s.tick; laws = s.laws;
    },
  };
  return sim;
}
function b64(a) { const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }
function unb64(t, len) { const s = atob(t); if (s.length !== len) throw new Error('save has the wrong size'); return Uint8Array.from(s, (c) => c.charCodeAt(0)); }
