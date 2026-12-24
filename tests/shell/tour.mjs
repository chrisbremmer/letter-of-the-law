// node tools/heavy.mjs node tests/shell/play.mjs NAME [--phone] --do tests/shell/tour.mjs [--parts "menu book tiles ..."] [--claude good]
// Works every piece that is not the week itself with real presses, one after another, and keeps a picture of each. A part that fails is
// told and photographed, and the tour goes on with the next one.
export default async function tour(page, { h, log, shot, o }) {
  const parts = String(o.parts ?? 'film menu book built tiles week thread sunday paper').split(' '), has = (x) => parts.includes(x);
  const wait = (ms) => page.waitForTimeout(ms), S = (f) => page.evaluate(f), gone = () => S(() => __game.do('close'));
  const part = async (name, fn) => { if (!has(name)) return; try { await fn(); log('ok', name); } catch (e) {
    log('FAILED', name, String(e.message).split('\n').slice(0, 3).join(' ')); await shot(`failed-${name}`).catch(() => {}); await gone(); } };
  const sound = () => S(() => __stats.times.sound ?? null), click = (text, root = '') => h.press(`${root} button:has-text("${text}")`.trim());
  const text = (sel) => page.locator(sel).first().innerText().catch(() => '');
  const begin = async () => { const s = await h.on('opening', 'problem', 'writing'); if (s.screen === 'opening') { await h.press('#film button');
    await page.waitForFunction(() => !document.getElementById('film')); } if (s.screen === 'problem') await h.act(); await h.on('writing'); };
  await part('film', async () => { await h.on('opening'); await wait(2600); await shot('film'); });
  await begin(); await wait(900); await shot('writing');
  await part('menu', async () => {
    await h.press('#bill .way-menu'); await wait(700); await shot('menu');
    await h.press('.mn label:has-text("200%")'); await wait(300); await shot('menu-200'); await h.press('.mn label:has-text("100%")');
    await click('How to play', '.mn'); await wait(300); await shot('menu-help'); await click('Back to the menu', '.mn');
    await click('New town', '.mn'); await wait(300); await shot('menu-doubt'); await click('Stay here', '.mn');
    await h.press('.mn label:has-text("Off") >> nth=0'); log('sound off', await S(() => __game.state.settings.sound)); await h.press('.mn label:has-text("On") >> nth=0');
    await click('Close', '.mn'); await wait(300); });
  await part('book', async () => {
    if (page.phone) { await h.press('#bill .way-menu'); await wait(300); await click('Statute book', '.mn'); } else await h.press('#bill .way-book');
    await wait(700); await shot('book'); await click('Change its words', '.bk'); await wait(500);
    log('box says', JSON.stringify(await page.inputValue('#draft'))); await shot('book-reword'); await page.fill('#draft', '');
    await S(() => __game.do({ do: 'open', panel: 'book' })); await wait(500); await click('Repeal it', '.bk'); await h.on('change'); await wait(900); await shot('book-repeal');
    log('draft after repeal', JSON.stringify(await S(() => __game.state.draft))); await click('Reword', '.leaf.main'); await h.on('writing'); });
  await part('built', async () => { await S(() => __game.do({ do: 'open', panel: 'built' })); await wait(2500); await shot('built'); await click('Next', '.bt'); await wait(1600); await shot('built-next');
    await click('Close', '.bt'); await wait(200); });
  await part('tiles', async () => {
    await page.fill('#draft', ''); await h.type(o.law ?? 'Bakers may not sell cake after noon'); await h.press('#read'); await h.on('reading', 'offers', 'change'); await wait(1200); await shot('reading');
    const ask = page.locator('.leaf.main button:has-text("Not what I meant"), .leaf.main button:has-text("Build it myself")').first(); await ask.click(); await wait(700); await shot('builder');
    await h.press('.sb-word[data-key=obj]'); await page.waitForSelector('.sb-tile'); await wait(700); await shot('tray');
    await h.press('.sb-tile:not(.sb-on) >> nth=1'); await h.on('reading'); await wait(900); await shot('built-word'); log('law now', await text('.law-text'), '|', await text('.sb-line'));
    await S(() => __game.do({ do: 'set', key: 'text', value: 2 })); await wait(300); await h.press('.sb-word[data-key=who], .sb-word[data-key=act]'); await page.waitForSelector('.sb-tile'); await wait(700); await shot('tray-200');
    await S(() => __game.do('close')); await S(() => __game.do({ do: 'set', key: 'text', value: 1 })); await click('Put it back', '.sb').catch(() => log('no Put it back')); await wait(700);
    log('put back', await text('.sb-line')); await click('Reword', '.leaf.main'); await h.on('writing'); await page.fill('#draft', ''); });
  const cards = async (first) => { let n = 0; for (;;) { const s = await h.on('playing', 'card', 'sunday'); if (s.screen === 'sunday') return; if (s.screen === 'playing') { await h.on('card', 'sunday'); continue; }
    n++; await wait(1500); log('card', n, JSON.stringify((await text('.case .facts')).split('\n').filter(Boolean).slice(0, 2))); if (first) await shot(`card-${n}`);
    if (first && await page.locator('.asks-back').count()) await part('thread', async () => {
      log('asks', await text('.asks-back')); await h.press('.asks-back'); await wait(3600); await shot('thread-1');
      for (let i = 2; i < 7; i++) { const last = await text('.thread .act'); await h.press('.thread .act'); await wait(last.includes('Back to') ? 800 : 3600); await shot(`thread-${i}`); if (/back to/i.test(last)) break; } });
    const at = await S(() => __game.state.stop); await h.act(); await page.waitForFunction((k) => __game.state.stop > k || __game.state.screen !== 'card', at); } };
  await part('week', async () => { await page.fill('#draft', ''); await h.press(`.leaf.down .tickets .ticket >> nth=${o.pick ?? 0}`); await h.on('reading', 'change'); await h.press('#seal'); await wait(1300); await shot('sealing'); await cards(true); });
  await part('sunday', async () => { await wait(900); await shot('sunday'); const s = await h.onwards(); await wait(1200); await shot(s.screen); if (s.screen === 'problem') { await h.act(); await h.on('writing'); } });
  await part('claude', async () => {
    await page.fill('#draft', ''); await h.type(o.law ?? 'Bakers may not sell cake after noon'); await h.press('#read'); await h.on('reading', 'offers', 'change'); await wait(900); log('claude is', await S(() => __game.state.claude));
    await page.locator('.larger button').first().scrollIntoViewIfNeeded(); await shot('claude-link'); await h.press('.larger button'); await wait(150); await shot('claude-asked');
    await page.waitForFunction(() => ['slip', 'off', 'slow'].includes(__game.state.claude), null, { timeout: 30000 }); await wait(700); await shot('claude-answer'); log('claude is', await S(() => __game.state.claude), await text('.larger'));
    if (await page.locator('.claude-slip button').count()) { await h.press('.claude-slip button'); await wait(900); await shot('claude-used'); log('law now', await text('.law-text')); }
    log('spoken', JSON.stringify(await S(() => window.__fake?.log)).slice(0, 400)); });
  // the rest of the term, each Monday another ticket, to its proper end
  await part('rest', async () => { for (let k = 1; k < 10; k++) { await page.fill('#draft', ''); const n = await page.locator('.leaf.down .tickets .ticket').count();
    await h.press(`.leaf.down .tickets .ticket >> nth=${(k + Number(o.pick ?? 0)) % n}`); await h.on('reading', 'change'); await h.press('#seal'); await cards(false); await wait(700); await shot(`sunday-${k + 1}`);
    const s = await h.onwards(async (x) => { if (x === 'letters') { await wait(900); await shot(`letter-${k + 1}`); } }); if (s.screen === 'ending') { log('ended', s.how, 'week', s.week); return; }
    await wait(900); await shot(`monday-${k + 2}`); await h.act(); await h.on('writing'); } });
  await part('paper', async () => {
    if ((await h.state()).screen !== 'ending') { await h.press('#bill .way-menu'); await wait(300); await click('Resign', '.mn'); await wait(300); await click('Resign', '.mn .act'.replace(' .act', ' .mn-view:not([hidden])')); }
    await h.on('ending'); await wait(400); await shot('ending'); await page.waitForFunction(() => __game.state.paper); await wait(3500); await shot('paper');
    await click('Copy for a friend', '.pv'); await wait(400); await shot('paper-copied'); await click('Menu', '.pv-acts'); await wait(500); await shot('paper-menu'); await click('Close', '.mn');
    await S(() => document.querySelector('.pv-over')?.scrollIntoView()); await wait(400); await shot('overleaf'); log(await S(() => __game.state.paper.copyText));
    await click('New town', '.pv-acts'); await h.on('problem', 'opening', 'writing'); await wait(2500); await shot('new-town'); });
  log('sound loaded at', await sound(), 'more at', await S(() => __stats.times.more), 'asides', JSON.stringify(await S(() => __stats.asides)));
}
