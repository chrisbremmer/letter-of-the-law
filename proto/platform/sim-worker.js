import { createHost } from './sim-host.js';
const handle = createHost((m, transfer) => self.postMessage(m, transfer ?? []));
self.onmessage = (e) => handle(e.data);
