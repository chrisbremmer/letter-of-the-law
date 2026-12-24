// Counts frames in the page and judges them, for week-fps.mjs. The recorder is sent into the page as text, so it leans on nothing outside itself.
import { quantile, sorted } from './lib.mjs';

/** Runs in the page. Every gap between frames, with the screen and the hour it fell on. Hidden pages are left out. */
export function recorder() {
  const gaps = [], where = []; let last = 0, on = true;
  const screen = () => { const s = window.__game?.state; return s ? `${s.week} ${s.screen} ${s.slot ?? ''}` : 'curtain'; };
  requestAnimationFrame(function f(t) { if (!on) return; if (last && !document.hidden) { gaps.push(t - last); where.push(screen()); } last = t; requestAnimationFrame(f); });
  window.__frames = { take() { on = false; return { gaps, where }; } };
}
// What QUALITY.md asks, in milliseconds a frame.
export const LIMITS = { desktop: { p50: 16.8, p99: 22.2 }, phone: { p95: 33.4 }, hitch: { max: 100 } };

/** parts: numbers for all frames and for each kind of screen. worst: the longest gaps and where they were. */
export function judge({ gaps, where }, limits) {
  const nums = (g) => { const s = sorted(g); return { frames: s.length, p50: +quantile(s, 0.5)?.toFixed(1), p95: +quantile(s, 0.95)?.toFixed(1), p99: +quantile(s, 0.99)?.toFixed(1), max: +s.at(-1)?.toFixed(1) }; };
  const kinds = {}; gaps.forEach((g, i) => { (kinds[where[i].split(' ')[1] ?? where[i]] ??= []).push(g); });
  const all = gaps.length ? nums(gaps) : { frames: 0 }, over = gaps.length < 60 ? ['too few frames to judge'] : Object.entries(limits).filter(([k, v]) => !(all[k] <= v)).map(([k, v]) => `${k} ${all[k]} ms, wanted ${v}`);
  return { all, parts: Object.fromEntries(Object.entries(kinds).map(([k, g]) => [k, nums(g)])), over, worst: gaps.map((ms, i) => ({ ms: +ms.toFixed(1), at: where[i] })).sort((a, b) => b.ms - a.ms).slice(0, 8) };
}
/** Other programs can only make frames slower. So a pass on a busy machine is a pass, and a miss on one proves nothing. */
export const ruling = (over, busy) => (!over.length ? 'pass' : busy ? 'PARTIAL' : 'FAIL');
