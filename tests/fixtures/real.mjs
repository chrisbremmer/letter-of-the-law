// The baked week, opened once for each program, in Node or on a page. make.mjs writes it. Everything that hands it out makes a fresh copy.
import { unpack } from './pack.mjs';
const url = new URL('real.json.gz', import.meta.url);
async function open() {
  if (typeof process === 'object' && process.versions?.node) {
    const [{ readFileSync }, { gunzipSync }] = await Promise.all([import('node:fs'), import('node:zlib')]);
    return gunzipSync(readFileSync(url)).toString(); }
  const r = await fetch(url); if (!r.ok) throw new Error('tests/fixtures/real.json.gz is missing: run make.mjs');
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
}
export const real = unpack(await open());
