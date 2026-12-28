/** node captures.mjs dossier 'nom|requête' … ; --mesure chronomètre. Ouvre puis ferme son propre serveur et son navigateur. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ici = fileURLToPath(new URL('.', import.meta.url)), racine = fileURLToPath(new URL('../../../../../../', import.meta.url)), { chromium } = createRequire(racine + 'package.json')('@playwright/test');
const a = process.argv.slice(2), mesure = a.includes('--mesure'), [dossier, ...vues] = a.filter((x) => x !== '--mesure');
const srv = spawn(process.execPath, [racine + 'node_modules/vite/bin/vite.js', '--config', ici + 'vite.config.ts'], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, ko) => { srv.stdout.on('data', (d) => String(d).includes('5231') && ok()); srv.on('exit', () => ko(new Error('serveur arrêté'))); });
const nav = await chromium.launch({ args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', ...(mesure ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] });
try {
  const p = await nav.newPage({ viewport: { width: 1600, height: 900 } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('  [page]', m.text().slice(0, 700))); p.on('pageerror', (e) => console.log('  [erreur]', e.message));
  let base = null; await p.goto('http://127.0.0.1:5231/?' + vues[0].slice(vues[0].indexOf('|') + 1)); await p.waitForTimeout(9000); // première visite : vite découvre les dépendances et recharge
  for (const v of vues) {
    const i = v.indexOf('|'), nom = v.slice(0, i), q = v.slice(i + 1).replace(/\+/g, '%2B').replace(/\?!/g, '%3F!'), u = new URLSearchParams(q), scene = ['quoi', 'graine', 'q', 'n', 'famille', 'filtre', 'biome', 'monde', 'large', 'usure', 'genre'].map((k) => u.get(k)).join();
    if (scene !== base) { await p.goto('http://127.0.0.1:5231/?' + q); await p.waitForFunction('window.pret||window.erreur', null, { timeout: 90000 }).catch(() => p.evaluate("window.erreur ??= 'trop long'")); base = scene; const e = await p.evaluate('window.erreur'); if (e) { console.log('ERREUR', nom, e); base = null; continue; } } else await p.evaluate(`vue(${JSON.stringify(q)})`);
    await p.waitForTimeout(900); if (dossier !== '-') await p.screenshot({ path: `${dossier}/${nom}.jpg`, quality: 88, type: 'jpeg' }); console.log(nom, JSON.stringify(await p.evaluate('stats()'))); if (mesure) { for (const [k, v] of Object.entries(await p.evaluate('compter()'))) console.log('   ', k, JSON.stringify(v)); console.log('   ', JSON.stringify(await p.evaluate('mesurer(24)'))); }
  }
} finally { await nav.close(); srv.kill(); }
