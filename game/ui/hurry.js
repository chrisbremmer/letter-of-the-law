// The button that hurries the week, for everybody who does not think of holding a finger on the town. The first press makes the days run
// faster, the second goes straight to the next card. Space held down does what a finger held down does.
// Mounted by main.js with { faster(on), skip() }, which are the director's own.
import { h } from './access.js';

export function mount(root, game, stage, { faster, skip }) {
  let fast = false, held = false, shown = null;
  const b = h('button', { id: 'hurry', type: 'button', hidden: true, onclick: () => { if (fast) skip(); else run(true); } }, 'Faster');
  function run(on) { if (fast === on) return; fast = on; faster(on); b.textContent = on ? 'Next card' : 'Faster'; }
  /** Space belongs to whatever has the focus, and only to the town when nothing has. */
  const free = (e) => e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey && game.state.screen === 'playing' && !game.state.panel
    && !document.activeElement?.closest?.('button,a,input,textarea,select,[role=button],[contenteditable],dialog');
  const down = (e) => { if (!free(e)) return; e.preventDefault(); if (!held && !fast) { held = true; faster(true); } };
  const up = (e) => { if (e.code !== 'Space' || !held) return; held = false; if (!fast) faster(false); };
  const lost = () => up({ code: 'Space' });
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', lost);
  root.append(b);
  return {
    update(s) {
      if (s.screen === shown && b.hidden === (s.screen !== 'playing' || Boolean(s.panel))) return;
      if (s.screen !== shown) { shown = s.screen; run(false); lost(); }     // every stretch of the week starts at its own pace
      b.hidden = s.screen !== 'playing' || Boolean(s.panel);
    },
    dispose() { for (const [t, f] of [['keydown', down], ['keyup', up], ['blur', lost]]) removeEventListener(t, f); b.remove(); },
  };
}
