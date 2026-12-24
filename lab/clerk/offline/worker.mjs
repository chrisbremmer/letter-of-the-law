// The reader on its own thread. The page posts { id, text, have: [codes] | null, book, week } and gets { id, ...result }.
// { ready: ms } arrives once, when the warm-up is done and every later read is quick. The page can use read() directly where there are no module workers.
import { read, ready } from './reader.mjs';
const t = performance.now(); ready(); postMessage({ ready: Math.round(performance.now() - t) });
addEventListener('message', ({ data: { id, text, have, book, week } }) => postMessage({ id, ...read(text, { have: have ? new Set(have) : null, book: book ?? [], week: week ?? null }) }));
