/** Murs de soutènement et de corniche : ils retiennent la terre, finissent au sol, et leur collision reste hors de la route. */
import { beforeAll, describe, expect, it } from 'vitest';
(globalThis as { __PONTS_TOUS__?: boolean }).__PONTS_TOUS__ = true;
type Gen = typeof import('../packages/world/src/gen/index.ts');
let G: Gen, m: InstanceType<Gen['MondeGen']>, L: ReturnType<InstanceType<Gen['MondeGen']>['ouvrages']>;
beforeAll(async () => { G = await import('../packages/world/src/gen/index.ts'); m = new G.MondeGen(); L = m.cantonsDans(409888, -245472, 433888, -221472).flatMap((c) => m.ouvrages(c.i, c.j)).filter((o) => o.pans); }, 60_000);
const sol = (x: number, z: number) => m.ground(x, z).y;

describe('murs dessinés', () => {
  it('en trouve assez pour juger, sans valeur folle', () => { expect(L.length).toBeGreaterThan(25); for (const o of L) for (const p of o.pans!) { expect(p.axe.length).toBeGreaterThan(3); for (const q of p.axe) expect(Number.isFinite(q.x + q.y + q.z + q.tx + q.tz)).toBe(true); } });
  it('un soutènement descend au sol à ses deux bouts et ne laisse pas de creux derrière lui', () => {
    for (const o of L) if (o.genre === 'soutenement') for (const p of o.pans!) p.axe.forEach((q, i) => {
      if (i === 0 || i === p.axe.length - 1) expect(q.y - p.pied[i]!, `${o.id} bout`).toBeLessThan(0.6); const d = p.fond[i]! + 0.35;
      expect(q.y - sol(q.x - q.tz * d * p.face, q.z + q.tx * d * p.face), `${o.id} nœud ${i}`).toBeLessThan(0.75); });
  });
  it('aucune collision de mur sur une chaussée', () => {
    for (const o of L) for (const b of G.solidesMur(o)) { const [s, c] = [Math.sin(b.yaw), Math.cos(b.yaw)]; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const x = b.x + s * b.hz * u + c * b.hx * v, z = b.z + c * b.hz * u - s * b.hx * v, r = m.nearestRoad(x, z, 12); if (r && !r.sample.tunnel && Math.abs(r.sample.y - b.y) < b.hy + 3) expect(r.dist, `${o.id} près de ${r.road.id}`).toBeGreaterThan(r.road.half + 0.4); } }
  });
});
