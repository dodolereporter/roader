/** Un convoi coincé loin de toute route reste près de là : un terrain plat et libre, jamais l'aire à des kilomètres. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { yawQuat } from '@roader/physics';
import { actif } from '@roader/world';
import { enLigne } from '../apps/server/src/lieux.ts';
import { placeProche, routesAutour } from '../apps/server/src/proche.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2647); }, 60_000); afterAll(() => b.fermer());
const fini = <T>(g: Generator<unknown, T>): T => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };

it('sans route à 900 m, le convoi est remis à moins de 320 m, au sec et libre', async () => {
  const a = await Voyageur.arriver(b.port), P = b.serveur.partie, cv = b.serveur.etat.convoi(a.voiture().id), g = P.gabarits(cv); let n = 0;
  for (const [x, z] of [[1054, 370], [1090, 343], [1300, 700]] as const) {
    const de: Vec3 = [x, actif!.surfaceY(x, z) + 0.1, z]; P.chargerSol(de); if (fini(routesAutour(de, 900)).length) continue; n++;
    const it = placeProche(P, cv, enLigne({ p: de, q: yawQuat(0.4) }, g)); let r = it.next(); while (!r.done) { if (r.value) await pause(5); r = it.next(); }
    const loin = r.value.map((q) => Math.hypot(q.p[0] - x, q.p[2] - z)); console.log(`${x},${z} : ${loin.map((d) => d.toFixed(0)).join(' et ')} m`); expect(Math.max(...loin)).toBeLessThan(320);
    r.value.forEach((q, i) => { const e = P.sim.niveau(q.p[0], q.p[2]); expect(e === null || e < q.p[1] - 0.2).toBe(true); expect(P.heurte(q, g[i]!.spec)).toBeFalsy(); });
  }
  expect(n, 'au moins un lieu loin de toute route').toBeGreaterThan(0); await a.partir();
}, 90_000);
