// Typed arrays in JSON, for Node and the browser: { $: 'Float32Array', b: base64 }. Everything else is JSON as it stands.
const TYPES = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
const to64 = (a) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const from64 = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b.buffer; };
export function pack(x) {
  if (ArrayBuffer.isView(x)) return { $: x.constructor.name, b: to64(x) };
  if (Array.isArray(x)) return x.map(pack);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, pack(v)]));
  if (typeof x === 'number' && !Number.isFinite(x)) throw new Error(`cannot be written: ${x}`);
  return x;
}
export const unpack = (text) => JSON.parse(text, (k, v) => (v?.$ ? new TYPES[v.$](from64(v.b)) : v));
