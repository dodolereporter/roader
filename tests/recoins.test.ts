/** Accueils, bureaux, chambres, abris et hangars : garnis, différents selon le pays, et toujours traversables, d'une porte à l'autre. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { Sim, WalkerCtl, type WalkState } from '@roader/physics';
import { actif } from '@roader/world';
import { croise, emprise, FICHES_DECOR } from '../packages/world/src/habillage.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import { ABRIS, planAire } from '../packages/world/src/gen/index.ts';
import { detailsAbri, garnirRecoin, passages, type Recoin } from '../packages/world/src/recoins.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, type Banc } from './serveur.outils.ts';

let b: Banc, R: { id: string; P: Recoin }[] = [];
beforeAll(async () => {
  b = await banc(2591); const S = habillageDe(actif!.gen as MondeGen) as unknown as { canton(i: number, j: number): { id: string }[]; recoins: Map<string, Recoin> };
  for (let i = 99; i < 108; i++) for (let j = -61; j < -52; j++) for (const e of S.canton(i, j)) if (e.id.startsWith('coin:')) R.push({ id: e.id, P: S.recoins.get(e.id)! });
}, 240_000); afterAll(() => b.fermer());
describe('les petits intérieurs', () => {
  it('sont garnis, sans rien changer d’un appel à l’autre', () => {
    expect(R.length).toBeGreaterThan(15); for (const { id, P } of R) { const a = garnirRecoin(id, P); expect(a.objets.length, id).toBeGreaterThan(3); expect(garnirRecoin(id, P)).toEqual(a); } });
  it('ne coupent jamais un passage et ne posent rien dans un meuble ou une cloison', () => {
    for (const { id, P } of R) { const s = garnirRecoin(id, P).objets.filter((o) => o.solide).map((o) => emprise(o)!), large = passages(P, [], 0.42).relie; expect(passages(P, s, large ? 0.42 : 0.3).relie, id).toBe(true); for (const e of s) for (const q of P.pleins) expect(croise(e, q, -0.05), id).toBe(false); } });
  it('changent avec le pays et avec leur tenancier', () => {
    const l = R.filter((e) => e.P.usage === 'accueil' || e.P.usage === 'bureau').map((e) => garnirRecoin(e.id, e.P).objets.map((o) => o.cle).sort().join()); expect(new Set(l).size).toBeGreaterThan(l.length * 0.7); });
  it('ne montrent le détective que dans le froid, et rarement', () => {
    const base = R.find((e) => e.P.usage === 'bureau')!.P; let froid = 0, doux = 0; for (let g = 0; g < 300; g++) { const v = (neige: number, biome: Recoin['biome']) => (garnirRecoin('x', { ...base, graine: g * 7919, neige, biome }).objets.some((o) => o.cle === 'etui_violon') ? 1 : 0); froid += v(0.8, 'haute'); doux += v(0, 'plaine'); } expect(doux).toBe(0); expect(froid).toBeGreaterThan(10); expect(froid).toBeLessThan(90); }, 60_000);
  it('on y entre à pied', () => {
    const A = actif!, rates: string[] = []; for (const { P, id } of R.filter((e) => e.P.usage !== 'grange').slice(0, 24)) { const e0 = P.portes[0]!, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw), en = (x: number, z: number) => [P.x - A.ox - cs * x - sn * z, P.z - A.oz + sn * x - cs * z] as const, [x, z] = en(e0.x, e0.z + 1.9);
      const s = new Sim(); s.focus([[x, z]], 60, 99); s.step(() => ({ throttle: 0, brake: 0, steer: 0, hand: false })); const w = new WalkerCtl(s), e = { p: [x, Math.max(A.surfaceY(x, z), P.y - 1.3) + 0.06, z] as Vec3, vy: 0, ground: true, aboard: null, crouch: false } as WalkState;
      for (let k = 0; k < 130; k++) w.step(e, { fwd: 1, side: 0, yaw: P.yaw, run: false, jump: false, crouch: false } as never, [], () => undefined, () => []); const v = (e.p[0] - x) * sn + (e.p[2] - z) * cs - 1.9; if (v < 0.6) rates.push(`${id} ${P.usage} arrêt à ${v.toFixed(2)} m`); w.free(); } expect(rates).toEqual([]); }, 170_000);
  it('chaque abri d’aire reçoit ses petits objets, le détective seulement dans la neige', () => {
    const m = actif!.gen as MondeGen, p = planAire(m.atlas, 103, -56); for (const abri of ABRIS) { let n = 0, holm = 0; for (let g = 1; g < 40; g++) { const q = { ...p, abri, graine: g * 7919 }; for (const e of detailsAbri(q, 0, false)) { n++; expect(FICHES_DECOR[e.cle], e.cle).toBeDefined(); expect(e.cle).not.toBe('etui_violon'); expect(Math.abs(e.u) < 32 && Math.abs(e.v) < 45, `${abri} ${e.cle} ${e.u} ${e.v}`).toBe(true); } holm += detailsAbri(q, 0.8, false).filter((e) => e.cle === 'etui_violon').length; } expect(n, abri).toBeGreaterThan(35); expect(holm, abri).toBeLessThan(20); } });
});
