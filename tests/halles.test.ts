/** Mobilier utile des halles : les places calculées depuis le pont tombent sur les vrais meubles, au garage de départ et dans les six plus proches. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, halle, meubleVise, MURS_HALLE, pontMonde, PONTS, surMur } from '@roader/world';

test('établi, dépôt et vestiaire se visent là où ils sont, et les panneaux tiennent sur un mur plein', () => {
  const a = actif!, G = PONTS[0]!, l = a.garages(G.x, G.z, 40_000).sort((u, v) => Math.hypot(u.pont.x - G.x, u.pont.z - G.z) - Math.hypot(v.pont.x - G.x, v.pont.z - G.z)).slice(0, 7); expect(l.length).toBeGreaterThanOrEqual(6);
  for (const { pont: p } of l) {
    if (!PONTS.some((q) => q.id === p.id)) PONTS.push(p); const x = p.x + a.ox, z = p.z + a.oz, plans = a.gen.statiquesDans(x - 30, z - 30, x + 30, z + 30).plans, P = plans.find((q) => q.genre === 'garage')!; expect(P, p.id).toBeTruthy();
    const H = halle(p)!; expect(H, p.id).toBeTruthy();
    for (const m of H.meubles) { const q = pontMonde(p, m.x, 1, m.z), o = P.objets.filter((e) => e.modele === m.modele).map((e) => Math.hypot(e.x - q[0] - a.ox, e.z - q[2] - a.oz)).sort((u, v) => u - v)[0]!; expect(o, `${p.id} ${m.what}`).toBeLessThan(0.3); expect(meubleVise(q)).toBe(m.what); }
    const plein = (q: number[]) => P.solides.some((s) => { const dx = q[0]! + a.ox - s.x, dz = q[2]! + a.oz - s.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return Math.abs(dx * c - dz * n) <= s.hx && Math.abs(dx * n + dz * c) <= s.hz && Math.abs(q[1]! - s.y) <= s.hy; });
    for (const quoi of ['annonces', 'dedans', 'carte'] as const) for (const du of [-0.5, 0, 0.5]) for (const dv of [-0.45, 0.45]) { const bout = (d: number) => { const m = surMur(p, H, quoi, d), w = MURS_HALLE[quoi]; return [m.p[0] + Math.cos(m.yaw) * du * w.w, m.p[1] + dv * w.t, m.p[2] - Math.sin(m.yaw) * du * w.w]; }; expect(plein(bout(-0.2)), `${p.id} ${quoi} : mur plein derrière`).toBe(true); for (const d of [0.05, 0.6, 1.2]) expect(plein(bout(d)), `${p.id} ${quoi} : rien à ${d} m devant`).toBe(false); }
  }
}, 60_000);
