/**
 * Images des écrans de personnalisation, préparées d'avance dans apps/client/public/vignettes.
 * `fabriquer(page, dossier, ms)` : depuis un jeu ouvert et piloté (window.__roader), prend les images qui manquent pendant ms, rend ce qu'il en reste.
 * `node --import tsx scripts/vignettes.ts` : réécrit la liste des noms lue par le jeu. Pour refaire une image, effacer son fichier et recommencer.
 */
import { CLES_DUO } from '@roader/content';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fabrique } from '../apps/client/src/ui/fabrique.ts';

const ICI = fileURLToPath(new URL('..', import.meta.url)), DOSSIER = join(ICI, 'apps/client/public/vignettes');
type Page = { evaluate<T, A>(f: (a: A) => T | Promise<T>, a: A): Promise<T> };

export async function fabriquer(page: Page, dossier = DOSSIER, ms = 70_000, motif = ''): Promise<{ faites: number; reste: number; ratees: string[] }> {
  mkdirSync(dossier, { recursive: true }); const fin = Date.now() + ms, l = fabrique().filter((q) => new RegExp(motif).test(q.nom) && !existsSync(join(dossier, q.nom + '.webp'))), ratees: string[] = []; let faites = 0;
  while (l.length && Date.now() < fin) {
    const lot = l.splice(0, 6), r = await page.evaluate((q) => Promise.all(q.map((x) => Promise.race([(window as unknown as { __roader: { jeu: { presentoir: { photo(a: unknown, b: unknown): Promise<string> } } } }).__roader.jeu.presentoir.photo(x.de, x.cadre), new Promise<string>((ok) => setTimeout(() => ok(''), 40_000))]))), lot);
    lot.forEach((q, i) => { const u = r[i]; if (!u) { ratees.push(q.nom); return; } writeFileSync(join(dossier, q.nom + '.webp'), Buffer.from(u.slice(u.indexOf(',') + 1), 'base64')); faites++; });
  }
  return { faites, reste: l.length + ratees.length, ratees };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const l = [...fabrique().map((q) => q.nom), ...CLES_DUO.map((e) => `h-geste-${e}`) /* deux personnages : faites à part */], la = new Set(existsSync(DOSSIER) ? readdirSync(DOSSIER).map((f) => f.replace(/\.webp$/, '')) : []), ok = l.filter((n) => la.has(n));
  writeFileSync(join(ICI, 'apps/client/src/ui/images-fixes.ts'), `/** Noms des images de public/vignettes. Écrit par scripts/vignettes.ts : ne pas retoucher à la main. */\nexport const IMAGES_FIXES = '${ok.join(' ')}';\n`);
  console.log(`${ok.length} images sur ${l.length}`, l.filter((n) => !la.has(n)).slice(0, 20).join(' '), 'en trop :', [...la].filter((n) => !l.includes(n)).join(' ') || 'aucune');
}
