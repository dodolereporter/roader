/** Bande peinte des garages : rien de solide sur le trajet du pont ni dans le cadre de la remorque, et la cour se fouille en entier. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf } from '@roader/content';
import { actif, carcasses, GUIDE, halle, pontMonde, PONTS, surfaceY } from '@roader/world';

test('la remorque de départ tient dans le cadre peint, le fourgon devant elle', () => { const c = defaultSpec('caravane'), l = layoutOf(c), q = GUIDE.remorque; expect(q.z1 - q.z0).toBeGreaterThan(c.len + 1.05); expect(q.hx).toBeGreaterThan(c.wid / 2 + 0.3); expect(q.z0 - GUIDE.z0).toBeGreaterThan(defaultSpec('utilitaire').len); expect(l.front).toBeTruthy(); });
test('six garages : bande et cadre libres aux deux bouts, sol à niveau', () => {
  const a = actif!, G = PONTS[0]!, l = a.garages(G.x, G.z, 40_000).sort((u, v) => Math.hypot(u.pont.x - G.x, u.pont.z - G.z) - Math.hypot(v.pont.x - G.x, v.pont.z - G.z)).slice(0, 7); expect(l.length).toBeGreaterThanOrEqual(6);
  for (const { pont: p } of l) for (const e of [1, -1]) {
    const S = a.solides(p.x, p.z, 34), gene: string[] = []; let creux = 0; const cote = halle(p)!.cote;
    for (let z = GUIDE.z0 + 0.6; z <= GUIDE.z1 - 1; z += 0.5) for (let x = -1.3; x <= 1.3; x += 0.65) { const u = Math.max(0, (z - GUIDE.remorque.z1) / (GUIDE.z1 - GUIDE.remorque.z1)), q = pontMonde(p, x - cote * 2.1 * u * u * (3 - 2 * u), 0, e * z), y = surfaceY(q[0], q[2]); creux = Math.max(creux, Math.abs(y - p.y)); if (S.some((s) => { const dx = q[0] - s.x, dz = q[2] - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) < s.hx && Math.abs(dx * n + dz * c) < s.hz && s.y + s.hy > p.y + 0.2 && s.y - s.hy < p.y + 2.2; })) gene.push(`${x.toFixed(1)},${z}`); }
    expect(gene, `${p.id} bout ${e}`).toEqual([]); expect(creux, `${p.id} bout ${e}`).toBeLessThan(0.8);
  }
}, 120_000);
test('garage de départ : aucune borne ni aucun meuble dans l’axe, jusqu’à 38 m du pont', () => { const p = PONTS[0]!, S = actif!.solides(p.x, p.z, 50); for (const e of [1, -1]) for (let z = 6; z < 38; z += 0.5) { const q = pontMonde(p, 0, 0, e * z); expect(S.filter((s) => Math.hypot(s.x - q[0], s.z - q[2]) < 1.2 && Math.max(s.hx, s.hz) < 1 && s.y + s.hy > surfaceY(q[0], q[2]) + 0.3), `à ${z * e} m`).toEqual([]); } });
test('voitures bâchées et tas de ferraille du garage de départ sont au nombre des fouilles', () => { const G = PONTS[0]!, ids = carcasses(G.x, G.z).map((e) => e.id); expect(ids.some((i) => i.startsWith('epave:'))).toBe(true); expect(ids.filter((i) => i.startsWith('tas:')).length).toBeGreaterThanOrEqual(3); expect(new Set(ids).size).toBe(ids.length); });
