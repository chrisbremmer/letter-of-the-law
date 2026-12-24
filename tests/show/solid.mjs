// Measures the town for the camera: which cubes of a quarter of a unit hold wood, stone or leaves. Writes game/show/solid.js.
// node tools/heavy.mjs node tests/show/solid.mjs --write     after anything in stage/{town,kit,layout}.js or data/sites.js has moved
// node tools/heavy.mjs node tests/show/solid.mjs             says how much the file differs from the town (exit 1 above 1 in 200)
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { serve } from '../../tools/serve.mjs';
const FILE = new URL('../../game/show/solid.js', import.meta.url), G = { S: 0.25, X: -30, Y: 0.75, Z: -20.5, nx: 244, ny: 64, nz: 154 };
const srv = await serve('.'), b = await chromium.launch({ channel: 'chrome', headless: true }); let bits;
try {
  const p = await b.newPage(); await p.route('**/main.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' })); await p.goto(`${srv.url}/game/index.html`);
  const s = await p.evaluate(async (G) => {
    const { buildTown } = await import('./stage/town.js'), { b } = buildTown({ detail: 1, atlas: new Proxy({}, { get: () => [0, 0, 1, 1] }) }), n = G.nx * G.ny * G.nz, w = new Float32Array(n), P = b.pos, I = b.idx;
    for (let t = 0; t < b.ni; t += 3) { const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], q = [0, 1, 2], a = q.map((c) => (P[i + c] - [G.X, G.Y, G.Z][c]) / G.S), u = q.map((c) => (P[j + c] - P[i + c]) / G.S), v = q.map((c) => (P[k + c] - P[i + c]) / G.S);
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; if (area < 1e-6) continue; const m = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v)) * 2.2)), e = area / (m * m);
      for (let c = 0; c < m; c++) for (let d = 0; d < m; d++) { let f = (c + 0.5) / m, g = (d + 0.5) / m; if (f + g > 1) { f = 1 - f; g = 1 - g; }
        const x = Math.floor(a[0] + u[0] * f + v[0] * g), y = Math.floor(a[1] + u[1] * f + v[1] * g), z = Math.floor(a[2] + u[2] * f + v[2] * g); if (x < 0 || y < 0 || z < 0 || x >= G.nx || y >= G.ny || z >= G.nz) continue; w[(z * G.nx + x) * G.ny + y] += e; } }
    let out = ''; const o = new Uint8Array(n >> 3); for (let i = 0; i < n; i++) if (w[i] > 0.05) o[i >> 3] |= 1 << (i & 7); for (let i = 0; i < o.length; i += 4096) out += String.fromCharCode(...o.subarray(i, i + 4096)); return btoa(out); }, G);
  bits = Buffer.from(s, 'base64');
} finally { await b.close(); await srv.close(); }
// what cannot be reached from the open air is full as well: no camera inside a house, and shorter runs
{ const at0 = (i) => bits[i >> 3] >> (i & 7) & 1, open = new Uint8Array(bits.length), has = (i) => open[i >> 3] >> (i & 7) & 1, todo = [];
  const go = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= G.nx || y >= G.ny || z >= G.nz) return; const i = (z * G.nx + x) * G.ny + y;
    if (has(i) || at0(i)) return; open[i >> 3] |= 1 << (i & 7); todo.push(x, y, z); };
  for (let z = 0; z < G.nz; z++) for (let x = 0; x < G.nx; x++) go(x, G.ny - 1, z);
  while (todo.length) { const z = todo.pop(), y = todo.pop(), x = todo.pop(); go(x + 1, y, z); go(x - 1, y, z); go(x, y + 1, z); go(x, y - 1, z); go(x, y, z + 1); go(x, y, z - 1); }
  bits = Buffer.from(open.map((b) => ~b & 255)); }
// runs of empty and full, up each column, column after column: a number of seven bits, or two bytes of fifteen
const at = (i) => bits[i >> 3] >> (i & 7) & 1, n = G.nx * G.ny * G.nz, runs = []; for (let i = 0, on = 0; i < n; on ^= 1) { let l = 0; while (i < n && at(i) === on) { i++; l++; } while (l > 32767) { runs.push(255, 255, 0); l -= 32767; } if (l < 128) runs.push(l); else runs.push(128 | l >> 8, l & 255); }
const text = `// Made by tests/show/solid.mjs --write. Which cubes of the town hold something that hides a face: runs of empty and full, up each column.\n// Read by show/sight.js. Make it again when anything in the town moves.\nexport const GRID = ${JSON.stringify(G).replace(/"/g, '')};\nexport const RUNS = '${Buffer.from(runs).toString('base64')}';\n`;
const old = await readFile(FILE, 'utf8').catch(() => ''); let full = 0; for (let i = 0; i < n; i++) full += at(i);
if (process.argv.includes('--write')) { await writeFile(FILE, text); console.log('written', text.length, 'bytes', full, 'full cubes'); } else {
  const { unpack } = await import('../../game/show/solid.js').then((m) => import('../../game/show/sight.js').then((s) => ({ unpack: () => s.unpack(m) }))), was = unpack(); let off = 0; for (let i = 0; i < n; i++) off += (was[i >> 3] >> (i & 7) & 1) !== at(i);
  console.log(old === text ? 'the same' : `${off} of ${full} full cubes differ`); process.exitCode = off > full / 200 ? 1 : 0; }
