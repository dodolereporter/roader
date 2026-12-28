/** Trente joueurs qui passent partout pendant des jours : mêmes trajets pour les essais des trouvailles et des gisements. */
import { rng } from '../packages/world/src/noise.ts';
/** Un passage : qui, quand (heures depuis le début), où (rang du lieu visité). */
export interface Passage { j: number; h: number; lieu: number }
/** Chacun joue une à quatre heures par jour, surtout le soir, et change de lieu toutes les quatre minutes. Les premiers lieux de la liste, près du départ, reçoivent la moitié des visites. */
export function passages(joueurs: number, jours: number, lieux: number, graine = 11): Passage[] {
  const r = rng(graine), o: Passage[] = []; for (let j = 0; j < joueurs; j++) for (let d = 0; d < jours; d++) { const debut = d * 24 + (r() < 0.7 ? 17 + r() * 5 : r() * 24), fin = debut + 1 + r() * 3; let l = Math.floor(r() * lieux); for (let h = debut; h < fin; h += 4 / 60) { l = r() < 0.5 ? Math.floor(r() * Math.min(lieux, 12)) : (l + 1) % lieux; o.push({ j, h, lieu: l }); } }
  return o.sort((a, b) => a.h - b.h);
}
