/** Changer de qualité ferme les Workers. Les tuiles et cantons qu'on leur avait demandés doivent être redemandés aux nouveaux, sinon le sol manquerait là pour toute la partie. */
import { expect, test } from 'vitest';
import { actif, fabrique } from '@roader/world';
import type { Collisions } from '../packages/world/src/gen/collisions.ts';
import { emballer } from '@roader/world/gen';
import { demarrerContinent } from '../packages/world/src/continent-actif.ts';

test('les demandes perdues sont refaites après un changement de Workers', async () => {
  await demarrerContinent(); const M = actif!, g = M.gen, f = fabrique as { canton?: unknown; collisions?: unknown }, vide = {} as Collisions, perdues: string[] = [], refaites: string[] = [];
  try {
    fabrique.collisions = (i, j) => { perdues.push(i + ',' + j); return new Promise(() => {}); };
    for (let i = 0; i < 20; i++) M.prevoir(i, 500); const plafond = perdues.length; expect(plafond).toBeLessThan(20); M.prevoir(30, 500, true); expect(perdues.length).toBe(plafond + 1); expect(M.tuile(0, 500)).toBeNull(); expect(perdues.length).toBe(plafond + 1);
    fabrique.collisions = (i, j) => { refaites.push(i + ',' + j); return Promise.resolve(vide); };
    expect(M.tuile(0, 500)).toBeNull(); expect(refaites).toEqual(['0,500']); await new Promise((r) => setTimeout(r)); expect(M.tuile(0, 500)).toBe(vide);

    const [ci, cj] = g.coordsCanton(M.ox, M.oz); let k = 0; for (let r = 5; r < 12 && !k; r++) if (g.atlas.rang(ci + r, cj) !== 'aucun' && !g.R.vu(ci + r, cj)) k = ci + r; expect(k).toBeTruthy();
    const [x, z] = g.atlas.centre(k, cj); let fini = false; fabrique.canton = () => {}; void M.preparer(x - M.ox, z - M.oz, 1).then(() => { fini = true; }); await Promise.resolve(); expect(g.R.vu(k, cj)).toBeFalsy();
    const envois: [number, number, (e: ReturnType<typeof emballer>) => void][] = []; fabrique.canton = (i, j, ok) => { envois.push([i, j, ok]); }; M.surfaceY(x - M.ox, z - M.oz); expect(envois.some(([i, j]) => i === k && j === cj)).toBe(true);
    for (const [i, j, ok] of envois) ok(emballer(g, i, j)); await new Promise((r) => setTimeout(r)); expect(fini).toBe(true);
  } finally { delete f.canton; delete f.collisions; }
}, 120_000);
