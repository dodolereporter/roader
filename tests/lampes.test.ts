import { describe, expect, it } from 'vitest';
import { eclatDe, lumiere, SOURCES, teinteDe } from '@roader/content';
import { lampe, lampesDuPlan, passe, type Salle } from '../apps/client/src/render/world/lampes.ts';
import type { Plan } from '../packages/world/src/batiments/types.ts';

const S: Salle = { x: 10, z: -4, yaw: 0.6, hw: 6, hd: 7, y0: 0, y1: 5, o: [2.8, 0, 0, 0] };
const monde = (x: number, z: number): [number, number] => [S.x + x * Math.cos(S.yaw) + z * Math.sin(S.yaw), S.z - x * Math.sin(S.yaw) + z * Math.cos(S.yaw)];
describe('lampes', () => {
  it('table : couleurs à luminance 1, chaudes sous 3 000 K, éclat croissant avec le flux', () => {
    for (const s of Object.values(SOURCES)) { const c = teinteDe(s); expect(c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722).toBeCloseTo(1, 5); if (s.k < 3000) expect(c[0]).toBeGreaterThan(c[2]); expect(s.portee).toBeGreaterThan(0); }
    expect(eclatDe(5000)).toBeGreaterThan(eclatDe(800)); expect(lumiere('tube', 3)[1]).toBeGreaterThan(lumiere('tube')[1]);
  });
  it('une lampe de salle ne traverse aucun mur, et sort par la porte ouverte', () => {
    const g = lampe('tube', ...([monde(0, 0)[0], 4.5, monde(0, 0)[1]] as const), { salle: S, always: true }), v = (x: number, z: number, y = 1) => { const [X, Z] = monde(x, z); return passe(g, X, y, Z); };
    expect(v(5.8, 6.8)).toBe(1); expect(v(0, 0, 6)).toBe(0);
    for (const [x, z] of [[8, 0], [-8, 2], [0, 9], [6.5, -9]] as const) expect(v(x, z)).toBe(0);
    expect(v(0, -9)).toBeGreaterThan(0.3); expect(g.rebond).toBeGreaterThan(0);
  });
  it('les tubes d’une rangée font une seule ligne, et remplacent la lampe du plan', () => {
    const vide = { ouvertures: [] }, c = { id: 'h', x: 0, z: 0, yaw: 0, w: 14, d: 15, y: 0, niveaux: [5.6], ep: 0.3, visitable: true, facades: [vide, vide, vide, vide] };
    const p = { cadre: { yaw: 0 }, corps: [c], objets: [-5, 0, 5].flatMap((z) => [-3, 3].map((x) => ({ modele: 'neon', x, y: 5.3, z, yaw: Math.PI / 2 }))), lampes: [{ x: 0, y: 4, z: 0, portee: 15, c: [1, 1, 1], toujours: true }] } as unknown as Plan, l = lampesDuPlan(p);
    expect(l).toHaveLength(2); for (const g of l) { expect(g.axe[2]).toBeCloseTo(5.7, 3); expect(Math.abs(g.axe[1])).toBeCloseTo(1, 5); expect(g.z).toBeCloseTo(0, 5); }
  });
});
