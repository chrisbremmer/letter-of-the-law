// node lab/audio/shanty-chamber/check.mjs [out folder] [case ...]   Renders in Chrome with the live scheduler, writes WAVs, prints measurements.
import { chromium, webkit, firefox } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from '../../../tools/serve.mjs';
import * as M from './measure.js';
const [dir = 'tmp/sound-shanty-chamber/wav', ...want] = process.argv.slice(2), engine = process.env.BROWSER ?? 'chrome';
export const CASES = {
  day: { state: { hour: 11 } }, night: { state: { hour: 23, trust: 0.75 } }, crisis: { state: { hour: 14, crisis: 1, trust: 0.2, treasury: 0.3 } },
  dodge: { state: { hour: 14, dodge: 1, trust: 0.6 } }, broke: { state: { hour: 14, treasury: 0, trust: 0.35 } }, grand: { state: { hour: 11, trust: 1, bustle: 1 } }, rain: { state: { hour: 20, rain: 1 } },
  worst: { state: { hour: 14, crisis: 1, dodge: 1, treasury: 0, trust: 0, rain: 1, tavern: 1, bustle: 1 }, plays: [[4, 'seal'], [5, 'scheme'], [6, 'fine'], [6.5, 'loophole'], [8, 'newspaper'], [12, 'win'], [13, 'stamp'], [24, 'loss']] },
  journey: { state: { hour: 10 }, moves: [[15, { dodge: 1 }], [27, { dodge: 0.2, treasury: 0.05, trust: 0.35 }], [40, { crisis: 1 }], [52, { crisis: 0, treasury: 0.8, trust: 0.8, hour: 22 }]] },
  long: { seconds: 200, state: { hour: 11 } },
  ...Object.fromEntries(['seal', 'loophole', 'scheme', 'fine', 'win', 'loss', 'newspaper'].map((n) => [n, { seconds: ['win', 'loss'].includes(n) ? 16 : 9, state: { hour: 11 }, plays: [[4, n]] }])),
  interface: { seconds: 24, state: { hour: 11 }, mute: ['music', 'ambience'], plays: ['hover', 'click', 'toggle', 'refuse', 'open', 'close', 'page', 'quill', 'tear', 'wax', 'stamp', 'curtain', 'gears', 'coin'].map((n, i) => [1 + i * 1.6, n]) },
  musicOnly: { state: { hour: 11 }, mute: ['ambience'] }, airOnly: { state: { hour: 11 }, mute: ['music'] },
};
export async function open() { const srv = await serve('.'), b = await { chrome: chromium, webkit, firefox }[engine].launch(engine === 'chrome' ? { channel: 'chrome' } : {}), p = await b.newPage(), errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); }); await p.goto(`${srv.url}/lab/audio/shanty-chamber/check.html`); return { p, errors, close: async () => { await b.close(); await srv.close(); } }; }
export async function render(p, c) {
  const r = await p.evaluate(async (c) => {
    const { createAudio } = await import('./audio.js'), { bake } = await import('./bake.js'); window.bank ??= bake(48000); const copy = Object.fromEntries(Object.entries(window.bank));
    const seconds = c.seconds ?? 60, ctx = new OfflineAudioContext(2, 48000 * seconds, 48000), a = createAudio(ctx, { bank: copy, manual: true, seed: c.seed ?? 1, hall: c.hall ?? true, state: c.state }); for (const g of c.mute ?? []) a.setVolume(g, 0); await a.ready; if (c.solo) for (const [k, q] of Object.entries(a.desk.seat)) if (!c.solo.includes(k)) q.input.disconnect();
    const jobs = [...(c.moves ?? []).map(([t, s]) => [t, () => a.setState(s)]), ...(c.plays ?? []).map(([t, n]) => [t, () => a.play(n)])].sort((x, y) => x[0] - y[0]); let voices = 0, js = 0, squeeze = 0;
    for (let t = 0.12; t < seconds; t += 0.12) ctx.suspend(t).then(() => { const z = performance.now(); while (jobs.length && jobs[0][0] <= ctx.currentTime) jobs.shift()[1](); a.tick(); voices = Math.max(voices, a.info.voices); if (t > 2) squeeze = Math.min(squeeze, a.desk.limiter.reduction); js += performance.now() - z; ctx.resume(); });
    const t0 = performance.now(), out = await ctx.startRendering(), ms = performance.now() - t0, pcm = [0, 1].map((i) => { const u = new Uint8Array(out.getChannelData(i).buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); });
    const log = a.log.map(({ bus, inst, m, t, end }) => ({ bus, inst, m, t, end })); a.dispose(); return { ms, js, voices, squeeze, seconds, pcm, log, mode: null };
  }, c);
  [r.L, r.R] = r.pcm.map((s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }); delete r.pcm; return r;
}
export function wav(L, R, sr = 48000) { const b = Buffer.alloc(44 + L.length * 4); b.write('RIFF'); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40); for (let i = 0; i < L.length; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } return b; }
if (process.argv[1]?.endsWith('shanty-chamber/check.mjs')) {
  await mkdir(dir, { recursive: true }); const s = await open(), res = {};
  try { await render(s.p, { seconds: 3, state: {} }); // warm up
    for (const k of want.length ? want : ['day', 'night', 'crisis']) { const r = await render(s.p, CASES[k]), mono = r.L.map((v, i) => (v + r.R[i]) / 2); await writeFile(`${dir}/${k}.wav`, wav(r.L, r.R)); res[k] = { cpuPercent: +(r.ms / r.seconds / 10).toFixed(2), scriptPercent: +(r.js / r.seconds / 10).toFixed(2), voices: r.voices, limiterDb: +r.squeeze.toFixed(1), ...M.loudness(r.L, r.R, 48000), onPhone: M.loudness(M.phone(r.L, 48000), M.phone(r.R, 48000), 48000).integrated, ...M.levels(r.L, r.R), ...M.spectrum(mono, 48000), clashes: M.clashes(r.log, r.seconds) }; if (k === 'long') res[k].repeat = M.repetition(mono, 48000); }
  } finally { await s.close(); }
  console.log(JSON.stringify({ engine, errors: s.errors, ...res }, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) && ['octavesDb', 'secondsByParts'].includes(k) ? JSON.stringify(v) : v), 1));
}
