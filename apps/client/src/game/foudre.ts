/** Où et quand la foudre tombe. Tout se déduit de l'horloge du serveur : chacun voit le même éclair au même endroit, sans un message de plus. */
import { hash2 } from '@roader/world';

export interface Eclair { /** numéro unique */ n: string; /** instant, en secondes du serveur */ t: number; /** lieu, dans le repère absolu du continent */ x: number; z: number; /** 0,5 à 1 */ force: number }
/** Un tirage par case et par tranche de temps. */
export const TRANCHE = 6, CASE = 6000, DUREE = 0.55;
/** L'averse ne devient un orage que forte. */
export const orageDe = (pluie: number) => Math.max(0, Math.min(0.9, pluie * 2 - 1.1));
/** Éclairs possibles autour d'un lieu pendant une tranche, avec le seuil d'orage au-delà duquel chacun a lieu. */
export function tirages(tranche: number, x: number, z: number): (Eclair & { seuil: number })[] {
  const r: (Eclair & { seuil: number })[] = [], ci = Math.floor(x / CASE), cj = Math.floor(z / CASE);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    const h = (k: number) => hash2(i, j, tranche * 8 + k), seuil = h(0) / 0.13; if (seuil > 0.9) continue;
    r.push({ n: `${tranche}:${i}:${j}`, seuil, t: tranche * TRANCHE + h(1) * (TRANCHE - DUREE), x: (i + h(2)) * CASE, z: (j + h(3)) * CASE, force: 0.5 + h(4) * 0.5 });
  }
  return r;
}
/** Lueur d'un éclair, 0 à 1, selon le temps écoulé : un coup, puis un second plus faible. Deux battements seulement, pour ménager les yeux. */
export const lueur = (dt: number) => dt < 0 || dt > DUREE ? 0 : dt < 0.13 ? Math.exp(-dt / 0.07) : 0.7 * Math.exp(-(dt - 0.13) / 0.13);
/** Part de cette lueur qui parvient à `d` mètres. */
export const portee = (d: number) => 1 / (1 + Math.pow(d / 1800, 1.5));
