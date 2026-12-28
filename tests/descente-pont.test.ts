/** Pont élévateur et bac sont des corps mobiles : on doit toujours pouvoir y marcher, dans toutes les directions. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { Pose } from '@roader/content';
import { yawQuat } from '@roader/physics';
import { BACS, PONT, pontMonde, PONTS } from '@roader/world';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2571); }); afterAll(() => b.fermer());
for (const [tour, x] of [[0, 0], [Math.PI, 0], [Math.PI, 0.12], [Math.PI, -0.12], [0, 0.2], [0, -0.2]] as const) test(`véhicule tourné de ${Math.round(tour * 57.3)}°, décalé de ${x} m`, async () => {
  const P = b.serveur.partie, k = PONTS[0]!, a = await Voyageur.arriver(b.port), u = a.voiture(), r = a.caravane(); P.sim.unhitch(r.id); b.serveur.etat.modules.get(r.id)!.e.tow = null;
  b.surPont(u.id); const pose: Pose = { p: pontMonde(k, x, PONT.bas + 0.03, 0), q: yawQuat(k.yaw + tour) }; P.poserConvoi(b.serveur.etat.convoi(u.id), [pose]); await pause(700); const s = P.sessions.get(a.id)!; await a.faire({ k: 'descendre' }); await pause(300);
  const bouge: number[] = []; for (const cap of [0, 1.57, 3.14, -1.57]) { const p0 = [...s.walk.p]; await a.tenir([0, 1, 0, 0, cap, 0] as never, 450); bouge.push(Math.hypot(s.walk.p[0] - p0[0]!, s.walk.p[2] - p0[2]!)); }
  expect(Math.max(...bouge), `déplacements ${bouge.map((v) => v.toFixed(2))}, pieds à ${(s.walk.p[1] - k.y).toFixed(3)}`).toBeGreaterThan(0.5); await a.partir(); await pause(100);
}, 20000);

test('sur le pont du bac, on marche dans tous les sens', async () => {
  const P = b.serveur.partie, a = await Voyageur.arriver(b.port), s = P.sessions.get(a.id)!; await a.faire({ k: 'descendre' }); const k = BACS[0]!, c = P.sim.bacs.get(k.id)!; b.placer(a, [c.x, k.deckY, c.z]); await pause(300);
  const vus: number[] = []; for (const cap of [0, 0.8, 1.57, 2.4, 3.14, -2.4, -1.57, -0.8]) { const o = { p: [c.x, k.deckY + 0.02, c.z] as [number, number, number], vy: 0, ground: true, crouch: false, aboard: null }; for (let n = 0; n < 30; n++) s.ctl.step(o, { fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw: cap }, [], () => undefined, () => []); vus.push(Math.hypot(o.p[0] - c.x, o.p[2] - c.z)); }
  expect(Math.min(...vus), `cap du bac ${k.yaw.toFixed(2)}, distances ${vus.map((v) => v.toFixed(2))}`).toBeGreaterThan(1); await a.partir();
}, 20000);
