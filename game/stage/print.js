// Words that change during a town: the laws on the walls and the boards that no longer say what they did. Made by stage.js.
// A second lettering atlas, 1024 x 512, with 6 notices over 12 signs. Each place is drawn alone and sent to the card alone,
// at most one a frame. fixtures.js hangs the panels. Text is only ever painted, never put on the page.
import * as THREE from 'three';
const W = 1024, H = 512, NOTICE = [170, 224], SIGN = [256, 96], SERIF = '"Old Standard TT", Georgia, serif',
  DISPLAY = '"Holtwood One SC", Georgia, serif', MOST = 400;
export const NOTICES = 6, SIGNS = 12;
const GROUNDS = ['#426a50', '#2f6a70', '#7c5266', '#2f4664', '#8a3b2b', '#3f4a50'];
const place = (kind, i) => (kind === 'sign' ? [(i % 4) * SIGN[0], NOTICE[1] + Math.floor(i / 4) * SIGN[1], ...SIGN] : [i * NOTICE[0], 0,
  ...NOTICE]);

/** Breaks text into lines no wider than max. A word longer than a line is cut. */
function lines(x, text, max) {
  const out = []; let l = '';
  for (let word of text.split(/\s+/)) {
    while (x.measureText(word).width > max && word.length > 1) { let k = word.length - 1;
      while (k > 1 && x.measureText(word.slice(0, k)).width > max) k--; if (l) { out.push(l); l = ''; } out.push(word.slice(0, k));
      word = word.slice(k); }
    if (l && x.measureText(`${l} ${word}`).width > max) { out.push(l); l = word; } else l = l ? `${l} ${word}` : word;
  }
  if (l) out.push(l); return out;
}
/** Does every word fit on a line without being cut? */
const whole = (x, text, max) => text.split(/\s+/).every((q) => x.measureText(q).width <= max);
function notice(x, w, h, { text, toWit, struck }) {
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f8efd8'); g.addColorStop(1, '#e6d6b0'); x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#8f2a1e'; x.font = `25px ${DISPLAY}`;
    x.fillText('A Law', w / 2, 31); x.fillStyle = '#2a1a12'; x.fillRect(w * 0.12, 39, w * 0.76, 1.5);
  const law = String(text ?? '').slice(0, MOST), wit = toWit ? String(toWit).slice(0, MOST) : '', room = h - 58 - (struck ? 0 : 14);
    let s = 22, a, b;
  for (; s >= 7; s--) { x.font = `bold ${s}px ${SERIF}`; a = lines(x, law, w * 0.82); x.font = `italic ${s * 0.86}px ${SERIF}`;
    b = wit ? lines(x, `To wit: ${wit}`, w * 0.82) : []; if ((a.length + b.length * 0.88) * s * 1.14 + (b.length ? s * 0.5 : 0) <= room &&
    whole(x, `${law} ${wit}`, w * 0.82)) break; }
  s = Math.max(s, 7); let y = 44 + s; x.textAlign = 'left'; x.font = `bold ${s}px ${SERIF}`; for (const l of a) { if (y > h - 6) break;
    x.fillText(l, w * 0.09, y); y += s * 1.14; }
  y += s * 0.5; x.font = `italic ${s * 0.86}px ${SERIF}`; x.fillStyle = '#5b4030'; for (const l of b) { if (y > h - 6) break;
    x.fillText(l, w * 0.09, y); y += s; }
  if (struck) { x.strokeStyle = '#a32a20'; x.lineCap = 'round'; x.lineWidth = 5; x.beginPath(); x.moveTo(w * 0.08, h * 0.88);
    x.lineTo(w * 0.92, h * 0.26); x.moveTo(w * 0.1, h * 0.3); x.lineTo(w * 0.9, h * 0.84); x.stroke(); }
  else { x.fillStyle = '#a32a20'; x.beginPath(); x.arc(w * 0.82, h * 0.91, 13, 0, 7); x.fill(); x.fillStyle = '#c94a3a'; x.beginPath();
    x.arc(w * 0.81, h * 0.905, 8, 0, 7); x.fill(); }
}
function sign(x, w, h, { text, struck }) {
  const t = String(text ?? '').slice(0, MOST); let k = 0; for (const c of t) k = (k * 31 + c.codePointAt(0)) % 997;
    const bg = GROUNDS[k % GROUNDS.length];
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = '#d9c48f'; x.lineWidth = 2.5; x.strokeRect(8, 8, w - 16, h - 16);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f3e3bd'; let s = 56, a;
  for (; s > 13; s -= 2) { x.font = `${s}px ${DISPLAY}`; a = lines(x, t, w - 34);
    if (a.length * s * 1.02 <= h - 26 && a.length <= 3 && whole(x, t, w - 34)) break; }
  x.font = `${s}px ${DISPLAY}`; a = lines(x, t, w - 34).slice(0, 4);
    a.forEach((l, i) => x.fillText(l, w / 2, h * 0.53 + (i - (a.length - 1) / 2) * s * 1.02));
  if (struck) { x.strokeStyle = '#c0b49a'; x.lineWidth = 6; x.beginPath(); x.moveTo(24, h * 0.7); x.lineTo(w - 24, h * 0.36); x.stroke(); }
}

export class Print {
  constructor(renderer) {
    this.r = renderer; const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      x.fillStyle = '#efe3c6'; x.fillRect(0, 0, W, H);
    this.tex = new THREE.CanvasTexture(c); this.tex.anisotropy = 8; this.tex.colorSpace = THREE.NoColorSpace; this.wait = [];
      this.said = new Map(); this.inked = new Set(); this.at = new THREE.Vector2(); this.uv = {}; this.sheets = {};
    for (const [kind, n] of [['notice', NOTICES], ['sign', SIGNS]]) {
      const [w, h] = kind === 'sign' ? SIGN : NOTICE, k = document.createElement('canvas'); k.width = w; k.height = h;
        const t = new THREE.CanvasTexture(k); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
        t.colorSpace = THREE.NoColorSpace; this.sheets[kind] = { x: k.getContext('2d'), t };
      for (let i = 0; i < n; i++) { const [px, py] = place(kind, i); this.uv[`${kind}${i}`] = [(px + 1) / W, 1 - (py + h - 1) / H,
        (px + w - 1) / W, 1 - (py + 1) / H, w / h]; }
    }
  }
  /** Ask for new words in one place. what: { kind, text, toWit, struck }. Nothing happens if it already says so. */
  set(slot, what) {
    const kind = what.kind === 'sign' ? 'sign' : 'notice', key = `${kind}${slot}`; if (!this.uv[key]) return;
      const was = this.said.get(key);
    if (was && was.text === what.text && was.toWit === (what.toWit ?? null) && was.struck === !!what.struck) return;
    this.said.set(key, { kind, slot, text: what.text, toWit: what.toWit ?? null, struck: !!what.struck });
      this.inked.delete(key);
    if (!this.wait.includes(key)) this.wait.push(key);
  }
  /** Once a frame: draws the first one waiting. */
  step() {
    const key = this.wait.shift(); if (!key) return false; this.inked.add(key); const q = this.said.get(key), { x, t }
      = this.sheets[q.kind],
      [px, py, w, h] = place(q.kind, q.slot);
    x.save(); x.clearRect(0, 0, w, h); (q.kind === 'sign' ? sign : notice)(x, w, h, q); x.restore(); t.needsUpdate = true;
      this.at.set(px, H - py - h); this.r.copyTextureToTexture(t, this.tex, null, this.at); return true;
  }
  /** Everything said so far, once more: the typefaces have come. */
  again() { for (const k of this.said.keys()) if (!this.wait.includes(k)) this.wait.push(k); }
  ready(kind, slot) { return this.inked.has(`${kind}${slot}`); }
  dispose() { this.tex.dispose(); for (const k in this.sheets) this.sheets[k].t.dispose(); }
}
