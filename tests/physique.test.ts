import { beforeAll, expect, test } from 'vitest';
import { defaultSpec, layoutOf, tiredParts, type ModuleKind } from '@roader/content';
import { alongRoad, initPhysics, Sim, yawOf, wrap, type Drive } from '@roader/physics';
import { ROADS } from '@roader/world';
beforeAll(() => initPhysics());

/** Pilote d'essai : suit l'axe de la route à vitesse donnée. */
function convoy(kinds: ModuleKind[], s0: number) {
  const sim = new Sim(), r = ROADS[0]!, i0 = Math.floor(s0 / 2), q = r.samples[i0]!;
  sim.focus([[q.x, q.z]], 200, 99);
  const specs = kinds.map((k) => defaultSpec(k)), poses = alongRoad(r, s0, 1, specs.map(layoutOf));
  const ids = kinds.map((_, n) => { const m = sim.add('m' + n, 'a', specs[n]!, poses[n]!); if (n) sim.hitch('m' + (n - 1), 'm' + n); return m; });
  const run = (sec: number, speed: number) => {
    let maxA = 0, minUp = 1, vmax = 0;
    for (let t = 0; t < sec * 60; t++) {
      const h = sim.mods.get('m0')!, p = sim.pose(h), v = sim.speed(h);
      if (t % 30 === 0) sim.focus([[p.p[0], p.p[2]]], 170, 9);
      let bi = 0, bd = 1e9; r.samples.forEach((e, i) => { const d = (e.x - p.p[0]) ** 2 + (e.z - p.p[2]) ** 2; if (d < bd) { bd = d; bi = i; } });
      const a = r.samples[Math.min(r.samples.length - 1, bi + 4 + Math.floor(Math.max(0, v) * 0.4))]!, tx = a.x + a.tz * 1.7 - p.p[0], tz = a.z - a.tx * 1.7 - p.p[2];
      const e = wrap(Math.atan2(tx, tz) - yawOf(p.q)), d: Drive = { steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: speed && v < speed ? 1 : 0, brake: v > speed + 0.5 ? 0.6 : 0, hand: speed === 0 && Math.abs(v) < 0.3 };
      sim.step(() => d); vmax = Math.max(vmax, v);
      for (const m of ids) { const o = sim.pose(m); minUp = Math.min(minUp, 1 - 2 * (o.q[0] ** 2 + o.q[2] ** 2)); if (m.tow) maxA = Math.max(maxA, Math.abs(wrap(yawOf(o.q) - yawOf(sim.pose(sim.mods.get(m.tow)!).q)))); }
    }
    return { v: sim.speed(ids[0]!), vmax, maxA, minUp, p: sim.pose(ids[0]!).p };
  };
  return { sim, ids, run };
}
/** Abscisse d'un tronçon droit d'au moins 60 m, hors tunnel, après `from`. */
function straight(from: number) {
  const q = ROADS[0]!.samples;
  for (let i = from / 2; i < q.length - 30; i++) { const a = q[i - 15]!, b = q[i + 15]!; if (!a.tunnel && !b.tunnel && Math.hypot(a.x - b.x, a.z - b.z) > 59.6 && Math.abs(a.y - b.y) < 4) return i * 2; }
  throw new Error('aucun tronçon');
}
test('un utilitaire à l’arrêt se pose, puis se fige', () => {
  const c = convoy(['utilitaire'], 520); const r = c.run(3, 0);
  expect(r.minUp).toBeGreaterThan(0.97); expect(c.ids[0]!.frozen).toBe(true);
});
test('utilitaire et caravane suivent la route', () => {
  const c = convoy(['utilitaire', 'caravane'], 600); const r = c.run(25, 13); console.log(r);
  expect(r.vmax).toBeGreaterThan(11); expect(r.minUp).toBeGreaterThan(0.9); expect(r.maxA).toBeLessThan(1);
});
test('cinq remorques : frontière de tuile, freinage, recul, dételage', () => {
  const c = convoy(['utilitaire', 'plateau', 'cuisine', 'atelier', 'caravane', 'terrasse'], straight(600)); const a = c.run(35, 9); console.log(straight(600), a);
  expect(a.vmax).toBeGreaterThan(5); expect(a.minUp).toBeGreaterThan(0.85);
  const b = c.run(8, 0); console.log(b); expect(Math.abs(b.v)).toBeLessThan(0.3); expect(b.minUp).toBeGreaterThan(0.85);
  c.sim.wake('m0'); for (let i = 0; i < 150; i++) c.sim.step(() => ({ steer: 0, throttle: -0.7, brake: 0, hand: false }));
  expect(c.sim.speed(c.ids[0]!)).toBeLessThan(-0.3);
  c.sim.unhitch('m3'); expect(c.sim.chain('m0').length).toBe(3);
  for (const m of c.ids) expect(Number.isFinite(c.sim.pose(m).p[1])).toBe(true);
});
test('cinq remorques chargées, fourgon fatigué, sous la pluie : la pire pente de la corniche se monte au pas', () => {
  const r = ROADS[0]!, S = r.samples; let bi = 60, best = 0; for (let i = 40; i < S.length - 60; i++) { const g = (S[i + 15]!.y - S[i - 15]!.y) / 60; if (!S[i]!.tunnel && Math.abs(g) > Math.abs(best)) { best = g; bi = i; } } expect(Math.abs(best)).toBeGreaterThan(0.1);
  const kinds: ModuleKind[] = ['utilitaire', 'caravane', 'caravane', 'caravane', 'cuisine', 'atelier'], sim = new Sim(), poses = alongRoad(r, bi * 2, best > 0 ? 1 : -1, kinds.map((k) => layoutOf(defaultSpec(k)))); sim.wetness = 1; sim.focus([[S[bi]!.x, S[bi]!.z]], 200, 99);
  const ids = kinds.map((k, n) => { const m = sim.add('m' + n, 'a', defaultSpec(k), poses[n]!, tiredParts(k, n ? 3 : 0)); sim.setLoad('m' + n, 250); if (n) sim.hitch('m' + (n - 1), 'm' + n); return m; });
  const go = (sec: number, d: Drive) => { for (let i = 0; i < sec * 60; i++) sim.step(() => d); return sim.pose(ids[0]!).p; }, a = go(4, { steer: 0, throttle: 0, brake: 1, hand: true }), b = go(5, { steer: 0, throttle: 0, brake: 1, hand: true }); expect(Math.hypot(a[0] - b[0], a[2] - b[2])).toBeLessThan(0.1); // retenu à l'arrêt
  const c = go(8, { steer: 0, throttle: 1, brake: 0, hand: false }); expect(c[1] - b[1], 'il monte').toBeGreaterThan(0.8); expect(sim.chain('m0').length).toBe(6);
});
