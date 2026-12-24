// Painted lettering: one atlas for shop boards, notices, the crier's scroll and the stage plate.
// Use: b.atlas = makeLettering().uv; then b.panel('tavern', width). Add new words here, never as DOM over the scene.
// The places of the words are known at once; they are inked when the page's typefaces are there (soon), and once more if those arrive later than that. Words that change during a town (laws, boards that no longer say what they did) belong to print.js.
import * as THREE from 'three';
const W = 2048, H = 1024, BONE = '#f3e3bd', RULE = '#d9c48f';
/** name: [word, ground, letters, shadow, rule] */
export const BOARDS = {
  bread: ['Bread', '#426a50', BONE, '#1e3627', RULE], cake: ['Cakes', '#7c5266', BONE, '#38202c', RULE], bakery: ['Bakery', '#c79a38', '#3b2414', '#ecd08a', '#3b2414'],
  cloth: ['Cloth', '#7c5266', BONE, '#38202c', RULE], weaver: ['Weaver', '#2f4664', BONE, '#14202f', RULE], ale: ['Ale', '#2f6a70', BONE, '#123338', RULE],
  tavernsign: ['Tavern', '#8a3b2b', BONE, '#4c1d14', RULE], bucket: ['Buckets', '#3f4a50', BONE, '#1b2226', RULE], smith: ['Smithy', '#a8482f', BONE, '#4c1d14', RULE],
  fish: ['Fish', '#2f6a70', BONE, '#123338', RULE], grain: ['Grain', '#c79a38', '#3b2414', '#ecd08a', '#3b2414'], wood: ['Wood', '#5b4226', BONE, '#2a1c0e', RULE], rooms: ['Rooms', '#3f4a50', BONE, '#1b2226', RULE],
};
export const PLATES = { codrow: 'Cod Row', netlane: 'Net Lane', hook: 'Hook Street', well: 'Well Lane', bell: 'Bell Street', chapel: 'Chapel Rise' };
export function makeLettering() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), uv = {};
  const faces = () => Promise.all(['60px "Holtwood One SC"', '40px "Old Standard TT"', 'bold 40px "Old Standard TT"'].map((f) => document.fonts.load(f)))
    .then((l) => l.every((k) => k.length), () => false), nap = (ms) => new Promise((r) => setTimeout(r, ms));   // false: not declared yet
  const ink = (dry) => {
  let px = 0, py = 0, rowH = 0, sd = 7; x.globalAlpha = 1; x.clearRect(0, 0, W, H); const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const slot = (name, w, h, draw) => {
    if (px + w > W) { px = 0; py += rowH + 8; rowH = 0; }
    if (!dry) { x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.translate(px, py); draw(w, h); x.restore(); }
    uv[name] = [(px + 1) / W, 1 - (py + h - 1) / H, (px + w - 1) / W, 1 - (py + 1) / H, w / h]; px += w + 8; rowH = Math.max(rowH, h);
  };
  const scuff = (w, h, n, col) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const a = rnd() * w; x.globalAlpha = 0.1 + rnd() * 0.35; x.fillRect(a, rnd() * h, 4 + rnd() * 26, 1 + rnd() * 1.6); } x.globalAlpha = 1; };
  const word = (t, w, y, max, fill, shade, size = 200, face = '"Holtwood One SC", Georgia, serif') => { let s = size; x.textAlign = 'center'; x.textBaseline = 'middle'; do { x.font = `${s}px ${face}`; s -= 2; } while (x.measureText(t).width > max && s > 8); if (shade) { x.fillStyle = shade; x.fillText(t, w / 2 + s * 0.05, y + s * 0.06); } x.fillStyle = fill; x.fillText(t, w / 2, y); };
  const board = (bg, fg, sh, t, rule) => (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); if (rule) { x.strokeStyle = rule; x.lineWidth = h * 0.025; x.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82); } word(t, w, h * 0.53, w - h * 0.5, fg, sh, h * 0.72); scuff(w, h, w / 5, bg); };
  slot('tavern', 760, 120, board('#24333f', '#e9b85a', '#0d151b', 'The Loophole', '#c99a45'));
  slot('granary', 620, 120, board('#8a3b2b', '#f0e4cb', '#4c1d14', 'Granary'));
  slot('court', 620, 70, board('#2f4664', '#ecc067', '#14202f', 'As it is written'));
  // shop boards. Only a trade of FIRMS (sim/data.js), its goods, or nothing at all: BOARDS says which, and tests/stage checks it.
  for (const k in BOARDS) { const [t, bg, fg, sh, rule] = BOARDS[k]; slot(k, 260, 90, t ? board(bg, fg, sh, t, rule) : (w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = rule; x.lineWidth = h * 0.025; x.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82); scuff(w, h, w / 4, '#e8d9b4'); }); }
  slot('plate', 1100, 130, (w, h) => { x.fillStyle = '#2a0d0c'; x.fillRect(0, 0, w, h); word('Letter of the Law', w, h * 0.53, w * 0.94, '#e8b25a', '#120405', h * 0.8); });
  // street plates, and the boundary stone
  for (const [k, t] of Object.entries(PLATES)) slot(k, 300, 64, board('#e9dcc0', '#2a1a12', null, t, '#2a1a12'));
  slot('stone', 200, 150, (w, h) => { x.fillStyle = '#cfc4b2'; x.fillRect(0, 0, w, h); word('Port', w, h * 0.3, w * 0.5, '#4a4038', null, 54); word('Verbatim', w, h * 0.66, w * 0.86, '#4a4038', null, 54); scuff(w, h, 60, '#cfc4b2'); });
  };
  ink(true); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  // The page's own faces may come after the first picture. Then every word is inked once more, in the same places. True if that happened
  const soon = Promise.race([faces(), nap(1200).then(() => false)]).then((came) => { ink(); t.needsUpdate = true; return came; });
  const late = (async () => { if (await soon) return false; for (let i = 0; i < 60; i++) { if (await faces()) { ink(); t.needsUpdate = true; return true; } await nap(500); } return false; })();
  return { tex: t, uv, canvas: c, soon, late };
}
