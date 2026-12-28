/** Rend les scènes dans Chromium (OfflineAudioContext) et les écrit en flottants bruts pour analyse. Usage : tsx assets/sons/verifier.ts dossier [format] [scène… | vivant] */
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { build } from 'vite';

const ici = dirname(fileURLToPath(import.meta.url)), racine = join(ici, '../..'), sortie = resolve(process.argv[2]!), format = process.argv[3] ?? 'ogg', voulues = process.argv.slice(4); mkdirSync(sortie, { recursive: true });
await build({ root: ici, configFile: false, logLevel: 'error', publicDir: false, build: { outDir: join(sortie, 'code'), emptyOutDir: true, minify: false, target: 'es2023', lib: { entry: join(ici, 'scenarios.ts'), formats: ['es'], fileName: () => 'scenes.js' } } });
const srv = createServer((q, r) => {
  const u = (q.url ?? '/').split('?')[0]!; if (u === '/') { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><script type="module" src="/scenes.js"></script>'); return; }
  const m = /^\/sons\/([\w-]+\.(?:ogg|m4a))$/.exec(u), f = u === '/scenes.js' ? join(sortie, 'code/scenes.js') : m ? join(racine, 'apps/client/public/sons', m[1]!) : null; if (!f) { r.statusCode = 404; r.end(); return; }
  try { r.setHeader('content-type', m ? 'application/octet-stream' : 'text/javascript'); r.end(readFileSync(f)); } catch { r.statusCode = 404; r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.once('listening', ok)); const port = (srv.address() as { port: number }).port, nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await nav.newPage(); let mal = 0;
page.on('pageerror', (e) => { mal++; console.error('page :', e.message); }); page.on('console', (m) => { if (m.type() === 'error') console.error('console :', m.text()); });
try {
  await page.goto(`http://127.0.0.1:${port}/`); await page.waitForFunction(() => 'scenes' in globalThis); const toutes = await page.evaluate(() => (globalThis as unknown as { scenes: string[] }).scenes);
  if (voulues[0] === 'vivant') { for (const r of ['/sons/', '/absent/']) console.log(r, JSON.stringify(await page.evaluate((x) => (globalThis as unknown as { vivre(r: string): Promise<unknown> }).vivre(x), r))); }
  else for (const n of voulues.length ? toutes.filter((x) => voulues.some((v) => x.startsWith(v))) : toutes) {
    const r = await page.evaluate(([a, b]) => (globalThis as unknown as { rendre(n: string, f: string): Promise<{ f32: string; manque: string[]; memoireMo: number }> }).rendre(a!, b!), [n, format]); writeFileSync(join(sortie, `${n}.f32`), Buffer.from(r.f32, 'base64')); console.log(n, r.manque.length ? `MANQUE ${r.manque}` : 'ok', `${r.memoireMo.toFixed(1)} Mo`);
  }
} finally { await nav.close(); srv.close(); } process.exit(mal ? 1 : 0);
