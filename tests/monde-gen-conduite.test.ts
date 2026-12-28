/** Essai de conduite réel : la classe Sim, inchangée, roule sur une zone du monde généré présentée sous les formes historiques. */
import { beforeAll, expect, test, vi } from 'vitest';
import { defaultSpec, layoutOf, type ModuleKind } from '@roader/content';

vi.mock('@roader/world', async (original) => {
  const { MondeGen, vueLocale } = await import('../packages/world/src/gen/index.ts'), m = new MondeGen(), s = m.premiereSoiree(), p = m.canton(s.i, s.j).pole, v = vueLocale(m, p.x, p.z, 2600);
  return { ...(await original<typeof import('@roader/world')>()), ...v, FERRY: v.FERRIES[0], TREE_CELL: 128, pole: p, actif: null, niveauEau: (x: number, z: number) => { const e = m.eau(x, z); return e && e.dist < 0 ? e.niveau : null; } };
});
const { alongRoad, initPhysics, Sim, yawOf, wrap } = await import('@roader/physics'), W = await import('@roader/world') as unknown as { ROADS: import('../packages/world/src/gen/index.ts').Route[]; pole: { x: number; z: number; id: string } };
beforeAll(() => initPhysics());

function rouler(kinds: ModuleKind[], r: typeof W.ROADS[number], s0: number, dir: 1 | -1, sec: number, vitesse: number) {
  const sim = new Sim(), q0 = r.samples[Math.floor(s0 / 2)]!; sim.focus([[q0.x, q0.z]], 200, 99); const specs = kinds.map((k) => defaultSpec(k)), poses = alongRoad(r, s0, dir, specs.map(layoutOf)), mods = kinds.map((_, n) => { const m = sim.add('m' + n, 'a', specs[n]!, poses[n]!); if (n) sim.hitch('m' + (n - 1), 'm' + n); return m; });
  let droit = 1, ecart = 0, bi = Math.floor(s0 / 2), bas = 1e9; const tete = mods[0]!, dep = bi;
  for (let t = 0; t < sec * 60; t++) {
    const p = sim.pose(tete), v = sim.speed(tete); if (t % 30 === 0) sim.focus([[p.p[0], p.p[2]]], 170, 9); let bd = 1e9; for (let i = Math.max(0, bi - 20); i < Math.min(r.samples.length, bi + 21); i++) { const e = r.samples[i]!, d = (e.x - p.p[0]) ** 2 + (e.z - p.p[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
    const a = r.samples[Math.max(0, Math.min(r.samples.length - 1, bi + dir * (4 + Math.floor(Math.max(0, v) * 0.4))))]!, o = r.half * 0.45 * dir, e = wrap(Math.atan2(a.x + a.tz * o - p.p[0], a.z - a.tx * o - p.p[2]) - yawOf(p.q));
    sim.step(() => ({ steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: v < vitesse ? 1 : 0, brake: v > vitesse + 0.5 ? 0.6 : 0, hand: false })); ecart = Math.max(ecart, Math.sqrt(bd)); for (const m of mods) { const w = sim.pose(m); droit = Math.min(droit, 1 - 2 * (w.q[0] ** 2 + w.q[2] ** 2)); } bas = Math.min(bas, p.p[1] - r.samples[bi]!.y);
  }
  return { droit, ecart, dist: Math.abs(bi - dep) * 2, bas, finies: mods.every((m) => sim.pose(m).p.every(Number.isFinite)) };
}
test('utilitaire et caravane parcourent une route principale générée', () => {
  const r = W.ROADS.filter((e) => e.rang === 'principale' && (e.de === W.pole.id || e.vers === W.pole.id)).sort((a, b) => b.length - a.length)[0]!, dir = r.de === W.pole.id ? 1 : -1, t = rouler(['utilitaire', 'caravane'], r, dir > 0 ? 60 : r.length - 60, dir, 70, 15); console.log(r.id, t); expect(t.finies).toBe(true); expect(t.dist).toBeGreaterThan(700); expect(t.droit).toBeGreaterThan(0.88); expect(t.ecart).toBeLessThan(5); expect(t.bas).toBeGreaterThan(-1);
});
test('cinq remorques traversent le garage sans manœuvre', () => {
  const r = W.ROADS.find((e) => e.id.startsWith('acces') && e.id.endsWith('garage'))!, t = rouler(['utilitaire', 'plateau', 'cuisine', 'atelier', 'caravane', 'terrasse'], r, 62, 1, 24, 6); /* 62 m : la queue du convoi tient sur l'accès au départ */ console.log(r.id, t); expect(t.finies).toBe(true); expect(t.dist).toBeGreaterThan(110); expect(t.droit).toBeGreaterThan(0.85); expect(t.ecart).toBeLessThan(4);
});
