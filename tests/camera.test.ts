import { describe, expect, it } from 'vitest';
import type { Pose, Vec3 } from '../packages/content/src/index.ts';
import { yawQuat } from '../packages/physics/src/index.ts';
import { Rig } from '../apps/client/src/game/camera.ts';

const DT = 1 / 60;
/** Fait rouler une pose et rend les décalages de la tête, image par image. */
const rouler = (duree: number, pas: (t: number) => { v: number; lacet: number }, o: { sol?: string; motion?: boolean; cap?: number } = {}) => {
  const r = new Rig(), p: Vec3 = [0, 0, 0], sortie: Vec3[] = []; let cap = o.cap ?? 0;
  for (let t = 0; t < duree; t += DT) { const q = pas(t); cap += q.lacet * DT; p[0] += Math.sin(cap) * q.v * DT; p[2] += Math.cos(cap) * q.v * DT; sortie.push(r.tete(DT, 'a', { p: [...p], q: yawQuat(cap) } as Pose, o.sol ?? 'asphalte', o.motion ?? true)); }
  return { r, p, sortie, fin: sortie.at(-1)! };
};

describe('tête du conducteur', () => {
  it('recule en accélérant et part en avant au freinage, quel que soit le cap', () => {
    for (const cap of [0, 1.3, 2.9, -2]) {
      expect(rouler(3, (t) => ({ v: 3 * t, lacet: 0 }), { cap }).fin[2]).toBeLessThan(-0.015);
      expect(rouler(3, (t) => ({ v: 25 - 6 * t, lacet: 0 }), { cap }).fin[2]).toBeGreaterThan(0.03);
    }
  });
  it('part vers l’extérieur du virage', () => { const d = rouler(3, () => ({ v: 15, lacet: 0.3 })).fin[0], g = rouler(3, () => ({ v: 15, lacet: -0.3 })).fin[0]; expect(d).toBeLessThan(-0.01); expect(g).toBeGreaterThan(0.01); });
  it('reste immobile à vitesse constante et à l’arrêt', () => { expect(Math.hypot(...rouler(4, () => ({ v: 0, lacet: 0 }), { sol: 'gravier' }).fin)).toBe(0); expect(Math.abs(rouler(4, () => ({ v: 20, lacet: 0 })).fin[2])).toBeLessThan(1e-4); });
  it('tremble plus sur la terre que sur la route, de moins d’un centimètre', () => {
    const amp = (sol: string) => Math.max(...rouler(3, () => ({ v: 15, lacet: 0 }), { sol }).sortie.map((x) => Math.abs(x[1])));
    expect(amp('gravier')).toBeGreaterThan(3 * amp('asphalte')); expect(amp('terre')).toBeLessThan(0.01);
  });
  it('se coupe avec « Mouvement réduit »', () => { for (const x of rouler(2, (t) => ({ v: 25 - 10 * t, lacet: 0.4 }), { motion: false, sol: 'gravier' }).sortie) expect(x).toEqual([0, 0, 0]); });
  it('n’envoie pas la tête au plafond après une téléportation ou un changement de véhicule', () => {
    const { r, p } = rouler(2, () => ({ v: 20, lacet: 0 })); const loin = r.tete(DT, 'a', { p: [p[0] + 5000, 0, p[2]], q: yawQuat(0) } as Pose, 'asphalte', true); expect(loin).toEqual([0, 0, 0]);
    for (let i = 0; i < 30; i++) expect(Math.hypot(...r.tete(DT, 'a', { p: [p[0] + 5000, 0, p[2]], q: yawQuat(0) } as Pose, 'asphalte', true))).toBeLessThan(0.05);
  });
  it('ne sort la tête que par la vitre ouverte de son côté', () => {
    expect(Rig.dehors(-1.7, -0.4, 1)).toBe(1); expect(Rig.dehors(-1.7, -0.4, 0)).toBe(0); expect(Rig.dehors(1.7, -0.4, 1)).toBe(0); expect(Rig.dehors(-0.9, -0.4, 1)).toBe(0); expect(Rig.dehors(1.7, 0.4, 1)).toBe(1);
  });
  it('élargit la vue sans dépasser 4 degrés', () => { expect(Rig.large(50 / 3.6)).toBe(0); expect(Rig.large(100 / 3.6)).toBeGreaterThan(0.5); expect(Rig.large(90)).toBe(4); expect(Rig.large(-90)).toBe(4); });
});
