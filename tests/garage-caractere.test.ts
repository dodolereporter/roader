/** Chaque véhicule du garage a son caractère : mêmes manœuvres, sur une même piste plate ou en côte, comparées entre elles. */
import { beforeAll, describe, expect, test } from 'vitest';
import { adaptationsDe, defaultSpec, layoutOf, mecaNeuve, mecaOrigine, newParts, specModele, type CleModele, type ModuleSpec, type Vec3 } from '@roader/content';
import { behind, IDLE, initPhysics, RAPIER, Sim, yawQuat } from '@roader/physics';
import { ground, ROADS } from '@roader/world';
beforeAll(() => initPhysics());
const AUTOS = ['mini', 'pickup', 'camion', 'sport', 'bus'] as const, H = 0x0001 << 16 | 0xffff;

/** Piste d'asphalte de 1 200 m posée très au-dessus du terrain, inclinée de `pente` (0,1 : 10 %). */
function piste(specs: ModuleSpec[], pente = 0, surface: 'asphalte' | 'herbe' = 'asphalte') {
  const s = ROADS[0]!.samples[40]!, y = ground(s.x, s.z).y + 400, sim = new Sim(); sim.focus([[s.x, s.z]], 120, 99); const a = -Math.atan(pente), O = (sim as unknown as { origine?(p: Vec3): Vec3 });
  const lays = specs.map(layoutOf); let pose = { p: [s.x, y, s.z] as Vec3, q: [Math.sin(a / 2), 0, 0, Math.cos(a / 2)] as [number, number, number, number] }; void O; void yawQuat;
  specs.forEach((q, i) => { if (i) pose = { ...behind(pose, lays[i - 1]!, lays[i]!), q: pose.q }; const parts = newParts(q.kind), m = q.modele && !i ? mecaOrigine(parts, q.modele) : mecaNeuve(parts); sim.add('m' + i, 'a', q, pose, parts, false, i ? undefined : m); });
  const m0 = sim.mods.get('m0')!, t = m0.body.translation(), n: Vec3 = [0, Math.cos(a), -Math.sin(a) * -1]; void n;
  // la piste est créée dans le même repère que la caisse : dessus à 2 cm sous les pneus
  const c = sim.world.createCollider(RAPIER.ColliderDesc.cuboid(600, 0.5, 600).setTranslation(t.x, t.y - 0.52 / Math.cos(a), t.z).setRotation({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }).setCollisionGroups(H)); (sim as unknown as { surf: Map<number, string> }).surf.set(c.handle, surface);
  for (let i = 1; i < specs.length; i++) sim.hitch('m' + (i - 1), 'm' + i);
  const pas = (d: Partial<typeof IDLE>) => sim.step((q) => (q.id === 'm0' ? { ...IDLE, hand: false, ...d } : null)); for (let i = 0; i < 90; i++) pas({ hand: true });
  return { sim, m: m0, pas, v: () => sim.speed(m0), p: () => { const q = m0.body.translation(); return [q.x, q.y, q.z] as Vec3; }, cap: () => { const q = m0.body.rotation(); return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); }, droit: () => { const q = m0.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); } };
}
interface Fiche { t50: number; t80: number; pointe: number; frein: number; rayon: number; lateral: number; droit: number; masse: number }
function mesurer(spec: ModuleSpec): Fiche {
  let b = piste([spec]), t50 = 0, t80 = 0, i = 0; for (; i < 60 * 24; i++) { b.pas({ throttle: 1 }); if (!t50 && b.v() * 3.6 > 50) t50 = i / 60; if (!t80 && b.v() * 3.6 > 80) t80 = i / 60; } const pointe = b.v() * 3.6;
  b = piste([spec]); while (b.v() * 3.6 < 60) b.pas({ throttle: 1 }); const d0 = b.p(), v0 = b.v(); while (b.v() > 0.3) b.pas({ brake: 1 }); const d1 = b.p(), frein = Math.hypot(d1[0] - d0[0], d1[2] - d0[2]) * (60 / 3.6 / v0) ** 2;
  // braqué à fond au pas : rayon ; puis virage serré à 50 km/h : accélération latérale tenue
  b = piste([spec]); for (i = 0; i < 180; i++) b.pas({ throttle: b.v() < 3 ? 0.5 : 0, steer: 1 }); let c0 = b.cap(), tour = 0, long = 0, q0 = b.p(); for (i = 0; i < 240; i++) { b.pas({ throttle: b.v() < 3 ? 0.5 : 0, steer: 1 }); const c = b.cap(), q = b.p(); tour += Math.abs(Math.atan2(Math.sin(c - c0), Math.cos(c - c0))); long += Math.hypot(q[0] - q0[0], q[2] - q0[2]); c0 = c; q0 = q; } const rayon = long / Math.max(1e-3, tour);
  b = piste([spec]); while (b.v() * 3.6 < 50) b.pas({ throttle: 1 }); let droit = 1, lateral = 0; for (i = 0; i < 150; i++) { b.pas({ throttle: b.v() * 3.6 < 50 ? 0.6 : 0, steer: 1 }); droit = Math.min(droit, b.droit()); if (i > 60) { const w = b.m.body.angvel(), l = b.m.body.linvel(); lateral += Math.abs(w.y) * Math.hypot(l.x, l.z) / 89; } }
  const r = (x: number) => Math.round(x * 10) / 10; return { t50: r(t50), t80: r(t80), pointe: r(pointe), frein: r(frein), rayon: r(rayon), lateral: r(lateral), droit: Math.round(droit * 100) / 100, masse: Math.round(b.m.mass) };
}
describe('caractère des véhicules', () => {
  const F = {} as Record<CleModele | 'fourgon', Fiche>; beforeAll(() => { F.fourgon = mesurer(defaultSpec('utilitaire')); for (const k of AUTOS) F[k] = mesurer(specModele(k)); console.table(F); });
  test('le montage d’origine ne demande aucun bricolage et ne bride rien', () => { for (const k of AUTOS) { const a = adaptationsDe(mecaOrigine(newParts('utilitaire'), k), k)!; expect(a.travaux, k).toEqual([]); expect(a.effets.filter((e) => /bridé/.test(e)), k).toEqual([]); } });
  test('la sportive est la plus vive, le camion le plus lent et le plus lourd', () => {
    for (const k of ['mini', 'pickup', 'camion', 'bus'] as const) { expect(F.sport.t50, k).toBeLessThan(F[k].t50); expect(F.sport.pointe, k).toBeGreaterThan(F[k].pointe + 15); expect(F.sport.lateral, k).toBeGreaterThan(F[k].lateral); expect(F.sport.frein, k).toBeLessThan(F[k].frein); }
    for (const k of ['mini', 'pickup', 'sport', 'bus'] as const) { expect(F.camion.pointe, k).toBeLessThan(F[k].pointe); expect(F.camion.masse, k).toBeGreaterThan(F[k].masse * 2); expect(F.camion.rayon, k).toBeGreaterThan(F[k].rayon); expect(F.mini.rayon, k).toBeLessThanOrEqual(F[k].rayon); }
  });
  test('aucun ne se retourne en braquant à fond à 50 km/h', () => { for (const k of AUTOS) expect(F[k].droit, k).toBeGreaterThan(0.9); });
  test('en côte de 12 %, avec deux tonnes derrière, tous montent ; le camion est le plus à l’aise', () => {
    const v = {} as Record<string, number>; for (const k of AUTOS) { const b = piste([specModele(k), defaultSpec('caravane'), defaultSpec('caravane')], 0.12); b.sim.setLoad('m1', 700); b.sim.setLoad('m2', 700); for (let i = 0; i < 60 * 14; i++) b.pas({ throttle: 1 }); v[k] = Math.round(b.v() * 36) / 10; }
    console.log('côte 12 %, km/h', v); for (const k of AUTOS) expect(v[k], k).toBeGreaterThan(3); for (const k of ['mini', 'pickup', 'bus'] as const) expect(v.camion!, k).toBeGreaterThan(v[k]!);
  });
});
