/** Pare-chocs, galeries et phares au choix. Les pièces sont celles de garage/carrosserie.glb : `parechoc_<clé>`, `galerie_<clé>`, `phare_<clé>`. */
import type { ModuleEnt, ModuleSpec } from './index.ts';

type Fiche = { nom: string; prix: number };
const PARE = { chrome: { nom: 'Chromé', prix: 60 }, tole: { nom: 'Tôle peinte', prix: 35 }, tube: { nom: 'Tubes', prix: 95 }, bois: { nom: 'Bois', prix: 25 }, sport: { nom: 'Sport', prix: 110 } } as const satisfies Record<string, Fiche>;
export const CARROSSERIE = {
  avant: { ...PARE, treuil: { nom: 'Treuil', prix: 140 } },
  arriere: PARE,
  galerie: { barres: { nom: 'Barres', prix: 40 }, panier: { nom: 'Panier', prix: 75 }, bois: { nom: 'Plateau bois', prix: 60 }, expedition: { nom: 'Expédition', prix: 160 } },
  phares: { rond: { nom: 'Ronds', prix: 30 }, carre: { nom: 'Carrés', prix: 35 }, double: { nom: 'Doubles', prix: 80 }, jaune: { nom: 'Jaunes', prix: 45 }, grille: { nom: 'Grillagés', prix: 55 } },
} as const satisfies Record<string, Record<string, Fiche>>;
export type PlaceCarrosserie = keyof typeof CARROSSERIE;
export type Carrosserie = Partial<Record<PlaceCarrosserie, string>>;
export const PLACES_CARROSSERIE: Record<PlaceCarrosserie, string> = { avant: 'Pare-chocs avant', arriere: 'Pare-chocs arrière', galerie: 'Galerie', phares: 'Phares' };
const NOEUD: Record<PlaceCarrosserie, string> = { avant: 'parechoc_', arriere: 'parechoc_', galerie: 'galerie_', phares: 'phare_' };
export const noeudCarrosserie = (p: PlaceCarrosserie, cle: string) => NOEUD[p] + cle;
/** Où se fixe chaque pièce, en mètres : pare-chocs [hauteur, z de la tôle, largeur], galerie [hauteur des pieds, z du centre, largeur, longueur], phare [x, y, z, rayon]. `toit` : [z, descente du pied] là où le pavillon plonge ; `bras` : [x, hauteur, z de départ] quand rien n'est à portée des pattes. */
interface Fixations { avant: readonly [number, number, number]; arriere: readonly [number, number, number] | null; galerie: readonly [number, number, number, number]; phares: readonly [number, number, number, number]; toit?: readonly (readonly [number, number])[]; bras?: Partial<Record<'avant' | 'arriere', readonly [number, number, number]>> }
const FIXATIONS: Record<string, Fixations> = {
  origine: { avant: [0.55, 2.06, 1.84], arriere: [0.535, -2.055, 1.74], galerie: [2.042, -0.68, 1.6, 2.25], phares: [0.576, 0.89, 2.055, 0.11] },
  mini: { avant: [0.4, 1.585, 1.43], arriere: [0.415, -1.61, 1.46], galerie: [1.331, -0.35, 1.28, 1.15], phares: [0.545, 0.66, 1.512, 0.1], toit: [[-0.83, 0.041], [-0.75, 0.032], [-0.35, 0.008], [0.05, 0.003], [0.12, 0.008]] },
  camion: { avant: [0.67, 2.66, 2.0], arriere: null, galerie: [2.826, -1.635, 1.88, 2.2], phares: [0.69, 1.085, 2.505, 0.108], bras: { avant: [0.52, 0.62, 2.45] } },
  sport: { avant: [0.34, 1.84, 1.4], arriere: [0.415, -1.89, 1.46], galerie: [1.13, -0.4, 1.28, 1.0], phares: [0.545, 0.612, 1.742, 0.09], toit: [[-0.81, 0.061], [-0.75, 0.05], [-0.4, 0.015], [-0.05, 0.01], [0.01, 0.036], [0.05, 0.04]] },
  bus: { avant: [0.445, 2.07, 1.56], arriere: [0.445, -2.16, 1.62], galerie: [1.846, -0.6, 1.6, 2.2], phares: [0.6, 0.8, 1.985, 0.095], toit: [[-1.6, 0.056], [-1.4, 0.047], [-0.6, 0.025], [0.2, 0.025], [0.4, 0.028]] },
  pickup: { avant: [0.5, 2.09, 1.78], arriere: [0.52, -2.478, 1.68], galerie: [1.55, -0.02, 1.48, 0.95], phares: [0.625, 0.805, 2.02, 0.098], toit: [[-0.42, 0.058], [-0.35, 0.03], [0, 0.009], [0.3, 0.02], [0.36, 0.034]], bras: { arriere: [0.28, 0.52, -2.26] } },
};
export const fixationsDe = (s: Pick<ModuleSpec, 'modele'>): Fixations => FIXATIONS[s.modele ?? 'origine'] ?? FIXATIONS.origine!;
/** Places offertes par ce véhicule : le camion n'a rien où visser un pare-chocs arrière. */
export const placesCarrosserie = (s: Pick<ModuleSpec, 'modele' | 'kind'>): PlaceCarrosserie[] => (s.kind !== 'utilitaire' ? [] : (Object.keys(CARROSSERIE) as PlaceCarrosserie[]).filter((p) => fixationsDe(s)[p]));
export const ficheCarrosserie = (p: PlaceCarrosserie, cle: string): Fiche | undefined => (Object.hasOwn(CARROSSERIE[p], cle) ? (CARROSSERIE[p] as Record<string, Fiche>)[cle] : undefined);
/** Une pièce payée reste à soi : son nom dans la réserve du véhicule. */
export const acquisCarrosserie = (p: PlaceCarrosserie, cle: string) => `${p}_${cle}` as const;
type Porteur = Pick<ModuleEnt, 'spec' | 'acquis'>;
export const possedeCarrosserie = (m: Porteur, p: PlaceCarrosserie, cle: string) => m.spec.carrosserie?.[p] === cle || m.acquis?.[acquisCarrosserie(p, cle)] !== undefined;
const nouvelles = (m: Porteur, s: ModuleSpec) => (Object.entries(s.carrosserie ?? {}) as [PlaceCarrosserie, string][]).filter(([p, c]) => !possedeCarrosserie(m, p, c));
export const prixCarrosserie = (m: Porteur, s: ModuleSpec): number => nouvelles(m, s).reduce((a, [p, c]) => a + (ficheCarrosserie(p, c)?.prix ?? 0), 0);
/** La réserve après la pose : ce qu'on démonte y reste. */
export function rangerCarrosserie(m: Porteur, s: ModuleSpec): Record<string, number> {
  const r: Record<string, number> = {}; for (const c of [m.spec.carrosserie, s.carrosserie]) for (const [p, k] of Object.entries(c ?? {})) r[acquisCarrosserie(p as PlaceCarrosserie, k)] = 1; return r;
}
export function verifierCarrosserie(c: unknown, s: ModuleSpec): string | null {
  if (c === undefined) return null; if (!c || typeof c !== 'object' || Array.isArray(c)) return 'Pièce de carrosserie inconnue';
  const l = placesCarrosserie(s); for (const [p, k] of Object.entries(c)) if (!l.includes(p as PlaceCarrosserie) || typeof k !== 'string' || !ficheCarrosserie(p as PlaceCarrosserie, k)) return 'Pièce de carrosserie inconnue';
  return (c as Carrosserie).galerie && !s.rack ? 'La galerie doit être montée' : null;
}
