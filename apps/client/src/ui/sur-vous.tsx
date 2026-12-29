/** « Sur vous » : les poches, le sac porté et son contenu, et les gestes pour y mettre un objet. */
import type { Act } from '@roader/protocol';
import { dedans, enPoche, estFixe, estSac, itemDef, deplie, placeSurSoi, POCHES, rangeDe, type ItemEnt, type ItemLoc } from '@roader/content';
import type { Contenant } from './casiers.tsx';

export type Geste = { nom: string; non: string | null; faire: Act; dit: string };
export const RIEN_SUR_VOUS = ['Rien sur vous.', 'Quatre poches pour les petits objets. Un sac à dos, à trouver ou à fabriquer à l’établi, en porte douze de plus.'];
/** Garder un objet sur soi : une poche, le sac, ou le sac lui-même sur le dos ; null : sans objet. `loin` : pourquoi il est hors de main. */
export function gesteSurSoi(q: ItemEnt, x: { items: ItemEnt[]; moi: string | undefined; porte: ItemLoc['at']; sac: ItemEnt | null; assis: boolean; loin: string | null }): Geste | null {
  if (!x.moi || x.porte === 'poche' || x.porte === 'dos' || estFixe(q.def) || q.fret || q.def === 'demibatterie') return null;
  if (estSac(q.def)) return { nom: 'Mettre sur le dos', non: x.sac ? 'Vous portez déjà un sac' : x.assis ? 'Levez-vous d’abord' : x.loin, faire: { k: 'porter', item: q.id }, dit: 'Sac sur le dos.' };
  if (rangeDe(q.def)) return null; const p = placeSurSoi(x.items, x.moi, q);
  return { nom: 'at' in p && p.at === 'poche' ? 'Dans une poche' : 'Dans le sac', non: x.loin ?? (q.loc.at !== 'main' && deplie(q) ? 'Repliez-le d’abord' : 'non' in p ? p.non : null), faire: { k: 'empocher', item: q.id }, dit: `${q.nom ?? itemDef(q.def).label} : sur vous.` };
}
export function groupesSurVous(items: ItemEnt[], moi: string | undefined, sac: ItemEnt | null, meuble: (m: ItemEnt, nom?: string) => Contenant): Contenant[] {
  const p = moi ? enPoche(items, moi) : []; if (!sac) return [{ cle: 'poches', nom: 'Poches', l: p, places: POCHES, plein: p.length / POCHES }];
  const c = meuble(sac, 'Sac'); return [{ cle: 'poches', nom: 'Poches', l: p, places: POCHES, plein: p.length / POCHES }, { ...c, l: [...c.l, sac], n: c.l.length }]; // le sac lui-même ferme la rangée : c'est là qu'on l'ôte
}
