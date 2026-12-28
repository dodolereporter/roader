/** Où poser les mains sur un objet porté à deux mains : points de prise du manifeste, sinon les flancs réels du modèle. */
import { itemDef, seBoit, type ItemKey, type Vec3 } from '@roader/content';

export interface Prises { /** paume gauche, du point de vue du porteur, dans le repère du modèle */ g: Vec3; d: Vec3 }
/** Une boisson, une torche ou une clé se tiennent d'une main ; le reste en demande deux. */
export function deuxMains(def: ItemKey): boolean { const s = [...itemDef(def).size].sort((a, b) => b - a); return s[0]! > 0.22 && !seBoit(def) && !(s[0]! < 0.5 && s[1]! < 0.1); }
interface Maille { pos: ArrayLike<number>; idx: ArrayLike<number> }

/** Traversée du modèle par la droite parallèle à l'axe des x, à cette hauteur et cette profondeur : premier et dernier points touchés. */
function traverser(l: Maille[], y: number, z: number): [number, number] | null {
  let a = Infinity, b = -Infinity;
  for (const { pos, idx } of l) for (let i = 0; i < idx.length; i += 3) {
    const p = idx[i]! * 3, q = idx[i + 1]! * 3, r = idx[i + 2]! * 3, y0 = pos[p + 1]! - y, z0 = pos[p + 2]! - z, y1 = pos[q + 1]! - y, z1 = pos[q + 2]! - z, y2 = pos[r + 1]! - y, z2 = pos[r + 2]! - z;
    if ((y0 > 0 && y1 > 0 && y2 > 0) || (y0 < 0 && y1 < 0 && y2 < 0) || (z0 > 0 && z1 > 0 && z2 > 0) || (z0 < 0 && z1 < 0 && z2 < 0)) continue;
    const u = y1 * z2 - y2 * z1, v = y2 * z0 - y0 * z2, w = y0 * z1 - y1 * z0; if ((u < 0 || v < 0 || w < 0) && (u > 0 || v > 0 || w > 0)) continue; const s = u + v + w; if (Math.abs(s) < 1e-12) continue;
    const x = (u * pos[p]! + v * pos[q]! + w * pos[r]!) / s; if (x < a) a = x; if (x > b) b = x;
  }
  return b > a ? [a, b] : null;
}
/** Le porteur voit l'arrière du modèle tourné d'un demi-tour : sa gauche est du côté des x positifs. */
export const boite = (s: Vec3): Prises => ({ g: [s[0] / 2, s[1] * 0.42, 0], d: [-s[0] / 2, s[1] * 0.42, 0] });
/** Flancs du modèle : la hauteur où l'objet est large et proche de 42 %, sans quoi les mains se posent sur du vide. */
export function flancs(l: Maille[], s: Vec3): Prises {
  let m: Prises | null = null, n = -Infinity;
  for (const z of [0, -0.18, 0.18]) for (const f of [0.42, 0.32, 0.52, 0.22, 0.62, 0.12, 0.75, 0.9]) {
    const t = traverser(l, s[1] * f, s[2] * z); if (!t) continue; const note = (t[1] - t[0]) / s[0] - Math.abs(f - 0.42) * 0.6 - Math.abs(z) * 0.5 - (Math.abs(t[0] + t[1]) / s[0]) * 0.5; if (note > n) { n = note; m = { g: [t[1], s[1] * f, s[2] * z], d: [t[0], s[1] * f, s[2] * z] }; }
  }
  return m ?? boite(s);
}

/** Panneaux plats : on les tient par les deux bords, sinon les mains traversent la face. */
export const PAR_LES_BORDS: ReadonlySet<string> = new Set(['carte_murale', 'bavettes', 'paravent_pliant', 'assiette_peinte', 'table_rabattable', 'panneau_outils', 'rideaux', 'frange_cabine', 'auvent', 'tapis_exterieur', 'volant_ancien', 'calandre', 'planche_roulettes']);
