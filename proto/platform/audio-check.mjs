// node proto/platform/audio-check.mjs [folder for WAVs]   Cost of the audio graph in three browsers, and levels of the rendered sound.
import { chromium, webkit, firefox } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from '../../tools/serve.mjs';
const dir = process.argv[2], srv = await serve('.'), MOODS = { day: { bustle: 0.5 }, festival: { bustle: 1 }, trouble: { tension: 1, bustle: 0.4 }, night: { night: 1, bustle: 0.1 } };
const one = async (name, type, opts) => {
  const b = await type.launch(opts), p = await b.newPage(); await p.goto(`${srv.url}/proto/platform/index.html?noaudio#town-1`);
  const cost = await p.evaluate(async (MOODS) => {
    const { bake } = await import('./audio-bake.js'), { renderOffline } = await import('./audio.js'), bank = window.__bank = bake(), small = bake(true), out = {};
    const med = async (bk, o) => { const v = []; for (let i = 0; i < 3; i++) v.push((await renderOffline(bk, { seconds: 27, ...o })).ms / 270); return +v.sort((x, y) => x - y)[1].toFixed(2); };
    await renderOffline(bank, { seconds: 5 }); // warm up
    for (const [k, mood] of Object.entries(MOODS)) out[k] = await med(bank, { mood });
    out.festivalNoReverb = await med(bank, { mood: MOODS.festival, reverb: false }); out.festivalPhoneReverb = await med(small, { mood: MOODS.festival }); return out;
  }, MOODS);
  const levels = {};
  if (name === 'chrome') for (const [k, mood] of [...Object.entries(MOODS), ['bell', { bustle: 0.2 }]]) {
    const r = await p.evaluate(async ([mood, bell]) => { const { renderOffline } = await import('./audio.js'); const { out, notes } = await renderOffline(window.__bank, { seconds: bell ? 8 : 27, mood, bell }); const L = out.getChannelData(0), R = out.getChannelData(1), u = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { u[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; u[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
      let pk = 0, sq = 0, clip = 0; for (const c of [L, R]) for (const v of c) { pk = Math.max(pk, Math.abs(v)); sq += v * v; if (Math.abs(v) >= 1) clip++; } const by = new Uint8Array(u.buffer); let s = ''; for (let i = 0; i < by.length; i += 8192) s += String.fromCharCode(...by.subarray(i, i + 8192)); return { peak: +pk.toFixed(2), rmsDb: +(10 * Math.log10(sq / L.length / 2)).toFixed(1), clip, notes, pcm: btoa(s) }; }, [mood, k === 'bell']);
    const pcm = Buffer.from(r.pcm, 'base64'); delete r.pcm; levels[k] = r;
    if (dir) { const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(192000, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); await mkdir(dir, { recursive: true }); await writeFile(`${dir}/${k}.wav`, Buffer.concat([h, pcm])); }
  }
  await b.close(); return [name, { percentOfOneCore: cost, ...(name === 'chrome' ? { levels } : {}) }];
};
const res = []; for (const x of [['chrome', chromium, { channel: 'chrome' }], ['webkit', webkit, {}], ['firefox', firefox, {}]]) res.push(await one(...x)); // one at a time: this is a timing
await srv.close(); console.log(JSON.stringify(Object.fromEntries(res), null, 1));
