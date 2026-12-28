/** Conduite : le couple suit le régime, le moteur retient pied levé, et la place du chargement compte. */
import { beforeAll, expect, test } from 'vitest';
import { behind, IDLE, initPhysics, RAPIER, Sim, yawQuat } from '@roader/physics';
import { chargement, coupleDe, defaultSpec, elanDe, layoutOf, mecaNeuve, mecaOrigine, newParts, rapportDe, retenueDe, type ModuleSpec, type Vec3 } from '@roader/content';
import { ground, ROADS } from '@roader/world';
beforeAll(() => initPhysics());
const H = 0x0001 << 16 | 0xffff;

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
const elan = (cle?: 'camion' | 'sport') => { const p = newParts('utilitaire'); return elanDe(p, cle ? mecaOrigine(p, cle) : mecaNeuve(p), cle ?? null); };
const deriver = (b: ReturnType<typeof piste>, de: number, a: number) => { while (b.v() * 3.6 < de) b.pas({ throttle: 1 }); let i = 0; while (b.v() * 3.6 > a && i < 60 * 60) { b.pas({}); i++; } return i / 60; };

test('les rapports montent avec la vitesse, et l’on tire davantage pied au plancher', () => {
  const e = elan(); let r = 0; for (let v = 0; v < e.vmax; v += 0.25) { const n = rapportDe(e, v, 1); expect(n).toBeGreaterThanOrEqual(r); r = n; expect(rapportDe(e, v, 0.2)).toBeGreaterThanOrEqual(n); } expect(r).toBe(e.etages.length - 1); expect(e.etages.at(-1)).toBeCloseTo(e.vmax);
});
test('le diesel pousse tôt, l’essence dans les tours, l’électrique toujours pareil', () => {
  const s = [10, 20, 40], bas = 10 * 0.62, haut = 10 * 0.95; expect(coupleDe({ etages: s, energie: 'diesel' }, bas, 1)).toBeGreaterThan(coupleDe({ etages: s, energie: 'diesel' }, haut, 1)); expect(coupleDe({ etages: s, energie: 'essence' }, bas, 1)).toBeLessThan(coupleDe({ etages: s, energie: 'essence' }, haut, 1)); expect(coupleDe({ etages: s, energie: 'electrique' }, haut, 1)).toBe(1);
});
test('le moteur retient surtout en petit rapport, jamais une fois muet', () => { const e = elan(); expect(retenueDe(e, 5)).toBeGreaterThan(retenueDe(e, 25) * 1.8); expect(retenueDe({ ...e, force: 0 }, 5)).toBe(0); expect(retenueDe(e, 0.2)).toBe(0); });
test('en descente à 8 %, pied levé, le frein moteur tient mieux qu’un moteur muet', () => {
  const vif = piste([defaultSpec('utilitaire')], -0.08), mort = piste([defaultSpec('utilitaire')], -0.08); for (const b of [vif, mort]) while (b.v() * 3.6 < 25) b.pas({ throttle: 0.6 }); mort.m.elan = { ...mort.m.elan, force: 0 };
  for (let i = 0; i < 60 * 8; i++) { vif.pas({}); mort.pas({}); } console.log('descente 8 %, 8 s :', (vif.v() * 3.6).toFixed(1), 'contre', (mort.v() * 3.6).toFixed(1), 'km/h'); expect(vif.v()).toBeLessThan(mort.v() * 0.93); expect(vif.v()).toBeGreaterThan(0.5);
});
test('pied levé à plat, on ralentit sans freiner brutalement', () => { const t = deriver(piste([defaultSpec('utilitaire')]), 60, 30); console.log('60 à 30 km/h pied levé :', t.toFixed(1), 's'); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(40); });
test('un meuble déplacé change l’équilibre, dans des bornes sûres', () => {
  const l = [{ kg: 60, p: [0.6, 0.5, 1] }, { kg: 20, p: [-0.6, 0.5, -1] }, { kg: 5, p: null }], c = chargement(l); expect(c.kg).toBe(85); expect(c.c[0]).toBeCloseTo((36 - 12) / 85); expect(chargement([])).toEqual({ kg: 0, c: [0, 0, 0] });
  const b = piste([defaultSpec('utilitaire')]), z = () => { b.pas({ hand: true }); return b.m.body.localCom(); }; b.sim.setLoad('m0', 0); const vide = z(); b.sim.setLoad('m0', 400, [0.5, 1.2, -1.6]); const plein = z(); expect(plein.z).toBeLessThan(vide.z - 0.1); expect(plein.x).toBeGreaterThan(0.02); expect(plein.y).toBeGreaterThan(vide.y);
  b.sim.setLoad('m0', 5000, [2, 3, -9]); const fou = z(); expect(Math.abs(fou.x)).toBeLessThanOrEqual(b.m.spec.wid * 0.09 + 1e-6); expect(fou.y - vide.y).toBeLessThanOrEqual(0.301);
});
test('chargé d’un côté et à l’arrière, le véhicule et sa remorque restent debout en virage', () => {
  for (const c of [[0.8, 1.4, -2], [-0.8, 1.4, 2]] as Vec3[]) { const b = piste([defaultSpec('utilitaire'), defaultSpec('caravane')]); b.sim.setLoad('m1', 350, c); while (b.v() * 3.6 < 45) b.pas({ throttle: 1 }); let droit = 1; for (let i = 0; i < 180; i++) { b.pas({ throttle: 0.4, steer: Math.sin(i / 25) * 0.7 }); droit = Math.min(droit, b.droit()); } expect(droit).toBeGreaterThan(0.9); }
});
