/** Une seule rareté par chose du jeu : objets, habits, peintures, pièces, skins. Elle règle la fréquence et le prix, jamais la puissance. Le serveur tire et juge ; aucun tirage ne se paie. */
import { CATALOGUE } from './catalogue.ts';

export const RARETES = ['commun', 'peu commun', 'rare', 'épique', 'légendaire'] as const;
export type RareteJeu = (typeof RARETES)[number];
/** Part de chaque rareté dans les trouvailles. */
export const CHANCES: Record<RareteJeu, number> = { commun: 0.6, 'peu commun': 0.26, rare: 0.1, épique: 0.034, légendaire: 0.006 };
/** Places du rayon d'un magasin, sur vingt : le légendaire ne se vend qu'une rotation sur cinq. */
export const RAYON: Record<RareteJeu, number> = { commun: 9, 'peu commun': 6, rare: 4, épique: 0.8, légendaire: 0.2 };
/** Reprise d'un doublon, en crédits au plus. */
export const REPRISE: Record<RareteJeu, number> = { commun: 8, 'peu commun': 25, rare: 60, épique: 120, légendaire: 250 };
export const rareteDuPrix = (p: number): RareteJeu => (p < 35 ? 'commun' : p < 70 ? 'peu commun' : p < 150 ? 'rare' : p < 400 ? 'épique' : 'légendaire');
/** `u` de 0 à 1. */
export function tirerRarete(u: number): RareteJeu { let v = u; for (const r of RARETES) if ((v -= CHANCES[r]) < 0) return r; return 'commun'; }

const de = (r: RareteJeu, l: string) => Object.fromEntries(l.split(' ').map((k) => [k, r]));
/** Ce que la fiche du catalogue ne dit pas. */
const PROPRES: Record<string, RareteJeu> = {
  ...de('épique', 'moteur_six30 moteur_camion60 moteur_electro60'),
  ...de('commun', 'lampe banquette lit placard table tablette chaise tasse plante coussin bouilloire plaid affiche quille piece mec_batterie mec_courroie mec_bougies mec_radiateur_petit mec_boite_quatre'),
  ...de('peu commun', 'radio carte demibatterie pneuneige phare canard antenne mec_alternateur mec_radiateur_moyen mec_radiateur_grand mec_boite_cinq moteur_bicylindre moteur_quatre11'),
  ...de('rare', 'mec_boite_cinqCourte mec_boite_six mec_boite_huitCamion mec_boite_reducteur moteur_quatre16 moteur_diesel21 moteur_turbo25'),
};
/** Rare ou unique : un dépôt de groupe ne l'offre à personne tant que son propriétaire ne l'a pas ouvert. Une rareté inconnue compte comme rare. */
export function precieux(i: { def: string; nom?: string; acquis?: string; tenue?: string; tag: { origin: string } }): boolean { const r = rareteObjet(i.def); return !!i.nom || !!i.acquis || !!i.tenue || i.def === 'sherlock' || i.tag.origin === 'Carrosserie rare' || !r || RARETES.indexOf(r) >= 2; }
/** Rareté d'un objet ; null : à demander au serveur. Un objet qui porte `acquis` a la rareté de ce qu'il fait acquérir, pas celle-ci. */
export const rareteObjet = (k: string): RareteJeu | null => PROPRES[k] ?? (Object.hasOwn(CATALOGUE, k) ? (CATALOGUE as Record<string, { rarete?: RareteJeu }>)[k]!.rarete ?? null : null);
