/** Rangement dans les meubles : combien de places, quel poids, quelle taille. Un objet rangé garde son identité, son meuble est cité dans `loc`. */
import { CATALOGUE, type CatalogueDef } from './catalogue.ts';
import { estFixe, itemDef, itemSize, type ItemEnt, type ItemKey, type Vec3 } from './index.ts';

export interface Range { /** poids total accepté */ kg: number; /** taille d'une place : largeur, hauteur, profondeur */ dim: Vec3; /** dessous de chaque place, dans le repère du meuble : au centre, posé au sol, façade vers z positif */ places: Vec3[]; /** tiroir qui emporte la place, ou null */ parties?: (string | null)[]; /** contenu jamais montré */ cache?: true }
/** Places mesurées dans les modèles (assets/blender/catalogue/rangement.py) ; celles du catalogue arrivent avec ses fiches. Celles du placard évitent la vaisselle figée dans son modèle ouvert. */
export const RANGEMENTS: Partial<Record<ItemKey, Range>> = {
  ...Object.fromEntries(Object.entries(CATALOGUE as Record<string, CatalogueDef>).flatMap(([k, d]) => (d.range ? [[k, d.range]] : []))),
  /* sac à dos : douze petites places, son contenu ne se voit pas */ sac_dos: { kg: 15, dim: [0.3, 0.3, 0.22], places: Array.from({ length: 12 }, (_, k): Vec3 => [((k % 2) - 0.5) * 0.12, 0.08 + (k >> 1) * 0.08, 0]), cache: true },
  placard: { kg: 40, dim: [0.3, 0.28, 0.31], places: [[-0.175, 0.08, -0.015], [0.155, 0.08, -0.015], [0.105, 1.217, -0.025]] },
};
export const rangeDe = (k: ItemKey): Range | null => RANGEMENTS[k] ?? null;
/** Ce que contient un meuble, dans l'ordre des places. */
export const dedans = (tous: Iterable<ItemEnt>, meuble: string): ItemEnt[] => { const l: ItemEnt[] = []; for (const i of tous) if (i.loc.at === 'meuble' && i.loc.meuble === meuble) l.push(i); return l.sort((a, b) => (a.loc as { rang: number }).rang - (b.loc as { rang: number }).rang); };
/** Façon de coucher l'objet pour qu'il tienne dans une place : axes [largeur, hauteur, profondeur] de l'objet, ou null. */
export function calage(i: Pick<ItemEnt, 'def' | 'state'>, dim: Vec3): [number, number, number] | null {
  const s = itemSize({ def: i.def, state: { ...i.state, open: false } }); for (const o of [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0], [1, 0, 2], [2, 0, 1]] as [number, number, number][]) if (o.every((k, n) => s[k]! <= dim[n]! + 0.005)) return o; return null;
}
/** Première place libre, ou la raison du refus. `contenu` : ce que le meuble porte déjà. */
export function placeLibre(meuble: ItemEnt, i: ItemEnt, contenu: ItemEnt[]): { rang: number } | { non: string } {
  const r = rangeDe(meuble.def), d = itemDef(i.def), nom = itemDef(meuble.def).label; if (!r) return { non: `${nom} ne range rien` };
  if (estFixe(i.def)) return { non: `${d.label} : scellé au sol` };
  if (i.def === 'demibatterie') return { non: 'Le fret du bac voyage par la route' }; if (i.id === meuble.id || rangeDe(i.def)) return { non: 'Un contenant ne se range pas dans un autre' };
  if (!calage(i, r.dim)) return { non: `${d.label} : trop grand pour ce meuble` };
  const autres = contenu.filter((q) => q.id !== i.id), kg = autres.reduce((a, q) => a + itemDef(q.def).mass, 0); if (kg + d.mass > r.kg + 0.001) return { non: `Trop lourd : ce meuble porte ${r.kg} kg au plus` };
  const pris = new Set(autres.map((q) => (q.loc as { rang: number }).rang)), rang = r.places.findIndex((_, k) => !pris.has(k)); return rang < 0 ? { non: 'Toutes les places sont prises' } : { rang };
}
