// The front page as one picture to keep or send: masthead, headline, engraving, one law with what came of it, and the verdict.
// Drawn on a canvas when somebody asks for it. Called by ui/paper-view.js, which shows it as an ordinary image: a finger held on it, or a
// right click, saves it in every browser, and nothing is downloaded by the page itself.
const W = 1080, H = 1350, EDGE = 54, INK = '#2b1c15', FAINT = '#5f4937', RED = '#9c2a1d', WOOD = '"Holtwood One SC",Rockwell,Georgia,serif',
  BOOK = '"Old Standard TT",Georgia,"Times New Roman",serif';

/** The words broken into lines no wider than `wide`. measure(text) gives a width. A single long word is cut. */
export function wrap(text, wide, measure) {
  const out = []; let line = '';
  for (let word of String(text ?? '').split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word; if (measure(next) <= wide) { line = next; continue; }
    if (line) out.push(line);
    while (measure(word) > wide && word.length > 1) { let n = word.length - 1; while (n > 1 && measure(word.slice(0, n)) > wide) n--;
      out.push(word.slice(0, n)); word = word.slice(n); }
    line = word; }
  return line ? [...out, line] : out;
}

/** paper: what is printed. picture(w, h): the engraving at that size, on a transparent ground, or null. Resolves to a canvas. */
export async function clipping({ headline, wrote, did, verdict, why, stamp, town, week, of, invite }, picture) {
  await Promise.all([`400 40px ${WOOD}`, `400 40px ${BOOK}`, `700 40px ${BOOK}`,
    `italic 400 40px ${BOOK}`].map((f) => document.fonts?.load(f)
    .catch(() => null)));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const ground = g.createLinearGradient(0, 0, W * 0.3, H); ground.addColorStop(0, '#fbf4e2'); ground.addColorStop(0.45, '#f5ead0');
    ground.addColorStop(1, '#e6d6b0');
  g.fillStyle = ground; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
  const wide = (t) => g.measureText(t).width, inner = W - 2 * EDGE, rule = (y, thick = 2) => { g.fillStyle = INK; g.fillRect(EDGE, y,
    inner, thick); };
  /** Sets lines of text from the top down and returns where they end. The size gives way until they fit in `most` lines. */
  const set = (text, { x = EDGE, y, w = inner, size, least = size * 0.62, most = 9, face = BOOK, style = '', lead = 1.16, color = INK,
    mid = false }) => {
    let lines; for (; ; size -= 2) { g.font = `${style} ${size}px ${face}`; lines = wrap(text, w, wide);
      if (lines.length <= most || size <= least) break; }
    if (lines.length > most) { lines = lines.slice(0, most); lines[most - 1] = lines[most - 1].replace(/\W*\s?\S*$/, '…'); }
    // centred lines of about the same length, so that no word is left alone on the last
    if (mid) for (let n = w * 0.97; n > w * 0.45; n *= 0.97) { const even = wrap(text, n, wide); if (even.length > lines.length) break;
      if (lines.length <= most) lines = even; }
    g.fillStyle = color; g.textAlign = mid ? 'center' : 'left'; lines.forEach((l, i) => g.fillText(l, mid ? x + w / 2 : x,
      y + size * (0.86 + i * lead)));
    return y + size * lead * lines.length; };

  let y = set('The Verbatim Echo', { y: 40, size: 96, most: 1, face: WOOD, mid: true }) + 2; rule(y);
  g.font = `italic 400 32px ${BOOK}`; g.fillStyle = INK; g.textAlign = 'left'; g.fillText(`Town ${town}`, EDGE, y + 36);
    g.textAlign = 'center';
  g.fillText('Final edition', W / 2, y + 36); g.textAlign = 'right'; g.fillText(`Week ${week} of ${of}`, W - EDGE, y + 36); rule(y + 48);
    rule(y + 53);
  y = headline ? set(headline, { y: y + 70, size: 82, most: 3, style: '700', lead: 1.03, mid: true }) + 14 : y + 76;

  // what lies under the picture is set first, from the foot upwards, so that the picture gets all the room there is
  const low = (list, end) => { let at = end; for (const [text, o] of list) { g.font = `${o.style ?? ''} ${o.size}px ${o.face ?? BOOK}`;
    at -= Math.min(o.most, wrap(text, inner, wide).length) * o.size * 1.16; set(text, { ...o, y: at }); at -= 10; } return at; };
  let end = low([[invite, { size: 34, most: 2, style: '700', mid: true }]], H - 34); rule(end - 2, 3); rule(end + 4); end -= 14;
  if (why) end = low([[why, { size: 34, most: 2, style: 'italic', mid: true, color: FAINT }]], end);
  if (verdict) end = low([[verdict, { size: 34, most: 2, mid: true }]], end);
  const col = (inner - 40) / 2, tall = (text, size, style) => { g.font = `${style} ${size}px ${BOOK}`; return wrap(text, col,
    wide).length * size * 1.16; };
  if (wrote) {
    const size = tall(`“${wrote}”`, 40, '700') > 200 ? 32 : 40, h = Math.min(260, Math.max(tall(`“${wrote}”`, size, '700'),
      did ? tall(did, size - 4, '') : 0)) + 48;
    end -= h + 12; rule(end - 6);
    set('You wrote', { y: end + 6, size: 27, face: WOOD, color: RED, w: col }); set(`“${wrote}”`, { y: end + 44, size,
      w: did ? col : inner, style: '700', most: 6 });
    if (did) { set('They did', { x: EDGE + col + 40, y: end + 6, size: 27, face: WOOD, color: RED, w: col });
      set(did, { x: EDGE + col + 40, y: end + 44, size: size - 4, w: col, most: 6 }); g.fillStyle = '#2b1c1566';
        g.fillRect(EDGE + col + 20, end + 8, 2, h - 12); }
    end -= 18;
  }
  const h = Math.round(end - y), print = h > 120 ? await picture(inner, h) : null;
  if (print) { g.globalCompositeOperation = 'multiply'; g.drawImage(print, EDGE, y, inner, h); g.globalCompositeOperation = 'source-over'; }
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(EDGE, y, inner, h); g.lineWidth = 1; g.strokeRect(EDGE + 7, y + 7, inner - 14, h - 14);
  if (stamp) {
    g.save(); g.font = `400 46px ${WOOD}`; const sw = wide(stamp) + 52; g.translate(W - EDGE - 26 - sw / 2, y + 66); g.rotate(-0.03);
    g.fillStyle = '#f5ead0f2'; g.fillRect(-sw / 2, -42, sw, 84); g.strokeStyle = RED; g.lineWidth = 3; g.strokeRect(-sw / 2 + 2, -40,
      sw - 4, 80);
    g.strokeRect(-sw / 2 + 9, -33, sw - 18, 66); g.fillStyle = RED; g.textAlign = 'center'; g.fillText(stamp, 0, 16); g.restore(); }
  return c;
}
