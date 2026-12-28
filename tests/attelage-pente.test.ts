import { beforeAll, expect, test } from 'vitest';
import { defaultSpec, layoutOf, type ModuleKind, type Vec3 } from '@roader/content';
import { behind, initPhysics, RAPIER, RAY_GROUND, Sim, toWorld, yawQuat } from '@roader/physics';
import { ground, ROADS } from '@roader/world';
beforeAll(() => initPhysics());

/** Pose un convoi en travers d'un talus herbeux et attend qu'il se fige. */
function devers(kinds: ModuleKind[], x: number, z: number, yaw: number) {
  const sim = new Sim(); sim.focus([[x, z]], 120, 99); const specs = kinds.map((k) => defaultSpec(k)), lays = specs.map(layoutOf);
  let pose = { p: [x, ground(x, z).y + 0.5, z] as Vec3, q: yawQuat(yaw) };
  specs.forEach((s, i) => { if (i) pose = behind(pose, lays[i - 1]!, lays[i]!); sim.add('m' + i, 'a', s, pose); if (i) sim.hitch('m' + (i - 1), 'm' + i); });
  for (let i = 0; i < 400; i++) sim.step(() => null);
  return sim;
}
/** Emplacements herbeux de 15 à 40 % de pente, aux abords de la route. */
function talus(combien: number) {
  const out: { x: number; z: number; yaw: number }[] = [], S = ROADS[0]!.samples;
  for (let i = 0; i < 4000 && out.length < combien; i++) {
    const q = S[(i * 37) % S.length]!, o = (i % 2 ? -1 : 1) * (16 + i % 9 * 3), x = q.x + q.tz * o, z = q.z - q.tx * o, g = ground(x, z), dx = ground(x + 2, z).y - g.y, dz = ground(x, z + 2).y - g.y, p = Math.hypot(dx, dz) / 2;
    if (g.zone !== 2 && !q.tunnel && p > 0.15 && p < 0.4) out.push({ x, z, yaw: Math.atan2(dx, dz) + Math.PI / 2 });
  }
  return out;
}
test('en dévers, l’essieu suit la pente et aucun bord de pneu ne s’enfonce', () => {
  const lieux = talus(10); expect(lieux.length).toBe(10); let avant = 0;
  for (const l of lieux) {
    const sim = devers(['utilitaire', 'caravane'], l.x, l.z, l.yaw);
    for (const id of ['m0', 'm1']) {
      const m = sim.mods.get(id)!, pose = sim.pose(m), up = [toWorld(pose, [0, 1, 0])[1] - pose.p[1]][0]!, c = sim.appuis(id, pose);
      m.wheels.filter((w) => !w.jockey).forEach((w, i) => { expect(w.grounded, `${id} roue ${i}`).toBe(true); for (const d of [-0.1, 0, 0.1]) {
        const sol = (y: number) => { const p = toWorld(pose, [w.x + d, y, w.z]), h = sim.world.castRay(new RAPIER.Ray({ x: p[0], y: p[1] + 1, z: p[2] }, { x: 0, y: -1, z: 0 }), 4, true, undefined, RAY_GROUND)!; return (1 - h.timeOfImpact) * up; };
        avant = Math.max(avant, sol(0)); if (c[i]! < 0.199) expect(sol(c[i]! - 0.09), `${id} roue ${i} bord ${d}`).toBeLessThan(0.015);
      } });
    }
  }
  expect(avant, 'l’ancien affichage s’enfonçait').toBeGreaterThan(0.03);
});
test('un tronc ne se loge pas entre les branches de la flèche', () => {
  const sim = new Sim(), s = defaultSpec('caravane'), m = sim.add('r', 'a', s, { p: [0, 500, 0], q: [0, 0, 0, 1] }); sim.step(() => null); const y = sim.pose(m).p[1];
  const pris = (x: number, z: number) => { let n = 0; for (let i = 0; i < m.body.numColliders(); i++) if (m.body.collider(i).intersectsShape(new RAPIER.Cylinder(1.4, 0.15), { x, y: y + 1, z: s.len / 2 + z }, { x: 0, y: 0, z: 0, w: 1 })) n++; return n > 0; };
  expect(pris(0.35, 0.3)).toBe(true); expect(pris(-0.35, 0.3)).toBe(true); expect(pris(0.2, 0.8)).toBe(true); expect(pris(0.8, 0.6)).toBe(false);
});
