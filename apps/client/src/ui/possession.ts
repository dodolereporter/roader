/** Ce que les écrans montrent d'une chose qui s'acquiert : à soi, à vendre ici, ou rien du tout. Une chose pas encore trouvée n'existe pas à l'écran. */
import { useMemo } from 'react';
import { REGISTRE, statut, type Statut } from '../../../../packages/content/src/acquis.ts';
import { RARETES } from '../../../../packages/content/src/raretes.ts';
import { REMISE, SKINS, type Skin } from '../../../../packages/content/src/skins.ts';
import { CARROSSERIE, possedeCarrosserie, type PlaceCarrosserie } from '../../../../packages/content/src/carrosserie.ts';
import type { ModuleSpec } from '@roader/content';
import type { ModuleEnt } from '@roader/content';
import type { Choix } from './studio.tsx';
import { useUi } from './commun.tsx';

export type Regle = (cle: string) => Statut | null;
/** La règle du moment ; null tant que le serveur n'envoie pas les acquis : tout reste alors comme avant. */
export function useRegle(): Regle | null {
  const acquis = useUi((s) => (s.me as { acquis?: string[] } | null)?.acquis), rayon = useUi((s) => (s as { rayon?: { l: { cle: string }[] } | null }).rayon);
  return useMemo(() => { if (!acquis) return null; const a = new Set(acquis), r = new Set(rayon?.l.map((q) => q.cle)); return (cle) => statut(a, r, cle); }, [acquis, rayon]);
}
/** Quand rien n'est à vendre, tout est à soi : le répéter sous chaque image ne dit rien. L'état d'une pièce reste. */
export const taire = (l: Choix[]): Choix[] => (l.some((c) => c.prix) ? l : l.map((c) => (c.note?.startsWith('À vous') ? { ...c, note: c.note.slice(8) || undefined } : c)));
/** Garde ce qui peut se montrer, avec son étiquette. `cles` : tout ce que ce choix demande ; vide, il est libre. */
export function montrer(l: Choix[], regle: Regle | null, cles: (id: string) => string[], credits: number): Choix[] {
  if (!regle) return l;
  return taire(l.flatMap((c): Choix[] => {
    const k = cles(c.id); if (!k.length) return [c.note === 'Offert' ? { ...c, note: 'D’origine' } : c]; const s = k.map(regle); if (s.some((q) => !q)) return [];
    const achats = s.filter((q): q is Extract<Statut, { a: 'acheter' }> => q!.a === 'acheter'), prix = achats.reduce((a, q) => a + q.credits, 0), rarete = k.map((q) => REGISTRE.get(q)?.rarete).sort((a, b) => (b ? RARETES.indexOf(b) : -1) - (a ? RARETES.indexOf(a) : -1))[0];
    return [achats.length ? { ...c, prix, rarete, note: `${prix} crédits`, etat: prix > credits ? 'cher' : undefined } : { ...c, prix: undefined, rarete, note: c.note && !/crédits|Offert/.test(c.note) ? c.note : 'À vous', etat: 'pose' }];
  }));
}
/** Une pièce d'usine n'est pas offerte à qui n'en a pas : la galerie seulement si le véhicule en porte une, les phares seulement les siens. */
export const usine = (s: ModuleSpec, id: string, place: PlaceCarrosserie) => (id === 'origine' ? place !== 'galerie' || s.rack : !id.startsWith('feux_') || id === 'feux_' + s.lights);
/** Un emplacement s'ouvre s'il y a de quoi choisir : autre chose de monté, ou une pièce à soi ou en rayon. */
export const emplacement = (m: Pick<ModuleEnt, 'spec' | 'acquis'>, k: PlaceCarrosserie, regle: Regle) => !!m.spec.carrosserie?.[k] || k === 'galerie' && m.spec.rack || Object.keys(CARROSSERIE[k]).some((id) => possedeCarrosserie(m, k, id) || !!regle(`carrosserie:${k}:${id}`));
export interface SkinVu { skin: Skin; /** toutes ses pièces sont à soi */ complet: boolean; /** prix de ce qui reste, remise faite */ prix: number }
/** Les ensembles qui peuvent se montrer : complets, ou en vente avec tout le reste en rayon ici. */
export const skinsVus = (regle: Regle | null, genre: 'tenue' | 'peinture'): SkinVu[] => (!regle ? [] : SKINS.flatMap((skin): SkinVu[] => {
  if (!skin[genre]) return []; const s = skin.pieces.map(regle); if (s.every((q) => q?.a === 'moi')) return [{ skin, complet: true, prix: 0 }]; if (!skin.vente || s.some((q) => !q)) return [];
  return [{ skin, complet: false, prix: Math.round(s.reduce((a, q) => a + (q!.a === 'acheter' ? q!.credits : 0), 0) * REMISE) }];
}));
export const imageSkin = (s: Skin) => s.cle.replace('skin:', '');
