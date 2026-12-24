// node tools/heavy.mjs node tests/sheet/check.mjs [chrome|webkit|firefox]
// Every screen of the paper at five sizes: nothing off the page, targets of 44 px, the red action in view, no markup from player text.
// Then a week by keyboard alone, the idle hint, the live region, and reduced motion. Prints faults and exits 1 if there are any.
import { chromium, firefox, webkit } from 'playwright';
import { serve } from '../../tools/serve.mjs';
const kind = process.argv[2] ?? 'chrome', only = process.argv[3], srv = await serve('.'), faults = [],
    bad = (...a) => faults.push(a.join(' '));
const browser = kind === 'webkit' ? await webkit.launch() : kind === 'firefox' ? await firefox.launch()
    : await chromium.launch({ channel: 'chrome', headless: true });
const open = async (size, query, more = {}) => { const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] },
    ...more }), page = await ctx.newPage();
  page.on('pageerror', (e) => bad(query, 'page error', String(e))); page.on('console',
      (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text() + m.location().url)) bad(query, 'console', m.text()); });
  await page.goto(`${srv.url}/tests/sheet/page.html?${query}`); await page.waitForFunction(() => window.__ready, null, { timeout: 90000 });
      return { page, ctx }; };
const measure = () => { const out = [], seen = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width && r.height && s.visibility !== 'hidden' && !el.closest('[inert]'); }, W = innerWidth, H = innerHeight,
    name = (el) => `${el.tagName}.${el.className?.baseVal ?? el.className} "${(el.textContent || el.placeholder || '').slice(0, 30)}"`;
  for (const el of document.querySelectorAll('#bill,#strip,#rail,.leaf.down,#residents[open]')) { if (!seen(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -2 || r.right > W + 2 || r.top < -2
      || r.bottom > H + 2) out.push(`off the page: ${name(el).slice(0, 40)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
  for (const el of document.querySelectorAll('.leaf.down .body,#residents[open] .body')) if (el.scrollWidth > el.clientWidth + 1
      && getComputedStyle(el).overflowX !== 'hidden') out.push(`scrolls sideways: ${el.scrollWidth} in ${el.clientWidth} ${name(el).slice(0, 40)}`);
  for (const el of document.querySelectorAll('#ui button,#ui input,#ui textarea')) { if (!seen(el)) continue;
      const r = el.getBoundingClientRect(), a = getComputedStyle(el, '::after'),
      grow = el.matches('.proof,.ring') && a.position === 'absolute' ? 2 * -parseFloat(a.top) || 0 : 0, k = 0.985;
    if (r.height + grow < 44 * k
        || r.width + grow < 44 * k) out.push(`small target ${Math.round(r.width + grow)}x${Math.round(r.height + grow)}: ${name(el)}`); }
  for (const el of document.querySelectorAll('.leaf.down .foot .act')) { if (!seen(el)) continue;
      const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (r.bottom > H || r.top < 0 || !(el === top || el.contains(top)
      || top?.closest('.side,#residents'))) out.push(`red action out of reach: ${name(el)} under ${top && name(top)}`); }
  for (const el of document.querySelectorAll('.leaf.down .body')) if (seen(el) && el.clientHeight < 90
      && el.scrollHeight > el.clientHeight + 8) out.push(`only ${el.clientHeight}px to read in: ${name(el).slice(0, 40)}`);
  if (document.querySelector('#ui img,#ui script') || window.hacked) out.push('player text became markup');
  const live = document.querySelector('[aria-live]').textContent; if (!live && !['playing',
      'curtain'].includes(__sheet.game.state.screen)) out.push('nothing said aloud');
  return [...out, ...__sheet.errors]; };
const SIZES = { phone: [[390, 844], 1, { hasTouch: true, ...(kind === 'firefox' ? {} : { isMobile: true }) }], small: [[320, 568], 1],
    double: [[390, 844], 2], desk: [[1280, 800], 1], deskdouble: [[1280, 800], 2], side: [[844, 390], 1] };
const SCREENS = 'problem writing typing long nasty reading most offers nothing taken change repeal cat sealing playing card spread third sunday letters ending person counter claim cardperson mend residents'.split(' ');
try {
  for (const [label, [size, text, more]] of Object.entries(SIZES)) { if (only && only !== label) continue;
    const { page, ctx } = await open(size, `text=${text}&letters&guilt&still&settle=0`, more);
    for (const go of SCREENS) { await page.evaluate(async (g) => { const { game } = __sheet; await game.begin({ code: 1234 });
        await game.do({ do: 'loaded' }); document.querySelector('[aria-live]').textContent = ''; await __sheet.go(g);
        await new Promise((r) => setTimeout(r, 180)); }, go);
      for (const f of await page.evaluate(measure)) bad(`${label}/${go}:`, f); }
    await ctx.close(); }
  if (!only || only === 'keys') {
    const { page, ctx } = await open([1280, 800], 'go=problem&still'), at = () => page.evaluate(() => __sheet.game.state.screen),
        tab = async (text, max = 14) => { for (let i = 0; i < max;
        i++) { if (await page.evaluate((t) => document.activeElement.matches('button') && document.activeElement.textContent.includes(t),
        text)) return true; await page.keyboard.press(kind === 'webkit' ? 'Alt+Tab' : 'Tab'); } bad('keys: Tab never reached', text); return false; };
    const want = async (screen) => { for (let i = 0; i < 40 && await at() !== screen; i++) await page.waitForTimeout(100);
        if (await at() !== screen) bad('keys: wanted', screen, 'got', await at()); };
    await tab('Write a law'); await page.keyboard.press('Enter'); await want('writing'); await page.keyboard.type('asdf');
        await page.keyboard.press('Control+Enter'); await want('offers');
    await tab('Pay one shilling'); await page.keyboard.press('Enter'); await want('change'); await tab('Not what I meant');
        await page.keyboard.press('Enter');
        if (!await page.evaluate(() => document.activeElement.closest('.did'))) bad('keys: Did you mean did not take the focus');
    await tab('Set the seal'); await page.keyboard.press('Enter'); await want('sealing');
        await page.evaluate(() => __sheet.game.do({ do: 'cried' })); await want('playing');
        await page.evaluate(() => __sheet.game.do({ do: 'arrive', stop: 0 })); await want('card');
    await tab('24 rats'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
        if (!await page.evaluate(() => document.activeElement.closest('.side'))) bad('keys: the proof did not take the focus');
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
        if (!await page.evaluate(() => document.activeElement.classList.contains('proof'))) bad('keys: focus did not come back from the proof');
    await tab('And then'); await page.keyboard.press('Enter'); await want('playing');
        await page.evaluate(() => __sheet.game.do({ do: 'ended' })); await want('sunday'); await tab('On to Monday');
        await page.keyboard.press('Enter'); await want('problem');
    await page.evaluate(() => __sheet.game.do({ do: 'open', panel: 'residents' })); await page.waitForTimeout(1500);
        await page.keyboard.type('goose'); await page.waitForTimeout(200);
    const n = await page.evaluate(() => [document.querySelectorAll('#residents li').length,
        document.querySelectorAll('#residents li:not([hidden])').length]); if (n[0] !== 203 || n[1] !== 1) bad('keys: residents', n);
    await page.keyboard.press('Escape'); await page.waitForTimeout(100);
        if (await page.evaluate(() => document.querySelector('#residents').open)) bad('keys: Escape left the residents open');
    const moving = await page.evaluate(() => document.getAnimations().length); if (moving) bad('reduced motion:', moving,
        'animations running'); await ctx.close();
    const small = await open([390, 844], 'go=card&still', { hasTouch: true }); await small.page.tap('.case .proof');
        await small.page.waitForTimeout(200);
    if (await small.page.isVisible('.case .act')) bad('phone: the case card shows through under the proof');
        await small.page.tap('.side .shut'); await small.page.waitForTimeout(200);
    if (!await small.page.isVisible('.case .act')
        || !await small.page.evaluate(() => document.activeElement.classList.contains('proof'))) bad('phone: closing the proof did not go back to the card');
        await small.ctx.close();
    const idle = await open([390, 844], 'go=writing', { hasTouch: true }); await idle.page.waitForTimeout(16000);
    const penned = await idle.page.evaluate(() => [document.querySelector('#draft').value, __sheet.game.state.draft]);
        if (penned.some((x) => x !== 'Stop paying for rats.')) bad('idle: the pen wrote', JSON.stringify(penned));
    await idle.page.click('#read'); await idle.page.waitForTimeout(400);
        const via = await idle.page.evaluate(() => __sheet.game.state.reading?.source); if (via !== 'ticket') bad('idle: read as', via);
        await idle.ctx.close();
    // whoever goes to write after the pen has written gets a clean line, by a click and by the keys alone
    for (const way of ['click', 'keys']) { const late = await open([1280, 800], 'go=writing'); await late.page.waitForTimeout(16000);
      const had = await late.page.inputValue('#draft'); if (had !== 'Stop paying for rats.') bad('late: the pen wrote', had);
      if (way === 'click') await late.page.click('#draft'); else await late.page.focus('#draft');
      await late.page.keyboard.type('No one may sell cake.'); const got = await late.page.evaluate(() => [document.querySelector('#draft').value, __sheet.game.state.draft]);
      if (got.some((x) => x !== 'No one may sell cake.')) bad(`late: written after the pen, by ${way}`, JSON.stringify(got)); await late.ctx.close(); } }
} catch (e) { bad('stopped:', String(e)); } finally { await browser.close(); await srv.close(); }
console.log(faults.length ? [...new Set(faults)].join('\n') : 'clean'); console.log(`SHEET ${kind} ${faults.length} faults`);
    process.exitCode = faults.length ? 1 : 0;
