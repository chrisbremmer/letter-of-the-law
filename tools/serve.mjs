// Static server that mimics the artifact's content security policy.
// CLI: node tools/serve.mjs [root] [port]   API: await serve(root, port=0) -> {url, close}
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', csv: 'text/csv', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', bin: 'application/octet-stream', svg: 'image/svg+xml' };
const CDN = 'https://cdnjs.cloudflare.com https://cdn.jsdelivr.net/npm/ https://unpkg.com';
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: ${CDN}`,
  `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com ${CDN}`,
  `font-src 'self' data: https://fonts.gstatic.com ${CDN}`,
  "img-src 'self' data: blob:", "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:", "worker-src 'self' blob:",
].join('; ');

export async function serve(root = '.', port = 0) {
  const base = path.resolve(root);
  const server = http.createServer(async (req, res) => {
    try {
      let file = path.resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (file !== base && !file.startsWith(base + path.sep)) { res.writeHead(403).end(); return; }
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  await new Promise((ok, bad) => server.once('error', bad).listen(port, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const s = await serve(process.argv[2] ?? '.', Number(process.argv[3] ?? 0));
  console.log(s.url);
}
