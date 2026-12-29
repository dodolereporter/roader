// Un convoi reposé par le serveur descend sur ses roues : son compteur et ses pneus ne comptent pas cette descente ; dès qu'on roule, ils comptent.
import { afterAll, beforeAll, expect, test } from 'vitest';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2814); }, 60_000); afterAll(() => b.fermer());
test('se tasser ne fait pas de kilomètres, rouler si', async () => {
  const v = await Voyageur.arriver(b.port), P = b.serveur.partie, id = v.voiture().id, c = P.etat.convoi(id), km = () => c.map((m) => m.e.km), avant = km(); let bas = 0;
  for (let k = 0; k < 20; k++) { const l = c.map((m) => { const q = P.sim.pose(P.corps(m.e.id)!); return { p: [q.p[0], q.p[1] + 0.12, q.p[2]] as [number, number, number], q: q.q }; }); P.poserConvoi(c, l); await pause(400 + k * 17); bas = Math.max(bas, l[0]!.p[1] - P.sim.pose(P.corps(id)!).p[1]); }
  expect(bas).toBeGreaterThan(0.06); expect(km()).toEqual(avant);
  await pause(1700); const m = P.corps(id)!, q = P.sim.pose(m); P.sim.wake(id); P.sim.setPose(m, { p: [q.p[0] + 0.5, q.p[1], q.p[2]], q: q.q }); await pause(500); expect(km()[0]!).toBeGreaterThan(avant[0]!); await v.partir();
}, 60_000);
