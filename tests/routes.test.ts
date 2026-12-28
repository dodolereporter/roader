/** Les routes doivent vraiment se rouler : ni relief au-dessus de la chaussée, ni embranchement séparé de la voie principale. */
import { beforeAll, expect, test } from 'vitest';
import { defaultSpec, layoutOf, tiredParts, type ModuleKind } from '@roader/content';
import { alongRoad, initPhysics, Sim, wrap, yawOf } from '@roader/physics';
import { ground, roadAt, ROADS } from '@roader/world';
beforeAll(() => initPhysics());

test('aucun relief ne dépasse de la chaussée, même aux croisements', () => {
  for (const r of ROADS) for (const s of r.samples) if (!s.tunnel) for (const k of [-0.95, -0.5, 0, 0.5, 0.95]) { const o = k * r.half; expect(ground(s.x + s.tz * o, s.z - s.tx * o).y - s.y, `${r.id} à ${s.s} m`).toBeLessThan(0.5); }
});
test('chaque route part de la corniche, à la même altitude', () => {
  for (const r of ROADS.slice(1)) { const a = r.samples[0]!, c = ROADS[0]!.samples.reduce((m, q) => (Math.hypot(q.x - a.x, q.z - a.z) < Math.hypot(m.x - a.x, m.z - a.z) ? q : m)); expect(Math.hypot(c.x - a.x, c.z - a.z), r.id).toBeLessThan(6); expect(Math.abs(c.y - a.y), r.id).toBeLessThan(0.6); }
});
test('un fourgon fatigué et cinq remorques montent la route du Poste jusqu’à la cour', () => {
  const r = roadAt('poste'), S = r.samples, kinds: ModuleKind[] = ['utilitaire', 'plateau', 'cuisine', 'atelier', 'caravane', 'terrasse'], sim = new Sim(); let i = 25; sim.wetness = 0.6; sim.focus([[S[i]!.x, S[i]!.z]], 200, 99);
  const poses = alongRoad(r, i * 2, 1, kinds.map((k) => layoutOf(defaultSpec(k)))), ids = kinds.map((k, n) => { const m = sim.add('m' + n, 'a', defaultSpec(k), poses[n]!, tiredParts(k, n ? 3 : 0)); sim.setLoad(m.id, 120); if (n) sim.hitch('m' + (n - 1), m.id); return m; }), tete = ids[0]!;
  for (let t = 0; t < 300 * 60 && i < 310; t++) {
    const p = sim.pose(tete), v = sim.speed(tete); if (t % 30 === 0) sim.focus([[p.p[0], p.p[2]]], 170, 9);
    while (S[i + 1] && Math.hypot(S[i + 1]!.x - p.p[0], S[i + 1]!.z - p.p[2]) < Math.hypot(S[i]!.x - p.p[0], S[i]!.z - p.p[2])) i++;
    const a = S[Math.min(S.length - 1, i + 4 + Math.floor(Math.max(0, v) * 0.4))]!, o = r.half * 0.5, e = wrap(Math.atan2(a.x + a.tz * o - p.p[0], a.z - a.tx * o - p.p[2]) - yawOf(p.q));
    sim.step(() => ({ steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: v < 7 ? 1 : 0, brake: v > 7.5 ? 0.6 : 0, hand: false }));
  }
  expect(i, 'arrivé en haut').toBeGreaterThanOrEqual(310); expect(sim.chain('m0').length).toBe(6);
}, 120_000);
