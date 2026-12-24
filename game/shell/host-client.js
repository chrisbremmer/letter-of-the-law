// The page's end of the simulation worker: requests become promises, pushes go to listeners (CONTRACTS section 9). Used by main.js and
// playTerm.
// If the worker cannot start, the same handler runs on the page. That code is fetched only then.
// A healthy worker speaks as soon as its files have come. One that has said nothing for PATIENCE is not waited for blindly, because the
// connection may only be slow: the page fetches the same files itself, and if they are here and the worker is still silent after GRACE,
// it will never speak.
const PATIENCE = 2500, GRACE = 1500, simulation = () => import('../sim/worker.js');

/** host.mode is 'worker' or 'page'. restart() throws the worker away, for the recovery curtain: afterwards the town must be booted again.
 * */
export function createHostClient({ inline = false, Worker = globalThis.Worker, url = new URL('../sim/worker.js', import.meta.url),
  patience = PATIENCE, grace = GRACE, load = simulation } = {}) {
  let worker = null, handle = null, alive = false, timer = 0, ids = 0, life = 0, gone = false, dead = false;
  const waits = new Map(), hears = new Set(), client = { mode: 'worker', send, on, restart, dispose };

  function hear(m) {
    if (!alive) { alive = true; clearTimeout(timer); }
    if (m?.push) { for (const fn of [...hears]) fn(m); return; }
    const w = waits.get(m?.id); if (!w) return;
    waits.delete(m.id); if (m.ok) w.ok(m.value); else w.bad(new Error(String(m.error ?? 'the simulation gave no reason').slice(0, 300)));
  }
  const failAll = (why) => { const all = [...waits.values()]; waits.clear(); for (const w of all) w.bad(new Error(why)); };
  function stop() { clearTimeout(timer); if (worker) { worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate(); } worker = handle = null; alive = false; life++; }

  async function onPage() {      // same messages, same results, on the page's own thread
    stop(); client.mode = 'page'; const mine = life;
    try {
      const { createHost } = await load(); if (mine !== life || gone) return;
      handle = createHost((m) => queueMicrotask(() => { if (mine === life) hear(m); }), { page: true });
      for (const [id, w] of [...waits]) handle({ id, op: w.op, args: w.args });
    } catch (e) { if (mine !== life) return; dead = true; failAll(`the simulation did not load: ${e?.message ?? e}`); }
  }
  async function doubt() {
    const mine = life; await load().catch(() => { /* onPage will say so */ });
    if (mine === life && !alive) timer = setTimeout(() => { if (!alive) onPage(); }, grace);
  }
  function start() {
    client.mode = 'worker'; dead = false;
    if (inline || typeof Worker !== 'function') return void onPage();
    try {
      worker = new Worker(url, { type: 'module' });
      worker.onmessage = (e) => hear(e.data);
      worker.onmessageerror = () => crash('a message could not be read');
      worker.onerror = (e) => { e.preventDefault?.(); if (alive) crash(e.message ?? 'the worker stopped'); else onPage(); };
      timer = setTimeout(doubt, patience);
    } catch { onPage(); }
  }
  function crash(why) { stop(); dead = true; failAll(why); for (const fn of [...hears]) fn({ push: 'crashed', text: why }); }

  function send(op, args = {}, transfer = []) {
    return new Promise((ok, bad) => {
      if (gone || dead) return bad(new Error('the simulation is not running'));
      const id = ++ids; waits.set(id, { ok, bad, op, args });
      // neither yet: onPage sends what is waiting
      try { if (handle) handle({ id, op, args }); else worker?.postMessage({ id, op, args }, transfer); }
      catch (e) { waits.delete(id); bad(e); }
    });
  }
  function on(fn) { hears.add(fn); return () => hears.delete(fn); }
  function restart() { stop(); failAll('restarted'); start(); }
  function dispose() { gone = true; stop(); failAll('closed'); hears.clear(); }
  start();
  return client;
}
