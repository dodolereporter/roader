/** Cafés, épiceries, postes et chapelles : on y entre à pied, depuis la rue, sans sauter. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { Sim, WalkerCtl, type WalkState } from '@roader/physics';
import { actif } from '@roader/world';
import type { Piece } from '../packages/world/src/habillage.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import { banc, type Banc } from './serveur.outils.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';

let b: Banc; beforeAll(async () => { b = await banc(2587); }, 60_000); afterAll(() => b.fermer());
/** Pièces ouvertes autour du départ, telles que l'habillage les meuble. */
function pieces(): Piece[] {
  const m = actif!.gen as MondeGen, S = habillageDe(m) as unknown as { canton(i: number, j: number): { id: string }[]; pieces(id: string): Piece[] }, o: Piece[] = [];
  for (let i = 99; i < 109; i++) for (let j = -61; j < -51; j++) for (const e of S.canton(i, j)) if (/^(rue|salle):/.test(e.id)) o.push(...S.pieces(e.id)); return o;
}
describe('les lieux visitables', () => {
  it('on entre à pied dans chaque boutique', () => {
    const A = actif!, P = pieces().filter((p) => p.usage !== 'chapelle'); expect(P.length).toBeGreaterThan(5); const rates: string[] = [];
    for (const p of P) {
      const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), en = (u: number, v: number) => [p.x - A.ox + cs * u + sn * v, p.z - A.oz - sn * u + cs * v] as const, [x, z] = en(p.porteU, -p.d / 2 - 2.6);
      const s = new Sim(); s.focus([[x, z]], 60, 99); s.step(() => ({ throttle: 0, brake: 0, steer: 0, hand: false })); const w = new WalkerCtl(s), y = Math.max(A.surfaceY(x, z), p.y - 1.3) + 0.06, e: WalkState = { p: [x, y, z] as Vec3, vy: 0, ground: true, aboard: null, crouch: false } as WalkState;
      for (let k = 0; k < 150; k++) w.step(e, { fwd: 1, side: 0, yaw: p.yaw, run: false, jump: false, crouch: false } as never, [], () => undefined, () => []);
      const v = (e.p[0] - x) * sn + (e.p[2] - z) * cs - 2.6; if (v < 0.6) rates.push(`${p.usage} ${p.x.toFixed(0)},${p.z.toFixed(0)} arrêt à ${v.toFixed(2)} m, seuil ${(p.y - A.surfaceY(...en(p.porteU, -p.d / 2 - 1.2))).toFixed(2)} m, pieds ${(e.p[1] - p.y).toFixed(2)}`); w.free();
    }
    expect(rates).toEqual([]);
  }, 170_000);
  it('on remonte l’allée de chaque chapelle, du vestibule à l’autel', () => {
    const A = actif!, P = pieces().filter((p) => p.usage === 'chapelle'); expect(P.length).toBeGreaterThan(1); const rates: string[] = [];
    for (const p of P) { const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), v0 = -p.d / 2 - 2.6, x = p.x - A.ox + sn * v0, z = p.z - A.oz + cs * v0, s = new Sim(); s.focus([[x, z]], 60, 99); s.step(() => ({ throttle: 0, brake: 0, steer: 0, hand: false })); const w = new WalkerCtl(s), e = { p: [x, p.y + 0.06, z] as Vec3, vy: 0, ground: true, aboard: null, crouch: false } as WalkState;
      for (let k = 0; k < 240; k++) w.step(e, { fwd: 1, side: 0, yaw: p.yaw, run: false, jump: false, crouch: false } as never, [], () => undefined, () => []);
      const v = (e.p[0] - x) * sn + (e.p[2] - z) * cs; if (v < p.d * 0.5) rates.push(`${p.x.toFixed(0)},${p.z.toFixed(0)} arrêt après ${v.toFixed(2)} m, pieds ${(e.p[1] - p.y).toFixed(2)}`); w.free(); }
    expect(rates).toEqual([]);
  }, 100_000);
});
