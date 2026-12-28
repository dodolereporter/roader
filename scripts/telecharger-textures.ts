/**
 * Télécharge les textures CC0 de Poly Haven utilisées par le décor (1k, JPEG) et consigne leur provenance.
 * Usage : mise exec -- node scripts/telecharger-textures.ts [--force]
 * Aucune donnée du projet n'est transmise : seuls les noms publics des ressources figurent dans les requêtes.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** nom local -> ressource Poly Haven */
const SETS: Record<string, string> = {
  herbe: 'leafy_grass', sousbois: 'forest_leaves_03', roche: 'rock_face_03', gravier: 'gravel_road', neige: 'snow_02',
  enrobe: 'asphalt_02', paves: 'cobblestone_floor_08', enduit: 'white_rough_plaster', moellons: 'stone_wall', tuiles: 'clay_roof_tiles_02',
  planches: 'weathered_planks',
};
/** Végétaux au sol : rugosité quasi uniforme, la carte arm n'apporte rien et pèse 2 Mo. */
const NO_ARM = new Set(['herbe', 'sousbois']);
const MAPS = { diff: 'Diffuse', nor: 'nor_gl', arm: 'arm' } as const;
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'apps/client/public/textures');
const headers = { 'User-Agent': 'asset-fetch' }, force = process.argv.includes('--force');
type Files = Record<string, Record<string, Record<string, { url: string; md5: string; size: number }>>>;

mkdirSync(out, { recursive: true });
let total = 0; const rows: string[] = [];
for (const [name, asset] of Object.entries(SETS)) {
  const files = await (await fetch(`https://api.polyhaven.com/files/${asset}`, { headers })).json() as Files;
  const info = await (await fetch(`https://api.polyhaven.com/info/${asset}`, { headers })).json() as { name: string; authors: Record<string, string> };
  for (const [suffix, map] of Object.entries(MAPS)) {
    if (suffix === 'arm' && NO_ARM.has(name)) continue;
    const f = files[map]?.['1k']?.['jpg']; if (!f) throw new Error(`${asset} : carte ${map} absente en 1k jpg`);
    const path = join(out, `${name}_${suffix}.jpg`);
    const same = () => existsSync(path) && createHash('md5').update(readFileSync(path)).digest('hex') === f.md5;
    if (force || !same()) {
      const r = await fetch(f.url, { headers }); if (!r.ok) throw new Error(`${f.url} : ${r.status}`);
      writeFileSync(path, Buffer.from(await r.arrayBuffer()));
      if (!same()) throw new Error(`${path} : empreinte MD5 inattendue`);
    }
    total += statSync(path).size;
  }
  rows.push(`| \`${name}_*.jpg\` | ${info.name} | ${Object.keys(info.authors).join(', ')} | https://polyhaven.com/a/${asset} |`);
  console.log(name, asset, (total / 1e6).toFixed(1) + ' Mo cumulés');
}
if (total > 25e6) throw new Error('Budget de 25 Mo dépassé');
const START = '<!-- textures:debut -->', END = '<!-- textures:fin -->', lic = join(root, 'assets/LICENCES.md');
const block = `${START}
## Textures du décor (\`apps/client/public/textures/\`)

Source : Poly Haven. Licence : CC0 1.0 (domaine public, https://polyhaven.com/license). Attribution facultative, donnée ici par courtoisie.
Version 1k JPEG : couleur (\`diff\`), normale OpenGL (\`nor\`), occlusion, rugosité et métal (\`arm\`, absente pour herbe et sous-bois). Fichiers d'origine non modifiés ; le jeu les reteinte à l'affichage.
Récupération : \`mise exec -- node scripts/telecharger-textures.ts\`.

| Fichiers | Ressource | Auteurs | Page |
|---|---|---|---|
${rows.join('\n')}
${END}`;
const old = existsSync(lic) ? readFileSync(lic, 'utf8') : '# Licences des ressources\n\n';
writeFileSync(lic, old.includes(START) ? old.slice(0, old.indexOf(START)) + block + old.slice(old.indexOf(END) + END.length) : old.trimEnd() + '\n\n' + block + '\n');
