// node tools/heavy.mjs node tests/shell/claude-page.mjs [chrome|webkit|firefox]   The bridge, the prompt and the clerk in a real browser,
// with each scene of the fake put in place before the page loads. A bare page, so it says nothing about main.js or the sheet.
import { chromium, firefox, webkit } from 'playwright';
import { serve } from '../../tools/serve.mjs';
import { pageScript } from '../fake-claude.mjs';
const kind = process.argv[2] ?? 'chrome', srv = await serve('.'), bad = [];
const browser = kind === 'webkit' ? await webkit.launch() : kind === 'firefox' ? await firefox.launch() : await chromium.launch({ channel: 'chrome' });
const WANT = { none: 'local', signedout: 'local', gone: 'local', expired: 'later', refuse: 'hide', declined: 'reword', limit: 'later', broken: 'again', empty: 'reword', junk: 'local', cut: 'local', good: 'slip', mended: 'slip', hang: 'quiet' };
try {
  for (const [name, want] of Object.entries(WANT)) {
    const page = await browser.newPage(), said = []; page.on('console', (m) => { if (!/favicon|404/.test(m.text() + m.location().url)) said.push(m.text()); }); page.on('pageerror', (e) => said.push(String(e)));
    await page.route('**/bare.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>bare</title>' })); await page.addInitScript(pageScript(name)); await page.goto(`${srv.url}/bare.html`);
    const got = await page.evaluate(async () => {
      const [B, C, F] = await Promise.all(['shell/claude-bridge.js', 'clerk/clerk.js', 'clerk/rules.js'].map((f) => import(`/game/${f}`)));
      const real = C.createClerk({ runs: (r) => ({ ok: !F.needs(r).length, missing: F.needs(r) }), translate: (rule) => ({ laws: [], rule, left: [], figures: [], absent: '', used: {} }), facts: () => ({}) });
      const ctx = { book: [], week: 2, problem: { id: 'rats', tickets: [] } }, clerk = B.createClerk({}), ctl = new AbortController(); setTimeout(() => ctl.abort(), 2500);
      const r = await B.consult({ clerk, text: 'No noise at night', have: [], signal: ctl.signal, host: { send: async (op, a) => real.take(a.reply, a.text, ctx) } });
      return r.ok ? { next: 'slip', source: r.reading.source } : { next: r.next, code: r.code };
    });
    const ok = got.next === want && !said.length; if (!ok) bad.push(name); console.log(`${ok ? 'ok  ' : 'FAIL'} ${kind} ${name} ${JSON.stringify(got)} ${said.join(' | ')}`); await page.close();
  }
} finally { await browser.close(); await (srv.close?.() ?? srv.stop?.()); }
console.log(bad.length ? `FAILED: ${bad.join(' ')}` : `all passed in ${kind}`); process.exit(bad.length ? 1 : 0);
