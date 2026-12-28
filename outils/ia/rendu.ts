/** Photographie les maquettes HTML d'une IA, hors ligne : elle dépose « fichier.html largeur hauteur » dans demandes/, l'image revient dans rendus/. */
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
const D = process.env.DOSSIER_IA!, nav = await chromium.launch({ headless: true });
for (;;) {
  for (const f of readdirSync(join(D, 'demandes')).filter((q) => q.endsWith('.txt'))) {
    const src = join(D, 'demandes', f), t = readFileSync(src, 'utf8').trim(); rmSync(src); let r = '';
    try {
      const [h = '', w = '1280', v = '720', clic] = t.split(/\s+/), page = resolve(D, h); if (!page.startsWith(resolve(D) + sep) || !page.endsWith('.html')) throw new Error('Un fichier .html de ce dossier est attendu');
      const c = await nav.newContext({ viewport: { width: Math.min(2560, Number(w)), height: Math.min(1600, Number(v)) }, offline: true }), p = await c.newPage(), err: string[] = []; p.on('pageerror', (e) => err.push(e.message));
      await p.route('**/*', (q) => { const u = q.request().url(); let ok = u.startsWith('data:') || u.startsWith('blob:'); if (u.startsWith('file:')) ok = resolve(fileURLToPath(u)).startsWith(resolve(D) + sep); return ok ? q.continue() : q.abort(); });
      await p.goto('file://' + page, { timeout: 15_000 }); await p.waitForTimeout(500); if (clic) { await p.click(clic, { timeout: 4000 }); await p.waitForTimeout(600); }
      const o = join(D, 'rendus', `${Date.now()}-${h.replace(/[^\w]+/g, '-')}.png`); await p.screenshot({ path: o }); await c.close(); r = `IMAGE ${o}${err.length ? '\nERREURS ' + err.join(' | ') : ''}`;
    } catch (e) { r = 'ÉCHEC ' + (e as Error).message.split('\n')[0]; }
    writeFileSync(join(D, 'demandes', f + '.tmp'), r + '\n'); renameSync(join(D, 'demandes', f + '.tmp'), join(D, 'demandes', f.replace('.txt', '.fait')));
  }
  await new Promise((r) => setTimeout(r, 120));
}
