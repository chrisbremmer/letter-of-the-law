// Lets Node import modules that import three.js, for unit tests: node --import ./tests/shell/three-in-node.mjs --test "tests/show/*.test.mjs"
// The stand-in answers every call with itself. It proves that code links and loads, never that it draws.
import { registerHooks } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
export const three = { allowed: true, users: new Set() };
const game = new URL('../../game/', import.meta.url);
function names() {
  const all = new Set();
  for (const f of readdirSync(game, { recursive: true })) if (f.endsWith('.js')) {
    const t = readFileSync(new URL(f, game), 'utf8');
    for (const m of t.matchAll(/\bTHREE\.([A-Za-z_]\w*)/g)) all.add(m[1]);
    for (const m of t.matchAll(/import\s*\{([^}]*)\}\s*from\s*'three'/g)) for (const n of m[1].split(',')) if (n.trim()) all.add(n.trim().split(/\s+as\s+/)[0]);
  }
  return [...all];
}
registerHooks({
  resolve(spec, ctx, next) {
    if (spec !== 'three') return next(spec, ctx);
    three.users.add(ctx.parentURL);
    if (!three.allowed) throw new Error(`reaches three.js through ${ctx.parentURL?.slice(game.href.length)}`);
    return { url: 'stand-in:three', shortCircuit: true };
  },
  load(url, ctx, next) {
    if (url !== 'stand-in:three') return next(url, ctx);
    const source = `const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 1 : k === Symbol.iterator ? function* () {} : k === 'prototype' ? t.prototype : k === 'then' ? undefined : any),
      set: () => true, apply: () => any, construct: () => any });\n${names().map((n) => `const _${n} = any; export { _${n} as ${n} };`).join('\n')}`;
    return { format: 'module', source, shortCircuit: true };
  },
});
