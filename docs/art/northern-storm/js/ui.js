// The law, read out on the crier's own scroll. Paper, rods and seal are drawn here; words are plain text.
import { rng, fbm2 } from './util.js';

export const LAW = { no: '14', title: 'Of Rats, and Payment', text: 'Any person who brings a dead rat to the courthouse shall be paid one penny.', clerk: ['Anyone. Any rat, from anywhere.', 'One penny each. No limit.'] };

function paper(w, h, seed) {
  const s = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const x = c.getContext('2d'), W = c.width, H = c.height, r = rng(seed); const im = x.createImageData(W, H), d = im.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / s, v = j / s, o = (j * W + i) * 4; const e = 5 + 5 * fbm2(v * 0.09, 3, 3), e2 = 5 + 5 * fbm2(v * 0.09, 40, 3), a = Math.min((u - e) * 1.4, (w - e2 - u) * 1.4);
    const n = fbm2(u * 0.012, v * 0.012, 4), f = fbm2(u * 0.5, v * 0.06, 3), g = fbm2(u * 0.9, v * 0.9, 2); let k = 0.9 + 0.13 * (n - 0.5) + 0.07 * (f - 0.5) + 0.07 * (g - 0.5);
    const edge = Math.min(u - e, w - e2 - u); k *= 1 - 0.22 * Math.exp(-edge / 9) - 0.1 * Math.exp(-edge / 40); const st = fbm2(u * 0.02 + 9, v * 0.02 + 4, 5), ring = Math.exp(-(((st - 0.56) / 0.006) ** 2)) * 0.09, wet = st > 0.56 ? 0.05 : 0; k -= ring + wet; k *= 1 - 0.16 * Math.exp(-v / 14) - 0.2 * Math.exp(-(h - v) / 18) + 0.03 * Math.sin(v / h * 9);
    d[o] = 232 * k; d[o + 1] = 226 * k + (wet ? 1 : 0); d[o + 2] = 205 * k + (wet ? 5 : 0); d[o + 3] = Math.max(0, Math.min(1, a)) * 255;
  }
  x.putImageData(im, 0, 0); x.scale(s, s); for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${r() < 0.5 ? '90,70,50' : '255,252,240'},${0.05 + 0.1 * r()})`; x.lineWidth = 0.6; const a = 14 + r() * (w - 28), b = 10 + r() * (h - 20), t = r() * 6.3, l = 4 + 12 * r(); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * l, b + Math.sin(t) * l, a + Math.cos(t + 0.8) * l * 1.6, b + Math.sin(t + 0.8) * l * 1.6); x.stroke(); } return c;
}
function rod(w) {
  const s = Math.min(2, devicePixelRatio || 1), h = 22, c = document.createElement('canvas'); c.width = w * s; c.height = h * s; const x = c.getContext('2d'); x.scale(s, s);
  const g = x.createLinearGradient(0, 4, 0, 18); g.addColorStop(0, '#6d5138'); g.addColorStop(0.22, '#a07a52'); g.addColorStop(0.5, '#6b4b31'); g.addColorStop(1, '#22160f'); x.fillStyle = g; x.beginPath(); x.roundRect(12, 4, w - 24, 14, 5); x.fill(); x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(20,10,4,${0.05 + 0.13 * Math.abs(Math.sin(i * 12.9))})`; x.fillRect(12 + ((i * 97) % (w - 24)), 4 + ((i * 7) % 13), 20 + ((i * 31) % 60), 0.8); } x.globalCompositeOperation = 'source-over';
  for (const q of [9, w - 9]) { const b = x.createRadialGradient(q - 2, 7, 1, q, 11, 10); b.addColorStop(0, '#ffe2a0'); b.addColorStop(0.35, '#c08a34'); b.addColorStop(1, '#3a2409'); x.fillStyle = b; x.beginPath(); x.ellipse(q, 11, 7, 9.5, 0, 0, 7); x.fill(); } return c;
}
function seal() {
  const n = 74, s = 2, c = document.createElement('canvas'); c.width = c.height = n * s; const x = c.getContext('2d'); x.scale(s, s); x.translate(n / 2, n / 2); const blob = (R, k) => { x.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283, q = R * (1 + k * (fbm2(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, 3) - 0.5)); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); };
  x.shadowColor = 'rgba(30,10,5,.55)'; x.shadowBlur = 5; x.shadowOffsetY = 2; let g = x.createRadialGradient(-10, -12, 2, 0, 0, 32); g.addColorStop(0, '#d8513a'); g.addColorStop(0.5, '#a02c1c'); g.addColorStop(1, '#5e130c'); x.fillStyle = g; blob(29, 0.42); x.fill(); x.shadowColor = 'transparent';
  x.strokeStyle = 'rgba(60,8,4,.75)'; x.lineWidth = 1.6; x.beginPath(); x.arc(0, 0.6, 20.5, 0, 7); x.stroke(); x.strokeStyle = 'rgba(255,150,120,.4)'; x.lineWidth = 1; x.beginPath(); x.arc(0, 1.9, 20.5, 0.3, 2.9); x.stroke();
  const ico = (dx, dy, col) => { x.save(); x.translate(dx, dy); x.strokeStyle = x.fillStyle = col; x.lineWidth = 1.7; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, -12); x.lineTo(0, 11); x.moveTo(-6, 11); x.lineTo(6, 11); x.moveTo(-11, -8); x.lineTo(11, -8); for (const q of [-11, 11]) { x.moveTo(q, -8); x.lineTo(q - 4, 1); x.moveTo(q, -8); x.lineTo(q + 4, 1); } x.stroke(); for (const q of [-11, 11]) { x.beginPath(); x.arc(q, 1, 4.6, 0, Math.PI); x.fill(); } x.restore(); }; ico(0, 1, 'rgba(255,160,130,.45)'); ico(0, 0, 'rgba(66,8,4,.9)'); return c;
}
export function mountLaw() {
  const el = document.getElementById('law'), body = el.querySelector('.sheet'), words = el.querySelector('.words'); el.querySelector('.no').textContent = LAW.no; el.querySelector('h1').textContent = LAW.title;
  LAW.text.split(' ').forEach((w) => { const s = document.createElement('span'); s.textContent = w; words.append(s, ' '); }); for (const l of LAW.clerk) { const p = document.createElement('li'); p.textContent = l; el.querySelector('.clerk ul').append(p); }
  el.querySelector('.seal').append(seal()); let last = 0; const dress = () => { const w = body.offsetWidth, h = body.offsetHeight; if (!w || Math.abs(w * 1e4 + h - last) < 1) return; last = w * 1e4 + h; const p = body.querySelector('canvas.bg'); p?.remove(); const c = paper(w, h, 11); c.className = 'bg'; body.prepend(c); const gl = body.querySelector('.glow'), m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const q = m.getContext('2d'), W = m.width, H = m.height; q.drawImage(c, 0, 0); q.globalCompositeOperation = 'source-in'; q.setTransform(W * 1.2, 0, 0, H * 0.9, W * 0.82, H * 0.04); const gr = q.createRadialGradient(0, 0, 0, 0, 0, 1); for (const [k, v] of [[0, '#ffd89a'], [0.34, '#d79a5c'], [0.78, '#6b6a80'], [1, '#48546f']]) gr.addColorStop(k, v); q.fillStyle = gr; q.fillRect(-2, -2, 5, 5); gl.replaceChildren(m); el.querySelectorAll('.rod').forEach((q) => q.replaceChildren(rod(q.offsetWidth))); }; dress(); new ResizeObserver(dress).observe(body); document.fonts?.ready.then(dress);
  // the crier's pace: about three words a second, a breath at each comma, then round again
  const sp = [...words.children]; let i = 0; const tick = () => { sp.forEach((s, k) => { s.className = k < i ? 'said' : k === i ? 'now' : ''; }); const w = sp[i]?.textContent ?? ''; i++; if (i > sp.length + 12) i = 0; setTimeout(tick, i > sp.length ? 700 : /[,.]$/.test(w) ? 620 : 250 + w.length * 16); }; tick();
  // rain finds the paper
  const wet = el.querySelector('.wet'), r = rng(6); const drop = () => { if (document.hidden) return; const d = document.createElement('i'), s = 5 + 15 * r() * r(); d.style.cssText = `left:${4 + 92 * r()}%;top:${3 + 94 * r()}%;width:${s}px;height:${s * (0.9 + 0.3 * r())}px`; wet.append(d); setTimeout(() => d.remove(), 9000); }; for (let k = 0; k < 9; k++) drop(); setInterval(drop, 850);
}
