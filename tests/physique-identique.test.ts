/** Rapier 0.21 refait après chaque pas le tour de tous les volumes, pour des corps mous que le jeu n'a pas. Sans ce tour, la physique doit rester la même au bit près. */
import { beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, type ItemEnt, type ModuleKind } from '@roader/content';
import { actif, type Road } from '@roader/world';
import { alongRoad, IDLE, initPhysics, Sim, WalkerCtl, wrap, yawOf, type Drive, type Mod, type WalkState } from '@roader/physics';
beforeAll(() => initPhysics());

const route = (km: number): Road => {
  const { gen, ox, oz } = actif!; for (let k = 0; k < 24; k++) { const a = 2.4 + k * 0.61, W = Math.cos(a) * km * 1000 + ox, Z = Math.sin(a) * km * 1000 + oz, r = gen.routesDans(W - 2500, Z - 2500, W + 2500, Z + 2500).find((q) => q.surface === 'asphalte' && q.length > 900 && !q.samples.some((s) => s.tunnel) && q.samples[0]!.y > 2); if (r) return { ...r, samples: r.samples.map((q) => ({ ...q, x: q.x - ox, z: q.z - oz })) } as unknown as Road; } throw new Error('aucune route');
};
/** Approche, choc frontal, recul, dételage, retrait d'un véhicule, objet posé puis ôté, marcheur, départ au loin et retour. */
function histoire(r: Road, tour: boolean) {
  const sim = new Sim(); if (tour) delete (sim.world as unknown as Record<string, unknown>).mapNewSoftBodies; // la méthode d'origine reprend sa place
  const S = r.samples, trace: string[] = []; let ms = 0, chocs = 0, pas = 0;
  const poser = (s: number, dir: 1 | -1, kinds: ModuleKind[], id: string) => { const L = kinds.map((k) => defaultSpec(k)), P = alongRoad(r, s, dir, L.map(layoutOf)); vue(P[0]!.p); return L.map((l, i) => { const m = sim.add(id + i, id, l, P[i]!); if (i) sim.hitch(id + (i - 1), id + i); return m; }); };
  const vue = (...p: (readonly number[])[]) => sim.focus([...[...sim.mods.values()].map((m) => sim.pose(m).p), ...p].map((q) => [q[0]!, q[2]!, q[1]!] as const), 170, 99);
  const suivre = (m: Mod, dir: 1 | -1, v: number): Drive => { const p = sim.pose(m); let b = 0, d = 1e18; S.forEach((q, i) => { const e = (q.x - p.p[0]) ** 2 + (q.z - p.p[2]) ** 2; if (e < d) { d = e; b = i; } }); const a = S[Math.max(0, Math.min(S.length - 1, b + dir * 8))]!, e = wrap(Math.atan2(a.x - p.p[0], a.z - p.p[2]) - yawOf(p.q)); return { steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: sim.speed(m) < v ? 1 : 0, brake: 0, hand: false }; };
  const A = poser(120, 1, ['utilitaire', 'caravane'], 'a'), B = poser(330, -1, ['utilitaire', 'plateau'], 'b'), w = new WalkerCtl(sim), q = S[40]!, e: WalkState = { p: [q.x + 6, q.y + 0.4, q.z], vy: 0, ground: false, crouch: false, aboard: null };
  const jouer = (n: number, f: (h: Mod) => Drive | null) => { for (let k = 0; k < n; k++) { if (pas % 15 === 0) vue(e.p); w.step(e, { fwd: 1, side: 0, run: false, jump: k % 90 === 0, crouch: false, yaw: pas / 200 }, [], () => undefined, () => []); const t = performance.now(); sim.step(f); ms += performance.now() - t; pas++; sim.drainContacts((a, b) => { chocs++; trace.push(`${pas} ${a} ${b}`); }); if (pas % 5 === 0) trace.push(JSON.stringify([...sim.mods.values()].map((m) => [m.id, sim.pose(m), m.body.linvel(), m.body.angvel(), m.wheels.map((x) => x.spin)])) + JSON.stringify(e.p)); } };
  jouer(780, (h) => h === A[0] ? suivre(h, 1, 15) : h === B[0] ? suivre(h, -1, 15) : IDLE); jouer(240, (h) => h === A[0] ? { throttle: -0.7, brake: 0, steer: 0.3, hand: false } : IDLE);
  sim.unhitch(A[1]!.id); jouer(120, (h) => h === A[0] ? suivre(h, 1, 6) : IDLE); sim.remove(B[1]!.id);
  sim.objet('c', { id: 'c', def: 'comptoir_bar', state: {}, loc: { at: 'monde', p: [q.x, q.y, q.z], yaw: 0 } } as unknown as ItemEnt); jouer(120, () => IDLE); sim.objet('c', null as never); jouer(60, () => IDLE);
  const P = alongRoad(r, S.length * 2 - 200, 1, [A[0]!.lay])[0]!; vue(P.p); sim.wake(A[0]!.id); sim.setPose(A[0]!, P); jouer(240, (h) => h === A[0] ? suivre(h, 1, 9) : IDLE);
  return { trace, chocs, ms: ms / pas, volumes: sim.world.colliders.len(), tables: sim.world.colliders.getAll().length, corps: [sim.world.bodies.len(), sim.world.bodies.getAll().length] };
}
test.each([3, 98])('à %i km : choc, attelage, dételage et changement de tuiles identiques au bit près', (km) => {
  const r = route(km), a = histoire(r, true), b = histoire(r, false), c = histoire(r, true); const n = a.trace.findIndex((t, i) => t !== b.trace[i]);
  expect(a.trace, 'l’essai se répète').toEqual(c.trace); expect(n, 'premier écart').toBe(-1); expect(b.trace.length).toBe(a.trace.length); expect(b.chocs).toBeGreaterThan(0);
  expect(b.tables, 'aucun volume oublié dans les tables').toBe(b.volumes); expect(b.corps[0]).toBe(b.corps[1]); expect([b.volumes, ...b.corps]).toEqual([a.volumes, ...a.corps]);
  process.stderr.write(`\n${km} km : ${a.trace.length} relevés, ${b.chocs} contacts, ${b.volumes} volumes ; pas ${a.ms.toFixed(3)} / ${c.ms.toFixed(3)} ms avec le tour, ${b.ms.toFixed(3)} ms sans\n`);
}, 170_000);
