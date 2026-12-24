// For memory.mjs: counts what the page holds on the graphics card, and compares one term with the next.

/** Runs in the page before anything else. Counts live textures, buffers and the like by watching them come and go. */
export function glCounter() {
  const n = (window.__gl = { textures: 0, buffers: 0, programs: 0, framebuffers: 0, vertexArrays: 0 }), P = window.WebGL2RenderingContext?.prototype; if (!P) return;
  for (const [key, name] of [['textures', 'Texture'], ['buffers', 'Buffer'], ['programs', 'Program'], ['framebuffers', 'Framebuffer'], ['vertexArrays', 'VertexArray']]) {
    const make = P[`create${name}`], drop = P[`delete${name}`], live = new WeakSet();
    P[`create${name}`] = function (...a) { const x = make.apply(this, a); if (x) { live.add(x); n[key]++; } return x; };
    P[`delete${name}`] = function (x) { if (x && live.delete(x)) n[key]--; return drop.call(this, x); };
  }
}
/**
 * Weighs the page and its worker through Chrome's own debugger, rubbish collected first. Bytes: objects, plus the arrays they hold outside the heap.
 * page and worker are null when there is nothing to weigh, never 0.
 */
export async function scales(page) {
  const cdp = page.cdp, sessions = new Map(), waits = new Map(); let ids = 0;
  cdp.on('Target.attachedToTarget', (e) => { if (e.targetInfo.type === 'worker') sessions.set(e.sessionId, true); }); cdp.on('Target.detachedFromTarget', (e) => sessions.delete(e.sessionId));
  cdp.on('Target.receivedMessageFromTarget', (e) => { const m = JSON.parse(e.message); waits.get(m.id)?.(m.result ?? null); waits.delete(m.id); });
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: false }); await new Promise((r) => setTimeout(r, 300));
  const toWorker = (sessionId, method) => new Promise((ok) => { const id = ++ids; waits.set(id, ok); setTimeout(() => ok(null), 20000); cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method }) }).catch(() => ok(null)); });
  const total = (u) => (u ? u.usedSize + (u.backingStorageSize ?? 0) : null);
  return async () => {
    for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage'); const mine = await cdp.send('Runtime.getHeapUsage'), theirs = [];
    for (const s of sessions.keys()) { await toWorker(s, 'HeapProfiler.collectGarbage'); theirs.push(total(await toWorker(s, 'Runtime.getHeapUsage'))); }
    return { page: total(mine), pageArrays: mine.backingStorageSize ?? null, worker: theirs.length && !theirs.includes(null) ? theirs.reduce((a, b) => a + b, 0) : null };
  };
}
const MB = 1048576, LEAST = { page: 2 * MB, worker: 2 * MB, dom: 40, textures: 2, buffers: 4, programs: 2, framebuffers: 2, vertexArrays: 4 };
/** Every later term against the first. More than 10% counts, unless it is too little to matter. */
export function growth(rows) {
  const [first, ...later] = rows, over = []; if (!first) return { over: ['no term was weighed'], text: 'nothing weighed', worst: null };
  let worst = 0; for (const r of later) for (const k of Object.keys(LEAST)) { const a = first[k], b = r[k]; if (typeof a !== 'number' || typeof b !== 'number') continue; const more = a ? b / a - 1 : b ? Infinity : 0;
    if (k === 'page' || k === 'worker') worst = Math.max(worst, more); if (more > 0.1 && b - a >= LEAST[k]) over.push(`${k} in term ${r.term}: ${k === 'page' || k === 'worker' ? `${(a / MB).toFixed(1)} to ${(b / MB).toFixed(1)} MB` : `${a} to ${b}`} (${Math.round(more * 100)}% more)`); }
  const unseen = ['page', 'worker'].filter((k) => typeof first[k] !== 'number');
  return { over, worst, text: `heap ${first.page ? `${(first.page / MB).toFixed(1)} MB` : 'unknown'} after the first, at most ${Math.round(worst * 100)}% more later${unseen.length ? `; could not weigh the ${unseen.join(' or the ')}` : ''}` };
}
