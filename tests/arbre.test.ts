import { beforeAll, expect, test } from 'vitest';
import { defaultSpec, type ModuleKind, type Pose } from '@roader/content';
import { initPhysics, Sim, toLocal, yawOf } from '@roader/physics';
import { ground, treesIn, type Tree } from '@roader/world';
beforeAll(() => initPhysics());

/** Arbres isolés sur sol presque plat : on les percute, puis on doit pouvoir repartir en marche arrière. */
function arbres(n: number): Tree[] {
  const out: Tree[] = [];
  for (let i = -8; i < 8 && out.length < n; i++) for (let j = -8; j < 8 && out.length < n; j++) {
    const t = treesIn(i, j).find((q) => q.kind !== 2 && Array.from({ length: 16 }, (_, k) => ground(q.x, q.z - k * 1.5).y).every((y) => Math.abs(y - ground(q.x, q.z).y) < 1.2)
      && ![...treesIn(i, j), ...treesIn(i, j - 1)].some((o) => o !== q && Math.abs(o.x - q.x) < 4 && o.z < q.z + 3 && o.z > q.z - 26));
    if (t) out.push(t);
  }
  return out;
}
for (const kinds of [['utilitaire'], ['utilitaire', 'caravane']] as ModuleKind[][]) test(`repartir après avoir percuté un arbre : ${kinds.join(' + ')}`, () => {
  const ts = arbres(4), bilan: string[] = []; expect(ts.length).toBe(4); let bloques = 0;
  for (const t of ts) for (const dx of [0, 0.5, 0.95]) {
    const sim = new Sim(); sim.focus([[t.x, t.z]], 200, 99); let z = t.z - 9;
    const ids = kinds.map((k, n) => { const s = defaultSpec(k); if (n) z -= 5.2; const p: Pose = { p: [t.x + dx, Math.max(ground(t.x, z).y, ground(t.x, z + 2).y, ground(t.x, z - 2).y) + 0.25, z], q: [0, 0, 0, 1] }; const m = sim.add('m' + n, 'a', s, p); if (n) sim.hitch('m' + (n - 1), 'm' + n); return m; });
    const h = ids[0]!; for (let i = 0; i < 240; i++) sim.step(() => ({ throttle: 1, brake: 0, steer: 0, hand: false }));
    const a = sim.pose(h).p, c = toLocal(sim.pose(h), [t.x, t.y, t.z]); for (let i = 0; i < 240; i++) sim.step(() => ({ throttle: -1, brake: 0, steer: 0, hand: false }));
    const e = sim.pose(h), d = Math.hypot(e.p[0] - a[0], e.p[2] - a[2]); const up = 1 - 2 * (e.q[0] ** 2 + e.q[2] ** 2);
    // au-delà de 30° de pente, ne pas pouvoir remonter est normal : le jeu propose alors « Me dégager »
    if (d < 2 && up > 0.87) bloques++;
    bilan.push(`dx ${dx} : arbre en (${c[0].toFixed(2)}, ${c[2].toFixed(2)}), recule de ${d.toFixed(1)} m, cap ${yawOf(e.q).toFixed(2)}`);
  }
  console.log(kinds.join('+') + '\n' + bilan.join('\n')); expect(bloques).toBe(0);
});
