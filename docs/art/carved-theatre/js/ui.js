// The law on paper: words ink themselves in as the crier reads.
const LAW = 'Any person who brings a dead rat to the Granary shall be paid two pence.';
export function startLaw() {
  const p = document.getElementById('law-text'), sheet = document.getElementById('sheet'); p.textContent = ''; const words = LAW.split(' ').map((w) => { const s = document.createElement('span'); s.textContent = w; p.append(s, ' '); return s; }); sheet.classList.add('down'); let i = new URLSearchParams(location.search).has('snap') ? 8 : 0;
  const say = () => { words.forEach((w, k) => { w.className = k < i ? 'said' : k === i ? 'now' : ''; }); if (i < words.length) { const w = words[i++]; setTimeout(say, 190 + w.textContent.length * 38 + (/[.,]$/.test(w.textContent) ? 420 : 0)); } else setTimeout(() => { i = 0; say(); }, 9000); };
  setTimeout(say, new URLSearchParams(location.search).has('snap') ? 0 : 900); document.getElementById('time').onclick = () => { const n = document.body.dataset.time === 'night' ? 'day' : 'night'; window.setTime(n, false); }; document.getElementById('view').onclick = () => window.setView(document.body.dataset.view === 'close' ? 'wide' : 'close');
}
