/** Chez le joueur, les lits des chambres viennent avec le canton reçu : rien n'est bâti sur le fil de l'image, et le résultat est celui du serveur. */
import { expect, test } from 'vitest';
import { actif, fabrique, litsBatis } from '@roader/world';
import { emballer } from '@roader/world/gen';
import { demarrerContinent } from '../packages/world/src/continent-actif.ts';

test('un canton pas encore reçu ne donne aucun lit, puis les mêmes qu’au serveur', async () => {
  await demarrerContinent(); const M = actif!, g = M.gen, [ci, cj] = g.coordsCanton(M.ox, M.oz); let loin: { x: number; z: number; i: number; j: number } | null = null;
  for (let r = 4; r < 9 && !loin; r++) for (let k = -r; k <= r && !loin; k++) { const P = g.atlas.rang(ci + k, cj + r) === 'aucun' ? null : g.decor(ci + k, cj + r).plans.find((p) => p.genre === 'motel' || p.genre === 'pension'), o = P?.objets.find((q) => q.modele === 'lit'); if (o) loin = { x: o.x - M.ox, z: o.z - M.oz, i: ci + k, j: cj + r }; }
  expect(loin).toBeTruthy(); const { x, z } = loin!, serveur = litsBatis(x, z); expect(serveur.length).toBeGreaterThan(0); litsBatis(x + 5000, z);
  const decor = g.decor.bind(g), envois: [number, number, (e: ReturnType<typeof emballer>) => void][] = []; g.decor = () => { throw new Error('décor bâti sur le fil de l’image'); }; fabrique.canton = (i, j, ok) => { envois.push([i, j, ok]); };
  try {
    expect(litsBatis(x, z)).toEqual([]); expect(envois.length).toBeGreaterThan(0); g.decor = decor; for (const [i, j, ok] of envois) ok(emballer(g, i, j)); await Promise.resolve();
    g.decor = () => { throw new Error('décor bâti sur le fil de l’image'); }; expect(litsBatis(x, z)).toEqual(serveur);
  } finally { g.decor = decor; delete (fabrique as { canton?: unknown }).canton; }
}, 120_000);
