/** Captures et mesures : node captures.mjs dossier 'nom|requête' ... ; ajouter --mesure pour chronométrer. Lance puis ferme son serveur et son navigateur. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ici = fileURLToPath(new URL('.', import.meta.url)), racine = fileURLToPath(new URL('../../../../', import.meta.url));
const { chromium } = createRequire(racine + 'package.json')('@playwright/test');
const a = process.argv.slice(2), mesure = a.includes('--mesure'), [dossier, ...vues] = a.filter((x) => x !== '--mesure');
const srv = spawn(process.execPath, [racine + 'node_modules/vite/bin/vite.js', '--config', ici + 'vite.config.ts'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, ko) => { srv.stdout.on('data', (d) => String(d).includes('5191') && ok()); srv.on('exit', () => ko(new Error('serveur arrêté'))); });
const nav = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', ...(mesure ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] });
try {
  for (const v of vues) {
    const [nom, q] = v.split('|'), p = await nav.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('  [page]', m.text().slice(0, 600))); p.on('pageerror', (e) => console.log('  [erreur]', e.message));
    await p.goto('http://127.0.0.1:5191/?' + q); await p.waitForFunction('window.pret', null, { timeout: 40000 }); await p.waitForTimeout(600);
    if (dossier !== '-') await p.screenshot({ path: `${dossier}/${nom}.png` });
    const s = await p.evaluate('stats()'); console.log(nom, JSON.stringify(s));
    if (mesure) { await p.evaluate('mesurer(1500)'); console.log('   ', JSON.stringify(await p.evaluate('mesurer(5000)'))); }
    if (nom === vues[0].split('|')[0]) console.log('   ', await p.evaluate(`(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()`));
    await p.close();
  }
} finally { await nav.close(); srv.kill(); }
