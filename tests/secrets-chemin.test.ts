/** On rejoint vraiment les cachettes à pied : le marcheur du jeu y va, contourne et saute comme une personne. N'écrit aucun emplacement. */
import { beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { initPhysics, Sim, WalkerCtl, type WalkState } from '@roader/physics';
import { actif, surfaceY } from '@roader/world';
import { cantonSecret, coinsDe, type Coin } from '../apps/server/src/secrets.ts';
import type { MondeGen } from '../packages/world/src/gen/monde.ts';

beforeAll(() => initPhysics());
function aller(c: Coin): { reste: number; s: number } {
  const { ox, oz } = actif!, X = c.x - ox, Z = c.z - oz, x = c.de[0] - ox, z = c.de[1] - oz, sim = new Sim(); sim.focus([[x, z], [X, Z]], 60, 99); sim.step(() => ({ steer: 0, throttle: 0, brake: 0, hand: false }));
  const w = new WalkerCtl(sim), s: WalkState = { p: [x, surfaceY(x, z) + 0.4, z], vy: 0, ground: false, crouch: false, aboard: null }; let t = 0, d = Math.hypot(X - x, Z - z), mieux = d, vu = 0, cote = 1, devie = 0;
  for (; t < 60 * 150; t++) {
    d = Math.hypot(X - s.p[0], Z - s.p[2]); if (d < 2.6) break; if (d < mieux - 0.4) { mieux = d; vu = t; } else if (t - vu > 90 && devie <= 0) { devie = 110 + Math.floor((t - vu) / 4); cote = -cote; }
    if (t % 60 === 0) sim.focus([[s.p[0], s.p[2]]], 60, 99); const cap = Math.atan2(X - s.p[0], Z - s.p[2]) + (devie-- > 0 ? cote * 1.35 : 0);
    w.step(s, { fwd: 1, side: 0, run: true, jump: devie > 0 && t % 50 === 0, crouch: false, yaw: cap }, [], () => undefined, () => []); if (t % 4 === 0) sim.step(() => ({ steer: 0, throttle: 0, brake: 0, hand: false }));
  }
  return { reste: d, s: t / 60 };
}
test('un échantillon de cachettes, de chaque genre, se rejoint à pied', () => {
  const m = actif!.gen as MondeGen, [I, J] = m.coordsCanton(actif!.ox, actif!.oz), par: Record<string, Coin[]> = { hauteur: [], bout: [], derriere: [] };
  for (let r = 0; r < 14; r++) for (let i = I - r; i <= I + r; i++) for (let j = J - r; j <= J + r; j++) if (Math.max(Math.abs(i - I), Math.abs(j - J)) === r && cantonSecret(m.graine, i, j) && Object.values(par).some((l) => l.length < 6)) for (const c of coinsDe(m, m.canton(i, j))) if (par[c.genre]!.length < 6) par[c.genre]!.push(c);
  const R = Object.entries(par).flatMap(([g, l]) => l.map((c) => ({ g, ...aller(c) }))); process.stderr.write(Object.keys(par).map((g) => { const l = R.filter((r) => r.g === g); return `${g} : ${l.filter((r) => r.reste < 2.6).length} sur ${l.length} atteintes, ${Math.max(0, ...l.map((r) => r.s)).toFixed(0)} s au plus`; }).join(' ; ') + '\n');
  expect(R.length).toBeGreaterThan(10); expect(R.filter((r) => r.reste >= 2.6).map((r) => `${r.g} à ${r.reste.toFixed(0)} m près`)).toEqual([]);
}, 600_000);
