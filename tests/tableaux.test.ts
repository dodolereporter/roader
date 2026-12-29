/** Un tableau d'annonces dans chaque lieu habité ou de passage, aucun ajouté ailleurs, et rien d'autre ne bouge. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { decoderAtlas } from '../packages/world/src/gen/atlas.ts';
import { MondeGen } from '../packages/world/src/gen/monde.ts';
import { croise, emprise, enMonde, surVoie, type HabillageLieu, type Rect } from '../packages/world/src/habillage.ts';
import { A_TABLEAU, habillageDe } from '../packages/world/src/habillage.monde.ts';
const g = new MondeGen({ atlas: decoderAtlas(new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url))))) });
/** autour de l'origine, puis plus loin et sur la côte */ const ZONES = [[0, 0, 2], [418100, -235900, 2], [471700, -226400, 2], [-60000, 90000, 1]] as const;
test('chaque lieu habité a son tableau, dégagé et lisible ; les lieux sauvages n’en gagnent pas', () => {
  const H = habillageDe(g), P = H as unknown as { avecTableau(id: string, h: HabillageLieu): HabillageLieu }, par: Record<string, [number, number]> = {}, sans: string[] = []; let ajoutes = 0, eclaires = 0, pire = 0;
  const vrai = P.avecTableau.bind(H); P.avecTableau = (id, h) => { const t = performance.now(), r = vrai(id, h), d = performance.now() - t; if (r !== h) { pire = Math.max(pire, d); expect(r.objets.slice(0, h.objets.length), 'le décor ne bouge pas').toEqual(h.objets); expect(r.objets.length).toBe(h.objets.length + 1); ajoutes++; } else pire = Math.max(pire, d); return r; };
  for (const [X, Z, r] of ZONES) { const [ci, cj] = g.coordsCanton(X, Z); for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const s of g.sites(i, j)) {
    H.autour(s.emprise.x, s.emprise.z, 60); const h = H.lieu(s.id); if (!h) continue; const n = h.objets.filter((o) => o.cle === 'panneau_affichage'), k = par[s.role] ??= [0, 0]; k[1]++; if (n.length) k[0]++; const neuf = n.find((o) => o.action?.id.endsWith(':tableau'));
    if (!A_TABLEAU.has(s.role)) { expect(neuf, s.role).toBeUndefined(); continue; } if (!n.length) { sans.push(s.id); continue; } if (!neuf) continue;
    const L = H.decrit(s.id)!, q = emprise(neuf)!, [dx, dz] = enMonde({ x: neuf.x, z: neuf.z, fx: q.fx, fz: q.fz }, 0, 1.3), devant: Rect = { ...q, x: dx, z: dz, hx: 0.8, hz: 0.8 };
    for (const v of L.voies) expect(surVoie(q, v, 1), 'hors de la route').toBe(false); for (const r of [...L.reserves, ...L.pleins]) { expect(croise(q, r), s.id + ' libre').toBe(false); expect(croise(devant, r), s.id + ' on peut se tenir devant').toBe(false); }
    for (const o of h.objets) { if (o === neuf || o.src === 'vegetation' || /^(cable|plaque_egout|grille_eau)/.test(o.cle)) continue; const e = emprise(o); if (e) expect(croise(q, e), `${s.id} ${o.cle}`).toBe(false); }
    if (g.statiquesDans(neuf.x - 8, neuf.z - 8, neuf.x + 8, neuf.z + 8).lamps.length) eclaires++;
  } }
  process.stderr.write(`tableaux ${JSON.stringify(par)}, ajoutés ${ajoutes}, près d'une lampe ${eclaires}, sans ${sans.join(' ')}, au pire ${pire.toFixed(0)} ms\n`);
  const tot = Object.entries(par).filter(([r]) => A_TABLEAU.has(r)).reduce((a, [, [, n]]) => a + n, 0); expect(sans.length).toBeLessThanOrEqual(tot * 0.03);
}, 240_000);
