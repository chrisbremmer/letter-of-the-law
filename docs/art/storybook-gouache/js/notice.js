// The law, read out on painted paper. Words arrive at the crier's pace.
import { rng, css, shade } from './util.js';

const LAW = 'No goose may enter the tavern.';
const READ = [['Who', 'Geese. All of them.'], ['What', 'Entering, on foot.'], ['Not covered', 'A goose that is carried in. It has not entered. It has been brought.']];

function paintSheet(cv, w, h, seed, cols, dpr = Math.min(devicePixelRatio || 1, 2)) {
  cv.width = w * dpr; cv.height = h * dpr; const x = cv.getContext('2d'), r = rng(seed); x.scale(dpr, dpr);
  const m = 9, edge = [], side = (x0, y0, x1, y1) => { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 17)); for (let i = 0; i < n; i++) { const t = i / n, j = () => (r() - 0.5) * 4.6; edge.push([x0 + (x1 - x0) * t + j(), y0 + (y1 - y0) * t + j()]); } };
  side(m, m + 3, w - m - 2, m); side(w - m, m, w - m - 3, h - m - 8); side(w - m, h - m - 6, m + 3, h - m); side(m, h - m, m + 2, m + 3);
  const path = (dx = 0, dy = 0) => { x.beginPath(); edge.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0] + dx, p[1] + dy)); x.closePath(); };
  path(5, 7); x.fillStyle = 'rgba(52,36,78,.42)'; x.fill(); path(); x.fillStyle = css(cols[0]); x.fill(); x.save(); path(); x.clip(); x.lineCap = 'butt';
  for (let i = 0; i < (w * h) / 420; i++) { const px = r() * w, py = r() * h, L = r.range(24, 78), a = r.range(-0.16, 0.16), c = shade(r.pick(cols), r.range(0.985, 1.015)); for (let k = 0; k < 5; k++) { x.strokeStyle = css(shade(c, r.range(0.985, 1.012)), 0.34); x.lineWidth = r.range(1.6, 3.4); const o = k * 2.7; x.beginPath(); x.moveTo(px, py + o); x.lineTo(px + Math.cos(a) * L * r.range(0.8, 1.1), py + o + Math.sin(a) * L); x.stroke(); } }
  x.restore(); path(-1, -1); x.strokeStyle = 'rgba(255,253,240,.75)'; x.lineWidth = 1.6; x.stroke();
}

export function initNotice(api) {
  const $ = (s) => document.querySelector(s), law = $('#law'), read = $('#read'); if (!law) return { sync() {} };
  LAW.split(' ').forEach((w, i) => { const s = document.createElement('span'); s.className = 'w' + (w === 'enter' ? ' hot' : ''); s.style.setProperty('--d', `${0.5 + i * 0.33}s`); s.textContent = w; law.append(s, ' '); });
  READ.forEach(([k, v], i) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.style.setProperty('--d', `${2.9 + i * 0.5}s`); if (i === 2) d.className = 'loop'; d.append(a, b); read.append(d); });
  const sheets = () => { for (const [q, seed, cols] of [['#notice', 4, [[255, 246, 222], [252, 239, 209], [247, 230, 194], [255, 250, 233]]], ['#tags', 9, [[47, 111, 115], [53, 122, 124], [42, 100, 108]]]]) { const el = $(q), c = el.querySelector('canvas'); paintSheet(c, el.offsetWidth, el.offsetHeight, seed, cols); } };
  const sync = () => { $('#bTime').textContent = api.time() === 'day' ? 'Nightfall' : 'Daybreak'; $('#bView').textContent = api.view() === 'wide' ? 'Go down to the square' : 'Back up the hill'; sheets(); };
  $('#bTime').onclick = () => api.setTime(api.time() === 'day' ? 'night' : 'day', 2600); $('#bView').onclick = () => api.setView(api.view() === 'wide' ? 'close' : 'wide', 3200);
  sync(); document.fonts?.ready.then(sheets); addEventListener('resize', sheets); return { sync };
}
