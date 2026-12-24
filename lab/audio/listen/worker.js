import { Stream } from './stream.js';
import { bake } from './foley.js';
let s = null, busy = 0;
onmessage = ({ data: m }) => {
  if (m.type === 'init') { s = new Stream(m.sr, m.seed); if (m.state) s.set(m.state); postMessage({ type: 'hello' }); const it = bake(m.sr); (function next() { const { value, done } = it.next(); if (done) return; if (!value) return setTimeout(next, 0); if (value.ready) postMessage({ type: 'baked' }); else postMessage({ type: 'shot', ...value }, value.ch.map((c) => c.buffer)); setTimeout(next, 0); })(); } // one sound per turn, so music is never kept waiting
  else if (m.type === 'state') s.set(m.state); else if (m.type === 'rest') s.rest(m.until);
  else if (m.type === 'chunk') { const t = performance.now(), ch = s.chunk(m.n), bars = s.band.bars.splice(0); busy += performance.now() - t; postMessage({ type: 'chunk', id: m.id, ch, bars, busy }, ch.map((c) => c.buffer)); }
};
