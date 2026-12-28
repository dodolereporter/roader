/** Aires de repos du continent : elles ne doivent pas se ressembler, et un convoi doit toujours y entrer et en sortir. */
import { describe, expect, it } from 'vitest';
import { ABRIS, batirAire, MondeGen, planAire, PLANS_AIRE, revetAire, solAire, type PlanAire, type SiteADecorer } from '../packages/world/src/gen/index.ts';
import { MondeHabille } from '../packages/world/src/habillage.monde.ts';
import { empreinteLieu, ressemblance, type Empreinte } from '../packages/world/src/habillage.ressemblance.ts';
import { boitesHabillage, ecart, emprise } from '../packages/world/src/habillage.ts';

interface Aire { i: number; j: number; s: SiteADecorer; p: PlanAire; e: Empreinte }
const mondes = new Map<number, { m: MondeGen; S: MondeHabille; L: Aire[] }>();
/** Toutes les aires d'un carré de cantons autour d'un bourg, pour une graine. */
function region(g: number, R = 4) {
  let o = mondes.get(g); if (o) return o; const m = new MondeGen({ graine: g }), S = new MondeHabille(m), c = m.arriveesPossibles()[0]!, L: Aire[] = [];
  for (let j = c.j - R; j <= c.j + R; j++) for (let i = c.i - R; i <= c.i + R; i++) { const s = m.sites(i, j).find((e) => e.role === 'aire'); if (!s) continue; S.autour(s.emprise.x, s.emprise.z, 150); L.push({ i, j, s, p: planAire(m.atlas, i, j), e: empreinteLieu(m, s, S.lieu(s.id)) }); }
  mondes.set(g, o = { m, S, L }); return o;
}
const GRAINES = [11, 5, 77], loin = (a: Aire, b: Aire) => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j));
describe('variété des aires', () => {
  it('deux cantons qui se touchent ne partagent ni plan, ni abri, ni palette', () => {
    for (const g of GRAINES) { const { m } = region(g), c = m.arriveesPossibles()[0]!; let n = 0; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const vit = (a: number, b: number) => m.atlas.rang(c.i + a, c.j + b) !== 'aucun'; if (!vit(i, j)) continue; const p = planAire(m.atlas, c.i + i, c.j + j); for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) { if (!vit(i + a, j + b)) continue; n++; const q = planAire(m.atlas, c.i + i + a, c.j + j + b); expect(p.cle, `graine ${g}, plan ${i},${j}`).not.toBe(q.cle); expect(p.abri, `graine ${g}, abri ${i},${j}`).not.toBe(q.abri); expect(p.palette.cle, `graine ${g}, palette ${i},${j}`).not.toBe(q.palette.cle); } } expect(n).toBeGreaterThan(40); }
  }, 240000);
  it('les aires voisines ne se ressemblent pas', () => {
    for (const g of GRAINES) { const { L } = region(g), v: number[] = []; for (const a of L) for (const b of L) { const d = loin(a, b); if (a === b || d > 2 || a.i > b.i || (a.i === b.i && a.j > b.j)) continue; const r = ressemblance(a.e, b.e); v.push(r.total); expect(r.total, `graine ${g} : ${a.p.cle} (${a.i},${a.j}) et ${b.p.cle} (${b.i},${b.j}) ${JSON.stringify(r)}`).toBeLessThan(0.7); } v.sort((a, b) => a - b); expect(v.length, `graine ${g}`).toBeGreaterThan(5); expect(v[v.length >> 1]!, `médiane, graine ${g}`).toBeLessThan(0.5); }
  }, 240000);
  it('la mesure reconnaît un même plan : elle échouerait si toutes les aires en partageaient un', () => {
    const tous = GRAINES.flatMap((g) => region(g).L), meme: number[] = []; for (const a of tous) { expect(ressemblance(a.e, a.e).total).toBeGreaterThan(0.99); for (const b of tous) if (a !== b && a.p.cle === b.p.cle) meme.push(ressemblance(a.e, b.e).total); } meme.sort((a, b) => a - b); expect(meme.length).toBeGreaterThan(4); expect(meme[meme.length >> 1]!).toBeGreaterThan(0.6);
  }, 240000);
  it('chaque aire garde ses places, son repère et un plan parmi au moins douze', () => {
    expect(PLANS_AIRE.length).toBeGreaterThanOrEqual(12); expect(ABRIS.length).toBeGreaterThanOrEqual(9); const vus = new Set<string>();
    for (const g of GRAINES) { const { m, L } = region(g); for (const a of L) { vus.add(a.p.cle); const nom = `graine ${g} ${a.p.cle} ${a.i},${a.j}`; expect(a.s.places.filter((p) => p.long >= 35).length, nom).toBe(3); expect(a.s.places.filter((p) => p.long < 10).length, nom).toBeGreaterThanOrEqual(4); expect(m.decor(a.i, a.j).reperes.some((r) => r.id === `repere:${a.s.id}`), nom).toBe(true); } } expect(vus.size).toBeGreaterThanOrEqual(9);
  }, 240000);
});
describe('usage des aires', () => {
  it('rien de solide sur les chaussées ni sur les places, et un convoi peut tourner', () => {
    for (const g of GRAINES) { const { m, S, L } = region(g); for (const a of L) { const { x, z } = a.s.emprise, h = S.lieu(a.s.id)!, nom = `graine ${g} ${a.p.cle} ${a.i},${a.j}`; expect(h.manoeuvre.disque, nom).not.toBeNull();
      const pts = m.routesDans(x - 60, z - 60, x + 60, z + 60).flatMap((r) => r.samples.filter((q) => !q.tunnel && Math.abs(q.x - x) < 60 && Math.abs(q.z - z) < 60).map((q) => ({ q, d: r.half + 0.6 }))), bati = m.statiquesDans(x - 42, z - 42, x + 42, z + 42).boxes.filter((b) => !b.ghost && b.y - b.hy < a.s.emprise.y + 3.8 && (b.x - x) * (b.x - x) + (b.z - z) * (b.z - z) < 1600).map((b) => ({ x: b.x, z: b.z, fx: Math.sin(b.yaw), fz: Math.cos(b.yaw), hx: b.hx, hz: b.hz, quoi: b.mat as string }));
      const objets = h.objets.filter((o) => o.solide).map((o) => ({ ...emprise(o)!, quoi: o.cle })); expect(boitesHabillage(h).length).toBe(objets.length);
      for (const b of [...bati, ...objets]) { for (const { q, d } of pts) expect(ecart(b, q.x, q.z), `${nom} ${b.quoi} sur la chaussée`).toBeGreaterThan(d); for (const p of a.s.places) expect(ecart(b, p.x, p.z), `${nom} ${b.quoi} sur ${p.id}`).toBeGreaterThan(0.9); } } }
  }, 240000);
  it('le relief d’un plan reste doux et nul là où passent les convois', () => {
    const { L } = region(11), P = new Map(GRAINES.flatMap((g) => region(g).L).map((a) => [a.p.cle, a.p])); void L; for (const p of P.values()) for (let u = -44; u <= 44; u += 2) for (let v = -44; v <= 44; v += 2) { const h = solAire(p, u, v); if (v <= 4 || u * u + v * v >= 1600) expect(h).toBe(0); const e = 0.5, gx = (solAire(p, u + e, v) - solAire(p, u - e, v)) / (2 * e), gz = (solAire(p, u, v + e) - solAire(p, u, v - e)) / (2 * e); expect(Math.sqrt(gx * gx + gz * gz), `${p.cle} en ${u},${v}`).toBeLessThan(0.36); expect(Math.abs(revetAire(p, u, v))).toBeLessThanOrEqual(1); }
  });
  it('mêmes objets à chaque calcul', () => { const { L } = region(11); for (const a of L.slice(0, 6)) expect(batirAire(a.p, null)).toEqual(batirAire(a.p, null)); });
});
