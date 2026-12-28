/** Le bac du continent : axe quelconque, réparation, traversée avec un convoi et une personne à pied, redémarrage à mi-lac. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import * as W from '@roader/world';
import * as F from '@roader/physics';
import * as O from './serveur.outils.ts';

let b: O.Banc; beforeAll(async () => { b = await O.banc(2583); }, 60_000); afterAll(() => b.fermer());

test('le bac a de l’eau sous la coque sur tout son trajet, et le point du pont suit son cap', () => {
  const { west: a, east: e } = W.FERRY; expect(W.actif).toBeTruthy(); expect(Math.hypot(e.x - a.x, e.z - a.z)).toBeGreaterThan(100);
  const L = Math.hypot(e.x - a.x, e.z - a.z); expect(Math.cos(W.FERRY.yaw)).toBeCloseTo((e.x - a.x) / L, 3); expect(-Math.sin(W.FERRY.yaw)).toBeCloseTo((e.z - a.z) / L, 3);
  for (let k = 0; k <= 40; k++) { const x = a.x + (e.x - a.x) * k / 40, z = a.z + (e.z - a.z) * k / 40; for (const u of [-10, 0, 10]) for (const v of [-4, 0, 4]) { const [px, pz] = W.duBac(x, z, u, v); expect(W.ground(px, pz).y, `fond à ${k}/40, ${u}, ${v}`).toBeLessThan(W.FERRY.eau - 0.9 /* tirant d'eau de 0,6 m */); expect(W.surLeBac([px, W.FERRY.deckY, pz], x, z)).toBe(true); } const [hx, hz] = W.duBac(x, z, 0, 6); expect(W.surLeBac([hx, W.FERRY.deckY, hz], x, z)).toBe(false); }
});

test('les batteries de la réserve sont posées sur le sol, et une batterie enterrée remonte', async () => {
  const P = b.serveur.partie, la = () => [...P.etat.objets.values()].filter((i) => i.def === 'demibatterie' && !i.owner && i.loc.at === 'monde'), haut = (i: ReturnType<typeof la>[number]) => i.loc.at === 'monde' ? i.loc.p[1] - W.surfaceY(i.loc.p[0], i.loc.p[2]) : NaN;
  P.bac.reserve(true); expect(la().length).toBe(2); for (const i of la()) { expect(haut(i)).toBeGreaterThanOrEqual(0); expect(haut(i)).toBeLessThan(0.1); }
  const i = la()[0]!; if (i.loc.at === 'monde') P.deplacer(i, { ...i.loc, p: [i.loc.p[0], i.loc.p[1] - 0.3, i.loc.p[2]] }); expect(haut(i)).toBeLessThan(0); P.bac.reserve(true); expect(haut(i)).toBeGreaterThanOrEqual(0); expect(la().length).toBe(2);
});

test('réparer, embarquer un convoi, traverser, redémarrer', async () => {
  const { FERRY } = W, a = await O.Voyageur.arriver(b.port); await O.jusqua(() => b.serveur.partie.vitesse(a.voiture().id) < 0.5, 'convoi posé', 20000); await a.faire({ k: 'descendre' });
  const [qx, qz] = W.duBac(FERRY.west.x, FERRY.west.z, -22, 3), quai: Vec3 = [qx, FERRY.deckY, qz]; expect(FERRY.reserve.length).toBe(2);
  for (let n = 0; n < 2; n++) { const r = FERRY.reserve[0]!; b.placer(a, [r.x, r.y, r.z]); const i = await O.jusqua(() => [...a.items.values()].find((i) => i.def === 'demibatterie' && !i.owner && i.loc.at === 'monde'), 'réserve', 30000); await a.faire({ k: 'prendre', item: i.id }); b.placer(a, quai); if (!n) await a.faire({ k: 'examiner', what: 'bac' }); await a.faire({ k: 'batterie', item: i.id }); }
  await O.jusqua(() => a.bac.active, 'mise en service'); expect(a.me.journal.find((j) => j.key === 'bac')!.text).toContain(FERRY.nom.replace(/^Bac/, 'bac'));
  const P = b.serveur.partie, cv = P.etat.convoi(a.voiture().id), cap = FERRY.yaw + Math.PI / 2, poses = cv.map((_, k) => { const [x, z] = W.duBac(FERRY.west.x, FERRY.west.z, 5 - k * 5.31, 0); return { p: [x, FERRY.deckY + 0.05, z] as Vec3, q: F.yawQuat(cap) }; }); P.poserConvoi(cv, poses);
  const c = await O.Voyageur.arriver(b.port); await c.faire({ k: 'descendre' }); const [mx, mz] = W.duBac(FERRY.west.x, FERRY.west.z, -3, 3.2); P.mettreAPied(P.sessions.get(c.id)!, [mx, FERRY.deckY + 0.04, mz]); await O.pause(1500);
  const auto = () => { const [x, y, z] = P.sim.pose(P.corps(cv[0]!.e.id)!).p; return { x, y, z }; }, pied = () => P.sessions.get(c.id)!.walk.p, ecart = () => { const v = auto(), w = pied(); return [v.x - P.bac.x, v.z - P.bac.z, w[0] - P.bac.x, w[2] - P.bac.z]; };
  P.bac.phase.t0 -= FERRY.dwell * 1000; await O.jusqua(() => a.ferry.moving, 'départ'); expect(P.bac.enTraversee(cv[0]!.e.id)).toBe(true); const e0 = ecart(); P.bac.phase.t0 -= F.FERRY_MS * 0.4; await O.pause(100);
  for (let k = 0; k < 5; k++) { await O.pause(400); ecart().forEach((v, i) => expect(Math.abs(v - e0[i]!)).toBeLessThan(0.3)); expect(pied()[1]).toBeGreaterThan(FERRY.deckY - 0.1); }
  expect(Math.hypot(P.bac.x - FERRY.west.x, P.bac.z - FERRY.west.z)).toBeGreaterThan(60);
  await b.redemarrer(); await a.entrer(); expect(a.bac.active).toBe(true); expect(a.ferry.moving).toBe(false); const p = a.voiture().pose.p; expect(Math.hypot(p[0] - FERRY.east.x, p[2] - FERRY.east.z)).toBeLessThan(14); expect(p[1]).toBeGreaterThan(FERRY.deckY - 0.7); await a.partir();
}, 120000);

test('le bac d’un autre bourg entre en service à l’approche, traverse avec quelqu’un à bord, puis se retire', async () => {
  const { FERRY } = W; let v: W.FicheBac | undefined; for (let r = 4000; r <= 32_000 && !v; r *= 2) v = W.actif!.bacs(FERRY.west.x, FERRY.west.z, r)[0]; expect(v, 'aucun autre bac').toBeTruthy(); const k = v!;
  const a = await O.Voyageur.arriver(b.port), P = b.serveur.partie; await a.faire({ k: 'descendre' }); const [x, z] = W.duBac(k.west.x, k.west.z, 4, 2, k), S = P.sessions.get(a.id)!;
  P.chargerSol([k.west.x, k.deckY, k.west.z]); expect(W.BACS.includes(k), 'en service avant la pose').toBe(true); S.walk.p = [x, k.deckY + 0.3, z]; expect(P.bac.phases().map((f) => f.id)).toContain(k.id);
  S.walk.p = [x, k.deckY + 0.05, z]; S.walk.vy = 0; await O.pause(600); expect(S.walk.p[1]).toBeGreaterThan(k.deckY - 0.1); expect(P.bac.surUnBac(S.walk.p)).toBe(true);
  const f = () => P.bac.phases().find((q) => q.id === k.id)!; f().t0 -= k.dwell * 1000; await O.jusqua(() => f().moving, 'départ'); const q0 = F.ferryAt(f(), P.t, k), e = [S.walk.p[0] - q0.x, S.walk.p[2] - q0.z]; f().t0 -= F.ferryMs(k) * 0.3;
  for (let n = 0; n < 4; n++) { await O.pause(400); const q = F.ferryAt(f(), P.t, k); expect(Math.hypot(S.walk.p[0] - q.x - e[0]!, S.walk.p[2] - q.z - e[1]!)).toBeLessThan(0.4); expect(S.walk.p[1]).toBeGreaterThan(k.deckY - 0.1); }
  b.placer(a, [W.FLATS[0]!.x, W.FLATS[0]!.y, W.FLATS[0]!.z]); await O.jusqua(() => !W.BACS.includes(k), 'retrait', 60_000); expect(P.bac.phases().some((q) => q.id === k.id)).toBe(false); expect(P.sim.bacs.has(k.id)).toBe(false); await a.partir();
}, 120000);
