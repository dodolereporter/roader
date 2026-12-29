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
  /** Vitesse stable à 20 m/s, mais le serveur corrige la position : l'image glisse d'un écart qui se résorbe, comme `Smooth`. */
  const corrige = (ips: number, ecart: number, chaque: number) => {
    const r = new Rig(), z: number[] = []; let d = 0, x = 0, n = 0;
    for (let t = 0; t < 12;) { const dt = (1 / ips) * (0.8 + 0.4 * Math.abs(Math.sin(n++ * 12.9))); t += dt; x += 20 * dt; if (Math.floor(t / chaque) !== Math.floor((t - dt) / chaque)) d += n % 2 ? ecart : -ecart; d *= Math.exp(-9 * dt); const q = r.tete(dt, 'a', { p: [0, 0, x + d], q: yawQuat(0) } as Pose, 'asphalte', true, [0, 0, 20]); if (t > 1) z.push(q[2]); }
    return Math.max(...z) - Math.min(...z);
  };
  it('n’avance ni ne recule quand le serveur corrige la position en roulant', () => { for (const ips of [15, 30, 60]) for (const chaque of [0.1, 0.5, 1.3]) expect(corrige(ips, 0.2, chaque), `${ips} images par seconde, toutes les ${chaque} s`).toBeLessThan(0.002); });
  it('ne balance pas pour un passage de rapport ou de petits coups de gaz', () => {
    const z = (pas: (t: number) => number) => { const r = new Rig(), o: number[] = []; let x = 0; for (let t = 0; t < 8; t += DT) { const v = pas(t); x += v * DT; o.push(r.tete(DT, 'a', { p: [0, 0, x], q: yawQuat(0) } as Pose, 'asphalte', true, [0, 0, v])[2]); } return o; };
    const gaz = z((t) => 15 + 0.4 * Math.sin(t * 4)); expect(Math.max(...gaz.map(Math.abs))).toBeLessThan(0.001);
    // accélération franche coupée 0,25 s toutes les deux secondes : la tête recule, sans revenir en avant à chaque rapport
    let v = 0; const f = z((t) => { v += (t % 2 < 0.25 ? 0 : 2.6) * DT; return v; }).slice(180); expect(Math.max(...f)).toBeLessThan(0.001); expect(Math.max(...f) - Math.min(...f)).toBeLessThan(0.012);
  });
  it('élargit la vue sans dépasser 4 degrés', () => { expect(Rig.large(50 / 3.6)).toBe(0); expect(Rig.large(100 / 3.6)).toBeGreaterThan(0.5); expect(Rig.large(90)).toBe(4); expect(Rig.large(-90)).toBe(4); });
});

describe('à pied, franchir un objet bas', () => {
  /** Hauteurs de l'œil, image par image, pour des pieds donnés. */
  const oeil = (ips: number, pieds: (t: number) => number, v = 2.7) => { const r = new Rig(), l: number[] = []; for (let t = 0; t < 2; t += 1 / ips) l.push(r.walk(1 / ips, 'sol', null, [0, pieds(t), v * t], 1.62, v, false).p[1]); return l; }, pas = (l: number[], ips: number) => Math.max(...l.slice(ips / 2).map((y, i, a) => (i ? Math.abs(y - a[i - 1]!) : 0)));
  it('l’œil monte et redescend en douceur, à toutes les cadences', () => { for (const ips of [30, 60, 144]) for (const h of [0.15, 0.25, 0.34]) { const l = oeil(ips, (t) => (t > 1 && t < 1.4 ? h : 0)); expect(pas(l, ips) * ips, `${ips} ${h}`).toBeLessThan(6.6); expect(l.at(-1)!, 'revenu à sa hauteur').toBeCloseTo(1.62, 1); } });
  it('une pente et un étage ne laissent aucun retard', () => { const l = oeil(60, (t) => t * 1.2); expect(l.at(-1)! - (2 - 1 / 60) * 1.2 - 1.62).toBeCloseTo(0, 1); const m = oeil(60, (t) => (t > 1 ? 3 : 0)); expect(m.at(-1)!).toBeCloseTo(4.62, 1); });
});
