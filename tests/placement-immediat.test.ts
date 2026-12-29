/** Une tuile chargée à l'instant compte déjà : personne n'est placé dans un mur ou un rocher parce que la physique ne la montre qu'au pas suivant. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { actif } from '@roader/world';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2643); }, 60_000); afterAll(() => b.fermer());
it('placé aussitôt après le chargement, on tient encore debout au pas suivant', () => {
  const P = b.serveur.partie as unknown as { sim: { step(d: () => null): void }; chargerSol(p: Vec3): void; placeLibre(p: Vec3): Vec3 | null; debout(p: Vec3): boolean }, A = actif!, m = A.gen as MondeGen, L: Vec3[] = [];
  // au ras des murs, loin de tout joueur : chaque point fait charger sa tuile
  for (const c of m.cantonsDans(A.ox - 9000, A.oz - 9000, A.ox + 9000, A.oz + 9000)) { let n = 0; for (const h of m.decor(c.i, c.j).houses) { if (n >= 3) break; if (Math.floor(h.x) % 3) continue; n++; for (const k of [0, 0.5]) { const x = h.x - A.ox + Math.sin(h.yaw) * h.d * k, z = h.z - A.oz + Math.cos(h.yaw) * h.d * k; L.push([x, A.surfaceY(x, z) + 0.1, z]); } } }
  const pas = L.length / 90, F: string[] = []; let n = 0; for (let k = 0; k < 90; k++) { const p = L[Math.floor(k * pas)]!; P.sim.step(() => null); P.chargerSol(p); const q = P.placeLibre(p); if (!q) continue; n++; P.sim.step(() => null); if (!P.debout(q)) F.push(q.map((v) => v.toFixed(1)).join(' ')); }
  console.log(`${n} placements sur ${L.length} points, pris dans un volume : ${F.length}`); expect(n).toBeGreaterThan(40); expect(F).toEqual([]);
}, 90_000);
