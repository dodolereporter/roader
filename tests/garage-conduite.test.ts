import { beforeAll, expect, test } from 'vitest';
import { layoutOf, MODELES, modeleDe, defaultSpec, mecaNeuve, mecaOrigine, newParts, specModele, validateSpec, type CleModele, type ModuleSpec, type Vec3 } from '@roader/content';
import { behind, initPhysics, IDLE, Sim, yawQuat } from '@roader/physics';
import { ground, ROADS } from '@roader/world';
beforeAll(() => initPhysics());
const CLES = Object.keys(MODELES) as CleModele[], AUTOS = CLES.filter((k) => modeleDe(k).auto), REM = CLES.filter((k) => !modeleDe(k).auto);
/** Une ligne droite presque plate de la route principale. */
const droite = () => { const S = ROADS[0]!.samples; let mieux = S[0]!, n = 1e9; for (let i = 0; i + 40 < S.length; i += 3) { const a = S[i]!, b = S[i + 40]!, c = S[i + 20]!, d = Math.hypot(b.x - a.x, b.z - a.z), k = (1 - (a.tx * b.tx + a.tz * b.tz)) * 60 + Math.abs(ground(b.x, b.z).y - ground(a.x, a.z).y) / Math.max(1, d) * 30 + (a.tunnel || b.tunnel || c.tunnel ? 99 : 0) + (d < 60 ? 9 : 0); if (k < n) { n = k; mieux = a; } } return mieux; };
function convoi(specs: ModuleSpec[]) {
  const s = droite(), sim = new Sim(); sim.focus([[s.x, s.z]], 220, 99); const lays = specs.map(layoutOf); let pose = { p: [s.x, ground(s.x, s.z).y + 0.35, s.z] as Vec3, q: yawQuat(Math.atan2(s.tx, s.tz)) };
  specs.forEach((q, i) => { if (i) pose = behind(pose, lays[i - 1]!, lays[i]!); const parts = newParts(q.kind), o = q.modele && modeleDe(q.modele).moteur, meca = o ? mecaOrigine(parts, q.modele!) : mecaNeuve(parts); sim.add('m' + i, 'a', q, pose, parts, false, i ? undefined : meca); if (i) sim.hitch('m' + (i - 1), 'm' + i); });
  return sim;
}
const droit = (sim: Sim, id: string) => { const [x, , z] = sim.pose(sim.mods.get(id)!).q; return 1 - 2 * (x * x + z * z); };
function rouler(specs: ModuleSpec[]) {
  const sim = convoi(specs), m = sim.mods.get('m0')!, pas = (n: number, d: Partial<typeof IDLE>) => { for (let i = 0; i < n; i++) sim.step((q) => (q.id === 'm0' ? { ...IDLE, hand: false, ...d } : null)); };
  pas(120, { hand: true }); const P = sim.pose(m).p, repos = P[1] - ground(P[0], P[2]).y, sol = [...sim.mods.values()].every((q) => q.wheels.filter((w) => !w.jockey).every((w) => w.grounded));
  pas(300, { throttle: 1 }); const v = sim.speed(m); pas(60, { throttle: 0.2, steer: 0.35 }); pas(60, { throttle: 0.2, steer: -0.35 }); const tient = [...sim.mods.keys()].map((k) => droit(sim, k)); pas(420, { brake: 1 }); return { repos, sol, v, tient, fin: Math.abs(sim.speed(m)) };
}
/** Le fourgon posé au même endroit donne la hauteur de la chaussée, plus haute que le terrain. */
let chaussee: number | null = null;
test.each(AUTOS)('%s : posé, il roule, tourne et s’arrête', (k) => {
  chaussee ??= rouler([defaultSpec('utilitaire')]).repos; const s = specModele(k); expect(validateSpec(s)).toBeNull(); const r = rouler([s]); r.repos -= chaussee; console.log(k, JSON.stringify(r));
  expect(r.sol).toBe(true); expect(Math.abs(r.repos)).toBeLessThan(0.12); expect(r.v).toBeGreaterThan(6); for (const t of r.tient) expect(t).toBeGreaterThan(0.9); expect(r.fin).toBeLessThan(0.5);
});
test.each(REM)('%s : tractée par le fourgon et par les cinq véhicules du garage', (k) => {
  const s = specModele(k); expect(validateSpec(s)).toBeNull();
  for (const t of [defaultSpec('utilitaire'), ...AUTOS.map((a) => specModele(a))]) { const r = rouler([t, s]); console.log(k, t.modele ?? 'fourgon', JSON.stringify(r)); expect(r.sol).toBe(true); expect(r.v).toBeGreaterThan(4); for (const q of r.tient) expect(q).toBeGreaterThan(0.85); expect(r.fin).toBeLessThan(0.5); }
});
test('une cote retouchée ou un modèle inconnu est refusé', () => { expect(validateSpec({ ...specModele('mini'), len: 5 })).toBeTruthy(); expect(validateSpec({ ...specModele('mini'), modele: 'toString' as CleModele })).toBeTruthy(); expect(validateSpec({ ...specModele('mini'), wheelR: 0.4 })).toBeTruthy(); });
