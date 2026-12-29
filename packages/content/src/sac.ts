/** Ce qu'on porte sur soi : quatre poches pour tout le monde, un sac à dos à trouver ou à acheter. Le sac est un meuble qui se porte : posé, au dépôt ou sur le dos, son contenu le suit. */
import type { ItemEnt, ItemKey, Vec3 } from './index.ts';
import { estFixe, itemDef } from './index.ts';
import { calage, dedans, placeLibre, rangeDe } from './rangement.ts';

export const SAC_DOS: ItemKey = 'sac_dos', POCHES = 4;
/** Une poche de blouson : une tasse, une lampe, une carte. */
export const POCHE = { dim: [0.2, 0.2, 0.12] as Vec3, kg: 1.5 };
export const estSac = (k: ItemKey) => k === SAC_DOS;
/** Contenu des poches d'un joueur, dans l'ordre. */
export const enPoche = (tous: Iterable<ItemEnt>, joueur: string): ItemEnt[] => { const l: ItemEnt[] = []; for (const i of tous) if (i.loc.at === 'poche' && i.loc.player === joueur) l.push(i); return l.sort((a, b) => (a.loc as { rang: number }).rang - (b.loc as { rang: number }).rang); };
/** En poche ou sur le dos de ce joueur ; pour un objet rangé, passer le meuble qui le porte. */
export const surSoi = (i: ItemEnt, joueur: string) => (i.loc.at === 'poche' || i.loc.at === 'dos') && i.loc.player === joueur;
export const surLeDos = (tous: Iterable<ItemEnt>, joueur: string): ItemEnt | null => { for (const i of tous) if (i.loc.at === 'dos' && i.loc.player === joueur) return i; return null; };
export type PlaceSoi = { at: 'poche'; rang: number } | { at: 'sac'; sac: ItemEnt; rang: number };
/** Où ira l'objet : une poche d'abord, puis le sac. Sinon, la raison. */
/** Déplié, un objet se replie avant de se prendre ou de se ranger. */
export const deplie = (i: ItemEnt) => i.state.open && !!itemDef(i.def).open && i.def !== 'placard';
export function placeSurSoi(tous: Iterable<ItemEnt>, joueur: string, i: ItemEnt): PlaceSoi | { non: string } {
  const l = [...tous], d = itemDef(i.def); if (i.fret) return { non: 'La charge confiée se porte à la main' }; if (estFixe(i.def)) return { non: `${d.label} : scellé au sol` }; if (i.def === 'demibatterie') return { non: 'Le fret du bac voyage par la route' }; if (rangeDe(i.def)) return { non: 'Un contenant ne se range pas dans un autre' };
  const autres = enPoche(l, joueur).filter((q) => q.id !== i.id); if (d.mass <= POCHE.kg && calage(i, POCHE.dim)) for (let rang = 0; rang < POCHES; rang++) if (!autres.some((q) => (q.loc as { rang: number }).rang === rang)) return { at: 'poche', rang };
  const sac = surLeDos(l, joueur); if (!sac) return { non: d.mass <= POCHE.kg && calage(i, POCHE.dim) ? 'Vos poches sont pleines' : 'Trop gros pour une poche : il faut un sac à dos' };
  const r = placeLibre(sac, i, dedans(l, sac.id)); return 'non' in r ? { non: r.non.replace('ce meuble porte', 'le sac porte').replace('pour ce meuble', 'pour le sac').replace('Toutes les places sont prises', 'Votre sac est plein') } : { at: 'sac', sac, rang: r.rang };
}
