// Painted lettering: one atlas for shop boards, notices, the crier's scroll and the stage plate.
// Use: b.atlas = (await makeLettering()).uv; then b.panel('tavern', width). Add new words here, never as DOM over the scene.
import * as THREE from 'three';
const W = 2048, H = 1024;
export async function makeLettering() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), uv = {};
  try { await Promise.race([Promise.all(['60px "Holtwood One SC"', '40px "Old Standard TT"', 'bold 40px "Old Standard TT"'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1200))]); } catch { /* fallback faces */ }
  let px = 0, py = 0, rowH = 0, sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const slot = (name, w, h, draw) => {
    if (px + w > W) { px = 0; py += rowH + 8; rowH = 0; }
    x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.translate(px, py); draw(w, h); x.restore();
    uv[name] = [(px + 1) / W, 1 - (py + h - 1) / H, (px + w - 1) / W, 1 - (py + 1) / H, w / h]; px += w + 8; rowH = Math.max(rowH, h);
  };
  const scuff = (w, h, n, col) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const a = rnd() * w; x.globalAlpha = 0.1 + rnd() * 0.35; x.fillRect(a, rnd() * h, 4 + rnd() * 26, 1 + rnd() * 1.6); } x.globalAlpha = 1; };
  const word = (t, w, y, max, fill, shade, size = 200, face = '"Holtwood One SC", Georgia, serif') => { let s = size; x.textAlign = 'center'; x.textBaseline = 'middle'; do { x.font = `${s}px ${face}`; s -= 2; } while (x.measureText(t).width > max && s > 8); if (shade) { x.fillStyle = shade; x.fillText(t, w / 2 + s * 0.05, y + s * 0.06); } x.fillStyle = fill; x.fillText(t, w / 2, y); };
  const board = (bg, fg, sh, t, rule) => (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); if (rule) { x.strokeStyle = rule; x.lineWidth = h * 0.025; x.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82); } word(t, w, h * 0.53, w - h * 0.5, fg, sh, h * 0.72); scuff(w, h, w / 5, bg); };
  slot('tavern', 760, 120, board('#24333f', '#e9b85a', '#0d151b', 'The Loophole', '#c99a45'));
  slot('granary', 620, 120, board('#8a3b2b', '#f0e4cb', '#4c1d14', 'Granary'));
  slot('court', 620, 70, board('#2f4664', '#ecc067', '#14202f', 'As it is written'));
  slot('bread', 260, 90, board('#426a50', '#f3e3bd', '#1e3627', 'Bread', '#d9c48f')); slot('fish', 260, 90, board('#2f6a70', '#f3e3bd', '#123338', 'Fish', '#d9c48f')); slot('cloth', 260, 90, board('#7c5266', '#f3e3bd', '#38202c', 'Cloth', '#d9c48f'));
  slot('ropes', 260, 90, board('#2f4664', '#f3e3bd', '#14202f', 'Ropes', '#d9c48f')); slot('physic', 260, 90, board('#a8482f', '#f3e3bd', '#4c1d14', 'Physic', '#d9c48f')); slot('cheese', 260, 90, board('#c79a38', '#3b2414', '#ecd08a', 'Cheese', '#3b2414'));
  slot('notmine', 200, 90, (w, h) => { x.fillStyle = '#efe3c6'; x.fillRect(0, 0, w, h); word('not mine', w, h * 0.52, w * 0.86, '#2a1a12', null, 60, 'italic "Old Standard TT", Georgia, serif'); });
  const sheet = (title, seal, lines) => (w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#f8efd8'); g.addColorStop(1, '#e6d6b0'); x.fillStyle = g; x.fillRect(0, 0, w, h); word(title, w, h * 0.12, w * 0.8, '#8f2a1e', null, h * 0.12); x.fillStyle = '#2a1a12'; x.fillRect(w * 0.12, h * 0.2, w * 0.76, 2); x.textAlign = 'left'; const s = h * 0.085; x.font = `bold ${s}px "Old Standard TT", Georgia, serif`; lines.forEach((t, i) => x.fillText(t, w * 0.12, h * 0.31 + i * s * 1.25, w * 0.78)); if (seal) { x.fillStyle = '#a32a20'; x.beginPath(); x.arc(w * 0.78, h * 0.86, h * 0.075, 0, 7); x.fill(); x.fillStyle = '#c94a3a'; x.beginPath(); x.arc(w * 0.77, h * 0.85, h * 0.045, 0, 7); x.fill(); } };
  slot('law4', 300, 400, sheet('A Law', 1, ['Any person who', 'brings a dead rat', 'to the Granary', 'shall be paid', 'two pence.'])); slot('law3', 260, 340, sheet('A Law', 1, ['No goose shall', 'enter the square', 'on its own feet.'])); slot('law2', 260, 340, sheet('A Law', 1, ['Noise is ended', 'at ten o’clock.'])); slot('notice', 240, 300, sheet('Lost', 0, ['One rat, grey.', 'Answers to', 'Two Pence.']));
  slot('plate', 1100, 130, (w, h) => { x.fillStyle = '#2a0d0c'; x.fillRect(0, 0, w, h); word('Letter of the Law', w, h * 0.53, w * 0.94, '#e8b25a', '#120405', h * 0.8); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return { tex: t, uv, canvas: c };
}
