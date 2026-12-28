import { beforeAll, expect, test } from 'vitest';
import { defaultSpec, layoutOf, type ModuleKind } from '@roader/content';
import { alongRoad, initPhysics, Sim } from '@roader/physics';
import { ROADS } from '@roader/world';
beforeAll(() => initPhysics());

test('chaque roue de remorque touche le sol, là où le rendu la dessine', () => {
  const kinds: ModuleKind[] = ['utilitaire', 'caravane', 'plateau', 'cuisine', 'atelier', 'terrasse'], r = ROADS[0]!, q = r.samples;
  let i0 = 0; for (let i = 300; i < q.length - 30; i++) { const a = q[i - 20]!, b = q[i + 20]!; if (!a.tunnel && !b.tunnel && Math.hypot(a.x - b.x, a.z - b.z) > 79 && Math.abs(a.y - b.y) < 4) { i0 = i; break; } }
  const sim = new Sim(); sim.focus([[q[i0]!.x, q[i0]!.z]], 200, 99);
  const specs = kinds.map((k) => defaultSpec(k)), poses = alongRoad(r, i0 * 2, 1, specs.map(layoutOf));
  const mods = specs.map((s, n) => { const m = sim.add('m' + n, 'a', s, poses[n]!); if (n) sim.hitch('m' + (n - 1), 'm' + n); return m; });
  for (let t = 0; t < 240; t++) sim.step(() => ({ steer: 0, throttle: 0, brake: 1, hand: true }));
  const REST = 0.27;
  mods.forEach((m, n) => m.wheels.filter((w) => !w.jockey).forEach((w, i) => {
    const nom = `${kinds[n]} roue ${i}`; expect(w.grounded, nom).toBe(true); expect(w.comp, nom).toBeGreaterThan(0.02); expect(w.comp, nom).toBeLessThan(0.22);
    const contact = w.y - (REST + w.r - w.comp), dessine = m.lay.wheels[i]!.r + (w.comp - 0.09) - w.r; // même calcul que vehicule.ts
    expect(Math.abs(contact - dessine), nom).toBeLessThan(0.005);
  }));
});
