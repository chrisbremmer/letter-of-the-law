// Printed matter. engrave() cuts a line engraving from any picture of the stage, for the newspaper, statute book, town plan
// and title card. Lines swell with darkness; a second set crosses them in the shadows; edges are cut as fine contours.
export function engrave(src, w = 640, h = 400, o = {}) {
  const pitch = o.pitch ?? 4, ink = o.ink ?? '#2b1c15', S = 2, a = document.createElement('canvas'); a.width = w; a.height = h; const x = a.getContext('2d', { willReadFrequently: true });
  const k = Math.max(w / src.width, h / src.height); x.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0; i < w * h; i++) L[i] = Math.pow((d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255, 0.85);
  // spread the tones so a night scene still prints
  const s = Float32Array.from(L).sort(), lo = s[Math.floor(s.length * 0.03)], hi = s[Math.floor(s.length * 0.93)], at = (px, py) => { const X = Math.min(w - 1, Math.max(0, px | 0)), Y = Math.min(h - 1, Math.max(0, py | 0)); return Math.min(1, Math.max(0, (L[Y * w + X] - lo) / (hi - lo + 1e-3))); };
  const c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const g = c.getContext('2d'); g.scale(S, S); g.fillStyle = ink;
  const rule = (ang, p, from, gain) => { const ca = Math.cos(ang), sa = Math.sin(ang), R = Math.hypot(w, h) / 2; for (let v = -R; v < R; v += p) { let up = [], dn = []; const cut = () => { if (up.length > 2) { g.beginPath(); up.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); for (let i = dn.length - 1; i >= 0; i--) g.lineTo(...dn[i]); g.fill(); } up = []; dn = []; }; for (let u = -R; u <= R; u += 1.5) { const wob = Math.sin(u * 0.02 + v * 0.013) * 1.6, px = w / 2 + u * ca - (v + wob) * sa, py = h / 2 + u * sa + (v + wob) * ca; if (px < 0 || py < 0 || px > w || py > h) { cut(); continue; } const t = Math.max(0, from - at(px, py)) * gain * p; if (t < 0.14) { cut(); continue; } const q = Math.min(p * 0.46, t / 2); up.push([px + sa * q, py - ca * q]); dn.push([px - sa * q, py + ca * q]); } cut(); } };
  rule(-0.18, pitch, 0.86, 0.95); rule(0.9, pitch * 1.15, 0.42, 1.25); g.globalAlpha = 0.9;
  for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++) { const e = Math.abs(at(X + 1, y) - at(X - 1, y)) + Math.abs(at(X, y + 1) - at(X, y - 1)); if (e > 0.42) g.fillRect(X, y, 1, 1); } g.globalAlpha = 1;
  return c; // transparent ground: lay it on paper with mix-blend-mode multiply
}
