/** Habitacle personnel : sièges, volant et pommeau montés à la main, garnitures posées par-dessus. Absent, tout est d'origine. */
import { CATALOGUE } from './catalogue.ts';
import type { CleGarniture, PosteGarniture } from './garnitures.ts';
import { isCar, layoutOf, type ModuleSpec } from './index.ts';
export const PLACE_LABEL = { conducteur: 'Siège conducteur', passager: 'Siège passager', avant: 'Banquette avant', arriere_g: 'Place arrière gauche', arriere_d: 'Place arrière droite', arriere: 'Banquette arrière', volant: 'Volant', pommeau: 'Pommeau', avertisseur: 'Klaxon' } as const;
export type PlaceHabitacle = keyof typeof PLACE_LABEL;
/** Copie de ce qui se voit ; l'objet lui-même reste dans la sauvegarde, à l'emplacement `installe`. */
export interface PieceHabitacle { id: string; def: string; color: string }
export interface Habitacle { pieces?: Partial<Record<PlaceHabitacle, PieceHabitacle>>; garnitures?: Partial<Record<PosteGarniture, CleGarniture>> }
type Poste = 'siege' | 'banquette' | 'volant' | 'pommeau' | 'avertisseur' | 'retro' | 'planche';
export const montageHabitacle = (def: string): { poste: Poste; p: readonly number[]; rayon?: number } | null => (Object.hasOwn(CATALOGUE, def) ? (CATALOGUE as Record<string, { monte?: { poste: Poste; p: readonly number[]; rayon?: number } }>)[def]!.monte ?? null : null);
/** Klaxon à trouver : jamais proposé, ni nommé, tant qu'on ne l'a pas en main. */
export const estAvertisseur = (def: string) => montageHabitacle(def)?.poste === 'avertisseur';
/** Sièges de `layoutOf` couverts par chaque place. */
export const SIEGES_DE: Partial<Record<PlaceHabitacle, readonly number[]>> = { conducteur: [0], passager: [1], avant: [0, 1], arriere_g: [2], arriere_d: [3], arriere: [2, 3] };
const POSTE: Record<PlaceHabitacle, Poste> = { conducteur: 'siege', passager: 'siege', avant: 'banquette', arriere_g: 'siege', arriere_d: 'siege', arriere: 'banquette', volant: 'volant', pommeau: 'pommeau', avertisseur: 'avertisseur' };
/** Places qu'offre ce véhicule. Une remorque n'en a aucune. */
export function placesHabitacle(s: ModuleSpec): PlaceHabitacle[] {
  if (!isCar(s.kind)) return []; const n = layoutOf(s).seats.length; return (Object.keys(PLACE_LABEL) as PlaceHabitacle[]).filter((k) => (SIEGES_DE[k] ?? []).every((i) => i < n));
}
/** Places de ce véhicule où la pièce se monte, à ses cotes : aucun modèle n'en refuse. */
export const placesPour = (s: ModuleSpec, def: string): PlaceHabitacle[] => { const q = montageHabitacle(def); return q ? placesHabitacle(s).filter((k) => POSTE[k] === q.poste) : []; };
/** Ce qui occupe déjà les mêmes sièges : à rendre avant de poser. */
export function dessous(h: Habitacle | undefined, place: PlaceHabitacle): PlaceHabitacle[] {
  const l = SIEGES_DE[place]; return (Object.keys(h?.pieces ?? {}) as PlaceHabitacle[]).filter((k) => k === place || !!l && !!SIEGES_DE[k]?.some((i) => l.includes(i)));
}
