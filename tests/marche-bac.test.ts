/** À pied sur le bac du continent, dont le cap est quelconque : à quai et en marche, dans les deux sens, avec une remorque à bord. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Vec3 } from '@roader/content';
process.env.MONDE = 'continent';
type Outils = typeof import('./serveur.outils.ts'); let O: Outils, W: typeof import('@roader/world'), F: typeof import('@roader/physics'), C: typeof import('@roader/content'), b: import('./serveur.outils.ts').Banc;
beforeAll(async () => { W = await import('@roader/world'); O = await import('./serveur.outils.ts'); F = await import('@roader/physics'); C = await import('@roader/content'); b = await O.banc(2574); }, 120000); afterAll(() => b.fermer());

for (const de of ['ouest', 'est'] as const) test(`départ de la rive ${de}`, async () => {
  const { FERRY } = W, P = b.serveur.partie, E = b.serveur.etat, a = await O.Voyageur.arriver(b.port), s = P.sessions.get(a.id)!, rive = de === 'ouest' ? FERRY.west : FERRY.east; await a.faire({ k: 'descendre' });
  if (!E.bac.active) { E.bac.active = true; E.bac.since = P.t; } Object.assign(P.bac.phase, { from: de, moving: false, t0: P.t }); P.chargerSol([rive.x, FERRY.deckY, rive.z]); await O.pause(300);
  // une remorque-plateau à bord, à l'avant du pont
  const pl = P.creerModule('plateau', a.id, 'Plateau', { p: [0, 0, 0], q: [0, 0, 0, 1] }, C.newParts('plateau'), '#8f2d2d'); const [rx, rz] = W.duBac(rive.x, rive.z, -7, 0); pl.e.pose = { p: [rx, FERRY.deckY + 0.4, rz], q: F.yawQuat(FERRY.yaw + Math.PI / 2) }; P.activer([pl]); P.poserConvoi([pl], [{ p: [rx, FERRY.deckY + 0.05, rz], q: F.yawQuat(FERRY.yaw + Math.PI / 2) }]); await O.pause(1200);
  const surBac = () => { const x = s.walk.p[0] - P.bac.x, z = s.walk.p[2] - P.bac.z; return [x, z] as const; };
  const tour = async (quand: string, u: number, v: number, h: number) => { for (const cap of [0, 0.8, 1.57, 2.4, 3.14, -2.4, -1.57, -0.8]) {
    const [x, z] = W.duBac(P.bac.x, P.bac.z, u, v); s.walk = { p: [x, FERRY.deckY + h, z] as Vec3, vy: 0, ground: true, crouch: false, aboard: null }; await a.tenir([0, 0, 0, 0, cap, 0], 200); const p0 = surBac(); await a.tenir([0, 1, 0, 0, cap, 0], 350); await a.tenir([0, 0, 0, 0, cap, 0], 100); const p1 = surBac(), dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const long = dx * Math.sin(cap) + dz * Math.cos(cap), biais = Math.abs(dx * Math.cos(cap) - dz * Math.sin(cap)); expect(long, `${quand}, cap ${cap} : ${long.toFixed(2)} m`).toBeGreaterThan(0.6); expect(biais, `${quand}, cap ${cap}, dérive`).toBeLessThan(0.25); expect(s.walk.p[1]).toBeGreaterThan(FERRY.deckY - 0.1); } };
  await tour('à quai', 3, 0, 0.04); const haut = pl.e.spec.len > 0 ? C.layoutOf(pl.e.spec).floorY + 0.06 : 0; await tour('sur la remorque, à quai', -7, 0, haut);
  P.bac.phase.t0 -= FERRY.dwell * 1000; await O.jusqua(() => a.ferry.moving, 'départ'); P.bac.phase.t0 -= F.FERRY_MS * 0.2; await O.pause(300); await tour('en marche', 3, 0, 0.04); await tour('sur la remorque, en marche', -7, 0, haut);
  await a.partir();
}, 60000);
