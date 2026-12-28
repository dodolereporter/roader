/** Déformations de carrosserie : des cotes par défaut vers celles du plan. Les zones de cabine et les passages de roue restent rigides. */
import { defaultSpec, layoutOf, type Mark, type ModuleSpec, type Vec3 } from '@roader/content';
import { clamp, smooth, type Grp } from './geo.ts';

export type Fn = (x: number, y: number, z: number) => Vec3;
const D = defaultSpec('utilitaire'), DL = layoutOf(D), H0 = D.len / 2, F0 = DL.wheels[0]!.z, R0 = DL.wheels[2]!.z, BELT = 1.24, WR = 0.36;
export interface Forme { ext: Fn; /** rétroviseur central, rapproché du conducteur et du pare-brise */ rec: Fn; /** rétroviseurs latéraux, avancés dans le champ du conducteur */ lat: Fn; bord: Fn; siege: Fn; dz: number; sx: number }
export function formeVoiture(s: ModuleSpec): Forme {
  const L = layoutOf(s), h = s.len / 2, dz = h - H0, sx = s.wid / D.wid, sy = (s.hei - BELT) / (D.hei - BELT), rear = L.wheels[2]!.z, front = L.wheels[0]!.z, cab = H0 - 2.32;
  const from = [-H0 - 0.4, -H0, R0 - 0.5, R0 + 0.5, cab, H0 + 1], to = [-h - 0.4, -h, Math.max(-h + 0.04, rear - 0.5), rear + 0.5, cab + dz, h + 1], Z = (z: number) => { let i = 0; while (i < from.length - 2 && z > from[i + 1]!) i++; return to[i]! + (to[i + 1]! - to[i]!) * (z - from[i]!) / (from[i + 1]! - from[i]!); };
  const push = (s.fender - D.fender) * 0.95, bomb = s.roof - 0.5, nez = s.nose - 0.5, k = s.wheelR / WR;
  const ext: Fn = (x, y, z) => {
    let X = x * sx, Y = y < BELT ? y : BELT + (y - BELT) * sy, P = Z(z); const ax = Math.abs(x), sg = Math.sign(x);
    if (ax > 0.5) for (const [c, n] of [[F0, front], [R0, rear]] as const) {
      const d = Math.hypot(z - c, y - WR), out = smooth(0.5, 0.72, ax);
      if (d < 0.85) { const w = (1 - smooth(0.46, 0.84, d)) * out, e = (k - 1) * w; P += (z - c) * e; Y += (y - WR) * e + (s.wheelR - WR) * w; void n; }
      const g = smooth(0.80, 0.40, Math.abs(z - c)) * smooth(1.16, 0.80, y) * smooth(0.55, 0.80, ax); X += sg * push * g;
    }
    if (y > 1.77) { const t = clamp((y - 1.77) / 0.31), e = (ax / 0.8) ** 2.4; Y -= bomb * 0.34 * e * t * sy; Y -= bomb * 0.18 * smooth(-0.2, 0.8, z) * t * sy; Y -= bomb * 0.1 * smooth(-1.3, -2.05, z) * t * sy; }
    if (z > 1.0) { const q = smooth(1.0, 2.12, z); Y -= nez * 0.34 * q * smooth(0.72, 1.12, y); P -= nez * 0.44 * q * smooth(0.62, 1.12, y); X *= 1 - nez * 0.12 * q * smooth(1.2, 2.12, z); }
    return [X, Y, P];
  };
  const rec: Fn = (x, y, z) => { const k = smooth(0.26, 0.18, Math.abs(x)) * (1 - smooth(1.73, 1.8, y)); return ext(x - 0.11 * k, y - 0.045 * k, z + 0.14 * k); };
  const lat: Fn = (x, y, z) => { const k = smooth(0.84, 0.92, Math.abs(x)); return ext(x + Math.sign(x) * 0.075 * k, y, z + 0.075 * k); }; // un peu plus dehors et moins en avant : dégagé du montant de porte
  return { ext, rec, lat, dz, sx, bord: (x, y, z) => [x * sx, y, z + dz], siege: (x, y, z) => [x * sx, y, z + dz] };
}
/** Creux de tôle : seulement les panneaux tournés du bon côté, jamais la géométrie de collision. */
/** Rayon d'effet d'une marque : au-delà, aucun sommet ne bouge. */
export const rayon = (m: Mark) => 0.16 + m.force * 0.32;
/** Creuse sur place les sommets [i0, i1[ ; `off` ramène les coordonnées d'une pièce articulée à celles du véhicule. */
export function cabosser(pos: { [i: number]: number }, nor: { [i: number]: number }, i0: number, i1: number, off: Vec3, s: ModuleSpec, marks: readonly Mark[]) {
  const hw = s.wid / 2, hl = s.len / 2;
  for (const m of marks) {
    const lat = m.side === 'gauche' || m.side === 'droite', k = m.side === 'gauche' || m.side === 'arriere' ? -1 : 1, R = rayon(m), depth = 0.018 + m.force * 0.075, a = lat ? 0 : 2, b = lat ? 2 : 0, lim = (lat ? hw : hl) - 0.34;
    for (let i = i0 * 3; i < i1 * 3; i += 3) {
      if ((pos[i + a]! + off[a]!) * k < lim) continue; const du = (pos[i + b]! + off[b]! - m.at) / R, dv = (pos[i + 1]! + off[1] - m.y) / (R * 0.8), d = Math.hypot(du, dv); if (d >= 1) continue;
      const w = (1 - d * d) ** 2, pli = 0.72 + 0.28 * Math.sin(du * 7 + m.id) * Math.cos(dv * 5 + m.id * 2); pos[i + a] = pos[i + a]! - k * depth * w * pli;
      const t = depth / R * 4 * (1 - d * d) * pli, n: Vec3 = [nor[i]!, nor[i + 1]!, nor[i + 2]!]; n[b] = n[b]! - t * du; n[1] -= t * dv; const l = Math.hypot(...n) || 1; nor[i] = n[0] / l; nor[i + 1] = n[1] / l; nor[i + 2] = n[2] / l;
    }
  }
}
