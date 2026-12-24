// node tools/heavy.mjs node tests/shell/play.mjs NAME [--phone] --do tests/shell/ending.mjs [--weeks n] [--pick i] [--law "text|text"]
// Plays quickly to the end of a term, or resigns after n weeks, and looks hard at the last page: whose face is in the picture, whether the
// page and its button share a phone's screen, whether the reason is printed, whether no law is cut short, and the picture to keep.
import { writeFileSync } from 'node:fs';
export default async function ending(page, { h, log, shot, o }) {
  const S = (f, x) => page.evaluate(f, x), weeks = Number(o.weeks ?? 5), wait = (ms) => page.waitForTimeout(ms), laws = o.law ? String(o.law).split('|') : [];
  const bad = (why) => { log('FAILED', why); process.exitCode = 1; };
  for (let w = 0; w < weeks; w++) {
    await h.write(laws[w] ? { type: 'text', text: laws[w] } : { type: 'ticket', i: Number(o.pick ?? 0) % 3 }, async (s) => { if (s === 'writing') { await h.rate(4); await wait(3000); if (page.phone) {
      const cut = await S(() => { const b = document.querySelector('.leaf.main.down .body'); return b.scrollHeight - b.clientHeight; }); if (cut > 2) log('week', w + 1, 'writing sheet scrolls by', cut); await shot(`w${w + 1}-writing`); } } });
    await h.watch(async (s) => { if (s === 'card') { await h.rate(0); await wait(2600); const f = await S(() => ({ how: document.querySelector('.case .flips')?.getAttribute('aria-label') ?? null,
      over: (() => { const b = document.querySelector('.leaf.case.down .body'); return b.scrollHeight - b.clientHeight; })() })); if (f.how || f.over > 2) { log(f.how, 'scrolls by', f.over); }
      if (f.how || w === 0) await shot(`w${w + 1}-card`); await h.rate(4); } });
    const e = await h.onwards(); if (e.screen === 'ending') break;
  }
  if ((await h.state()).screen !== 'ending') { await h.press('#bill .way-menu'); await wait(300); await h.press('.mn button:has-text("Resign")'); await wait(300); await h.press('.mn .mn-view:not([hidden]) button:has-text("Resign")'); }
  await h.on('ending'); await page.waitForFunction(() => __game.state.paper && document.querySelector('.pv-frame canvas')); await wait(2200); await shot('ending');
  const p = await S(() => { const box = (q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
    return { how: __game.state.ending.how, note: document.querySelector('.pv-plate figcaption')?.textContent, why: document.querySelector('.pv-why')?.textContent ?? null, button: box('.pv-copy'), page: box('.pv-page'), tall: innerHeight,
      wrote: [...document.querySelectorAll('.pv-wrote q')].map((x) => x.textContent), copy: __game.state.paper.copyText, c: __game.state.ending.counters && [__game.state.ending.counters.purse, __game.state.ending.counters.bread, __game.state.ending.counters.trust] }; });
  log(JSON.stringify(p, null, 1));
  if (page.phone && p.button[1] > p.tall) bad(`the button ends at ${p.button[1]} of ${p.tall}`);
  if (p.wrote.some((w) => /(…|\.\.\.)”?$/.test(w))) bad('a law is cut short'); if (p.how !== 'resigned' && p.how !== 'missed' && !p.why) bad('no reason given');
  await h.press('.pv-photo'); await page.waitForSelector('.pv-keep img'); await wait(400); await shot('keep');
  const data = await S(async () => { const b = await (await fetch(document.querySelector('.pv-keep img').src)).blob(); return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); });
  writeFileSync(`${o.dir ?? 'tmp/w2-plug'}/${process.argv[2]}/picture.png`, Buffer.from(data.split(',')[1], 'base64')); await h.press('.pv-keep button:has-text("Close")');
  await S(() => document.querySelector('.pv-over')?.scrollIntoView()); await wait(300); await shot('overleaf');
}
