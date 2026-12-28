/**
 * Ce que vend chaque magasin. Reste sur le serveur : l'écran ne dit jamais ce que vendent les autres villages.
 * Le rayon est le même pour tous ; le stock est par joueur. Une part ne bouge jamais, l'identité du village, l'autre tourne.
 */
import { suiteButin } from '@roader/content';
import { REGISTRE, type Acquis, type FamilleAcquis } from '../../../packages/content/src/acquis.ts';
import { RAYON } from '../../../packages/content/src/raretes.ts';
import { choisir, gout } from './acquis-lieux.ts';
import type { GenreVillage } from './habits-lieux.ts';

export interface Boutique { id: string; sorte: 'auto' | 'habits'; village: string; biome: string; activite: GenreVillage }
export interface Article { cle: string; prix: number }
/** Durée d'une rotation ; chaque magasin a son heure, jamais toute la carte à la fois. */
export const ROTATION = 3 * 24 * 3_600_000;
const HABITS: readonly FamilleAcquis[] = ['habit', 'tissu'];
const VENDUS = { habits: [] as Acquis[], auto: [] as Acquis[] }; for (const q of REGISTRE.values()) if (q.prix !== null) VENDUS[HABITS.includes(q.famille) ? 'habits' : 'auto'].push(q);
/** De quoi se vêtir partout, et de quoi entretenir un véhicule. */
const FOND = { habits: ['habit:tshirt_cintre', 'habit:jean_droit', 'habit:bonnet', 'habit:chaussettes_hautes'], auto: ['teinte:vert_sapin', 'teinte:blanc_casse', 'teinte:noir_goudron', 'teinte:orange_route', 'roue:route', 'carrosserie:avant:tole', 'carrosserie:arriere:tole', 'carrosserie:phares:rond'] };
/** Au rayon auto, chaque famille compte : sans cela, les plus nombreuses prendraient toute la place. */
const parFamille = new Map<string, number>(); for (const q of VENDUS.auto) parFamille.set(q.famille, (parFamille.get(q.famille) ?? 0) + 1);
/** Articles de chaque rareté : ils se partagent ses places. */
const effectif = new Map<string, number>(); for (const g of ['habits', 'auto'] as const) for (const q of VENDUS[g]) effectif.set(g + q.rarete, (effectif.get(g + q.rarete) ?? 0) + 1);
export const tourDe = (m: Pick<Boutique, 'id'>, t: number) => Math.floor(t / ROTATION + suiteButin(`heure|${m.id}`)());
export function rayonDe(m: Boutique, t: number): Article[] {
  const h = suiteButin(`rayon|${m.id}`), l = VENDUS[m.sorte], habits = m.sorte === 'habits', n = habits ? 14 + Math.floor(h() * 7) : 16 + Math.floor(h() * 9), fond = l.filter((q) => FOND[m.sorte].includes(q.cle)), pris = new Set(fond);
  const poids = (q: Acquis) => (pris.has(q) ? 0 : RAYON[q.rarete] / effectif.get(m.sorte + q.rarete)! * (habits ? gout(q.cle, m.biome, m.village, m.activite) * (q.famille === 'tissu' ? 0.7 : 1) : (suiteButin(`mode|${m.village}|${q.cle}`)() < 0.34 ? 2 : 0.8) / Math.sqrt(parFamille.get(q.famille)!)));
  // la part stable : la moitié des habits en plus du fond ; au rayon auto, six sur dix, fond compris
  for (const q of choisir(l, poids, h, habits ? Math.round(n / 2) : Math.max(0, Math.round(n * 0.6) - fond.length))) pris.add(q);
  for (const q of choisir(l, poids, suiteButin(`rayon|${m.id}|${tourDe(m, t)}`), n - pris.size)) pris.add(q);
  return [...pris].map((q) => ({ cle: q.cle, prix: q.prix! }));
}
